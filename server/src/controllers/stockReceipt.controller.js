import { StockReceipt } from '../models/StockReceipt.js';
import { Supplier } from '../models/Supplier.js';
import { Medicine } from '../models/Medicine.js';
import { InventoryBatch } from '../models/InventoryBatch.js';
import { InventoryTransaction } from '../models/InventoryTransaction.js';
import { withSafeTransaction } from '../config/db.js';
import { logAudit } from '../utils/audit.js';

export const createStockReceipt = async (req, res, next) => {
  try {
    const { supplierId, supplierInvoiceNumber, items, notes } = req.body;

    if (!supplierId || !items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Supplier ID and at least one stock receipt item are required.',
      });
    }

    const supplier = await Supplier.findById(supplierId);
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found.' });
    }

    // Generate unique sequential receipt number
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const countToday = await StockReceipt.countDocuments({
      receiptNumber: new RegExp(`^RCP-${todayStr}-`),
    });
    const receiptNumber = `RCP-${todayStr}-${String(countToday + 1).padStart(4, '0')}`;

    const receiptResult = await withSafeTransaction(async (session) => {
      let totalAmountMinor = 0;
      const receiptItems = [];

      for (const item of items) {
        const { medicineId, batchNumber, expiryDate, receivedQuantity, purchaseCostMinor, sellingPriceMinor } = item;

        if (!medicineId || !batchNumber || !expiryDate || !receivedQuantity || purchaseCostMinor === undefined || sellingPriceMinor === undefined) {
          throw new Error('Each item requires medicineId, batchNumber, expiryDate, receivedQuantity, purchaseCostMinor, and sellingPriceMinor.');
        }

        const expDate = new Date(expiryDate);
        if (expDate <= new Date()) {
          throw new Error(`Cannot receive already expired batch "${batchNumber}". Expiry must be in the future.`);
        }

        const medicine = await Medicine.findById(medicineId).session(session);
        if (!medicine) {
          throw new Error(`Medicine not found with ID: ${medicineId}`);
        }

        const qty = parseInt(receivedQuantity, 10);
        const costMinor = Math.round(Number(purchaseCostMinor));
        const sellMinor = Math.round(Number(sellingPriceMinor));
        totalAmountMinor += qty * costMinor;

        receiptItems.push({
          medicine: medicine._id,
          medicineName: medicine.name,
          batchNumber: batchNumber.toUpperCase().trim(),
          expiryDate: expDate,
          receivedQuantity: qty,
          purchaseCostMinor: costMinor,
          sellingPriceMinor: sellMinor,
        });

        // Upsert or create inventory batch
        let batch = await InventoryBatch.findOne({
          medicine: medicine._id,
          batchNumber: batchNumber.toUpperCase().trim(),
        }).session(session);

        if (batch) {
          batch.currentQuantity += qty;
          batch.receivedQuantity += qty;
          batch.purchaseCostMinor = costMinor;
          batch.sellingPriceMinor = sellMinor;
          batch.expiryDate = expDate;
          if (batch.status === 'DEPLETED') batch.status = 'ACTIVE';
          await batch.save({ session });
        } else {
          batch = await InventoryBatch.create(
            [
              {
                batchNumber: batchNumber.toUpperCase().trim(),
                medicine: medicine._id,
                supplier: supplier._id,
                purchaseCostMinor: costMinor,
                sellingPriceMinor: sellMinor,
                receivedQuantity: qty,
                currentQuantity: qty,
                expiryDate: expDate,
                status: 'ACTIVE',
              },
            ],
            { session }
          );
          batch = batch[0];
        }

        // Update medicine stock & latest purchase cost
        medicine.totalStockQuantity += qty;
        medicine.purchaseCostMinor = costMinor;
        if (sellMinor > 0) {
          medicine.sellingPriceMinor = sellMinor;
        }
        await medicine.save({ session });

        // Record immutable ledger entry
        await InventoryTransaction.create(
          [
            {
              transactionType: 'RECEIPT',
              referenceId: receiptNumber,
              referenceType: 'StockReceipt',
              medicine: medicine._id,
              batch: batch._id,
              batchNumber: batch.batchNumber,
              quantityChange: qty,
              balanceAfter: batch.currentQuantity,
              reason: `Stock received via receipt ${receiptNumber} from supplier ${supplier.name}`,
              actor: req.user._id,
            },
          ],
          { session }
        );
      }

      const receipt = await StockReceipt.create(
        [
          {
            receiptNumber,
            supplier: supplier._id,
            supplierInvoiceNumber: supplierInvoiceNumber || '',
            items: receiptItems,
            totalAmountMinor,
            receivedBy: req.user._id,
            notes: notes || '',
          },
        ],
        { session }
      );

      return receipt[0];
    });

    await logAudit(req, {
      action: 'STOCK_RECEIPT_CREATED',
      resourceType: 'StockReceipt',
      resourceId: receiptResult._id.toString(),
      details: { receiptNumber, totalAmountMinor: receiptResult.totalAmountMinor },
    });

    res.status(201).json({
      success: true,
      message: 'Stock receipt created and inventory updated successfully.',
      stockReceipt: receiptResult,
    });
  } catch (error) {
    next(error);
  }
};

export const getStockReceipts = async (req, res, next) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [receipts, total] = await Promise.all([
      StockReceipt.find()
        .populate('supplier', 'name phone gstin')
        .populate('receivedBy', 'name email')
        .sort({ receivedDate: -1 })
        .skip(skip)
        .limit(limitNum),
      StockReceipt.countDocuments(),
    ]);

    res.json({
      success: true,
      count: receipts.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      receipts,
    });
  } catch (error) {
    next(error);
  }
};

export const getStockReceiptById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const receipt = await StockReceipt.findById(id)
      .populate('supplier', 'name phone email address gstin drugLicenseNumber')
      .populate('receivedBy', 'name email');

    if (!receipt) {
      return res.status(404).json({ success: false, message: 'Stock receipt not found.' });
    }

    res.json({ success: true, receipt });
  } catch (error) {
    next(error);
  }
};
