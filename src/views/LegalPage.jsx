import { useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import logo from '../assets/hacking-hub-logo-sm.png';

// Public, unauthenticated pages required for Google OAuth verification - the
// consent screen's Privacy Policy / Terms of Service links must point to real,
// distinct content (not the app's login screen). Rendered by App.jsx via a
// plain window.location.pathname check, before any Supabase session check, so
// they load instantly for both real visitors and Google's verification review.

const SUPPORT_EMAIL = 'siya@hackinghub.co.za';
const EFFECTIVE_DATE = '16 December 2026';

function Section({ title, children }) {
  return (
    <div style={{ marginBottom: '28px' }}>
      <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '10px' }}>{title}</h2>
      <div style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', lineHeight: 1.7, display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {children}
      </div>
    </div>
  );
}

// The privacy policy lives on the website, which covers the site, the portal
// and the app in one place (hackinghub.co.za/privacy.html). /privacy here
// sends people straight there, so Google's sign-in screen link still works
// and the two can never drift apart again (2026-12-16).
export const PRIVACY_POLICY_URL = 'https://hackinghub.co.za/privacy.html';

function PrivacyRedirect() {
  useEffect(() => {
    window.location.replace(PRIVACY_POLICY_URL);
  }, []);
  return (
    <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
      Taking you to our privacy policy. If nothing happens,{' '}
      <a href={PRIVACY_POLICY_URL} style={{ color: 'var(--accent-cyan)' }}>open it here</a>.
    </p>
  );
}

function TermsOfService() {
  return (
    <>
      <Section title="Acceptance of these terms">
        <p>By signing in to Hacking Hub Portal, you agree to these Terms of Service. If you don't agree, please don't use the app.</p>
      </Section>

      <Section title="What Hacking Hub Portal is">
        <p>Hacking Hub Portal is the membership dashboard for the Hacking Hub cybersecurity coaching community. It gives approved members access to their 1-on-1 mentor session schedule, certification tracking, competitions, community events, a member directory, and membership/subscription management.</p>
      </Section>

      <Section title="Eligibility & your account">
        <p>You must be 18 or older to be a Hacking Hub member. Access is limited to approved Hacking Hub members and admins, and is granted via Google Sign-In. Membership status is controlled by Hacking Hub administrators. You're responsible for keeping your Google Account secure - don't share your account access with anyone else.</p>
      </Section>

      <Section title="Membership & payments">
        <p>Membership fees are processed through PayFast. Recurring subscriptions renew automatically until cancelled. To cancel or ask about a refund, contact us at{' '}
          <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--accent-cyan)' }}>{SUPPORT_EMAIL}</a>.
        </p>
      </Section>

      <Section title="Acceptable use">
        <p>You agree not to: impersonate another member, misuse or scrape information from the member directory, share your account with people outside the community, or use the platform in a way that disrupts other members or Hacking Hub's operations.</p>
      </Section>

      <Section title="Your content">
        <p>You retain ownership of the content you add to your profile (bio, reviews, headshot, etc.). By submitting it, you give Hacking Hub Portal a license to display it to other approved members within the app.</p>
      </Section>

      <Section title="Third-party services">
        <p>Hacking Hub Portal relies on third-party services, including Google (sign-in and calendar sync) and PayFast (payments). We're not responsible for outages or issues originating from these third parties.</p>
      </Section>

      <Section title="Termination">
        <p>We may suspend or terminate access for violating these terms or Hacking Hub's community guidelines. You may request deletion of your account and data at any time.</p>
      </Section>

      <Section title="Disclaimer & limitation of liability">
        <p>Hacking Hub Portal is provided "as is," without warranties of any kind. To the fullest extent permitted by law, Hacking Hub is not liable for indirect or incidental damages arising from your use of the platform.</p>
      </Section>

      <Section title="Governing law">
        <p>These terms are governed by the laws of South Africa.</p>
      </Section>

      <Section title="Changes to these terms">
        <p>We may update these terms from time to time. Continued use of Hacking Hub Portal after a change means you accept the updated terms.</p>
      </Section>
    </>
  );
}

export default function LegalPage({ page }) {
  const isPrivacy = page === 'privacy';

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-primary)', padding: '48px 20px' }}>
      <div style={{ maxWidth: '720px', margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
          <img src={logo} alt="Hacking Hub" style={{ width: '32px', height: '32px', borderRadius: '8px' }} />
          <span style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Hacking Hub Portal</span>
        </div>
        <a href="/" style={{ fontSize: '0.82rem', color: 'var(--accent-cyan)', textDecoration: 'none' }}>&larr; Back to hackinghub.co.za</a>

        <div className="glass-card" style={{ marginTop: '24px', padding: '36px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <ShieldCheck size={20} color="var(--accent-cyan)" />
            <h1 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
            </h1>
          </div>
          {!isPrivacy && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '32px' }}>Effective {EFFECTIVE_DATE}</p>}

          {isPrivacy ? <PrivacyRedirect /> : <TermsOfService />}
        </div>
      </div>
    </div>
  );
}
