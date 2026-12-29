import React, { useState, useEffect } from 'react';
import { Receipt, Search, Printer, Calendar } from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/common/Badge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminInvoicesPage = () => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      if (search) query.set('search', search);
      if (typeFilter) query.set('invoiceType', typeFilter);
      query.set('limit', '50');

      const res = await api.get(`/invoices?${query.toString()}`);
      if (res.data?.success) setInvoices(res.data.invoices);
    } catch (err) {
      console.error('Failed to load invoices', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [typeFilter, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Retail Tax Invoices</h1>
          <p className="text-xs text-slate-500 mt-1">Official GST retail invoices for physical POS sales and online customer orders</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <input
              type="text"
              placeholder="Search invoice #, customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg py-2 pl-9 pr-3 text-xs focus:outline-none focus:border-teal-500 w-full sm:w-56"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-white border border-slate-200 rounded-lg p-2 text-xs font-medium focus:outline-none focus:border-teal-500"
          >
            <option value="">All Invoices</option>
            <option value="POS_SALE">Counter POS</option>
            <option value="ONLINE_ORDER">Online Orders</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Loading invoices..." />
        ) : invoices.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No invoices found matching current criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold font-sans">
                <tr>
                  <th className="p-4">Invoice #</th>
                  <th className="p-4">Type</th>
                  <th className="p-4">Customer Details</th>
                  <th className="p-4">Reference</th>
                  <th className="p-4">Amount (INR)</th>
                  <th className="p-4">Payment</th>
                  <th className="p-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv._id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 font-bold text-teal-700">{inv.invoiceNumber}</td>
                    <td className="p-4 font-sans">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        inv.invoiceType === 'POS_SALE' ? 'bg-teal-50 text-teal-700' : 'bg-blue-50 text-blue-700'
                      }`}>
                        {inv.invoiceType === 'POS_SALE' ? 'Counter POS' : 'Online Store'}
                      </span>
                    </td>
                    <td className="p-4 font-sans">
                      <span className="font-bold text-slate-800 block">{inv.customerDetails?.name}</span>
                      <span className="text-[11px] text-slate-400">{inv.customerDetails?.phone || 'No phone'}</span>
                    </td>
                    <td className="p-4 text-slate-600 font-semibold">{inv.referenceId}</td>
                    <td className="p-4 font-black text-slate-900 text-sm font-sans">
                      ₹{(inv.totalMinor / 100).toFixed(2)}
                    </td>
                    <td className="p-4 font-sans">
                      <Badge color={inv.paymentStatus === 'PAID' ? 'emerald' : 'slate'} size="xs">
                        {inv.paymentStatus}
                      </Badge>
                    </td>
                    <td className="p-4 text-right font-sans">
                      <a
                        href={`/api/invoices/${inv._id}/print`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
