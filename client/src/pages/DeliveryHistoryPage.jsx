import React, { useState, useEffect } from 'react';
import {
  History,
  CheckCircle,
  XCircle,
  Calendar,
  Package,
  MapPin,
  RefreshCw,
  Search,
  AlertCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const DeliveryHistoryPage = () => {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all'); // all | completed | failed
  const [search, setSearch] = useState('');

  const fetchHistory = async () => {
    try {
      setLoading(true);
      setError('');
      // fetch completed and failed deliveries
      const query = filter === 'all' ? '' : `?status=${filter}`;
      const res = await api.get(`/deliveries/my-deliveries${query}`);
      if (res.data?.success) {
        // filter out active ones if 'all' was selected
        const list = res.data.deliveries || [];
        if (filter === 'all') {
          setDeliveries(list.filter((d) => ['DELIVERED', 'FAILED'].includes(d.deliveryStatus)));
        } else {
          setDeliveries(list);
        }
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to fetch delivery history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [filter]);

  const filtered = deliveries.filter((item) => {
    if (!search) return true;
    const q = search.toLowerCase();
    const orderNum = (item.orderNumber || item._id).toLowerCase();
    const custName = (item.customer?.name || item.shippingAddress?.fullName || '').toLowerCase();
    const address = (item.shippingAddress?.addressLine1 || '').toLowerCase();
    return orderNum.includes(q) || custName.includes(q) || address.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-teal-600" />
            Delivery History & Log
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Archived record of all completed handoffs and logged delivery attempts.
          </p>
        </div>
        <button
          onClick={fetchHistory}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filter Tabs & Search */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="flex items-center gap-1.5 bg-slate-200/60 p-1 rounded-xl">
          <button
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Past
          </button>
          <button
            onClick={() => setFilter('completed')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filter === 'completed' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Delivered
          </button>
          <button
            onClick={() => setFilter('failed')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              filter === 'failed' ? 'bg-white text-rose-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Failed Attempts
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by order #, customer, area..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-xs pl-9 pr-4 py-2 border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="No delivery history records found"
          description={
            search
              ? 'No deliveries matched your search query.'
              : 'You have not completed or logged any deliveries in this category yet.'
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const isDelivered = order.deliveryStatus === 'DELIVERED';
            return (
              <div
                key={order._id}
                className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-sm space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-slate-900">
                      #{order.orderNumber || order._id.slice(-6).toUpperCase()}
                    </span>
                    <Badge variant={isDelivered ? 'emerald' : 'rose'}>
                      {isDelivered ? (
                        <span className="flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" /> Delivered
                        </span>
                      ) : (
                        <span className="flex items-center gap-1">
                          <XCircle className="w-3 h-3" /> Failed
                        </span>
                      )}
                    </Badge>
                  </div>
                  <div className="text-xs text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {new Date(order.updatedAt || order.createdAt).toLocaleDateString([], {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="flex items-start gap-2 text-slate-600">
                    <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-slate-800">
                        {order.shippingAddress?.fullName || order.customer?.name}
                      </p>
                      <p className="text-slate-500">
                        {order.shippingAddress?.addressLine1}, {order.shippingAddress?.city} -{' '}
                        {order.shippingAddress?.pincode}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 text-slate-600">
                    <div>
                      <p className="text-[11px] text-slate-400">Total Bill</p>
                      <p className="font-mono font-bold text-slate-800 text-sm">
                        ₹{((order.totalAmount || 0) / 100).toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-400">Items</p>
                      <p className="font-semibold text-slate-700">{order.items?.length || 0} unit(s)</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
