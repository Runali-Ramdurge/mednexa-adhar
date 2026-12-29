import mongoose from 'mongoose';

const InvoiceItemSchema = new mongoose.Schema(
  {
    medicineName: { type: String, required: true },
    sku: { type: String, required: true },
    batchNumber: { type: String, required: true },
    expiryDate: { type: Date, required: true },
    quantity: { type: Number, required: true },
    unitPriceMinor: { type: Number, required: true },
    taxPercent: { type: Number, required: true },
    discountMinor: { type: Number, default: 0 },
    lineTotalMinor: { type: Number, required: true },
  },
  { _id: false }
);

const InvoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    invoiceType: {
      type: String,
      enum: ['POS_SALE', 'ONLINE_ORDER'],
      required: true,
      index: true,
    },
    referenceId: { type: String, required: true, index: true },
    referenceType: {
      type: String,
      enum: ['Sale', 'Order'],
      required: true,
    },
    customerDetails: {
      name: { type: String, required: true },
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
      addressText: { type: String, default: '' },
    },
    storeSnapshot: {
      storeName: { type: String, required: true },
      legalName: { type: String, default: '' },
      gstin: { type: String, default: '' },
      drugLicenseNumber: { type: String, default: '' },
      addressText: { type: String, default: '' },
      phone: { type: String, default: '' },
      email: { type: String, default: '' },
    },
    items: [InvoiceItemSchema],
    subtotalMinor: { type: Number, required: true },
    discountMinor: { type: Number, default: 0 },
    taxMinor: { type: Number, required: true },
    deliveryFeeMinor: { type: Number, default: 0 },
    roundOffMinor: { type: Number, default: 0 },
    totalMinor: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentStatus: { type: String, required: true },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const Invoice = mongoose.model('Invoice', InvoiceSchema);
