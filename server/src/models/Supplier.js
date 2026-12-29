import mongoose from 'mongoose';

const SupplierSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    contactPerson: { type: String, trim: true, default: '' },
    email: { type: String, trim: true, lowercase: true, default: '' },
    phone: { type: String, required: true, trim: true },
    address: { type: String, trim: true, default: '' },
    gstin: { type: String, trim: true, default: '' },
    drugLicenseNumber: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export const Supplier = mongoose.model('Supplier', SupplierSchema);
