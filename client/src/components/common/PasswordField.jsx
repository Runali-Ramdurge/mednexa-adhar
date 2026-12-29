import React, { useId, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

export const PasswordField = ({ label, value, onChange, placeholder, minLength, autoComplete, id, ...props }) => {
  const generatedId = useId();
  const inputId = id || generatedId;
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input {...props} id={inputId} type={visible ? 'text' : 'password'} required minLength={minLength} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} aria-label={label} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-11 focus:outline-none focus:border-teal-500 focus:bg-white transition-colors" />
      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" aria-hidden="true" />
      <button type="button" onClick={() => setVisible((current) => !current)} className="absolute right-2 top-2 p-1 rounded-lg text-slate-500 hover:text-teal-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500" aria-label={visible ? 'Hide password' : 'Show password'}>
        {visible ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
      </button>
    </div>
  );
};
