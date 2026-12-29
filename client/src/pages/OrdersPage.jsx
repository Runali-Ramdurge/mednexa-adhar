import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, ArrowRight, Clock, Receipt, Truck } from 'lucide-react';
import api from '../services/api';
import { StatusBadge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const OrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setLoading(true);
        const res = await api.get('/orders/my');
        if (res.data?.success) {
          setOrders(res.data.orders);
        }
      } catch (err) {
        console.error('Failed to load orders', err);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, []);

  if (loading) return <LoadingSpinner text="Loading your orders..." />;

  if (orders.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          icon={ShoppingBag}
          title="No orders placed yet"
          description="When you purchase medicines or wellness essentials, your orders and tracking updates will appear here."
          actionLabel="Browse Catalogue"
          onAction={() => window.location.href = '/shop'}
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">My Orders & Deliveries</h1>
        <p className="text-xs text-slate-500 mt-1">Review your order history, tracking statuses, and download official invoices</p>
      </div>

      <div className="space-y-4">
        {orders.map((order) => (
          <div
            key={order._id}
            className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs hover:shadow-md transition-shadow"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs text-slate-400 block font-medium">Order Number</span>
                <span className="font-extrabold text-sm text-slate-900">{order.orderNumber}</span>
              </div>

              <div className="flex items-center gap-3">
                <StatusBadge status={order.orderStatus} />
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {new Date(order.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>

            {/* Items Summary Preview */}
            <div className="space-y-1.5 text-xs text-slate-600">
              {order.items.slice(0, 3).map((item, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {item.medicineName} <span className="text-slate-400 font-medium">× {item.quantity}</span>
                  </span>
                  <span className="font-semibold text-slate-800">
                    ₹{(item.lineTotalMinor / 100).toFixed(2)}
                  </span>
                </div>
              ))}
              {order.items.length > 3 && (
                <p className="text-[11px] text-slate-400 font-medium italic">
                  + {order.items.length - 3} more items...
                </p>
              )}
            </div>

            {/* Footer Summary & Buttons */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-400">Total: </span>
                <span className="text-base font-extrabold text-slate-900">
                  ₹{(order.totalMinor / 100).toFixed(2)}
                </span>
                <span className="text-xs text-slate-500 ml-2">
                  ({order.paymentMethod} • {order.paymentStatus})
                </span>
              </div>

              <div className="flex items-center gap-2">
                {order.invoice && (
                  <a
                    href={`/api/invoices/${order.invoice._id || order.invoice}/print`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Receipt className="w-3.5 h-3.5 text-slate-500" /> Invoice
                  </a>
                )}

                <Link
                  to={`/orders/track/${order.orderNumber}`}
                  className="px-4 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-xs"
                >
                  <Truck className="w-3.5 h-3.5" /> Track Live Order <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
