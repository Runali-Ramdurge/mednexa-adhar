import mongoose from 'mongoose';

const SaleItemSchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
    },
    medicineName: { type: String, required: true },
    sku: { type: String, required: true },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InventoryBatch',
      required: true,
    },
    batchNumber: { type: String, required: true },
    expiryDate: { type: Date, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    purchaseCostMinor: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, required: true, min: 0 },
    discountMinor: { type: Number, default: 0, min: 0 },
    lineTotalMinor: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const SaleSchema = new mongoose.Schema(
  {
    saleNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    cashier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    customerName: { type: String, trim: true, default: 'Walk-in Customer' },
    customerPhone: { type: String, trim: true, default: '' },
    items: [SaleItemSchema],
    subtotalMinor: { type: Number, required: true, min: 0 },
    totalDiscountMinor: { type: Number, default: 0, min: 0 },
    totalTaxMinor: { type: Number, required: true, min: 0 },
    roundOffMinor: { type: Number, default: 0 },
    totalAmountMinor: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'CARD', 'UPI'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'REFUNDED'],
      default: 'PAID',
    },
    paymentReference: { type: String, trim: true, default: '' },
    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
    },
    refundDetails: {
      refundedAmountMinor: { type: Number, default: 0 },
      refundReason: { type: String, default: '' },
      refundedAt: { type: Date },
      refundedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
  },
  { timestamps: true }
);

export const Sale = mongoose.model('Sale', SaleSchema);
