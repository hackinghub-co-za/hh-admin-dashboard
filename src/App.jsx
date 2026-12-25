import React, { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from './lib/supabase';
import Sidebar from './components/Sidebar';
import Login from './views/Login';
import LegalPage from './views/LegalPage';
import AdminDashboard from './views/Admin/AdminDashboard';
import MemberPortal from './views/Member/MemberPortal';
import FirstRunOnboarding from './components/FirstRunOnboarding';
import OffboardingSequence from './components/OffboardingSequence';
import ProfileGate from './components/ProfileGate';
import WeeklyUpdateGate from './components/WeeklyUpdateGate';
import GemmaWidget from './components/GemmaWidget';
import { checkOnboardingStatus, markOnboardingComplete, getMyGettingStartedGraceStartedAt, fetchMyOnboardingSteps, ONBOARDING_STEPS } from './lib/onboardingData';
import { checkOffboardingPending, submitExitFeedback } from './lib/offboardingData';
import { fetchProfileGateMissing } from './lib/profileGateData';
import { fetchMyWeeklyUpdateStatus } from './lib/weeklyUpdateData';
import { amIRoadmapExcluded } from './lib/roadmapExclusionsData';
import { logMobileBlock } from './lib/portalEventsData';
import { getMyRole } from './lib/teamData';
import { Compass, Monitor } from 'lucide-react';
import logo from './assets/hacking-hub-logo-sm.png';

// The portal isn't built responsively - tables, the sidebar, and dense
// dashboards all assume a real desktop viewport. Rather than ship a broken
// experience, phones/small tablets are turned away with a plain "use
// desktop" screen instead of Login. Checks both a mobile-flavored user
// agent (catches a phone even in landscape, where width alone might clear
// the breakpoint) and raw viewport width (catches a resized/narrow desktop
// window, which is equally unusable here) - either signal is enough to block.
const MOBILE_BREAKPOINT_PX = 768;
function isMobileViewport() {
  const ua = navigator.userAgent || navigator.vendor || '';
  return /android|iphone|ipad|ipod|iemobile|blackberry|opera mini|mobile/i.test(ua) || window.innerWidth < MOBILE_BREAKPOINT_PX;
}

// Full portal access stays open this long past a member's first-login intro
// (or, for anyone already active before this feature shipped, this long
// past the day it shipped - see getting_started_grace_started_at,
// 006_onboarding.sql PART 3) before the Getting Started checklist becomes a
// hard block instead of a dismissible card.
const GETTING_STARTED_GRACE_DAYS = 3;

export default function App() {
  const [user, setUser] = useState(null);
  const [providerToken, setProviderToken] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  // A request to land on the Tasks board with a card open and/or filtered to
  // the signed-in person's tasks (from the notification bell or the
  // Dashboard's "My open tasks" tile). TaskBoard clears it once applied.
  const [taskFocus, setTaskFocus] = useState(null);
  const openTask = (taskId) => { setTaskFocus({ taskId, assignee: null }); setActiveTab('tasks'); };
  const openMyTasks = () => { setTaskFocus({ taskId: null, assignee: 'me' }); setActiveTab('tasks'); };
  const clearTaskFocus = useCallback(() => setTaskFocus(null), []);
  const [loading, setLoading] = useState(true);
  // True only for the Mock Admin/Member dev bypass, which has no real Supabase
  // session - `providerToken` alone isn't reliable for this since Supabase only
  // returns it right after the OAuth redirect, not on session restore.
  const [isMockSession, setIsMockSession] = useState(false);
  // A community_manager/mentor/admin account can also just be a real
  // community member - Thakgalang, for instance, keeps her own roadmap,
  // 1-on-1s, and competitions as Thakgalang the member, on the same email
  // as Thakgalang the Community Manager. staffViewActive is which side of
  // that they're currently looking at; the toggle to flip it lives in
  // Sidebar's profile section, shown whenever the account has a non-member
  // role at all. Defaults to the staff view on sign-in, same as before this
  // existed.
  const [staffViewActive, setStaffViewActive] = useState(true);
  const handleToggleStaffView = () => {
    setStaffViewActive((v) => !v);
    setActiveTab('dashboard');
  };
  // Set when a real (non-mock) sign-in is rejected because the email isn't a
  // recognized active member - shown on the login screen.
  const [accessDeniedMessage, setAccessDeniedMessage] = useState(null);
  // Gates the member layout behind the first-login onboarding sequence. Admins
  // never see this. Doubles as the "Replay Intro" trigger from the sidebar.
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  // Gates the member layout behind the farewell/exit-feedback screen when an
  // admin has set this member's status to 'Leaving'. Takes priority over the
  // onboarding gate - a departing member doesn't need the welcome animation.
  const [needsOffboarding, setNeedsOffboarding] = useState(false);
  // Gates the member layout behind the "One last step" form until gender,
  // location, employment status and qualification are all filled in
  // (109_qualifications.sql PART 2). Comes after the welcome intro and never
  // applies to staff, mock sessions or a member who is leaving. Fails open on
  // a check error, like every other gate here.
  const [needsProfileGate, setNeedsProfileGate] = useState(false);
  // Weekly Updates (112_weekly_updates.sql): the week's Sunday when this
  // member still owes an update, null otherwise.
  const [weeklyUpdateWeek, setWeeklyUpdateWeek] = useState(null);
  // Hard-blocks the member layout down to just Dashboard/Meetings/Members
  // (Sidebar + MemberPortal both read this) once a member is
  // GETTING_STARTED_GRACE_DAYS past their grace start and still hasn't
  // finished the Getting Started checklist. Never true for admins or mock
  // sessions. Unlike needsOnboarding/needsOffboarding this doesn't gate the
  // whole layout pre-render - two of the six steps need the real Meetings
  // and Members tabs to actually complete.
  const [gettingStartedGateActive, setGettingStartedGateActive] = useState(false);
  // Whole days left before the hard gate above kicks in (null once the
  // checklist is done, or before the one-time intro finishes) - lets
  // MemberPortal show a "you're about to lose most of the portal" warning
  // ahead of time instead of the gate just appearing with no notice, which
  // is how a lot of members ended up locked to Dashboard/Meetings/Members
  // without understanding why.
  const [gettingStartedDaysRemaining, setGettingStartedDaysRemaining] = useState(null);
  // Whether this member has opted out of the Roadmap track entirely
  // (079_roadmap_exclusions.sql, admin-managed) - Sidebar hides the My
  // Roadmap tab and MemberPortal hides its Dashboard preview tile when
  // true. Never true for admins/staff or mock sessions. Fails open to
  // false on a check error, same philosophy as every other gate here -
  // a transient error should never hide a real tab from someone who's
  // entitled to see it.
  const [roadmapExcluded, setRoadmapExcluded] = useState(false);
  // One-shot signal: set when a member picks "Set Up My Profile" at the end of
  // onboarding, so the Members tab opens with the edit form already up instead
  // of just landing on the tab. MemberPortal clears it once handled.
  const [autoOpenProfileEdit] = useState(false);
  // Re-checked live (resize + orientation change) rather than once on mount,
  // so rotating a tablet or resizing a window updates the gate immediately
  // instead of requiring a reload.
  const [isMobile, setIsMobile] = useState(isMobileViewport);

  useEffect(() => {
    const handleResize = () => setIsMobile(isMobileViewport());
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  // Anonymous-safe (see log_mobile_block() in 050_portal_events.sql) -
  // fires once per page load the first time the wall actually shows, not
  // on every resize flip (someone dragging a window narrower and back
  // shouldn't inflate the count). A ref rather than state here on purpose:
  // this guard doesn't need to trigger a re-render, just persist across
  // renders, and setting it synchronously inside the effect is exactly
  // what the set-state-in-effect lint rule warns against.
  const mobileBlockLoggedRef = useRef(false);
  useEffect(() => {
    if (isMobile && !mobileBlockLoggedRef.current) {
      mobileBlockLoggedRef.current = true;
      logMobileBlock().catch(() => {});
    }
  }, [isMobile]);

  useEffect(() => {
    // Members are only let in if `is_member_allowed` (Supabase RPC) says so - it
    // treats member_profiles as the allow-list: no row, or a row marked 'Left',
    // means access is denied. Admins skip this check (unaffected, same as before).
    // Only a definitive "not allowed" result signs the member out - a failure to
    // even complete the check (network blip, transient Supabase error) does NOT.
    // This function reruns on every background token refresh, not just a fresh
    // login (see onAuthStateChange below), so treating a transient check failure
    // as a denial was signing already-legitimate members out mid-session over
    // nothing, forcing them back through the full Google OAuth screen for no
    // reason - that's the "why do I have to keep signing in" bug.
    const resolveSession = async (session) => {
      setAccessDeniedMessage(null);

      if (!session) {
        setUser(null);
        setProviderToken(null);
        setLoading(false);
        return;
      }

      const email = session.user.email;
      // Real role from profiles.role (supabase/067_permission_scopes.sql) -
      // NOT guessed from the email domain any more. That domain guess used
      // to auto-grant full admin to any @hackinghub.co.za sign-in; now a
      // fresh sign-in always starts as 'member' server-side (handle_new_user()),
      // and the founder assigns admin/community_manager/mentor explicitly
      // via the Team & Roles tab. Same "fail toward the safe default, don't
      // hard-block sign-in over a transient error" philosophy as the checks
      // below - a failed role fetch just means "treat as a plain member for
      // this session," never the reverse.
      let role = 'member';
      try {
        role = (await getMyRole()) || 'member';
      } catch (err) {
        console.error('Role check failed - defaulting to member for this session:', err.message);
      }
      const isStaff = role !== 'member';

      if (!isStaff) {
        let allowed = true;
        let checkFailed = false;
        try {
          const { data, error } = await supabase.rpc('is_member_allowed', { check_email: email });
          if (error) throw error;
          allowed = data === true;
        } catch (err) {
          console.error('Membership check failed - not signing out over a transient error:', err.message);
          checkFailed = true;
        }

        if (!checkFailed && !allowed) {
          // A member paused for a late plan payment (076_expected_total_payment.sql)
          // is told why and how to pay, read while still signed in.
          const block = await supabase.rpc('get_my_payment_block').then(({ data }) => data, () => null);
          await supabase.auth.signOut();
          if (block?.due) {
            const due = new Date(`${block.due}T12:00:00Z`).toLocaleDateString('en-ZA', { day: 'numeric', month: 'long' });
            const amount = Number(block.amount) > 0 ? ` of R${Number(block.amount).toLocaleString('en-ZA')}` : '';
            setAccessDeniedMessage(
              `Your portal access is paused because your payment${amount} due on ${due} is more than 3 days late. It comes back by itself as soon as your payment is in. Pay by EFT to Hacker Hub Pty Ltd, FNB account 63200814803, branch 250655, with your full name as the reference. Questions? Email siya@hackinghub.co.za.`
            );
          } else {
            setAccessDeniedMessage(
              "This Google account isn't recognized as an active Hacking Hub member. If you believe this is a mistake, contact an admin."
            );
          }
          setUser(null);
          setProviderToken(null);
          setLoading(false);
          return;
        }
      }

      if (isStaff) {
        setNeedsOnboarding(false);
        setNeedsOffboarding(false);
        setNeedsProfileGate(false);
        setWeeklyUpdateWeek(null);
        setGettingStartedGateActive(false);
        setRoadmapExcluded(false);
      } else {
        try {
          setRoadmapExcluded(await amIRoadmapExcluded());
        } catch (err) {
          console.error('Roadmap exclusion check failed - not hiding the tab over a transient error:', err.message);
          setRoadmapExcluded(false);
        }

        let offboarding = false;
        try {
          offboarding = await checkOffboardingPending(email);
        } catch (err) {
          // If the check itself fails, don't force a farewell screen on a member
          // who isn't actually leaving.
          console.error('Offboarding status check failed:', err.message);
        }
        setNeedsOffboarding(offboarding);

        let profileGate = false;
        if (!offboarding) {
          try {
            profileGate = (await fetchProfileGateMissing()).length > 0;
          } catch (err) {
            console.error('Profile gate check failed - not blocking over a transient error:', err.message);
          }
        }
        setNeedsProfileGate(profileGate);

        let weeklyWeek = null;
        if (!offboarding) {
          try {
            const status = await fetchMyWeeklyUpdateStatus();
            if (status.due) weeklyWeek = status.weekEnding;
          } catch (err) {
            console.error('Weekly update check failed - not blocking over a transient error:', err.message);
          }
        }
        setWeeklyUpdateWeek(weeklyWeek);

        let stillOnboarding = true;
        if (offboarding) {
          setNeedsOnboarding(false);
          setGettingStartedGateActive(false);
        } else {
          try {
            const completed = await checkOnboardingStatus(email);
            stillOnboarding = !completed;
            setNeedsOnboarding(stillOnboarding);
          } catch (err) {
            // If the check itself fails, don't block a legitimate member from
            // getting into the portal over a one-time welcome animation.
            console.error('Onboarding status check failed:', err.message);
            setNeedsOnboarding(false);
          }

          // Getting Started hard gate - only relevant once the one-time
          // intro is done (stillOnboarding false), same "fail open on a
          // transient error" philosophy as is_member_allowed/onboarding
          // above: any check failure here just leaves the gate as it was,
          // never locks someone out over a network blip.
          if (!stillOnboarding) {
            try {
              const [graceStartedAt, steps] = await Promise.all([
                getMyGettingStartedGraceStartedAt(),
                fetchMyOnboardingSteps(),
              ]);
              const allStepsDone = ONBOARDING_STEPS.every((s) => !!steps[s.key]);
              const daysSinceGraceStart = graceStartedAt
                ? (Date.now() - new Date(graceStartedAt).getTime()) / (1000 * 60 * 60 * 24)
                : 0;
              setGettingStartedGateActive(!allStepsDone && daysSinceGraceStart > GETTING_STARTED_GRACE_DAYS);
              setGettingStartedDaysRemaining(allStepsDone ? null : GETTING_STARTED_GRACE_DAYS - daysSinceGraceStart);
            } catch (err) {
              console.error('Getting Started gate check failed - not blocking over a transient error:', err.message);
              setGettingStartedGateActive(false);
              setGettingStartedDaysRemaining(null);
            }
          } else {
            setGettingStartedGateActive(false);
            setGettingStartedDaysRemaining(null);
          }
        }
      }

      // Google sends its own account name on every sign-in, so a name
      // corrected by an admin on profiles.full_name would otherwise be
      // overwritten in the sidebar, greetings and check-ins. Prefer the
      // profiles row; fall back to Google's name if it can't be read.
      let userMetadata = session.user.user_metadata;
      try {
        const { data: ownProfile } = await supabase.from('profiles').select('full_name').eq('id', session.user.id).maybeSingle();
        const profileName = (ownProfile?.full_name || '').trim();
        if (profileName) userMetadata = { ...userMetadata, full_name: profileName };
      } catch (err) {
        console.error('Could not load profile name - using the Google name:', err.message);
      }

      setUser({
        email,
        user_metadata: userMetadata,
        role,
      });
      setProviderToken(session.provider_token || null);
      setIsMockSession(false);
      setLoading(false);

      // Google only includes a refresh token on this redirect when this
      // account/scope combination hasn't been authorized before, or when
      // AdminDashboard's "Enable Daily Calendar Sync" button forced
      // prompt=consent to get one reissued (073_admin_calendar_sync.sql).
      // Opportunistically persist it whenever it shows up for admin/mentor -
      // that's the only durable credential the daily sync-last-1on1-dates
      // cron has to work with; a plain sign-in never surfaces one again
      // once Google's already handed it over the first time. Fire-and-forget:
      // never block sign-in on this, and a failure here just means the
      // consent flow needs to be run again later.
      if (session.provider_refresh_token && (role === 'admin' || role === 'mentor')) {
        supabase.functions
          .invoke('store-calendar-sync-token', { body: { refresh_token: session.provider_refresh_token } })
          .catch((err) => console.error('Could not store calendar sync token:', err.message));
      }
    };

    // Check initial active session
    supabase.auth.getSession().then(({ data: { session } }) => {
      resolveSession(session);
    });

    // Listen for Auth changes - this also fires on Supabase's periodic silent token
    // refresh, so a member marked 'Left' while already signed in gets caught here
    // too, not just on their next fresh login.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      resolveSession(session);
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, []);

  // A background/inactive tab's session token can go stale past its ~1 hour
  // expiry while the tab isn't focused - supabase-js's own auto-refresh timer
  // can be throttled by the browser while backgrounded. Without this, the
  // member's next click after returning to the tab would be the one that
  // discovers the token is dead, surfacing as a raw "permission denied"
  // error. Calling getSession() on focus proactively refreshes it (supabase-js
  // does this internally when the stored session is expired) before that can
  // happen - onAuthStateChange above then re-runs resolveSession with the
  // refreshed session automatically.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        supabase.auth.getSession();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProviderToken(null);
    setIsMockSession(false);
    setActiveTab('dashboard');
  };

  // Callback to handle quick mock dev login
  const handleMockLogin = (mockUser) => {
    setUser(mockUser);
    setProviderToken(null);
    setIsMockSession(true);
    setAccessDeniedMessage(null);
    setActiveTab('dashboard');
    // Mock Member skips straight to the normal portal rather than auto-showing
    // onboarding every time - it was getting in the way of everyday mock testing.
    // The onboarding sequence still exists and still works under Mock Member;
    // trigger it on demand via the "Replay Intro" button in the sidebar instead.
    // "Mock Member (Leaving)" still shows the farewell screen as before.
    setNeedsOffboarding(!!mockUser.mockLeaving);
    setNeedsProfileGate(false);
    setWeeklyUpdateWeek(null);
    setNeedsOnboarding(false);
    setGettingStartedGateActive(false);
  };

  // Fires when the first-run flow finishes. `nextTab` is where to land:
  // 'meetings' when they chose to book a first one-on-one, else 'dashboard'.
  // The flow asks everything the profile gate needs, so the gate is checked
  // again here rather than trusting the answer from sign-in.
  const handleOnboardingDone = async (nextTab = 'dashboard') => {
    if (!isMockSession) {
      try {
        await markOnboardingComplete();
      } catch (err) {
        console.error('Failed to persist onboarding completion:', err.message);
      }
      try {
        setNeedsProfileGate((await fetchProfileGateMissing()).length > 0);
      } catch (err) {
        console.error('Profile gate re-check failed - leaving it as it was:', err.message);
      }
    }
    setNeedsOnboarding(false);
    setActiveTab(nextTab === 'meetings' ? 'meetings' : 'dashboard');
  };


  // "Replay Intro" from the sidebar - re-shows the sequence without touching
  // the persisted `onboarded_at` flag.
  const handleReplayIntro = () => setNeedsOnboarding(true);

  // Fires from MemberPortal the instant a gated member finishes their 6th
  // Getting Started step - unlocks the full sidebar/portal live, same
  // session, no reload or re-login needed.
  const handleGettingStartedComplete = () => setGettingStartedGateActive(false);

  // Fires from OffboardingSequence's "Submit & Disconnect" / "Just Disconnect".
  // Finalizes the member's own row to status = 'Left' (or no-ops under a mock
  // session), then signs them out - access is already revoked from this point,
  // so there's nothing left for them to do in the portal.
  const handleExitDone = async ({ rating, feedback }) => {
    if (!isMockSession) {
      await submitExitFeedback({ rating, feedback });
    }
    await handleLogout();
    setNeedsOffboarding(false);
  };

  // Public, unauthenticated legal pages required for Google OAuth verification -
  // rendered ahead of the session/loading check so they don't wait on Supabase
  // and are reachable with zero auth, for both real visitors and Google's review.
  if (window.location.pathname === '/privacy') {
    return <LegalPage page="privacy" />;
  }
  if (window.location.pathname === '/terms') {
    return <LegalPage page="terms" />;
  }

  // Turn away phones/small windows before Login even mounts - no session
  // gets a chance to start, and no Supabase call fires, on a layout that
  // isn't built to handle it.
  if (isMobile) {
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          background: 'radial-gradient(circle at center, #1c1e42 0%, #0a0b1c 100%)',
          padding: '20px',
        }}
      >
        <div
          className="glass-card"
          style={{
            width: '100%',
            maxWidth: '440px',
            padding: '40px 32px',
            textAlign: 'center',
            border: '1px solid rgba(var(--accent-rgb), 0.15)',
          }}
        >
          <img
            src={logo}
            alt="Hacking Hub"
            style={{ width: '72px', height: '72px', objectFit: 'cover', borderRadius: 'var(--border-radius-lg)', marginBottom: '20px', boxShadow: '0 0 30px rgba(var(--accent-rgb), 0.2)' }}
          />
          <Monitor size={32} color="var(--accent-cyan)" style={{ marginBottom: '16px' }} />
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, marginBottom: '10px' }}>
            Please Use a Desktop
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6 }}>
            The Hacking Hub portal isn't built for mobile yet - dashboards, tables, and charts need
            a proper desktop screen to work right. Open this site on a laptop or desktop computer to
            sign in.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg-primary)', color: 'var(--accent-cyan)' }}>
        <div style={{ textAlign: 'center' }}>
          <Compass className="animate-spin" size={40} style={{ marginBottom: '16px', animation: 'spin 2s linear infinite' }} />
          <div>Initializing Portal...</div>
          <style>{`
            @keyframes spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>
    );
  }

  // Render sign in screen if no session/user exists
  if (!user) {
    return <Login onLoginSuccess={handleMockLogin} accessDeniedMessage={accessDeniedMessage} />;
  }

  // Covers every non-member role (admin/community_manager/mentor) - none
  // of them are real paying community members, so none of them go through
  // the member onboarding/offboarding journey or see Gemma. Which specific
  // tabs each of the three actually gets is decided inside Sidebar/
  // AdminDashboard themselves, off the real role on `user`.
  const isStaff = user.role !== 'member';
  // What actually renders below - a staff account that's flipped the
  // switch to "view as member" sees exactly the same MemberPortal a real
  // member would, same as if isStaff were false outright.
  const showStaffDashboard = isStaff && staffViewActive;

  if (!isStaff && needsOffboarding) {
    return <OffboardingSequence user={user} onDone={handleExitDone} />;
  }

  if (!isStaff && needsOnboarding) {
    return <FirstRunOnboarding user={user} isMockSession={isMockSession} onComplete={handleOnboardingDone} />;
  }

  if (!isStaff && needsProfileGate) {
    return <ProfileGate user={user} onDone={() => setNeedsProfileGate(false)} onLogout={handleLogout} />;
  }

  if (!isStaff && weeklyUpdateWeek) {
    return <WeeklyUpdateGate user={user} weekEnding={weeklyUpdateWeek} onDone={() => setWeeklyUpdateWeek(null)} onLogout={handleLogout} />;
  }

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <Sidebar
        user={user}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout}
        onReplayIntro={!showStaffDashboard ? handleReplayIntro : undefined}
        restrictToOnboarding={!showStaffDashboard && gettingStartedGateActive}
        roadmapExcluded={!showStaffDashboard && roadmapExcluded}
        isMockSession={isMockSession}
        staffViewActive={staffViewActive}
        onToggleStaffView={isStaff ? handleToggleStaffView : undefined}
        onOpenTask={openTask}
      />

      {/* Main Panel View Area */}
      {/* member-portal only applies when MemberPortal is actually mounted
          (never for staff viewing their own admin tools). The pressable
          .btn treatment in src/index.css went app-wide, so this no longer
          scopes buttons - it's left in place to scope member-only
          components (DailyQuestionModal's .duo-choice/.duo-continue) that
          have no admin-side equivalent. */}
      <main className={`main-content${showStaffDashboard ? '' : ' member-portal'}`}>
        {/* Dynamic Dashboard views */}
        {showStaffDashboard ? (
          <AdminDashboard activeTab={activeTab} setActiveTab={setActiveTab} providerToken={providerToken} isMockSession={isMockSession} user={user} taskFocus={taskFocus} onTaskFocusConsumed={clearTaskFocus} onOpenTask={openTask} onOpenMyTasks={openMyTasks} />
        ) : (
          <MemberPortal
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            user={user}
            providerToken={providerToken}
            isMockSession={isMockSession}
            autoOpenProfileEdit={autoOpenProfileEdit}
            gettingStartedGateActive={gettingStartedGateActive}
            gettingStartedDaysRemaining={gettingStartedDaysRemaining}
            roadmapExcluded={roadmapExcluded}
            onGettingStartedComplete={handleGettingStartedComplete}
          />
        )}
      </main>

      {/* Gemma - member-only floating assistant, not shown during onboarding/
          offboarding takeovers (this only renders once those gates have passed) */}
      {!showStaffDashboard && <GemmaWidget user={user} isMockSession={isMockSession} activeTab={activeTab} setActiveTab={setActiveTab} />}
    </div>
  );
}
