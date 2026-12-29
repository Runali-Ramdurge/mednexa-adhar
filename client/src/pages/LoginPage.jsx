import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Mail, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/common/Button';
import { PasswordField } from '../components/common/PasswordField';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect') || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);

    try {
      const data = await login(email, password);
      if (data?.user?.role === 'STORE_ADMIN') {
        navigate('/admin');
      } else if (data?.user?.role === 'DELIVERY_PERSON') {
        navigate('/delivery');
      } else {
        navigate(redirect);
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Login failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 page-enter">
      <div className="max-w-md w-full surface-card p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 bg-teal-600 rounded-xl flex items-center justify-center text-white font-black text-2xl mx-auto shadow-md">
            M+
          </div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Sign In to Adhar Generic Medicine Store</h2>
          <p className="text-xs text-slate-500">Access your pharmacy account, orders, and services</p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Email Address</label>
            <div className="relative">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2.5 pl-10 pr-3 focus:outline-none focus:border-teal-500 focus:bg-white transition-colors"
              />
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Password</label>
            <div className="relative">
              <PasswordField label="Password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
            </div>
          </div>

          <div className="text-right -mt-2">
            <Link to="/forgot-password" className="text-xs font-bold text-teal-600 hover:underline">Forgot password?</Link>
          </div>

          <Button
            type="submit"
            isLoading={loading}
            variant="primary"
            className="w-full py-3 font-bold text-sm shadow-md"
          >
            Sign In
          </Button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-500 space-y-2">
          <p>
            Don't have an account?{' '}
            <Link to="/register" className="font-bold text-teal-600 hover:text-teal-700 hover:underline">
              Create an account
            </Link>
          </p>
          <p className="text-[11px] text-slate-400">
            Store Admin accounts are provisioned via administrative setup.
          </p>
        </div>
      </div>
    </div>
  );
};
