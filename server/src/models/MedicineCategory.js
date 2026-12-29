import mongoose from 'mongoose';

const MedicineCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
    description: { type: String, trim: true, default: '' },
    icon: { type: String, trim: true, default: 'Pill' },
    images: [{ type: String, trim: true }],
    imageSource: { type: String, trim: true, default: '' },
    imageAlt: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true, index: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const MedicineCategory = mongoose.model('MedicineCategory', MedicineCategorySchema);
