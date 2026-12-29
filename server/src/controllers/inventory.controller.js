import { InventoryBatch } from '../models/InventoryBatch.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { Medicine } from '../models/Medicine.js';
import { InventoryService } from '../services/inventory.service.js';
import { logAudit } from '../utils/audit.js';

export const getBatches = async (req, res, next) => {
  try {
    const { medicineId, status, search, page = 1, limit = 20 } = req.query;
    const query = {};

    if (medicineId) query.medicine = medicineId;
    if (status) query.status = status;
    if (search) {
      query.batchNumber = new RegExp(search.trim(), 'i');
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [batches, total] = await Promise.all([
      InventoryBatch.find(query)
        .populate('medicine', 'name brand genericName sku strength dosageForm')
        .populate('supplier', 'name phone')
        .sort({ expiryDate: 1 })
        .skip(skip)
        .limit(limitNum),
      InventoryBatch.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: batches.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      batches,
    });
  } catch (error) {
    next(error);
  }
};

export const getNearExpiryBatches = async (req, res, next) => {
  try {
    const days = parseInt(req.query.days || '60', 10);
    const now = new Date();
    const thresholdDate = new Date();
    thresholdDate.setDate(thresholdDate.getDate() + days);

    const batches = await InventoryBatch.find({
      status: 'ACTIVE',
      currentQuantity: { $gt: 0 },
      expiryDate: { $lte: thresholdDate, $gt: now },
    })
      .populate('medicine', 'name brand sku strength')
      .populate('supplier', 'name')
      .sort({ expiryDate: 1 });

    res.json({
      success: true,
      count: batches.length,
      daysThreshold: days,
      batches,
    });
  } catch (error) {
    next(error);
  }
};

export const getLowStockMedicines = async (req, res, next) => {
  try {
    // Find medicines where totalStockQuantity <= lowStockThreshold
    const medicines = await Medicine.find({
      isActive: true,
      $expr: { $lte: ['$totalStockQuantity', '$lowStockThreshold'] },
    })
      .populate('category', 'name')
      .sort({ totalStockQuantity: 1 });

    res.json({
      success: true,
      count: medicines.length,
      medicines,
    });
  } catch (error) {
    next(error);
  }
};

export const adjustStock = async (req, res, next) => {
  try {
    const { batchId, newQuantity, reason } = req.body;

    if (!batchId || newQuantity === undefined || !reason) {
      return res.status(400).json({
        success: false,
        message: 'Batch ID, new quantity, and a mandatory reason are required.',
      });
    }

    const updatedBatch = await InventoryService.adjustStock({
      batchId,
      newQuantity: parseInt(newQuantity, 10),
      reason,
      actorId: req.user._id,
    });

    await logAudit(req, {
      action: 'STOCK_MANUAL_ADJUSTMENT',
      resourceType: 'InventoryBatch',
      resourceId: batchId,
      details: { newQuantity, reason },
    });

    res.json({
      success: true,
      message: 'Stock adjusted successfully.',
      batch: updatedBatch,
    });
  } catch (error) {
    next(error);
  }
};

export const getInventoryTransactions = async (req, res, next) => {
  try {
    const { medicineId, batchId, transactionType, page = 1, limit = 25 } = req.query;
    const query = {};

    if (medicineId) query.medicine = medicineId;
    if (batchId) query.batch = batchId;
    if (transactionType) query.transactionType = transactionType;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [transactions, total] = await Promise.all([
      InventoryTransaction.find(query)
        .populate('medicine', 'name brand sku')
        .populate('actor', 'name role email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      InventoryTransaction.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: transactions.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      transactions,
    });
  } catch (error) {
    next(error);
  }
};
