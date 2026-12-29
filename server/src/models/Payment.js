import mongoose from 'mongoose';

const PaymentSchema = new mongoose.Schema(
  {
    paymentNumber: { type: String, trim: true, index: true },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gateway: {
      type: String,
      enum: ['RAZORPAY', 'COD'],
      default: 'RAZORPAY',
      required: true,
    },
    gatewayOrderId: {
      type: String,
      trim: true,
      index: true,
      sparse: true,
    },
    gatewayPaymentId: {
      type: String,
      trim: true,
      index: true,
      sparse: true,
    },
    gatewaySignature: { type: String, trim: true },
    amountMinor: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    status: {
      type: String,
      enum: ['CREATED', 'CAPTURED', 'FAILED', 'REFUNDED'],
      default: 'CREATED',
      index: true,
    },
    rawWebhookPayload: { type: mongoose.Schema.Types.Mixed, default: null },
    failureReason: { type: String, default: '' },
    verifiedAt: { type: Date, default: null },
    collectedAt: { type: Date, default: null },
    collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    collectionReference: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', PaymentSchema);
