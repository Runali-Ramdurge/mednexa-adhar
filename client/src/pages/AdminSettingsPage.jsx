import React, { useState, useEffect } from 'react';
import {
  Settings,
  ShieldCheck,
  CreditCard,
  Mail,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Building,
} from 'lucide-react';
import api from '../services/api';
import { Button } from '../components/common/Button';
import { LoadingSpinner } from '../components/common/LoadingSpinner';

export const AdminSettingsPage = () => {
  const [settings, setSettings] = useState(null);
  const [integrations, setIntegrations] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const fetchData = async () => {
    try {
      setLoading(true);
      const [setRes, intRes] = await Promise.all([
        api.get('/settings'),
        api.get('/settings/integrations'),
      ]);

      if (setRes.data?.success) setSettings(setRes.data.settings);
      if (intRes.data?.success) setIntegrations(intRes.data.integrations);
    } catch (err) {
      console.error('Failed to load settings', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await api.put('/settings', settings);
      if (res.data?.success) {
        setMsg('Store settings updated successfully.');
        setSettings(res.data.settings);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner text="Loading store configuration..." />;

  const pricing = settings?.deliveryPricing || {};
  const updatePricing = (changes) => setSettings({ ...settings, deliveryPricing: { ...pricing, ...changes } });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-black text-slate-900 tracking-tight">Store & Provider Settings</h1>
        <p className="text-xs text-slate-500 mt-1">Configure regulatory pharmacy information, operational parameters, and third-party integrations</p>
      </div>

      {msg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> {msg}
        </div>
      )}

      {/* Honest Integrations Status Panel */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
        <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-teal-600" /> Third-Party Integration Readiness
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Razorpay Gateway */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <CreditCard className="w-4 h-4 text-teal-600" /> Online Payments
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                integrations?.payment?.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                {integrations?.payment?.configured ? 'Configured' : 'Unconfigured'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Provider: Razorpay Gateway</p>
            <p className="text-[10px] text-slate-400 font-mono">Key: {integrations?.payment?.keyIdPreview}</p>
          </div>

          {/* Email Provider */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-teal-600" /> Outbound Email
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                integrations?.email?.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                {integrations?.email?.configured ? 'Configured' : 'Unconfigured'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Provider: SMTP Transport</p>
            <p className="text-[10px] text-slate-400 font-mono">Host: {integrations?.email?.host}</p>
          </div>

          {/* WhatsApp Provider */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-teal-600" /> WhatsApp API
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                integrations?.whatsapp?.configured ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
              }`}>
                {integrations?.whatsapp?.configured ? 'Configured' : 'Unconfigured'}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">Provider: WhatsApp Cloud API</p>
            <p className="text-[10px] text-slate-400 font-mono">Phone ID: {integrations?.whatsapp?.phoneNumberIdPreview}</p>
          </div>
        </div>

        <p className="text-[11px] text-slate-400 italic">
          * Note: Adhar Generic Medicine Store strictly reports unconfigured integrations honestly and does not simulate fake external successes.
        </p>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-[11px] text-slate-600 space-y-2">
          <p className="font-bold text-slate-800">Enable notifications securely</p>
          <p>
            Add SMTP values or WhatsApp Cloud API values to the server-only <code className="font-mono">.env</code> file, restart the backend, and refresh this page. Never enter provider secrets in the browser or commit them to the repository.
          </p>
          <p>
            Setup details: <code className="font-mono">docs/NOTIFICATIONS_SETUP.md</code>
          </p>
        </div>
      </div>

      {/* Store Settings Form */}
      {settings && (
        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-slate-200/80 p-6 sm:p-8 space-y-6 shadow-xs text-xs">
          <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
            <Building className="w-4 h-4 text-teal-600" /> Physical Pharmacy Store Details
          </h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Store Trade Name *</label>
              <input
                type="text"
                required
                value={settings.storeName}
                onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Legal Entity Name *</label>
              <input
                type="text"
                value={settings.legalName}
                onChange={(e) => setSettings({ ...settings, legalName: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Drug License Number *</label>
              <input
                type="text"
                value={settings.drugLicenseNumber}
                onChange={(e) => setSettings({ ...settings, drugLicenseNumber: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">GSTIN Number *</label>
              <input
                type="text"
                value={settings.gstin}
                onChange={(e) => setSettings({ ...settings, gstin: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Helpline Phone *</label>
              <input
                type="tel"
                required
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Customer Support Email *</label>
              <input
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Store Address</label>
              <input type="text" value={settings.address?.street || ''} onChange={(e) => setSettings({ ...settings, address: { ...settings.address, street: e.target.value } })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
            </div>
            <input type="text" placeholder="City" value={settings.address?.city || ''} onChange={(e) => setSettings({ ...settings, address: { ...settings.address, city: e.target.value } })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
            <input type="text" placeholder="State" value={settings.address?.state || ''} onChange={(e) => setSettings({ ...settings, address: { ...settings.address, state: e.target.value } })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
            <input type="text" placeholder="Postal code" value={settings.address?.postalCode || ''} onChange={(e) => setSettings({ ...settings, address: { ...settings.address, postalCode: e.target.value } })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
            <input type="text" placeholder="Closing time (opening time intentionally unconfigured)" value={settings.supportHours || ''} onChange={(e) => setSettings({ ...settings, supportHours: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
          </div>

          <div className="hidden">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Delivery Fee (₹)</label>
              <input
                type="number"
                value={((settings.deliveryFeeMinor || 0) / 100).toFixed(2)}
                onChange={(e) => setSettings({ ...settings, deliveryFeeMinor: Math.round(Number(e.target.value) * 100) })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Free Delivery Threshold (₹)</label>
              <input
                type="number"
                value={((settings.freeDeliveryThresholdMinor || 0) / 100).toFixed(2)}
                onChange={(e) => setSettings({ ...settings, freeDeliveryThresholdMinor: Math.round(Number(e.target.value) * 100) })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Default GST Rate (%)</label>
              <input
                type="number"
                value={settings.defaultTaxRatePercent || 0}
                onChange={(e) => setSettings({ ...settings, defaultTaxRatePercent: Number(e.target.value) })}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Free Delivery Radius (km)</label>
              <input type="number" min="0" step="0.1" value={pricing.freeRadiusKm ?? 10} onChange={(e) => updatePricing({ freeRadiusKm: Number(e.target.value) })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Charge per kilometre (₹)</label>
              <input type="number" min="0" step="0.01" placeholder="Leave blank until configured" value={pricing.ratePerKmMinor == null ? '' : (Number(pricing.ratePerKmMinor) / 100).toFixed(2)} onChange={(e) => updatePricing({ ratePerKmMinor: e.target.value === '' ? null : Math.round(Number(e.target.value) * 100) })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Maximum Delivery Distance (km)</label>
              <input type="number" min="0" step="0.1" placeholder="No limit" value={pricing.maximumDistanceKm ?? ''} onChange={(e) => updatePricing({ maximumDistanceKm: e.target.value === '' ? null : Number(e.target.value) })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Distance Calculation Method</label>
              <select value={pricing.calculationMethod || 'ROAD_ROUTE'} onChange={(e) => updatePricing({ calculationMethod: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                <option value="ROAD_ROUTE">Road route (recommended)</option>
                <option value="STRAIGHT_LINE">Straight-line (must be disclosed)</option>
              </select>
              <input type="text" placeholder="Routing provider name" value={pricing.provider || ''} onChange={(e) => updatePricing({ provider: e.target.value })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 mt-2" />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">Verified Pharmacy Origin</label>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" step="any" placeholder="Latitude" value={pricing.origin?.latitude ?? ''} onChange={(e) => updatePricing({ origin: { ...(pricing.origin || {}), latitude: e.target.value === '' ? null : Number(e.target.value) } })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
                <input type="number" step="any" placeholder="Longitude" value={pricing.origin?.longitude ?? ''} onChange={(e) => updatePricing({ origin: { ...(pricing.origin || {}), longitude: e.target.value === '' ? null : Number(e.target.value) } })} className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5" />
              </div>
              <p className="text-[10px] text-amber-700 mt-1">Do not save coordinates until the precise pharmacy entrance is verified.</p>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900">
            Delivery pricing uses <strong>max(0, route distance − free radius) × rate</strong>, rounded to the nearest paise. A rate and verified origin are required for chargeable delivery; blank configuration safely blocks checkout beyond the free radius.
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.isStoreOpenForOrders}
                onChange={(e) => setSettings({ ...settings, isStoreOpenForOrders: e.target.checked })}
                className="text-teal-600 rounded"
              />
              <span className="font-bold text-slate-800">Store Open for Online Orders</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.allowCod}
                onChange={(e) => setSettings({ ...settings, allowCod: e.target.checked })}
                className="text-teal-600 rounded"
              />
              <span className="font-bold text-slate-800">Allow Cash on Delivery (COD)</span>
            </label>
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100">
            <Button type="submit" variant="primary" size="md" isLoading={saving}>
              Save Store Configuration
            </Button>
          </div>
        </form>
      )}
    </div>
  );
};
