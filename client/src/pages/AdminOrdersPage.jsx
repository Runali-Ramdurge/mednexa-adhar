import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Search,
  Filter,
  Eye,
  CheckCircle2,
  XCircle,
  Clock,
  Printer,
  ChevronLeft,
  ChevronRight,
  Truck,
} from 'lucide-react';
import api from '../services/api';
import { StatusBadge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminOrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      if (statusFilter) query.set('orderStatus', statusFilter);
      if (search) query.set('search', search);
      query.set('page', page);
      query.set('limit', '15');

      const res = await api.get(`/orders?${query.toString()}`);
      if (res.data?.success) {
        setOrders(res.data.orders);
        setTotalPages(res.data.pages || 1);
        setTotalCount(res.data.total || 0);
      }
    } catch (err) {
      console.error('Failed to load orders', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [statusFilter, page]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    fetchOrders();
  };

  const handleUpdateStatus = async (orderId, nextStatus) => {
    try {
      setUpdatingStatus(true);
      const res = await api.patch(`/orders/${orderId}/status`, { nextStatus });
      if (res.data?.success) {
        fetchOrders();
        if (selectedOrder && selectedOrder._id === orderId) {
          setSelectedOrder(res.data.order);
        }
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update order status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Customer Online Orders</h1>
          <p className="text-xs text-slate-500 mt-1">
            Manage online fulfillment, prescription audits, dispatch packaging, and state machine transitions
          </p>
        </div>

        <div className="flex items-center gap-3">
          <form onSubmit={handleSearch} className="relative">
            <input
              type="text"
              placeholder="Search order #, customer, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none focus:border-teal-500 w-full sm:w-64"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </form>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="bg-white border border-slate-200 rounded-lg p-2 text-xs font-medium focus:outline-none focus:border-teal-500"
          >
            <option value="">All Statuses ({totalCount})</option>
            <option value="PLACED">Placed</option>
            <option value="PENDING_PRESCRIPTION_REVIEW">Prescription Review</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="PREPARING">Preparing</option>
            <option value="READY_FOR_DISPATCH">Ready for Dispatch</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Loading orders..." />
        ) : orders.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No customer orders matching the current criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="p-4">Order Details</th>
                  <th className="p-4">Customer</th>
                  <th className="p-4">Fulfillment Status</th>
                  <th className="p-4">Payment</th>
                  <th className="p-4">Total</th>
                  <th className="p-4 text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => (
                  <tr key={ord._id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4">
                      <span className="font-bold text-slate-900 block">#{ord.orderNumber}</span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {ord.prescription && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] bg-purple-50 text-purple-700 font-semibold border border-purple-200">
                          Prescription Attached
                        </span>
                      )}
                    </td>

                    <td className="p-4">
                      <span className="font-semibold text-slate-800 block">{ord.customer?.name}</span>
                      <span className="text-slate-400 text-[11px] block">{ord.shippingAddress?.phone}</span>
                      <span className="text-slate-400 text-[10px] block truncate max-w-[150px]">
                        {ord.shippingAddress?.city}, {ord.shippingAddress?.state}
                      </span>
                    </td>

                    <td className="p-4">
                      <StatusBadge status={ord.orderStatus} />
                    </td>

                    <td className="p-4">
                      <span className="font-semibold text-slate-800 block">{ord.paymentMethod}</span>
                      <span className={`text-[10px] font-bold ${ord.paymentStatus === 'PAID' ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {ord.paymentStatus}
                      </span>
                    </td>

                    <td className="p-4">
                      <span className="font-extrabold text-slate-900 text-sm">
                        ₹{(ord.totalMinor / 100).toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400 block">{ord.items.length} products</span>
                    </td>

                    <td className="p-4 text-right space-x-2">
                      {/* State transition quick actions */}
                      {ord.orderStatus === 'CONFIRMED' && (
                        <Button
                          onClick={() => handleUpdateStatus(ord._id, 'PREPARING')}
                          variant="outline"
                          size="sm"
                          isLoading={updatingStatus}
                        >
                          Mark Preparing
                        </Button>
                      )}

                      {ord.orderStatus === 'PREPARING' && (
                        <Button
                          onClick={() => handleUpdateStatus(ord._id, 'READY_FOR_DISPATCH')}
                          variant="primary"
                          size="sm"
                          isLoading={updatingStatus}
                        >
                          Ready to Dispatch
                        </Button>
                      )}

                      <Button
                        onClick={() => {
                          setSelectedOrder(ord);
                          setModalOpen(true);
                        }}
                        variant="ghost"
                        size="sm"
                      >
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500">
              Showing page {page} of {totalPages} ({totalCount} total orders)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="p-1.5 border border-slate-200 rounded-lg disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
                className="p-1.5 border border-slate-200 rounded-lg disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Details Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Order Details #${selectedOrder?.orderNumber}`}
        maxWidth="max-w-2xl"
      >
        {selectedOrder && (
          <div className="space-y-6 text-xs">
            <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 rounded-xl">
              <div>
                <span className="text-slate-400 block">Customer Information</span>
                <p className="font-bold text-slate-800">{selectedOrder.customer?.name}</p>
                <p className="text-slate-600">{selectedOrder.shippingAddress?.phone}</p>
                <p className="text-slate-600">{selectedOrder.shippingAddress?.street}, {selectedOrder.shippingAddress?.city}</p>
              </div>

              <div>
                <span className="text-slate-400 block">Fulfillment & Payment</span>
                <p className="font-bold text-slate-800">Status: {selectedOrder.orderStatus}</p>
                <p className="text-slate-600">Payment: {selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})</p>
                {selectedOrder.deliveryOtp?.code && (
                  <p className="font-mono text-teal-700 font-bold mt-1">Delivery OTP: {selectedOrder.deliveryOtp.code}</p>
                )}
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2">
              <h4 className="font-bold text-slate-800 uppercase tracking-wider">Order Items</h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {selectedOrder.items.map((item, idx) => (
                  <div key={idx} className="p-3 bg-white flex justify-between items-center">
                    <div>
                      <span className="font-bold text-slate-800">{item.medicineName}</span>
                      <span className="text-slate-400 ml-2">SKU: {item.sku} • Qty: {item.quantity}</span>
                      {item.allocatedBatches?.length > 0 && (
                        <p className="text-[10px] text-teal-600 font-medium">
                          Allocated Batch: {item.allocatedBatches.map((b) => `${b.batchNumber} (${b.quantity}u)`).join(', ')}
                        </p>
                      )}
                    </div>
                    <span className="font-bold text-slate-900">₹{(item.lineTotalMinor / 100).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Bar */}
            <div className="pt-2 flex justify-between items-center border-t border-slate-100">
              {selectedOrder.invoice && (
                <a
                  href={`/api/invoices/${selectedOrder.invoice._id || selectedOrder.invoice}/print`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700 flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> View Tax Invoice
                </a>
              )}

              <Button onClick={() => setModalOpen(false)} variant="secondary" size="sm">
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
