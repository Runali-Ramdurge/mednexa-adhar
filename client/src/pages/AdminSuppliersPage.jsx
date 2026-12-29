import React, { useState, useEffect } from 'react';
import { Truck, Plus, Edit2, Phone, Mail, MapPin, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminSuppliersPage = () => {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSup, setEditingSup] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    gstin: '',
    drugLicenseNumber: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchSuppliers = async () => {
    try {
      setLoading(true);
      const res = await api.get('/suppliers');
      if (res.data?.success) setSuppliers(res.data.suppliers);
    } catch (err) {
      console.error('Failed to load suppliers', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
  }, []);

  const handleOpenModal = (sup = null) => {
    if (sup) {
      setEditingSup(sup);
      setFormData({
        name: sup.name,
        contactPerson: sup.contactPerson || '',
        email: sup.email || '',
        phone: sup.phone,
        address: sup.address || '',
        gstin: sup.gstin || '',
        drugLicenseNumber: sup.drugLicenseNumber || '',
      });
    } else {
      setEditingSup(null);
      setFormData({
        name: '',
        contactPerson: '',
        email: '',
        phone: '',
        address: '',
        gstin: '',
        drugLicenseNumber: '',
      });
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      if (editingSup) {
        await api.put(`/suppliers/${editingSup._id}`, formData);
        setMsg('Supplier details updated.');
      } else {
        await api.post('/suppliers', formData);
        setMsg('Supplier registered successfully.');
      }
      setModalOpen(false);
      fetchSuppliers();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save supplier.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Pharmaceutical Suppliers</h1>
          <p className="text-xs text-slate-500 mt-1">Manage certified distributors, contact info, GSTIN, and drug license details</p>
        </div>

        <Button onClick={() => handleOpenModal()} variant="primary" size="sm" icon={Plus}>
          Add Supplier
        </Button>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Loading suppliers..." />
        ) : (
          <div className="divide-y divide-slate-100">
            {suppliers.map((s) => (
              <div key={s._id} className="p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50 transition-colors text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{s.name}</span>
                    {s.contactPerson && (
                      <span className="text-slate-500">• Contact: {s.contactPerson}</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-slate-500 text-[11px]">
                    <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-slate-400" /> {s.phone}</span>
                    {s.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-slate-400" /> {s.email}</span>}
                    {s.gstin && <span>GSTIN: {s.gstin}</span>}
                    {s.drugLicenseNumber && <span>D.L.: {s.drugLicenseNumber}</span>}
                  </div>
                  {s.address && <p className="text-slate-400 text-[10px] mt-0.5">{s.address}</p>}
                </div>

                <Button onClick={() => handleOpenModal(s)} variant="outline" size="sm" icon={Edit2}>
                  Edit
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSup ? 'Edit Supplier' : 'Register New Supplier'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Company / Distributor Name *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Contact Person</label>
              <input
                type="text"
                value={formData.contactPerson}
                onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="tel"
                required
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">GSTIN</label>
              <input
                type="text"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Drug License Number</label>
            <input
              type="text"
              value={formData.drugLicenseNumber}
              onChange={(e) => setFormData({ ...formData, drugLicenseNumber: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Warehouse Address</label>
            <textarea
              rows={2}
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button onClick={() => setModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              {editingSup ? 'Save Changes' : 'Register Supplier'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
