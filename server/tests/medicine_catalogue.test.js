import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Medicine } from '../src/models/Medicine.js';
import { MedicineCategory } from '../src/models/MedicineCategory.js';

describe('Medicine catalogue pricing integrity', () => {
  let category;

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/adhar_test');
    await Medicine.deleteMany({ sku: /^TEST-PRICE-/ });
    await MedicineCategory.deleteMany({ slug: 'test-price-category' });
    category = await MedicineCategory.create({ name: 'Test Price Category', slug: 'test-price-category' });
  });

  afterAll(async () => {
    await Medicine.deleteMany({ sku: /^TEST-PRICE-/ });
    await MedicineCategory.deleteMany({ slug: 'test-price-category' });
    await disconnectDB();
  });

  it('keeps an unavailable price null instead of serializing it as zero', async () => {
    const medicine = await Medicine.create({
      name: 'Reference Test Medicine', brand: 'Reference entry', genericName: 'Test ingredient',
      category: category._id, strength: 'Not verified', dosageForm: 'Other', packSize: 'Not verified',
      sku: 'TEST-PRICE-NULL', sellingPriceMinor: null, purchaseCostMinor: null,
      catalogStatus: 'REFERENCE_ONLY', totalStockQuantity: 0,
    });

    expect(medicine.sellingPriceMinor).toBeNull();
    expect(medicine.sellingPrice).toBeNull();
    expect(medicine.toJSON().sellingPrice).toBeNull();
  });

  it('preserves a valid positive price in minor INR units', async () => {
    const medicine = await Medicine.create({
      name: 'Verified Test Medicine', brand: 'Test brand', genericName: 'Test ingredient',
      category: category._id, manufacturer: 'Verified test manufacturer', strength: '10 mg',
      dosageForm: 'Tablet', packSize: '10 Tablets', sku: 'TEST-PRICE-POSITIVE',
      sellingPriceMinor: 1250, purchaseCostMinor: 900, catalogStatus: 'VERIFIED',
    });

    expect(medicine.sellingPriceMinor).toBe(1250);
    expect(medicine.sellingPrice).toBe('12.50');
  });

  it('fetches medicine details by ObjectId with 200 OK', async () => {
    const med = await Medicine.create({
      name: 'Detail Route Medicine', brand: 'Test Brand', genericName: 'Test Generic',
      category: category._id, manufacturer: 'Pharma Test', strength: '500 mg',
      dosageForm: 'Tablet', packSize: '10 Tablets/Strip', sku: 'TEST-PRICE-DETAIL-1',
      sellingPriceMinor: 2500, catalogStatus: 'VERIFIED', totalStockQuantity: 50,
      prescriptionRequired: false,
    });

    const res = await request(app).get(`/api/medicines/${med._id}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.medicine._id).toBe(med._id.toString());
    expect(res.body.medicine.name).toBe('Detail Route Medicine');
    expect(res.body.ratingSummary).toBeDefined();
    expect(res.body.reviews).toBeDefined();
  });

  it('fetches medicine details by SKU code with 200 OK', async () => {
    const res = await request(app).get('/api/medicines/TEST-PRICE-DETAIL-1');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.medicine.sku).toBe('TEST-PRICE-DETAIL-1');
  });

  it('returns 404 when medicine does not exist for an ObjectId', async () => {
    const nonExistentId = new mongoose.Types.ObjectId();
    const res = await request(app).get(`/api/medicines/${nonExistentId}`);
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/not found/i);
  });

  it('returns 404 cleanly when given an invalid ID or unknown SKU without throwing CastError', async () => {
    const res = await request(app).get('/api/medicines/non-existent-sku-code-xyz');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/not found/i);
  });
});
