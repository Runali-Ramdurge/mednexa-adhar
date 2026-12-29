import React from 'react';

export const assessPassword = (password = '') => {
  const value = String(password);
  const checks = { length: value.length >= 8, long: value.length >= 12, lowercase: /[a-z]/.test(value), uppercase: /[A-Z]/.test(value), number: /\d/.test(value), symbol: /[^A-Za-z0-9]/.test(value), common: ['password', 'password123', 'admin123', 'qwerty', 'welcome123', 'adhar', 'adhar123'].includes(value.toLowerCase()) };
  const diversity = [checks.lowercase, checks.uppercase, checks.number, checks.symbol].filter(Boolean).length;
  const score = checks.common ? 0 : (checks.length ? 1 : 0) + (checks.long ? 1 : 0) + diversity;
  const strength = !checks.length || checks.common || score < 3 ? 'Weak' : score < 5 ? 'Medium' : 'Strong';
  const hint = !checks.length ? 'Use at least 8 characters.' : checks.common ? 'Avoid common or easily guessed passwords.' : !checks.long ? 'Use 12 or more characters for a stronger password.' : diversity < 3 ? 'Add uppercase, lowercase, numbers, and symbols.' : 'Good password composition.';
  return { strength, hint };
};

export const PasswordStrength = ({ password }) => {
  if (!password) return null;
  const { strength, hint } = assessPassword(password);
  const color = strength === 'Strong' ? 'text-emerald-700 bg-emerald-100' : strength === 'Medium' ? 'text-amber-700 bg-amber-100' : 'text-rose-700 bg-rose-100';
  return <p className="text-[11px] mt-1" aria-live="polite"><span className={`inline-flex px-1.5 py-0.5 rounded font-bold ${color}`}>{strength}</span> <span className="text-slate-500">{hint}</span></p>;
};
