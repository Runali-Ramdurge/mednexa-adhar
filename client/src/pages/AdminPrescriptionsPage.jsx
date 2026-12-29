import React, { useState, useEffect } from 'react';
import {
  FileText,
  CheckCircle2,
  XCircle,
  Eye,
  AlertCircle,
  User,
  Phone,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminPrescriptionsPage = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('PENDING_REVIEW');

  const [selectedRx, setSelectedRx] = useState(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [decision, setDecision] = useState('APPROVED');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchPrescriptions = async () => {
    try {
      setLoading(true);
      const res = await api.get(`/prescriptions?status=${filterStatus}`);
      if (res.data?.success) {
        setPrescriptions(res.data.prescriptions);
      }
    } catch (err) {
      console.error('Failed to load prescriptions', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPrescriptions();
  }, [filterStatus]);

  const handleOpenReview = (rx, defaultDecision) => {
    setSelectedRx(rx);
    setDecision(defaultDecision);
    setNotes('');
    setReviewModalOpen(true);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (decision === 'REJECTED' && (!notes || notes.trim().length < 5)) {
      alert('A rejection reason (min 5 characters) is required when rejecting a prescription.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.patch(`/prescriptions/${selectedRx._id}/review`, {
        status: decision,
        reviewNotes: notes,
      });

      if (res.data?.success) {
        setMsg(`Prescription ${decision.toLowerCase()} successfully.`);
        setReviewModalOpen(false);
        fetchPrescriptions();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Prescription Reviews</h1>
          <p className="text-xs text-slate-500 mt-1">
            Audit customer doctor prescriptions, verify validity, and authorize scheduled drug dispensing
          </p>
        </div>

        <div className="flex gap-2">
          {['PENDING_REVIEW', 'APPROVED', 'REJECTED'].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                filterStatus === st
                  ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      {loading ? (
        <LoadingSpinner text="Loading prescriptions..." />
      ) : prescriptions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 text-xs shadow-xs">
          No prescriptions currently in {filterStatus.replace('_', ' ')} status.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {prescriptions.map((rx) => (
            <div
              key={rx._id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 shadow-xs flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-800 truncate max-w-[200px]">
                    {rx.originalFilename}
                  </span>
                  <Badge color={rx.status === 'APPROVED' ? 'emerald' : rx.status === 'REJECTED' ? 'rose' : 'amber'} size="xs">
                    {rx.status.replace('_', ' ')}
                  </Badge>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl space-y-1 text-xs">
                  <p className="font-semibold text-slate-900">{rx.customer?.name}</p>
                  <p className="text-slate-500">{rx.customer?.email}</p>
                  <p className="text-slate-500">Phone: {rx.customer?.phone || 'N/A'}</p>
                </div>

                <div className="text-[11px] text-slate-400">
                  Uploaded: {new Date(rx.createdAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })} • {(rx.fileSize / 1024).toFixed(0)} KB
                </div>

                {rx.reviewNotes && (
                  <p className="text-xs text-slate-600 bg-amber-50/50 p-2.5 rounded-lg border border-amber-100">
                    <strong>Note:</strong> {rx.reviewNotes}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
                <a
                  href={`/api/prescriptions/${rx._id}/file`}
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Eye className="w-4 h-4 text-slate-500" /> View Document
                </a>

                {rx.status === 'PENDING_REVIEW' && (
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={() => handleOpenReview(rx, 'APPROVED')}
                      variant="primary"
                      size="sm"
                      icon={CheckCircle2}
                    >
                      Approve
                    </Button>
                    <Button
                      onClick={() => handleOpenReview(rx, 'REJECTED')}
                      variant="danger"
                      size="sm"
                      icon={XCircle}
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review Confirmation Modal */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title={`Pharmacist Audit: ${decision} Prescription`}
      >
        <form onSubmit={handleSubmitReview} className="space-y-4 text-xs">
          <p className="text-slate-600">
            You are marking this prescription as <strong>{decision}</strong>. Linked customer orders will be updated accordingly.
          </p>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Audit Notes {decision === 'REJECTED' ? '(Required min 5 chars)' : '(Optional)'}
            </label>
            <textarea
              required={decision === 'REJECTED'}
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={decision === 'REJECTED' ? 'Reason: Invalid signature, expired date, wrong medication...' : 'e.g. Verified with doctor license, dosage approved...'}
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setReviewModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button
              type="submit"
              variant={decision === 'APPROVED' ? 'primary' : 'danger'}
              size="sm"
              isLoading={submitting}
            >
              Confirm {decision}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
