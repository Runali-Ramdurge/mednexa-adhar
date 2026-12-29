import mongoose from 'mongoose';

const InventoryBatchSchema = new mongoose.Schema(
  {
    batchNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
    },
    purchaseCostMinor: { type: Number, required: true, min: 0 },
    sellingPriceMinor: { type: Number, required: true, min: 0 },
    receivedQuantity: { type: Number, required: true, min: 1 },
    currentQuantity: {
      type: Number,
      required: true,
      min: 0,
      index: true,
    },
    purchaseDate: { type: Date, default: Date.now },
    expiryDate: {
      type: Date,
      required: true,
      index: true, // Crucial for FEFO (First Expiry First Out) sorting
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'EXPIRED', 'RECALLED', 'DEPLETED'],
      default: 'ACTIVE',
      index: true,
    },
    demoData: {
      isDemo: { type: Boolean, default: false, index: true },
      label: { type: String, trim: true, default: '' },
      source: { type: String, trim: true, default: '' },
      seededAt: { type: Date, default: null },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Compound index for unique batch numbers per medicine and FEFO ordering
InventoryBatchSchema.index({ medicine: 1, batchNumber: 1 }, { unique: true });
InventoryBatchSchema.index({ medicine: 1, status: 1, expiryDate: 1, currentQuantity: 1 });

InventoryBatchSchema.virtual('isExpired').get(function () {
  return new Date(this.expiryDate) <= new Date();
});

export const InventoryBatch = mongoose.model('InventoryBatch', InventoryBatchSchema);
