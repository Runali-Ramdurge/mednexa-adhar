import { StoreSettings } from '../models/StoreSettings.js';
import { AuditLog } from '../models/AuditLog.js';
import { getPaymentGatewayStatus } from '../integrations/payments/razorpay.js';
import { getEmailStatus } from '../integrations/email/nodemailer.js';
import { getWhatsAppStatus } from '../integrations/whatsapp/whatsapp.js';
import { logAudit } from '../utils/audit.js';

export const getStoreSettings = async (req, res, next) => {
  try {
    let settings = await StoreSettings.findOne();
    if (!settings) {
      settings = await StoreSettings.create({
        storeName: 'Adhar Generic Medicine Store',
        phone: '98228 66075',
        address: { street: 'Near Bus Stop, Navbhag Road', city: 'Kurundwad', state: 'Maharashtra', postalCode: '416106', country: 'India' },
        supportHours: 'Closing time: 9:00 PM',
      });
    }

    res.json({ success: true, settings });
  } catch (error) {
    next(error);
  }
};

export const updateStoreSettings = async (req, res, next) => {
  try {
    let settings = await StoreSettings.findOne();
    if (!settings) {
      settings = new StoreSettings();
    }

    const fields = [
      'storeName', 'legalName', 'gstin', 'drugLicenseNumber', 'phone', 'email',
      'address', 'defaultTaxRatePercent', 'deliveryPricing',
      'isStoreOpenForOrders', 'allowCod', 'supportHours'
    ];

    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        settings[field] = req.body[field];
      }
    });

    const pricing = settings.deliveryPricing?.toObject?.() || settings.deliveryPricing || {};
    if (!Number.isFinite(Number(pricing.freeRadiusKm)) || Number(pricing.freeRadiusKm) < 0) {
      return res.status(400).json({ success: false, message: 'Free delivery radius must be a non-negative number.' });
    }
    if (pricing.ratePerKmMinor !== null && pricing.ratePerKmMinor !== undefined
      && (!Number.isInteger(Number(pricing.ratePerKmMinor)) || Number(pricing.ratePerKmMinor) < 0)) {
      return res.status(400).json({ success: false, message: 'Per-kilometre delivery rate must be empty or a non-negative whole minor-currency amount.' });
    }
    if (pricing.maximumDistanceKm !== null && pricing.maximumDistanceKm !== undefined
      && (!Number.isFinite(Number(pricing.maximumDistanceKm)) || Number(pricing.maximumDistanceKm) <= 0)) {
      return res.status(400).json({ success: false, message: 'Maximum delivery distance must be empty or greater than zero.' });
    }
    if (pricing.calculationMethod === 'ROAD_ROUTE' && !pricing.provider) {
      return res.status(400).json({ success: false, message: 'A routing provider name is required for road-route pricing.' });
    }

    await settings.save();

    await logAudit(req, {
      action: 'STORE_SETTINGS_UPDATED',
      resourceType: 'StoreSettings',
      resourceId: settings._id.toString(),
      details: { storeName: settings.storeName },
    });

    res.json({ success: true, message: 'Store settings updated successfully.', settings });
  } catch (error) {
    next(error);
  }
};

export const getIntegrationsStatus = async (req, res, next) => {
  try {
    const payment = getPaymentGatewayStatus();
    const email = getEmailStatus();
    const whatsapp = getWhatsAppStatus();

    res.json({
      success: true,
      integrations: {
        payment,
        email,
        whatsapp,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    const { action, resourceType, page = 1, limit = 25 } = req.query;
    const query = {};

    if (action) query.action = action;
    if (resourceType) query.resourceType = resourceType;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [logs, total] = await Promise.all([
      AuditLog.find(query)
        .populate('actor', 'name email role')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limitNum),
      AuditLog.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: logs.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      logs,
    });
  } catch (error) {
    next(error);
  }
};
