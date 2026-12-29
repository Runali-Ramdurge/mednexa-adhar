import React, { useState, useEffect } from 'react';
import {
  Pill,
  Search,
  Plus,
  Edit2,
  Power,
  ShieldCheck,
  AlertCircle,
  Boxes,
} from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminMedicinesPage = () => {
  const [medicines, setMedicines] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    brand: '',
    genericName: '',
    category: '',
    manufacturer: '',
    strength: '',
    dosageForm: 'Tablet',
    packSize: '',
    sku: '',
    sellingPriceRupees: '',
    purchaseCostRupees: '',
    taxRatePercent: 12,
    prescriptionRequired: false,
    lowStockThreshold: 15,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const fetchMedicines = async () => {
    try {
      setLoading(true);
      const [medRes, catRes] = await Promise.all([
        api.get(`/medicines?search=${encodeURIComponent(search)}&limit=50`),
        api.get('/categories'),
      ]);

      if (medRes.data?.success) setMedicines(medRes.data.medicines);
      if (catRes.data?.success) setCategories(catRes.data.categories);
    } catch (err) {
      console.error('Failed to load medicines', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMedicines();
  }, [search]);

  const handleOpenModal = (med = null) => {
    setErrorMsg('');
    if (med) {
      setEditingMed(med);
      setFormData({
        name: med.name,
        brand: med.brand,
        genericName: med.genericName,
        category: med.category?._id || med.category || '',
        manufacturer: med.manufacturer,
        strength: med.strength,
        dosageForm: med.dosageForm,
        packSize: med.packSize,
        sku: med.sku,
        sellingPriceRupees: Number.isInteger(med.sellingPriceMinor) ? (med.sellingPriceMinor / 100).toFixed(2) : '',
        purchaseCostRupees: Number.isInteger(med.purchaseCostMinor) ? (med.purchaseCostMinor / 100).toFixed(2) : '',
        taxRatePercent: med.taxRatePercent || 12,
        prescriptionRequired: Boolean(med.prescriptionRequired),
        lowStockThreshold: med.lowStockThreshold || 15,
      });
    } else {
      setEditingMed(null);
      setFormData({
        name: '',
        brand: '',
        genericName: '',
        category: categories[0]?._id || '',
        manufacturer: '',
        strength: '',
        dosageForm: 'Tablet',
        packSize: '',
        sku: `SKU-${Date.now().toString().slice(-6)}`,
        sellingPriceRupees: '',
        purchaseCostRupees: '',
        taxRatePercent: 12,
        prescriptionRequired: false,
        lowStockThreshold: 15,
      });
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    const payload = {
      ...formData,
      sellingPriceMinor: Math.round(Number(formData.sellingPriceRupees) * 100),
      purchaseCostMinor: Math.round(Number(formData.purchaseCostRupees || 0) * 100),
    };

    try {
      setSubmitting(true);
      if (editingMed) {
        await api.put(`/medicines/${editingMed._id}`, payload);
      } else {
        await api.post('/medicines', payload);
      }
      setModalOpen(false);
      fetchMedicines();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to save medicine product.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      await api.patch(`/medicines/${id}/status`);
      fetchMedicines();
    } catch (err) {
      alert('Failed to toggle medicine status');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Medicine Catalogue Management</h1>
          <p className="text-xs text-slate-500 mt-1">Configure products, selling prices, prescription requirements, and inventory thresholds</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <input
              type="text"
              placeholder="Search catalogue..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none focus:border-teal-500 w-full sm:w-56"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          <Button onClick={() => handleOpenModal()} variant="primary" size="sm" icon={Plus}>
            Add Medicine
          </Button>
        </div>
      </div>

      {/* Medicines Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Loading catalogue..." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="p-4">Medicine & Generic</th>
                  <th className="p-4">Category</th>
                  <th className="p-4">Dosage & Pack</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Selling Price (INR)</th>
                  <th className="p-4">Status</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicines.map((med) => (
                  <tr key={med._id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{med.name}</span>
                        {med.prescriptionRequired && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-50 text-purple-700 font-semibold border border-purple-200">
                            Rx
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 block">{med.genericName}</span>
                      <span className="text-[10px] text-slate-400 block font-mono">SKU: {med.sku}</span>
                    </td>

                    <td className="p-4 text-slate-700 font-medium">
                      {med.category?.name || 'Uncategorized'}
                    </td>

                    <td className="p-4 text-slate-600">
                      <span className="block font-semibold">{med.dosageForm} ({med.strength})</span>
                      <span className="text-slate-400 text-[11px]">{med.packSize}</span>
                    </td>

                    <td className="p-4">
                      <span className={`font-bold ${med.totalStockQuantity <= med.lowStockThreshold ? 'text-rose-600' : 'text-slate-800'}`}>
                        {med.totalStockQuantity} units
                      </span>
                      {med.totalStockQuantity <= med.lowStockThreshold && (
                        <span className="block text-[10px] text-rose-500 font-semibold">Low Stock</span>
                      )}
                    </td>

                    <td className="p-4">
                      <span className="font-extrabold text-slate-900 text-sm">
                        {Number.isInteger(med.sellingPriceMinor) ? `₹${(med.sellingPriceMinor / 100).toFixed(2)}` : 'Price unavailable'}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-medium">
                        Cost: {Number.isInteger(med.purchaseCostMinor) ? `₹${(med.purchaseCostMinor / 100).toFixed(2)}` : 'Unavailable'}
                      </span>
                    </td>

                    <td className="p-4">
                      <Badge color={med.isActive ? 'emerald' : 'slate'} size="xs">
                        {med.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>

                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => handleOpenModal(med)}
                        className="p-1.5 text-slate-400 hover:text-teal-600 rounded-md"
                        title="Edit Medicine"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleToggleStatus(med._id)}
                        className={`p-1.5 rounded-md ${
                          med.isActive ? 'text-emerald-600 hover:text-rose-600' : 'text-slate-400 hover:text-emerald-600'
                        }`}
                        title={med.isActive ? 'Deactivate' : 'Activate'}
                      >
                        <Power className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Medicine Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingMed ? `Edit Medicine: ${editingMed.name}` : 'Add New Medicine to Catalogue'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Brand Medicine Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Dolo 650"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Brand Manufacturer *</label>
              <input
                type="text"
                required
                value={formData.brand}
                onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                placeholder="e.g. Micro Labs"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Generic / Salt Name *</label>
              <input
                type="text"
                required
                value={formData.genericName}
                onChange={(e) => setFormData({ ...formData, genericName: e.target.value })}
                placeholder="e.g. Paracetamol"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Category *</label>
              <select
                required
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              >
                <option value="">Select Category</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Strength *</label>
              <input
                type="text"
                required
                value={formData.strength}
                onChange={(e) => setFormData({ ...formData, strength: e.target.value })}
                placeholder="e.g. 650 mg"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Dosage Form *</label>
              <select
                value={formData.dosageForm}
                onChange={(e) => setFormData({ ...formData, dosageForm: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              >
                {['Tablet', 'Capsule', 'Syrup', 'Suspension', 'Ointment', 'Gel', 'Injection', 'Drops', 'Inhaler', 'Powder', 'Other'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Pack Size *</label>
              <input
                type="text"
                required
                value={formData.packSize}
                onChange={(e) => setFormData({ ...formData, packSize: e.target.value })}
                placeholder="e.g. 15 Tablets/Strip"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">SKU Code *</label>
              <input
                type="text"
                required
                value={formData.sku}
                onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
                placeholder="MED-DOLO-650"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-mono uppercase"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Selling Price (₹) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={formData.sellingPriceRupees}
                onChange={(e) => setFormData({ ...formData, sellingPriceRupees: e.target.value })}
                placeholder="34.50"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Purchase Cost (₹)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.purchaseCostRupees}
                onChange={(e) => setFormData({ ...formData, purchaseCostRupees: e.target.value })}
                placeholder="22.00"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">GST Tax Rate (%)</label>
              <input
                type="number"
                value={formData.taxRatePercent}
                onChange={(e) => setFormData({ ...formData, taxRatePercent: Number(e.target.value) })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Low Stock Threshold</label>
              <input
                type="number"
                value={formData.lowStockThreshold}
                onChange={(e) => setFormData({ ...formData, lowStockThreshold: Number(e.target.value) })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.prescriptionRequired}
                  onChange={(e) => setFormData({ ...formData, prescriptionRequired: e.target.checked })}
                  className="rounded text-purple-600"
                />
                <span className="font-bold text-purple-900">Rx Required</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button onClick={() => setModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              {editingMed ? 'Update Medicine' : 'Add to Catalogue'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
