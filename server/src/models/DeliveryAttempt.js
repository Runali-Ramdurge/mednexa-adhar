import mongoose from 'mongoose';

const DeliveryAttemptSchema = new mongoose.Schema(
  {
    delivery: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Delivery',
      required: true,
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    deliveryPerson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    attemptNumber: { type: Number, required: true },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED'],
      required: true,
    },
    failureReason: { type: String, trim: true, default: '' },
    notes: { type: String, trim: true, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const DeliveryAttempt = mongoose.model('DeliveryAttempt', DeliveryAttemptSchema);
