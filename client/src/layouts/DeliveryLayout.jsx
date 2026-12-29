import React from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bike,
  Package,
  History,
  User,
  LogOut,
  MapPin,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export const DeliveryLayout = () => {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { path: '/delivery', label: 'Assigned', icon: Package },
    { path: '/delivery/active', label: 'Active Delivery', icon: Bike },
    { path: '/delivery/history', label: 'History', icon: History },
    { path: '/delivery/profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-800 pb-16 md:pb-0">
      {/* Top Header */}
      <header className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800 sticky top-0 z-40 shadow-sm">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3 min-w-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center font-bold text-white text-sm">
              <Bike className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm text-white whitespace-nowrap">Adhar Delivery Agent</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  user?.deliveryStatus === 'ON_DELIVERY' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                }`}>
                  {user?.deliveryStatus || 'IDLE'}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 truncate">{user?.name} • {user?.vehicleType || 'Bike'} ({user?.vehicleNumber || 'KA-01'})</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${connected ? 'bg-teal-400' : 'bg-amber-400'}`} title={connected ? 'Live' : 'Connecting'} />
            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              title="Logout"
              className="p-1.5 text-slate-400 hover:text-rose-400 rounded-md transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop Tab Bar */}
        <div className="hidden md:flex max-w-4xl mx-auto mt-3 gap-2 border-t border-slate-800/60 pt-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  isActive ? 'bg-teal-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" /> {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6 page-enter">
        <Outlet />
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50 flex items-center justify-around py-2 px-1 shadow-lg">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
                className={`flex flex-col items-center justify-center min-h-11 py-1 px-2 sm:px-3 text-[10px] font-medium transition-colors ${
                isActive ? 'text-teal-600 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`w-5 h-5 mb-0.5 ${isActive ? 'text-teal-600' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
