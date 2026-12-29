import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

const sharedPassword = String(process.env.RESET_USERS_PASSWORD || '');

const accounts = [
  {
    name: process.env.ADMIN_NAME || 'Adhar Store Admin',
    email: String(process.env.ADMIN_EMAIL || 'admin@adhar.store').trim().toLowerCase(),
    phone: process.env.ADMIN_PHONE || '+91 90000 00001',
    role: 'STORE_ADMIN',
    isActive: true,
  },
  {
    name: process.env.CUSTOMER_NAME || 'Adhar Customer',
    email: String(process.env.CUSTOMER_EMAIL || 'customer@adhar.store').trim().toLowerCase(),
    phone: process.env.CUSTOMER_PHONE || '+91 90000 00002',
    role: 'CUSTOMER',
    isActive: true,
  },
  {
    name: process.env.DELIVERY_NAME || 'Adhar Delivery Partner',
    email: String(process.env.DELIVERY_EMAIL || 'delivery@adhar.store').trim().toLowerCase(),
    phone: process.env.DELIVERY_PHONE || '+91 90000 00003',
    role: 'DELIVERY_PERSON',
    vehicleType: 'Bike',
    vehicleNumber: '',
    deliveryStatus: 'IDLE',
    isActive: true,
  },
];

const resetUsers = async () => {
  try {
    if (env.NODE_ENV === 'production' && process.env.CONFIRM_RESET_USERS !== 'true') {
      throw new Error(
        'Refusing to wipe users in production. Set CONFIRM_RESET_USERS=true to confirm explicitly.'
      );
    }

    if (sharedPassword.length < 8) {
      throw new Error('Set RESET_USERS_PASSWORD (at least 8 characters) before running this script.');
    }

    await connectDB();

    const deleted = await User.deleteMany({});

    const created = [];
    for (const account of accounts) {
      // User model pre-save hook hashes passwordHash with bcrypt
      const user = await User.create({
        ...account,
        passwordHash: sharedPassword,
      });
      created.push({ role: user.role, email: user.email, name: user.name });
    }

    console.log(JSON.stringify({ deletedUsers: deleted.deletedCount, createdUsers: created }, null, 2));
    console.log('All created accounts use the password provided in RESET_USERS_PASSWORD (not printed).');
  } catch (error) {
    console.error('User reset failed:', error.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

await resetUsers();
