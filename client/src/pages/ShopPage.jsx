import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  ShoppingBag,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { MedicineVisual } from '../components/common/MedicineVisual';

export const ShopPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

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

  // Query parameters state
  const search = searchParams.get('search') || '';
  const selectedCategory = searchParams.get('category') || '';
  const prescriptionRequired = searchParams.get('rx') || '';
  const inStock = searchParams.get('inStock') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = parseInt(searchParams.get('page') || '1', 10);

  const [searchInput, setSearchInput] = useState(search);

  useEffect(() => {
    // Fetch categories
    api.get('/categories').then((res) => {
      if (res.data?.success) setCategories(res.data.categories);
    });
  }, []);

  useEffect(() => {
    const fetchMedicines = async () => {
      try {
        setLoading(true);
        const query = new URLSearchParams();
        if (search) query.set('search', search);
        if (selectedCategory) query.set('category', selectedCategory);
        if (prescriptionRequired) query.set('prescriptionRequired', prescriptionRequired);
        if (inStock) query.set('inStock', inStock);
        if (sort) query.set('sort', sort);
        query.set('page', page);
        query.set('limit', '12');

        const res = await api.get(`/medicines?${query.toString()}`);
        if (res.data?.success) {
          setMedicines(res.data.medicines);
          setTotalPages(res.data.pages || 1);
          setTotalCount(res.data.total || 0);
        }
      } catch (err) {
        console.error('Failed to load medicines catalog', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMedicines();
  }, [search, selectedCategory, prescriptionRequired, inStock, sort, page]);

  const updateParam = (key, value) => {
    const nextParams = new URLSearchParams(searchParams);
    if (value) {
      nextParams.set(key, value);
    } else {
      nextParams.delete(key);
    }
    nextParams.set('page', '1'); // reset page on filter change
    setSearchParams(nextParams);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    updateParam('search', searchInput.trim());
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 page-enter">
      {/* Top Banner & Search */}
      <div className="surface-card p-6 flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Medicine Catalogue</h1>
          <p className="text-xs text-slate-500 mt-1">
            Displaying {totalCount} genuine pharmaceutical products
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex w-full md:w-96 relative">
          <input
            type="text"
            placeholder="Search medicine, salt, brand..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-full py-2 pl-10 pr-20 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
          <button
            type="submit"
            className="absolute right-1 top-1 bottom-1 bg-teal-600 hover:bg-teal-700 text-white px-3 rounded-full text-xs font-semibold"
          >
            Find
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Filters Sidebar */}
        <div className="surface-card p-6 space-y-6 h-fit">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-teal-600" /> Filters
            </span>
            {(selectedCategory || prescriptionRequired || inStock || search) && (
              <button
                onClick={() => setSearchParams({})}
                className="text-[11px] font-semibold text-rose-600 hover:underline"
              >
                Clear All
              </button>
            )}
          </div>

          {/* Category Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => updateParam('category', e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:border-teal-500"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Prescription Requirement */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Prescription Type
            </label>
            <div className="space-y-1.5 text-xs text-slate-600">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="rx"
                  checked={prescriptionRequired === ''}
                  onChange={() => updateParam('rx', '')}
                  className="text-teal-600"
                />
                <span>All Medicines</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="rx"
                  checked={prescriptionRequired === 'false'}
                  onChange={() => updateParam('rx', 'false')}
                  className="text-teal-600"
                />
                <span>Over-the-Counter (No Rx)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="rx"
                  checked={prescriptionRequired === 'true'}
                  onChange={() => updateParam('rx', 'true')}
                  className="text-teal-600"
                />
                <span>Prescription Required (Rx)</span>
              </label>
            </div>
          </div>

          {/* Availability Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Availability
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600">
              <input
                type="checkbox"
                checked={inStock === 'true'}
                onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : '')}
                className="rounded text-teal-600 focus:ring-teal-500"
              />
              <span>In Stock Only</span>
            </label>
          </div>

          {/* Sort Selection */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Sort By
            </label>
            <select
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:border-teal-500"
            >
              <option value="newest">Newest Arrivals</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </select>
          </div>
        </div>

        {/* Medicines Catalog Grid */}
        <div className="lg:col-span-3 space-y-6">
          {loading ? (
            <LoadingSpinner text="Searching catalogue..." />
          ) : medicines.length === 0 ? (
            <EmptyState
              title="No medicines match your search"
              description="Try adjusting your filter options or search for a generic salt name."
              actionLabel="View All Medicines"
              onAction={() => setSearchParams({})}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {medicines.map((med) => (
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

                    <div className="text-[11px] text-slate-400">
                      <span>Mfr: {med.manufacturer || 'Not provided'}</span>
                      {med.catalogStatus === 'REFERENCE_ONLY' && <span className="text-amber-600 block">Reference only</span>}
                    </div>
                  </div>

                  <div className="pt-4 mt-4 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Price (INR)</span>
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
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 pt-6">
              <button
                disabled={page <= 1}
                onClick={() => updateParam('page', String(page - 1))}
                className="p-2 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs text-slate-600 font-medium px-3">
                Page {page} of {totalPages}
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => updateParam('page', String(page + 1))}
                className="p-2 border border-slate-200 rounded-lg text-slate-600 disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
