import { InventoryBatch } from '../models/InventoryBatch.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { Medicine } from '../models/Medicine.js';
import { withSafeTransaction } from '../config/db.js';

export class InventoryService {
  /**
   * First Expiry, First Out (FEFO) batch allocation.
   * Only active, non-expired batches with stock > 0 are selected.
   */
  static async allocateBatchesFEFO(medicineId, requiredQuantity) {
    if (requiredQuantity <= 0) {
      throw new Error('Required quantity must be greater than zero.');
    }

    const now = new Date();
    // Query active batches that have not expired, ordered strictly by earliest expiry
    const batches = await InventoryBatch.find({
      medicine: medicineId,
      status: 'ACTIVE',
      expiryDate: { $gt: now },
      currentQuantity: { $gt: 0 },
    }).sort({ expiryDate: 1 });

    let remainingNeeded = requiredQuantity;
    const allocations = [];

    for (const batch of batches) {
      if (remainingNeeded <= 0) break;

      const takeQty = Math.min(batch.currentQuantity, remainingNeeded);
      allocations.push({
        batchId: batch._id,
        batchNumber: batch.batchNumber,
        expiryDate: batch.expiryDate,
        purchaseCostMinor: batch.purchaseCostMinor,
        sellingPriceMinor: batch.sellingPriceMinor,
        quantity: takeQty,
      });

      remainingNeeded -= takeQty;
    }

    if (remainingNeeded > 0) {
      const medicine = await Medicine.findById(medicineId).select('name');
      throw new Error(
        `Insufficient eligible stock for "${medicine?.name || medicineId}". Needed: ${requiredQuantity}, Available eligible: ${requiredQuantity - remainingNeeded}`
      );
    }

    return allocations;
  }

  /**
   * Atomically deducts allocated stock and records an immutable inventory transaction ledger entry.
   */
  static async deductAllocatedStock(allocations, { transactionType, referenceId, referenceType, reason, actorId }) {
    return await withSafeTransaction(async (session) => {
      const results = [];

      for (const alloc of allocations) {
        // Atomic deduction with optimistic check (currentQuantity >= alloc.quantity)
        const updatedBatch = await InventoryBatch.findOneAndUpdate(
          {
            _id: alloc.batchId,
            currentQuantity: { $gte: alloc.quantity },
          },
          {
            $inc: { currentQuantity: -alloc.quantity },
          },
          { new: true, session }
        );

        if (!updatedBatch) {
          throw new Error(`Concurrency stock conflict on batch ${alloc.batchNumber}: insufficient stock available.`);
        }

        // If batch reaches 0, update status to DEPLETED
        if (updatedBatch.currentQuantity === 0) {
          updatedBatch.status = 'DEPLETED';
          await updatedBatch.save({ session });
        }

        // Update medicine master total stock quantity
        await Medicine.findByIdAndUpdate(
          updatedBatch.medicine,
          { $inc: { totalStockQuantity: -alloc.quantity } },
          { session }
        );

        // Record immutable ledger entry
        const tx = await InventoryTransaction.create(
          [
            {
              transactionType,
              referenceId: String(referenceId),
              referenceType,
              medicine: updatedBatch.medicine,
              batch: updatedBatch._id,
              batchNumber: updatedBatch.batchNumber,
              quantityChange: -alloc.quantity,
              balanceAfter: updatedBatch.currentQuantity,
              reason: reason || `${transactionType} of ${alloc.quantity} units`,
              actor: actorId,
            },
          ],
          { session }
        );

        results.push(tx[0]);
      }

      return results;
    });
  }

  /**
   * Restores previously deducted stock (e.g. for cancelled orders or returns)
   */
  static async restoreStock(allocations, { transactionType = 'RETURN', referenceId, referenceType, reason, actorId }) {
    return await withSafeTransaction(async (session) => {
      const results = [];

      for (const alloc of allocations) {
        const batch = await InventoryBatch.findById(alloc.batch || alloc.batchId).session(session);
        if (!batch) {
          throw new Error(`Batch not found for restoration: ${alloc.batchNumber}`);
        }

        batch.currentQuantity += alloc.quantity;
        if (batch.status === 'DEPLETED' && batch.currentQuantity > 0) {
          batch.status = batch.expiryDate > new Date() ? 'ACTIVE' : 'EXPIRED';
        }
        await batch.save({ session });

        await Medicine.findByIdAndUpdate(
          batch.medicine,
          { $inc: { totalStockQuantity: alloc.quantity } },
          { session }
        );

        const tx = await InventoryTransaction.create(
          [
            {
              transactionType,
              referenceId: String(referenceId),
              referenceType,
              medicine: batch.medicine,
              batch: batch._id,
              batchNumber: batch.batchNumber,
              quantityChange: alloc.quantity,
              balanceAfter: batch.currentQuantity,
              reason: reason || `Restored ${alloc.quantity} units`,
              actor: actorId,
            },
          ],
          { session }
        );

        results.push(tx[0]);
      }

      return results;
    });
  }

  /**
   * Adjusts stock quantity for a batch with mandatory justification reason.
   */
  static async adjustStock({ batchId, newQuantity, reason, actorId }) {
    if (newQuantity < 0) {
      throw new Error('Batch quantity cannot be negative.');
    }
    if (!reason || reason.trim().length < 5) {
      throw new Error('A detailed reason (at least 5 characters) is mandatory for manual stock adjustments.');
    }

    return await withSafeTransaction(async (session) => {
      const batch = await InventoryBatch.findById(batchId).session(session);
      if (!batch) {
        throw new Error('Inventory batch not found.');
      }

      const delta = newQuantity - batch.currentQuantity;
      if (delta === 0) {
        return batch;
      }

      batch.currentQuantity = newQuantity;
      if (batch.currentQuantity === 0) {
        batch.status = 'DEPLETED';
      } else if (batch.status === 'DEPLETED') {
        batch.status = batch.expiryDate > new Date() ? 'ACTIVE' : 'EXPIRED';
      }
      await batch.save({ session });

      await Medicine.findByIdAndUpdate(
        batch.medicine,
        { $inc: { totalStockQuantity: delta } },
        { session }
      );

      await InventoryTransaction.create(
        [
          {
            transactionType: 'ADJUSTMENT',
            referenceId: String(batch._id),
            referenceType: 'ManualAdjustment',
            medicine: batch.medicine,
            batch: batch._id,
            batchNumber: batch.batchNumber,
            quantityChange: delta,
            balanceAfter: batch.currentQuantity,
            reason: reason.trim(),
            actor: actorId,
          },
        ],
        { session }
      );

      return batch;
    });
  }
}
