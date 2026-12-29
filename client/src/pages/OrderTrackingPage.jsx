import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Truck,
  Package,
  ShieldCheck,
  Receipt,
  AlertTriangle,
  XCircle,
  Phone,
  User,
  ArrowLeft,
  KeyRound,
  CreditCard,
} from 'lucide-react';
import api from '../services/api';
import { useSocket } from '../context/SocketContext';
import { StatusBadge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { LiveTrackingMap } from '../components/tracking/LiveTrackingMap';

const ORDER_STEPS = [
  { key: 'PLACED', label: 'Order Placed' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'PREPARING', label: 'Preparing' },
  { key: 'READY_FOR_DISPATCH', label: 'Ready for Dispatch' },
  { key: 'ASSIGNED', label: 'Agent Assigned' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
];

export const OrderTrackingPage = () => {
  const { orderNumber } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [paymentRetrying, setPaymentRetrying] = useState(false);
  const [paymentError, setPaymentError] = useState('');
  const { joinOrderRoom, leaveOrderRoom, socket, connected } = useSocket();

  const fetchOrder = async () => {
    try {
      const res = await api.get(`/orders/track/${orderNumber}`);
      if (res.data?.success) {
        setOrder(res.data.order);
      }
    } catch (err) {
      console.error('Failed to load tracking details', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrder();
  }, [orderNumber, connected]);

  useEffect(() => {
    if (order?._id) {
      joinOrderRoom(order._id);
    }

    if (socket) {
      const handleUpdate = () => fetchOrder();
      const handleLocation = ({ location }) => {
        setOrder((current) => current ? { ...current, tracking: { ...current.tracking, latestLocation: location } } : current);
      };
      socket.on('order:status_change', handleUpdate);
      socket.on('order:updated', handleUpdate);
      socket.on('delivery:location', handleLocation);

      return () => {
        if (order?._id) leaveOrderRoom(order._id);
        socket.off('order:status_change', handleUpdate);
        socket.off('order:updated', handleUpdate);
        socket.off('delivery:location', handleLocation);
      };
    }
  }, [order?._id, socket, connected]);

  const handleCancelOrder = async (e) => {
    e.preventDefault();
    if (!cancelReason || cancelReason.trim().length < 5) return;

    try {
      setCancelling(true);
      const res = await api.post(`/orders/${order._id}/cancel`, { reason: cancelReason });
      if (res.data?.success) {
        setOrder(res.data.order);
        setCancelModalOpen(false);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel order.');
    } finally {
      setCancelling(false);
    }
  };

  const handleRetryPayment = async () => {
    if (!order?._id) return;
    try {
      setPaymentRetrying(true);
      setPaymentError('');
      const configRes = await api.get('/payments/config-status');
      if (!configRes.data?.gateway?.configured) {
        setPaymentError('Online payment is currently unavailable. No payment was attempted.');
        return;
      }
      if (!window.Razorpay) {
        setPaymentError('Razorpay Checkout is unavailable in this browser.');
        return;
      }
      const payRes = await api.post('/payments/create-order', { orderId: order._id });
      const razorpayOrder = payRes.data?.razorpayOrder;
      if (!razorpayOrder) throw new Error('Payment order was not created.');
      const rzp = new window.Razorpay({
        key: configRes.data.gateway.keyId,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency || 'INR',
        name: 'Adhar Generic Medicine Store',
        description: `Payment for Order #${order.orderNumber}`,
        order_id: razorpayOrder.id,
        handler: async (response) => {
          try {
            await api.post('/payments/verify', {
              orderId: order._id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            await fetchOrder();
          } catch (err) {
            setPaymentError(err.response?.data?.message || 'Payment verification failed. No payment was marked successful.');
          }
        },
        theme: { color: '#0f766e' },
      });
      rzp.open();
    } catch (err) {
      setPaymentError(err.response?.data?.message || 'Payment retry could not be started.');
    } finally {
      setPaymentRetrying(false);
    }
  };

  if (loading) return <LoadingSpinner text="Connecting to order live tracking..." />;
  if (!order) return <div className="p-8 text-center text-slate-500">Order not found.</div>;

  // Calculate current progress index
  const stepKeys = ORDER_STEPS.map((s) => s.key);
  let currentStepIndex = stepKeys.indexOf(order.orderStatus);
  if (order.orderStatus === 'PENDING_PRESCRIPTION_REVIEW') currentStepIndex = 0;
  if (currentStepIndex === -1 && ['DELIVERED', 'RETURNED'].includes(order.orderStatus)) currentStepIndex = 7;

  const isCancelled = ['CANCELLED', 'DELIVERY_FAILED', 'PRESCRIPTION_REJECTED'].includes(order.orderStatus);
  const canCancel = ['PLACED', 'PENDING_PAYMENT', 'PENDING_PRESCRIPTION_REVIEW', 'CONFIRMED', 'PREPARING', 'READY_FOR_DISPATCH'].includes(order.orderStatus);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Back button */}
      <Link to="/orders" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 hover:text-teal-700">
        <ArrowLeft className="w-4 h-4" /> Back to My Orders
      </Link>

      {/* Main Tracking Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-8 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Order #{order.orderNumber}
              </h1>
              <StatusBadge status={order.orderStatus} />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Placed on {new Date(order.createdAt).toLocaleDateString('en-IN', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {order.invoice && (
              <a
                href={`/api/invoices/${order.invoice._id || order.invoice}/print`}
                target="_blank"
                rel="noreferrer"
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-1.5"
              >
                <Receipt className="w-4 h-4 text-slate-500" /> View Invoice
              </a>
            )}

            {canCancel && (
              <Button onClick={() => setCancelModalOpen(true)} variant="outline" size="sm" className="text-rose-600 border-rose-200 hover:bg-rose-50">
                Cancel Order
              </Button>
            )}
          </div>
        </div>

        {/* DOORSTEP OTP DISPLAY CARD (Crucial for customer safety & delivery verification) */}
        {order.deliveryOtp?.code && order.orderStatus !== 'DELIVERED' && !isCancelled && (
          <div className="p-6 rounded-2xl bg-gradient-to-r from-teal-900 to-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg border border-teal-700/50">
            <div className="space-y-1 text-center sm:text-left">
              <span className="text-[11px] font-bold tracking-wider uppercase text-teal-400 flex items-center justify-center sm:justify-start gap-1.5">
                <KeyRound className="w-4 h-4" /> Doorstep Delivery Verification OTP
              </span>
              <h3 className="text-sm font-semibold text-slate-200">
                Share this secure code with your Adhar delivery agent upon doorstep arrival:
              </h3>
            </div>
            <div className="bg-white/10 backdrop-blur-md px-6 py-3 rounded-xl border border-white/20 text-center shrink-0">
              <span className="text-3xl font-black tracking-widest text-teal-300 font-mono">
                {order.deliveryOtp.code}
              </span>
            </div>
          </div>
        )}

        {/* Visual Workflow Stepper */}
        {!isCancelled ? (
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Live Fulfillment Status
            </h3>

            <div className="relative">
              {/* Stepper Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2">
                {ORDER_STEPS.map((step, idx) => {
                  const isDone = idx <= currentStepIndex;
                  const isCurrent = idx === currentStepIndex;

                  return (
                    <div key={step.key} className="flex flex-col items-center text-center space-y-2">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                          isDone
                            ? 'bg-teal-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-400 border border-slate-200'
                        } ${isCurrent ? 'ring-4 ring-teal-500/20' : ''}`}
                      >
                        {isDone ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                      </div>
                      <span
                        className={`text-[11px] font-semibold leading-tight ${
                          isCurrent ? 'text-teal-700 font-bold' : isDone ? 'text-slate-800' : 'text-slate-400'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-3">
            <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <h4 className="font-bold">Order Not Active: {order.orderStatus}</h4>
              <p className="text-rose-700 mt-0.5">
                {order.cancellationReason || order.failureReason || 'Order was stopped according to pharmacy workflow rules.'}
              </p>
            </div>
          </div>
        )}

        {/* Assigned Delivery Person Info Card */}
        {order.assignedDeliveryPerson && (
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold">
                <Truck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                  Assigned Delivery Agent
                </span>
                <h4 className="text-sm font-bold text-slate-900">{order.assignedDeliveryPerson.name}</h4>
                <p className="text-xs text-slate-500">
                  {order.assignedDeliveryPerson.vehicleType || 'Bike'} ({order.assignedDeliveryPerson.vehicleNumber || 'KA-01'})
                </p>
              </div>
            </div>

            <a
              href={`tel:${order.assignedDeliveryPerson.phone}`}
              className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold flex items-center gap-2"
            >
              <Phone className="w-3.5 h-3.5 text-teal-600" /> Call Agent: {order.assignedDeliveryPerson.phone}
            </a>
          </div>
        )}

        {['ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(order.deliveryStatus) && (
          <section className="space-y-3">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Live Delivery Map</h3>
              <p className="text-xs text-slate-500 mt-1">Only verified GPS updates from the assigned delivery partner are shown.</p>
            </div>
            <LiveTrackingMap
              location={order.tracking?.latestLocation}
              destination={order.shippingAddress?.location}
              agentName={order.assignedDeliveryPerson?.name}
              lastUpdated={order.tracking?.latestLocation?.recordedAt}
            />
            {!order.tracking?.latestLocation && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
                Your order has been assigned. Live location will appear when your delivery partner starts the delivery and enables location sharing.
              </p>
            )}
          </section>
        )}

        {/* Order Details & Shipping Destination */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100 text-xs">
          <div className="space-y-2">
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
              Delivery Destination
            </h4>
            <p className="font-semibold text-slate-900">{order.shippingAddress.recipientName}</p>
            <p className="text-slate-600 leading-relaxed">
              {order.shippingAddress.street}, {order.shippingAddress.city}, {order.shippingAddress.state} - {order.shippingAddress.postalCode}
            </p>
            <p className="text-slate-500">Contact: {order.shippingAddress.phone}</p>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
              Payment Breakdown
            </h4>
            <div className="space-y-1 text-slate-600">
              <div className="flex justify-between">
                <span>Payment Method:</span>
                <span className="font-bold text-slate-800">{order.paymentMethod}</span>
              </div>
              <div className="flex justify-between">
                <span>Payment Status:</span>
                <span className="font-bold text-slate-800">{order.paymentStatus}</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-200 font-bold text-slate-900 text-sm">
                <span>Grand Total:</span>
                <span>₹{(order.totalMinor / 100).toFixed(2)}</span>
              </div>
              {order.paymentMethod === 'COD' && order.paymentStatus !== 'PAID' && (
                <p className="mt-2 rounded-lg bg-amber-50 border border-amber-200 p-2 text-amber-800">
                  Amount due at delivery: <strong>₹{(order.totalMinor / 100).toFixed(2)}</strong>
                </p>
              )}
            </div>
            {order.paymentMethod === 'ONLINE' && ['PENDING', 'FAILED'].includes(order.paymentStatus) && ['PENDING_PAYMENT', 'PAYMENT_FAILED'].includes(order.orderStatus) && (
              <div className="mt-3 space-y-2">
                <Button onClick={handleRetryPayment} disabled={paymentRetrying} size="sm" className="w-full">
                  <CreditCard className="w-4 h-4 mr-1.5" />
                  {paymentRetrying ? 'Opening payment...' : 'Retry online payment'}
                </Button>
                {paymentError && <p className="text-rose-600 text-[11px]">{paymentError}</p>}
              </div>
            )}
          </div>
        </div>

        {/* Itemized Lines */}
        <div className="space-y-3 pt-4 border-t border-slate-100">
          <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
            Items in this Order ({order.items.length})
          </h4>
          <div className="space-y-2 text-xs">
            {order.items.map((item, idx) => (
              <div key={idx} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg">
                <div>
                  <span className="font-bold text-slate-800">{item.medicineName}</span>
                  <span className="text-slate-400 ml-2">Qty: {item.quantity}</span>
                </div>
                <span className="font-extrabold text-slate-900">
                  ₹{(item.lineTotalMinor / 100).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cancellation Modal */}
      <Modal
        isOpen={cancelModalOpen}
        onClose={() => setCancelModalOpen(false)}
        title="Cancel Order"
      >
        <form onSubmit={handleCancelOrder} className="space-y-4 text-xs">
          <p className="text-slate-600">
            Are you sure you want to cancel order #{order.orderNumber}? If confirmed, reserved inventory will be restored back to stock.
          </p>
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Cancellation Reason (Required, min 5 chars):
            </label>
            <textarea
              required
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Ordered by mistake, Doctor changed medicine..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setCancelModalOpen(false)} variant="ghost" size="sm">
              Keep Order
            </Button>
            <Button type="submit" variant="danger" size="sm" isLoading={cancelling}>
              Confirm Cancellation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
