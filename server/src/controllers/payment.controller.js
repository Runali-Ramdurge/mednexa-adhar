import { Order } from '../models/Order.js';
import { Payment } from '../models/Payment.js';
import { Refund } from '../models/Refund.js';
import { IdempotencyRecord } from '../models/IdempotencyRecord.js';
import {
  createRazorpayOrder,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
  initiateRazorpayRefund,
  getPaymentGatewayStatus,
  fetchRazorpayOrder,
} from '../integrations/payments/razorpay.js';
import { logAudit } from '../utils/audit.js';
import { emitOrderUpdate } from '../sockets/index.js';
import { sendEmailNotification } from '../integrations/email/nodemailer.js';

export const getGatewayConfig = async (req, res) => {
  const status = getPaymentGatewayStatus();
  res.json({ success: true, gateway: status });
};

export const createPaymentOrder = async (req, res, next) => {
  try {
    const { orderId } = req.body;
    const order = await Order.findById(orderId).populate('customer', 'name email phone');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (order.customer._id.toString() !== req.user._id.toString() && req.user.role !== 'STORE_ADMIN') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    if (order.paymentMethod !== 'ONLINE') {
      return res.status(400).json({ success: false, message: 'Razorpay can only be used for ONLINE orders.' });
    }
    if (!['PENDING_PAYMENT', 'PAYMENT_FAILED'].includes(order.orderStatus) || ['PAID', 'REFUNDED'].includes(order.paymentStatus)) {
      return res.status(400).json({ success: false, message: `Online payment is not available for order status ${order.orderStatus}.` });
    }

    const existingPayment = await Payment.findOne({ order: order._id, gateway: 'RAZORPAY', status: 'CREATED' }).sort({ createdAt: -1 });
    if (existingPayment) {
      const existingOrder = await fetchRazorpayOrder(existingPayment.gatewayOrderId);
      return res.json({ success: true, paymentId: existingPayment._id, razorpayOrder: { id: existingOrder.id, amount: existingOrder.amount, currency: existingOrder.currency, orderNumber: order.orderNumber } });
    }

    // Call Razorpay API using the server-recalculated order total.
    const rzpOrder = await createRazorpayOrder({
      amountMinor: order.totalMinor,
      currency: 'INR',
      receipt: order.orderNumber,
      notes: { orderId: order._id.toString(), orderNumber: order.orderNumber },
    });

    const payment = await Payment.create({
      paymentNumber: `PAY-${order.orderNumber}-${Date.now()}`,
      order: order._id,
      customer: order.customer._id,
      gateway: 'RAZORPAY',
      gatewayOrderId: rzpOrder.id,
      amountMinor: order.totalMinor,
      currency: 'INR',
      status: 'CREATED',
    });

    res.json({
      success: true,
      razorpayOrder: {
        id: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency,
        orderNumber: order.orderNumber,
      },
      paymentId: payment._id,
    });
  } catch (error) {
    next(error);
  }
};

export const verifyPayment = async (req, res, next) => {
  try {
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      return res.status(400).json({
        success: false,
        message: 'Order ID, Razorpay Order ID, Payment ID, and Signature are required for verification.',
      });
    }

    const order = await Order.findById(orderId).populate('customer', 'name email phone');
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    if (order.paymentMethod !== 'ONLINE' || order.customer._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Online payment is not authorized for this order.' });
    }
    const paymentRecord = await Payment.findOne({ order: order._id, gateway: 'RAZORPAY', gatewayOrderId: razorpayOrderId });
    if (!paymentRecord || paymentRecord.amountMinor !== order.totalMinor) {
      return res.status(400).json({ success: false, message: 'Payment attempt does not match this order.' });
    }
    if (paymentRecord.status === 'CAPTURED') {
      return res.json({ success: true, message: 'Payment was already verified.', order, payment: paymentRecord });
    }

    // Verify cryptographic signature
    const isValid = verifyRazorpaySignature({
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
    });

    if (!isValid) {
      await Payment.findOneAndUpdate(
        { _id: paymentRecord._id },
        { status: 'FAILED', failureReason: 'Cryptographic signature mismatch.' }
      );

      await logAudit(req, {
        action: 'PAYMENT_SIGNATURE_VERIFICATION_FAILED',
        resourceType: 'Payment',
        resourceId: razorpayOrderId,
      });

      return res.status(400).json({
        success: false,
        message: 'Payment verification failed: Invalid cryptographic gateway signature.',
      });
    }

    // Update payment record
    const payment = await Payment.findOneAndUpdate(
      { _id: paymentRecord._id, status: { $ne: 'CAPTURED' } },
      {
        gatewayPaymentId: razorpayPaymentId,
        gatewaySignature: razorpaySignature,
        status: 'CAPTURED',
        verifiedAt: new Date(),
      },
      { new: true }
    );

    if (!payment) {
      const capturedPayment = await Payment.findById(paymentRecord._id);
      if (capturedPayment?.status === 'CAPTURED') {
        return res.json({ success: true, message: 'Payment was already verified.', order, payment: capturedPayment });
      }
      return res.status(409).json({ success: false, message: 'Payment verification is already being processed. Please refresh the order.' });
    }

    // Update order status
    order.paymentStatus = 'PAID';
    if (order.orderStatus === 'PENDING_PAYMENT') {
      order.orderStatus = order.prescription ? 'PENDING_PRESCRIPTION_REVIEW' : 'CONFIRMED';
    }

    order.statusHistory.push({
      status: order.orderStatus,
      note: `Online payment verified. Payment ID: ${razorpayPaymentId}`,
      actor: req.user._id,
      timestamp: new Date(),
    });

    await order.save();

    await logAudit(req, {
      action: 'PAYMENT_VERIFIED_SUCCESS',
      resourceType: 'Payment',
      resourceId: payment._id.toString(),
      details: { razorpayPaymentId, amountMinor: order.totalMinor },
    });

    emitOrderUpdate(order);

    if (order.customer?.email) {
      sendEmailNotification({
        userId: order.customer._id,
        recipientEmail: order.customer.email,
        subject: `Payment Confirmed: ${order.orderNumber}`,
        text: `We have received your payment of ₹${(order.totalMinor / 100).toFixed(2)} for order ${order.orderNumber}.`,
        type: 'PAYMENT_CONFIRMATION',
      }).catch(() => {});
    }

    res.json({
      success: true,
      message: 'Payment verified and order confirmed successfully.',
      order,
      payment,
    });
  } catch (error) {
    next(error);
  }
};

export const handleRazorpayWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));

    const isValid = verifyRazorpayWebhookSignature(rawBody, signature);
    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Invalid webhook signature.' });
    }

    const body = Buffer.isBuffer(req.body) ? JSON.parse(req.body.toString('utf8')) : req.body;
    const eventId = req.headers['x-razorpay-event-id'] || body.event_id;
    if (eventId) {
      const existing = await IdempotencyRecord.findOne({ key: `webhook_${eventId}` });
      if (existing) {
        return res.status(200).json({ success: true, message: 'Duplicate webhook ignored.' });
      }
      await IdempotencyRecord.create({
        key: `webhook_${eventId}`,
        path: '/api/payments/webhook',
        statusCode: 200,
        responseBody: { status: 'processed' },
      });
    }

    const event = body.event;
    const payload = body.payload;

    if (event === 'payment.captured') {
      const entity = payload.payment.entity;
      const order = await Order.findOne({ orderNumber: entity.notes?.orderNumber });
      const paymentRecord = await Payment.findOne({ gatewayOrderId: entity.order_id, order: order?._id });
      if (order && paymentRecord && paymentRecord.amountMinor === entity.amount && order.paymentStatus !== 'PAID') {
        paymentRecord.gatewayPaymentId = entity.id;
        paymentRecord.status = 'CAPTURED';
        paymentRecord.verifiedAt = new Date();
        await paymentRecord.save();
        order.paymentStatus = 'PAID';
        if (order.orderStatus === 'PENDING_PAYMENT') {
          order.orderStatus = order.prescription ? 'PENDING_PRESCRIPTION_REVIEW' : 'CONFIRMED';
        }
        await order.save();
        emitOrderUpdate(order);
      }
    }

    res.json({ success: true, message: 'Webhook processed.' });
  } catch (error) {
    next(error);
  }
};

export const collectCashOnDelivery = async (req, res, next) => {
  try {
    const { orderId, amountMinor } = req.body;
    const requestedAmount = Number(amountMinor);
    if (!orderId || !Number.isInteger(requestedAmount) || requestedAmount < 0) {
      return res.status(400).json({ success: false, message: 'Order ID and the exact collected amount in minor units are required.' });
    }
    const order = await Order.findOne({ _id: orderId, assignedDeliveryPerson: req.user._id });
    if (!order) return res.status(404).json({ success: false, message: 'Assigned delivery order not found.' });
    if (order.paymentMethod !== 'COD') return res.status(400).json({ success: false, message: 'This order is not COD.' });
    if (!['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(order.deliveryStatus)) return res.status(400).json({ success: false, message: 'COD can be collected only during delivery.' });

    const payment = await Payment.findOne({ order: order._id, gateway: 'COD' });
    if (!payment) return res.status(404).json({ success: false, message: 'COD payment record not found.' });
    if (requestedAmount !== order.totalMinor || requestedAmount !== payment.amountMinor) {
      return res.status(400).json({ success: false, message: 'Collected amount does not match the outstanding COD amount.' });
    }
    if (payment.status === 'CAPTURED') return res.json({ success: true, message: 'COD collection was already recorded.', payment, order });
    if (payment.status !== 'CREATED') return res.status(400).json({ success: false, message: 'COD payment is not collectible in its current state.' });

    // The status predicate makes two simultaneous collection requests mutually exclusive
    // on standalone MongoDB deployments where multi-document transactions are unavailable.
    const capturedPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, order: order._id, gateway: 'COD', status: 'CREATED', amountMinor: requestedAmount },
      {
        $set: {
          status: 'CAPTURED',
          collectedAt: new Date(),
          collectedBy: req.user._id,
          collectionReference: `COD-${order.orderNumber}-${Date.now()}`,
        },
      },
      { new: true }
    );

    if (!capturedPayment) {
      const currentPayment = await Payment.findById(payment._id);
      if (currentPayment?.status === 'CAPTURED') {
        return res.json({ success: true, message: 'COD collection was already recorded.', payment: currentPayment, order });
      }
      return res.status(409).json({ success: false, message: 'COD collection could not be recorded because the payment changed. Please refresh and try again.' });
    }

    const updatedOrder = await Order.findByIdAndUpdate(order._id, { paymentStatus: 'PAID' }, { new: true });
    await logAudit(req, { action: 'COD_PAYMENT_COLLECTED', resourceType: 'Payment', resourceId: capturedPayment._id.toString(), details: { orderNumber: order.orderNumber, amountMinor: capturedPayment.amountMinor, collectionReference: capturedPayment.collectionReference } });
    emitOrderUpdate(updatedOrder);
    res.json({ success: true, message: 'COD collection recorded.', payment: capturedPayment, order: updatedOrder });
  } catch (error) { next(error); }
};

export const processOnlineRefund = async (req, res, next) => {
  try {
    const { paymentId, amountMinor, reason } = req.body;

    if (!paymentId || !reason || amountMinor === undefined) {
      return res.status(400).json({ success: false, message: 'Payment ID, refund amount, and reason are required.' });
    }

    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }

    if (payment.status !== 'CAPTURED') {
      return res.status(400).json({ success: false, message: 'Only captured payments can be refunded.' });
    }

    const refundAmountMinor = Number(amountMinor);
    if (!Number.isInteger(refundAmountMinor) || refundAmountMinor <= 0) {
      return res.status(400).json({ success: false, message: 'Refund amount must be a positive whole number of minor currency units.' });
    }

    const refundTotals = await Refund.aggregate([
      { $match: { payment: payment._id, status: 'PROCESSED' } },
      { $group: { _id: null, totalMinor: { $sum: '$amountMinor' } } },
    ]);
    const alreadyRefundedMinor = refundTotals[0]?.totalMinor || 0;
    const remainingRefundMinor = payment.amountMinor - alreadyRefundedMinor;
    if (refundAmountMinor > remainingRefundMinor) {
      return res.status(400).json({
        success: false,
        message: `Refund amount exceeds the remaining refundable balance of ${remainingRefundMinor} minor currency units.`,
      });
    }

    const rzpRefund = await initiateRazorpayRefund({
      paymentId: payment.gatewayPaymentId,
      amountMinor: refundAmountMinor,
      notes: { reason },
    });

    const refund = await Refund.create({
      payment: payment._id,
      order: payment.order,
      gatewayRefundId: rzpRefund.id,
      amountMinor: refundAmountMinor,
      reason,
      status: 'PROCESSED',
      initiatedBy: req.user._id,
      processedAt: new Date(),
    });

    const fullyRefunded = alreadyRefundedMinor + refundAmountMinor === payment.amountMinor;
    payment.status = fullyRefunded ? 'REFUNDED' : 'CAPTURED';
    await payment.save();

    if (fullyRefunded) {
      await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'REFUNDED' });
    }

    await logAudit(req, {
      action: 'PAYMENT_REFUND_PROCESSED',
      resourceType: 'Refund',
      resourceId: refund._id.toString(),
      details: { amountMinor, gatewayRefundId: rzpRefund.id },
    });

    res.json({ success: true, message: 'Refund processed successfully with gateway.', refund });
  } catch (error) {
    next(error);
  }
};
