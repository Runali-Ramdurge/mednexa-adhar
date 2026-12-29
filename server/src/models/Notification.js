import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    recipientEmail: { type: String, trim: true, default: '' },
    recipientPhone: { type: String, trim: true, default: '' },
    channel: {
      type: String,
      enum: ['EMAIL', 'WHATSAPP', 'IN_APP'],
      required: true,
      index: true,
    },
    type: { type: String, required: true },
    title: { type: String, required: true },
    body: { type: String, required: true },
    status: {
      type: String,
      enum: ['PENDING', 'SENT', 'FAILED'],
      default: 'PENDING',
      index: true,
    },
    providerMessageId: { type: String, default: '' },
    errorDetails: { type: String, default: '' },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const Notification = mongoose.model('Notification', NotificationSchema);
