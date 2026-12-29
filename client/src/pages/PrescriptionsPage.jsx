import React, { useState, useEffect } from 'react';
import {
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  Clock,
  Eye,
  ShieldCheck,
} from 'lucide-react';
import api from '../services/api';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const PrescriptionsPage = () => {
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchPrescriptions = async () => {
    try {
      setLoading(true);
      const res = await api.get('/prescriptions/my');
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
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) return;

    setErrorMsg('');
    setSuccessMsg('');
    setUploading(true);

    const formData = new FormData();
    formData.append('prescription', file);

    try {
      const res = await api.post('/prescriptions/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data?.success) {
        setSuccessMsg('Prescription uploaded successfully. Our pharmacist will review it promptly.');
        setFile(null);
        fetchPrescriptions();
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to upload prescription.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">My Prescriptions</h1>
        <p className="text-xs text-slate-500 mt-1">
          Upload and manage doctor prescriptions for scheduled medicines verification
        </p>
      </div>

      {/* Upload Box */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6 shadow-xs">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm text-slate-900">Upload Doctor's Prescription</h3>
            <p className="text-xs text-slate-500">Formats supported: JPG, PNG, WEBP, or PDF (Max 5MB)</p>
          </div>
        </div>

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {successMsg}
          </div>
        )}

        {errorMsg && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" /> {errorMsg}
          </div>
        )}

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="border-2 border-dashed border-slate-200 hover:border-purple-400 rounded-xl p-8 text-center transition-colors">
            <input
              type="file"
              id="rx-upload"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={(e) => setFile(e.target.files[0] || null)}
              className="hidden"
            />
            <label htmlFor="rx-upload" className="cursor-pointer space-y-3 block">
              <div className="w-12 h-12 mx-auto rounded-full bg-purple-50 text-purple-600 flex items-center justify-center">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                {file ? file.name : 'Click to browse or drag prescription file here'}
              </p>
              <p className="text-xs text-slate-400">
                Ensure patient name, doctor's signature & registration number are visible
              </p>
            </label>
          </div>

          <div className="flex justify-between items-center text-xs">
            <span className="text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-teal-600" /> Private confidential document storage
            </span>

            <Button
              type="submit"
              disabled={!file}
              isLoading={uploading}
              variant="primary"
              size="sm"
            >
              Upload Prescription
            </Button>
          </div>
        </form>
      </div>

      {/* Uploaded Records List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-4 shadow-xs">
        <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3">
          Your Uploaded Prescriptions History
        </h3>

        {loading ? (
          <LoadingSpinner text="Loading prescriptions..." />
        ) : prescriptions.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No prescriptions uploaded"
            description="Prescriptions you upload will be stored securely and reviewed by our licensed pharmacist."
          />
        ) : (
          <div className="space-y-3">
            {prescriptions.map((rx) => {
              const statusColors = {
                PENDING_REVIEW: 'amber',
                APPROVED: 'emerald',
                REJECTED: 'rose',
              };

              return (
                <div
                  key={rx._id}
                  className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">{rx.originalFilename}</span>
                      <Badge color={statusColors[rx.status] || 'slate'} size="xs">
                        {rx.status.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="text-slate-400">
                      Uploaded on {new Date(rx.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })} • {(rx.fileSize / 1024).toFixed(0)} KB
                    </p>
                    {rx.reviewNotes && (
                      <p className="text-xs text-slate-600 mt-1 italic">
                        <strong>Pharmacist Note:</strong> {rx.reviewNotes}
                      </p>
                    )}
                  </div>

                  <a
                    href={`/api/prescriptions/${rx._id}/file`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 font-semibold text-slate-700 flex items-center gap-1.5 transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-slate-500" /> View Document
                  </a>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
