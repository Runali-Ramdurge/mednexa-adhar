
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

const email = String(process.env.NEW_ADMIN_EMAIL || '')
    .trim()
    .toLowerCase();

const password = String(process.env.NEW_ADMIN_PASSWORD || '');
const name = String(process.env.NEW_ADMIN_NAME || '').trim();
const phone = String(process.env.NEW_ADMIN_PHONE || '').trim();

const createAdditionalAdmin = async () => {
    try {
        if (!email || !password || !name || !phone) {
            throw new Error(
                'Set NEW_ADMIN_EMAIL, NEW_ADMIN_PASSWORD, NEW_ADMIN_NAME, and NEW_ADMIN_PHONE.'
            );
        }

        if (password.length < 12) {
            throw new Error('Use a password of at least 12 characters.');
        }

        await connectDB();

        // Prevent duplicate accounts without modifying existing users.
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            throw new Error(
                'This email already exists. No account was changed.'
            );
        }

        // The User model hashes the password during save.
        const admin = await User.create({
            name,
            email,
            phone,
            passwordHash: password,
            role: 'STORE_ADMIN',
            isActive: true,
        });

        console.log('Additional Store Admin created successfully.');
        console.log(`Email: ${admin.email}`);
        console.log(`Role: ${admin.role}`);
        console.log(`Active: ${admin.isActive}`);
        console.log('The password was not printed.');
    } catch (error) {
        console.error('Admin creation failed:', error.message);
        process.exitCode = 1;
    } finally {
        await disconnectDB();
    }
};

await createAdditionalAdmin();
