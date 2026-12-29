import { Review } from '../models/Review.js';
import { Order } from '../models/Order.js';
import { Medicine } from '../models/Medicine.js';
import { logAudit } from '../utils/audit.js';

export const submitReview = async (req, res, next) => {
  try {
    const { medicineId, orderId, rating, title, comment } = req.body;

    if (!medicineId || !orderId || !rating || !comment) {
      return res.status(400).json({
        success: false,
        message: 'Medicine ID, Order ID, rating (1-5), and review comment are required.',
      });
    }

    const numRating = Number(rating);
    if (isNaN(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be an integer between 1 and 5.' });
    }

    // Purchase verification: Order must belong to this customer and be DELIVERED
    const order = await Order.findOne({
      _id: orderId,
      customer: req.user._id,
      orderStatus: 'DELIVERED',
    });

    if (!order) {
      return res.status(403).json({
        success: false,
        message: 'Reviews can only be submitted for delivered orders purchased from your account.',
      });
    }

    // Verify medicine was actually an item in this order
    const hasMedicine = order.items.some(
      (item) => item.medicine.toString() === medicineId.toString()
    );

    if (!hasMedicine) {
      return res.status(400).json({
        success: false,
        message: 'This medicine was not part of the specified order.',
      });
    }

    // Check for duplicate review
    const existingReview = await Review.findOne({
      customer: req.user._id,
      medicine: medicineId,
      order: orderId,
    });

    if (existingReview) {
      return res.status(409).json({
        success: false,
        message: 'You have already submitted a review for this medicine from this order.',
      });
    }

    const review = await Review.create({
      customer: req.user._id,
      medicine: medicineId,
      order: orderId,
      rating: Math.round(numRating),
      title: title || '',
      comment: comment.trim(),
      status: 'APPROVED', // Default to visible, Store Admin can moderate
    });

    await logAudit(req, {
      action: 'REVIEW_SUBMITTED',
      resourceType: 'Review',
      resourceId: review._id.toString(),
      details: { medicineId, rating },
    });

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully. Thank you for your feedback!',
      review,
    });
  } catch (error) {
    next(error);
  }
};

export const getMedicineReviews = async (req, res, next) => {
  try {
    const { medicineId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [reviews, total, agg] = await Promise.all([
      Review.find({ medicine: medicineId, status: 'APPROVED' })
        .populate('customer', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Review.countDocuments({ medicine: medicineId, status: 'APPROVED' }),
      Review.aggregate([
        { $match: { medicine: (await Medicine.findById(medicineId))?._id, status: 'APPROVED' } },
        {
          $group: {
            _id: null,
            averageRating: { $avg: '$rating' },
            ratingCount: { $sum: 1 },
          },
        },
      ]),
    ]);

    const stats = agg[0]
      ? { averageRating: Number(agg[0].averageRating.toFixed(1)), reviewCount: agg[0].ratingCount }
      : { averageRating: 0, reviewCount: 0 };

    res.json({
      success: true,
      stats,
      count: reviews.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      reviews,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminReviews = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const query = {};
    if (status) query.status = status;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10)));
    const skip = (pageNum - 1) * limitNum;

    const [reviews, total] = await Promise.all([
      Review.find(query)
        .populate('customer', 'name email')
        .populate('medicine', 'name sku strength')
        .populate('order', 'orderNumber')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Review.countDocuments(query),
    ]);

    res.json({
      success: true,
      count: reviews.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      reviews,
    });
  } catch (error) {
    next(error);
  }
};

export const moderateReview = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, moderationNotes } = req.body;

    if (!['APPROVED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be APPROVED or REJECTED.' });
    }

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }

    review.status = status;
    review.moderatedBy = req.user._id;
    review.moderationNotes = moderationNotes || '';
    review.moderatedAt = new Date();
    await review.save();

    await logAudit(req, {
      action: 'REVIEW_MODERATED',
      resourceType: 'Review',
      resourceId: review._id.toString(),
      details: { status, moderationNotes },
    });

    res.json({ success: true, message: `Review marked as ${status}.`, review });
  } catch (error) {
    next(error);
  }
};
