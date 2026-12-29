import nodemailer from 'nodemailer';
import { env, isEmailConfigured } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { Notification } from '../../models/Notification.js';

let transporter = null;

if (isEmailConfigured()) {
  try {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
    });
    logger.info(`SMTP Transporter initialized for ${env.SMTP_HOST}`);
  } catch (error) {
    logger.error('Failed to configure SMTP transporter', { error: error.message });
  }
} else {
  logger.warn('Email provider is UNCONFIGURED. Outbound email notifications will be skipped or saved as unconfigured.');
}

export const getEmailStatus = () => {
  return {
    provider: 'SMTP',
    configured: isEmailConfigured(),
    host: env.SMTP_HOST || 'Not Set',
  };
};

export const sendEmailNotification = async ({
  userId,
  recipientEmail,
  subject,
  html,
  text,
  type = 'GENERAL_NOTIFICATION',
  notificationBody,
}) => {
  const notificationRecord = new Notification({
    recipient: userId,
    recipientEmail,
    channel: 'EMAIL',
    type,
    title: subject,
    body: notificationBody || text || subject,
    status: 'PENDING',
  });

  if (!isEmailConfigured() || !transporter) {
    notificationRecord.status = 'FAILED';
    notificationRecord.errorDetails = 'Email provider unconfigured: Valid SMTP credentials not provided.';
    await notificationRecord.save();
    logger.info(`[Email Skipped - Unconfigured]: Subject="${subject}" To="${recipientEmail}"`);
    return { success: false, reason: 'unconfigured' };
  }

  try {
    const info = await transporter.sendMail({
      from: env.EMAIL_FROM,
      to: recipientEmail,
      subject,
      text,
      html,
    });

    notificationRecord.status = 'SENT';
    notificationRecord.providerMessageId = info.messageId;
    notificationRecord.sentAt = new Date();
    await notificationRecord.save();
    return { success: true, messageId: info.messageId };
  } catch (error) {
    logger.error('Failed to send email notification', { error: error.message, recipientEmail });
    notificationRecord.status = 'FAILED';
    notificationRecord.errorDetails = error.message;
    await notificationRecord.save();
    return { success: false, error: error.message };
  }
};
