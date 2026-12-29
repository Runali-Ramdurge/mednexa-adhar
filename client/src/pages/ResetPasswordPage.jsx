import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { PasswordField } from '../components/common/PasswordField';
import { PasswordStrength, assessPassword } from '../components/common/PasswordStrength';

export const ResetPasswordPage = () => {
  const [params] = useSearchParams(); const token = params.get('token') || '';
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [loading, setLoading] = useState(false);
  const submit = async (event) => { event.preventDefault(); setError(''); if (!token) return setError('This password reset link is invalid or expired.'); if (assessPassword(password).strength === 'Weak') return setError(assessPassword(password).hint); if (password !== confirm) return setError('Passwords do not match.'); setLoading(true); try { const response = await api.post('/auth/reset-password', { token, password }); setMessage(response.data.message); } catch (err) { setError(err.response?.data?.message || 'Unable to reset the password.'); } finally { setLoading(false); } };
  return <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 page-enter"><div className="max-w-md w-full surface-card p-8 space-y-6"><div><h2 className="text-2xl font-black text-slate-900">Set a new password</h2><p className="text-xs text-slate-500 mt-2">Choose a password with at least 8 characters and varied character types.</p></div>
    {error && <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}{message && <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" />{message}</div>}
    {!message && <form onSubmit={submit} className="space-y-4 text-xs"><label className="block font-bold text-slate-700">New password<PasswordField label="New password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" placeholder="••••••••" /></label><PasswordStrength password={password} /><label className="block font-bold text-slate-700">Confirm new password<PasswordField label="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} autoComplete="new-password" placeholder="••••••••" /></label><Button type="submit" isLoading={loading} className="w-full">Reset password</Button></form>}
    <Link to="/login" className="block text-center text-xs font-bold text-teal-600 hover:underline">Back to sign in</Link></div></div>;
};
