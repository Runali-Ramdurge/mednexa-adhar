import React, { useState, useEffect } from 'react';
import {
  Search,
  Plus,
  Trash2,
  Calculator,
  Receipt,
  CheckCircle2,
  AlertCircle,
  CreditCard,
  Banknote,
  QrCode,
  User,
  Phone,
  Printer,
  RefreshCw,
} from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';

export const AdminPosPage = () => {
  const [search, setSearch] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  // Counter cart state
  const [cartItems, setCartItems] = useState([]);
  const [customerName, setCustomerName] = useState('Walk-in Customer');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [paymentReference, setPaymentReference] = useState('');

  // Server calculation results
  const [billCalculation, setBillCalculation] = useState(null);
  const [calculating, setCalculating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Sale completed success modal
  const [completedSale, setCompletedSale] = useState(null);
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Live medicine search
  useEffect(() => {
    if (!search.trim()) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await api.get(`/medicines?search=${encodeURIComponent(search.trim())}&limit=8&inStock=true`);
        if (res.data?.success) {
          setSearchResults(res.data.medicines);
        }
      } catch (err) {
        console.error('POS search failed', err);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [search]);

  // Recalculate bill whenever items or discount changes
  useEffect(() => {
    if (cartItems.length === 0) {
      setBillCalculation(null);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setCalculating(true);
        setErrorMsg('');
        const res = await api.post('/pos/calculate', {
          items: cartItems.map((i) => ({ medicineId: i.medicineId, quantity: i.quantity })),
          discountPercentage: discountPercent,
        });

        if (res.data?.success) {
          setBillCalculation(res.data.calculation);
        }
      } catch (err) {
        setErrorMsg(err.response?.data?.message || 'Calculation error (check stock eligibility).');
      } finally {
        setCalculating(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [cartItems, discountPercent]);

  const handleAddItem = (medicine) => {
    const existing = cartItems.find((i) => i.medicineId === medicine._id);
    if (existing) {
      if (existing.quantity >= medicine.totalStockQuantity) {
        alert(`Cannot add more than available in stock (${medicine.totalStockQuantity})`);
        return;
      }
      setCartItems(
        cartItems.map((i) =>
          i.medicineId === medicine._id ? { ...i, quantity: i.quantity + 1 } : i
        )
      );
    } else {
      setCartItems([
        ...cartItems,
        {
          medicineId: medicine._id,
          name: medicine.name,
          sku: medicine.sku,
          strength: medicine.strength,
          dosageForm: medicine.dosageForm,
          sellingPriceMinor: medicine.sellingPriceMinor,
          taxPercent: medicine.taxRatePercent || 12,
          quantity: 1,
        },
      ]);
    }
    setSearch('');
    setSearchResults([]);
  };

  const handleUpdateQty = (medicineId, newQty) => {
    if (newQty <= 0) {
      setCartItems(cartItems.filter((i) => i.medicineId !== medicineId));
    } else {
      setCartItems(
        cartItems.map((i) => (i.medicineId === medicineId ? { ...i, quantity: newQty } : i))
      );
    }
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0) return;
    setErrorMsg('');

    try {
      setSubmitting(true);
      const idempotencyKey = `pos_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

      const res = await api.post(
        '/pos/checkout',
        {
          customerName,
          customerPhone,
          items: cartItems.map((i) => ({ medicineId: i.medicineId, quantity: i.quantity })),
          discountPercentage: discountPercent,
          paymentMethod,
          paymentReference,
        },
        { headers: { 'Idempotency-Key': idempotencyKey } }
      );

      if (res.data?.success) {
        setCompletedSale(res.data);
        setSuccessModalOpen(true);
        // Clear counter
        setCartItems([]);
        setCustomerName('Walk-in Customer');
        setCustomerPhone('');
        setDiscountPercent(0);
        setPaymentReference('');
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Sale checkout failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Point of Sale (POS) Counter</h1>
          <p className="text-xs text-slate-500 mt-1">
            Physical store counter billing with automated FEFO batch allocation and instant retail tax invoice generation
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" /> {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Medicine Search & Cart Lines */}
        <div className="lg:col-span-7 space-y-4">
          {/* Medicine Search Bar */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs relative">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Search Medicine to Add (FEFO Stock Available)
            </label>
            <div className="relative">
              <input
                type="text"
                placeholder="Scan barcode or type medicine name, brand, SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-11 pr-4 text-xs font-medium focus:outline-none focus:border-teal-500 focus:bg-white"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
            </div>

            {/* Live Search Results Dropdown */}
            {searchResults.length > 0 && (
              <div className="absolute left-5 right-5 top-24 bg-white rounded-xl shadow-xl border border-slate-200 divide-y divide-slate-100 z-50 max-h-64 overflow-y-auto">
                {searchResults.map((med) => (
                  <button
                    key={med._id}
                    onClick={() => handleAddItem(med)}
                    className="w-full text-left p-3 hover:bg-teal-50 flex items-center justify-between transition-colors text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{med.name}</span>
                      <span className="text-[10px] text-slate-400 ml-2">({med.strength} • {med.dosageForm})</span>
                      <p className="text-[10px] text-slate-500">SKU: {med.sku} • Stock: {med.totalStockQuantity} units</p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-teal-700 block">{Number.isInteger(med.sellingPriceMinor) ? `₹${(med.sellingPriceMinor / 100).toFixed(2)}` : 'Price unavailable'}</span>
                      <span className="text-[10px] text-slate-400">Click to Add</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Active Bill Cart Lines */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-900">
                Billed Items ({cartItems.reduce((acc, i) => acc + i.quantity, 0)})
              </h3>
              {cartItems.length > 0 && (
                <button
                  onClick={() => setCartItems([])}
                  className="text-xs text-rose-600 font-semibold hover:underline"
                >
                  Clear Bill
                </button>
              )}
            </div>

            {cartItems.length === 0 ? (
              <div className="text-center py-12 text-slate-400 text-xs">
                No items added to counter bill. Search above to add medicines.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {cartItems.map((item) => (
                  <div key={item.medicineId} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div className="space-y-0.5 flex-1">
                      <span className="font-bold text-slate-800">{item.name}</span>
                      <p className="text-[11px] text-slate-400">
                        {item.strength} • ₹{(item.sellingPriceMinor / 100).toFixed(2)} ea
                      </p>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Stepper */}
                      <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                        <button
                          onClick={() => handleUpdateQty(item.medicineId, item.quantity - 1)}
                          className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 font-bold"
                        >
                          -
                        </button>
                        <span className="px-3 py-1 font-bold">{item.quantity}</span>
                        <button
                          onClick={() => handleUpdateQty(item.medicineId, item.quantity + 1)}
                          className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 font-bold"
                        >
                          +
                        </button>
                      </div>

                      <div className="text-right w-20">
                        <span className="font-extrabold text-slate-900">
                          ₹{((item.sellingPriceMinor * item.quantity) / 100).toFixed(2)}
                        </span>
                      </div>

                      <button
                        onClick={() => handleUpdateQty(item.medicineId, 0)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Customer Info, Calculation & Checkout */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-6 shadow-xs sticky top-24">
          <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
            <Calculator className="w-4 h-4 text-teal-600" /> Customer & Billing Details
          </h3>

          {/* Customer Input */}
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-medium text-slate-600 mb-1">Customer Name</label>
              <div className="relative">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 pl-8 font-medium"
                />
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1">Customer Phone (Optional)</label>
              <div className="relative">
                <input
                  type="tel"
                  placeholder="+91..."
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 pl-8 font-medium"
                />
                <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3" />
              </div>
            </div>

            <div>
              <label className="block font-medium text-slate-600 mb-1">Counter Discount (%)</label>
              <input
                type="number"
                min="0"
                max="50"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(Math.max(0, Math.min(50, Number(e.target.value))))}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium"
              />
            </div>
          </div>

          {/* Calculation Breakdown */}
          <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Gross Subtotal:</span>
              <span className="font-semibold">₹{billCalculation?.subtotalFormatted || '0.00'}</span>
            </div>

            {billCalculation?.discountMinor > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount ({discountPercent}%):</span>
                <span className="font-semibold">-₹{billCalculation?.discountFormatted}</span>
              </div>
            )}

            <div className="flex justify-between text-slate-600">
              <span>Included GST:</span>
              <span className="font-semibold">₹{billCalculation?.taxFormatted || '0.00'}</span>
            </div>

            <div className="flex justify-between text-slate-400 text-[11px]">
              <span>Round Off:</span>
              <span>₹{((billCalculation?.roundOffMinor || 0) / 100).toFixed(2)}</span>
            </div>

            <div className="pt-2 border-t border-slate-200 flex justify-between items-center text-sm">
              <span className="font-bold text-slate-900">Total Payable:</span>
              <span className="text-2xl font-black text-slate-900">
                ₹{billCalculation?.totalFormatted || '0.00'}
              </span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2 text-xs">
            <label className="block font-bold text-slate-700 uppercase tracking-wider">Payment Method</label>
            <div className="grid grid-cols-3 gap-2">
              {['CASH', 'UPI', 'CARD'].map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setPaymentMethod(m)}
                  className={`py-2 rounded-lg font-bold text-xs border transition-colors flex items-center justify-center gap-1.5 ${
                    paymentMethod === m
                      ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {m === 'CASH' && <Banknote className="w-3.5 h-3.5" />}
                  {m === 'UPI' && <QrCode className="w-3.5 h-3.5" />}
                  {m === 'CARD' && <CreditCard className="w-3.5 h-3.5" />}
                  {m}
                </button>
              ))}
            </div>

            {paymentMethod !== 'CASH' && (
              <div className="pt-2">
                <input
                  type="text"
                  placeholder="UPI Ref ID / Card Auth Code..."
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs"
                />
              </div>
            )}
          </div>

          <Button
            onClick={handleCheckout}
            disabled={cartItems.length === 0 || !billCalculation}
            isLoading={submitting}
            variant="primary"
            className="w-full py-3.5 font-bold text-sm shadow-md"
            icon={Receipt}
          >
            Complete Sale & Issue Invoice
          </Button>
        </div>
      </div>

      {/* Sale Success & Invoice Modal */}
      <Modal
        isOpen={successModalOpen}
        onClose={() => setSuccessModalOpen(false)}
        title="Sale Completed Successfully"
      >
        <div className="text-center space-y-4 text-xs py-2">
          <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-7 h-7" />
          </div>

          <div>
            <h3 className="text-lg font-black text-slate-900">
              ₹{(completedSale?.sale?.totalAmountMinor / 100).toFixed(2)} Collected
            </h3>
            <p className="text-slate-500 mt-1">
              Invoice #{completedSale?.invoice?.invoiceNumber} generated & inventory deducted atomically.
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl space-y-2 text-left">
            <p><strong>Customer:</strong> {completedSale?.sale?.customerName}</p>
            <p><strong>Payment Method:</strong> {completedSale?.sale?.paymentMethod}</p>
            <p><strong>Total Items:</strong> {completedSale?.sale?.items?.length}</p>
          </div>

          <div className="flex gap-3 pt-2">
            <Button
              onClick={() => setSuccessModalOpen(false)}
              variant="outline"
              className="flex-1"
            >
              Next Customer
            </Button>

            {completedSale?.invoice?._id && (
              <a
                href={`/api/invoices/${completedSale.invoice._id}/print`}
                target="_blank"
                rel="noreferrer"
                className="flex-1 py-2 px-4 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs"
              >
                <Printer className="w-4 h-4" /> Print Invoice
              </a>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};
