import mongoose from 'mongoose';

const MedicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    brand: { type: String, required: true, trim: true, index: true },
    genericName: { type: String, required: true, trim: true, index: true },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineCategory',
      required: true,
      index: true,
    },
    manufacturer: { type: String, trim: true, default: '' },
    strength: { type: String, required: true, trim: true }, // e.g., '500 mg', '10 mg/ml'
    dosageForm: {
      type: String,
      required: true,
      enum: ['Tablet', 'Capsule', 'Syrup', 'Suspension', 'Ointment', 'Cream', 'Gel', 'Injection', 'Drops', 'Inhaler', 'Powder', 'Other'],
      default: 'Tablet',
      index: true,
    },
    packSize: { type: String, required: true, trim: true }, // e.g., '10 Tablets/Strip', '100 ml Bottle'
    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    barcode: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    images: [{ type: String, trim: true }],
    
    // Financial fields stored strictly in integer minor units (paisa: 1 INR = 100 paisa)
    sellingPriceMinor: { type: Number, min: 0, default: null },
    mrpMinor: { type: Number, min: 0, default: null },
    priceCurrency: { type: String, default: 'INR', enum: ['INR'] },
    priceSource: { type: String, trim: true, default: '' },
    priceVerifiedAt: { type: Date, default: null },
    purchaseCostMinor: { type: Number, min: 0, default: null },
    taxRatePercent: { type: Number, required: true, default: 12, min: 0, max: 28 },
    
    prescriptionRequired: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true, index: true },
    
    // Stock indicators (maintained and updated on inventory transactions)
    totalStockQuantity: { type: Number, default: 0, min: 0, index: true },
    lowStockThreshold: { type: Number, default: 15, min: 0 },

    // Catalogue provenance is separate from physical inventory and pricing.
    catalogStatus: {
      type: String,
      enum: ['DEVELOPMENT', 'REFERENCE_ONLY', 'PENDING_VERIFICATION', 'VERIFIED'],
      default: 'PENDING_VERIFICATION',
      index: true,
    },
    sourceName: { type: String, trim: true, default: '' },
    sourceUrl: { type: String, trim: true, default: '' },
    lastVerifiedAt: { type: Date, default: null },
    verificationNotes: { type: String, trim: true, default: '' },
    activeIngredients: [{ type: String, trim: true }],
    storageInstructions: { type: String, trim: true, default: '' },
    warnings: { type: String, trim: true, default: '' },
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

// Compound text index for powerful medicine catalog search
MedicineSchema.index({
  name: 'text',
  brand: 'text',
  genericName: 'text',
  manufacturer: 'text',
  description: 'text',
});

MedicineSchema.virtual('sellingPrice').get(function () {
  return typeof this.sellingPriceMinor === 'number' ? (this.sellingPriceMinor / 100).toFixed(2) : null;
});

MedicineSchema.virtual('purchaseCost').get(function () {
  return typeof this.purchaseCostMinor === 'number' ? (this.purchaseCostMinor / 100).toFixed(2) : null;
});

export const Medicine = mongoose.model('Medicine', MedicineSchema);
