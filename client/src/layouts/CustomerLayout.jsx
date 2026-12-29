import React, { useEffect, useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  FileText,
  User as UserIcon,
  Search,
  Phone,
  ShieldCheck,
  Menu,
  X,
  LogOut,
  MapPin,
  Clock,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import api from '../services/api';

export const CustomerLayout = () => {
  const { user, isAuthenticated, logout, isStoreAdmin, isDeliveryPerson } = useAuth();
  const { cart } = useCart();
  const navigate = useNavigate();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [storeSettings, setStoreSettings] = useState(null);

  useEffect(() => {
    api.get('/settings').then((res) => {
      if (res.data?.success) setStoreSettings(res.data.settings);
    }).catch(() => {});
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setMobileMenuOpen(false);
      navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800 page-enter">
      {/* Top Banner */}
      <div className="bg-slate-900 text-slate-300 text-xs py-1.5 sm:py-2 px-3 sm:px-4 border-b border-slate-800 overflow-hidden">
        <div className="max-w-7xl mx-auto flex flex-wrap justify-between items-center gap-x-3 gap-y-1">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <span className="flex items-center gap-1.5 text-teal-400 font-medium truncate text-[11px] sm:text-xs">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">100% Genuine Pharmacy & Regulated Medicines</span>
            </span>
            <span className="hidden md:inline text-slate-500">|</span>
            <span className="hidden md:flex items-center gap-1 text-slate-400 text-xs">
              <Clock className="w-3.5 h-3.5 shrink-0" /> {storeSettings?.supportHours || 'Store hours configured by pharmacy'}
            </span>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 text-[11px] sm:text-xs min-w-0 shrink-0">
            <a href={`tel:${storeSettings?.phone || ''}`} className="flex items-center gap-1 hover:text-white transition-colors whitespace-nowrap">
              <Phone className="w-3.5 h-3.5 text-teal-400 shrink-0" /> Helpline: {storeSettings?.phone || 'Contact loading'}
            </a>
            {isStoreAdmin && (
              <Link to="/admin" className="text-teal-400 font-semibold hover:underline hidden sm:inline">
                Admin Portal →
              </Link>
            )}
            {isDeliveryPerson && (
              <Link to="/delivery" className="text-teal-400 font-semibold hover:underline hidden sm:inline">
                Delivery Portal →
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo & Two-Line Title */}
          <Link
            to="/"
            className="flex items-center gap-2 sm:gap-2.5 shrink-0 group min-w-0"
            aria-label="Adhar Generic Medicine Store"
          >
            <div className="w-9 h-9 sm:w-11 sm:h-11 bg-teal-600 rounded-lg sm:rounded-xl flex items-center justify-center text-white shadow-md shadow-teal-600/20 group-hover:bg-teal-700 transition-colors shrink-0">
              <span className="text-xl sm:text-2xl font-black tracking-tighter leading-none">M+</span>
            </div>
            <div className="min-w-0 flex flex-col justify-center">
              <span className="block text-sm sm:text-lg lg:text-xl font-black tracking-tight text-slate-900 leading-none sm:leading-tight">
                Adhar <span className="text-teal-600">Generic</span>
              </span>
              <span className="block text-xs sm:text-base lg:text-lg font-black tracking-tight text-teal-600 leading-none sm:leading-tight mt-0.5">
                Medicine Store
              </span>
              <span className="block text-[8px] sm:text-[10px] font-semibold text-slate-400 uppercase tracking-widest leading-none mt-1">
                Pharmacy & Delivery
              </span>
            </div>
          </Link>

          {/* Desktop Search Bar (visible on lg: >=1024px) */}
          <form onSubmit={handleSearch} className="hidden lg:flex flex-1 max-w-md xl:max-w-lg mx-3 xl:mx-6 relative">
            <input
              type="text"
              placeholder="Search genuine medicines, brands, generics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-full py-2.5 pl-11 pr-24 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:bg-white transition-all"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 bottom-1.5 bg-teal-600 hover:bg-teal-700 text-white px-4 rounded-full text-xs font-semibold shadow-xs transition-colors"
            >
              Search
            </button>
          </form>

          {/* Desktop & Mobile Actions */}
          <div className="flex items-center gap-1 sm:gap-2 lg:gap-3 shrink-0">
            {/* Desktop Navigation Links */}
            <Link
              to="/shop"
              className="hidden lg:flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-teal-600 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Browse Shop
            </Link>

            <Link
              to="/prescriptions"
              className="hidden lg:flex items-center gap-1.5 text-sm font-medium text-slate-700 hover:text-teal-600 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <FileText className="w-4 h-4 text-teal-600" /> Upload Rx
            </Link>

            {/* Shopping Cart Button (Always visible on all screens) */}
            <Link
              to="/cart"
              className="relative p-2 sm:p-2.5 rounded-full text-slate-700 hover:text-teal-600 hover:bg-slate-100 transition-colors flex items-center justify-center shrink-0"
              title="Shopping Cart"
              aria-label="Shopping Cart"
            >
              <ShoppingBag className="w-5 h-5" />
              {cart?.itemCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 sm:top-1 sm:right-1 min-w-[18px] sm:min-w-[20px] h-[18px] sm:h-5 bg-teal-600 text-white rounded-full text-[10px] sm:text-[11px] font-bold flex items-center justify-center px-1 shadow-xs">
                  {cart.itemCount}
                </span>
              )}
            </Link>

            {/* User Account / Auth Actions */}
            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                  className="flex items-center gap-1.5 sm:gap-2 pl-1.5 sm:pl-2 pr-2 sm:pr-3 py-1 sm:py-1.5 rounded-full border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-sm font-medium transition-all"
                  aria-label="User Account Menu"
                  aria-expanded={profileDropdownOpen}
                >
                  <div className="w-7 h-7 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs shrink-0">
                    {user?.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <span className="hidden sm:inline text-slate-700 text-xs font-semibold max-w-[100px] truncate">
                    {user?.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {profileDropdownOpen && (
                  <div
                    className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-slate-100 py-2 z-50 animate-fade-in"
                    onClick={() => setProfileDropdownOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs text-slate-400">Signed in as</p>
                      <p className="text-sm font-semibold text-slate-800 truncate">{user?.name}</p>
                      <span className="inline-block px-2 py-0.5 mt-1 text-[10px] font-bold bg-teal-50 text-teal-700 rounded-md capitalize">
                        {user?.role}
                      </span>
                    </div>

                    <Link to="/orders" className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-600">
                      My Orders & Tracking
                    </Link>
                    <Link to="/prescriptions" className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-600">
                      My Prescriptions
                    </Link>
                    <Link to="/invoices" className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-600">
                      My Invoices
                    </Link>
                    <Link to="/reviews" className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-600">
                      My Reviews
                    </Link>
                    <Link to="/profile" className="block px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-teal-600">
                      Account & Addresses
                    </Link>

                    {isStoreAdmin && (
                      <Link to="/admin" className="block px-4 py-2 text-xs font-semibold text-teal-600 hover:bg-teal-50">
                        Admin Dashboard
                      </Link>
                    )}

                    <div className="border-t border-slate-100 mt-1 pt-1">
                      <button
                        onClick={() => {
                          logout();
                          navigate('/');
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 flex items-center gap-1.5"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Desktop Sign In / Register */}
                <div className="hidden lg:flex items-center gap-2">
                  <Link
                    to="/login"
                    className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:text-teal-600 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    className="px-3.5 py-1.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white rounded-lg shadow-xs transition-colors"
                  >
                    Register
                  </Link>
                </div>
                {/* Tablet compact Sign In */}
                <Link
                  to="/login"
                  className="hidden sm:inline-flex lg:hidden px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-teal-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Sign In
                </Link>
              </>
            )}

            {/* Mobile / Tablet Menu Button (visible on < lg) */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg shrink-0 transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5 sm:w-6 sm:h-6" /> : <Menu className="w-5 h-5 sm:w-6 sm:h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Dedicated Search Bar Row (visible on < lg) */}
        <div className="lg:hidden px-3 sm:px-6 pb-2.5 pt-0.5">
          <form onSubmit={handleSearch} className="relative w-full">
            <input
              type="text"
              placeholder="Search genuine medicines, brands, generics..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-full py-2 pl-9 pr-20 text-xs sm:text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 focus:bg-white transition-all"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 sm:top-3" />
            <button
              type="submit"
              className="absolute right-1 top-1 bottom-1 bg-teal-600 hover:bg-teal-700 text-white px-3 sm:px-4 rounded-full text-xs font-semibold shadow-xs transition-colors"
            >
              Search
            </button>
          </form>
        </div>

        {/* Mobile / Tablet Menu Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-slate-200/90 px-4 py-4 space-y-3 shadow-lg animate-fade-in">
            {/* Quick Navigation Links */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Link
                to="/shop"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 p-2.5 rounded-lg hover:bg-teal-50 hover:text-teal-700 transition-colors"
              >
                <ShoppingBag className="w-4 h-4 text-teal-600" />
                <span>Browse Shop</span>
              </Link>
              <Link
                to="/prescriptions"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 p-2.5 rounded-lg hover:bg-teal-50 hover:text-teal-700 transition-colors"
              >
                <FileText className="w-4 h-4 text-teal-600" />
                <span>Upload Prescription (Rx)</span>
              </Link>
              <Link
                to="/orders"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 p-2.5 rounded-lg hover:bg-teal-50 hover:text-teal-700 transition-colors"
              >
                <Clock className="w-4 h-4 text-teal-600" />
                <span>Track Orders</span>
              </Link>
              <Link
                to="/support"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2.5 text-sm font-semibold text-slate-800 p-2.5 rounded-lg hover:bg-teal-50 hover:text-teal-700 transition-colors"
              >
                <Phone className="w-4 h-4 text-teal-600" />
                <span>Support & Help Center</span>
              </Link>
            </div>

            {/* Auth Actions in Drawer */}
            <div className="border-t border-slate-100 pt-3">
              {isAuthenticated ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-lg">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-xs shrink-0">
                        {user?.name?.charAt(0).toUpperCase() || 'U'}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 truncate">{user?.name}</p>
                        <p className="text-[10px] text-slate-500 capitalize">{user?.role || 'Customer'}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        logout();
                        setMobileMenuOpen(false);
                        navigate('/');
                      }}
                      className="text-xs font-semibold text-rose-600 hover:text-rose-700 flex items-center gap-1 px-2.5 py-1.5 rounded hover:bg-rose-50 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Sign Out
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <Link
                      to="/profile"
                      onClick={() => setMobileMenuOpen(false)}
                      className="p-2.5 rounded-lg bg-slate-50 text-slate-700 hover:bg-teal-50 hover:text-teal-700 text-center font-medium transition-colors"
                    >
                      My Profile
                    </Link>
                    <Link
                      to="/invoices"
                      onClick={() => setMobileMenuOpen(false)}
                      className="p-2.5 rounded-lg bg-slate-50 text-slate-700 hover:bg-teal-50 hover:text-teal-700 text-center font-medium transition-colors"
                    >
                      Tax Invoices
                    </Link>
                    <Link
                      to="/reviews"
                      onClick={() => setMobileMenuOpen(false)}
                      className="p-2.5 rounded-lg bg-slate-50 text-slate-700 hover:bg-teal-50 hover:text-teal-700 text-center font-medium transition-colors"
                    >
                      My Reviews
                    </Link>
                    <Link
                      to="/cart"
                      onClick={() => setMobileMenuOpen(false)}
                      className="p-2.5 rounded-lg bg-slate-50 text-slate-700 hover:bg-teal-50 hover:text-teal-700 text-center font-medium transition-colors"
                    >
                      View Cart ({cart?.itemCount || 0})
                    </Link>
                    {isStoreAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setMobileMenuOpen(false)}
                        className="col-span-2 p-2.5 rounded-lg bg-teal-50 text-teal-700 text-center font-semibold hover:bg-teal-100 transition-colors"
                      >
                        Store Admin Portal →
                      </Link>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 pt-1">
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 py-2.5 text-center text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex-1 py-2.5 text-center text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg shadow-sm transition-colors"
                  >
                    Register
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Page Content */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 text-xs border-t border-slate-800 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center text-white font-bold text-base">
                M+
              </div>
              <span className="text-xl font-bold text-white tracking-tight">{storeSettings?.storeName || 'Adhar Generic Medicine Store'}</span>
            </div>
            <p className="text-slate-400 text-xs leading-relaxed mb-4">
              Authorized physical medical store and certified online pharmacy dispensing verified medicines with doorstep home delivery.
            </p>
            <div className="space-y-1.5 text-[11px] text-slate-400">
              {storeSettings?.drugLicenseNumber && <p><strong>Drug License:</strong> {storeSettings.drugLicenseNumber}</p>}
              {storeSettings?.gstin && <p><strong>GSTIN:</strong> {storeSettings.gstin}</p>}
            </div>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Quick Links</h4>
            <ul className="space-y-2">
              <li><Link to="/shop" className="hover:text-teal-400 transition-colors">Browse Medicines</Link></li>
              <li><Link to="/prescriptions" className="hover:text-teal-400 transition-colors">Prescription Upload</Link></li>
              <li><Link to="/orders" className="hover:text-teal-400 transition-colors">My Order History</Link></li>
              <li><Link to="/invoices" className="hover:text-teal-400 transition-colors">Tax Invoices</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Customer Support</h4>
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <span>{[storeSettings?.address?.street, storeSettings?.address?.city, storeSettings?.address?.state, storeSettings?.address?.postalCode].filter(Boolean).join(', ') || 'Store address loading'}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-teal-400 shrink-0" />
                <span>{storeSettings?.phone || 'Store phone loading'}</span>
              </li>
              <li>
                <Link to="/support" className="hover:text-teal-400 transition-colors">Help & FAQ Center</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-semibold text-sm mb-3">Pharmacy Disclaimer</h4>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Prescription medicines (Schedule H/H1/X) are strictly dispensed only after review and approval of a valid registered medical practitioner prescription by our licensed pharmacists.
            </p>
            <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-500">
              © {new Date().getFullYear()} {storeSettings?.legalName || storeSettings?.storeName || 'Adhar Generic Medicine Store'}. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
