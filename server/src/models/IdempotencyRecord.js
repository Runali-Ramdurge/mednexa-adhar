import mongoose from 'mongoose';

const IdempotencyRecordSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    path: { type: String, required: true },
    statusCode: { type: Number, required: true },
    responseBody: { type: mongoose.Schema.Types.Mixed, required: true },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 86400, // Automatically delete after 24 hours (TTL index)
    },
  },
  { timestamps: false }
);

export const IdempotencyRecord = mongoose.model('IdempotencyRecord', IdempotencyRecordSchema);
