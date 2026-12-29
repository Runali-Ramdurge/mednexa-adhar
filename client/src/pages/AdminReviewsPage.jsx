import React, { useState, useEffect } from 'react';
import { Star, CheckCircle2, XCircle, AlertCircle, MessageSquare } from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminReviewsPage = () => {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [msg, setMsg] = useState('');

  const fetchReviews = async () => {
    try {
      setLoading(true);
      const query = statusFilter ? `?status=${statusFilter}` : '';
      const res = await api.get(`/reviews/admin${query}`);
      if (res.data?.success) setReviews(res.data.reviews);
    } catch (err) {
      console.error('Failed to load reviews', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [statusFilter]);

  const handleModerate = async (id, status) => {
    try {
      const res = await api.patch(`/reviews/${id}/moderate`, { status });
      if (res.data?.success) {
        setMsg(`Review status updated to ${status}.`);
        fetchReviews();
      }
    } catch (err) {
      alert('Failed to moderate review.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Customer Feedback Moderation</h1>
          <p className="text-xs text-slate-500 mt-1">Audit customer ratings and reviews submitted for delivered purchases</p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-white border border-slate-200 rounded-lg p-2 text-xs font-medium focus:outline-none focus:border-teal-500"
        >
          <option value="">All Feedback</option>
          <option value="APPROVED">Approved Only</option>
          <option value="PENDING">Pending Only</option>
          <option value="REJECTED">Rejected Only</option>
        </select>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Loading reviews..." />
        ) : reviews.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs">
            No customer feedback records found.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reviews.map((rev) => (
              <div key={rev._id} className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs">
                <div className="space-y-1 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">{rev.medicine?.name}</span>
                    <Badge color={rev.status === 'APPROVED' ? 'emerald' : rev.status === 'REJECTED' ? 'rose' : 'amber'} size="xs">
                      {rev.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-slate-500">
                    <div className="flex items-center text-amber-400">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-400' : 'text-slate-200'}`} />
                      ))}
                    </div>
                    <span>• By {rev.customer?.name} ({rev.customer?.email})</span>
                  </div>
                  {rev.title && <h5 className="font-semibold text-slate-800">{rev.title}</h5>}
                  <p className="text-slate-600 leading-relaxed">{rev.comment}</p>
                </div>

                <div className="flex items-center gap-2">
                  {rev.status !== 'APPROVED' && (
                    <Button
                      onClick={() => handleModerate(rev._id, 'APPROVED')}
                      variant="primary"
                      size="sm"
                      icon={CheckCircle2}
                    >
                      Approve
                    </Button>
                  )}
                  {rev.status !== 'REJECTED' && (
                    <Button
                      onClick={() => handleModerate(rev._id, 'REJECTED')}
                      variant="danger"
                      size="sm"
                      icon={XCircle}
                    >
                      Reject
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
