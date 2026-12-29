import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Truck,
  FileText,
  Clock,
  ArrowRight,
  Search,
  Pill,
  Sparkles,
  ShoppingBag,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Badge } from '../components/common/Badge';
import { MedicineVisual } from '../components/common/MedicineVisual';
import { CategoryVisual } from '../components/common/CategoryVisual';

export const HomePage = () => {
  const [categories, setCategories] = useState([]);
  const [featuredMedicines, setFeaturedMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const handleAddToCart = (e, med) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      navigate(`/login?redirect=${encodeURIComponent(`/medicines/${med._id}`)}`);
      return;
    }
    addToCart(med._id, 1);
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [catRes, medRes] = await Promise.all([
          api.get('/categories'),
          api.get('/medicines?limit=8&sort=newest'),
        ]);

        if (catRes.data?.success) setCategories(catRes.data.categories);
        if (medRes.data?.success) setFeaturedMedicines(medRes.data.medicines);
      } catch (err) {
        console.error('Error fetching home page data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (search.trim()) {
      navigate(`/shop?search=${encodeURIComponent(search.trim())}`);
    }
  };

  return (
    <div className="space-y-20 pb-16 page-enter">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-teal-950 to-slate-900 text-white py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(20,184,166,0.15),transparent_50%)]" />
        <div className="max-w-7xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-teal-400" /> Licensed Physical Pharmacy & Online Store
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight">
              Genuine Medicines, <br />
              <span className="text-teal-400">Delivered With Care.</span>
            </h1>
            <p className="text-slate-300 text-base sm:text-lg max-w-xl font-normal leading-relaxed">
              Order authentic medications, health essentials, and over-the-counter products from our verified medical store. Fast home delivery with server-verified doorstep OTP.
            </p>

            {/* Quick Search */}
            <form onSubmit={handleSearchSubmit} className="flex max-w-lg bg-white rounded-full p-1.5 shadow-xl">
              <div className="flex items-center flex-1 pl-4 text-slate-400">
                <Search className="w-5 h-5 mr-2 shrink-0" />
                <input
                  type="text"
                  placeholder="Search Paracetamol, Augmentin, Vitamins..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full text-slate-800 text-sm focus:outline-none placeholder-slate-400"
                />
              </div>
              <button
                type="submit"
                className="bg-teal-600 hover:bg-teal-700 text-white font-semibold text-xs sm:text-sm px-6 py-3 rounded-full transition-colors shrink-0"
              >
                Search Store
              </button>
            </form>

            <div className="pt-2 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-teal-400" /> 100% Genuine Batches</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-teal-400" /> Verified Pharmacists</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 className="w-4 h-4 text-teal-400" /> Secure Online Billing</span>
            </div>
          </div>

          {/* Quick Prescription Upload Card */}
          <div className="lg:col-span-5 hero-visual">
            <div className="hero-grid" aria-hidden="true" />
            <div className="hero-orb hero-orb-main" aria-hidden="true"><Pill className="w-20 h-20 text-teal-200" strokeWidth={1.2} /></div>
            <div className="hero-orb hero-orb-small one" aria-hidden="true"><ShieldCheck className="w-7 h-7 text-teal-200" /></div>
            <div className="hero-orb hero-orb-small two" aria-hidden="true"><Truck className="w-7 h-7 text-cyan-200" /></div>
            <div className="relative z-10 p-4 sm:p-6 h-full flex items-end">
            <div className="bg-white/10 backdrop-blur-md rounded-2xl p-6 sm:p-8 border border-white/15 shadow-2xl space-y-6 w-full">
              <div className="w-12 h-12 bg-teal-500 rounded-xl flex items-center justify-center text-slate-900 shadow-lg">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Have a Doctor's Prescription?</h3>
                <p className="text-slate-300 text-xs sm:text-sm mt-1">
                  Upload your doctor's prescription for quick verification by our licensed pharmacists and hassle-free home delivery.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/50 border border-white/10 text-xs space-y-2">
                <div className="flex items-center gap-2 text-teal-300 font-semibold">
                  <ShieldCheck className="w-4 h-4" /> 3-Step Verification Process:
                </div>
                <p className="text-slate-400">1. Upload prescription photo or PDF</p>
                <p className="text-slate-400">2. Pharmacist reviews dosage & eligibility</p>
                <p className="text-slate-400">3. Order confirmed and dispatched</p>
              </div>

              <Link
                to="/prescriptions"
                className="block text-center w-full py-3.5 px-4 bg-teal-400 hover:bg-teal-300 text-slate-900 font-bold text-sm rounded-xl transition-all shadow-md"
              >
                Upload Prescription Now →
              </Link>
            </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-end mb-8">
          <div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Browse by Category</h2>
            <p className="text-sm text-slate-500 mt-1">Explore verified medications classified by therapeutic use</p>
          </div>
          <Link to="/shop" className="text-xs font-bold text-teal-600 hover:text-teal-700 flex items-center gap-1">
            View All Categories <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-4">
          {categories.map((cat) => (
            <Link
              key={cat._id}
              to={`/shop?category=${cat._id}`}
              className="group p-4 bg-white rounded-xl border border-slate-200/80 card-lift text-center flex flex-col items-center justify-center space-y-2"
            >
              <CategoryVisual category={cat} />
              <span className="text-xs font-semibold text-slate-800 group-hover:text-teal-600 line-clamp-2">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Genuine Medicines */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-end mb-8">
          <div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">Featured Medications</h2>
            <p className="text-sm text-slate-500 mt-1">Directly sourced pharmaceutical products from certified manufacturers</p>
          </div>
          <Link to="/shop" className="text-xs font-bold text-teal-600 hover:text-teal-700 flex items-center gap-1">
            View Entire Catalog <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {featuredMedicines.map((med) => (
            <div
              key={med._id}
              onClick={() => navigate(`/medicines/${med._id}`)}
              className="bg-white rounded-xl border border-slate-200/80 p-5 flex flex-col justify-between card-lift group cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <Badge color="slate" size="xs">
                    {med.dosageForm}
                  </Badge>
                  {med.prescriptionRequired ? (
                    <Badge color="purple" size="xs">
                      Rx Required
                    </Badge>
                  ) : (
                    <Badge color="emerald" size="xs">
                      OTC
                    </Badge>
                  )}
                </div>

                {/* Medicine Image / Placeholder */}
                <div className="w-full h-32 product-placeholder rounded-lg border border-slate-100 flex items-center justify-center text-teal-600 font-bold overflow-hidden">
                  {med.images && med.images.length > 0 ? (
                    <img src={med.images[0]} alt={med.name} className="w-full h-full object-contain p-2" />
                  ) : (
                    <MedicineVisual medicine={med} className="w-full h-full" />
                  )}
                </div>

                <Link
                  to={`/medicines/${med._id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="block"
                >
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-teal-600 transition-colors line-clamp-2">
                    {med.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{med.genericName}</p>
                </Link>

                <div className="text-[11px] text-slate-400 flex items-center justify-between">
                  <span>{med.strength}</span>
                  <span>{med.packSize}</span>
                </div>
              </div>

              <div className="pt-4 mt-4 border-t border-slate-100 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-xs text-slate-400 block font-medium">Price</span>
                    <span className="text-base font-extrabold text-slate-900">
                      {Number.isInteger(med.sellingPriceMinor) ? `₹${(med.sellingPriceMinor / 100).toFixed(2)}` : 'Price unavailable'}
                    </span>
                  </div>

                  {med.totalStockQuantity > 0 && Number.isInteger(med.sellingPriceMinor) && med.catalogStatus !== 'REFERENCE_ONLY' ? (
                    <button
                      type="button"
                      onClick={(e) => handleAddToCart(e, med)}
                      className="p-2 rounded-lg bg-teal-50 text-teal-700 hover:bg-teal-600 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-semibold"
                      title="Add to Cart"
                    >
                      <ShoppingBag className="w-4 h-4" /> Add
                    </button>
                  ) : (
                    <span className="text-xs font-bold text-rose-500">Out of Stock</span>
                  )}
                </div>

                <Link
                  to={`/medicines/${med._id}`}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full block text-center py-1.5 px-3 rounded-lg bg-slate-50 hover:bg-teal-50 text-slate-600 hover:text-teal-700 text-xs font-semibold transition-colors border border-slate-200"
                >
                  View Details →
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Trust & Operations Highlights */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-slate-900 text-white rounded-2xl p-8 sm:p-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-sm text-white">100% Genuine Medicines</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Sourced strictly from certified pharmaceutical manufacturers with traceable batch records.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
              <Truck className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-sm text-white">Fast Doorstep Delivery</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Safe package handling and verified delivery confirmation via server-issued 6-digit OTP.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
              <FileText className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-sm text-white">Pharmacist Verification</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every scheduled medication order is audited by licensed pharmacists before dispatch.
            </p>
          </div>

          <div className="space-y-2">
            <div className="w-10 h-10 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center font-bold">
              <Clock className="w-6 h-6" />
            </div>
            <h4 className="font-bold text-sm text-white">FEFO Fresh Inventory</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Strict First Expiry First Out stock rotation prevents dispensing of near-expiry medicine.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
