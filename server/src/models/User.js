import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const AddressSchema = new mongoose.Schema(
  {
    recipientName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    street: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: '' },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    location: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
    },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true, timestamps: true }
);

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true },
    firstName: { type: String, trim: true, default: '' },
    lastName: { type: String, trim: true, default: '' },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    passwordHash: { type: String, required: true },
    phone: { type: String, trim: true, default: '' },
    role: {
      type: String,
      enum: ['STORE_ADMIN', 'CUSTOMER', 'DELIVERY_PERSON'],
      default: 'CUSTOMER',
      required: true,
      index: true,
    },
    isActive: { type: Boolean, default: true, index: true },
    addresses: [AddressSchema],
    
    // Delivery Person Specific fields
    deliveryStatus: {
      type: String,
      enum: ['IDLE', 'ON_DELIVERY', 'INACTIVE'],
      default: 'IDLE',
    },
    vehicleType: { type: String, trim: true, default: 'Bike' },
    vehicleNumber: { type: String, trim: true, default: '' },

    // Password reset tokens
    resetPasswordTokenHash: { type: String, default: null, select: false },
    resetPasswordExpires: { type: Date, default: null },
    passwordChangedAt: { type: Date, default: null },
    authVersion: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Derive full name if raw document only has firstName/lastName
UserSchema.pre('init', function (doc) {
  if (!doc.name && (doc.firstName || doc.lastName)) {
    doc.name = [doc.firstName, doc.lastName].filter(Boolean).join(' ').trim();
  }
});

// Ensure name is never empty before validation runs
UserSchema.pre('validate', function (next) {
  if (!this.name && (this.firstName || this.lastName)) {
    this.name = [this.firstName, this.lastName].filter(Boolean).join(' ').trim();
  }
  if (!this.name && this.email) {
    this.name = this.email.split('@')[0];
  }
  next();
});

UserSchema.virtual('fullName').get(function () {
  return this.name || [this.firstName, this.lastName].filter(Boolean).join(' ').trim() || this.email;
});

UserSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  if (!this.passwordHash.startsWith('$2')) {
    const salt = await bcrypt.genSalt(12);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  }
  next();
});

UserSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.passwordHash);
};

UserSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.passwordHash;
  delete obj.resetPasswordTokenHash;
  delete obj.resetPasswordExpires;
  delete obj.passwordChangedAt;
  delete obj.authVersion;
  return obj;
};

export const User = mongoose.model('User', UserSchema);
