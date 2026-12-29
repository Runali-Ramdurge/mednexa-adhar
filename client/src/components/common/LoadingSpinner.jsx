import React from 'react';

export const LoadingSpinner = ({ size = 'md', text = 'Loading...' }) => {
  const sizeClasses = {
    sm: 'w-4 h-4 border-2',
    md: 'w-8 h-8 border-3',
    lg: 'w-12 h-12 border-4',
  };

  return (
    <div className="flex flex-col items-center justify-center p-8 gap-3 page-enter" role="status" aria-live="polite">
      <div
        className={`${sizeClasses[size] || sizeClasses.md} border-teal-600 border-t-transparent rounded-full animate-spin`}
      />
      {text && <span className="text-xs font-medium text-slate-500">{text}</span>}
    </div>
  );
};
