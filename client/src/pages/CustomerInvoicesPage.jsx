import React, { useState, useEffect } from 'react';
import { Receipt, Eye, Printer, ShoppingBag } from 'lucide-react';
import api from '../services/api';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const CustomerInvoicesPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrdersWithInvoices = async () => {
      try {
        setLoading(true);
        const res = await api.get('/orders/my');
        if (res.data?.success) {
          // Filter orders that have an associated invoice
          setOrders(res.data.orders.filter((o) => o.invoice));
        }
      } catch (err) {
        console.error('Failed to load invoices', err);
      } finally {
        setLoading(false);
      }
    };

    fetchOrdersWithInvoices();
  }, []);

  if (loading) return <LoadingSpinner text="Loading invoices..." />;

  if (orders.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          icon={Receipt}
          title="No tax invoices issued yet"
          description="Invoices are issued automatically when your online orders are dispatched or completed."
        />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Tax Invoices</h1>
        <p className="text-xs text-slate-500 mt-1">Download and print official retail invoices for insurance or records</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
        <div className="divide-y divide-slate-100">
          {orders.map((order) => {
            const invoiceId = order.invoice?._id || order.invoice;
            const invoiceNumber = order.invoice?.invoiceNumber || `INV-${order.orderNumber}`;

            return (
              <div
                key={order._id}
                className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-teal-600" />
                    <span className="font-bold text-sm text-slate-800">{invoiceNumber}</span>
                  </div>
                  <p className="text-slate-500 mt-0.5">
                    Order Ref: #{order.orderNumber} • {new Date(order.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                  <p className="text-slate-600 font-semibold mt-1">
                    Amount: ₹{(order.totalMinor / 100).toFixed(2)} ({order.paymentMethod} • {order.paymentStatus})
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={`/api/invoices/${invoiceId}/print`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3.5 py-1.5 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-600 hover:text-white font-semibold transition-colors flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
