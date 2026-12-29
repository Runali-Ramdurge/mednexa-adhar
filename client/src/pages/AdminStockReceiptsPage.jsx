import React, { useState, useEffect } from 'react';
import { ClipboardList, Plus, Trash2, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminStockReceiptsPage = () => {
  const [receipts, setReceipts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);

  // New stock receipt modal
  const [modalOpen, setModalOpen] = useState(false);
  const [supplierId, setSupplierId] = useState('');
  const [supplierInvoiceNumber, setSupplierInvoiceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([
    {
      medicineId: '',
      batchNumber: '',
      expiryDate: '',
      receivedQuantity: 50,
      purchaseCostRupees: '',
      sellingPriceRupees: '',
    },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [rcpRes, supRes, medRes] = await Promise.all([
        api.get('/stock-receipts?limit=50'),
        api.get('/suppliers'),
        api.get('/medicines?limit=100'),
      ]);

      if (rcpRes.data?.success) setReceipts(rcpRes.data.receipts);
      if (supRes.data?.success) setSuppliers(supRes.data.suppliers);
      if (medRes.data?.success) setMedicines(medRes.data.medicines);
    } catch (err) {
      console.error('Failed to load stock receipts', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleAddItemRow = () => {
    setItems([
      ...items,
      {
        medicineId: '',
        batchNumber: '',
        expiryDate: '',
        receivedQuantity: 50,
        purchaseCostRupees: '',
        sellingPriceRupees: '',
      },
    ]);
  };

  const handleRemoveRow = (idx) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  const handleItemChange = (idx, field, value) => {
    const updated = [...items];
    updated[idx][field] = value;

    // Auto-fill price estimates if medicine chosen
    if (field === 'medicineId') {
      const med = medicines.find((m) => m._id === value);
      if (med) {
        updated[idx].purchaseCostRupees = (med.purchaseCostMinor / 100).toFixed(2);
        updated[idx].sellingPriceRupees = (med.sellingPriceMinor / 100).toFixed(2);
      }
    }
    setItems(updated);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setMsg('');

    if (!supplierId || items.length === 0) {
      setErrorMsg('Supplier and at least one item are required.');
      return;
    }

    // Validate future expiry
    for (const itm of items) {
      if (new Date(itm.expiryDate) <= new Date()) {
        setErrorMsg(`Batch ${itm.batchNumber} has an expiry date in the past. Must be in the future.`);
        return;
      }
    }

    try {
      setSubmitting(true);
      const payload = {
        supplierId,
        supplierInvoiceNumber,
        notes,
        items: items.map((i) => ({
          medicineId: i.medicineId,
          batchNumber: i.batchNumber.toUpperCase().trim(),
          expiryDate: i.expiryDate,
          receivedQuantity: parseInt(i.receivedQuantity, 10),
          purchaseCostMinor: Math.round(Number(i.purchaseCostRupees) * 100),
          sellingPriceMinor: Math.round(Number(i.sellingPriceRupees) * 100),
        })),
      };

      const res = await api.post('/stock-receipts', payload);
      if (res.data?.success) {
        setMsg(`Stock Receipt ${res.data.stockReceipt.receiptNumber} generated and batches updated.`);
        setModalOpen(false);
        fetchData();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to create stock receipt.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Stock Receipts (Supplier Intake)</h1>
          <p className="text-xs text-slate-500 mt-1">
            Receive and record newly procured medicine batches into the inventory ledger
          </p>
        </div>

        <Button
          onClick={() => {
            setErrorMsg('');
            setSupplierId(suppliers[0]?._id || '');
            setSupplierInvoiceNumber('');
            setNotes('');
            setModalOpen(true);
          }}
          variant="primary"
          size="sm"
          icon={Plus}
        >
          Receive Stock from Supplier
        </Button>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      {/* Stock Receipts Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Loading stock receipts..." />
        ) : receipts.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No stock receipts recorded yet. Click above to receive inventory from suppliers.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="p-4">Receipt #</th>
                  <th className="p-4">Supplier</th>
                  <th className="p-4">Supplier Invoice</th>
                  <th className="p-4">Items Count</th>
                  <th className="p-4">Total Procurement Cost</th>
                  <th className="p-4">Received On</th>
                  <th className="p-4">Receiver</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {receipts.map((rcp) => (
                  <tr key={rcp._id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 font-bold text-teal-700">{rcp.receiptNumber}</td>
                    <td className="p-4 font-sans font-semibold text-slate-800">{rcp.supplier?.name}</td>
                    <td className="p-4 text-slate-500">{rcp.supplierInvoiceNumber || 'N/A'}</td>
                    <td className="p-4 font-sans">{rcp.items?.length || 0} batches</td>
                    <td className="p-4 font-extrabold text-slate-900">
                      ₹{(rcp.totalAmountMinor / 100).toFixed(2)}
                    </td>
                    <td className="p-4 text-slate-500 text-[11px]">
                      {new Date(rcp.receivedDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="p-4 font-sans text-slate-600">{rcp.receivedBy?.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock Receipt Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Receive Inventory from Supplier"
        maxWidth="max-w-4xl"
      >
        <form onSubmit={handleSubmit} className="space-y-5 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Select Supplier *</label>
              <select
                required
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 font-medium"
              >
                <option value="">Select Supplier</option>
                {suppliers.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.phone})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Supplier Invoice Number</label>
              <input
                type="text"
                placeholder="e.g. APEX-INV-9921"
                value={supplierInvoiceNumber}
                onChange={(e) => setSupplierInvoiceNumber(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2"
              />
            </div>
          </div>

          {/* Dynamic Lines */}
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                Received Batches ({items.length})
              </h4>
              <button
                type="button"
                onClick={handleAddItemRow}
                className="text-teal-600 font-bold hover:underline flex items-center gap-1 text-[11px]"
              >
                <Plus className="w-3.5 h-3.5" /> Add Another Product
              </button>
            </div>

            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {items.map((row, idx) => (
                <div
                  key={idx}
                  className="p-3 bg-slate-50 rounded-xl border border-slate-200 grid grid-cols-12 gap-3 items-end"
                >
                  <div className="col-span-4">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Medicine *</label>
                    <select
                      required
                      value={row.medicineId}
                      onChange={(e) => handleItemChange(idx, 'medicineId', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs"
                    >
                      <option value="">Select Medicine</option>
                      {medicines.map((m) => (
                        <option key={m._id} value={m._id}>
                          {m.name} ({m.strength})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Batch # *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. B2601"
                      value={row.batchNumber}
                      onChange={(e) => handleItemChange(idx, 'batchNumber', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 uppercase font-mono text-xs"
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Expiry Date *</label>
                    <input
                      type="date"
                      required
                      value={row.expiryDate}
                      onChange={(e) => handleItemChange(idx, 'expiryDate', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs"
                    />
                  </div>

                  <div className="col-span-1">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Qty *</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={row.receivedQuantity}
                      onChange={(e) => handleItemChange(idx, 'receivedQuantity', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 font-bold text-xs"
                    />
                  </div>

                  <div className="col-span-1">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Cost (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={row.purchaseCostRupees}
                      onChange={(e) => handleItemChange(idx, 'purchaseCostRupees', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs"
                    />
                  </div>

                  <div className="col-span-1">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Sell (₹)</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={row.sellingPriceRupees}
                      onChange={(e) => handleItemChange(idx, 'sellingPriceRupees', e.target.value)}
                      className="w-full bg-white border border-slate-200 rounded p-1.5 text-xs font-bold"
                    />
                  </div>

                  <div className="col-span-1 flex justify-center pb-1">
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        className="text-slate-400 hover:text-rose-500 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
            <Button onClick={() => setModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Receive Stock & Create Batches
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
