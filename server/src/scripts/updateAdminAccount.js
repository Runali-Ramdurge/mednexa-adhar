import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

const email = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const password = String(process.env.ADMIN_PASSWORD || '');
const name = String(process.env.ADMIN_NAME || '').trim();
const phone = String(process.env.ADMIN_PHONE || '').trim();

if (!email || !password || !name || !phone) {
  throw new Error('ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME, and ADMIN_PHONE are required.');
}

try {
  await connectDB();
  const admin = await User.findOne({ role: 'STORE_ADMIN' });
  if (!admin) throw new Error('No existing STORE_ADMIN account was found.');

  admin.name = name;
  admin.email = email;
  admin.phone = phone;
  admin.passwordHash = password;
  admin.isActive = true;
  admin.authVersion = (admin.authVersion || 0) + 1;
  admin.passwordChangedAt = new Date();
  admin.resetPasswordTokenHash = null;
  admin.resetPasswordExpires = null;
  await admin.save();

  console.log(JSON.stringify({
    updated: true,
    id: admin._id.toString(),
    email: admin.email,
    name: admin.name,
    phone: admin.phone,
    role: admin.role,
    isActive: admin.isActive,
  }));
} finally {
  await disconnectDB();
}
