import path from 'path';
import fs from 'fs';
import { PrescriptionRecord } from '../models/PrescriptionRecord.js';
import { Order } from '../models/Order.js';
import { getUploadDirectories } from '../middleware/upload.js';
import { logAudit } from '../utils/audit.js';
import { emitPrescriptionReviewed } from '../sockets/index.js';
import { sendEmailNotification } from '../integrations/email/nodemailer.js';

export const uploadPrescription = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Prescription document is required.' });
    }

    const prescription = await PrescriptionRecord.create({
      customer: req.user._id,
      originalFilename: req.file.originalname,
      storedFilename: req.file.filename,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      status: 'PENDING_REVIEW',
    });

    await logAudit(req, {
      action: 'PRESCRIPTION_UPLOADED',
      resourceType: 'PrescriptionRecord',
      resourceId: prescription._id.toString(),
      details: { originalFilename: prescription.originalFilename, fileSize: prescription.fileSize },
    });

    res.status(201).json({
      success: true,
      message: 'Prescription uploaded successfully. Awaiting pharmacist review.',
      prescription,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyPrescriptions = async (req, res, next) => {
  try {
    const prescriptions = await PrescriptionRecord.find({ customer: req.user._id })
      .sort({ createdAt: -1 });

    res.json({ success: true, count: prescriptions.length, prescriptions });
  } catch (error) {
    next(error);
  }
};

export const getPendingPrescriptions = async (req, res, next) => {
  try {
    const { status = 'PENDING_REVIEW', page = 1, limit = 20 } = req.query;
    const query = {};
    if (status) query.status = status;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [prescriptions, total] = await Promise.all([
      PrescriptionRecord.find(query)
        .populate('customer', 'name email phone')
        .populate('reviewedBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      PrescriptionRecord.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: prescriptions.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      prescriptions,
    });
  } catch (error) {
    next(error);
  }
};

export const reviewPrescription = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, reviewNotes } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be APPROVED or REJECTED.' });
    }

    if (status === 'REJECTED' && (!reviewNotes || reviewNotes.trim().length < 5)) {
      return res.status(400).json({
        success: false,
        message: 'A rejection reason (at least 5 characters) is mandatory when rejecting a prescription.',
      });
    }

    const prescription = await PrescriptionRecord.findById(id).populate('customer', 'name email phone');
    if (!prescription) {
      return res.status(404).json({ success: false, message: 'Prescription record not found.' });
    }

    prescription.status = status;
    prescription.reviewedBy = req.user._id;
    prescription.reviewNotes = reviewNotes ? reviewNotes.trim() : '';
    prescription.reviewedAt = new Date();
    await prescription.save();

    // Update any linked orders in PENDING_PRESCRIPTION_REVIEW
    const linkedOrders = await Order.find({ prescription: prescription._id });
    for (const order of linkedOrders) {
      if (status === 'APPROVED' && order.orderStatus === 'PENDING_PRESCRIPTION_REVIEW') {
        order.orderStatus = 'CONFIRMED';
        order.statusHistory.push({
          status: 'CONFIRMED',
          note: `Prescription approved by pharmacist: ${reviewNotes || 'Verified verified prescription'}`,
          actor: req.user._id,
        });
        await order.save();
      } else if (status === 'REJECTED' && order.orderStatus === 'PENDING_PRESCRIPTION_REVIEW') {
        order.orderStatus = 'PRESCRIPTION_REJECTED';
        order.statusHistory.push({
          status: 'PRESCRIPTION_REJECTED',
          note: `Prescription rejected: ${reviewNotes}`,
          actor: req.user._id,
        });
        await order.save();
      }
    }

    await logAudit(req, {
      action: 'PRESCRIPTION_REVIEWED',
      resourceType: 'PrescriptionRecord',
      resourceId: prescription._id.toString(),
      details: { status, reviewNotes },
    });

    // Real-time Socket.IO notification to customer
    emitPrescriptionReviewed(prescription.customer._id.toString(), prescription);

    // Email notification if customer email exists
    if (prescription.customer?.email) {
      sendEmailNotification({
        userId: prescription.customer._id,
        recipientEmail: prescription.customer.email,
        subject: `Prescription Review Update: ${status}`,
        text: `Hello ${prescription.customer.name}, your uploaded prescription has been ${status}. Notes: ${reviewNotes || 'None'}`,
        type: 'PRESCRIPTION_REVIEW',
      }).catch(() => {});
    }

    res.json({
      success: true,
      message: `Prescription marked as ${status}.`,
      prescription,
    });
  } catch (error) {
    next(error);
  }
};

export const getPrescriptionFile = async (req, res, next) => {
  try {
    const { id } = req.params;
    const prescription = await PrescriptionRecord.findById(id);

    if (!prescription) {
      return res.status(404).json({ success: false, message: 'Prescription record not found.' });
    }

    // Security check: Only uploading customer or STORE_ADMIN
    const isOwner = prescription.customer.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'STORE_ADMIN';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Prescriptions are confidential medical documents.',
      });
    }

    const { prescriptionsDir } = getUploadDirectories();
    const filePath = path.join(prescriptionsDir, prescription.storedFilename);

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Document file not found on server.' });
    }

    res.setHeader('Content-Type', prescription.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${prescription.originalFilename}"`);
    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  } catch (error) {
    next(error);
  }
};
