import React from 'react';
import { HeartPulse, Package, Pill, ShieldPlus, Sparkles, Stethoscope } from 'lucide-react';

const categoryIcon = (name = '') => {
  const value = name.toLowerCase();
  if (/cardio|diabetes|neurology|oncology|women/.test(value)) return HeartPulse;
  if (/device|first aid|wound|suppl/.test(value)) return Package;
  if (/vitamin|wellness|nutrition/.test(value)) return ShieldPlus;
  if (/dermatology|personal/.test(value)) return Sparkles;
  if (/children|respiratory|allergy/.test(value)) return Stethoscope;
  return Pill;
};

export const CategoryVisual = ({ category }) => {
  const Icon = categoryIcon(category?.name);
  const supply = /device|first aid|wound|suppl/i.test(category?.name || '');
  return (
    <div className="relative w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center text-teal-700 bg-teal-50 border border-teal-100">
      <img src={supply ? '/visuals/medical-supplies.jpg' : '/visuals/generic-pills.jpg'} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-multiply" />
      <Icon className="relative z-10 w-7 h-7" strokeWidth={1.7} />
    </div>
  );
};
