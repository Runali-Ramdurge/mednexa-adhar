import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';

describe('Password reset security', () => {
  let user;
  let oldToken;
  const rawToken = 'reset-token-used-only-in-this-test';

  beforeAll(async () => {
    await connectDB(process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/adhar_test');
    await User.deleteMany({ email: /@testreset\.com$/ });
    user = await User.create({ name: 'Reset User', email: 'reset@testreset.com', passwordHash: 'OldPassword@123', role: 'CUSTOMER', isActive: true });
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'OldPassword@123' });
    oldToken = login.body.token;
  });

  afterAll(async () => {
    await User.deleteMany({ email: /@testreset\.com$/ });
    await disconnectDB();
  });

  it('rejects weak registration passwords on the backend', async () => {
    const response = await request(app).post('/api/auth/register').send({ name: 'Weak', email: 'weak@testreset.com', password: 'password' });
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('returns the same generic forgot-password response for unknown and known email', async () => {
    const unknown = await request(app).post('/api/auth/forgot-password').send({ email: 'unknown@testreset.com' });
    const known = await request(app).post('/api/auth/forgot-password').send({ email: user.email });
    expect(unknown.status).toBe(200);
    expect(known.status).toBe(200);
    expect(unknown.body.message).toBe(known.body.message);
    const stored = await User.findById(user._id).select('+resetPasswordTokenHash');
    expect(stored.resetPasswordTokenHash).toBeTruthy();
    expect(stored.resetPasswordTokenHash).not.toContain('unknown');
  });

  it('allows exactly one valid reset and invalidates the previous session', async () => {
    user.resetPasswordTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + 60_000);
    await user.save();

    const response = await request(app).post('/api/auth/reset-password').send({ token: rawToken, password: 'NewSecurePassword@123' });
    expect(response.status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldToken}`)).status).toBe(401);

    const reused = await request(app).post('/api/auth/reset-password').send({ token: rawToken, password: 'AnotherSecurePassword@123' });
    expect(reused.status).toBe(400);
    expect((await request(app).post('/api/auth/login').send({ email: user.email, password: 'NewSecurePassword@123' })).status).toBe(200);
  });
});
