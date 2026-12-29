import mongoose from 'mongoose';
import crypto from 'crypto';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { logger } from '../utils/logger.js';

const bootstrapAdmin = async () => {
  try {
    await connectDB();

    const existingAdmin = await User.findOne({ role: 'STORE_ADMIN' });
    if (existingAdmin) {
      logger.info(`Store Admin already provisioned (${existingAdmin.email}). Setup aborted for security.`);
      await disconnectDB();
      process.exit(0);
    }

    const adminEmail = process.env.ADMIN_EMAIL || process.env.INITIAL_ADMIN_EMAIL || 'admin@adhar.store';
    const generatedPassword = process.env.ADMIN_PASSWORD || process.env.INITIAL_ADMIN_PASSWORD || crypto.randomBytes(8).toString('hex') + '!Med26';
    const adminName = process.env.ADMIN_NAME || process.env.INITIAL_ADMIN_NAME || 'Adhar Store Administrator';
    const adminPhone = process.env.ADMIN_PHONE || process.env.INITIAL_ADMIN_PHONE || '+91 98765 00000';

    const adminUser = await User.create({
      name: adminName,
      email: adminEmail.toLowerCase(),
      passwordHash: generatedPassword,
      role: 'STORE_ADMIN',
      isActive: true,
      phone: adminPhone,
    });

    // Ensure initial store settings record exists
    let settings = await StoreSettings.findOne();
    if (!settings) {
      settings = await StoreSettings.create({
        storeName: 'Adhar Generic Medicine Store',
        phone: '98228 66075',
        address: { street: 'Near Bus Stop, Navbhag Road', city: 'Kurundwad', state: 'Maharashtra', postalCode: '416106', country: 'India' },
        supportHours: 'Closing time: 9:00 PM',
      });
    }

    logger.info('========================================================');
    logger.info(' STORE ADMIN PROVISIONED SUCCESSFULLY');
    logger.info('========================================================');
    logger.info(` Name:     ${adminUser.name}`);
    logger.info(` Email:    ${adminUser.email}`);
    logger.info(` Password: ${generatedPassword}`);
    logger.info(' Keep these credentials safe! You can now log in.');
    logger.info('========================================================');

    await disconnectDB();
    process.exit(0);
  } catch (error) {
    logger.error('Failed to bootstrap Store Admin', { error: error.message });
    await disconnectDB();
    process.exit(1);
  }
};

bootstrapAdmin();
