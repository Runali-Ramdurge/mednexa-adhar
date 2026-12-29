import React from 'react';
import {
  User,
  Bike,
  Phone,
  Mail,
  ShieldCheck,
  CheckCircle,
  AlertTriangle,
  LogOut,
  Info,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/common/Badge';

export const DeliveryProfilePage = () => {
  const { user, logout } = useAuth();

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
          <User className="w-5 h-5 text-teal-600" />
          Delivery Agent Profile
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Your registered delivery credentials and fleet operational guidelines.
        </p>
      </div>

      {/* Profile Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-teal-600 rounded-2xl flex items-center justify-center font-bold text-white text-2xl shadow-md shadow-teal-500/20">
              {user?.name?.charAt(0) || 'D'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
                <Badge variant={user?.isActive ? 'emerald' : 'rose'}>
                  {user?.isActive ? 'ACTIVE FLEET' : 'DEACTIVATED'}
                </Badge>
              </div>
              <p className="text-xs text-slate-500">Role: DELIVERY_PERSON • ID: {user?._id}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl text-center">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Duty Status</span>
              <span className={`text-xs font-bold ${
                user?.deliveryStatus === 'ON_DELIVERY' ? 'text-amber-600' : 'text-emerald-600'
              }`}>
                {user?.deliveryStatus || 'IDLE'}
              </span>
            </div>
          </div>
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-400 font-semibold uppercase text-[10px]">
              <Phone className="w-3.5 h-3.5" /> Contact Phone
            </div>
            <p className="font-bold text-slate-900 text-sm">{user?.phone || 'Not provided'}</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-400 font-semibold uppercase text-[10px]">
              <Mail className="w-3.5 h-3.5" /> Email Address
            </div>
            <p className="font-bold text-slate-900 text-sm">{user?.email}</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-400 font-semibold uppercase text-[10px]">
              <Bike className="w-3.5 h-3.5" /> Vehicle Type
            </div>
            <p className="font-bold text-slate-900 text-sm uppercase">{user?.vehicleType || 'Motorcycle / Scooter'}</p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-400 font-semibold uppercase text-[10px]">
              <ShieldCheck className="w-3.5 h-3.5" /> Registration Number
            </div>
            <p className="font-mono font-bold text-slate-900 text-sm uppercase">{user?.vehicleNumber || 'KA-01-XX-0000'}</p>
          </div>
        </div>

        {/* Operating Guidelines Card */}
        <div className="p-4 bg-teal-50/60 border border-teal-100 rounded-xl space-y-2 text-xs text-teal-900">
          <h3 className="font-bold flex items-center gap-1.5 text-teal-800">
            <Info className="w-4 h-4 text-teal-600" />
            Standard Pharmacy Delivery Protocol
          </h3>
          <ul className="list-disc pl-4 space-y-1 text-slate-600">
            <li>Keep medicine packages sealed and protected from direct sunlight or rain.</li>
            <li>Cold-chain items (if indicated on label) must be delivered promptly without delays.</li>
            <li>Never hand over packages without receiving and verifying the customer's 6-digit OTP.</li>
            <li>If the customer is unreachable after 3 attempts, mark the delivery failed with notes.</li>
          </ul>
        </div>

        {/* Logout Action */}
        <div className="pt-4 border-t border-slate-100 flex justify-end">
          <button
            onClick={logout}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out of Adhar Delivery App
          </button>
        </div>
      </div>
    </div>
  );
};
