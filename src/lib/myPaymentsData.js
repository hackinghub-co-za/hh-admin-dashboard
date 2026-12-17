// My Payments (supabase/122_my_payments.sql): a member's own payments, plan
// and balance, and "I've paid" reports that the founder confirms or declines.

import { supabase } from './supabase';

const num = (v) => (v === null || v === undefined ? null : Number(v));
const PROOF_BUCKET = 'payment-proofs';

/** Member: their own payments summary, plan, history and recent reports. */
export async function fetchMyPayments() {
  const { data, error } = await supabase.rpc('get_my_payments');
  if (error) throw error;
  const d = data || {};
  return {
    name: d.name || '',
    status: d.status || '',
    expectedTotal: num(d.expected_total),
    owed: num(d.owed) || 0,
    paidTotal: num(d.paid_total) || 0,
    plan: d.plan ? {
      frequency: d.plan.frequency || 'monthly',
      paymentDay: d.plan.payment_day,
      amount: num(d.plan.amount),
      nextDue: d.plan.next_due,
      amountDue: num(d.plan.amount_due),
      paymentsLeft: d.plan.payments_left,
      overdue: !!d.plan.overdue,
      missedDue: d.plan.missed_due,
      startsOn: d.plan.starts_on,
    } : null,
    lastPayfast: d.last_payfast ? { date: d.last_payfast.date, amount: num(d.last_payfast.amount) } : null,
    history: (d.history || []).map((h) => ({ date: h.date, amount: num(h.amount), method: h.method, label: h.label || '' })),
    reports: (d.reports || []).map((r) => ({ id: r.id, amount: num(r.amount), paidOn: r.paid_on, status: r.status, note: r.note || '', decisionNote: r.decision_note || '', hasProof: !!r.has_proof })),
  };
}

/** Member: report an EFT, with an optional proof of payment file. */
export async function reportMyPayment({ email, amount, paidOn, note, file }) {
  let proofPath = null;
  if (file) {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'png';
    proofPath = `${email.toLowerCase()}/${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from(PROOF_BUCKET).upload(proofPath, file, { contentType: file.type || undefined });
    if (upErr) throw upErr;
  }
  const { error } = await supabase.rpc('report_my_payment', { p_amount: Number(amount), p_paid_on: paidOn, p_note: note || null, p_proof_path: proofPath });
  if (error) throw error;
}

/** Admin: reports waiting for a decision, oldest first. */
export async function fetchPendingPaymentReports() {
  const { data, error } = await supabase
    .from('payment_reports')
    .select('id, email, amount, paid_on, note, proof_path, created_at')
    .eq('status', 'pending')
    .order('created_at');
  if (error) throw error;
  return (data || []).map((r) => ({ id: r.id, email: r.email, amount: num(r.amount), paidOn: r.paid_on, note: r.note || '', proofPath: r.proof_path, createdAt: r.created_at }));
}

/** Admin: a short-lived link to view a proof of payment. */
export async function paymentProofUrl(path) {
  const { data, error } = await supabase.storage.from(PROOF_BUCKET).createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}

export async function confirmPaymentReport(id, amount) {
  const { error } = await supabase.rpc('confirm_payment_report', { p_id: id, p_amount: amount ?? null });
  if (error) throw error;
}

export async function declinePaymentReport(id, note) {
  const { error } = await supabase.rpc('decline_payment_report', { p_id: id, p_note: note || null });
  if (error) throw error;
}
