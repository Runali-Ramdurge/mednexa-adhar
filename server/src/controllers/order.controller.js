import crypto from 'crypto';
import { Order } from '../models/Order.js';
import { Delivery } from '../models/Delivery.js';
import { Medicine } from '../models/Medicine.js';
import { PrescriptionRecord } from '../models/PrescriptionRecord.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { Invoice } from '../models/Invoice.js';
import { Payment } from '../models/Payment.js';
import { Cart } from '../models/Cart.js';
import { InventoryService } from '../services/inventory.service.js';
import { withSafeTransaction } from '../config/db.js';
import { logAudit } from '../utils/audit.js';
import { emitNewOrderToAdmin, emitOrderUpdate } from '../sockets/index.js';
import { sendEmailNotification } from '../integrations/email/nodemailer.js';
import { createDeliveryOtp, decryptDeliveryOtp, ensureDeliveryOtp } from '../utils/deliveryOtp.js';
import { calculateDeliveryQuote } from '../services/deliveryPricing.service.js';

const defaultStoreSettings = {
  storeName: 'Adhar Generic Medicine Store',
  phone: '98228 66075',
  address: { street: 'Near Bus Stop, Navbhag Road', city: 'Kurundwad', state: 'Maharashtra', postalCode: '416106', country: 'India' },
  supportHours: 'Closing time: 9:00 PM',
  deliveryPricing: { freeRadiusKm: 10, ratePerKmMinor: null, calculationMethod: 'ROAD_ROUTE', provider: '', maximumDistanceKm: null },
  allowCod: true,
  isStoreOpenForOrders: true,
};

export const getDeliveryQuote = async (req, res, next) => {
  try {
    const { shippingAddress } = req.body;
    if (!shippingAddress || !shippingAddress.street || !shippingAddress.city || !shippingAddress.state || !shippingAddress.postalCode) {
      return res.status(400).json({ success: false, message: 'Complete delivery address is required for a quote.' });
    }
    const settings = await StoreSettings.findOne() || defaultStoreSettings;
    const quote = await calculateDeliveryQuote({ settings, destination: shippingAddress.location, address: shippingAddress });
    return res.json({ success: true, quote });
  } catch (error) {
    return res.status(422).json({ success: false, message: error.message || 'Unable to calculate delivery distance.' });
  }
};

export const createCheckoutOrder = async (req, res, next) => {
  try {
    const { items, shippingAddress, paymentMethod = 'ONLINE', prescriptionId } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart items are required.' });
    }

    if (!shippingAddress || !shippingAddress.recipientName || !shippingAddress.phone || !shippingAddress.street || !shippingAddress.city || !shippingAddress.postalCode) {
      return res.status(400).json({
        success: false,
        message: 'Complete shipping address (recipientName, phone, street, city, postalCode) is required.',
      });
    }

    if (!['ONLINE', 'COD'].includes(paymentMethod)) {
      return res.status(400).json({ success: false, message: 'Invalid payment method. Must be ONLINE or COD.' });
    }

    const settings = (await StoreSettings.findOne()) || defaultStoreSettings;

    if (!settings.isStoreOpenForOrders) {
      return res.status(400).json({ success: false, message: 'Store is temporarily not accepting orders.' });
    }

    if (paymentMethod === 'COD' && !settings.allowCod) {
      return res.status(400).json({ success: false, message: 'Cash on Delivery is currently disabled by store settings.' });
    }

    let deliveryQuote;
    try {
      deliveryQuote = await calculateDeliveryQuote({ settings, destination: shippingAddress.location, address: shippingAddress });
    } catch (error) {
      return res.status(422).json({ success: false, message: error.message || 'Unable to validate delivery serviceability.' });
    }

    // Verify medicines, prices, stock, and prescription requirement
    let subtotalMinor = 0;
    let taxMinor = 0;
    let rxRequired = false;
    const validatedItems = [];
    const stockDeductionPlan = [];

    for (const item of items) {
      const medicine = await Medicine.findById(item.medicineId || item.medicine);
      if (!medicine || !medicine.isActive) {
        return res.status(400).json({
          success: false,
          message: `Product unavailable: ${medicine?.name || item.medicineId}`,
        });
      }

      if (['REFERENCE_ONLY', 'PENDING_VERIFICATION'].includes(medicine.catalogStatus) || !Number.isInteger(medicine.sellingPriceMinor) || medicine.sellingPriceMinor <= 0) {
        return res.status(400).json({
          success: false,
          message: `${medicine.name} is listed for reference only and is not currently available for purchase.`,
        });
      }

      const qty = Math.max(1, parseInt(item.quantity, 10));
      if (medicine.prescriptionRequired) {
        rxRequired = true;
      }

      // Check stock availability & FEFO allocation
      const allocations = await InventoryService.allocateBatchesFEFO(medicine._id, qty);
      const lineTotal = medicine.sellingPriceMinor * qty;
      const taxRate = medicine.taxRatePercent || 12;
      const lineTax = Math.round((lineTotal * taxRate) / (100 + taxRate));

      subtotalMinor += lineTotal;
      taxMinor += lineTax;

      const allocatedBatches = allocations.map((a) => ({
        batch: a.batchId,
        batchNumber: a.batchNumber,
        quantity: a.quantity,
      }));

      validatedItems.push({
        medicine: medicine._id,
        medicineName: medicine.name,
        sku: medicine.sku,
        quantity: qty,
        unitPriceMinor: medicine.sellingPriceMinor,
        purchaseCostMinor: allocations[0]?.purchaseCostMinor || 0,
        taxPercent: taxRate,
        lineTotalMinor: lineTotal,
        prescriptionRequired: medicine.prescriptionRequired,
        allocatedBatches,
      });

      allocations.forEach((a) => {
        stockDeductionPlan.push({
          batchId: a.batchId,
          batchNumber: a.batchNumber,
          quantity: a.quantity,
        });
      });
    }

    // Prescription validation
    let prescriptionRecord = null;
    if (rxRequired) {
      if (!prescriptionId) {
        return res.status(400).json({
          success: false,
          message: 'One or more medicines in your cart require a valid prescription. Please upload or attach a prescription.',
        });
      }

      prescriptionRecord = await PrescriptionRecord.findOne({
        _id: prescriptionId,
        customer: req.user._id,
      });

      if (!prescriptionRecord) {
        return res.status(400).json({
          success: false,
          message: 'Invalid prescription selected. Please upload a valid prescription for your account.',
        });
      }
    }

    const deliveryFeeMinor = deliveryQuote.deliveryFeeMinor;
    const totalMinor = subtotalMinor + deliveryFeeMinor;

    // Generate unique order number
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const countToday = await Order.countDocuments({
      orderNumber: new RegExp(`^ORD-${todayStr}-`),
    });
    const orderNumber = `ORD-${todayStr}-${String(countToday + 1).padStart(4, '0')}`;

    // Generate one cryptographically secure OTP and persist only its hash plus encrypted customer copy.
    const generatedOtp = createDeliveryOtp();
    const otpExpiry = new Date();
    otpExpiry.setDate(otpExpiry.getDate() + 7); // Valid for 7 days

    // Determine initial state
    let initialStatus = 'PLACED';
    if (paymentMethod === 'ONLINE') {
      initialStatus = 'PENDING_PAYMENT';
    } else if (rxRequired && prescriptionRecord?.status !== 'APPROVED') {
      initialStatus = 'PENDING_PRESCRIPTION_REVIEW';
    } else {
      initialStatus = 'CONFIRMED';
    }

    const orderResult = await withSafeTransaction(async (session) => {
      // Deduct inventory atomically on order placement
      await InventoryService.deductAllocatedStock(stockDeductionPlan, {
        transactionType: 'ONLINE_RESERVE',
        referenceId: orderNumber,
        referenceType: 'Order',
        reason: `Reserved for online order ${orderNumber}`,
        actorId: req.user._id,
      });

      const order = await Order.create(
        [
          {
            orderNumber,
            customer: req.user._id,
            items: validatedItems,
            prescription: prescriptionRecord ? prescriptionRecord._id : null,
            shippingAddress: { ...shippingAddress, location: deliveryQuote.destinationLocation },
            subtotalMinor,
            taxMinor,
            deliveryFeeMinor,
            totalMinor,
            deliveryDistanceKm: deliveryQuote.distanceKm,
            deliveryPricingSnapshot: deliveryQuote.pricingRule,
            paymentMethod,
            paymentStatus: paymentMethod === 'COD' ? 'PENDING' : 'PENDING',
            orderStatus: initialStatus,
            deliveryStatus: 'PENDING_DISPATCH',
            deliveryOtp: {
              codeHash: generatedOtp.codeHash,
              encryptedCode: generatedOtp.encryptedCode,
              encryptionIv: generatedOtp.encryptionIv,
              encryptionTag: generatedOtp.encryptionTag,
              attempts: 0,
              maxAttempts: 5,
              expiresAt: otpExpiry,
            },
            statusHistory: [
              {
                status: initialStatus,
                note: `Order placed by customer via ${paymentMethod}`,
                actor: req.user._id,
                timestamp: new Date(),
              },
            ],
          },
        ],
        { session }
      );

      // Clear customer's cart
      await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] }).session(session);

      return order[0];
    });

    // COD orders need a real payment record from the moment they are placed.
    // It remains CREATED until the delivery person records cash collection.
    if (paymentMethod === 'COD') {
      await Payment.findOneAndUpdate(
        { order: orderResult._id, gateway: 'COD' },
        {
          $setOnInsert: {
            paymentNumber: `PAY-${orderResult.orderNumber}-COD`,
            order: orderResult._id,
            customer: req.user._id,
            gateway: 'COD',
            amountMinor: orderResult.totalMinor,
            currency: 'INR',
            status: 'CREATED',
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    await logAudit(req, {
      action: 'ORDER_PLACED',
      resourceType: 'Order',
      resourceId: orderResult._id.toString(),
      details: { orderNumber, totalMinor, paymentMethod, initialStatus },
    });

    // Real-time notification to Store Admin
    emitNewOrderToAdmin(orderResult);

    // Outbound email notification
    if (req.user.email) {
      sendEmailNotification({
        userId: req.user._id,
        recipientEmail: req.user.email,
        subject: `${settings.storeName} Order Placed: ${orderNumber}`,
        text: `Thank you for your order ${orderNumber}. Total: ₹${(totalMinor / 100).toFixed(2)}. Status: ${initialStatus}.`,
        type: 'ORDER_PLACED',
      }).catch(() => {});
    }

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      order: orderResult,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [orders, total] = await Promise.all([
      Order.find({ customer: req.user._id })
        .populate('assignedDeliveryPerson', 'name phone')
        .populate('invoice', 'invoiceNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Order.countDocuments({ customer: req.user._id }),
    ]);

    const sanitizedOrders = orders.map((order) => {
      const item = order.toObject();
      delete item.deliveryOtp;
      return item;
    });

    res.json({
      success: true,
      count: orders.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      orders: sanitizedOrders,
    });
  } catch (error) {
    next(error);
  }
};

export const trackOrder = async (req, res, next) => {
  try {
    const { orderNumber } = req.params;
    const order = await Order.findOne({ orderNumber })
      .populate('assignedDeliveryPerson', 'name phone vehicleType vehicleNumber')
      .populate('invoice', 'invoiceNumber')
      .populate('prescription', 'status originalFilename');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Security check: Only customer owner, assigned delivery person, or admin
    const isOwner = order.customer.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'STORE_ADMIN';
    const isAssignedDelivery = order.assignedDeliveryPerson?._id?.toString() === req.user._id.toString();

    if (!isOwner && !isAdmin && !isAssignedDelivery) {
      return res.status(403).json({ success: false, message: 'Access denied to this order tracking.' });
    }

    // Directly-created/imported assigned orders may not have an OTP yet. Generate it once,
    // persist it, and never regenerate it on refresh.
    if (isOwner && order.assignedDeliveryPerson && ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(order.deliveryStatus)
      && !order.deliveryOtp?.codeHash && !order.deliveryOtp?.encryptedCode && !order.deliveryOtp?.code) {
      ensureDeliveryOtp(order);
      await order.save();
    }

    // Hide delivery OTP code from delivery person and public (only visible to customer owner or admin)
    const sanitizedOrder = order.toObject();
    const delivery = await Delivery.findOne({ order: order._id }).select('latestLocation status');
    sanitizedOrder.tracking = {
      latestLocation: delivery?.latestLocation || null,
      deliveryStatus: delivery?.status || sanitizedOrder.deliveryStatus,
    };
    if (isOwner) {
      const customerOtp = decryptDeliveryOtp(sanitizedOrder.deliveryOtp);
      sanitizedOrder.deliveryOtp = customerOtp && sanitizedOrder.deliveryOtp?.expiresAt > new Date() && !sanitizedOrder.deliveryOtp?.verifiedAt
        ? { code: customerOtp, expiresAt: sanitizedOrder.deliveryOtp.expiresAt, attempts: sanitizedOrder.deliveryOtp.attempts, maxAttempts: sanitizedOrder.deliveryOtp.maxAttempts }
        : null;
    } else {
      delete sanitizedOrder.deliveryOtp;
    }

    res.json({ success: true, order: sanitizedOrder });
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const order = await Order.findById(id)
      .populate('customer', 'name email phone')
      .populate('assignedDeliveryPerson', 'name phone vehicleType vehicleNumber')
      .populate('prescription')
      .populate('invoice');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const isOwner = order.customer?._id?.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'STORE_ADMIN';
    const isAssignedDelivery = order.assignedDeliveryPerson?._id?.toString() === req.user._id.toString();

    if (!isOwner && !isAdmin && !isAssignedDelivery) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const sanitizedOrder = order.toObject();
    if (isOwner) {
      const customerOtp = decryptDeliveryOtp(sanitizedOrder.deliveryOtp);
      sanitizedOrder.deliveryOtp = customerOtp && sanitizedOrder.deliveryOtp?.expiresAt > new Date() && !sanitizedOrder.deliveryOtp?.verifiedAt
        ? { code: customerOtp, expiresAt: sanitizedOrder.deliveryOtp.expiresAt, attempts: sanitizedOrder.deliveryOtp.attempts, maxAttempts: sanitizedOrder.deliveryOtp.maxAttempts }
        : null;
    } else {
      delete sanitizedOrder.deliveryOtp;
    }

    res.json({ success: true, order: sanitizedOrder });
  } catch (error) {
    next(error);
  }
};

export const getAllOrdersAdmin = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, orderStatus, paymentStatus, search } = req.query;
    const query = {};

    if (orderStatus) {
      const statuses = orderStatus.split(',').map((status) => status.trim()).filter(Boolean);
      query.orderStatus = statuses.length > 1 ? { $in: statuses } : statuses[0];
    }
    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (search) {
      query.$or = [
        { orderNumber: new RegExp(search.trim(), 'i') },
        { 'shippingAddress.recipientName': new RegExp(search.trim(), 'i') },
        { 'shippingAddress.phone': new RegExp(search.trim(), 'i') },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [orders, total] = await Promise.all([
      Order.find(query)
        .populate('customer', 'name email phone')
        .populate('assignedDeliveryPerson', 'name phone')
        .populate('prescription', 'status originalFilename')
        .populate('invoice', 'invoiceNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
      .limit(limitNum),
      Order.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: orders.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      orders,
    });
  } catch (error) {
    next(error);
  }
};

export const updateOrderStatusAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { nextStatus, note } = req.body;

    const order = await Order.findById(id).populate('customer', 'name email phone');
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Permitted state transitions
    const validTransitions = {
      PENDING_PAYMENT: ['PAYMENT_FAILED', 'PLACED', 'CONFIRMED', 'CANCELLED'],
      PAYMENT_FAILED: ['PENDING_PAYMENT', 'CANCELLED'],
      PLACED: ['PENDING_PRESCRIPTION_REVIEW', 'CONFIRMED', 'CANCELLED'],
      PENDING_PRESCRIPTION_REVIEW: ['CONFIRMED', 'PRESCRIPTION_REJECTED', 'CANCELLED'],
      PRESCRIPTION_REJECTED: ['CANCELLED'],
      CONFIRMED: ['PREPARING', 'CANCELLED'],
      PREPARING: ['READY_FOR_DISPATCH', 'CANCELLED'],
      READY_FOR_DISPATCH: ['ASSIGNED', 'CANCELLED'],
      ASSIGNED: ['PICKED_UP', 'CANCELLED'],
      PICKED_UP: ['OUT_FOR_DELIVERY', 'DELIVERY_FAILED'],
      OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'],
      DELIVERY_FAILED: ['READY_FOR_DISPATCH', 'CANCELLED', 'RETURNED'],
      CANCELLATION_REQUESTED: ['CANCELLED', 'CONFIRMED'],
      DELIVERED: ['RETURN_REQUESTED'],
      RETURN_REQUESTED: ['RETURNED', 'DELIVERED'],
      RETURNED: ['REFUND_PENDING', 'REFUNDED'],
    };

    const allowed = validTransitions[order.orderStatus] || [];
    if (!allowed.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid state transition from "${order.orderStatus}" to "${nextStatus}". Allowed next states: [${allowed.join(', ')}]`,
      });
    }

    // Auto-generate invoice when moving to READY_FOR_DISPATCH if not already generated
    if (nextStatus === 'READY_FOR_DISPATCH' && !order.invoice) {
      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const countInvoices = await Invoice.countDocuments();
      const invoiceNumber = `INV-${todayStr}-${String(countInvoices + 1).padStart(4, '0')}`;

      const settings = (await StoreSettings.findOne()) || defaultStoreSettings;

      const invoiceItems = order.items.map((item) => ({
        medicineName: item.medicineName,
        sku: item.sku,
        batchNumber: item.allocatedBatches?.[0]?.batchNumber || 'STANDARD',
        expiryDate: new Date(),
        quantity: item.quantity,
        unitPriceMinor: item.unitPriceMinor,
        taxPercent: item.taxPercent,
        discountMinor: 0,
        lineTotalMinor: item.lineTotalMinor,
      }));

      const addressText = `${order.shippingAddress.street}, ${order.shippingAddress.city}, ${order.shippingAddress.state} - ${order.shippingAddress.postalCode}`;

      const invoice = await Invoice.create({
        invoiceNumber,
        invoiceType: 'ONLINE_ORDER',
        referenceId: order.orderNumber,
        referenceType: 'Order',
        customerDetails: {
          name: order.shippingAddress.recipientName,
          phone: order.shippingAddress.phone,
          email: order.customer?.email || '',
          addressText,
        },
        storeSnapshot: {
          storeName: settings.storeName,
          legalName: settings.legalName,
          gstin: settings.gstin,
          drugLicenseNumber: settings.drugLicenseNumber,
          addressText: typeof settings.address === 'object' ? `${settings.address.street}, ${settings.address.city}, ${settings.address.state} - ${settings.address.postalCode}, ${settings.address.country || 'India'}` : String(settings.address),
          phone: settings.phone,
          email: settings.email,
        },
        items: invoiceItems,
        subtotalMinor: order.subtotalMinor,
        discountMinor: order.discountMinor,
        taxMinor: order.taxMinor,
        deliveryFeeMinor: order.deliveryFeeMinor,
        totalMinor: order.totalMinor,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
      });

      order.invoice = invoice._id;
    }

    order.orderStatus = nextStatus;
    if (nextStatus === 'CANCELLED') order.deliveryOtp = null;
    order.statusHistory.push({
      status: nextStatus,
      note: note || `Status updated by admin to ${nextStatus}`,
      actor: req.user._id,
      timestamp: new Date(),
    });

    await order.save();

    await logAudit(req, {
      action: 'ORDER_STATUS_CHANGED',
      resourceType: 'Order',
      resourceId: order._id.toString(),
      details: { orderNumber: order.orderNumber, from: order.orderStatus, to: nextStatus, note },
    });

    emitOrderUpdate(order);

    res.json({
      success: true,
      message: `Order status updated to ${nextStatus}.`,
      order,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelOrder = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    // Role check: Customer can only cancel their own order and before dispatch
    const isOwner = order.customer.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'STORE_ADMIN';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    // Cancellation eligibility: cannot cancel if already OUT_FOR_DELIVERY or DELIVERED
    const nonCancellableStates = ['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED', 'RETURNED'];
    if (nonCancellableStates.includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Order cannot be cancelled in status: ${order.orderStatus}`,
      });
    }

    // Restore allocated inventory back to batches
    const allocationsToRestore = [];
    order.items.forEach((item) => {
      item.allocatedBatches.forEach((batchAlloc) => {
        allocationsToRestore.push({
          batch: batchAlloc.batch,
          batchNumber: batchAlloc.batchNumber,
          quantity: batchAlloc.quantity,
        });
      });
    });

    if (allocationsToRestore.length > 0) {
      await InventoryService.restoreStock(allocationsToRestore, {
        transactionType: 'CANCELLATION_RESTORE',
        referenceId: order.orderNumber,
        referenceType: 'Order',
        reason: `Restored due to order cancellation: ${reason || 'Customer requested cancellation'}`,
        actorId: req.user._id,
      });
    }

    order.orderStatus = 'CANCELLED';
    order.deliveryStatus = 'CANCELLED';
    order.deliveryOtp = null;
    order.cancellationReason = reason || 'Cancelled by user/admin';
    order.statusHistory.push({
      status: 'CANCELLED',
      note: `Order cancelled. Reason: ${order.cancellationReason}`,
      actor: req.user._id,
      timestamp: new Date(),
    });

    await order.save();

    await logAudit(req, {
      action: 'ORDER_CANCELLED',
      resourceType: 'Order',
      resourceId: order._id.toString(),
      details: { orderNumber: order.orderNumber, reason: order.cancellationReason },
    });

    emitOrderUpdate(order);

    res.json({
      success: true,
      message: 'Order cancelled successfully and stock restored to inventory.',
      order,
    });
  } catch (error) {
    next(error);
  }
};
