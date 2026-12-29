import React from 'react';

const colorStyles = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  teal: 'bg-teal-50 text-teal-700 border-teal-200',
  blue: 'bg-blue-50 text-blue-700 border-blue-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
};

export const Badge = ({ children, color = 'slate', variant, size = 'sm', className = '' }) => {
  const sizeClass = size === 'xs' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-xs';
  const effectiveColor = variant || color;
  const colorClass = colorStyles[effectiveColor] || colorStyles.slate;

  return (
    <span
      className={`inline-flex items-center font-medium rounded-full border ${sizeClass} ${colorClass} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatusBadge = ({ status }) => {
  const statusConfig = {
    // Orders
    PLACED: { color: 'blue', label: 'Placed' },
    PENDING_PAYMENT: { color: 'amber', label: 'Pending Payment' },
    PAYMENT_FAILED: { color: 'rose', label: 'Payment Failed' },
    PENDING_PRESCRIPTION_REVIEW: { color: 'purple', label: 'Prescription Review' },
    PRESCRIPTION_REJECTED: { color: 'rose', label: 'Rx Rejected' },
    CONFIRMED: { color: 'teal', label: 'Confirmed' },
    PREPARING: { color: 'amber', label: 'Preparing' },
    READY_FOR_DISPATCH: { color: 'purple', label: 'Ready for Dispatch' },
    ASSIGNED: { color: 'blue', label: 'Assigned' },
    PICKED_UP: { color: 'teal', label: 'Picked Up' },
    OUT_FOR_DELIVERY: { color: 'purple', label: 'Out for Delivery' },
    DELIVERED: { color: 'emerald', label: 'Delivered' },
    DELIVERY_FAILED: { color: 'rose', label: 'Delivery Failed' },
    CANCELLED: { color: 'slate', label: 'Cancelled' },
    RETURNED: { color: 'rose', label: 'Returned' },
    REFUNDED: { color: 'slate', label: 'Refunded' },

    // Payments
    PAID: { color: 'emerald', label: 'Paid' },
    PENDING: { color: 'amber', label: 'Pending' },
    FAILED: { color: 'rose', label: 'Failed' },

    // Inventory
    ACTIVE: { color: 'emerald', label: 'Active' },
    DEPLETED: { color: 'slate', label: 'Depleted' },
    EXPIRED: { color: 'rose', label: 'Expired' },
    RECALLED: { color: 'rose', label: 'Recalled' },

    // Review / Moderation
    APPROVED: { color: 'emerald', label: 'Approved' },
    REJECTED: { color: 'rose', label: 'Rejected' },
  };

  const conf = statusConfig[status] || { color: 'slate', label: status || 'Unknown' };

  return <Badge color={conf.color}>{conf.label}</Badge>;
};
