// Payment plans (supabase/076_expected_total_payment.sql, 2026-12-02):
// members who pay on a fixed day each month, or each week (paymentDay is
// then an ISO weekday, 5 = Friday). Any completed payment, EFT or PayFast,
// counts. Admin only; shown on the Finances tab as "Payment Plans".

import { supabase } from './supabase';

const num = (v) => (v === null || v === undefined ? null : Number(v));

/** Every live plan with its next due date, overdue ones first. */
export async function fetchUpcomingEftPayments() {
  const { data, error } = await supabase.rpc('get_upcoming_eft_payments');
  if (error) throw error;
  return (data || []).map((r) => ({
    email: r.email,
    name: r.full_name,
    paymentDay: r.payment_day,
    monthlyAmount: num(r.monthly_amount),
    startsOn: r.starts_on,
    expectedTotal: num(r.expected_total),
    moneyOwed: num(r.money_owed),
    amountDue: num(r.amount_due),
    paymentsLeft: r.payments_left,
    nextDue: r.next_due,
    lastPaidOn: r.last_paid_on,
    overdue: !!r.overdue,
    missedDue: r.missed_due,
    notes: r.notes || '',
    frequency: r.frequency || 'monthly',
  }));
}

/** Creates or changes a member's plan. */
export async function saveEftPaymentPlan({ email, paymentDay, monthlyAmount, startsOn, notes, frequency }) {
  const { error } = await supabase.rpc('set_eft_payment_plan', {
    p_email: email.trim().toLowerCase(),
    p_payment_day: Number(paymentDay),
    p_monthly_amount: Number(monthlyAmount),
    p_starts_on: startsOn || null,
    p_notes: notes || null,
    p_frequency: frequency === 'weekly' ? 'weekly' : 'monthly',
  });
  if (error) throw error;
}

/** Removes a member's plan. */
export async function removeEftPaymentPlan(email) {
  const { error } = await supabase.rpc('set_eft_payment_plan', {
    p_email: email.trim().toLowerCase(),
    p_payment_day: null,
    p_monthly_amount: null,
  });
  if (error) throw error;
}

/** Late-payment pause: whether it's on, and who is paused right now. */
export async function fetchPaymentBlocking() {
  const [{ data: settings, error: settingsError }, { data: paused, error: pausedError }] = await Promise.all([
    supabase.from('payment_block_settings').select('enabled, days_late').maybeSingle(),
    supabase.from('member_profiles').select('email').not('payment_blocked_at', 'is', null),
  ]);
  if (settingsError) throw settingsError;
  if (pausedError) throw pausedError;
  return {
    enabled: !!settings?.enabled,
    daysLate: settings?.days_late || 3,
    paused: new Set((paused || []).map((p) => p.email.toLowerCase())),
  };
}

/** Turns the late-payment pause on or off; applies straight away. */
export async function setPaymentBlocking(enabled) {
  const { error } = await supabase.rpc('set_payment_blocking', { p_enabled: !!enabled });
  if (error) throw error;
}
