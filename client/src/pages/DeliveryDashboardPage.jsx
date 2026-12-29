import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Package,
  Bike,
  Clock,
  MapPin,
  Phone,
  ArrowRight,
  RefreshCw,
  CheckCircle,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../services/api';
import { useSocket } from '../context/SocketContext';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const DeliveryDashboardPage = () => {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const { socket } = useSocket();
  const navigate = useNavigate();

  const fetchDeliveries = async () => {
    try {
      setLoading(true);
      setError('');
      // fetch active deliveries assigned to this driver
      const res = await api.get('/deliveries/my-deliveries?status=active');
      if (res.data?.success) {
        setDeliveries(res.data.deliveries || []);
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to fetch assigned deliveries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveries();
  }, []);

  // Listen to live socket events for newly assigned delivery
  useEffect(() => {
    if (!socket) return;
    const handleAssigned = () => {
      fetchDeliveries();
    };
    const handleOrderUpdate = () => {
      fetchDeliveries();
    };
    socket.on('delivery_assigned', handleAssigned);
    socket.on('order_update', handleOrderUpdate);

    return () => {
      socket.off('delivery_assigned', handleAssigned);
      socket.off('order_update', handleOrderUpdate);
    };
  }, [socket]);

  const handlePickup = async (orderId) => {
    try {
      setActionLoading(orderId);
      setError('');
      setSuccessMsg('');
      const res = await api.patch(`/deliveries/${orderId}/pickup`);
      if (res.data?.success) {
        setSuccessMsg(`Pickup confirmed for Order #${orderId.slice(-6).toUpperCase()}`);
        await fetchDeliveries();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to confirm pickup');
    } finally {
      setActionLoading(null);
    }
  };

  const assignedCount = deliveries.filter((d) => d.deliveryStatus === 'ASSIGNED').length;
  const inProgressCount = deliveries.filter((d) => ['PICKED_UP', 'OUT_FOR_DELIVERY'].includes(d.deliveryStatus)).length;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-teal-600" />
            Assigned Deliveries
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Accept store pickups, confirm dispatches, and verify customer doorstep handoffs.
          </p>
        </div>
        <button
          onClick={fetchDeliveries}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-amber-50 border border-amber-200/80 p-4 rounded-xl flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/10 text-amber-600 rounded-lg">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-amber-800">Pending Store Pickup</p>
            <p className="text-2xl font-bold text-amber-900">{assignedCount}</p>
          </div>
        </div>

        <div className="bg-teal-50 border border-teal-200/80 p-4 rounded-xl flex items-center gap-3">
          <div className="p-2.5 bg-teal-500/10 text-teal-600 rounded-lg">
            <Bike className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-teal-800">Active In Transit</p>
            <p className="text-2xl font-bold text-teal-900">{inProgressCount}</p>
          </div>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Deliveries List */}
      {loading ? (
        <div className="py-12 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : deliveries.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No deliveries currently assigned"
          description="When the store dispatcher assigns an order to your account, it will appear here in real time."
        />
      ) : (
        <div className="space-y-4">
          {deliveries.map((order) => {
            const isAssigned = order.deliveryStatus === 'ASSIGNED';
            const isPickedUp = order.deliveryStatus === 'PICKED_UP';
            const isOut = order.deliveryStatus === 'OUT_FOR_DELIVERY';

            return (
              <div
                key={order._id}
                className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:border-slate-300 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-3 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-sm text-slate-900">
                      #{order.orderNumber || order._id.slice(-6).toUpperCase()}
                    </span>
                    <Badge variant={isOut ? 'teal' : isPickedUp ? 'blue' : 'amber'}>
                      {order.deliveryStatus.replace(/_/g, ' ')}
                    </Badge>
                    <span className="text-xs text-slate-400">
                      Ordered {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div className="flex items-start gap-1.5 text-slate-600">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-800">{order.shippingAddress?.fullName || order.customer?.name}</p>
                        <p className="text-slate-500 line-clamp-1">
                          {order.shippingAddress?.addressLine1}, {order.shippingAddress?.city} - {order.shippingAddress?.pincode}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <div>
                        <p className="font-semibold text-slate-800">{order.shippingAddress?.phone || order.customer?.phone || 'No phone'}</p>
                        <p className="text-slate-500">
                          {order.items?.length || 0} item(s) • Total: ₹{((order.totalAmount || 0) / 100).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 shrink-0">
                  {isAssigned && (
                    <button
                      onClick={() => handlePickup(order._id)}
                      disabled={actionLoading === order._id}
                      className="w-full sm:w-auto px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                    >
                      {actionLoading === order._id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Package className="w-3.5 h-3.5" />
                      )}
                      Confirm Store Pickup
                    </button>
                  )}

                  {(isPickedUp || isOut) && (
                    <button
                      onClick={() => navigate('/delivery/active', { state: { selectedOrderId: order._id } })}
                      className="w-full sm:w-auto px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                    >
                      <Bike className="w-3.5 h-3.5" />
                      Manage Active Delivery
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
