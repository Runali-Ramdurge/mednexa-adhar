import mongoose from 'mongoose';

const AllocatedBatchSchema = new mongoose.Schema(
  {
    batch: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryBatch', required: true },
    batchNumber: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false }
);

const OrderItemSchema = new mongoose.Schema(
  {
    medicine: { type: mongoose.Schema.Types.ObjectId, ref: 'Medicine', required: true },
    medicineName: { type: String, required: true },
    sku: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPriceMinor: { type: Number, required: true, min: 0 },
    purchaseCostMinor: { type: Number, required: true, min: 0 },
    taxPercent: { type: Number, required: true, min: 0 },
    lineTotalMinor: { type: Number, required: true, min: 0 },
    prescriptionRequired: { type: Boolean, default: false },
    allocatedBatches: [AllocatedBatchSchema],
  },
  { _id: true }
);

const StatusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: '' },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const OrderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: [OrderItemSchema],
    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PrescriptionRecord',
      default: null,
    },
    shippingAddress: {
      recipientName: { type: String, required: true },
      phone: { type: String, required: true },
      street: { type: String, required: true },
      landmark: { type: String, default: '' },
      city: { type: String, required: true },
      state: { type: String, required: true },
      postalCode: { type: String, required: true },
      location: {
        latitude: { type: Number, min: -90, max: 90 },
        longitude: { type: Number, min: -180, max: 180 },
      },
    },
    subtotalMinor: { type: Number, required: true, min: 0 },
    discountMinor: { type: Number, default: 0, min: 0 },
    taxMinor: { type: Number, required: true, min: 0 },
    deliveryFeeMinor: { type: Number, default: 0, min: 0 },
    deliveryDistanceKm: { type: Number, default: null, min: 0 },
    deliveryPricingSnapshot: {
      freeRadiusKm: { type: Number, min: 0 },
      ratePerKmMinor: { type: Number, min: 0, default: null },
      maximumDistanceKm: { type: Number, min: 0, default: null },
      calculationMethod: { type: String, enum: ['ROAD_ROUTE', 'STRAIGHT_LINE'] },
      provider: { type: String, default: '' },
      rounding: { type: String, default: '' },
    },
    totalMinor: { type: Number, required: true, min: 0 },

    paymentMethod: {
      type: String,
      enum: ['ONLINE', 'COD'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'],
      default: 'PENDING',
      index: true,
    },
    orderStatus: {
      type: String,
      enum: [
        'PENDING_PAYMENT',
        'PAYMENT_FAILED',
        'PLACED',
        'PENDING_PRESCRIPTION_REVIEW',
        'PRESCRIPTION_REJECTED',
        'CONFIRMED',
        'PREPARING',
        'READY_FOR_DISPATCH',
        'ASSIGNED',
        'PICKED_UP',
        'OUT_FOR_DELIVERY',
        'DELIVERED',
        'CANCELLATION_REQUESTED',
        'CANCELLED',
        'DELIVERY_FAILED',
        'RETURN_REQUESTED',
        'RETURNED',
        'REFUND_PENDING',
        'REFUNDED',
      ],
      default: 'PLACED',
      index: true,
    },
    deliveryStatus: {
      type: String,
      enum: ['PENDING_DISPATCH', 'ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED', 'CANCELLED'],
      default: 'PENDING_DISPATCH',
      index: true,
    },

    assignedDeliveryPerson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    deliveryOtp: {
      code: { type: String, default: null }, // Legacy plaintext field; new writes use encryptedCode/codeHash.
      codeHash: { type: String, default: null },
      encryptedCode: { type: String, default: null },
      encryptionIv: { type: String, default: null },
      encryptionTag: { type: String, default: null },
      attempts: { type: Number, default: 0 },
      maxAttempts: { type: Number, default: 5 },
      expiresAt: { type: Date, default: null },
      verifiedAt: { type: Date, default: null },
    },

    deliveryNotes: { type: String, default: '' },
    failureReason: { type: String, default: '' },
    cancellationReason: { type: String, default: '' },

    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      default: null,
    },

    statusHistory: [StatusHistorySchema],
  },
  { timestamps: true }
);

OrderSchema.index({ customer: 1, createdAt: -1 });
OrderSchema.index({ orderStatus: 1, createdAt: -1 });
OrderSchema.index({ assignedDeliveryPerson: 1, deliveryStatus: 1 });

export const Order = mongoose.model('Order', OrderSchema);
