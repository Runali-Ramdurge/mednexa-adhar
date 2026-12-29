import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { Medicine } from '../src/models/Medicine.js';
import { MedicineCategory } from '../src/models/MedicineCategory.js';
import { Supplier } from '../src/models/Supplier.js';
import { InventoryBatch } from '../src/models/InventoryBatch.js';
import { Sale } from '../src/models/Sale.js';
import { Invoice } from '../src/models/Invoice.js';

describe('Point of Sale (POS) & Billing Verification Tests', () => {
  let adminToken = '';
  let testMedicine = null;
  let testBatch = null;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/adhar_test');

    await User.deleteMany({ email: 'posadmin@test.com' });
    await MedicineCategory.deleteMany({ slug: 'pos-test-cat' });
    await Supplier.deleteMany({ phone: '+91 99999 33333' });
    await Medicine.deleteMany({ sku: 'SKU-POS-TEST' });
    await InventoryBatch.deleteMany({ batchNumber: 'POS-BATCH-01' });

    const admin = await User.create({
      name: 'POS Cashier Admin',
      email: 'posadmin@test.com',
      passwordHash: 'Pass@123',
      role: 'STORE_ADMIN',
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'posadmin@test.com', password: 'Pass@123' });
    adminToken = loginRes.body.token;

    const cat = await MedicineCategory.create({
      name: 'POS Test Category',
      slug: 'pos-test-cat',
    });

    const sup = await Supplier.create({
      name: 'POS Supplier',
      phone: '+91 99999 33333',
    });

    testMedicine = await Medicine.create({
      name: 'Paracetamol 500mg POS',
      brand: 'PharmaBrand',
      genericName: 'Paracetamol',
      category: cat._id,
      manufacturer: 'PharmaLab',
      strength: '500mg',
      dosageForm: 'Tablet',
      packSize: '10 Tablets',
      sku: 'SKU-POS-TEST',
      sellingPriceMinor: 5000, // Rs 50.00
      purchaseCostMinor: 3000,
      taxRatePercent: 12,
      totalStockQuantity: 100,
      isActive: true,
    });

    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);

    testBatch = await InventoryBatch.create({
      batchNumber: 'POS-BATCH-01',
      medicine: testMedicine._id,
      supplier: sup._id,
      purchaseCostMinor: 3000,
      sellingPriceMinor: 5000,
      receivedQuantity: 100,
      currentQuantity: 100,
      expiryDate: futureDate,
      status: 'ACTIVE',
    });
  });

  it('should calculate bill subtotal, tax, and discount accurately on server', async () => {
    const res = await request(app)
      .post('/api/pos/calculate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        items: [{ medicineId: testMedicine._id, quantity: 4 }],
        discountPercentage: 10,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const calc = res.body.calculation;
    // 4 * 5000 = 20000 minor units (Rs. 200)
    expect(calc.subtotalMinor).toBe(20000);
    // 10% discount = 2000 minor units (Rs. 20)
    expect(calc.discountMinor).toBe(2000);
    // Net total = 18000 (Rs. 180.00)
    expect(calc.totalAmountMinor).toBe(18000);
  });

  it('should complete sale, deduct batch inventory, and issue invoice', async () => {
    const res = await request(app)
      .post('/api/pos/checkout')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        customerName: 'Anand Kumar',
        customerPhone: '+91 98888 77777',
        items: [{ medicineId: testMedicine._id, quantity: 2 }],
        paymentMethod: 'CASH',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.sale).toBeDefined();
    expect(res.body.invoice).toBeDefined();
    expect(res.body.sale.paymentStatus).toBe('PAID');

    // Verify stock deducted
    const batch = await InventoryBatch.findById(testBatch._id);
    expect(batch.currentQuantity).toBe(98); // 100 - 2 = 98

    // Verify invoice snapshot
    expect(res.body.invoice.items.length).toBe(1);
    expect(res.body.invoice.items[0].batchNumber).toBe('POS-BATCH-01');
    expect(res.body.invoice.paymentStatus).toBe('PAID');
  });

  afterAll(async () => {
    await User.deleteMany({ email: 'posadmin@test.com' });
    await MedicineCategory.deleteMany({ slug: 'pos-test-cat' });
    await Supplier.deleteMany({ phone: '+91 99999 33333' });
    await Medicine.deleteMany({ sku: 'SKU-POS-TEST' });
    await InventoryBatch.deleteMany({ batchNumber: 'POS-BATCH-01' });
    await Sale.deleteMany({ saleNumber: /^POS-/ });
    await Invoice.deleteMany({ invoiceNumber: /^INV-/ });
    await disconnectDB();
  });
});
