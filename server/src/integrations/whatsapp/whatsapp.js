import { env, isWhatsAppConfigured } from '../../config/env.js';
import { logger } from '../../utils/logger.js';
import { Notification } from '../../models/Notification.js';

export const getWhatsAppStatus = () => {
  return {
    provider: 'WhatsApp Business API',
    configured: isWhatsAppConfigured(),
    phoneNumberIdPreview: env.WHATSAPP_PHONE_NUMBER_ID ? `${env.WHATSAPP_PHONE_NUMBER_ID.substring(0, 4)}...` : 'Not Set',
  };
};

export const sendWhatsAppNotification = async ({
  userId,
  recipientPhone,
  messageText,
  type = 'GENERAL_WHATSAPP',
}) => {
  const notificationRecord = new Notification({
    recipient: userId,
    recipientPhone,
    channel: 'WHATSAPP',
    type,
    title: type,
    body: messageText,
    status: 'PENDING',
  });

  if (!isWhatsAppConfigured()) {
    notificationRecord.status = 'FAILED';
    notificationRecord.errorDetails = 'WhatsApp provider unconfigured: API credentials not provided.';
    await notificationRecord.save();
    logger.info('[WhatsApp Skipped - Unconfigured]');
    return { success: false, reason: 'unconfigured' };
  }

  try {
    // In production with WhatsApp Cloud API, this dispatches to https://graph.facebook.com/v18.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages
    const response = await fetch(`https://graph.facebook.com/v18.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.WHATSAPP_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: recipientPhone.replace(/[^0-9]/g, ''),
        type: 'text',
        text: { body: messageText },
      }),
      signal: AbortSignal.timeout(10000),
    });

    const data = await response.json();
    if (response.ok && data.messages?.[0]?.id) {
      notificationRecord.status = 'SENT';
      notificationRecord.providerMessageId = data.messages[0].id;
      notificationRecord.sentAt = new Date();
      await notificationRecord.save();
      return { success: true, messageId: data.messages[0].id };
    } else {
      throw new Error(data.error?.message || 'WhatsApp Cloud API call failed');
    }
  } catch (error) {
    logger.error('WhatsApp notification dispatch failed', { error: error.message, recipientPhone });
    notificationRecord.status = 'FAILED';
    notificationRecord.errorDetails = error.message;
    await notificationRecord.save();
    return { success: false, error: error.message };
  }
};
