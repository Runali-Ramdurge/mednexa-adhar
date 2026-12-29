import React, { useState, useEffect } from 'react';
import { BarChart3, Calendar, Filter, Printer, Download } from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminReportsPage = () => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = async () => {
    try {
      setLoading(true);
      const query = new URLSearchParams();
      if (startDate) query.set('startDate', startDate);
      if (endDate) query.set('endDate', endDate);

      const res = await api.get(`/dashboard/reports/sales?${query.toString()}`);
      if (res.data?.success) setReport(res.data.report);
    } catch (err) {
      console.error('Failed to load sales report', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchReport();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Financial & Sales Analytics Reports</h1>
          <p className="text-xs text-slate-500 mt-1">Audit verified paid revenue filtered by arbitrary historical date intervals</p>
        </div>

        <form onSubmit={handleFilter} className="flex flex-wrap items-center gap-3 bg-white p-2 rounded-xl border border-slate-200 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded p-1.5 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-medium">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="bg-slate-50 border border-slate-200 rounded p-1.5 text-xs"
            />
          </div>

          <Button type="submit" variant="primary" size="sm">
            Filter
          </Button>

          {(startDate || endDate) && (
            <button
              type="button"
              onClick={() => {
                setStartDate('');
                setEndDate('');
              }}
              className="text-[11px] font-semibold text-rose-600 hover:underline px-2"
            >
              Reset
            </button>
          )}
        </form>
      </div>

      {loading ? (
        <LoadingSpinner text="Aggregating sales report..." />
      ) : (
        <div className="space-y-6">
          {/* Summary Metric Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-700">Counter POS Sales</span>
              <span className="text-3xl font-black text-slate-900 block">
                ₹{report?.posSalesTotalFormatted || '0.00'}
              </span>
              <p className="text-xs text-slate-400">{report?.posSalesCount || 0} counter sales</p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-700">Online Store Orders</span>
              <span className="text-3xl font-black text-slate-900 block">
                ₹{report?.onlineOrdersTotalFormatted || '0.00'}
              </span>
              <p className="text-xs text-slate-400">{report?.onlineOrdersCount || 0} online orders paid</p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs space-y-1">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">Total Combined Revenue</span>
              <span className="text-3xl font-black text-teal-800 block">
                ₹{report?.combinedTotalFormatted || '0.00'}
              </span>
              <p className="text-xs text-slate-400">{(report?.posSalesCount || 0) + (report?.onlineOrdersCount || 0)} total paid transactions</p>
            </div>
          </div>

          {/* POS Sales Table */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-6 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3">
              Counter POS Sales Breakdown ({report?.posSales?.length || 0})
            </h3>
            {report?.posSales?.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No POS sales in selected range.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold font-sans">
                    <tr>
                      <th className="p-3">Sale #</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Method</th>
                      <th className="p-3">Amount</th>
                      <th className="p-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report?.posSales?.map((s) => (
                      <tr key={s._id}>
                        <td className="p-3 font-bold text-teal-700">{s.saleNumber}</td>
                        <td className="p-3 font-sans">{s.customerName}</td>
                        <td className="p-3 font-sans font-semibold">{s.paymentMethod}</td>
                        <td className="p-3 font-bold text-slate-900">₹{(s.totalAmountMinor / 100).toFixed(2)}</td>
                        <td className="p-3 text-slate-400 text-[11px]">
                          {new Date(s.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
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
    </div>
  );
};
