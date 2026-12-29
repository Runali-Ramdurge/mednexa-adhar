import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, AlertCircle, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';

export const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setError(''); setLoading(true);
    try { const response = await api.post('/auth/forgot-password', { email }); setMessage(response.data.message); }
    catch (err) { setError(err.response?.data?.message || 'Unable to process the request. Please try again.'); }
    finally { setLoading(false); }
  };
  return <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 page-enter"><div className="max-w-md w-full surface-card p-8 space-y-6">
    <div><h2 className="text-2xl font-black text-slate-900">Forgot password?</h2><p className="text-xs text-slate-500 mt-2">Enter your email and we’ll send reset instructions if an account exists.</p></div>
    {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}
    {message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" />{message}</div>}
    {!message && <form onSubmit={submit} className="space-y-4 text-xs"><label className="block font-bold text-slate-700">Email address<div className="relative mt-1"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-3 focus:outline-none focus:border-teal-500" /><Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" /></div></label><Button type="submit" isLoading={loading} className="w-full">Send reset instructions</Button></form>}
    <Link to="/login" className="block text-center text-xs font-bold text-teal-600 hover:underline">Back to sign in</Link>
  </div></div>;
};
