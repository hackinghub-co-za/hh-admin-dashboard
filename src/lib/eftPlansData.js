// EFT payment plans (supabase/076_expected_total_payment.sql, 2026-12-02):
// members who pay by EFT on a fixed day of the month. Admin only; shown on
// the Finances tab as "Upcoming EFT Payments".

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
  }));
}

/** Creates or changes a member's plan. */
export async function saveEftPaymentPlan({ email, paymentDay, monthlyAmount, startsOn, notes }) {
  const { error } = await supabase.rpc('set_eft_payment_plan', {
    p_email: email.trim().toLowerCase(),
    p_payment_day: Number(paymentDay),
    p_monthly_amount: Number(monthlyAmount),
    p_starts_on: startsOn || null,
    p_notes: notes || null,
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
