import React, { useState, useEffect } from 'react';
import { Star, MessageSquare, CheckCircle2, AlertCircle } from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const CustomerReviewsPage = () => {
  const [deliveredItems, setDeliveredItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const fetchDeliveredItems = async () => {
    try {
      setLoading(true);
      const res = await api.get('/orders/my');
      if (res.data?.success) {
        // Collect delivered orders items
        const delivered = res.data.orders.filter((o) => o.orderStatus === 'DELIVERED');
        const items = [];
        delivered.forEach((order) => {
          order.items.forEach((item) => {
            items.push({
              medicineId: item.medicine,
              medicineName: item.medicineName,
              orderId: order._id,
              orderNumber: order.orderNumber,
              deliveredDate: order.updatedAt,
            });
          });
        });
        setDeliveredItems(items);
      }
    } catch (err) {
      console.error('Failed to load eligible products', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveredItems();
  }, []);

  const handleOpenReview = (item) => {
    setSelectedItem(item);
    setRating(5);
    setTitle('');
    setComment('');
    setErrorMsg('');
    setSuccessMsg('');
    setModalOpen(true);
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;

    try {
      setSubmitting(true);
      setErrorMsg('');

      const res = await api.post('/reviews', {
        medicineId: selectedItem.medicineId,
        orderId: selectedItem.orderId,
        rating,
        title,
        comment,
      });

      if (res.data?.success) {
        setSuccessMsg('Review submitted successfully! Thank you for your feedback.');
        setModalOpen(false);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading eligible products..." />;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Product Feedback & Reviews</h1>
        <p className="text-xs text-slate-500 mt-1">
          Share your experience with medications and products delivered to you
        </p>
      </div>

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {successMsg}
        </div>
      )}

      {deliveredItems.length === 0 ? (
        <EmptyState
          icon={Star}
          title="No delivered medicines eligible for review"
          description="Reviews are exclusively permitted for verified purchases after doorstep delivery has completed."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
          <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3">
            Delivered Products Eligible for Review
          </h3>

          <div className="space-y-3">
            {deliveredItems.map((item, idx) => (
              <div
                key={idx}
                className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
              >
                <div>
                  <h4 className="font-bold text-slate-800 text-sm">{item.medicineName}</h4>
                  <p className="text-slate-500">Order #{item.orderNumber}</p>
                </div>

                <Button
                  onClick={() => handleOpenReview(item)}
                  variant="primary"
                  size="sm"
                  icon={MessageSquare}
                >
                  Write Review
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Review Submission Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Review ${selectedItem?.medicineName}`}
      >
        <form onSubmit={handleSubmitReview} className="space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 bg-rose-50 text-rose-700 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" /> {errorMsg}
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 mb-1">Star Rating (1 - 5)</label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  type="button"
                  key={star}
                  onClick={() => setRating(star)}
                  className="p-1 text-slate-300 hover:text-amber-400 focus:outline-none"
                >
                  <Star
                    className={`w-6 h-6 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                  />
                </button>
              ))}
              <span className="font-bold text-slate-700 ml-2">{rating} Stars</span>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Headline (Optional)</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Authentic packaging, fast delivery"
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Review Comments (Required)</label>
            <textarea
              required
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share details regarding packaging, effectiveness, or delivery..."
              className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button onClick={() => setModalOpen(false)} variant="ghost" size="sm">
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={submitting}>
              Submit Verified Review
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
