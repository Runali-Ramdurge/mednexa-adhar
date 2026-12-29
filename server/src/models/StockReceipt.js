import mongoose from 'mongoose';

const StockReceiptItemSchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
    },
    medicineName: { type: String, required: true },
    batchNumber: { type: String, required: true, uppercase: true, trim: true },
    expiryDate: { type: Date, required: true },
    receivedQuantity: { type: Number, required: true, min: 1 },
    purchaseCostMinor: { type: Number, required: true, min: 0 },
    sellingPriceMinor: { type: Number, required: true, min: 0 },
  },
  { _id: true }
);

const StockReceiptSchema = new mongoose.Schema(
  {
    receiptNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    supplier: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Supplier',
      required: true,
    },
    supplierInvoiceNumber: { type: String, trim: true, default: '' },
    items: [StockReceiptItemSchema],
    totalAmountMinor: { type: Number, required: true, min: 0 },
    receivedDate: { type: Date, default: Date.now },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['COMPLETED', 'CANCELLED'],
      default: 'COMPLETED',
    },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

export const StockReceipt = mongoose.model('StockReceipt', StockReceiptSchema);
