import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  ShoppingBag,
  FileText,
  Star,
  Check,
  AlertTriangle,
  ArrowLeft,
  Building,
  Hash,
  Boxes,
  Sparkles,
  AlertCircle,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { MedicineVisual } from '../components/common/MedicineVisual';

export const MedicineDetailPage = () => {
  const params = useParams();
  const id = params.id || params.medicineId;
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const fetchMedicine = async () => {
      if (!id) {
        setError({
          type: 'not_found',
          message: 'No medicine identifier specified. Please select a medicine from the catalogue.',
        });
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const res = await api.get(`/medicines/${id}`);
        if (res.data?.success && res.data.medicine) {
          setData(res.data);
        } else {
          setError({
            type: 'not_found',
            message: res.data?.message || 'Medicine not found in our pharmacy catalogue.',
          });
        }
      } catch (err) {
        console.error('Failed to load medicine details', err);
        const status = err.response?.status;
        const msg = err.response?.data?.message || err.message;
        if (status === 404 || status === 400) {
          setError({
            type: 'not_found',
            message: msg || 'The requested medicine could not be found in our catalogue.',
          });
        } else {
          setError({
            type: 'error',
            message: msg || 'Unable to connect to pharmacy services. Please check your connection and try again.',
          });
        }
      } finally {
        setLoading(false);
      }
    };

    fetchMedicine();
  }, [id]);

  const handleAdd = async () => {
    if (!data?.medicine) return;
    setActionError('');

    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent(`/medicines/${data.medicine._id}`)}`);
      return;
    }

    try {
      setAdding(true);
      await addToCart(data.medicine._id, quantity);
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    } catch (err) {
      console.error('Failed to add to cart', err);
      setActionError(err.response?.data?.message || 'Failed to add item to cart. Please try again.');
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <LoadingSpinner text="Loading medicine details..." />
      </div>
    );
  }

  if (error || !data?.medicine) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-8 sm:p-12 text-center space-y-6 shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              {error?.type === 'not_found' ? 'Medicine Not Found' : 'Unable to Load Medicine'}
            </h1>
            <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
              {error?.message || 'The medicine you are looking for may have been removed or is temporarily unavailable.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs transition-colors shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Catalogue
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition-colors"
            >
              Return to Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { medicine, ratingSummary = { averageRating: 0, reviewCount: 0 }, reviews = [] } = data;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 page-enter">
      {/* Back to Shop Link */}
      <Link to="/shop" className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 hover:text-teal-700">
        <ArrowLeft className="w-4 h-4" /> Back to Catalogue
      </Link>

      {/* Main Product Card */}
      <div className="surface-card p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
        {/* Left Side: Product Image/Placeholder & Verification Badges */}
        <div className="md:col-span-5 space-y-4">
          <div className="w-full aspect-square product-placeholder border border-slate-100 rounded-2xl flex flex-col items-center justify-center p-6 text-slate-400 overflow-hidden">
            {medicine.images && medicine.images.length > 0 ? (
              <img
                src={medicine.images[0]}
                alt={medicine.name}
                className="w-full h-full object-contain"
              />
            ) : (
              <MedicineVisual medicine={medicine} className="w-full h-full" />
            )}
          </div>

          {medicine.demoData?.isDemo && (
            <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs space-y-1 text-amber-900">
              <div className="flex items-center gap-1.5 font-bold text-amber-800">
                <Sparkles className="w-4 h-4 text-amber-600" /> Demo Catalogue Item
              </div>
              <p className="text-[11px] leading-relaxed text-amber-700">
                {medicine.demoData.label || 'Illustrative price and demo stock for testing order workflows.'}
              </p>
            </div>
          )}

          <div className="p-4 rounded-xl bg-teal-50/70 border border-teal-100 text-xs space-y-2 text-teal-900">
            <div className="flex items-center gap-2 font-bold text-teal-800">
              <ShieldCheck className="w-4 h-4 text-teal-600" /> Pharmacy Quality Assured
            </div>
            <p className="text-[11px] leading-relaxed text-teal-700">
              {medicine.catalogStatus === 'REFERENCE_ONLY'
                ? 'Reference entry only; manufacturer, price, pack and authorization are not verified for sale.'
                : `Storage conditions are maintained for products sourced from ${medicine.manufacturer || 'the verified supplier'}.`}
            </p>
          </div>
        </div>

        {/* Right Side: Product Details & Purchase Actions */}
        <div className="md:col-span-7 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge color="slate">{medicine.dosageForm}</Badge>
              {medicine.category && <Badge color="teal">{medicine.category.name}</Badge>}
              {medicine.prescriptionRequired ? (
                <Badge color="purple">Doctor Prescription (Rx) Required</Badge>
              ) : (
                <Badge color="emerald">Over-The-Counter (OTC)</Badge>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              {medicine.name}
            </h1>
            <p className="text-sm font-semibold text-teal-700">Generic: {medicine.genericName}</p>
          </div>

          {/* Rating Summary */}
          <div className="flex items-center gap-3 text-xs">
            <div className="flex items-center gap-1 bg-amber-50 text-amber-700 px-2 py-1 rounded-md border border-amber-200 font-bold">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>{ratingSummary.averageRating} / 5</span>
            </div>
            <span className="text-slate-500">
              Based on {ratingSummary.reviewCount} verified customer reviews
            </span>
          </div>

          {/* Pricing & Stock */}
          <div className="pt-2 pb-4 border-y border-slate-100 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-400 block font-medium">Selling Price (Incl. {medicine.taxRatePercent}% GST)</span>
              <span className="text-3xl font-black text-slate-900">
                {Number.isInteger(medicine.sellingPriceMinor) ? `₹${(medicine.sellingPriceMinor / 100).toFixed(2)}` : 'Price unavailable'}
              </span>
            </div>

            <div className="text-right">
              <span className="text-xs text-slate-400 block font-medium">Inventory Availability</span>
              {medicine.totalStockQuantity > 0 && Number.isInteger(medicine.sellingPriceMinor) && medicine.catalogStatus !== 'REFERENCE_ONLY' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  <Check className="w-3.5 h-3.5" /> In Stock ({medicine.totalStockQuantity} units)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                  Currently Out of Stock
                </span>
              )}
            </div>
          </div>

          {/* Product Specifications Grid */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-400 block">Manufacturer</span>
              <span className="font-semibold text-slate-800">{medicine.manufacturer || 'Not provided'}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-400 block">Strength</span>
              <span className="font-semibold text-slate-800">{medicine.strength}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-400 block">Pack Size</span>
              <span className="font-semibold text-slate-800">{medicine.packSize}</span>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg">
              <span className="text-slate-400 block">SKU Code</span>
              <span className="font-semibold text-slate-800">{medicine.sku}</span>
            </div>
          </div>

          {medicine.description && (
            <div className="text-xs text-slate-600 leading-relaxed space-y-1">
              <h4 className="font-bold text-slate-800">Description & Usage Notes:</h4>
              <p>{medicine.description}</p>
            </div>
          )}

          {actionError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {/* Action Button & Quantity Stepper */}
          {medicine.totalStockQuantity > 0 && Number.isInteger(medicine.sellingPriceMinor) && medicine.catalogStatus !== 'REFERENCE_ONLY' && (
            <div className="pt-4 flex items-center gap-4">
              <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-bold"
                >
                  -
                </button>
                <span className="px-4 py-2 text-xs font-bold text-slate-900">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity(Math.min(medicine.totalStockQuantity, quantity + 1))}
                  className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-bold"
                >
                  +
                </button>
              </div>

              <Button
                onClick={handleAdd}
                isLoading={adding}
                variant={added ? 'secondary' : 'primary'}
                className="flex-1 py-3 text-sm font-bold"
                icon={added ? Check : ShoppingBag}
              >
                {added ? 'Added to Cart!' : `Add to Cart • ₹${((medicine.sellingPriceMinor * quantity) / 100).toFixed(2)}`}
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Customer Reviews Section */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-black text-slate-900 tracking-tight">Verified Customer Reviews</h3>
            <p className="text-xs text-slate-500 mt-0.5">Reviews submitted exclusively by verified purchasers upon delivery</p>
          </div>
          <div className="text-right">
            <span className="text-2xl font-black text-slate-900">{ratingSummary.averageRating}</span>
            <span className="text-xs text-slate-400"> / 5.0</span>
          </div>
        </div>

        {reviews.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            No customer reviews yet. Be the first verified customer to share feedback after delivery!
          </p>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <div key={rev._id} className="p-4 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800">{rev.customer?.name}</span>
                    <span className="text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200 font-semibold">
                      Verified Buyer
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-400' : 'text-slate-300'}`}
                      />
                    ))}
                  </div>
                </div>
                {rev.title && <h4 className="text-xs font-semibold text-slate-800">{rev.title}</h4>}
                <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
                <p className="text-[10px] text-slate-400">
                  {new Date(rev.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
