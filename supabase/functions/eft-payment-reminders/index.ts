// Hacking Hub Admin Dashboard - EFT Payment Reminders
//
// Deploy with: supabase functions deploy eft-payment-reminders --no-verify-jwt
// Requires RESEND_API_KEY and CRON_SECRET, both already set for the other
// email functions. (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected.)
//
// Run daily at 07:00 SAST by pg_cron (076_expected_total_payment.sql,
// eft-payment-reminders-daily). For members on an EFT payment plan:
//   - 'upcoming': a reminder 3 days before the due date, with the bank
//     details and their reference, unless they've already paid for it.
//   - 'overdue': a friendly nudge from 3 days after a missed due date,
//     once per due date.
// get_eft_reminders_due() decides who gets what; every send is written to
// eft_reminder_log so a reminder never goes twice. Siya then gets one
// summary of what was sent and who is still overdue (no email on a day
// with nothing to report).
//
// Body: {} for a normal run, or { "dryRun": true } to get back what would be
// sent without sending or logging anything.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const FROM_ADDRESS = 'Siya from Hacking Hub <siya@hackinghub.co.za>';
const REPLY_TO = 'siya@hackinghub.co.za';
const SUMMARY_TO = 'siya@hackinghub.co.za';

// Same details as the member portal's "Pay via EFT" card.
const BANK = [
  ['Bank', 'FNB / RMB'],
  ['Account holder', 'Hacker Hub Pty Ltd'],
  ['Account type', 'Gold Business Account'],
  ['Account number', '63200814803'],
  ['Branch code', '250655'],
];

type Reminder = {
  email: string;
  full_name: string;
  kind: 'upcoming' | 'overdue';
  due_date: string;
  amount: number;
  money_owed: number | null;
  expected_total: number | null;
  payments_left: number | null;
  to_send: boolean;
};

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const rand = (n: number) => `R${Number(n).toLocaleString('en-ZA', { maximumFractionDigits: 2 }).replace(/ /g, ' ')}`;

function longDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Johannesburg' });
}
function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long', timeZone: 'Africa/Johannesburg' });
}

function bankTable(reference: string): string {
  const rows = [...BANK, ['Reference', reference]]
    .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#5d6385;font-size:13px;">${k}</td><td style="padding:6px 0;font-weight:700;font-family:Menlo,Consolas,monospace;font-size:14px;">${esc(v)}</td></tr>`)
    .join('');
  return `<table style="border-collapse:collapse;margin:16px 0;background:#f4f5fb;border-radius:8px;padding:12px 16px;display:block;">${rows}</table>`;
}

function balanceLine(r: Reminder): string {
  if (r.expected_total === null || r.money_owed === null) return '';
  const after = Math.max(0, r.money_owed - r.amount);
  if (after <= 0) return '<p>This is your <strong>final payment</strong>. After it, your package is fully paid. 🎉</p>';
  return `<p>After this payment you'll have ${rand(after)} left on your package.</p>`;
}

export function reminderSubject(r: Reminder): string {
  return r.kind === 'upcoming'
    ? `Your Hacking Hub payment of ${rand(r.amount)} is due on ${shortDate(r.due_date)}`
    : `Checking in on your ${shortDate(r.due_date)} payment`;
}

export function reminderHtml(r: Reminder): string {
  const first = (r.full_name || '').trim().split(/\s+/)[0];
  const greeting = first && !first.includes('@') ? `Hi ${esc(first)},` : 'Hi,';
  const reference = r.full_name && !r.full_name.includes('@') ? r.full_name : r.email;
  const body = r.kind === 'upcoming'
    ? `
      <p>${greeting}</p>
      <p>Just a friendly reminder that your Hacking Hub payment of <strong>${rand(r.amount)}</strong> is due on <strong>${longDate(r.due_date)}</strong>.</p>
      ${balanceLine(r)}
      <p>You can pay by EFT using these details:</p>
      ${bankTable(reference)}
      <p>Already paid? Thank you, you can ignore this email.</p>
      <p>If money is tight this month, just reply to this email and we'll work something out together.</p>`
    : `
      <p>${greeting}</p>
      <p>We haven't seen your payment of <strong>${rand(r.amount)}</strong> that was due on <strong>${longDate(r.due_date)}</strong> yet.</p>
      <p>If you've already paid, thank you. It may just not be recorded yet, so please reply with your proof of payment and we'll update it.</p>
      <p>If you haven't, you can pay by EFT using these details:</p>
      ${bankTable(reference)}
      <p>And if things are tough right now, please reply and tell me. We'd much rather adjust your plan than see you fall behind.</p>`;
  return `
    <div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1b1d3a;max-width:560px;">
      ${body}
      <p style="margin-top:20px;">Siya<br><span style="font-size:13px;color:#5d6385;">Founder, Hacking Hub</span></p>
    </div>`;
}

function summaryHtml(sent: Reminder[], failed: Reminder[], overdue: Reminder[]): string {
  const li = (r: Reminder, extra = '') => `<li><strong>${esc(r.full_name)}</strong>: ${rand(r.amount)} due ${shortDate(r.due_date)}${extra}</li>`;
  const section = (title: string, rows: Reminder[], fn: (r: Reminder) => string) =>
    rows.length ? `<p style="margin-bottom:4px;"><strong>${title}</strong></p><ul style="margin-top:4px;">${rows.map(fn).join('')}</ul>` : '';
  return `
    <div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1b1d3a;max-width:560px;">
      <p>Good morning,</p>
      ${section(`Reminders sent today (${sent.length})`, sent, (r) => li(r, r.kind === 'overdue' ? ' (overdue nudge)' : ''))}
      ${section(`Failed to send (${failed.length})`, failed, (r) => li(r))}
      ${section(`Still overdue (${overdue.length})`, overdue, (r) => li(r))}
      <p style="color:#5d6385;font-size:13px;">If someone has paid, record it with Record EFT on the Finances tab and they'll drop off this list.</p>
    </div>`;
}

async function sendEmail(resendKey: string, to: string, subject: string, html: string): Promise<void> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM_ADDRESS, reply_to: REPLY_TO, to, subject, html }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const cronSecret = Deno.env.get('CRON_SECRET');
  if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response('Unauthorized', { status: 401 });
  }

  const resendKey = Deno.env.get('RESEND_API_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!resendKey || !supabaseUrl || !serviceRoleKey) {
    console.error('eft-payment-reminders: missing required secrets');
    return new Response('Not configured', { status: 500 });
  }

  let dryRun = false;
  try {
    dryRun = (await req.json())?.dryRun === true;
  } catch { /* empty body = normal run */ }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data, error } = await admin.rpc('get_eft_reminders_due');
  if (error) {
    console.error('eft-payment-reminders: lookup failed', error.message);
    return new Response('Lookup failed', { status: 500 });
  }
  const rows = ((data || []) as Reminder[]).map((r) => ({
    ...r,
    amount: Number(r.amount),
    money_owed: r.money_owed === null ? null : Number(r.money_owed),
    expected_total: r.expected_total === null ? null : Number(r.expected_total),
  }));
  const toSend = rows.filter((r) => r.to_send);
  const overdue = rows.filter((r) => r.kind === 'overdue');

  if (dryRun) {
    return new Response(JSON.stringify({
      dryRun: true,
      wouldSend: toSend.map((r) => ({ to: r.email, subject: reminderSubject(r), kind: r.kind })),
      overdue: overdue.map((r) => ({ name: r.full_name, due: r.due_date, amount: r.amount })),
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  const sent: Reminder[] = [];
  const failed: Reminder[] = [];
  for (const r of toSend) {
    try {
      await sendEmail(resendKey, r.email, reminderSubject(r), reminderHtml(r));
      const { error: logError } = await admin.from('eft_reminder_log')
        .insert({ email: r.email, kind: r.kind, due_date: r.due_date, amount: r.amount });
      if (logError) console.error('eft-payment-reminders: log failed', r.email, logError.message);
      sent.push(r);
    } catch (e) {
      console.error('eft-payment-reminders: send failed', r.email, e instanceof Error ? e.message : e);
      failed.push(r);
    }
  }

  if (sent.length || failed.length || overdue.length) {
    const subject = `EFT payments: ${sent.length} reminder${sent.length === 1 ? '' : 's'} sent, ${overdue.length} overdue`;
    try {
      await sendEmail(resendKey, SUMMARY_TO, subject, summaryHtml(sent, failed, overdue));
    } catch (e) {
      console.error('eft-payment-reminders: summary failed', e instanceof Error ? e.message : e);
    }
  }

  return new Response(JSON.stringify({ sent: sent.length, failed: failed.length, overdue: overdue.length }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  });
});
