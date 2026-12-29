import mongoose from 'mongoose';

const StoreSettingsSchema = new mongoose.Schema(
  {
    storeName: { type: String, required: true, default: 'Adhar Generic Medicine Store' },
    legalName: { type: String, default: '' },
    gstin: { type: String, trim: true, default: '' },
    drugLicenseNumber: { type: String, trim: true, default: '' },
    phone: { type: String, required: true, default: '98228 66075' },
    email: { type: String, default: '' },
    address: {
      street: { type: String, default: 'Near Bus Stop, Navbhag Road' },
      city: { type: String, default: 'Kurundwad' },
      state: { type: String, default: 'Maharashtra' },
      postalCode: { type: String, default: '416106' },
      country: { type: String, default: 'India' },
    },
    currency: { type: String, default: 'INR' },
    defaultTaxRatePercent: { type: Number, default: 12, min: 0, max: 28 },
    deliveryPricing: {
      freeRadiusKm: { type: Number, default: 10, min: 0 },
      ratePerKmMinor: { type: Number, default: null, min: 0 },
      calculationMethod: { type: String, enum: ['ROAD_ROUTE', 'STRAIGHT_LINE'], default: 'ROAD_ROUTE' },
      provider: { type: String, default: '' },
      maximumDistanceKm: { type: Number, default: null, min: 0 },
      origin: {
        latitude: { type: Number, min: -90, max: 90, default: null },
        longitude: { type: Number, min: -180, max: 180, default: null },
        verifiedAt: { type: Date, default: null },
        verificationSource: { type: String, default: '' },
      },
      rounding: { type: String, default: 'Nearest minor currency unit' },
    },
    isStoreOpenForOrders: { type: Boolean, default: true },
    allowCod: { type: Boolean, default: true },
    supportHours: { type: String, default: 'Closing time: 9:00 PM' },
  },
  { timestamps: true }
);

export const StoreSettings = mongoose.model('StoreSettings', StoreSettingsSchema);
