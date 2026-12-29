import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Order } from '../src/models/Order.js';
import { Delivery } from '../src/models/Delivery.js';
import { Medicine } from '../src/models/Medicine.js';
import { MedicineCategory } from '../src/models/MedicineCategory.js';
import { Payment } from '../src/models/Payment.js';

describe('Dispatch Order Assignment & Validation Verification Tests', () => {
  let adminToken = '';
  let customerToken = '';
  let otherCustomerToken = '';
  let deliveryToken = '';
  let deliveryAgent = null;
  let testOrder = null;
  let completedOrder = null;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/adhar_test');

    // Clean up test data
    await User.deleteMany({ email: /@testdispatch\.com$/ });
    await Order.deleteMany({ orderNumber: /^ORD-TEST-DISPATCH/ });
    await Delivery.deleteMany({});
    await Medicine.deleteMany({ sku: 'MED-DISPATCH-TEST' });
    await MedicineCategory.deleteMany({ slug: 'dispatch-cat-test' });

    // 1. Create Store Admin
    const admin = await User.create({
      name: 'Dispatch Admin',
      email: 'admin@testdispatch.com',
      passwordHash: 'Pass@12345',
      role: 'STORE_ADMIN',
      isActive: true,
    });

    const adminLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@testdispatch.com', password: 'Pass@12345' });
    adminToken = adminLoginRes.body.token;

    // 2. Create Customer
    const customer = await User.create({
      name: 'Dispatch Customer',
      email: 'customer@testdispatch.com',
      passwordHash: 'Pass@12345',
      role: 'CUSTOMER',
      isActive: true,
    });

    const custLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'customer@testdispatch.com', password: 'Pass@12345' });
    customerToken = custLoginRes.body.token;

    await User.create({
      name: 'Other Dispatch Customer',
      email: 'other-customer@testdispatch.com',
      passwordHash: 'Pass@12345',
      role: 'CUSTOMER',
      isActive: true,
    });
    const otherLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'other-customer@testdispatch.com', password: 'Pass@12345' });
    otherCustomerToken = otherLoginRes.body.token;

    // 3. Create Delivery Person with firstName/lastName (reproducing master seed data structure)
    deliveryAgent = await User.create({
      firstName: 'Ramesh',
      lastName: 'Kumar',
      email: 'delivery@testdispatch.com',
      passwordHash: 'Pass@12345',
      phone: '+91 98765 43219',
      role: 'DELIVERY_PERSON',
      vehicleType: 'Motorcycle',
      vehicleNumber: 'KA-01-XY-9999',
      deliveryStatus: 'IDLE',
      isActive: true,
    });

    const deliveryLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'delivery@testdispatch.com', password: 'Pass@12345' });
    deliveryToken = deliveryLoginRes.body.token;

    // 4. Create Category & Medicine
    const cat = await MedicineCategory.create({
      name: 'Dispatch Test Category',
      slug: 'dispatch-cat-test',
    });

    const med = await Medicine.create({
      name: 'Paracetamol 500mg Dispatch Test',
      brand: 'TestPharma',
      genericName: 'Paracetamol',
      category: cat._id,
      manufacturer: 'LabTest',
      strength: '500mg',
      dosageForm: 'Tablet',
      packSize: '10 Tablets',
      sku: 'MED-DISPATCH-TEST',
      sellingPriceMinor: 5000,
      purchaseCostMinor: 3000,
      taxRatePercent: 12,
      totalStockQuantity: 100,
      isActive: true,
    });

    // 5. Create Order in READY_FOR_DISPATCH status
    testOrder = await Order.create({
      orderNumber: 'ORD-TEST-DISPATCH-001',
      customer: customer._id,
      items: [
        {
          medicine: med._id,
          medicineName: med.name,
          sku: med.sku,
          quantity: 2,
          unitPriceMinor: 5000,
          purchaseCostMinor: 3000,
          taxPercent: 12,
          lineTotalMinor: 10000,
        },
      ],
      shippingAddress: {
        recipientName: 'Rahul Sharma',
        phone: '+91 98765 00002',
        street: 'Flat 402, Green Glen Layout, Bellandur',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560103',
      },
      subtotalMinor: 10000,
      discountMinor: 0,
      taxMinor: 1200,
      deliveryFeeMinor: 4000,
      totalMinor: 15200,
      paymentMethod: 'COD',
      paymentStatus: 'PENDING',
      orderStatus: 'READY_FOR_DISPATCH',
      deliveryStatus: 'PENDING_DISPATCH',
    });

    await Payment.create({
      paymentNumber: 'PAY-TEST-DISPATCH-001-COD',
      order: testOrder._id,
      customer: customer._id,
      gateway: 'COD',
      amountMinor: testOrder.totalMinor,
      status: 'CREATED',
    });

    // 6. Create Order in DELIVERED status (not eligible for dispatch assignment)
    completedOrder = await Order.create({
      orderNumber: 'ORD-TEST-DISPATCH-002',
      customer: customer._id,
      items: [
        {
          medicine: med._id,
          medicineName: med.name,
          sku: med.sku,
          quantity: 1,
          unitPriceMinor: 5000,
          purchaseCostMinor: 3000,
          taxPercent: 12,
          lineTotalMinor: 5000,
        },
      ],
      shippingAddress: {
        recipientName: 'Test Recipient',
        phone: '+91 98765 00003',
        street: 'MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
      },
      subtotalMinor: 5000,
      taxMinor: 600,
      totalMinor: 5600,
      paymentMethod: 'ONLINE',
      paymentStatus: 'PAID',
      orderStatus: 'DELIVERED',
      deliveryStatus: 'DELIVERED',
    });
  });

  afterAll(async () => {
    await User.deleteMany({ email: /@testdispatch\.com$/ });
    await Order.deleteMany({ orderNumber: /^ORD-TEST-DISPATCH/ });
    await Payment.deleteMany({ paymentNumber: /^PAY-TEST-DISPATCH/ });
    await Delivery.deleteMany({});
    await Medicine.deleteMany({ sku: 'MED-DISPATCH-TEST' });
    await MedicineCategory.deleteMany({ slug: 'dispatch-cat-test' });
    await disconnectDB();
  });

  it('1. GET /api/delivery/personnel should return delivery agents with derived full name', async () => {
    const res = await request(app)
      .get('/api/delivery/personnel')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.personnel)).toBe(true);

    const found = res.body.personnel.find((p) => p.email === 'delivery@testdispatch.com');
    expect(found).toBeDefined();
    expect(found.name).toBe('Ramesh Kumar');
  });

  it('2. POST /api/delivery/assign should succeed for eligible order and persist assignment', async () => {
    const res = await request(app)
      .post('/api/delivery/assign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderId: testOrder._id.toString(),
        deliveryPersonId: deliveryAgent._id.toString(),
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain('Ramesh Kumar');

    // Verify order in database
    const updatedOrder = await Order.findById(testOrder._id);
    expect(updatedOrder.orderStatus).toBe('ASSIGNED');
    expect(updatedOrder.deliveryStatus).toBe('ASSIGNED');
    expect(updatedOrder.assignedDeliveryPerson.toString()).toBe(deliveryAgent._id.toString());

    // Verify note in statusHistory
    const lastHistory = updatedOrder.statusHistory[updatedOrder.statusHistory.length - 1];
    expect(lastHistory.status).toBe('ASSIGNED');
    expect(lastHistory.note).toContain('Ramesh Kumar');
    expect(lastHistory.note).not.toContain('undefined');

    // Verify delivery record in database
    const delivery = await Delivery.findOne({ order: testOrder._id });
    expect(delivery).toBeDefined();
    expect(delivery.deliveryPerson.toString()).toBe(deliveryAgent._id.toString());
    expect(delivery.status).toBe('ASSIGNED');

    // Verify agent status updated
    const updatedAgent = await User.findById(deliveryAgent._id);
    expect(updatedAgent.deliveryStatus).toBe('ON_DELIVERY');
  });

  it('3. POST /api/delivery/assign should handle idempotent retry cleanly', async () => {
    const res = await request(app)
      .post('/api/delivery/assign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderId: testOrder._id.toString(),
        deliveryPersonId: deliveryAgent._id.toString(),
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain('already assigned');

    // Ensure no duplicate delivery records
    const deliveryCount = await Delivery.countDocuments({ order: testOrder._id });
    expect(deliveryCount).toBe(1);
  });

  it('3a. POST /api/deliveries/:orderId/location should persist valid GPS for the assigned delivery person', async () => {
    await Order.findByIdAndUpdate(testOrder._id, {
      orderStatus: 'OUT_FOR_DELIVERY',
      deliveryStatus: 'OUT_FOR_DELIVERY',
    });

    const res = await request(app)
      .post(`/api/deliveries/${testOrder._id}/location`)
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({ latitude: 12.9716, longitude: 77.5946, accuracy: 8, recordedAt: new Date().toISOString() });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.location.latitude).toBe(12.9716);
    const delivery = await Delivery.findOne({ order: testOrder._id });
    expect(delivery.latestLocation.longitude).toBe(77.5946);
  });

  it('3b. POST /api/deliveries/:orderId/location should reject invalid coordinates', async () => {
    const res = await request(app)
      .post(`/api/deliveries/${testOrder._id}/location`)
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({ latitude: 91, longitude: 77.5946 });

    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Valid latitude and longitude');
  });

  it('3c. GET /api/orders/track/:orderNumber should return one stable OTP only to the owning customer', async () => {
    const first = await request(app)
      .get(`/api/orders/track/${testOrder.orderNumber}`)
      .set('Authorization', `Bearer ${customerToken}`);
    const second = await request(app)
      .get(`/api/orders/track/${testOrder.orderNumber}`)
      .set('Authorization', `Bearer ${customerToken}`);

    expect(first.status).toBe(200);
    expect(first.body.order.deliveryOtp.code).toMatch(/^\d{6}$/);
    expect(second.body.order.deliveryOtp.code).toBe(first.body.order.deliveryOtp.code);
  });

  it('3d. Delivery details never expose the customer OTP and correct OTP completes delivery', async () => {
    const tracking = await request(app)
      .get(`/api/orders/track/${testOrder.orderNumber}`)
      .set('Authorization', `Bearer ${customerToken}`);
    const details = await request(app)
      .get(`/api/deliveries/my-deliveries/${testOrder._id}`)
      .set('Authorization', `Bearer ${deliveryToken}`);
    expect(details.body.order.deliveryOtp).toBeUndefined();

    const collected = await request(app)
      .post('/api/payments/cod/collect')
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({ orderId: testOrder._id.toString(), amountMinor: testOrder.totalMinor });
    expect(collected.status).toBe(200);
    expect(collected.body.payment.status).toBe('CAPTURED');
    expect(collected.body.order.paymentStatus).toBe('PAID');

    const verified = await request(app)
      .post(`/api/deliveries/${testOrder._id}/verify-otp`)
      .set('Authorization', `Bearer ${deliveryToken}`)
      .send({ otp: tracking.body.order.deliveryOtp.code });
    expect(verified.status).toBe(200);
    expect(verified.body.order.deliveryStatus).toBe('DELIVERED');

    const after = await Order.findById(testOrder._id);
    expect(after.deliveryOtp.codeHash).toBeNull();
    expect(after.deliveryOtp.verifiedAt).toBeTruthy();
  });

  it('3e. Another customer cannot retrieve the order OTP', async () => {
    const res = await request(app)
      .get(`/api/orders/track/${testOrder.orderNumber}`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    expect(res.status).toBe(403);
    expect(res.body.order).toBeUndefined();
  });

  it('4. POST /api/delivery/assign should reject missing delivery-person ID with meaningful response', async () => {
    const res = await request(app)
      .post('/api/delivery/assign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderId: testOrder._id.toString(),
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Delivery Person ID are required');
  });

  it('5. POST /api/delivery/assign should reject invalid order ID format', async () => {
    const res = await request(app)
      .post('/api/delivery/assign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderId: 'invalid-order-123',
        deliveryPersonId: deliveryAgent._id.toString(),
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Invalid Order ID format');
  });

  it('6. POST /api/delivery/assign should reject an order not eligible for dispatch', async () => {
    const res = await request(app)
      .post('/api/delivery/assign')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderId: completedOrder._id.toString(),
        deliveryPersonId: deliveryAgent._id.toString(),
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('cannot be assigned in status: DELIVERED');

    // Verify completed order status was untouched
    const orderCheck = await Order.findById(completedOrder._id);
    expect(orderCheck.orderStatus).toBe('DELIVERED');
  });

  it('7. POST /api/delivery/assign should block unauthorized users (403 Forbidden)', async () => {
    const res = await request(app)
      .post('/api/delivery/assign')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: testOrder._id.toString(),
        deliveryPersonId: deliveryAgent._id.toString(),
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('8. POST /api/delivery/assign should block unauthenticated requests (401 Unauthorized)', async () => {
    const res = await request(app)
      .post('/api/delivery/assign')
      .send({
        orderId: testOrder._id.toString(),
        deliveryPersonId: deliveryAgent._id.toString(),
      });

    expect(res.status).toBe(401);
  });
});
