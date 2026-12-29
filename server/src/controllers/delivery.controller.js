import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Order } from '../models/Order.js';
import { Delivery } from '../models/Delivery.js';
import { DeliveryAttempt } from '../models/DeliveryAttempt.js';
import { Payment } from '../models/Payment.js';
import { logAudit } from '../utils/audit.js';
import { emitDeliveryAssigned, emitDeliveryLocation, emitOrderUpdate } from '../sockets/index.js';
import { ensureDeliveryOtp, verifyDeliveryOtp as verifyOtpValue } from '../utils/deliveryOtp.js';

// ======================== ADMIN ENDPOINTS ========================

export const createDeliveryPerson = async (req, res, next) => {
  try {
    const { name, email, password, phone, vehicleType, vehicleNumber } = req.body;

    if (!name || !email || !password || !phone) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, password, and phone number are required.',
      });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const deliveryPerson = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash: password,
      phone,
      role: 'DELIVERY_PERSON',
      vehicleType: vehicleType || 'Bike',
      vehicleNumber: vehicleNumber || '',
      deliveryStatus: 'IDLE',
      isActive: true,
    });

    await logAudit(req, {
      action: 'DELIVERY_PERSON_CREATED',
      resourceType: 'User',
      resourceId: deliveryPerson._id.toString(),
      details: { name: deliveryPerson.name, email: deliveryPerson.email },
    });

    res.status(201).json({
      success: true,
      message: 'Delivery person account created successfully.',
      deliveryPerson,
    });
  } catch (error) {
    next(error);
  }
};

export const getDeliveryPersonnel = async (req, res, next) => {
  try {
    const personnel = await User.find({ role: 'DELIVERY_PERSON' })
      .select('-passwordHash')
      .sort({ name: 1, firstName: 1 });

    const formatted = personnel.map((p) => {
      const obj = p.toObject ? p.toObject() : { ...p };
      if (!obj.name && (obj.firstName || obj.lastName)) {
        obj.name = [obj.firstName, obj.lastName].filter(Boolean).join(' ').trim();
      }
      return obj;
    });

    res.json({ success: true, count: formatted.length, personnel: formatted });
  } catch (error) {
    next(error);
  }
};

export const toggleDeliveryPersonStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const person = await User.findOne({ _id: id, role: 'DELIVERY_PERSON' });
    if (!person) {
      return res.status(404).json({ success: false, message: 'Delivery person not found.' });
    }

    person.isActive = !person.isActive;
    await person.save();

    await logAudit(req, {
      action: 'DELIVERY_PERSON_STATUS_TOGGLED',
      resourceType: 'User',
      resourceId: person._id.toString(),
      details: { isActive: person.isActive },
    });

    res.json({
      success: true,
      message: `Delivery personnel account ${person.isActive ? 'activated' : 'deactivated'}.`,
      person,
    });
  } catch (error) {
    next(error);
  }
};

export const assignOrderToDelivery = async (req, res, next) => {
  try {
    const { orderId, deliveryPersonId } = req.body;

    if (!orderId || !deliveryPersonId) {
      return res.status(400).json({
        success: false,
        message: 'Order ID and Delivery Person ID are required.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Order ID format.',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(deliveryPersonId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Delivery Person ID format.',
      });
    }

    const order = await Order.findById(orderId).populate('customer', 'name email phone');
    if (!order) {
      return res.status(404).json({ success: false, message: 'Order not found.' });
    }

    const person = await User.findOne({ _id: deliveryPersonId, role: 'DELIVERY_PERSON', isActive: true });
    if (!person) {
      return res.status(404).json({ success: false, message: 'Active delivery person not found.' });
    }

    // Ensure person has derived name for note and schema integrity
    if (!person.name && (person.firstName || person.lastName)) {
      person.name = [person.firstName, person.lastName].filter(Boolean).join(' ').trim();
    }
    const agentDisplayName = person.name || person.email || 'Delivery Agent';

    // Order must be in assignable state
    const assignableStates = ['READY_FOR_DISPATCH', 'CONFIRMED', 'PREPARING', 'ASSIGNED', 'DELIVERY_FAILED'];
    if (!assignableStates.includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: `Order cannot be assigned in status: ${order.orderStatus}`,
      });
    }

    // Idempotent retry: if already assigned to this delivery person, return cleanly without duplicate history
    if (
      order.orderStatus === 'ASSIGNED' &&
      order.assignedDeliveryPerson?.toString() === person._id.toString()
    ) {
      if (ensureDeliveryOtp(order)) await order.save();
      const existingDelivery = await Delivery.findOne({ $or: [{ order: order._id }, { orderId: order._id }] });
      return res.json({
        success: true,
        message: `Order is already assigned to ${agentDisplayName}.`,
        order,
        delivery: existingDelivery,
      });
    }

    // Never replace an active assignment as a side effect of a retry or a
    // request made with a different delivery person.
    if (order.orderStatus === 'ASSIGNED' && order.assignedDeliveryPerson) {
      return res.status(409).json({
        success: false,
        message: 'Order is already assigned to another delivery person.',
      });
    }

    const previousDeliveryStatus = person.deliveryStatus;

    // Safe multi-step persistence so failed database operations do not leave order falsely marked as assigned
    // 1. Update and save person status first
    person.deliveryStatus = 'ON_DELIVERY';
    await person.save();

    // 2. Find or create delivery record
    let delivery;
    try {
      delivery = await Delivery.findOne({ $or: [{ order: order._id }, { orderId: order._id }] });
      if (delivery) {
        delivery.deliveryPerson = person._id;
        delivery.deliveryPersonId = person._id;
        delivery.deliveryPersonName = agentDisplayName;
        delivery.deliveryPersonPhone = person.phone || '';
        delivery.status = 'ASSIGNED';
        delivery.assignedAt = new Date();
        await delivery.save();
      } else {
        delivery = await Delivery.create({
          order: order._id,
          orderId: order._id,
          deliveryPerson: person._id,
          deliveryPersonId: person._id,
          deliveryPersonName: agentDisplayName,
          deliveryPersonPhone: person.phone || '',
          assignedBy: req.user._id,
          status: 'ASSIGNED',
          assignedAt: new Date(),
        });
      }
    } catch (deliveryErr) {
      person.deliveryStatus = previousDeliveryStatus;
      await person.save().catch(() => {});
      throw deliveryErr;
    }

    // 3. Update order state only after person and delivery successfully persisted
    try {
      order.assignedDeliveryPerson = person._id;
      order.orderStatus = 'ASSIGNED';
      order.deliveryStatus = 'ASSIGNED';
      const shouldGenerateOtp = ensureDeliveryOtp(order);
      order.statusHistory.push({
        status: 'ASSIGNED',
        note: `Assigned to delivery agent: ${agentDisplayName} (${person.phone || 'No phone'})`,
        actor: req.user._id,
        timestamp: new Date(),
      });
      if (shouldGenerateOtp) order.markModified('deliveryOtp');
      await order.save();
    } catch (orderErr) {
      if (delivery) {
        await Delivery.deleteOne({ _id: delivery._id }).catch(() => {});
      }
      person.deliveryStatus = previousDeliveryStatus;
      await person.save().catch(() => {});
      throw orderErr;
    }

    await logAudit(req, {
      action: 'DELIVERY_ORDER_ASSIGNED',
      resourceType: 'Order',
      resourceId: order._id.toString(),
      details: { orderNumber: order.orderNumber, deliveryPersonName: agentDisplayName },
    });

    emitDeliveryAssigned(person._id.toString(), order);
    emitOrderUpdate(order);

    res.json({
      success: true,
      message: `Order successfully assigned to ${agentDisplayName}.`,
      order,
      delivery,
    });
  } catch (error) {
    next(error);
  }
};

// ======================== DELIVERY PERSON WORKFLOW ========================

export const getMyDeliveries = async (req, res, next) => {
  try {
    const { status } = req.query;
    const query = { assignedDeliveryPerson: req.user._id };

    if (status === 'active') {
      query.deliveryStatus = { $in: ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'] };
    } else if (status === 'completed') {
      query.deliveryStatus = 'DELIVERED';
    } else if (status === 'failed') {
      query.deliveryStatus = 'FAILED';
    }

    const orders = await Order.find(query)
      .populate('customer', 'name phone')
      .sort({ updatedAt: -1 });

    // Sanitized: Delivery person does not see the customer OTP code
    const sanitized = orders.map((o) => {
      const obj = o.toObject();
      delete obj.deliveryOtp;
      return obj;
    });

    res.json({ success: true, count: sanitized.length, deliveries: sanitized });
  } catch (error) {
    next(error);
  }
};

export const getMyDeliveryDetails = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findOne({
      _id: orderId,
      assignedDeliveryPerson: req.user._id,
    }).populate('customer', 'name phone');

    if (!order) {
      return res.status(404).json({ success: false, message: 'Assigned delivery order not found.' });
    }

    const delivery = await Delivery.findOne({ order: order._id });
    const attempts = await DeliveryAttempt.find({ order: order._id }).sort({ timestamp: -1 });

    const sanitized = order.toObject();
    delete sanitized.deliveryOtp;

    res.json({
      success: true,
      order: sanitized,
      delivery,
      attempts,
    });
  } catch (error) {
    next(error);
  }
};

export const reportDeliveryLocation = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { latitude, longitude, accuracy, recordedAt } = req.body;
    const lat = Number(latitude);
    const lng = Number(longitude);
    const accuracyValue = accuracy === undefined ? undefined : Number(accuracy);
    const timestamp = recordedAt ? new Date(recordedAt) : new Date();

    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ success: false, message: 'Valid latitude and longitude are required.' });
    }
    if (accuracyValue !== undefined && (!Number.isFinite(accuracyValue) || accuracyValue < 0)) {
      return res.status(400).json({ success: false, message: 'Accuracy must be a non-negative number.' });
    }
    if (Number.isNaN(timestamp.getTime()) || timestamp.getTime() > Date.now() + 5 * 60 * 1000) {
      return res.status(400).json({ success: false, message: 'Location timestamp is invalid or too far in the future.' });
    }

    const order = await Order.findOne({
      _id: orderId,
      assignedDeliveryPerson: req.user._id,
      deliveryStatus: { $in: ['PICKED_UP', 'OUT_FOR_DELIVERY'] },
    });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Active assigned delivery not found.' });
    }

    const delivery = await Delivery.findOneAndUpdate(
      { order: order._id, deliveryPerson: req.user._id },
      { latestLocation: { latitude: lat, longitude: lng, ...(accuracyValue !== undefined && { accuracy: accuracyValue }), recordedAt: timestamp } },
      { new: true, runValidators: true }
    );
    if (!delivery) {
      return res.status(404).json({ success: false, message: 'Delivery assignment record not found.' });
    }

    emitDeliveryLocation(order._id.toString(), delivery.latestLocation);
    res.json({ success: true, location: delivery.latestLocation });
  } catch (error) {
    next(error);
  }
};

export const confirmPickup = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findOne({ _id: orderId, assignedDeliveryPerson: req.user._id });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Assigned delivery order not found.' });
    }

    if (order.deliveryStatus !== 'ASSIGNED') {
      return res.status(400).json({
        success: false,
        message: `Cannot confirm pickup in status: ${order.deliveryStatus}. Must be ASSIGNED.`,
      });
    }

    order.orderStatus = 'PICKED_UP';
    order.deliveryStatus = 'PICKED_UP';
    order.statusHistory.push({
      status: 'PICKED_UP',
      note: 'Package picked up from pharmacy store by delivery person.',
      actor: req.user._id,
      timestamp: new Date(),
    });
    await order.save();

    await Delivery.findOneAndUpdate(
      { order: order._id },
      { status: 'PICKED_UP', pickedUpAt: new Date() }
    );

    emitOrderUpdate(order);

    res.json({ success: true, message: 'Package pickup confirmed.', order });
  } catch (error) {
    next(error);
  }
};

export const markOutForDelivery = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const order = await Order.findOne({ _id: orderId, assignedDeliveryPerson: req.user._id });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Assigned delivery order not found.' });
    }

    if (order.deliveryStatus !== 'PICKED_UP') {
      return res.status(400).json({
        success: false,
        message: `Cannot mark out for delivery in status: ${order.deliveryStatus}. Must be PICKED_UP first.`,
      });
    }

    order.orderStatus = 'OUT_FOR_DELIVERY';
    order.deliveryStatus = 'OUT_FOR_DELIVERY';
    order.statusHistory.push({
      status: 'OUT_FOR_DELIVERY',
      note: 'Out for doorstep delivery.',
      actor: req.user._id,
      timestamp: new Date(),
    });
    await order.save();

    await Delivery.findOneAndUpdate(
      { order: order._id },
      { status: 'OUT_FOR_DELIVERY', outForDeliveryAt: new Date() }
    );

    emitOrderUpdate(order);

    res.json({ success: true, message: 'Order marked out for delivery.', order });
  } catch (error) {
    next(error);
  }
};

export const verifyDeliveryOtp = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { otp } = req.body;

    if (!/^\d{6}$/.test(String(otp || '').trim())) {
      return res.status(400).json({ success: false, message: 'Customer delivery OTP is required.' });
    }

    const order = await Order.findOne({ _id: orderId, assignedDeliveryPerson: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Assigned delivery order not found.' });
    }

    if (order.deliveryStatus === 'DELIVERED') {
      return res.status(400).json({ success: false, message: 'Order has already been confirmed as delivered.' });
    }

    if (order.deliveryStatus !== 'OUT_FOR_DELIVERY') {
      return res.status(400).json({
        success: false,
        message: 'Order must be OUT_FOR_DELIVERY before completing delivery verification.',
      });
    }

    if (order.paymentMethod === 'COD' && order.paymentStatus !== 'PAID') {
      return res.status(400).json({
        success: false,
        message: 'Record COD collection before completing delivery.',
      });
    }

    const otpData = order.deliveryOtp;
    if (!otpData || (!otpData.codeHash && !otpData.code)) {
      return res.status(400).json({ success: false, message: 'No delivery OTP configured for this order.' });
    }

    // Check attempts limit
    if (otpData.attempts >= otpData.maxAttempts) {
      return res.status(403).json({
        success: false,
        message: 'Maximum OTP verification attempts exceeded. Please contact store management.',
      });
    }

    // Check expiration
    if (otpData.expiresAt && new Date() > new Date(otpData.expiresAt)) {
      return res.status(400).json({ success: false, message: 'Delivery OTP has expired.' });
    }

    if (!verifyOtpValue(otp.trim(), otpData)) {
      otpData.attempts += 1;
      await order.save();

      return res.status(400).json({
        success: false,
        message: `Incorrect OTP. Attempts remaining: ${otpData.maxAttempts - otpData.attempts}`,
      });
    }

    // Correct OTP verified!
    const delivery = await Delivery.findOne({ order: order._id });

    order.orderStatus = 'DELIVERED';
    order.deliveryStatus = 'DELIVERED';
    otpData.verifiedAt = new Date();
    otpData.code = null;
    otpData.codeHash = null;
    otpData.encryptedCode = null;
    otpData.encryptionIv = null;
    otpData.encryptionTag = null;
    order.statusHistory.push({
      status: 'DELIVERED',
      note: 'Delivered to customer doorstep and verified with OTP.',
      actor: req.user._id,
      timestamp: new Date(),
    });
    await order.save();

    if (delivery) {
      delivery.status = 'DELIVERED';
      delivery.deliveredAt = new Date();
      await delivery.save();

      await DeliveryAttempt.create({
        delivery: delivery._id,
        order: order._id,
        deliveryPerson: req.user._id,
        attemptNumber: (delivery.attemptsCount || 0) + 1,
        status: 'SUCCESS',
        notes: 'Doorstep OTP verified successfully',
      });
    }

    await User.findByIdAndUpdate(req.user._id, { deliveryStatus: 'IDLE' });

    await logAudit(req, {
      action: 'ORDER_DELIVERED_SUCCESS',
      resourceType: 'Order',
      resourceId: order._id.toString(),
      details: { orderNumber: order.orderNumber, deliveryPerson: req.user.name },
    });

    emitOrderUpdate(order);

    res.json({
      success: true,
      message: 'Delivery verified successfully via OTP. Order marked as DELIVERED.',
      order,
    });
  } catch (error) {
    next(error);
  }
};

export const reportFailedDelivery = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { failureReason = req.body.reason, notes } = req.body;

    if (!failureReason || failureReason.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'A mandatory failure reason (minimum 5 characters) is required.',
      });
    }

    const order = await Order.findOne({ _id: orderId, assignedDeliveryPerson: req.user._id });
    if (!order) {
      return res.status(404).json({ success: false, message: 'Assigned delivery order not found.' });
    }

    order.orderStatus = 'DELIVERY_FAILED';
    order.deliveryStatus = 'FAILED';
    order.deliveryOtp = null;
    order.failureReason = failureReason.trim();
    order.statusHistory.push({
      status: 'DELIVERY_FAILED',
      note: `Delivery attempt failed: ${failureReason.trim()} (${notes || ''})`,
      actor: req.user._id,
      timestamp: new Date(),
    });
    await order.save();

    const delivery = await Delivery.findOne({ order: order._id });
    if (delivery) {
      delivery.status = 'FAILED';
      delivery.failedAt = new Date();
      delivery.failedReason = failureReason.trim();
      delivery.attemptsCount = (delivery.attemptsCount || 0) + 1;
      await delivery.save();

      await DeliveryAttempt.create({
        delivery: delivery._id,
        order: order._id,
        deliveryPerson: req.user._id,
        attemptNumber: delivery.attemptsCount,
        status: 'FAILED',
        failureReason: failureReason.trim(),
        notes: notes || '',
      });
    }

    await User.findByIdAndUpdate(req.user._id, { deliveryStatus: 'IDLE' });

    await logAudit(req, {
      action: 'DELIVERY_ATTEMPT_FAILED',
      resourceType: 'Order',
      resourceId: order._id.toString(),
      details: { orderNumber: order.orderNumber, reason: failureReason.trim() },
    });

    emitOrderUpdate(order);

    res.json({
      success: true,
      message: 'Delivery failure recorded.',
      order,
    });
  } catch (error) {
    next(error);
  }
};
