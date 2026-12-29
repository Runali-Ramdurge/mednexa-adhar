import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';

describe('Authentication & Canonical Role Security Tests', () => {
  let customerToken = '';
  let adminToken = '';
  let deliveryToken = '';

  beforeAll(async () => {
    // Connect to test database
    await connectDB(process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/adhar_test');
    await User.deleteMany({ email: /@testauth\.com$/ });

    // Seed test users
    const admin = await User.create({
      name: 'Test Admin',
      email: 'admin@testauth.com',
      passwordHash: 'Admin@12345',
      role: 'STORE_ADMIN',
      isActive: true,
    });

    const delivery = await User.create({
      name: 'Test Delivery Agent',
      email: 'delivery@testauth.com',
      passwordHash: 'Delivery@12345',
      role: 'DELIVERY_PERSON',
      isActive: true,
    });
  });

  afterAll(async () => {
    await User.deleteMany({ email: /@testauth\.com$/ });
    await disconnectDB();
  });

  it('should register a new CUSTOMER account successfully', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'New Test Customer',
        email: 'customer@testauth.com',
        password: 'Password@123',
        phone: '+91 99999 11111',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.user.role).toBe('CUSTOMER'); // Strictly CUSTOMER
    expect(res.body.token).toBeDefined();
    customerToken = res.body.token;
  });

  it('should reject registration if email already exists', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Duplicate Customer',
        email: 'customer@testauth.com',
        password: 'Password@123',
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('should log in with valid credentials and return JWT', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@testauth.com',
        password: 'Admin@12345',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user.role).toBe('STORE_ADMIN');
    adminToken = res.body.token;
  });

  it('should reject login with wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@testauth.com',
        password: 'WrongPassword!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('should block CUSTOMER from accessing Store Admin endpoints (403 Forbidden)', async () => {
    const res = await request(app)
      .get('/api/dashboard/metrics')
      .set('Authorization', `Bearer ${customerToken}`);

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Forbidden');
  });

  it('should allow STORE_ADMIN to access Store Admin dashboard', async () => {
    const res = await request(app)
      .get('/api/dashboard/metrics')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.metrics).toBeDefined();
  });

  it('should block DELIVERY_PERSON from accessing Store Admin endpoints (403 Forbidden)', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'delivery@testauth.com',
        password: 'Delivery@12345',
      });

    deliveryToken = loginRes.body.token;

    const res = await request(app)
      .get('/api/dashboard/metrics')
      .set('Authorization', `Bearer ${deliveryToken}`);

    expect(res.status).toBe(403);
  });
});
