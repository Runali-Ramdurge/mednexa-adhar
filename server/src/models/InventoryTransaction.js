import mongoose from 'mongoose';

const InventoryTransactionSchema = new mongoose.Schema(
  {
    transactionType: {
      type: String,
      enum: ['RECEIPT', 'SALE', 'ONLINE_RESERVE', 'ONLINE_DEDUCT', 'ADJUSTMENT', 'RETURN', 'CANCELLATION_RESTORE'],
      required: true,
      index: true,
    },
    referenceId: { type: String, required: true, index: true },
    referenceType: {
      type: String,
      enum: ['StockReceipt', 'Sale', 'Order', 'ManualAdjustment'],
      required: true,
    },
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      index: true,
    },
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'InventoryBatch',
      required: true,
      index: true,
    },
    batchNumber: { type: String, required: true },
    quantityChange: { type: Number, required: true }, // e.g. +50 for receipt, -2 for sale
    balanceAfter: { type: Number, required: true },
    reason: { type: String, required: true, trim: true },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false }, // Append-only ledger
  }
);

InventoryTransactionSchema.index({ medicine: 1, createdAt: -1 });
InventoryTransactionSchema.index({ batch: 1, createdAt: -1 });

export const InventoryTransaction = mongoose.model('InventoryTransaction', InventoryTransactionSchema);
