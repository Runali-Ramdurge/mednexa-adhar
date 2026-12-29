import { Sale } from '../models/Sale.js';
import { Order } from '../models/Order.js';
import { Medicine } from '../models/Medicine.js';
import { InventoryBatch } from '../models/InventoryBatch.js';
import { PrescriptionRecord } from '../models/PrescriptionRecord.js';
import { Refund } from '../models/Refund.js';

export const getAdminDashboardMetrics = async (req, res, next) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const now = new Date();
    const expiryThreshold = new Date();
    expiryThreshold.setDate(expiryThreshold.getDate() + 60); // 60 days

    // Run parallel database queries and aggregations
    const [
      todayPosSalesAgg,
      totalPosSalesAgg,
      todayOrdersAgg,
      totalOrdersPaidAgg,
      pendingOrdersCount,
      pendingRxCount,
      readyDispatchCount,
      activeDeliveriesCount,
      deliveredOrdersCount,
      failedDeliveriesCount,
      totalRefundsAgg,
      lowStockCount,
      nearExpiryCount,
      totalMedicinesCount,
    ] = await Promise.all([
      // Today's POS sales
      Sale.aggregate([
        { $match: { createdAt: { $gte: todayStart }, paymentStatus: 'PAID' } },
        { $group: { _id: null, totalMinor: { $sum: '$totalAmountMinor' }, count: { $sum: 1 } } },
      ]),
      // All time POS sales
      Sale.aggregate([
        { $match: { paymentStatus: 'PAID' } },
        { $group: { _id: null, totalMinor: { $sum: '$totalAmountMinor' }, count: { $sum: 1 } } },
      ]),
      // Today's Online Orders Paid
      Order.aggregate([
        { $match: { createdAt: { $gte: todayStart }, paymentStatus: 'PAID' } },
        { $group: { _id: null, totalMinor: { $sum: '$totalMinor' }, count: { $sum: 1 } } },
      ]),
      // All time Online Orders Paid
      Order.aggregate([
        { $match: { paymentStatus: 'PAID' } },
        { $group: { _id: null, totalMinor: { $sum: '$totalMinor' }, count: { $sum: 1 } } },
      ]),
      // Pending orders
      Order.countDocuments({ orderStatus: { $in: ['PLACED', 'PENDING_PAYMENT', 'CONFIRMED', 'PREPARING'] } }),
      // Prescriptions awaiting review
      PrescriptionRecord.countDocuments({ status: 'PENDING_REVIEW' }),
      // Orders ready for dispatch
      Order.countDocuments({ orderStatus: 'READY_FOR_DISPATCH' }),
      // Active deliveries
      Order.countDocuments({ deliveryStatus: { $in: ['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'] } }),
      // Completed deliveries
      Order.countDocuments({ deliveryStatus: 'DELIVERED' }),
      // Failed deliveries
      Order.countDocuments({ deliveryStatus: 'FAILED' }),
      // Total refunds
      Refund.aggregate([
        { $match: { status: 'PROCESSED' } },
        { $group: { _id: null, totalMinor: { $sum: '$amountMinor' }, count: { $sum: 1 } } },
      ]),
      // Low stock count
      Medicine.countDocuments({
        isActive: true,
        $expr: { $lte: ['$totalStockQuantity', '$lowStockThreshold'] },
      }),
      // Near expiry batches (active and expiring within 60 days)
      InventoryBatch.countDocuments({
        status: 'ACTIVE',
        currentQuantity: { $gt: 0 },
        expiryDate: { $lte: expiryThreshold, $gt: now },
      }),
      // Total active medicines
      Medicine.countDocuments({ isActive: true }),
    ]);

    const todayPosRevenue = todayPosSalesAgg[0]?.totalMinor || 0;
    const todayOnlineRevenue = todayOrdersAgg[0]?.totalMinor || 0;
    const todayTotalRevenue = todayPosRevenue + todayOnlineRevenue;
    const todayCompletedCount = (todayPosSalesAgg[0]?.count || 0) + (todayOrdersAgg[0]?.count || 0);

    const allTimePosRevenue = totalPosSalesAgg[0]?.totalMinor || 0;
    const allTimeOnlineRevenue = totalOrdersPaidAgg[0]?.totalMinor || 0;
    const grossPaidRevenue = allTimePosRevenue + allTimeOnlineRevenue;
    const refundTotalMinor = totalRefundsAgg[0]?.totalMinor || 0;
    const netRevenueMinor = grossPaidRevenue - refundTotalMinor;

    // Recent 7 days sales trend aggregation (both POS and Online)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [posTrend, orderTrend] = await Promise.all([
      Sale.aggregate([
        { $match: { createdAt: { $gte: sevenDaysAgo }, paymentStatus: 'PAID' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$totalAmountMinor' },
            count: { $sum: 1 },
          },
        },
      ]),
      Order.aggregate([
        { $match: { createdAt: { $gte: sevenDaysAgo }, paymentStatus: 'PAID' } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            revenue: { $sum: '$totalMinor' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    // Build unified 7-day trend map
    const trendMap = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().slice(0, 10);
      trendMap[dateStr] = { date: dateStr, posRevenue: 0, onlineRevenue: 0, totalRevenue: 0, orderCount: 0 };
    }

    posTrend.forEach((p) => {
      if (trendMap[p._id]) {
        trendMap[p._id].posRevenue = p.revenue / 100;
        trendMap[p._id].totalRevenue += p.revenue / 100;
        trendMap[p._id].orderCount += p.count;
      }
    });

    orderTrend.forEach((o) => {
      if (trendMap[o._id]) {
        trendMap[o._id].onlineRevenue = o.revenue / 100;
        trendMap[o._id].totalRevenue += o.revenue / 100;
        trendMap[o._id].orderCount += o.count;
      }
    });

    const salesTrend = Object.values(trendMap);

    // Top selling medicines (based on POS sales line items)
    const topMedicines = await Sale.aggregate([
      { $match: { paymentStatus: 'PAID' } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.medicine',
          medicineName: { $first: '$items.medicineName' },
          sku: { $first: '$items.sku' },
          totalQuantitySold: { $sum: '$items.quantity' },
          totalRevenueMinor: { $sum: '$items.lineTotalMinor' },
        },
      },
      { $sort: { totalQuantitySold: -1 } },
      { $limit: 5 },
    ]);

    // Recent orders summary
    const recentOrders = await Order.find()
      .populate('customer', 'name phone')
      .populate('assignedDeliveryPerson', 'name')
      .sort({ createdAt: -1 })
      .limit(6);

    res.json({
      success: true,
      metrics: {
        todayCompletedCount,
        todayTotalRevenueMinor: todayTotalRevenue,
        todayTotalRevenueFormatted: (todayTotalRevenue / 100).toFixed(2),
        grossPaidRevenueMinor: grossPaidRevenue,
        grossPaidRevenueFormatted: (grossPaidRevenue / 100).toFixed(2),
        refundTotalMinor,
        refundTotalFormatted: (refundTotalMinor / 100).toFixed(2),
        netRevenueMinor,
        netRevenueFormatted: (netRevenueMinor / 100).toFixed(2),
        pendingOrdersCount,
        pendingRxCount,
        readyDispatchCount,
        activeDeliveriesCount,
        deliveredOrdersCount,
        failedDeliveriesCount,
        lowStockCount,
        nearExpiryCount,
        totalMedicinesCount,
      },
      salesTrend,
      topMedicines: topMedicines.map((m) => ({
        id: m._id,
        name: m.medicineName,
        sku: m.sku,
        quantitySold: m.totalQuantitySold,
        revenue: (m.totalRevenueMinor / 100).toFixed(2),
      })),
      recentOrders,
    });
  } catch (error) {
    next(error);
  }
};

export const getSalesReport = async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const query = { paymentStatus: 'PAID' };

    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.createdAt.$lte = end;
      }
    }

    const [posSales, onlineOrders] = await Promise.all([
      Sale.find(query).populate('cashier', 'name').sort({ createdAt: -1 }),
      Order.find(query).populate('customer', 'name email').sort({ createdAt: -1 }),
    ]);

    const posTotalMinor = posSales.reduce((acc, s) => acc + s.totalAmountMinor, 0);
    const onlineTotalMinor = onlineOrders.reduce((acc, o) => acc + o.totalMinor, 0);

    res.json({
      success: true,
      report: {
        posSalesCount: posSales.length,
        posSalesTotalFormatted: (posTotalMinor / 100).toFixed(2),
        onlineOrdersCount: onlineOrders.length,
        onlineOrdersTotalFormatted: (onlineTotalMinor / 100).toFixed(2),
        combinedTotalFormatted: ((posTotalMinor + onlineTotalMinor) / 100).toFixed(2),
        posSales,
        onlineOrders,
      },
    });
  } catch (error) {
    next(error);
  }
};
