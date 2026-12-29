import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  CreditCard,
  Banknote,
  MapPin,
  FileText,
  AlertCircle,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Button } from '../components/common/Button';

export const CheckoutPage = () => {
  const { user, refreshUser } = useAuth();
  const { cart, refreshCart } = useCart();
  const navigate = useNavigate();

  const [selectedAddressIndex, setSelectedAddressIndex] = useState(0);
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);
  const [newAddress, setNewAddress] = useState({
    recipientName: user?.name || '',
    phone: user?.phone || '',
    street: '',
    city: '',
    state: 'Karnataka',
    postalCode: '',
  });

  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedPrescriptionId, setSelectedPrescriptionId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('ONLINE');
  const [gatewayConfig, setGatewayConfig] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [deliveryQuote, setDeliveryQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const addresses = user?.addresses || [];

  useEffect(() => {
    // Check payment gateway status
    api.get('/payments/config-status').then((res) => {
      if (res.data?.success) {
        setGatewayConfig(res.data.gateway);
        if (!res.data.gateway.configured) {
          setPaymentMethod('COD'); // Default to COD if Razorpay keys not provided
        }
      }
    });

    // If prescription required, load customer's prescriptions
    if (cart.prescriptionRequired) {
      api.get('/prescriptions/my').then((res) => {
        if (res.data?.success && res.data.prescriptions.length > 0) {
          setPrescriptions(res.data.prescriptions);
          setSelectedPrescriptionId(res.data.prescriptions[0]._id);
        }
      });
    }
  }, [cart.prescriptionRequired]);

  useEffect(() => {
    const address = addresses[selectedAddressIndex];
    if (!address) {
      setDeliveryQuote(null);
      return undefined;
    }
    let active = true;
    setQuoteLoading(true);
    setDeliveryQuote(null);
    api.post('/orders/delivery-quote', { shippingAddress: address })
      .then((res) => { if (active && res.data?.success) setDeliveryQuote(res.data.quote); })
      .catch((err) => { if (active) setErrorMessage(err.response?.data?.message || 'Delivery distance could not be calculated for this address.'); })
      .finally(() => { if (active) setQuoteLoading(false); });
    return () => { active = false; };
  }, [selectedAddressIndex, user?.addresses]);

  const handleAddNewAddress = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/addresses', newAddress);
      if (res.data?.success) {
        await refreshUser();
        setShowNewAddressForm(false);
        setSelectedAddressIndex((user?.addresses?.length || 1) - 1);
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Failed to add address');
    }
  };

  const handlePlaceOrder = async () => {
    setErrorMessage('');
    if (cart.pricingUnavailable) {
      setErrorMessage('Checkout is unavailable until every item has a verified price.');
      return;
    }
    const addresses = user?.addresses || [];
    const shippingAddress = addresses[selectedAddressIndex];

    if (!shippingAddress) {
      setErrorMessage('Please add and select a delivery shipping address.');
      return;
    }

    if (!deliveryQuote) {
      setErrorMessage('This address is not currently serviceable. Please select an address with a verified map location or contact the store.');
      return;
    }

    if (cart.prescriptionRequired && !selectedPrescriptionId) {
      setErrorMessage('A prescription is required for medicines in your cart. Please upload or select one.');
      return;
    }

    if (paymentMethod === 'ONLINE' && !gatewayConfig?.configured) {
      setErrorMessage('Online payment is currently unavailable. Select Cash on Delivery or try again later.');
      return;
    }

    try {
      setSubmitting(true);
      const idempotencyKey = `ord_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

      const orderPayload = {
        items: cart.items.map((i) => ({
          medicineId: i.medicine._id,
          quantity: i.quantity,
        })),
        shippingAddress: {
          recipientName: shippingAddress.recipientName,
          phone: shippingAddress.phone,
          street: shippingAddress.street,
          city: shippingAddress.city,
          state: shippingAddress.state,
          postalCode: shippingAddress.postalCode,
          location: shippingAddress.location,
        },
        paymentMethod,
        prescriptionId: selectedPrescriptionId || undefined,
      };

      const res = await api.post('/orders/checkout', orderPayload, {
        headers: { 'Idempotency-Key': idempotencyKey },
      });

      if (res.data?.success) {
        const order = res.data.order;
        await refreshCart();

        // If online payment and gateway is configured
        if (paymentMethod === 'ONLINE') {
          try {
            const payRes = await api.post('/payments/create-order', { orderId: order._id });
            if (!window.Razorpay) {
              setErrorMessage('Razorpay Checkout is unavailable in this browser. Your order is saved and can be retried from tracking.');
              return;
            }
            if (payRes.data?.success) {
              const options = {
                key: gatewayConfig.keyId,
                amount: payRes.data.razorpayOrder.amount,
                currency: 'INR',
                name: 'Adhar Generic Medicine Store',
                description: `Payment for Order #${order.orderNumber}`,
                order_id: payRes.data.razorpayOrder.id,
                handler: async (response) => {
                  try {
                    await api.post('/payments/verify', {
                      orderId: order._id,
                      razorpayOrderId: response.razorpay_order_id,
                      razorpayPaymentId: response.razorpay_payment_id,
                      razorpaySignature: response.razorpay_signature,
                    });
                    navigate(`/orders/track/${order.orderNumber}`);
                  } catch (verifyErr) {
                    setErrorMessage(verifyErr.response?.data?.message || 'Payment verification failed. No payment was marked successful.');
                  }
                },
                prefill: {
                  name: user.name,
                  email: user.email,
                  contact: shippingAddress.phone,
                },
                theme: { color: '#0f766e' },
              };
              const rzp = new window.Razorpay(options);
              rzp.open();
              return;
            }
          } catch (payErr) {
            setErrorMessage(payErr.response?.data?.message || 'Online payment could not be started. Your order remains unpaid and can be retried from tracking.');
            return;
          }
        }

        // Direct navigate to tracking page
        navigate(`/orders/track/${order.orderNumber}`);
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Failed to place order. Please check stock availability.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <h1 className="text-2xl font-black text-slate-900 tracking-tight">Checkout & Delivery</h1>

      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" /> {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Delivery Address & Prescription & Payment */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Delivery Address Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-teal-600" /> 1. Select Delivery Address
              </h3>
              <button
                type="button"
                onClick={() => setShowNewAddressForm(!showNewAddressForm)}
                className="text-xs font-semibold text-teal-600 hover:text-teal-700 flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add New Address
              </button>
            </div>

            {showNewAddressForm ? (
              <form onSubmit={handleAddNewAddress} className="p-4 bg-slate-50 rounded-xl space-y-3 text-xs border border-slate-200">
                <h4 className="font-bold text-slate-800">Add New Shipping Address</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Recipient Name</label>
                    <input
                      type="text"
                      required
                      value={newAddress.recipientName}
                      onChange={(e) => setNewAddress({ ...newAddress, recipientName: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Phone Number</label>
                    <input
                      type="text"
                      required
                      value={newAddress.phone}
                      onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded p-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 mb-1">Street Address / House No.</label>
                  <input
                    type="text"
                    required
                    value={newAddress.street}
                    onChange={(e) => setNewAddress({ ...newAddress, street: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded p-2"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">City</label>
                    <input
                      type="text"
                      required
                      value={newAddress.city}
                      onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">State</label>
                    <input
                      type="text"
                      required
                      value={newAddress.state}
                      onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded p-2"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 mb-1">Postal Code</label>
                    <input
                      type="text"
                      required
                      value={newAddress.postalCode}
                      onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded p-2"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button onClick={() => setShowNewAddressForm(false)} variant="ghost" size="sm">
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" size="sm">
                    Save Address
                  </Button>
                </div>
              </form>
            ) : addresses.length === 0 ? (
              <div className="text-center p-6 border-2 border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                <p>No delivery address saved yet.</p>
                <Button onClick={() => setShowNewAddressForm(true)} variant="primary" size="sm" className="mt-3">
                  Add Delivery Address
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {addresses.map((addr, idx) => (
                  <label
                    key={addr._id}
                    onClick={() => setSelectedAddressIndex(idx)}
                    className={`p-4 rounded-xl border text-xs cursor-pointer transition-all flex flex-col justify-between ${
                      selectedAddressIndex === idx
                        ? 'border-teal-600 bg-teal-50/50 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-slate-800">{addr.recipientName}</span>
                        {selectedAddressIndex === idx && (
                          <CheckCircle2 className="w-4 h-4 text-teal-600" />
                        )}
                      </div>
                      <p className="text-slate-600 leading-relaxed">
                        {addr.street}, {addr.city}, {addr.state} - {addr.postalCode}
                      </p>
                      <p className="text-slate-400 mt-2">Phone: {addr.phone}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* 2. Doctor Prescription Section (if cart requires prescription) */}
          {cart.prescriptionRequired && (
            <div className="bg-white rounded-2xl border border-purple-200 p-6 space-y-4 shadow-xs">
              <div className="border-b border-purple-100 pb-3">
                <h3 className="font-bold text-sm text-purple-950 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-purple-600" /> 2. Attach Doctor's Prescription (Required)
                </h3>
                <p className="text-xs text-purple-700 mt-1">
                  Scheduled medicines require verification by our registered pharmacist.
                </p>
              </div>

              {prescriptions.length === 0 ? (
                <div className="text-center p-6 bg-purple-50 rounded-xl border border-purple-200 text-xs text-purple-900 space-y-3">
                  <p>You haven't uploaded any prescriptions to your account yet.</p>
                  <Button
                    onClick={() => navigate('/prescriptions')}
                    variant="primary"
                    size="sm"
                  >
                    Upload Prescription File Now
                  </Button>
                </div>
              ) : (
                <div className="space-y-2 text-xs">
                  <label className="block font-medium text-slate-700">Select Uploaded Prescription</label>
                  <select
                    value={selectedPrescriptionId}
                    onChange={(e) => setSelectedPrescriptionId(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs font-medium"
                  >
                    {prescriptions.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.originalFilename} — Status: {p.status} (Uploaded {new Date(p.createdAt).toLocaleDateString()})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* 3. Payment Method Section */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
            <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
              <CreditCard className="w-4 h-4 text-teal-600" /> 3. Select Payment Method
            </h3>

            {gatewayConfig && !gatewayConfig.configured && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs">
                <strong>Notice:</strong> Online payment gateway credentials not configured. Please use Cash on Delivery.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label
                className={`p-4 rounded-xl border cursor-pointer flex items-center justify-between transition-all ${
                  paymentMethod === 'ONLINE'
                    ? 'border-teal-600 bg-teal-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300'
                } ${!gatewayConfig?.configured ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="ONLINE"
                    disabled={!gatewayConfig?.configured}
                    checked={paymentMethod === 'ONLINE'}
                    onChange={() => setPaymentMethod('ONLINE')}
                    className="text-teal-600"
                  />
                  <div>
                    <span className="font-bold text-slate-800 block">Online Payment (Razorpay)</span>
                    <span className="text-[11px] text-slate-500">UPI, Credit/Debit Cards, NetBanking</span>
                  </div>
                </div>
                <CreditCard className="w-5 h-5 text-teal-600 shrink-0" />
              </label>

              <label
                className={`p-4 rounded-xl border cursor-pointer flex items-center justify-between transition-all ${
                  paymentMethod === 'COD'
                    ? 'border-teal-600 bg-teal-50/50 shadow-xs'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="text-teal-600"
                  />
                  <div>
                    <span className="font-bold text-slate-800 block">Cash on Delivery (COD)</span>
                    <span className="text-[11px] text-slate-500">Pay cash/UPI at doorstep upon delivery</span>
                  </div>
                </div>
                <Banknote className="w-5 h-5 text-teal-600 shrink-0" />
              </label>
            </div>
          </div>
        </div>

        {/* Right Column: Order Review & Confirmation */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-6 shadow-xs sticky top-28">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Order Review
          </h3>

          <div className="space-y-3 text-xs max-h-52 overflow-y-auto pr-1">
            {cart.items.map((item) => (
              <div key={item._id} className="flex justify-between items-center text-slate-700">
                <div>
                  <p className="font-semibold">{item.medicine?.name}</p>
                  <p className="text-[10px] text-slate-400">Qty: {item.quantity}</p>
                </div>
                <span className="font-bold">
                  {Number.isInteger(item.medicine?.sellingPriceMinor)
                    ? `₹${((item.medicine.sellingPriceMinor * item.quantity) / 100).toFixed(2)}`
                    : 'Price unavailable'}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="font-semibold">₹{(cart.subtotalMinor / 100).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span className="font-semibold text-emerald-600">
                {quoteLoading ? 'Calculating…' : deliveryQuote?.freeDelivery ? 'FREE' : deliveryQuote ? `₹${(deliveryQuote.deliveryFeeMinor / 100).toFixed(2)}` : 'Unavailable'}
              </span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Delivery distance</span>
              <span>{quoteLoading ? 'Calculating…' : deliveryQuote ? `${deliveryQuote.distanceKm} km` : 'Unavailable'}</span>
            </div>
            <div className="hidden">
              <span>Delivery Fee</span>
              <span className="font-semibold text-emerald-600">
                {cart.deliveryFeeMinor === 0 ? 'FREE' : `₹${(cart.deliveryFeeMinor / 100).toFixed(2)}`}
              </span>
            </div>
            <div className="hidden pt-2 border-t border-slate-200 flex justify-between items-center text-sm font-black text-slate-900">
              <span>Total Amount</span>
              <span>₹{(cart.totalMinor / 100).toFixed(2)}</span>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-sm font-black text-slate-900">
            <span>Total Amount</span>
            <span>₹{((cart.subtotalMinor + (deliveryQuote?.deliveryFeeMinor || 0)) / 100).toFixed(2)}</span>
          </div>

          <Button
            onClick={handlePlaceOrder}
            isLoading={submitting}
            variant="primary"
            className="w-full py-3.5 font-bold text-sm shadow-md"
          >
            Confirm & Place Order
          </Button>

          <div className="text-center text-[10px] text-slate-400 space-y-1">
            <p>A 6-digit delivery verification OTP will be issued for your doorstep delivery safety.</p>
            <p className="text-teal-600 font-semibold flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> 100% Genuine Pharmacy Guarantee
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
