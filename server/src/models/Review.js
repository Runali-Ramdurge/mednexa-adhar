import mongoose from 'mongoose';

const ReviewSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      index: true,
    },
    title: { type: String, trim: true, default: '' },
    comment: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'APPROVED', // Default to approved unless flagged, or pending if admin moderation required
      index: true,
    },
    moderatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    moderationNotes: { type: String, default: '' },
    moderatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// One review per customer per medicine per order
ReviewSchema.index({ customer: 1, medicine: 1, order: 1 }, { unique: true });

export const Review = mongoose.model('Review', ReviewSchema);
