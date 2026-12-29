import { User } from '../models/User.js';
import { signToken } from '../utils/jwt.js';
import { logAudit } from '../utils/audit.js';
import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { sendEmailNotification } from '../integrations/email/nodemailer.js';
import { validatePassword } from '../utils/passwordPolicy.js';

const GENERIC_RESET_MESSAGE = 'If an account exists for that email, we will send password reset instructions.';

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required.',
      });
    }

    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.message,
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    // Public registration strictly creates CUSTOMER role
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash: password,
      phone: phone || '',
      role: 'CUSTOMER',
      isActive: true,
    });

    const token = signToken({ userId: user._id, role: user.role, authVersion: user.authVersion || 0 });

    await logAudit(req, {
      action: 'CUSTOMER_REGISTRATION',
      resourceType: 'User',
      resourceId: user._id.toString(),
      details: { email: user.email },
    });

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact support.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = signToken({ userId: user._id, role: user.role, authVersion: user.authVersion || 0 });

    await logAudit(req, {
      action: 'USER_LOGIN',
      resourceType: 'User',
      resourceId: user._id.toString(),
      details: { role: user.role },
    });

    res.json({
      success: true,
      message: 'Login successful.',
      token,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const user = email ? await User.findOne({ email, isActive: true }) : null;

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.resetPasswordTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      user.resetPasswordExpires = new Date(Date.now() + 20 * 60 * 1000);
      await user.save();

      const resetUrl = `${env.CLIENT_URL.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;
      await sendEmailNotification({
        userId: user._id,
        recipientEmail: user.email,
        subject: 'Reset your Adhar Generic Medicine Store password',
        text: `Use this link within 20 minutes to reset your password: ${resetUrl}`,
        html: `<p>We received a request to reset your Adhar Generic Medicine Store password.</p><p><a href="${resetUrl}">Reset password</a></p><p>This link expires in 20 minutes.</p>`,
        type: 'PASSWORD_RESET',
        notificationBody: 'Password reset email requested. The reset token is not stored in the notification record.',
      });
    }

    return res.status(200).json({ success: true, message: GENERIC_RESET_MESSAGE });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    const passwordCheck = validatePassword(password);
    if (!token || !passwordCheck.valid) {
      return res.status(400).json({
        success: false,
        message: passwordCheck.valid ? 'A valid reset token is required.' : passwordCheck.message,
      });
    }

    const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpires: { $gt: new Date() },
      isActive: true,
    }).select('+resetPasswordTokenHash');

    if (!user) {
      return res.status(400).json({ success: false, message: 'This password reset link is invalid or expired.' });
    }

    user.passwordHash = password;
    user.passwordChangedAt = new Date();
    user.authVersion = (user.authVersion || 0) + 1;
    user.resetPasswordTokenHash = null;
    user.resetPasswordExpires = null;
    await user.save();

    await logAudit(req, {
      action: 'PASSWORD_RESET_COMPLETED',
      resourceType: 'User',
      resourceId: user._id.toString(),
      details: { method: 'email_token' },
    });

    return res.json({ success: true, message: 'Password reset successfully. Please sign in with your new password.' });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res) => {
  res.json({
    success: true,
    user: req.user,
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone } = req.body;
    const user = req.user;

    if (name) user.name = name.trim();
    if (phone !== undefined) user.phone = phone.trim();

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const addAddress = async (req, res, next) => {
  try {
    const { recipientName, phone, street, landmark, city, state, postalCode, isDefault } = req.body;
    const user = req.user;

    if (!recipientName || !phone || !street || !city || !state || !postalCode) {
      return res.status(400).json({
        success: false,
        message: 'All address fields (recipient name, phone, street, city, state, postal code) are required.',
      });
    }

    if (isDefault || user.addresses.length === 0) {
      user.addresses.forEach((addr) => {
        addr.isDefault = false;
      });
    }

    user.addresses.push({
      recipientName,
      phone,
      street,
      landmark: landmark || '',
      city,
      state,
      postalCode,
      isDefault: isDefault || user.addresses.length === 0,
    });

    await user.save();

    res.status(201).json({
      success: true,
      message: 'Address added successfully.',
      addresses: user.addresses,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteAddress = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;

    user.addresses = user.addresses.filter((addr) => addr._id.toString() !== id);
    await user.save();

    res.json({
      success: true,
      message: 'Address removed successfully.',
      addresses: user.addresses,
    });
  } catch (error) {
    next(error);
  }
};

export const setDefaultAddress = async (req, res, next) => {
  try {
    const { id } = req.params;
    const user = req.user;

    let found = false;
    user.addresses.forEach((addr) => {
      if (addr._id.toString() === id) {
        addr.isDefault = true;
        found = true;
      } else {
        addr.isDefault = false;
      }
    });

    if (!found) {
      return res.status(404).json({ success: false, message: 'Address not found.' });
    }

    await user.save();

    res.json({
      success: true,
      message: 'Default address updated.',
      addresses: user.addresses,
    });
  } catch (error) {
    next(error);
  }
};
