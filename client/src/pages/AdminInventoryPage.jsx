import React, { useState, useEffect } from 'react';
import {
  Boxes,
  AlertTriangle,
  History,
  Plus,
  SlidersHorizontal,
  Search,
  CheckCircle2,
  Calendar,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminInventoryPage = () => {
  const [activeTab, setActiveTab] = useState('batches'); // 'batches' | 'near-expiry' | 'low-stock' | 'transactions'
  const [batches, setBatches] = useState([]);
  const [nearExpiry, setNearExpiry] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Expiry days filter
  const [expiryDays, setExpiryDays] = useState('60');

  // Manual Stock Adjustment Modal
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [newQuantity, setNewQuantity] = useState(0);
  const [adjustReason, setAdjustReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchTabContent = async () => {
    try {
      setLoading(true);
      if (activeTab === 'batches') {
        const res = await api.get('/inventory/batches?limit=50');
        if (res.data?.success) setBatches(res.data.batches);
      } else if (activeTab === 'near-expiry') {
        const res = await api.get(`/inventory/near-expiry?days=${expiryDays}`);
        if (res.data?.success) setNearExpiry(res.data.batches);
      } else if (activeTab === 'low-stock') {
        const res = await api.get('/inventory/low-stock');
        if (res.data?.success) setLowStock(res.data.medicines);
      } else if (activeTab === 'transactions') {
        const res = await api.get('/inventory/transactions?limit=50');
        if (res.data?.success) setTransactions(res.data.transactions);
      }
    } catch (err) {
      console.error('Failed to load inventory data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTabContent();
  }, [activeTab, expiryDays]);

  const handleOpenAdjust = (batch) => {
    setSelectedBatch(batch);
    setNewQuantity(batch.currentQuantity);
    setAdjustReason('');
    setAdjustModalOpen(true);
  };

  const handleSaveAdjustment = async (e) => {
    e.preventDefault();
    if (!adjustReason || adjustReason.trim().length < 5) {
      alert('A detailed adjustment reason (at least 5 characters) is mandatory.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post('/inventory/adjustments', {
        batchId: selectedBatch._id,
        newQuantity: parseInt(newQuantity, 10),
        reason: adjustReason.trim(),
      });

      if (res.data?.success) {
        setMsg(`Stock for batch ${selectedBatch.batchNumber} updated to ${newQuantity} units.`);
        setAdjustModalOpen(false);
        fetchTabContent();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to adjust stock.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Inventory & FEFO Batch Ledger</h1>
          <p className="text-xs text-slate-500 mt-1">
            Track batch expiration, current physical stock, FEFO rotation, and append-only stock movement logs
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex gap-2 bg-white p-1 rounded-xl border border-slate-200 text-xs">
          <button
            onClick={() => setActiveTab('batches')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              activeTab === 'batches' ? 'bg-teal-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            All Batches
          </button>
          <button
            onClick={() => setActiveTab('near-expiry')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              activeTab === 'near-expiry' ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Near Expiry Alerts
          </button>
          <button
            onClick={() => setActiveTab('low-stock')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              activeTab === 'low-stock' ? 'bg-rose-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Low Stock Alerts
          </button>
          <button
            onClick={() => setActiveTab('transactions')}
            className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
              activeTab === 'transactions' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Audit Movement Ledger
          </button>
        </div>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      {/* Tab 1: All Batches */}
      {activeTab === 'batches' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {loading ? (
            <LoadingSpinner text="Loading inventory batches..." />
          ) : batches.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              No inventory batches recorded yet. Receive stock from suppliers to generate batches.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="p-4">Batch #</th>
                    <th className="p-4">Medicine Name</th>
                    <th className="p-4">Supplier</th>
                    <th className="p-4">Expiry Date (FEFO)</th>
                    <th className="p-4">Stock Quantity</th>
                    <th className="p-4">Cost / Sell Rate</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.map((b) => (
                    <tr key={b._id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 font-mono font-bold text-slate-900">{b.batchNumber}</td>
                      <td className="p-4">
                        <span className="font-bold text-slate-800 block">{b.medicine?.name}</span>
                        <span className="text-[10px] text-slate-400">SKU: {b.medicine?.sku}</span>
                      </td>
                      <td className="p-4 text-slate-600">{b.supplier?.name || 'N/A'}</td>
                      <td className="p-4">
                        <span className={`font-semibold ${new Date(b.expiryDate) <= new Date() ? 'text-rose-600' : 'text-slate-800'}`}>
                          {new Date(b.expiryDate).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                        </span>
                        {new Date(b.expiryDate) <= new Date() && (
                          <span className="block text-[10px] text-rose-500 font-bold uppercase">Expired</span>
                        )}
                      </td>
                      <td className="p-4">
                        <span className="font-extrabold text-slate-900 text-sm">{b.currentQuantity}</span>
                        <span className="text-[10px] text-slate-400 block font-normal">rcvd: {b.receivedQuantity}</span>
                      </td>
                      <td className="p-4 text-slate-600">
                        <span>Cost: ₹{(b.purchaseCostMinor / 100).toFixed(2)}</span>
                        <span className="block font-semibold text-slate-900">Sell: ₹{(b.sellingPriceMinor / 100).toFixed(2)}</span>
                      </td>
                      <td className="p-4">
                        <Badge color={b.status === 'ACTIVE' ? 'emerald' : b.status === 'DEPLETED' ? 'slate' : 'rose'} size="xs">
                          {b.status}
                        </Badge>
                      </td>
                      <td className="p-4 text-right">
                        <Button
                          onClick={() => handleOpenAdjust(b)}
                          variant="outline"
                          size="sm"
                        >
                          Adjust Stock
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Near Expiry Alerts */}
      {activeTab === 'near-expiry' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700">Filter Expiration Window:</span>
            {['30', '60', '90'].map((d) => (
              <button
                key={d}
                onClick={() => setExpiryDays(d)}
                className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                  expiryDays === d ? 'bg-amber-600 text-white border-amber-600' : 'bg-white text-slate-700 border-slate-200'
                }`}
              >
                Within {d} Days
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
            {loading ? (
              <LoadingSpinner text="Evaluating near-expiry batches..." />
            ) : nearExpiry.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs">
                No active batches expiring within {expiryDays} days. FEFO rotation healthy.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="p-4">Batch Number</th>
                      <th className="p-4">Medicine</th>
                      <th className="p-4">Expiry Date</th>
                      <th className="p-4">Remaining Units</th>
                      <th className="p-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {nearExpiry.map((b) => (
                      <tr key={b._id} className="hover:bg-amber-50/30 transition-colors">
                        <td className="p-4 font-mono font-bold text-amber-900">{b.batchNumber}</td>
                        <td className="p-4">
                          <span className="font-bold text-slate-900 block">{b.medicine?.name}</span>
                          <span className="text-[10px] text-slate-400">{b.medicine?.strength}</span>
                        </td>
                        <td className="p-4 font-bold text-amber-700">
                          {new Date(b.expiryDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="p-4 font-extrabold text-slate-900">{b.currentQuantity} units</td>
                        <td className="p-4 text-right">
                          <Button onClick={() => handleOpenAdjust(b)} variant="outline" size="sm">
                            Adjust / Dispose
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Low Stock Alerts */}
      {activeTab === 'low-stock' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {loading ? (
            <LoadingSpinner text="Computing low stock..." />
          ) : lowStock.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              All active medicines are above their reorder thresholds.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="p-4">Medicine</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Current Stock</th>
                    <th className="p-4">Reorder Threshold</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {lowStock.map((med) => (
                    <tr key={med._id} className="hover:bg-rose-50/30 transition-colors">
                      <td className="p-4">
                        <span className="font-bold text-slate-900 block">{med.name}</span>
                        <span className="text-[10px] text-slate-400">SKU: {med.sku}</span>
                      </td>
                      <td className="p-4 text-slate-600">{med.category?.name || 'General'}</td>
                      <td className="p-4">
                        <span className="font-black text-rose-600 text-sm">{med.totalStockQuantity} units</span>
                      </td>
                      <td className="p-4 font-semibold text-slate-500">{med.lowStockThreshold} units</td>
                      <td className="p-4 text-right">
                        <Link
                          to="/admin/stock-receipts"
                          className="px-3 py-1.5 rounded-lg bg-teal-600 text-white font-semibold text-xs hover:bg-teal-700 transition-colors"
                        >
                          Receive Stock
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Append-Only Transaction Ledger */}
      {activeTab === 'transactions' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          {loading ? (
            <LoadingSpinner text="Loading movement ledger..." />
          ) : transactions.length === 0 ? (
            <div className="p-12 text-center text-slate-400 text-xs">
              No inventory movements recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="p-4">Timestamp</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Reference</th>
                    <th className="p-4">Medicine & Batch</th>
                    <th className="p-4">Change</th>
                    <th className="p-4">Balance After</th>
                    <th className="p-4">Actor & Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {transactions.map((tx) => (
                    <tr key={tx._id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-4 text-slate-500 text-[11px]">
                        {new Date(tx.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          tx.quantityChange > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-800'
                        }`}>
                          {tx.transactionType}
                        </span>
                      </td>
                      <td className="p-4 text-slate-700 font-semibold">{tx.referenceId}</td>
                      <td className="p-4 font-sans">
                        <span className="font-bold text-slate-900 block">{tx.medicine?.name}</span>
                        <span className="text-[10px] font-mono text-slate-400">Batch: {tx.batchNumber}</span>
                      </td>
                      <td className="p-4 font-bold text-sm">
                        <span className={tx.quantityChange > 0 ? 'text-emerald-600' : 'text-slate-800'}>
                          {tx.quantityChange > 0 ? `+${tx.quantityChange}` : tx.quantityChange}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-slate-900">{tx.balanceAfter}</td>
                      <td className="p-4 font-sans text-slate-600 text-[11px]">
                        <span className="font-semibold block">{tx.actor?.name || 'System'}</span>
                        <span className="text-slate-500">{tx.reason}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Manual Stock Adjustment Modal */}
      <Modal
        isOpen={adjustModalOpen}
        onClose={() => setAdjustModalOpen(false)}
        title={`Adjust Stock for Batch ${selectedBatch?.batchNumber}`}
      >
        <form onSubmit={handleSaveAdjustment} className="space-y-4 text-xs">
          <div className="p-3 bg-slate-50 rounded-xl space-y-1">
            <p><strong>Medicine:</strong> {selectedBatch?.medicine?.name}</p>
            <p><strong>Current Units in Batch:</strong> {selectedBatch?.currentQuantity}</p>
            <p><strong>Expiry Date:</strong> {selectedBatch?.expiryDate && new Date(selectedBatch.expiryDate).toLocaleDateString()}</p>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">New Verified Physical Count *</label>
            <input
              type="number"
              min="0"
              required
              value={newQuantity}
              onChange={(e) => setNewQuantity(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-bold text-sm"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Mandatory Justification Reason * (Min 5 characters)
            </label>
            <textarea
              required
              rows={3}
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="e.g. Physical inventory audit recount, Broken ampoule disposal, Supplier reconciliation..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button onClick={() => setAdjustModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Apply & Record Ledger
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
