// Hacking Hub Admin Dashboard - New Referral Alert
//
// Deploy with: supabase functions deploy referral-alert-email --no-verify-jwt
// Uses RESEND_API_KEY and CRON_SECRET, already set for the other email
// functions. (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected.)
//
// Run every 5 minutes by pg_cron (039_referrals.sql,
// referral-alert-email-5min). Emails Siya once for every Refer a Friend
// submission that hasn't been emailed yet (referrals.notified_at IS NULL),
// then stamps notified_at. A referral whose email fails stays unstamped and
// is retried on the next run.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const FROM_ADDRESS = 'Hacking Hub <siya@hackinghub.co.za>';
const TO_ADDRESS = 'siya@hackinghub.co.za';
const PORTAL_URL = 'https://portal.hackinghub.co.za';
const REWARD = 500; // REFERRAL_REWARD_AMOUNT in src/lib/memberOptions.js

function esc(s: unknown): string {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function safeUrl(u: string): string | null {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

type Referral = {
  id: number;
  referrer_email: string;
  referred_name: string;
  referred_linkedin: string;
  referred_phone: string | null;
  created_at: string;
};

function alertHtml(r: Referral, referrerName: string): string {
  const linkedin = safeUrl(r.referred_linkedin);
  const row = (k: string, v: string) =>
    `<tr><td style="padding:6px 14px 6px 0;color:#6b7096;font-size:13px;vertical-align:top;">${k}</td><td style="padding:6px 0;font-size:14px;">${v}</td></tr>`;
  return `
    <div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1b1d3a;line-height:1.5;max-width:560px;">
      <p style="margin:0;font-family:Menlo,Consolas,monospace;font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#6b7096;">New referral</p>
      <h1 style="font-size:20px;color:#17183c;margin:6px 0 14px;">${esc(referrerName)} referred ${esc(r.referred_name)}</h1>
      <table style="border-collapse:collapse;">
        ${row('Name', `<strong>${esc(r.referred_name)}</strong>`)}
        ${row('Phone', r.referred_phone ? esc(r.referred_phone) : '<span style="color:#6b7096;">Not given</span>')}
        ${row('LinkedIn', linkedin ? `<a href="${esc(linkedin)}" style="color:#1d4ed8;">${esc(r.referred_linkedin)}</a>` : esc(r.referred_linkedin))}
        ${row('Referred by', `${esc(referrerName)} (${esc(r.referrer_email)})`)}
      </table>
      <p style="margin:18px 0 0;font-size:14px;">Reach out while it's fresh. When they join, set the referral to <strong>Joined</strong>, then <strong>Reward Paid Out</strong> once ${esc(referrerName.split(' ')[0])} has been paid the R${REWARD}.</p>
      <p style="margin:18px 0 0;"><a href="${PORTAL_URL}" style="display:inline-block;background:#17954f;color:#ffffff;padding:10px 20px;border-radius:8px;text-decoration:none;font-weight:700;">Open the portal</a></p>
    </div>`;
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
    console.error('referral-alert-email: missing required secrets');
    return new Response('Not configured', { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data: pending, error } = await admin
    .from('referrals')
    .select('id, referrer_email, referred_name, referred_linkedin, referred_phone, created_at')
    .is('notified_at', null)
    .order('created_at')
    .limit(20);
  if (error) {
    console.error('referral-alert-email: lookup failed', error.message);
    return new Response('Lookup failed', { status: 500 });
  }
  if (!pending?.length) return new Response(JSON.stringify({ sent: 0 }), { status: 200 });

  const emails = [...new Set(pending.map((r) => r.referrer_email.toLowerCase()))];
  const { data: profiles } = await admin.from('member_profiles').select('email, full_name').in('email', emails);
  const nameOf = (email: string) =>
    (profiles || []).find((p) => p.email === email.toLowerCase())?.full_name?.trim() || email;

  let sent = 0;
  for (const r of pending as Referral[]) {
    const referrerName = nameOf(r.referrer_email);
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: FROM_ADDRESS,
          to: TO_ADDRESS,
          subject: `New referral: ${r.referred_name} (from ${referrerName})`,
          html: alertHtml(r, referrerName),
        }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
      const { error: stampError } = await admin.from('referrals').update({ notified_at: new Date().toISOString() }).eq('id', r.id);
      if (stampError) console.error('referral-alert-email: stamp failed', r.id, stampError.message);
      sent++;
    } catch (e) {
      console.error('referral-alert-email: send failed', r.id, e instanceof Error ? e.message : e);
    }
  }
  return new Response(JSON.stringify({ sent }), { status: 200, headers: { 'Content-Type': 'application/json' } });
});
