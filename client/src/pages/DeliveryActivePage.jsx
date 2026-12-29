import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Bike,
  Package,
  MapPin,
  Phone,
  CheckCircle2,
  AlertCircle,
  Clock,
  ShieldCheck,
  Send,
  XCircle,
  RefreshCw,
  Navigation,
  Banknote,
} from 'lucide-react';
import { api } from '../services/api';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const DeliveryActivePage = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [deliveries, setDeliveries] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState(location.state?.selectedOrderId || null);
  const [activeDetails, setActiveDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // OTP Verification state
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState('');

  // Failed delivery modal state
  const [showFailModal, setShowFailModal] = useState(false);
  const [failReason, setFailReason] = useState('CUSTOMER_UNAVAILABLE');
  const [failNotes, setFailNotes] = useState('');
  const [locationSharing, setLocationSharing] = useState(false);
  const [locationError, setLocationError] = useState('');
  const watchIdRef = useRef(null);
  const lastLocationSentRef = useRef(0);

  const fetchActiveDeliveries = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/deliveries/my-deliveries?status=active');
      if (res.data?.success) {
        const list = res.data.deliveries || [];
        setDeliveries(list);
        if (list.length > 0) {
          // If no selectedOrderId or not found in list, default to the first one
          if (!selectedOrderId || !list.some((d) => d._id === selectedOrderId)) {
            setSelectedOrderId(list[0]._id);
          }
        } else {
          setSelectedOrderId(null);
          setActiveDetails(null);
        }
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || 'Failed to fetch active deliveries');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActiveDeliveries();
  }, []);

  // Fetch full details of selected order
  useEffect(() => {
    if (!selectedOrderId) {
      setActiveDetails(null);
      return;
    }

    const fetchDetails = async () => {
      try {
        setDetailsLoading(true);
        setError('');
        const res = await api.get(`/deliveries/my-deliveries/${selectedOrderId}`);
        if (res.data?.success) {
          setActiveDetails(res.data);
        }
      } catch (err) {
        console.error(err);
        setError(err.response?.data?.message || 'Failed to fetch order delivery details');
      } finally {
        setDetailsLoading(false);
      }
    };

    fetchDetails();
  }, [selectedOrderId]);

  // Share real device GPS only while this authenticated delivery is out for delivery.
  useEffect(() => {
    const activeOrder = activeDetails?.order;
    if (!activeOrder || activeOrder.deliveryStatus !== 'OUT_FOR_DELIVERY') {
      if (watchIdRef.current !== null && navigator.geolocation) navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setLocationSharing(false);
      return undefined;
    }
    if (!navigator.geolocation) {
      setLocationError('This device does not support GPS location sharing.');
      return undefined;
    }

    setLocationError('');
    const report = (position) => {
      const now = Date.now();
      if (now - lastLocationSentRef.current < 10000) return;
      lastLocationSentRef.current = now;
      api.post(`/deliveries/${activeOrder._id}/location`, {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        recordedAt: new Date(position.timestamp).toISOString(),
      }).then(() => setLocationSharing(true)).catch((err) => {
        setLocationError(err.response?.data?.message || 'Unable to share the current GPS location.');
      });
    };
    const fail = (err) => {
      setLocationSharing(false);
      setLocationError(err.code === 1
        ? 'Location permission was denied. Enable GPS permission to share your live location.'
        : 'The device location is temporarily unavailable.');
    };
    watchIdRef.current = navigator.geolocation.watchPosition(report, fail, {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 15000,
    });
    return () => {
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setLocationSharing(false);
    };
  }, [activeDetails?.order?._id, activeDetails?.order?.deliveryStatus]);

  // Mark out for delivery
  const handleMarkOut = async () => {
    try {
      setActionLoading(true);
      setError('');
      setSuccessMsg('');
      const res = await api.patch(`/deliveries/${selectedOrderId}/out-for-delivery`);
      if (res.data?.success) {
        setSuccessMsg('Package is now marked OUT FOR DELIVERY. Doorstep OTP required for completion.');
        fetchActiveDeliveries();
        // refresh details
        const detailsRes = await api.get(`/deliveries/my-deliveries/${selectedOrderId}`);
        if (detailsRes.data?.success) {
          setActiveDetails(detailsRes.data);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update status');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCollectCod = async () => {
    try {
      setActionLoading(true);
      setError('');
      setSuccessMsg('');
      const res = await api.post('/payments/cod/collect', {
        orderId: selectedOrderId,
        amountMinor: activeDetails?.order?.totalMinor,
      });
      if (res.data?.success) {
        setSuccessMsg('COD collection recorded. Ask the customer for the OTP to complete delivery.');
        const detailsRes = await api.get(`/deliveries/my-deliveries/${selectedOrderId}`);
        if (detailsRes.data?.success) setActiveDetails(detailsRes.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record COD collection');
    } finally {
      setActionLoading(false);
    }
  };

  // Verify Customer OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setOtpError('Please enter the 6-digit customer OTP');
      return;
    }

    try {
      setActionLoading(true);
      setOtpError('');
      setError('');
      setSuccessMsg('');
      const res = await api.post(`/deliveries/${selectedOrderId}/verify-otp`, { otp });
      if (res.data?.success) {
        setSuccessMsg('Order successfully delivered and verified!');
        setOtp('');
        // Refresh active deliveries - this delivered one will drop out
        await fetchActiveDeliveries();
      }
    } catch (err) {
      setOtpError(err.response?.data?.message || 'Invalid OTP code. Please ask the customer again.');
    } finally {
      setActionLoading(false);
    }
  };

  // Report delivery failure
  const handleReportFailure = async (e) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      setError('');
      const res = await api.post(`/deliveries/${selectedOrderId}/report-failed`, {
        reason: failReason,
        notes: failNotes,
      });
      if (res.data?.success) {
        setShowFailModal(false);
        setFailNotes('');
        setSuccessMsg('Delivery attempt recorded as failed. Returned to store pool.');
        await fetchActiveDeliveries();
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to report failed attempt');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (deliveries.length === 0) {
    return (
      <div className="space-y-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Bike className="w-5 h-5 text-teal-600" />
            Active Delivery Operations
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Complete doorstep handoff with customer 6-digit verification code.
          </p>
        </div>
        <EmptyState
          icon={Bike}
          title="No active deliveries in transit"
          description="You currently have no orders in transit. Pick up an assigned order from your Assigned tab to begin delivery."
          actionText="View Assigned Orders"
          onAction={() => navigate('/delivery')}
        />
      </div>
    );
  }

  const order = activeDetails?.order;
  const attempts = activeDetails?.attempts || [];
  const isPickedUp = order?.deliveryStatus === 'PICKED_UP';
  const isOut = order?.deliveryStatus === 'OUT_FOR_DELIVERY';

  return (
    <div className="space-y-6">
      {/* Header & Delivery Selector */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Bike className="w-5 h-5 text-teal-600" />
              Active Delivery Operations
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Select order, navigate to customer address, and confirm with customer OTP.
            </p>
          </div>
          <button
            onClick={fetchActiveDeliveries}
            className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {/* Order Selector Chips */}
        {deliveries.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
            <span className="text-xs font-semibold text-slate-500 shrink-0">Orders:</span>
            {deliveries.map((d) => (
              <button
                key={d._id}
                onClick={() => setSelectedOrderId(d._id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 ${
                  selectedOrderId === d._id
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>#{d.orderNumber || d._id.slice(-6).toUpperCase()}</span>
                <span className="text-[10px] opacity-80">({d.deliveryStatus.replace(/_/g, ' ')})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Global Alerts */}
      {error && (
        <div className="flex items-center gap-2 p-3 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {detailsLoading ? (
        <div className="py-16 flex justify-center">
          <LoadingSpinner size="lg" />
        </div>
      ) : order ? (
        <div className="space-y-6">
          {/* Main Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-6">
            {/* Top Bar with Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Order Reference</span>
                <h2 className="text-lg font-mono font-bold text-slate-900">
                  #{order.orderNumber || order._id.slice(-6).toUpperCase()}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={isOut ? 'teal' : 'blue'}>
                  {order.deliveryStatus.replace(/_/g, ' ')}
                </Badge>
                <Badge variant={order.paymentStatus === 'PAID' ? 'emerald' : 'amber'}>
                  Payment: {order.paymentStatus}
                </Badge>
              </div>
            </div>

            {/* Stepper */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-slate-100 text-slate-700 font-semibold flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Store Pickup
              </div>
              <div
                className={`p-2 rounded-xl font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  isOut ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-400'
                }`}
              >
                <Bike className="w-4 h-4" />
                Out For Delivery
              </div>
              <div className="p-2 rounded-xl bg-slate-100 text-slate-400 font-semibold flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                OTP Verified
              </div>
            </div>

            {/* Customer & Address Details */}
            <div className="bg-slate-50 rounded-xl p-4 space-y-3 border border-slate-200/60">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Recipient Contact</p>
                  <p className="font-bold text-slate-900">{order.shippingAddress?.fullName || order.customer?.name}</p>
                </div>
                {order.shippingAddress?.phone && (
                  <a
                    href={`tel:${order.shippingAddress.phone}`}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors shrink-0"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Customer
                  </a>
                )}
              </div>

              <div className="flex items-start gap-2 pt-2 border-t border-slate-200/60 text-xs text-slate-700">
                <MapPin className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">
                    {order.shippingAddress?.addressLine1}
                    {order.shippingAddress?.addressLine2 ? `, ${order.shippingAddress.addressLine2}` : ''}
                  </p>
                  <p className="text-slate-500">
                    {order.shippingAddress?.landmark ? `Landmark: ${order.shippingAddress.landmark} • ` : ''}
                    {order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.pincode}
                  </p>
                </div>
              </div>
            </div>

            {/* Items Summary */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Package Items Checklist</h3>
              <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden text-xs">
                {order.items?.map((item, idx) => (
                  <div key={idx} className="p-3 flex items-center justify-between bg-white">
                    <div>
                      <p className="font-semibold text-slate-900">{item.medicineName}</p>
                      <p className="text-[11px] text-slate-500">
                        Qty: {item.quantity} • Unit Price: ₹{((item.unitPrice || 0) / 100).toFixed(2)}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-slate-800">
                      ₹{((item.totalPrice || 0) / 100).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Actions Section based on current state */}
            <div className="pt-2">
              {isOut && order.paymentMethod === 'COD' && order.paymentStatus !== 'PAID' && (
                <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-5 space-y-3 mb-4">
                  <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                    <Banknote className="w-5 h-5 text-amber-600" />
                    Collect Cash on Delivery
                  </div>
                  <p className="text-xs text-slate-600">
                    Collect <strong>₹{((order.totalMinor || 0) / 100).toFixed(2)}</strong> from the customer and record it before completing OTP verification.
                  </p>
                  <button
                    type="button"
                    onClick={handleCollectCod}
                    disabled={actionLoading}
                    className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50"
                  >
                    {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Banknote className="w-4 h-4" />}
                    Record COD Collection
                  </button>
                </div>
              )}

              {isOut && (order.paymentMethod !== 'COD' || order.paymentStatus === 'PAID') && (
                <div className={`mb-4 rounded-xl border p-3 text-xs ${locationError ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-teal-50 border-teal-200 text-teal-800'}`}>
                  <div className="flex items-center gap-2 font-semibold">
                    <Navigation className="w-4 h-4" />
                    {locationError || (locationSharing ? 'Live GPS sharing is active for this delivery.' : 'Requesting device GPS permission...')}
                  </div>
                  <p className="mt-1 text-[11px] opacity-80">Sharing stops automatically when this delivery is completed or failed.</p>
                </div>
              )}
              {isPickedUp && (
                <div className="bg-amber-50 border border-amber-200/80 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-2 text-amber-800 text-xs font-semibold">
                    <Clock className="w-4 h-4" />
                    Package picked up from pharmacy store.
                  </div>
                  <p className="text-xs text-slate-600">
                    When you are ready to begin transit to the customer's location, click below to mark the order as out for delivery.
                  </p>
                  <button
                    onClick={handleMarkOut}
                    disabled={actionLoading}
                    className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50"
                  >
                    {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
                    Start Transit (Mark Out for Delivery)
                  </button>
                </div>
              )}

              {isOut && (
                <div className="bg-teal-50 border border-teal-200/80 rounded-xl p-5 space-y-4">
                  <div className="flex items-center gap-2 text-teal-900 font-bold text-sm">
                    <ShieldCheck className="w-5 h-5 text-teal-600" />
                    Verify Customer Doorstep OTP
                  </div>
                  <p className="text-xs text-slate-600">
                    Ask the customer for the 6-digit delivery verification OTP displayed on their Adhar order tracking screen.
                  </p>

                  <form onSubmit={handleVerifyOtp} className="space-y-3">
                    <div>
                      <input
                        type="text"
                        maxLength="6"
                        placeholder="ENTER 6-DIGIT OTP"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                        className="w-full text-center text-xl font-mono font-bold tracking-widest py-3 px-4 border border-teal-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none bg-white"
                      />
                      {otpError && (
                        <p className="text-xs text-rose-600 mt-1.5 font-medium flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          {otpError}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={actionLoading || otp.length !== 6}
                      className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50"
                    >
                      {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      Verify OTP & Complete Delivery
                    </button>
                  </form>

                  {/* Failure fallback button */}
                  <div className="pt-2 border-t border-teal-200/60 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setShowFailModal(true)}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Customer unavailable or delivery failed?
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Attempt History */}
          {attempts.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Previous Delivery Attempts</h3>
              <div className="space-y-2">
                {attempts.map((att, i) => (
                  <div key={i} className="p-3 bg-slate-50 border border-slate-200/60 rounded-xl text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-rose-600 uppercase">{att.reason?.replace(/_/g, ' ')}</span>
                      <span className="text-slate-400">
                        {new Date(att.timestamp).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>
                    {att.notes && <p className="text-slate-600">{att.notes}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}

      {/* Failure Modal */}
      {showFailModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <XCircle className="w-5 h-5 text-rose-600" />
                Report Delivery Failure
              </h3>
              <button
                onClick={() => setShowFailModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg leading-none"
              >
                &times;
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Please specify the mandatory reason why this order could not be completed. The order will be logged and returned to the store pool.
            </p>

            <form onSubmit={handleReportFailure} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Failure Reason *</label>
                <select
                  value={failReason}
                  onChange={(e) => setFailReason(e.target.value)}
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl bg-white focus:ring-2 focus:ring-teal-500 focus:outline-none"
                >
                  <option value="CUSTOMER_UNAVAILABLE">Customer Unavailable / Door Locked</option>
                  <option value="INCORRECT_ADDRESS">Address Incomplete or Incorrect</option>
                  <option value="CUSTOMER_REJECTED">Customer Refused Package</option>
                  <option value="CANNOT_CONTACT">Customer Phone Unreachable / Switched Off</option>
                  <option value="OTHER">Other Operational Issue</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Additional Notes</label>
                <textarea
                  rows="3"
                  value={failNotes}
                  onChange={(e) => setFailNotes(e.target.value)}
                  placeholder="Provide specific notes regarding the delivery attempt..."
                  className="w-full text-xs p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFailModal(false)}
                  className="px-4 py-2 border border-slate-200 text-slate-600 rounded-xl text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5"
                >
                  {actionLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : null}
                  Confirm Failure Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
