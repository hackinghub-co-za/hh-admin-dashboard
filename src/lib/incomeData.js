// Monthly income from every source (supabase/037_expenses.sql,
// get_monthly_income): PayFast and EFT member payments (net of refunds),
// waiting-list deposits, website consultations and other income. Admin only.

import { supabase } from './supabase';

export const INCOME_SOURCES = [
  { key: 'payfast', label: 'PayFast', color: 'var(--accent-cyan)' },
  { key: 'eft', label: 'EFT', color: 'var(--warning)' },
  { key: 'deposits', label: 'Deposits', color: '#a78bfa' },
  { key: 'consultations', label: 'Consultations', color: 'var(--info)' },
  { key: 'otherIncome', label: 'Other income', color: '#f472b6' },
];

/** 'YYYY-MM' for a Date, in local time. */
export const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** One row per calendar month from `from` to `to` (inclusive), keyed 'YYYY-MM'. */
export async function fetchMonthlyIncome(from, to) {
  const iso = (d) => `${monthKey(d)}-01`;
  const { data, error } = await supabase.rpc('get_monthly_income', { p_from: iso(from), p_to: iso(to) });
  if (error) throw error;
  return (data || []).map((r) => ({
    month: String(r.month).slice(0, 7),
    payfast: Number(r.payfast) || 0,
    eft: Number(r.eft) || 0,
    deposits: Number(r.deposits) || 0,
    consultations: Number(r.consultations) || 0,
    otherIncome: Number(r.other_income) || 0,
    total: Number(r.total) || 0,
  }));
}
