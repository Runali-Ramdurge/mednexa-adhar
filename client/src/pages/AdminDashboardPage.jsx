import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ShoppingBag,
  FileText,
  Truck,
  AlertTriangle,
  Boxes,
  TrendingUp,
  Receipt,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import api from '../services/api';
import { StatusBadge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminDashboardPage = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const res = await api.get('/dashboard/metrics');
      if (res.data?.success) {
        setData(res.data);
      }
    } catch (err) {
      console.error('Failed to load dashboard metrics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) return <LoadingSpinner text="Computing store metrics..." />;

  const { metrics, salesTrend, topMedicines, recentOrders } = data || {};

  return (
    <div className="space-y-8">
      {/* Top Banner & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Store Administration Overview</h1>
          <p className="text-xs text-slate-500 mt-1">
            Real-time sales, inventory alerts, and fulfillment metrics derived from active database transactions
          </p>
        </div>

        <button
          onClick={fetchDashboard}
          className="px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-2 shadow-xs transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh Metrics
        </button>
      </div>

      {/* Critical Alert Cards (Prescriptions & Inventory) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/admin/prescriptions"
          className={`p-5 rounded-2xl border transition-all ${
            metrics?.pendingRxCount > 0
              ? 'bg-purple-50/80 border-purple-200 text-purple-900 shadow-xs'
              : 'bg-white border-slate-200/80 text-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Prescriptions Pending Review</span>
            <FileText className="w-5 h-5 text-purple-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black">{metrics?.pendingRxCount || 0}</span>
            <span className="text-xs font-medium text-purple-700">Awaiting pharmacist action</span>
          </div>
        </Link>

        <Link
          to="/admin/orders?status=READY_FOR_DISPATCH"
          className={`p-5 rounded-2xl border transition-all ${
            metrics?.readyDispatchCount > 0
              ? 'bg-teal-50/80 border-teal-200 text-teal-900 shadow-xs'
              : 'bg-white border-slate-200/80 text-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Ready for Dispatch</span>
            <Truck className="w-5 h-5 text-teal-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black">{metrics?.readyDispatchCount || 0}</span>
            <span className="text-xs font-medium text-teal-700">Ready to assign agent</span>
          </div>
        </Link>

        <Link
          to="/admin/inventory"
          className={`p-5 rounded-2xl border transition-all ${
            metrics?.nearExpiryCount > 0
              ? 'bg-amber-50/80 border-amber-200 text-amber-900 shadow-xs'
              : 'bg-white border-slate-200/80 text-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Batches Expiring (60 Days)</span>
            <AlertTriangle className="w-5 h-5 text-amber-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black">{metrics?.nearExpiryCount || 0}</span>
            <span className="text-xs font-medium text-amber-700">FEFO rotation alert</span>
          </div>
        </Link>

        <Link
          to="/admin/inventory"
          className={`p-5 rounded-2xl border transition-all ${
            metrics?.lowStockCount > 0
              ? 'bg-rose-50/80 border-rose-200 text-rose-900 shadow-xs'
              : 'bg-white border-slate-200/80 text-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Low Stock Medicines</span>
            <Boxes className="w-5 h-5 text-rose-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-black">{metrics?.lowStockCount || 0}</span>
            <span className="text-xs font-medium text-rose-700">Reorder threshold hit</span>
          </div>
        </Link>
      </div>

      {/* Revenue Statistics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-400 block">Today's Completed Sales</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">
            ₹{metrics?.todayTotalRevenueFormatted || '0.00'}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">
            {metrics?.todayCompletedCount || 0} bills completed today
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-400 block">All-Time Paid Revenue</span>
          <span className="text-2xl font-black text-slate-900 mt-1 block">
            ₹{metrics?.grossPaidRevenueFormatted || '0.00'}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">Gross verified payments</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-400 block">Processed Refunds</span>
          <span className="text-2xl font-black text-rose-600 mt-1 block">
            ₹{metrics?.refundTotalFormatted || '0.00'}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">Returns & cancellations</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <span className="text-xs font-semibold text-slate-400 block">Net Collected Revenue</span>
          <span className="text-2xl font-black text-teal-700 mt-1 block">
            ₹{metrics?.netRevenueFormatted || '0.00'}
          </span>
          <span className="text-[11px] text-slate-500 mt-1 block">Paid revenue minus refunds</span>
        </div>
      </div>

      {/* Sales Trend Chart (7 Days) */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-sm text-slate-900">7-Day Real Sales Trend (₹)</h3>
            <p className="text-xs text-slate-400">Aggregated breakdown between Counter POS and Online Order sales</p>
          </div>
          <Link to="/admin/reports" className="text-xs font-bold text-teal-600 hover:underline">
            Detailed Reports →
          </Link>
        </div>

        <div className="h-72 w-full pt-2">
          {salesTrend?.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(val) => `₹${val}`} />
                <Tooltip
                  formatter={(val) => [`₹${Number(val).toFixed(2)}`, '']}
                  contentStyle={{ borderRadius: 8, fontSize: 12, border: '1px solid #e2e8f0' }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="posRevenue" name="Counter POS (₹)" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="onlineRevenue" name="Online Store (₹)" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-400">
              No sales data recorded in the last 7 days.
            </div>
          )}
        </div>
      </div>

      {/* Two Column Grid: Top Selling Products & Recent Orders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top Selling Products */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-900">Top Dispensed Medicines</h3>
            <span className="text-[11px] text-slate-400">By quantity sold</span>
          </div>

          {topMedicines?.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No sales recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {topMedicines?.map((med, idx) => (
                <div
                  key={med.id || idx}
                  className="flex items-center justify-between p-3 bg-slate-50 rounded-xl text-xs"
                >
                  <div className="space-y-0.5">
                    <span className="font-bold text-slate-800">{med.name}</span>
                    <span className="text-[10px] text-slate-400 block">SKU: {med.sku}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-extrabold text-slate-900 block">{med.quantitySold} units</span>
                    <span className="text-[10px] text-teal-700 font-semibold">₹{med.revenue}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Orders */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-sm text-slate-900">Recent Customer Orders</h3>
            <Link to="/admin/orders" className="text-xs font-bold text-teal-600 hover:underline">
              View All Orders →
            </Link>
          </div>

          {recentOrders?.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-6">No online orders received yet.</p>
          ) : (
            <div className="space-y-3">
              {recentOrders?.map((ord) => (
                <div
                  key={ord._id}
                  className="p-3 bg-slate-50 rounded-xl flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">#{ord.orderNumber}</span>
                      <StatusBadge status={ord.orderStatus} />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {ord.customer?.name} • ₹{(ord.totalMinor / 100).toFixed(2)}
                    </p>
                  </div>

                  <Link
                    to={`/admin/orders?search=${ord.orderNumber}`}
                    className="p-1.5 text-slate-400 hover:text-teal-600"
                    title="View Order"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
