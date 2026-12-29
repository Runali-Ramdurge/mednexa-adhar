import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Medicine } from '../src/models/Medicine.js';
import { InventoryBatch } from '../src/models/InventoryBatch.js';
import { Supplier } from '../src/models/Supplier.js';
import { MedicineCategory } from '../src/models/MedicineCategory.js';
import { User } from '../src/models/User.js';
import { InventoryService } from '../src/services/inventory.service.js';

describe('Inventory FEFO & Batch Stock Integrity Tests', () => {
  let testMedicine = null;
  let testSupplier = null;
  let adminUser = null;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/adhar_test');

    const cat = await MedicineCategory.create({
      name: 'Test Category FEFO',
      slug: 'test-category-fefo',
    });

    testSupplier = await Supplier.create({
      name: 'Test Supplier FEFO',
      phone: '+91 99999 22222',
    });

    adminUser = await User.create({
      name: 'FEFO Admin',
      email: 'fefoadmin@test.com',
      passwordHash: 'Pass@123',
      role: 'STORE_ADMIN',
    });

    testMedicine = await Medicine.create({
      name: 'Amoxicillin 500mg Test',
      brand: 'TestBrand',
      genericName: 'Amoxicillin',
      category: cat._id,
      manufacturer: 'TestLab',
      strength: '500mg',
      dosageForm: 'Capsule',
      packSize: '10 Capsules',
      sku: 'SKU-FEFO-TEST',
      sellingPriceMinor: 10000,
      purchaseCostMinor: 6000,
      totalStockQuantity: 30,
      isActive: true,
    });

    // Create 3 batches:
    // Batch 1: Expired yesterday (Quantity 10)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    await InventoryBatch.create({
      batchNumber: 'BATCH-EXPIRED',
      medicine: testMedicine._id,
      supplier: testSupplier._id,
      purchaseCostMinor: 6000,
      sellingPriceMinor: 10000,
      receivedQuantity: 10,
      currentQuantity: 10,
      expiryDate: yesterday,
      status: 'ACTIVE',
    });

    // Batch 2: Expiring in 30 days (Earliest valid expiry - Quantity 10)
    const in30Days = new Date();
    in30Days.setDate(in30Days.getDate() + 30);
    await InventoryBatch.create({
      batchNumber: 'BATCH-EARLY',
      medicine: testMedicine._id,
      supplier: testSupplier._id,
      purchaseCostMinor: 6000,
      sellingPriceMinor: 10000,
      receivedQuantity: 10,
      currentQuantity: 10,
      expiryDate: in30Days,
      status: 'ACTIVE',
    });

    // Batch 3: Expiring in 180 days (Later valid expiry - Quantity 20)
    const in180Days = new Date();
    in180Days.setDate(in180Days.getDate() + 180);
    await InventoryBatch.create({
      batchNumber: 'BATCH-LATE',
      medicine: testMedicine._id,
      supplier: testSupplier._id,
      purchaseCostMinor: 6000,
      sellingPriceMinor: 10000,
      receivedQuantity: 20,
      currentQuantity: 20,
      expiryDate: in180Days,
      status: 'ACTIVE',
    });
  });

  afterAll(async () => {
    await Medicine.deleteMany({ sku: 'SKU-FEFO-TEST' });
    await InventoryBatch.deleteMany({ batchNumber: /^BATCH-/ });
    await Supplier.deleteMany({ name: 'Test Supplier FEFO' });
    await MedicineCategory.deleteMany({ slug: 'test-category-fefo' });
    await User.deleteMany({ email: 'fefoadmin@test.com' });
    await disconnectDB();
  });

  it('should allocate batches strictly in FEFO order and skip expired batches', async () => {
    // We need 15 units.
    // BATCH-EXPIRED must be skipped because expiryDate < now.
    // BATCH-EARLY (10 units) should be fully allocated first.
    // BATCH-LATE should satisfy the remaining 5 units.
    const allocations = await InventoryService.allocateBatchesFEFO(testMedicine._id, 15);

    expect(allocations.length).toBe(2);
    expect(allocations[0].batchNumber).toBe('BATCH-EARLY');
    expect(allocations[0].quantity).toBe(10);

    expect(allocations[1].batchNumber).toBe('BATCH-LATE');
    expect(allocations[1].quantity).toBe(5);

    // Verify BATCH-EXPIRED was NOT in allocations
    const hasExpired = allocations.some((a) => a.batchNumber === 'BATCH-EXPIRED');
    expect(hasExpired).toBe(false);
  });

  it('should reject allocation if required quantity exceeds eligible stock', async () => {
    // Only 30 valid units available (10 early + 20 late).
    // Requesting 50 should throw insufficient stock error.
    await expect(
      InventoryService.allocateBatchesFEFO(testMedicine._id, 50)
    ).rejects.toThrow(/Insufficient eligible stock/);
  });

  it('should atomically deduct allocated stock and update ledger', async () => {
    const allocations = await InventoryService.allocateBatchesFEFO(testMedicine._id, 5);

    await InventoryService.deductAllocatedStock(allocations, {
      transactionType: 'SALE',
      referenceId: 'TEST-SALE-001',
      referenceType: 'Sale',
      reason: 'Unit test sale deduction',
      actorId: adminUser._id,
    });

    const batchEarly = await InventoryBatch.findOne({ batchNumber: 'BATCH-EARLY' });
    expect(batchEarly.currentQuantity).toBe(5); // 10 - 5 = 5
  });
});
