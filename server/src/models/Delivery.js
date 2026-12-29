import mongoose from 'mongoose';

const DeliverySchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
      unique: true,
      index: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
    },
    deliveryPerson: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    deliveryPersonId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    deliveryPersonName: {
      type: String,
      default: '',
    },
    deliveryPersonPhone: {
      type: String,
      default: '',
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED', 'FAILED'],
      default: 'ASSIGNED',
      index: true,
    },
    assignedAt: { type: Date, default: Date.now },
    pickedUpAt: { type: Date, default: null },
    outForDeliveryAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    failedAt: { type: Date, default: null },
    failedReason: { type: String, default: '' },
    attemptsCount: { type: Number, default: 0 },
    latestLocation: {
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
      accuracy: { type: Number, min: 0 },
      recordedAt: { type: Date },
    },
  },
  { timestamps: true }
);

DeliverySchema.pre('validate', function (next) {
  if (!this.order && this.orderId) {
    this.order = this.orderId;
  }
  if (!this.orderId && this.order) {
    this.orderId = this.order;
  }
  if (!this.deliveryPerson && this.deliveryPersonId) {
    this.deliveryPerson = this.deliveryPersonId;
  }
  if (!this.deliveryPersonId && this.deliveryPerson) {
    this.deliveryPersonId = this.deliveryPerson;
  }
  next();
});

DeliverySchema.index({ deliveryPerson: 1, status: 1 });

export const Delivery = mongoose.model('Delivery', DeliverySchema);
