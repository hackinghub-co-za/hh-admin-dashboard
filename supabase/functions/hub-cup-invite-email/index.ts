// Hacking Hub Admin Dashboard - Hub Cup team invite email
//
// Deploy with: supabase functions deploy hub-cup-invite-email --no-verify-jwt
// Uses RESEND_API_KEY and CRON_SECRET, already set for the other email
// functions. (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected.)
//
// Run every 2 minutes by pg_cron (120_hub_cup.sql,
// hub-cup-invite-email-2min). Emails each member who has been invited to a
// Hub Cup team and not emailed yet (hub_cup_entries.invite_emailed_at IS
// NULL), then stamps invite_emailed_at. A failed send is retried next run.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const FROM_ADDRESS = 'Siya from Hacking Hub <siya@hackinghub.co.za>';
const PORTAL_URL = 'https://portal.hackinghub.co.za';

type Invite = {
  season: string;
  email: string;
  invitee_name: string | null;
  team_name: string;
  captain_name: string;
  teammates: string[];
};

function esc(s: unknown): string {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function inviteSubject(i: Invite): string {
  return `${i.captain_name} invited you to join ${i.team_name} in the Hub Cup`;
}

export function inviteHtml(i: Invite): string {
  const first = (i.invitee_name || '').split(/\s+/)[0];
  const others = i.teammates.filter((n) => n !== i.captain_name);
  const team = others.length
    ? `${esc(i.captain_name)} (captain), ${others.map(esc).join(', ')} and you`
    : `${esc(i.captain_name)} (captain) and you`;
  return `
    <div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1b1d3a;max-width:560px;">
      <div style="background:#12132b;border-radius:12px;padding:24px;margin:0 0 20px;">
        <p style="margin:0 0 6px;font-size:13px;font-weight:700;color:#5ee37a;">The Hub Cup · Season 1</p>
        <p style="margin:0;font-size:24px;font-weight:800;line-height:1.2;color:#ffffff;">You've been invited to join <span style="color:#5ee37a;">${esc(i.team_name)}</span></p>
      </div>
      <p>${first ? `Hi ${esc(first)},` : 'Hi,'}</p>
      <p><strong>${esc(i.captain_name)}</strong> wants you on their team for the Hub Cup, our team capture-the-flag tournament. The team would be ${team}.</p>
      <p>You're only on the team once you accept. Open the portal, go to <strong>Competitions</strong>, and accept or decline the invite at the top of the Hub Cup section.</p>
      <p style="margin:22px 0;">
        <a href="${PORTAL_URL}" style="display:inline-block;background:#17954f;color:#ffffff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:700;">Open the portal</a>
      </p>
      <table style="border-collapse:collapse;margin:0 0 16px;background:#f4f5fb;border-radius:8px;">
        <tr><td style="padding:8px 14px;color:#5d6385;font-size:13px;">Teams lock</td><td style="padding:8px 14px;font-weight:700;">Monday 18 January</td></tr>
        <tr><td style="padding:8px 14px;color:#5d6385;font-size:13px;">Matches</td><td style="padding:8px 14px;font-weight:700;">Wednesday evenings from 27 January</td></tr>
        <tr><td style="padding:8px 14px;color:#5d6385;font-size:13px;">Prize</td><td style="padding:8px 14px;font-weight:700;">R6,000, split between the champions</td></tr>
      </table>
      <p>Not keen? Just decline it in the portal. No hard feelings.</p>
      <p style="margin-top:20px;">Siya<br><span style="font-size:13px;color:#5d6385;">Founder, Hacking Hub</span></p>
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
    console.error('hub-cup-invite-email: missing required secrets');
    return new Response('Not configured', { status: 500 });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const { data, error } = await admin.rpc('get_hub_cup_invites_to_email');
  if (error) {
    console.error('hub-cup-invite-email: lookup failed', error.message);
    return new Response('Lookup failed', { status: 500 });
  }

  let sent = 0;
  for (const i of (data || []) as Invite[]) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: FROM_ADDRESS, reply_to: 'siya@hackinghub.co.za', to: i.email, subject: inviteSubject(i), html: inviteHtml(i) }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
      const { error: stampError } = await admin
        .from('hub_cup_entries')
        .update({ invite_emailed_at: new Date().toISOString() })
        .eq('season', i.season)
        .eq('email', i.email);
      if (stampError) console.error('hub-cup-invite-email: stamp failed', i.email, stampError.message);
      sent++;
    } catch (e) {
      console.error('hub-cup-invite-email: send failed', i.email, e instanceof Error ? e.message : e);
    }
  }
  return new Response(JSON.stringify({ sent }), { status: 200, headers: { 'Content-Type': 'application/json' } });
});
