import mongoose from 'mongoose';
import { Medicine } from '../models/Medicine.js';
import { InventoryBatch } from '../models/InventoryBatch.js';
import { Review } from '../models/Review.js';
import { logAudit } from '../utils/audit.js';
import { validateCatalogImage } from '../utils/imageValidation.js';
import fs from 'node:fs/promises';

export const getMedicines = async (req, res, next) => {
  try {
    const {
      search,
      category,
      brand,
      dosageForm,
      prescriptionRequired,
      inStock,
      sort = 'newest',
      page = 1,
      limit = 20,
    } = req.query;

    const query = {};

    // Only STORE_ADMIN can view inactive medicines
    if (req.user?.role !== 'STORE_ADMIN') {
      query.isActive = true;
    }

    if (category) {
      query.category = category;
    }

    if (brand) {
      query.brand = new RegExp(brand, 'i');
    }

    if (dosageForm) {
      query.dosageForm = dosageForm;
    }

    if (prescriptionRequired !== undefined && prescriptionRequired !== '') {
      query.prescriptionRequired = prescriptionRequired === 'true';
    }

    if (inStock === 'true') {
      query.totalStockQuantity = { $gt: 0 };
    }

    if (search) {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { name: searchRegex },
        { genericName: searchRegex },
        { activeIngredients: searchRegex },
        { brand: searchRegex },
        { manufacturer: searchRegex },
        { sku: searchRegex },
      ];
    }

    const sortOptions = {};
    if (sort === 'price_asc') sortOptions.sellingPriceMinor = 1;
    else if (sort === 'price_desc') sortOptions.sellingPriceMinor = -1;
    else if (sort === 'name_asc') sortOptions.name = 1;
    else sortOptions.createdAt = -1; // newest

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    // Projection: Omit purchaseCostMinor for non-admin requests
    let projection = {};
    if (req.user?.role !== 'STORE_ADMIN') {
      projection = { purchaseCostMinor: 0 };
    }

    const [medicines, total] = await Promise.all([
      Medicine.find(query, projection)
        .populate('category', 'name slug icon')
        .sort(sortOptions)
        .skip(skip)
        .limit(limitNum),
      Medicine.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: medicines.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      medicines,
    });
  } catch (error) {
    next(error);
  }
};

export const getMedicineById = async (req, res, next) => {
  try {
    const { id } = req.params;

    let projection = {};
    if (req.user?.role !== 'STORE_ADMIN') {
      projection = { purchaseCostMinor: 0 };
    }

    let medicine = null;
    if (id && mongoose.isValidObjectId(id)) {
      medicine = await Medicine.findById(id, projection).populate('category', 'name slug icon');
    }
    if (!medicine && id) {
      medicine = await Medicine.findOne({ sku: id.trim().toUpperCase() }, projection).populate('category', 'name slug icon');
    }
    if (!medicine) {
      return res.status(404).json({ success: false, message: 'Medicine not found.' });
    }

    // Customer reviews aggregate
    const reviews = await Review.find({ medicine: medicine._id, status: 'APPROVED' })
      .populate('customer', 'name')
      .sort({ createdAt: -1 })
      .limit(10);

    const ratingsAgg = await Review.aggregate([
      { $match: { medicine: medicine._id, status: 'APPROVED' } },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 },
        },
      },
    ]);

    const ratingSummary = ratingsAgg.length > 0 ? {
      averageRating: Number(ratingsAgg[0].avgRating.toFixed(1)),
      reviewCount: ratingsAgg[0].totalReviews,
    } : { averageRating: 0, reviewCount: 0 };

    // For Store Admin, also include active batch details
    let activeBatches = [];
    if (req.user?.role === 'STORE_ADMIN') {
      activeBatches = await InventoryBatch.find({
        medicine: medicine._id,
        currentQuantity: { $gt: 0 },
        status: 'ACTIVE',
      }).sort({ expiryDate: 1 });
    }

    res.json({
      success: true,
      medicine,
      ratingSummary,
      reviews,
      activeBatches,
    });
  } catch (error) {
    next(error);
  }
};

export const createMedicine = async (req, res, next) => {
  try {
    const {
      name,
      brand,
      genericName,
      category,
      manufacturer,
      strength,
      dosageForm,
      packSize,
      sku,
      barcode,
      description,
      images,
      sellingPriceMinor,
      mrpMinor,
      purchaseCostMinor,
      priceCurrency,
      priceSource,
      priceVerifiedAt,
      catalogStatus,
      taxRatePercent,
      prescriptionRequired,
      lowStockThreshold,
    } = req.body;

    if (!name || !brand || !genericName || !category || !manufacturer || !strength || !dosageForm || !packSize || !sku || sellingPriceMinor === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Required fields missing: name, brand, genericName, category, manufacturer, strength, dosageForm, packSize, sku, sellingPriceMinor.',
      });
    }
    if (!Number.isInteger(Number(sellingPriceMinor)) || Number(sellingPriceMinor) <= 0) {
      return res.status(400).json({ success: false, message: 'A positive verified selling price in minor INR units is required.' });
    }

    const existingSku = await Medicine.findOne({ sku: sku.toUpperCase() });
    if (existingSku) {
      return res.status(409).json({ success: false, message: `A medicine with SKU ${sku.toUpperCase()} already exists.` });
    }

    const medicine = await Medicine.create({
      name,
      brand,
      genericName,
      category,
      manufacturer,
      strength,
      dosageForm,
      packSize,
      sku: sku.toUpperCase(),
      barcode: barcode || '',
      description: description || '',
      images: images || [],
      sellingPriceMinor: Math.round(Number(sellingPriceMinor)),
      mrpMinor: Number(mrpMinor) > 0 ? Math.round(Number(mrpMinor)) : null,
      purchaseCostMinor: Number(purchaseCostMinor) > 0 ? Math.round(Number(purchaseCostMinor)) : null,
      priceCurrency: priceCurrency || 'INR',
      priceSource: priceSource || '',
      priceVerifiedAt: priceVerifiedAt || null,
      catalogStatus: catalogStatus || 'PENDING_VERIFICATION',
      taxRatePercent: taxRatePercent !== undefined ? Number(taxRatePercent) : 12,
      prescriptionRequired: Boolean(prescriptionRequired),
      lowStockThreshold: lowStockThreshold !== undefined ? Number(lowStockThreshold) : 15,
      totalStockQuantity: 0,
      isActive: true,
    });

    await logAudit(req, {
      action: 'MEDICINE_CREATED',
      resourceType: 'Medicine',
      resourceId: medicine._id.toString(),
      details: { sku: medicine.sku, name: medicine.name },
    });

    res.status(201).json({ success: true, message: 'Medicine added to catalogue.', medicine });
  } catch (error) {
    next(error);
  }
};

export const updateMedicine = async (req, res, next) => {
  try {
    const { id } = req.params;
    const medicine = await Medicine.findById(id);
    if (!medicine) {
      return res.status(404).json({ success: false, message: 'Medicine not found.' });
    }

    const fields = [
        'name', 'brand', 'genericName', 'category', 'manufacturer', 'strength',
        'dosageForm', 'packSize', 'barcode', 'description', 'images', 'catalogStatus',
        'sourceName', 'sourceUrl', 'lastVerifiedAt', 'verificationNotes',
        'activeIngredients', 'storageInstructions', 'warnings',
      'mrpMinor', 'priceCurrency', 'priceSource', 'priceVerifiedAt',
      'prescriptionRequired', 'isActive', 'lowStockThreshold'
    ];

    fields.forEach((f) => {
      if (req.body[f] !== undefined) medicine[f] = req.body[f];
    });

    if (req.body.sellingPriceMinor !== undefined) {
      const value = Number(req.body.sellingPriceMinor);
      if (!Number.isInteger(value) || value <= 0) {
        return res.status(400).json({ success: false, message: 'Selling price must be a positive integer in minor INR units.' });
      }
      medicine.sellingPriceMinor = value;
    }
    if (req.body.purchaseCostMinor !== undefined) {
      medicine.purchaseCostMinor = Math.round(Number(req.body.purchaseCostMinor));
    }
    if (req.body.taxRatePercent !== undefined) {
      medicine.taxRatePercent = Number(req.body.taxRatePercent);
    }
    if (req.body.sku && req.body.sku.toUpperCase() !== medicine.sku) {
      const existingSku = await Medicine.findOne({ sku: req.body.sku.toUpperCase() });
      if (existingSku) {
        return res.status(409).json({ success: false, message: `SKU ${req.body.sku.toUpperCase()} already in use.` });
      }
      medicine.sku = req.body.sku.toUpperCase();
    }

    await medicine.save();

    await logAudit(req, {
      action: 'MEDICINE_UPDATED',
      resourceType: 'Medicine',
      resourceId: medicine._id.toString(),
      details: { sku: medicine.sku, name: medicine.name },
    });

    res.json({ success: true, message: 'Medicine updated successfully.', medicine });
  } catch (error) {
    next(error);
  }
};

export const toggleMedicineStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const medicine = await Medicine.findById(id);
    if (!medicine) {
      return res.status(404).json({ success: false, message: 'Medicine not found.' });
    }

    medicine.isActive = !medicine.isActive;
    await medicine.save();

    await logAudit(req, {
      action: 'MEDICINE_STATUS_TOGGLED',
      resourceType: 'Medicine',
      resourceId: medicine._id.toString(),
      details: { isActive: medicine.isActive },
    });

    res.json({
      success: true,
      message: `Medicine ${medicine.isActive ? 'activated' : 'deactivated'}.`,
      isActive: medicine.isActive,
    });
  } catch (error) {
    next(error);
  }
};

export const uploadMedicineImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No image file uploaded.' });
    }

    try {
      await validateCatalogImage(req.file.path);
    } catch (validationError) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ success: false, message: validationError.message });
    }

    const imageUrl = `/uploads/catalog/${req.file.filename}`;
    res.status(201).json({
      success: true,
      message: 'Catalog image uploaded.',
      imageUrl,
    });
  } catch (error) {
    next(error);
  }
};
