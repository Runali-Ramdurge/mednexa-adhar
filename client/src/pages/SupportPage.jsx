import React, { useEffect, useState } from 'react';
import { Phone, Mail, MapPin, Clock, ShieldCheck, HelpCircle, FileText } from 'lucide-react';
import api from '../services/api';

export const SupportPage = () => {
  const [settings, setSettings] = useState(null);
  useEffect(() => { api.get('/settings').then((res) => { if (res.data?.success) setSettings(res.data.settings); }).catch(() => {}); }, []);
  const address = [settings?.address?.street, settings?.address?.city, settings?.address?.state, settings?.address?.postalCode].filter(Boolean).join(', ');
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="text-center space-y-3">
        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Customer Support & Help Desk</h1>
        <p className="text-sm text-slate-500 max-w-xl mx-auto">
          Need help with your medicine order, prescription verification, or delivery? Reach our dedicated pharmacy care team.
        </p>
      </div>

      {/* Contact Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs text-center space-y-3">
          <div className="w-12 h-12 bg-teal-50 text-teal-600 rounded-xl flex items-center justify-center mx-auto">
            <Phone className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-sm text-slate-900">Helpline & WhatsApp</h3>
          <p className="text-xs text-slate-500">Instant assistance from our store staff</p>
          <a href={`tel:${settings?.phone || ''}`} className="block text-sm font-bold text-teal-600 hover:underline">
            {settings?.phone || 'Store phone loading'}
          </a>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs text-center space-y-3">
          <div className="w-12 h-12 bg-teal-50 text-teal-600 rounded-xl flex items-center justify-center mx-auto">
            <Mail className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-sm text-slate-900">Email Inquiries</h3>
          <p className="text-xs text-slate-500">Order issues and corporate queries</p>
          <a href={`mailto:${settings?.email || ''}`} className="block text-sm font-bold text-teal-600 hover:underline">
            {settings?.email || 'Email not configured'}
          </a>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-xs text-center space-y-3">
          <div className="w-12 h-12 bg-teal-50 text-teal-600 rounded-xl flex items-center justify-center mx-auto">
            <MapPin className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-sm text-slate-900">Physical Store Location</h3>
          <p className="text-xs text-slate-500">
            {address || 'Store address loading'}
          </p>
          <span className="block text-[11px] font-semibold text-slate-400">
            {settings?.drugLicenseNumber ? `DL: ${settings.drugLicenseNumber}` : 'Drug licence not configured'}
          </span>
        </div>
      </div>

      {/* Frequently Asked Questions */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-8 space-y-6 shadow-xs">
        <h3 className="font-bold text-lg text-slate-900 border-b border-slate-100 pb-4 flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-teal-600" /> Frequently Asked Questions
        </h3>

        <div className="space-y-4 text-xs divide-y divide-slate-100">
          <div className="pt-3 space-y-1">
            <h4 className="font-bold text-slate-800 text-sm">Why is a prescription required for certain medicines?</h4>
            <p className="text-slate-600 leading-relaxed">
              Under the Drugs & Cosmetics Act and Pharmacy Regulations, scheduled drugs (such as antibiotics, hypertensive medications, and tranquilizers) cannot be legally sold or dispensed without a verified prescription signed by a registered medical practitioner.
            </p>
          </div>

          <div className="pt-3 space-y-1">
            <h4 className="font-bold text-slate-800 text-sm">What is the 6-Digit Doorstep Delivery OTP?</h4>
            <p className="text-slate-600 leading-relaxed">
              Every home delivery order generates a unique, server-verified 6-digit OTP displayed on your order tracking page. When the delivery agent arrives at your doorstep, you must verify your package and share the OTP with them. The order is only marked as delivered when the server confirms the code.
            </p>
          </div>

          <div className="pt-3 space-y-1">
            <h4 className="font-bold text-slate-800 text-sm">What is the return and refund policy?</h4>
            <p className="text-slate-600 leading-relaxed">
              Damaged, incorrect, or sealed eligible medicines may be returned within 7 days of delivery accompanied by the original retail tax invoice. Cold-chain items (e.g. Insulin) and opened packages are non-returnable to maintain patient safety.
            </p>
          </div>

          <div className="pt-3 space-y-1">
            <h4 className="font-bold text-slate-800 text-sm">How does Adhar prevent expired stock from being sold?</h4>
            <p className="text-slate-600 leading-relaxed">
              Adhar Generic Medicine Store utilizes a strict First Expiry, First Out (FEFO) automated batch engine. The database automatically locks expired batches from being allocated or billed at the counter and online.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
