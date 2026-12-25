import { useEffect, useState } from 'react';
import { ChevronLeft, Check, Play, MessageCircle, CalendarCheck, Users } from 'lucide-react';
import logo from '../assets/hacking-hub-logo-sm.png';
import siyaPhoto from '../assets/mentor-siya.jpg';
import { GENDERS, LOCATIONS, AGES, QUALIFICATION_LEVELS, QUALIFICATION_STUDY_YEARS } from '../lib/memberOptions';
import { SCREENS, INTRO_SCREENS, GOALS, WORK_OPTIONS, HOURS, USUAL_HOURS, emptyAnswers, screenReady, isStudying, progressFor } from '../lib/firstRunOnboarding';
import { fetchMyProfileGate, saveMyProfileGate } from '../lib/profileGateData';
import { fetchMyQualification, saveMyQualification, fetchMyAgeAndGender } from '../lib/memberDirectoryData';
import { fetchMyPathway, saveMyPathway } from '../lib/pathwayData';
import { saveMyOnboardingAnswers, markMyOnboardingStepComplete, WHATSAPP_COMMUNITY_URL, LESEDI_WHATSAPP_URL } from '../lib/onboardingData';
import { friendlyMemberErrorMessage } from '../lib/errorMessages';

// The first time a member opens the portal: a short, app-style flow that
// welcomes them, explains Hacking Hub in three screens, asks everything the
// profile gate needs (plus their goal, age and study pace) one question at a
// time, and sets up their first week. Replaces the old terminal intro and
// asks what ProfileGate would, so a member who finishes it never sees that
// form. Also plays again from "Replay Intro", pre-filled with their answers.

const INTRO = {
  roadmap: { title: 'A roadmap for the role you want', body: 'Core Foundations first, then your specialisation, real projects and advanced work. You always know what’s next.' },
  together: { title: 'You’ll never study alone', body: 'Daily check-ins, group study sessions and a WhatsApp community of people on the same road as you.' },
  coaches: { title: 'Coaches who’ve done it', body: 'Two one-on-ones a month with mentors already working in cyber, plus help with your CV, LinkedIn and interviews.', badge: '20 members landed jobs in 2026' },
};

const TASKS = [
  { key: 'join_whatsapp', title: 'Join the WhatsApp community', hint: 'Where the daily check-ins and study sessions happen', url: WHATSAPP_COMMUNITY_URL, Icon: Users },
  { key: 'say_hi_lesedi', title: 'Say hi to Lesedi', hint: 'She helps you fix your LinkedIn and write your intro', url: LESEDI_WHATSAPP_URL, Icon: MessageCircle },
  { key: 'book_1on1', title: 'Book your first one-on-one', hint: 'We’ll take you to Meetings when you finish', Icon: CalendarCheck },
];

// The sidebar checklist on laptop screens: each step and the screens in it.
const STEPS = [
  { label: 'Welcome', screens: ['welcome'] },
  { label: 'How Hacking Hub works', screens: INTRO_SCREENS },
  { label: 'Your goal', screens: ['goal'] },
  { label: 'Where you are now', screens: ['work'] },
  { label: 'About you', screens: ['about'] },
  { label: 'Your qualification', screens: ['study'] },
  { label: 'Study hours', screens: ['hours'] },
  { label: 'Your first week', screens: ['week'] },
];

function Art({ screen }) {
  // Simple flat drawings, one per intro screen.
  if (screen === 'roadmap') {
    return (
      <svg viewBox="0 0 300 300" width="240" height="240" aria-hidden="true">
        <path d="M60 250 C 60 190, 240 200, 240 140 C 240 90, 80 100, 90 50" stroke="rgba(var(--accent-rgb),0.35)" strokeWidth="10" strokeLinecap="round" strokeDasharray="2 22" fill="none" />
        {[[60, 250], [168, 192]].map(([x, y]) => (
          <g key={x}><circle cx={x} cy={y} r="26" fill="var(--accent-cyan)" /><path d={`M${x - 11} ${y}l8 8 15-16`} stroke="#12132b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>
        ))}
        <circle cx="238" cy="132" r="34" fill="var(--accent-cyan)" stroke="rgba(var(--accent-rgb),0.3)" strokeWidth="12" />
        <path d="M231 118v28l22-14z" fill="#12132b" />
        <circle cx="90" cy="52" r="24" fill="#22244a" stroke="#3a3d6e" strokeWidth="3" />
      </svg>
    );
  }
  if (screen === 'together') {
    return (
      <svg viewBox="0 0 300 300" width="240" height="240" aria-hidden="true">
        <rect x="34" y="60" width="180" height="70" rx="22" fill="#22244a" /><path d="M60 130l-6 26 30-26" fill="#22244a" />
        <rect x="56" y="82" width="110" height="10" rx="5" fill="#6b7099" /><rect x="56" y="102" width="70" height="10" rx="5" fill="#4a4e80" />
        <rect x="96" y="160" width="172" height="70" rx="22" fill="var(--accent-cyan)" /><path d="M240 230l8 26-30-26" fill="var(--accent-cyan)" />
        <rect x="118" y="182" width="104" height="10" rx="5" fill="#12132b" opacity=".8" /><rect x="118" y="202" width="64" height="10" rx="5" fill="#12132b" opacity=".5" />
      </svg>
    );
  }
  if (screen === 'coaches') {
    // The founder's photo. Add the other mentors here once their headshots are in.
    return (
      <figure className="onb-coach">
        <img src={siyaPhoto} alt="Siya Gladile" width="180" height="180" />
        <figcaption><b>Siya Gladile</b><span>Founder · DevSecOps engineer</span></figcaption>
      </figure>
    );
  }
  return (
    <svg viewBox="0 0 300 300" width="240" height="240" aria-hidden="true">
      <rect x="60" y="110" width="180" height="130" rx="22" fill="var(--accent-cyan)" />
      <path d="M115 110V92a14 14 0 0 1 14-14h42a14 14 0 0 1 14 14v18" stroke="var(--accent-cyan)" strokeWidth="12" fill="none" />
      <rect x="60" y="150" width="180" height="16" fill="var(--accent-purple)" /><rect x="136" y="140" width="28" height="36" rx="8" fill="#12132b" />
      <path d="M232 60l6 14 15 2-11 10 3 15-13-7-13 7 3-15-11-10 15-2z" fill="var(--medal-gold)" />
    </svg>
  );
}

function Choice({ on, onClick, title, hint, center }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`onb-choice${on ? ' on duo-pop' : ''}`} style={center ? { textAlign: 'center' } : undefined}>
      <span className="onb-choice-title">{title}</span>
      {hint && <span className="onb-choice-hint">{hint}</span>}
    </button>
  );
}

function Field({ id, label, children }) {
  return (
    <div className="onb-field">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

export default function FirstRunOnboarding({ user, isMockSession = false, onComplete }) {
  const firstName = (user?.user_metadata?.full_name || '').trim().split(' ')[0];
  const [screen, setScreen] = useState('welcome');
  const [a, setA] = useState(emptyAnswers);
  const [done, setDone] = useState({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const set = (patch) => setA((prev) => ({ ...prev, ...patch }));

  // Someone replaying the intro sees what they already answered.
  useEffect(() => {
    if (isMockSession) return undefined;
    let alive = true;
    Promise.allSettled([fetchMyProfileGate(), fetchMyQualification(), fetchMyAgeAndGender(), fetchMyPathway()]).then(([basics, qual, ageGender, pathway]) => {
      if (!alive) return;
      setA((prev) => ({
        ...prev,
        ...(basics.status === 'fulfilled' ? basics.value : {}),
        ...(qual.status === 'fulfilled' ? { ...qual.value, qualificationYear: String(qual.value.qualificationYear ?? ''), qualificationStudyYear: String(qual.value.qualificationStudyYear ?? '') } : {}),
        ...(ageGender.status === 'fulfilled' && AGES.includes(ageGender.value.age) ? { age: ageGender.value.age } : {}),
        ...(pathway.status === 'fulfilled' && HOURS.includes(pathway.value.weeklyHours) ? { weeklyHours: pathway.value.weeklyHours } : {}),
      }));
    });
    return () => { alive = false; };
  }, [isMockSession]);

  const index = SCREENS.indexOf(screen);
  const go = (s) => { setSaveError(''); setScreen(s); };
  const ready = screenReady(screen, a);

  const saveAll = async () => {
    if (isMockSession) return;
    const studying = isStudying(a);
    await saveMyProfileGate(a);
    await saveMyQualification({ ...a, qualificationStudyYear: studying ? a.qualificationStudyYear : '', qualificationFinalYear: studying ? a.qualificationFinalYear : '' });
    await saveMyOnboardingAnswers(a);
    const pathway = await fetchMyPathway();
    await saveMyPathway({ labOrder: pathway.labOrder, certStarts: pathway.certStarts, weeklyHours: a.weeklyHours });
  };

  const next = async () => {
    if (!ready || saving) return;
    if (screen === 'week') {
      setSaving(true);
      try {
        await saveAll();
        go('done');
      } catch (err) {
        setSaveError(friendlyMemberErrorMessage(err));
      } finally {
        setSaving(false);
      }
      return;
    }
    go(SCREENS[index + 1]);
  };

  const tapTask = (t) => {
    if (t.url) window.open(t.url, '_blank', 'noopener,noreferrer');
    setDone((d) => ({ ...d, [t.key]: true }));
    if (!isMockSession && t.key !== 'book_1on1') markMyOnboardingStepComplete(t.key).catch(() => {});
  };

  const isIntro = INTRO_SCREENS.includes(screen);
  const showBar = screen !== 'welcome' && screen !== 'done';
  const studying = isStudying(a);
  const allTasks = TASKS.every((t) => done[t.key]);
  const cta = screen === 'week' ? (saving ? 'Saving…' : allTasks ? 'Finish' : 'I’ll do the rest later') : 'Continue';

  return (
    <div className="onb-stage">
      <main className="onb-phone" aria-labelledby="onb-title">
        <div className="onb-glow" aria-hidden="true" />

        <aside className="onb-side" aria-label="Setup steps">
          <div className="onb-brand"><img src={logo} alt="" /><b>Hacking Hub</b></div>
          <p className="onb-side-title">Set up your account</p>
          <ol className="onb-steps">
            {STEPS.map((st) => {
              const last = SCREENS.indexOf(st.screens[st.screens.length - 1]);
              const state = st.screens.includes(screen) ? 'now' : last < index ? 'done' : '';
              return (
                <li key={st.label} className={state} aria-current={state === 'now' ? 'step' : undefined}>
                  <span className="onb-step-dot">{state === 'done' ? <Check size={13} strokeWidth={3.4} /> : null}</span>
                  {st.label}
                </li>
              );
            })}
          </ol>
          <p className="onb-side-foot">Takes about three minutes. You can change any answer later from your profile.</p>
        </aside>

        <div className="onb-main">

        {showBar && (
          <div className="onb-top">
            <button type="button" className="onb-back" aria-label="Back" onClick={() => go(SCREENS[index - 1])}><ChevronLeft size={20} strokeWidth={2.6} /></button>
            <div className="onb-bar" role="progressbar" aria-label="Setup progress" aria-valuemin={0} aria-valuemax={SCREENS.length - 1} aria-valuenow={index}>
              <div style={{ width: `${Math.round(progressFor(screen) * 100)}%` }} />
            </div>
            <span className="onb-count">{index}/{SCREENS.length - 1}</span>
          </div>
        )}

        <div className="onb-body" key={screen}>
          {screen === 'welcome' && (
            <div className="onb-center">
              <div className="onb-logo">
                <span className="onb-ring" aria-hidden="true" /><span className="onb-ring late" aria-hidden="true" />
                <img src={logo} alt="Hacking Hub" className="duo-pop" />
              </div>
              <p className="onb-kicker onb-rise">You’re in</p>
              <h1 id="onb-title" className="onb-rise2">Welcome to Hacking Hub{firstName ? `, ${firstName}` : ''}</h1>
              <p className="onb-lead onb-rise3">Let’s set up your first week. It takes about three minutes.</p>
            </div>
          )}

          {isIntro && (
            <div className="onb-intro">
              <div className="onb-art onb-bob"><Art screen={screen} /></div>
              <h1 id="onb-title" className="onb-rise">{INTRO[screen].title}</h1>
              <p className="onb-lead onb-rise2">{INTRO[screen].body}</p>
              {INTRO[screen].badge && <p className="onb-badge onb-rise3">{INTRO[screen].badge}</p>}
            </div>
          )}

          {screen === 'goal' && (
            <>
              <h1 id="onb-title" className="onb-rise">Which role are you aiming for?</h1>
              <p className="onb-lead onb-rise2">You’ll confirm it with your coach later.</p>
              <div className="onb-grid onb-rise3">
                {GOALS.map((g) => <Choice key={g.value} on={a.goal === g.value} onClick={() => set({ goal: g.value })} title={g.label || g.value} hint={g.hint} />)}
              </div>
            </>
          )}

          {screen === 'work' && (
            <>
              <h1 id="onb-title" className="onb-rise">Where are you right now?</h1>
              <p className="onb-lead onb-rise2">It helps your coach pitch the plan at the right level.</p>
              <div className="onb-list onb-rise3">
                {WORK_OPTIONS.map((w) => <Choice key={w.value} on={a.employmentStatus === w.value} onClick={() => set({ employmentStatus: w.value })} title={w.label || w.value} hint={w.hint} />)}
              </div>
              {a.employmentStatus === 'Employed' && (
                <div className="onb-list onb-rise">
                  <Field id="onb-job" label="Your job title"><input id="onb-job" type="text" maxLength={120} placeholder="e.g. IT support technician" value={a.jobTitle} onChange={(e) => set({ jobTitle: e.target.value })} /></Field>
                  <Field id="onb-salary" label="Gross monthly salary in rand, before tax">
                    <input id="onb-salary" type="number" min={0} inputMode="numeric" placeholder="e.g. 18000" disabled={a.salaryDeclined} value={a.salaryDeclined ? '' : a.monthlySalary} onChange={(e) => set({ monthlySalary: e.target.value })} />
                  </Field>
                  <label className="onb-check"><input type="checkbox" checked={a.salaryDeclined} onChange={(e) => set({ salaryDeclined: e.target.checked, monthlySalary: '' })} /> I’d rather not say</label>
                </div>
              )}
            </>
          )}

          {screen === 'about' && (
            <>
              <h1 id="onb-title" className="onb-rise">A bit about you</h1>
              <p className="onb-lead onb-rise2">Only the Hacking Hub team sees this. Members must be 18 or older.</p>
              <div className="onb-list onb-rise3">
                <span className="onb-label" id="onb-age-label">Your age</span>
                <div className="onb-pills" role="group" aria-labelledby="onb-age-label">
                  {AGES.map((g) => <Choice key={g} center on={a.age === g} onClick={() => set({ age: g })} title={g} />)}
                </div>
                <span className="onb-label" id="onb-gender-label">Gender</span>
                <div className="onb-pills" role="group" aria-labelledby="onb-gender-label">
                  {GENDERS.map((g) => <Choice key={g} center on={a.gender === g} onClick={() => set({ gender: g })} title={g} />)}
                </div>
                <Field id="onb-city" label="Where do you live?">
                  <select id="onb-city" value={a.location} onChange={(e) => set({ location: e.target.value })}>
                    <option value="">Choose one</option>
                    {LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </Field>
              </div>
            </>
          )}

          {screen === 'study' && (
            <>
              <h1 id="onb-title" className="onb-rise">Your highest qualification</h1>
              <p className="onb-lead onb-rise2">No degree? That’s fine. Plenty of members started with matric.</p>
              <div className="onb-list onb-rise3">
                <Field id="onb-level" label="Highest qualification">
                  <select id="onb-level" value={a.qualificationLevel} onChange={(e) => set({ qualificationLevel: e.target.value })}>
                    <option value="">Choose one</option>
                    {QUALIFICATION_LEVELS.map((q) => <option key={q} value={q}>{q}</option>)}
                  </select>
                </Field>
                <div className="onb-pills" role="group" aria-label="Finished or still studying">
                  <Choice center on={a.qualificationStatus === 'Completed'} onClick={() => set({ qualificationStatus: 'Completed' })} title="Finished" />
                  <Choice center on={a.qualificationStatus === 'In Progress'} onClick={() => set({ qualificationStatus: 'In Progress' })} title="Still studying" />
                </div>
                {a.qualificationLevel && (
                  <>
                    <Field id="onb-qname" label="Qualification name"><input id="onb-qname" type="text" maxLength={120} placeholder="e.g. BSc Computer Science" value={a.qualificationName} onChange={(e) => set({ qualificationName: e.target.value })} /></Field>
                    <Field id="onb-inst" label={a.qualificationStatus === 'In Progress' ? 'School or university' : 'Where you studied'}><input id="onb-inst" type="text" maxLength={120} placeholder="e.g. University of Johannesburg" value={a.qualificationInstitution} onChange={(e) => set({ qualificationInstitution: e.target.value })} /></Field>
                    <Field id="onb-year" label={a.qualificationStatus === 'In Progress' ? 'Year you expect to finish' : 'Year you finished'}><input id="onb-year" type="number" min={1960} max={2100} inputMode="numeric" placeholder="e.g. 2024" value={a.qualificationYear} onChange={(e) => set({ qualificationYear: e.target.value })} /></Field>
                  </>
                )}
                {studying && (
                  <>
                    <Field id="onb-sy" label="Year of study">
                      <select id="onb-sy" value={a.qualificationStudyYear} onChange={(e) => set({ qualificationStudyYear: e.target.value })}>
                        <option value="">Choose one</option>
                        {QUALIFICATION_STUDY_YEARS.map((l, i) => <option key={l} value={String(i + 1)}>{l}</option>)}
                      </select>
                    </Field>
                    <span className="onb-label" id="onb-final-label">Is this your final year?</span>
                    <div className="onb-pills" role="group" aria-labelledby="onb-final-label">
                      <Choice center on={a.qualificationFinalYear === 'yes'} onClick={() => set({ qualificationFinalYear: 'yes' })} title="Yes" />
                      <Choice center on={a.qualificationFinalYear === 'no'} onClick={() => set({ qualificationFinalYear: 'no' })} title="No" />
                    </div>
                  </>
                )}
              </div>
            </>
          )}

          {screen === 'hours' && (
            <>
              <h1 id="onb-title" className="onb-rise">How many hours a week can you study?</h1>
              <p className="onb-lead onb-rise2">Be honest. We’ll plan your weeks around it, and you can change it any time.</p>
              <div className="onb-grid three onb-rise3">
                {HOURS.map((n) => <Choice key={n} center on={a.weeklyHours === n} onClick={() => set({ weeklyHours: n })} title={String(n)} hint={n === USUAL_HOURS ? 'usual pace' : 'hours'} />)}
              </div>
              <p className="onb-note duo-pop">Six hours a week is the usual pace. At that pace, most members unlock their specialisation in about three months.</p>
            </>
          )}

          {screen === 'week' && (
            <>
              <h1 id="onb-title" className="onb-rise">Your first week</h1>
              <p className="onb-lead onb-rise2">Three things that make the biggest difference. Tap each one to do it now.</p>
              <div className="onb-list onb-rise3">
                {TASKS.map((t) => (
                  <button key={t.key} type="button" aria-pressed={!!done[t.key]} onClick={() => tapTask(t)} className={`onb-choice onb-task${done[t.key] ? ' on' : ''}`}>
                    <span className={`onb-tick${done[t.key] ? ' on duo-pop' : ''}`}>{done[t.key] ? <Check size={18} strokeWidth={3.4} /> : <t.Icon size={18} />}</span>
                    <span><span className="onb-choice-title">{t.title}</span><span className="onb-choice-hint">{t.hint}</span></span>
                  </button>
                ))}
              </div>
              <p className="onb-hint">Not now? They’ll wait for you on your dashboard.</p>
            </>
          )}

          {screen === 'done' && (
            <div className="onb-center">
              <div className="onb-logo">
                <span className="onb-ring" aria-hidden="true" />
                <span className="onb-success duo-pop"><Check size={56} strokeWidth={3} /></span>
              </div>
              <h1 id="onb-title" className="onb-rise">You’re all set{firstName ? `, ${firstName}` : ''}</h1>
              <p className="onb-lead onb-rise2">Your roadmap is ready. Here’s where you start.</p>
              <div className="onb-preview onb-rise3">
                <div className="onb-preview-row"><span className="onb-tick on"><Play size={14} fill="currentColor" /></span><span><b>Immersive Labs</b><small>Up next · free · about 27 hours</small></span></div>
                <div className="onb-preview-row dim"><span className="onb-tick" /><b>TryHackMe Pre-Security</b></div>
                <div className="onb-preview-row dim"><span className="onb-tick" /><b>AZ-900</b></div>
              </div>
            </div>
          )}
        </div>

        <div className="onb-foot">
          {isIntro && (
            <div className="onb-dots" aria-hidden="true">{INTRO_SCREENS.map((s) => <span key={s} className={s === screen ? 'on' : ''} />)}</div>
          )}
          {saveError && (
            <div role="alert" className="onb-error">
              We couldn’t save your answers: {saveError}
              <button type="button" onClick={() => go('done')}>Continue anyway</button>
            </div>
          )}
          {screen === 'done' ? (
            <button type="button" className="onb-cta" onClick={() => onComplete(done.book_1on1 ? 'meetings' : 'dashboard')}>{done.book_1on1 ? 'Book my first one-on-one' : 'Open my dashboard'}</button>
          ) : (
            <button type="button" className="onb-cta" disabled={!ready || saving} onClick={next}>{screen === 'welcome' ? 'Let’s go' : isIntro ? 'Next' : cta}</button>
          )}
          {isIntro && <button type="button" className="onb-skip" onClick={() => go('goal')}>Skip the intro</button>}
        </div>
        </div>
      </main>
    </div>
  );
}
