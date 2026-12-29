import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Calculator,
  Receipt,
  ShoppingBag,
  FileText,
  Pill,
  Tags,
  Boxes,
  Truck,
  Users,
  Star,
  BarChart3,
  Settings,
  ShieldAlert,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

const NAV_ITEMS = [
  { path: '/admin', label: 'Dashboard', icon: LayoutDashboard },
  { path: '/admin/pos', label: 'Point of Sale (POS)', icon: Calculator },
  { path: '/admin/orders', label: 'Online Orders', icon: ShoppingBag },
  { path: '/admin/prescriptions', label: 'Rx Reviews', icon: FileText },
  { path: '/admin/invoices', label: 'Invoices & Sales', icon: Receipt },
  { path: '/admin/medicines', label: 'Medicine Catalog', icon: Pill },
  { path: '/admin/inventory', label: 'Inventory & Batches', icon: Boxes },
  { path: '/admin/stock-receipts', label: 'Stock Receipts', icon: ClipboardList },
  { path: '/admin/categories', label: 'Categories', icon: Tags },
  { path: '/admin/suppliers', label: 'Suppliers', icon: Truck },
  { path: '/admin/delivery', label: 'Delivery Fleet', icon: Users },
  { path: '/admin/reviews', label: 'Customer Reviews', icon: Star },
  { path: '/admin/reports', label: 'Reports & Analytics', icon: BarChart3 },
  { path: '/admin/settings', label: 'Store Settings', icon: Settings },
  { path: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldAlert },
];

export const AdminLayout = () => {
  const { user, logout } = useAuth();
  const { connected } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col md:flex-row text-slate-800">
      {/* Sidebar for Desktop & Mobile Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-300 transform transition-transform duration-200 ease-in-out md:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } flex flex-col`}
      >
        {/* Sidebar Brand Header */}
        <div className="h-20 px-6 flex items-center justify-between border-b border-slate-800 shrink-0">
          <Link to="/admin" className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-teal-600 rounded-lg flex items-center justify-center text-white font-black text-lg">
              M+
            </div>
            <div>
              <span className="text-lg font-bold text-white tracking-tight">Adhar Generic</span>
              <span className="block text-[10px] font-semibold text-teal-400 uppercase tracking-wider">
                Medicine Store Admin
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path || (item.path !== '/admin' && location.pathname.startsWith(item.path));
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-600 text-white font-semibold shadow-xs'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer User Info */}
        <div className="p-4 border-t border-slate-800 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 text-teal-400 flex items-center justify-center font-bold text-xs shrink-0">
                A
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-white truncate">{user?.name}</p>
                <p className="text-[10px] text-slate-400 truncate">STORE_ADMIN</p>
              </div>
            </div>
            <button
              onClick={() => {
                logout();
                navigate('/');
              }}
              title="Logout"
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-md transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Admin Top Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 px-3 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="hidden sm:inline text-xs font-semibold text-slate-700">STORE ONLINE</span>
            </div>
          </div>

            <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-medium whitespace-nowrap">
              <span className={`w-2 h-2 rounded-full ${connected ? 'bg-teal-500' : 'bg-amber-500'}`} />
              {connected ? 'Socket Connected' : 'Connecting...'}
            </div>

            <Link
              to="/"
              target="_blank"
              className="flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold text-teal-700 hover:text-teal-800 px-2 sm:px-3 py-1.5 rounded-lg border border-teal-200 hover:bg-teal-50 transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Customer Storefront
            </Link>
          </div>
        </header>

        {/* Page Content Outlet */}
        <main className="flex-1 p-3 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto min-w-0 page-enter">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
