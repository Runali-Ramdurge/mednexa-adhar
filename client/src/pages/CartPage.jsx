import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Trash2,
  FileText,
  ShieldAlert,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';

export const CartPage = () => {
  const { cart, updateQuantity, removeFromCart, clearCart } = useCart();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  if (!cart?.items || cart.items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16">
        <EmptyState
          icon={ShoppingBag}
          title="Your shopping cart is empty"
          description="Browse our certified pharmacy catalogue and add medicines or health essentials."
          actionLabel="Browse Catalogue"
          onAction={() => navigate('/shop')}
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Shopping Cart</h1>
          <p className="text-xs text-slate-500 mt-1">{cart.itemCount} items in your order bag</p>
        </div>
        <button
          onClick={clearCart}
          className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1"
        >
          <Trash2 className="w-3.5 h-3.5" /> Clear Cart
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cart Items List */}
        <div className="lg:col-span-8 space-y-4">
          {/* Prescription Alert Banner */}
          {cart.prescriptionRequired && (
            <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <h4 className="font-bold">Prescription Required For Checkout</h4>
                <p className="text-purple-700 mt-0.5">
                  Your cart contains scheduled medicines. You will be prompted to attach or upload a doctor's prescription during checkout.
                </p>
              </div>
            </div>
          )}

          {cart.items.map((item) => {
            const med = item.medicine;
            if (!med) return null;

            return (
              <div
                key={item._id}
                className="bg-white rounded-xl border border-slate-200/80 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-400">{med.dosageForm}</span>
                    {med.prescriptionRequired && (
                      <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                        Rx Required
                      </span>
                    )}
                  </div>
                  <Link to={`/medicines/${med._id}`} className="hover:text-teal-600 transition-colors">
                    <h3 className="text-sm font-bold text-slate-900">{med.name}</h3>
                  </Link>
                  <p className="text-xs text-slate-500">{med.strength} • {med.packSize}</p>
                  <p className="text-xs font-semibold text-slate-800">
                    {Number.isInteger(med.sellingPriceMinor) ? `₹${(med.sellingPriceMinor / 100).toFixed(2)} each` : 'Price unavailable'}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-0 border-slate-100">
                  {/* Quantity Stepper */}
                  <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                    <button
                      onClick={() => updateQuantity(med._id, item.quantity - 1)}
                      className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold"
                    >
                      -
                    </button>
                    <span className="px-3 py-1.5 text-xs font-bold text-slate-900">{item.quantity}</span>
                    <button
                      onClick={() => updateQuantity(med._id, item.quantity + 1)}
                      className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold"
                    >
                      +
                    </button>
                  </div>

                  {/* Line Total */}
                  <div className="text-right">
                    <span className="text-xs text-slate-400 block font-medium">Item Total</span>
                    <span className="text-sm font-extrabold text-slate-900">
                    {Number.isInteger(med.sellingPriceMinor) ? `₹${((med.sellingPriceMinor * item.quantity) / 100).toFixed(2)}` : 'Price unavailable'}
                    </span>
                  </div>

                  {/* Remove Button */}
                  <button
                    onClick={() => removeFromCart(med._id)}
                    className="p-1.5 text-slate-400 hover:text-rose-500 rounded-md transition-colors"
                    title="Remove Item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Order Summary Card */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-6 shadow-xs sticky top-28">
          <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3">
            Payment Summary
          </h3>

          <div className="space-y-3 text-xs">
            {cart.pricingUnavailable && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
                One or more items have no verified price and cannot be checked out.
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Items Subtotal</span>
              <span className="font-semibold text-slate-800">
                {Number.isInteger(cart.subtotalMinor) ? `₹${(cart.subtotalMinor / 100).toFixed(2)}` : 'Price unavailable'}
              </span>
            </div>

            <div className="flex justify-between text-slate-600">
              <span>Included GST</span>
              <span className="font-semibold text-slate-800">
                {Number.isInteger(cart.taxMinor) ? `₹${(cart.taxMinor / 100).toFixed(2)}` : 'Unavailable'}
              </span>
            </div>

            <div className="flex justify-between text-slate-600">
              <span>Home Delivery Fee</span>
              <span className="font-semibold text-slate-500">Calculated after selecting a delivery address</span>
            </div>
            <div className="hidden">
              <span>Home Delivery Fee</span>
              {cart.pricingUnavailable ? (
                <span className="font-semibold text-amber-700">Unavailable</span>
              ) : cart.deliveryFeeMinor === 0 ? (
                <span className="font-semibold text-emerald-600 uppercase">FREE</span>
              ) : (
                <span className="font-semibold text-slate-800">
                  ₹{(cart.deliveryFeeMinor / 100).toFixed(2)}
                </span>
              )}
            </div>

            {cart.deliveryFeeMinor > 0 && (
              <p className="text-[11px] text-teal-700 bg-teal-50 p-2 rounded-lg">
                Tip: Add items worth ₹{((50000 - cart.subtotalMinor) / 100).toFixed(2)} more for FREE delivery!
              </p>
            )}

            <div className="pt-3 border-t border-slate-200 flex justify-between items-center text-sm">
              <span className="font-bold text-slate-900">Total Payable</span>
              <span className="text-xl font-black text-slate-900">
                {Number.isInteger(cart.totalMinor) ? `₹${(cart.totalMinor / 100).toFixed(2)}` : 'Price unavailable'}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Button
              disabled={cart.pricingUnavailable}
              onClick={() => {
                if (!isAuthenticated) {
                  navigate('/login?redirect=/checkout');
                } else {
                  navigate('/checkout');
                }
              }}
              variant="primary"
              className="w-full py-3 font-bold text-sm"
              icon={ArrowRight}
            >
              Proceed to Checkout
            </Button>

            <Link
              to="/shop"
              className="block text-center text-xs font-semibold text-slate-500 hover:text-teal-600 py-1"
            >
              ← Continue Shopping
            </Link>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-4 h-4 text-teal-600" /> Secure 256-Bit Encrypted Checkout
          </div>
        </div>
      </div>
    </div>
  );
};
