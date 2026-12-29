import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export const Modal = ({ isOpen, onClose, title, children, maxWidth = 'max-w-lg' }) => {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="modal-title" className={`bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-h-[calc(100dvh-1rem)] sm:max-h-[calc(100dvh-2rem)] ${maxWidth} overflow-hidden transform transition-all animate-modal-in`}>
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 id="modal-title" className="text-base font-semibold text-slate-800 min-w-0 pr-3">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 -mr-2 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 sm:p-6 max-h-[calc(100dvh-5rem)] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
