// "Before you go" (supabase/121_retention.sql): members who would otherwise
// leave are offered smaller payments over more months (or a break). Members
// ask from the portal; staff approve, decline, or log an offer when marking
// someone Leaving or Left.

import { supabase } from './supabase';

const num = (v) => (v === null || v === undefined ? null : Number(v));

/** Member: { eligible, monthly, frequency, owed, pending: { amount, at } | null } */
export async function fetchMyPaymentHelp() {
  const { data, error } = await supabase.rpc('get_my_payment_help');
  if (error) throw error;
  return {
    eligible: !!data?.eligible,
    monthly: num(data?.monthly),
    frequency: data?.frequency || 'monthly',
    owed: num(data?.owed) || 0,
    pending: data?.pending ? { amount: num(data.pending.amount), at: data.pending.at } : null,
  };
}

/** Member: ask to pay p_amount per instalment instead. */
export async function requestPaymentStretch(amount, note) {
  const { error } = await supabase.rpc('request_payment_stretch', { p_amount: Number(amount), p_note: note || null });
  if (error) throw error;
}

/** Staff: every attempt, newest first. */
export async function fetchRetentionAttempts() {
  const { data, error } = await supabase
    .from('retention_attempts')
    .select('id, email, source, reason, offer, current_amount, proposed_amount, note, outcome, handled_by, created_at, resolved_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((r) => ({
    id: r.id,
    email: r.email,
    source: r.source,
    reason: r.reason || '',
    offer: r.offer,
    currentAmount: num(r.current_amount),
    proposedAmount: num(r.proposed_amount),
    note: r.note || '',
    outcome: r.outcome,
    createdAt: r.created_at,
    resolvedAt: r.resolved_at,
  }));
}

/** Staff: change the member's plan instalment and record them as kept. */
export async function applyPaymentStretch(email, amount, note) {
  const { error } = await supabase.rpc('apply_payment_stretch', { p_email: email, p_amount: Number(amount), p_note: note || null });
  if (error) throw error;
}

/** Staff: close a member's request without changing their plan. */
export async function declineRetentionRequest(id) {
  const { error } = await supabase
    .from('retention_attempts')
    .update({ outcome: 'declined', resolved_at: new Date().toISOString() })
    .eq('id', id);
  if (error) throw error;
}

/** Staff: record an offer made while marking someone Leaving or Left. */
export async function logRetentionAttempt({ email, reason, offer, outcome, currentAmount, proposedAmount, note }) {
  const { error } = await supabase.from('retention_attempts').insert({
    email: email.toLowerCase(),
    source: 'staff',
    reason: reason || null,
    offer,
    outcome,
    current_amount: currentAmount ?? null,
    proposed_amount: proposedAmount ?? null,
    note: note || null,
    resolved_at: outcome === 'pending' ? null : new Date().toISOString(),
  });
  if (error) throw error;
}
