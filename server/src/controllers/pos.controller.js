import { Sale } from '../models/Sale.js';
import { Invoice } from '../models/Invoice.js';
import { Medicine } from '../models/Medicine.js';
import { StoreSettings } from '../models/StoreSettings.js';
import { InventoryService } from '../services/inventory.service.js';
import { withSafeTransaction } from '../config/db.js';
import { logAudit } from '../utils/audit.js';

export const calculatePosBill = async (req, res, next) => {
  try {
    const { items, discountPercentage = 0 } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart items are required.' });
    }

    let subtotalMinor = 0;
    let totalTaxMinor = 0;
    const computedItems = [];

    for (const item of items) {
      const { medicineId, quantity } = item;
      const medicine = await Medicine.findById(medicineId);
      if (!medicine) {
        return res.status(404).json({ success: false, message: `Medicine not found: ${medicineId}` });
      }

      const qty = Math.max(1, parseInt(quantity, 10));
      // FEFO allocation preview
      const allocations = await InventoryService.allocateBatchesFEFO(medicine._id, qty);

      for (const alloc of allocations) {
        const linePriceMinor = alloc.sellingPriceMinor || medicine.sellingPriceMinor;
        const lineGrossMinor = linePriceMinor * alloc.quantity;
        const taxRate = medicine.taxRatePercent || 12;
        // Tax is included or calculated based on selling price
        const lineTaxMinor = Math.round((lineGrossMinor * taxRate) / (100 + taxRate));

        subtotalMinor += lineGrossMinor;
        totalTaxMinor += lineTaxMinor;

        computedItems.push({
          medicineId: medicine._id,
          medicineName: medicine.name,
          sku: medicine.sku,
          batchId: alloc.batchId,
          batchNumber: alloc.batchNumber,
          expiryDate: alloc.expiryDate,
          quantity: alloc.quantity,
          unitPriceMinor: linePriceMinor,
          purchaseCostMinor: alloc.purchaseCostMinor,
          taxPercent: taxRate,
          lineTotalMinor: lineGrossMinor,
        });
      }
    }

    const discountMinor = Math.round((subtotalMinor * Math.min(100, Math.max(0, Number(discountPercentage)))) / 100);
    const netTotalBeforeRound = subtotalMinor - discountMinor;
    // Round to nearest Rupee (100 minor units)
    const totalAmountMinor = Math.round(netTotalBeforeRound / 100) * 100;
    const roundOffMinor = totalAmountMinor - netTotalBeforeRound;

    res.json({
      success: true,
      calculation: {
        items: computedItems,
        subtotalMinor,
        discountPercentage: Number(discountPercentage),
        discountMinor,
        taxMinor: totalTaxMinor,
        roundOffMinor,
        totalAmountMinor,
        subtotalFormatted: (subtotalMinor / 100).toFixed(2),
        discountFormatted: (discountMinor / 100).toFixed(2),
        taxFormatted: (totalTaxMinor / 100).toFixed(2),
        totalFormatted: (totalAmountMinor / 100).toFixed(2),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const completePosSale = async (req, res, next) => {
  try {
    const {
      customerName,
      customerPhone,
      items,
      discountPercentage = 0,
      paymentMethod,
      paymentReference,
    } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Sale items are required.' });
    }

    if (!['CASH', 'CARD', 'UPI'].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid payment method. Must be CASH, CARD, or UPI.',
      });
    }

    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const countToday = await Sale.countDocuments({
      saleNumber: new RegExp(`^POS-${todayStr}-`),
    });
    const saleNumber = `POS-${todayStr}-${String(countToday + 1).padStart(4, '0')}`;
    const invoiceNumber = `INV-${todayStr}-${String(countToday + 1).padStart(4, '0')}`;

    const settings = (await StoreSettings.findOne()) || {
      storeName: 'Adhar Generic Medicine Store',
      legalName: '',
      gstin: '',
      drugLicenseNumber: '',
      address: { street: 'Near Bus Stop, Navbhag Road', city: 'Kurundwad', state: 'Maharashtra', postalCode: '416106', country: 'India' },
      phone: '98228 66075',
      email: '',
    };

    const saleResult = await withSafeTransaction(async (session) => {
      let subtotalMinor = 0;
      let totalTaxMinor = 0;
      const saleItems = [];
      const invoiceItems = [];
      const stockDeductions = [];

      for (const item of items) {
        const { medicineId, quantity } = item;
        const medicine = await Medicine.findById(medicineId).session(session);
        if (!medicine) {
          throw new Error(`Medicine not found: ${medicineId}`);
        }

        const qty = Math.max(1, parseInt(quantity, 10));
        // FEFO batch allocation
        const allocations = await InventoryService.allocateBatchesFEFO(medicine._id, qty);

        for (const alloc of allocations) {
          const unitPriceMinor = alloc.sellingPriceMinor || medicine.sellingPriceMinor;
          const lineGrossMinor = unitPriceMinor * alloc.quantity;
          const taxRate = medicine.taxRatePercent || 12;
          const lineTaxMinor = Math.round((lineGrossMinor * taxRate) / (100 + taxRate));

          subtotalMinor += lineGrossMinor;
          totalTaxMinor += lineTaxMinor;

          saleItems.push({
            medicine: medicine._id,
            medicineName: medicine.name,
            sku: medicine.sku,
            batch: alloc.batchId,
            batchNumber: alloc.batchNumber,
            expiryDate: alloc.expiryDate,
            quantity: alloc.quantity,
            unitPriceMinor,
            purchaseCostMinor: alloc.purchaseCostMinor,
            taxPercent: taxRate,
            discountMinor: 0,
            lineTotalMinor: lineGrossMinor,
          });

          invoiceItems.push({
            medicineName: medicine.name,
            sku: medicine.sku,
            batchNumber: alloc.batchNumber,
            expiryDate: alloc.expiryDate,
            quantity: alloc.quantity,
            unitPriceMinor,
            taxPercent: taxRate,
            discountMinor: 0,
            lineTotalMinor: lineGrossMinor,
          });

          stockDeductions.push({
            batchId: alloc.batchId,
            batchNumber: alloc.batchNumber,
            quantity: alloc.quantity,
          });
        }
      }

      // Deduct inventory atomically
      await InventoryService.deductAllocatedStock(stockDeductions, {
        transactionType: 'SALE',
        referenceId: saleNumber,
        referenceType: 'Sale',
        reason: `POS Sale ${saleNumber}`,
        actorId: req.user._id,
      });

      const discountMinor = Math.round((subtotalMinor * Math.min(100, Math.max(0, Number(discountPercentage)))) / 100);
      const netTotalBeforeRound = subtotalMinor - discountMinor;
      const totalAmountMinor = Math.round(netTotalBeforeRound / 100) * 100;
      const roundOffMinor = totalAmountMinor - netTotalBeforeRound;

      // Create persistent invoice
      const addressText = typeof settings.address === 'object'
        ? `${settings.address.street || ''}, ${settings.address.city || ''}, ${settings.address.state || ''} - ${settings.address.postalCode || ''}`
        : String(settings.address || '');

      const invoice = await Invoice.create(
        [
          {
            invoiceNumber,
            invoiceType: 'POS_SALE',
            referenceId: saleNumber,
            referenceType: 'Sale',
            customerDetails: {
              name: customerName?.trim() || 'Walk-in Customer',
              phone: customerPhone?.trim() || '',
              email: '',
              addressText: 'Counter Sale',
            },
            storeSnapshot: {
              storeName: settings.storeName,
              legalName: settings.legalName,
              gstin: settings.gstin,
              drugLicenseNumber: settings.drugLicenseNumber,
              addressText,
              phone: settings.phone,
              email: settings.email,
            },
            items: invoiceItems,
            subtotalMinor,
            discountMinor,
            taxMinor: totalTaxMinor,
            deliveryFeeMinor: 0,
            roundOffMinor,
            totalMinor: totalAmountMinor,
            paymentMethod,
            paymentStatus: 'PAID',
          },
        ],
        { session }
      );

      // Create sale record
      const sale = await Sale.create(
        [
          {
            saleNumber,
            cashier: req.user._id,
            customerName: customerName?.trim() || 'Walk-in Customer',
            customerPhone: customerPhone?.trim() || '',
            items: saleItems,
            subtotalMinor,
            totalDiscountMinor: discountMinor,
            totalTaxMinor,
            roundOffMinor,
            totalAmountMinor,
            paymentMethod,
            paymentStatus: 'PAID',
            paymentReference: paymentReference || '',
            invoice: invoice[0]._id,
          },
        ],
        { session }
      );

      return { sale: sale[0], invoice: invoice[0] };
    });

    await logAudit(req, {
      action: 'POS_SALE_COMPLETED',
      resourceType: 'Sale',
      resourceId: saleResult.sale._id.toString(),
      details: {
        saleNumber,
        invoiceNumber,
        totalAmountMinor: saleResult.sale.totalAmountMinor,
        paymentMethod,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Sale completed and invoice issued successfully.',
      sale: saleResult.sale,
      invoice: saleResult.invoice,
    });
  } catch (error) {
    next(error);
  }
};

export const getPosSales = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { saleNumber: new RegExp(search.trim(), 'i') },
        { customerName: new RegExp(search.trim(), 'i') },
        { customerPhone: new RegExp(search.trim(), 'i') },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [sales, total] = await Promise.all([
      Sale.find(query)
        .populate('cashier', 'name email')
        .populate('invoice', 'invoiceNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Sale.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: sales.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      sales,
    });
  } catch (error) {
    next(error);
  }
};

export const getPosSaleById = async (req, res, next) => {
  try {
    const { id } = req.params;
    const sale = await Sale.findById(id)
      .populate('cashier', 'name email')
      .populate('invoice')
      .populate('items.medicine', 'name sku strength dosageForm');

    if (!sale) {
      return res.status(404).json({ success: false, message: 'Sale record not found.' });
    }

    res.json({ success: true, sale });
  } catch (error) {
    next(error);
  }
};

export const processSaleRefund = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason || reason.trim().length < 5) {
      return res.status(400).json({
        success: false,
        message: 'A mandatory refund reason (minimum 5 characters) is required.',
      });
    }

    const sale = await Sale.findById(id);
    if (!sale) {
      return res.status(404).json({ success: false, message: 'Sale record not found.' });
    }

    if (sale.paymentStatus === 'REFUNDED') {
      return res.status(400).json({ success: false, message: 'Sale has already been refunded.' });
    }

    // Restore stock to batches
    const allocationsToRestore = sale.items.map((item) => ({
      batch: item.batch,
      batchNumber: item.batchNumber,
      quantity: item.quantity,
    }));

    await InventoryService.restoreStock(allocationsToRestore, {
      transactionType: 'RETURN',
      referenceId: sale.saleNumber,
      referenceType: 'Sale',
      reason: `POS Return/Refund for sale ${sale.saleNumber}: ${reason.trim()}`,
      actorId: req.user._id,
    });

    sale.paymentStatus = 'REFUNDED';
    sale.refundDetails = {
      refundedAmountMinor: sale.totalAmountMinor,
      refundReason: reason.trim(),
      refundedAt: new Date(),
      refundedBy: req.user._id,
    };
    await sale.save();

    if (sale.invoice) {
      await Invoice.findByIdAndUpdate(sale.invoice, { paymentStatus: 'REFUNDED' });
    }

    await logAudit(req, {
      action: 'POS_SALE_REFUNDED',
      resourceType: 'Sale',
      resourceId: sale._id.toString(),
      details: { saleNumber: sale.saleNumber, amountMinor: sale.totalAmountMinor, reason },
    });

    res.json({
      success: true,
      message: 'Sale refunded and inventory restored to batches successfully.',
      sale,
    });
  } catch (error) {
    next(error);
  }
};
