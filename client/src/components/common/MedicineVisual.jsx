import React from 'react';
import { Activity, Droplets, HeartPulse, Pill, ShieldPlus, Syringe, Thermometer } from 'lucide-react';

const visualFor = (medicine = {}) => {
  const form = String(medicine.dosageForm || '').toLowerCase();
  const name = `${medicine.name || ''} ${medicine.genericName || ''}`.toLowerCase();
  if (form.includes('injection')) return Syringe;
  if (form.includes('syrup') || form.includes('suspension') || form.includes('drops')) return Droplets;
  if (name.includes('cardiac') || name.includes('telmisartan') || name.includes('amlodipine')) return HeartPulse;
  if (name.includes('thermometer') || name.includes('fever')) return Thermometer;
  if (name.includes('vitamin') || name.includes('calcium') || name.includes('wellness')) return ShieldPlus;
  if (form.includes('inhaler')) return Activity;
  return Pill;
};

export const MedicineVisual = ({ medicine, className = '' }) => {
  const Icon = visualFor(medicine);
  const isSupply = /gauze|glove|syringe|thermometer|dressing|suppl|device|oral syringe/i.test(`${medicine?.name || ''} ${medicine?.genericName || ''}`);
  const image = isSupply ? '/visuals/medical-supplies.jpg' : '/visuals/generic-pills.jpg';
  return (
    <div className={`relative flex flex-col items-center justify-center gap-2 text-teal-700 overflow-hidden ${className}`} aria-label={`${medicine?.name || 'Medicine'} illustrative category image`}>
      <img src={image} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-multiply" />
      <div className="relative z-10 w-16 h-16 rounded-2xl bg-white/85 border border-teal-100 flex items-center justify-center shadow-sm">
        <Icon className="w-8 h-8" strokeWidth={1.7} />
      </div>
      <span className="relative z-10 text-[10px] uppercase tracking-[.16em] font-bold text-teal-800/80">Illustrative category image</span>
    </div>
  );
};
