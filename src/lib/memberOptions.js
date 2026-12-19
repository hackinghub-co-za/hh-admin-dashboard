import { AWS_ROADMAP_LINKS, AWS_ROADMAP_DESCRIPTIONS, AWS_ROADMAP_INFO, AWS_FOUNDATION_SUBTASKS, AWS_FOUNDATION_PRICING } from './awsEquivalents';

// Kept in the same vocabulary as ROADMAP_TRACKS below so a member's
// self-described specialty badge and their coach-assigned roadmap track
// always mean the same thing - these used to diverge (Red Team/Blue Team
// here vs Offensive Security/SOC there, DevSecOps missing entirely), which
// made it easy to assign a specialty that didn't match the actual roadmap
// track. GRC now has a roadmap track counterpart too (see ROADMAP_TRACKS
// and SPECIALIZATION_CATALOGS.GRC below).
export const SPECIALTIES = ['Not Set', 'Cybersecurity Analyst', 'Cloud Security', 'DevSecOps', 'IAM', 'AI Security', 'GRC', 'Network Security'];

// "Your Why" - preset reasons a member picks from (multi-select - real
// motivation is rarely just one thing), shown as tappable chips in Edit
// Profile. Deliberately NOT a DB-level CHECK enum on member_profiles.why_reasons
// (a plain TEXT[]) - same reasoning as SPECIALTIES not being one either
// today: this list is free to grow without a migration, and a member can
// still fall through to a "Something Else" free-text chip in the UI that
// just appends their own string to the array.
export const WHY_REASONS = [
  { key: 'financial_freedom', label: 'Financial Freedom', emoji: '💰' },
  { key: 'remote_work', label: 'Remote Work / Flexibility', emoji: '🌍' },
  { key: 'providing_for_family', label: 'Providing for Family', emoji: '🏠' },
  { key: 'movie_show_game', label: 'A Movie, Show, or Game', emoji: '🎬' },
  { key: 'loves_puzzles', label: 'Loves Solving Puzzles', emoji: '🧩' },
  { key: 'protecting_people', label: 'Wants to Protect People', emoji: '🛡️' },
  { key: 'career_change', label: 'Career Change', emoji: '🔁' },
  { key: 'job_security', label: 'Job Security', emoji: '📈' },
];
export const JOB_READINESS_STAGES = ['Not Started', 'In Progress', 'Interview Ready', 'Job Placed'];
export const GENDERS = ['Male', 'Female', 'Prefer not to say'];
export const LOCATIONS = [
  'Cape Town',
  'Johannesburg',
  'Durban',
  'Pretoria',
  'Other (SA)',
  'Other (Rest of the World)',
];
// Members must be 18 or older (Terms of Service and privacy policy, 2026-12-16).
export const AGES = ['18-21', '21-24', '24-27', '27-30', '30-35', '35-40', '40+'];
// Highest qualification, self-declared on Edit Profile (109_qualifications.sql
// - the CHECK constraints there must match these lists).
export const QUALIFICATION_LEVELS = ['Matric', 'Higher Certificate', 'Diploma', "Bachelor's Degree", 'Honours', "Master's", 'Doctorate'];
export const QUALIFICATION_STATUSES = ['Completed', 'In Progress'];
// Year of study for someone still studying (stored as 1-6, matching the CHECK
// in 109_qualifications.sql). Index + 1 is the stored number.
export const QUALIFICATION_STUDY_YEARS = ['1st year', '2nd year', '3rd year', '4th year', '5th year', '6th year or later'];
export const studyYearLabel = (n) => QUALIFICATION_STUDY_YEARS[Number(n) - 1] || '';
// 'Active' is auto-flagged "Lapsed" after LAPSED_AFTER_DAYS with no payment.
// 'Active (Permanent)' is exempt from that check entirely - for members who've paid
// in full or are otherwise not expected to pay again. 'Leaving' is a grace period -
// access control still lets them sign in (only 'Left' actually blocks), but they see
// a farewell/exit-feedback screen instead of the normal portal; submitting or
// skipping that finalizes them to 'Left'. 'Left' can also be set directly for an
// immediate cutoff with no grace period.
export const MEMBERSHIP_STATUSES = ['Active', 'Active (Permanent)', 'Leaving', 'Left'];

export const OFFBOARDING_REASONS = [
  'Financial constraints',
  'Time constraints',
  'Achieved goals / graduated',
  'Not engaging',
  'Found opportunities elsewhere',
  'Other',
];
export const EMPLOYMENT_STATUSES = ['Not Set', 'Employed', 'Unemployed', 'Student'];
export const MEMBERSHIP_TIERS = ['Basic Access', 'Monthly Operative', 'Elite Operative', 'Elite with Job Guarantee', 'Permanent Access', 'Custom Plan', 'Maintenance Fee'];

// The learning path a coach assigns a member to - drives which checklist shows
// up under "My Roadmap". Distinct from SPECIALTIES above (that's the member's
// own self-described directory badge); this one is coach-assigned.
export const ROADMAP_TRACKS = ['Not Assigned', 'Cybersecurity Analyst', 'Cloud Security', 'DevSecOps', 'IAM', 'AI Security', 'GRC', 'Network Security'];
export const ROADMAP_PHASES = ['Core Foundations', 'Specialization', 'Projects', 'Advanced'];

// A member only sees their Projects section once they've completed this
// share of their own track's Specialization catalog (PROJECT_CATALOGS
// below) - same "earned, not available from day one" reasoning as
// SPECIALIZATION_UNLOCK_MIN, just percentage-based since Specialization
// catalogs vary in length by track (4 to 10 items) where a fixed count
// wouldn't scale fairly across tracks.
export const PROJECTS_UNLOCK_PERCENT = 50;

// A member only sees Advanced once their own track's Projects checklist
// (PROJECT_CATALOGS below) is fully done - real project work is the proof
// of readiness for Tier 2/senior content, not just a percentage past a
// threshold the way Projects itself unlocks. 100, not 50, deliberately -
// every track's PROJECT_CATALOGS today is only 2 or 3 items, so "fully
// done" is a real, reachable bar, not a token gate.
export const ADVANCED_UNLOCK_PERCENT = 100;

// The standard Core Foundations "Certifications" catalog every assigned
// roadmap draws from, regardless of track - a member needs at least
// CORE_FOUNDATIONS_MIN_REQUIRED of these done before their Core Foundations
// certs count as complete. Specialization stays fully track-specific beyond
// this, with its own courses/certs.
export const CORE_FOUNDATIONS_CATALOG = [
  { title: 'Immersive Labs', defaultDetail: '20 collections' },
  { title: 'TryHackMe Pre-Security', defaultDetail: '' },
  { title: 'TryHackMe Cyber 101', defaultDetail: '' },
  { title: 'AZ-900', defaultDetail: '' },
  { title: 'Introduction to AI Security', defaultDetail: 'Free course' },
  { title: 'SC-900', defaultDetail: '' },
  { title: 'CompTIA Security+', defaultDetail: '' },
];
export const CORE_FOUNDATIONS_MIN_REQUIRED = 4;

// Items that left the catalog but stay on the roadmaps of members who had
// finished or started them, filling the slot of what replaced them. They
// still count towards the minimum, and a member never gets both.
// AI-901 moved to the AI Security specialization on 2026-12-19 (the data
// change is at the end of supabase/102_core_pathway.sql).
export const CORE_FOUNDATIONS_RETIRED = { 'AI-901': 'Introduction to AI Security' };

/** Every title that counts as a Core Foundations item, retired ones included. */
export const CORE_FOUNDATION_TITLES = new Set([...CORE_FOUNDATIONS_CATALOG.map((c) => c.title), ...Object.keys(CORE_FOUNDATIONS_RETIRED)]);

/** The catalog items a member still lacks, given the Core titles they have. */
export function missingCoreFoundations(titles) {
  const filled = new Set([...titles].map((t) => CORE_FOUNDATIONS_RETIRED[t] || t));
  return CORE_FOUNDATIONS_CATALOG.filter((c) => !filled.has(c.title));
}

// What each Core Foundations item costs a member, shown in the item's info
// modal (CoreFoundationInfoModal.jsx) so nobody finds out at the checkout.
// Keyed by the exact catalog title above. `free` drives the green "Free"
// tag. Sources: Cisco NetAcad and Immersive Labs' Cyber Million are free
// (see their Resources cards); TryHackMe's free tier only covers the first
// rooms of each path, and the subscription figure is the founder's; the
// Security+ price is the in-app study guide's. Microsoft sets exam prices
// by country and publishes no fixed rand figure, so AZ-900 uses the
// founder's "around R700" and the other two Fundamentals exams are assumed
// to sit at the same level - confirm at booking. The YES x Microsoft
// voucher programme (a Resources card) can make the Microsoft exams free.
export const CORE_FOUNDATION_PRICING = {
  'Immersive Labs': { price: 'Free', free: true, note: 'The Cyber Million collections are free to use.' },
  'TryHackMe Pre-Security': { price: 'About R1,200 a year', free: false, note: 'A TryHackMe Premium subscription, which also covers Cyber 101. The first rooms are free.' },
  'TryHackMe Cyber 101': { price: 'About R1,200 a year', free: false, note: 'The same TryHackMe Premium subscription as Pre-Security. The first rooms are free.' },
  'AZ-900': { price: 'About R700', free: false, note: 'The exam fee. Free if you claim a YES x Microsoft voucher while they last.' },
  'Introduction to AI Security': { price: 'Free', free: true, note: 'The course and its certificate are both free. You sign up with AI Security University.' },
  'AI-901': { price: 'About R700', free: false, note: 'The exam fee, at the same level as the other Microsoft Fundamentals exams. Microsoft sets the exact price by country.' },
  'SC-900': { price: 'About R700', free: false, note: 'The exam fee, at the same level as AZ-900. Free if you claim a YES x Microsoft voucher while they last.' },
  'CompTIA Security+': { price: 'R5,412', free: false, note: 'The exam fee.' },
};

// Subtasks that break each Core Foundations Certifications item into the
// real, tickable steps toward completing it - the exam domains for a cert,
// the courses inside a learning pathway, the modules inside a TryHackMe
// path. Keyed by the exact catalog title above so a member's roadmap item
// (roadmap_items.title) maps straight to its list. A member ticks these
// off in an expandable dropdown under the item (My Roadmap); once every
// subtask is ticked the item auto-completes, and the per-item progress bar
// reads the fraction of subtasks done. `key` is a stable slug so ticked
// state (088_roadmap_subtasks.sql) survives label wording changes.
//
// Content is real: Microsoft exam skills-measured domains (AZ-900, AI-900
// - the catalog's "AI-901" label is kept so the lookup matches - SC-900),
// CompTIA Security+ SY0-701 domains, the Cisco Junior Cybersecurity
// Analyst pathway's six courses, and the TryHackMe path modules. Immersive
// Labs is its 3 real collection groups (confirmed by the founder) rather
// than a flat 20-item list - Cyber Million Defensive Security Operations
// (13 collections) + Cyber Million Fundamentals (6 collections) + The
// Human Connection Challenge (1), which is where "20 collections" in
// CORE_FOUNDATIONS_CATALOG's defaultDetail comes from.
export const CORE_FOUNDATION_SUBTASKS = {
  'Immersive Labs': [
    { key: 'immersive-defsecops', label: 'Cyber Million: Defensive Security Operations (13 collections)' },
    { key: 'immersive-fundamentals', label: 'Cyber Million: Fundamentals (6 collections)' },
    { key: 'immersive-humanconnection', label: 'The Human Connection Challenge' },
  ],
  'TryHackMe Pre-Security': [
    { key: 'thmpre-1', label: 'Cyber Security Introduction' },
    { key: 'thmpre-2', label: 'Network Fundamentals' },
    { key: 'thmpre-3', label: 'How The Web Works' },
    { key: 'thmpre-4', label: 'Linux Fundamentals' },
    { key: 'thmpre-5', label: 'Windows Fundamentals' },
  ],
  'TryHackMe Cyber 101': [
    { key: 'thm101-1', label: 'Cyber Security Introduction' },
    { key: 'thm101-2', label: 'Linux Fundamentals' },
    { key: 'thm101-3', label: 'Windows & Active Directory Fundamentals' },
    { key: 'thm101-4', label: 'Networking' },
    { key: 'thm101-5', label: 'Cryptography' },
    { key: 'thm101-6', label: 'Exploitation Basics' },
    { key: 'thm101-7', label: 'Web Hacking' },
    { key: 'thm101-8', label: 'Defensive Security' },
  ],
  'AZ-900': [
    { key: 'az900-1', label: 'Describe cloud concepts' },
    { key: 'az900-2', label: 'Describe Azure architecture and services' },
    { key: 'az900-3', label: 'Describe Azure management and governance' },
  ],
  // The course's nine sessions and its final quiz (aisec.university, 2026-12-19).
  'Introduction to AI Security': [
    { key: 'aisec-1', label: 'What is AI security?' },
    { key: 'aisec-2', label: 'Data poisoning and training data risks' },
    { key: 'aisec-3', label: 'Adversarial attacks' },
    { key: 'aisec-4', label: 'Prompt injection and LLM security' },
    { key: 'aisec-5', label: 'Model extraction and IP protection' },
    { key: 'aisec-6', label: 'Privacy risks' },
    { key: 'aisec-7', label: 'AI supply chain security' },
    { key: 'aisec-8', label: 'Securing AI in production' },
    { key: 'aisec-9', label: 'Governance, compliance and responsible AI' },
    { key: 'aisec-quiz', label: 'Pass the final quiz (80% or more)' },
  ],
  'AI-901': [
    { key: 'ai900-1', label: 'AI workloads and considerations' },
    { key: 'ai900-2', label: 'Fundamental principles of machine learning on Azure' },
    { key: 'ai900-3', label: 'Computer vision workloads on Azure' },
    { key: 'ai900-4', label: 'Natural Language Processing (NLP) workloads on Azure' },
    { key: 'ai900-5', label: 'Generative AI workloads on Azure' },
  ],
  'SC-900': [
    { key: 'sc900-1', label: 'Concepts of security, compliance, and identity' },
    { key: 'sc900-2', label: 'Capabilities of Microsoft Entra (identity & access)' },
    { key: 'sc900-3', label: 'Capabilities of Microsoft security solutions' },
    { key: 'sc900-4', label: 'Capabilities of Microsoft compliance solutions' },
  ],
  'CompTIA Security+': [
    { key: 'secplus-1', label: 'General Security Concepts' },
    { key: 'secplus-2', label: 'Threats, Vulnerabilities & Mitigations' },
    { key: 'secplus-3', label: 'Security Architecture' },
    { key: 'secplus-4', label: 'Security Operations' },
    { key: 'secplus-5', label: 'Security Program Management & Oversight' },
  ],
};

// External course links for select Core Foundations catalog items, shown as
// an "Open Link / Resource" action wherever a roadmap checklist renders
// (My Roadmap, and the admin Roadmaps tab). Keyed by title so it applies to
// any existing roadmap_items row matching a catalog title, not just newly
// auto-assigned ones. Same URLs already used for these in the Resources tab
// (supabase/026_resources.sql) rather than new ones.
export const ROADMAP_ITEM_LINKS = {
  'Immersive Labs': 'https://www.immersivelabs.com/resources/cybermillion',
  'TryHackMe Pre-Security': 'https://tryhackme.com/paths',
  'TryHackMe Cyber 101': 'https://tryhackme.com/paths',
  'AZ-900': 'https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/?practice-assessment-type=certification',
  'Introduction to AI Security': 'https://aisec.university/courses/introduction-to-ai-security',
  'AI-901': 'https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-fundamentals/',
  'SC-900': 'https://learn.microsoft.com/en-us/credentials/certifications/security-compliance-and-identity-fundamentals/?practice-assessment-type=certification',
  // IAM specialization (SPECIALIZATION_CATALOGS.IAM below)
  'SC-300': 'https://learn.microsoft.com/en-us/credentials/certifications/identity-and-access-administrator/',
  'THM Active Directory Basics': 'https://tryhackme.com/room/winadbasics',
  'Okta Certified Professional': 'https://certification.okta.com/',
  'CyberArk Defender': 'https://www.credly.com/org/cyberark/badge/cyberark-defender-privileged-access-management-pam',
  'SailPoint Certified Identity Security Administrator': 'https://university.sailpoint.com/sailpoint-certified-identity-security-administrator',
  // AI Security specialization (SPECIALIZATION_CATALOGS['AI Security'] below)
  'AI-103': 'https://learn.microsoft.com/en-us/credentials/certifications/azure-ai-apps-and-agents-developer-associate/',
  'CompTIA SecAI+': 'https://www.comptia.org/en/certifications/secai/',
  'OWASP Top 10 for LLM Applications': 'https://genai.owasp.org/initiatives/top-10-for-llm-and-genai/',
  'LLM Security Fundamentals': 'https://aisec.university/courses/llm-security-fundamentals',
  'MCP Security Fundamentals': 'https://aisec.university/courses/mcp-security-fundamentals',
  'THM AI Security': 'https://tryhackme.com/paths',
  'Lakera Gandalf': 'https://gandalf.lakera.ai/',
  'PortSwigger LLM Attack Labs': 'https://portswigger.net/web-security/llm-attacks',
  // SOC items (now in SPECIALIZATION_CATALOGS['Cybersecurity Analyst'] below) - CySA+ and
  // SC-200 are deliberately absent here, same as Terraform Associate
  // below: all three already have a real in-app guide modal (richer than
  // a bare external link), so the fallback in MemberPortal.jsx's roadmap
  // rendering opens that instead whenever a title has no entry here.
  'THM SOC Level 1': 'https://tryhackme.com/path/outline/soclevel1',
  'Blue Team Level 1': 'https://www.centri.org/certifications/blue-team-level-1',
  'CISCO Cybersecurity Defense Analyst': 'https://www.netacad.com/career-paths/splunk-cybersecurity-defense-analyst?courseLang=en-US',
  // Offensive certs (Cybersecurity Analyst Specialization and Advanced below)
  'eJPT': 'https://ine.com/security/certifications/ejpt-certification',
  'THM Junior Pentester': 'https://tryhackme.com/path/outline/jrpenetrationtester',
  'THM Offensive Pentesting': 'https://tryhackme.com/path/outline/offensivepentesting',
  'Burp Suite Certified Practitioner': 'https://portswigger.net/web-security/certification',
  'OSCP': 'https://www.offsec.com/courses/pen-200/',
  // Cloud Security specialization (SPECIALIZATION_CATALOGS['Cloud Security'] below)
  'AZ-104': 'https://learn.microsoft.com/en-us/credentials/certifications/azure-administrator/',
  'SC-100': 'https://learn.microsoft.com/en-us/credentials/certifications/cybersecurity-architect-expert/',
  'AZ-305': 'https://learn.microsoft.com/en-us/credentials/certifications/azure-solutions-architect/',
  'KodeKloud 100 Days of Cloud': 'https://engineer.kodekloud.com/practice',
  'CCSK': 'https://cloudsecurityalliance.org/education/ccsk',
  // SC-500 is Microsoft's newer "Cloud and AI Security Engineer Associate"
  // exam, confirmed by the founder - it's what AZ-500 (Azure Security
  // Engineer Associate) has been superseded by, not a typo.
  'SC-500': 'https://learn.microsoft.com/en-us/credentials/certifications/cloud-and-ai-security-engineer-associate/?practice-assessment-type=certification',
  // DevSecOps specialization (SPECIALIZATION_CATALOGS.DevSecOps below)
  'Linux Essentials': 'https://lpi.org/certifications/linux-essentials-overview',
  'GH-900': 'https://learn.microsoft.com/en-us/credentials/certifications/github-foundations/',
  'GH-500': 'https://learn.microsoft.com/en-us/credentials/certifications/github-advanced-security/',
  'KCNA': 'https://training.linuxfoundation.org/certification/kubernetes-cloud-native-associate/',
  'KCSA': 'https://training.linuxfoundation.org/certification/kubernetes-and-cloud-native-security-associate-kcsa/',
  'AZ-400': 'https://learn.microsoft.com/en-us/credentials/certifications/devops-engineer-expert/',
  'CDP': 'https://practical-devsecops.com/certified-devsecops-professional/',
  // 'Python (or any programming language)' is deliberately open-ended (see
  // its defaultDetail in SPECIALIZATION_CATALOGS.DevSecOps) - no single
  // canonical link fits, so it's left without one.
  //
  // GRC specialization (SPECIALIZATION_CATALOGS.GRC below)
  'ISO/IEC 27001 Foundation': 'https://www.iso.org/standard/27001',
  'NIST Cybersecurity Framework (CSF)': 'https://www.nist.gov/cyberframework',
  'ISC2 Certified in Cybersecurity (CC)': 'https://www.isc2.org/certifications/cc',
  'ISC2 CGRC': 'https://www.isc2.org/certifications/cgrc',
  'ISACA CRISC': 'https://www.isaca.org/credentialing/crisc',
  'ISACA IT Risk Fundamentals': 'https://www.isaca.org/credentialing/it-risk-fundamentals-certificate',
  'ITIL 4 Foundation': 'https://www.peoplecert.org/products/ITIL-4/itil-4-foundation',
  // 'POPIA/GDPR Practitioner' is left unlinked - unlike the others above,
  // it doesn't map cleanly to one specific real-world certification body
  // (POPIA and GDPR are two different laws with different practitioner
  // programs), so a link here would be a guess rather than a real one.
  //
  // SOC Advanced items (now in ADVANCED_CATALOGS['Cybersecurity Analyst'] below) - SC-500 already has an
  // entry above (Cloud Security specialization), reused as-is since it's
  // the exact same exam either way.
  'CompTIA SecurityX': 'https://www.comptia.org/en/certifications/securityx/',
  'AWS Certified Security – Specialty': 'https://aws.amazon.com/certification/certified-security-specialty/',
  'THM SOC Level 2': 'https://tryhackme.com/path/outline/soclevel2',
  //
  // Network Security specialization (SPECIALIZATION_CATALOGS['Network Security'] below)
  'CCNA': 'https://www.cisco.com/site/us/en/learn/training-certifications/certifications/ccna/index.html',
  'TryHackMe Network Fundamentals': 'https://tryhackme.com/module/network-fundamentals',
  'Fortinet NSE 4': 'https://training.fortinet.com/',
  'Palo Alto Networks PCNSA': 'https://www.paloaltonetworks.com/services/education/pcnsa',
  'Wireshark Certified Network Analyst (WCNA)': 'https://www.wiresharktraining.com/',
  // AZ-104 already has an entry above (Cloud Security specialization).
  'AZ-700': 'https://learn.microsoft.com/en-us/credentials/certifications/azure-network-engineer-associate/',
};

// Short "what is this" line shown under every roadmap item's title (Core
// Foundations, Specialization, and Projects alike), on both My Roadmap and
// the admin Roadmaps tab - title-keyed like ROADMAP_ITEM_LINKS above, and
// deliberately separate from defaultDetail (which seeds a member's own
// editable progress text, e.g. "6/6 courses"), since this is fixed
// reference copy, not something a member fills in. One flat, phase-agnostic
// map works cleanly here because every catalog above uses unique titles.
export const ROADMAP_ITEM_DESCRIPTIONS = {
  // Core Foundations
  'Immersive Labs': 'Hands-on Cyber Skills Across Foundational Topics',
  'TryHackMe Pre-Security': 'Intro to Networking, Web & Security Basics',
  'TryHackMe Cyber 101': 'Practical Intro to Common Cyber Attacks & Tools',
  'AZ-900': 'Azure Fundamentals',
  'Introduction to AI Security': 'Free Intro to How AI Systems Are Attacked & Defended',
  'SC-900': 'Security, Compliance & Identity Fundamentals',
  'CompTIA Security+': 'Core Security Principles & Best Practices',
  // Specialization - SOC
  'CySA+': 'Threat Detection & Analysis',
  'SC-200': 'Microsoft Sentinel & Threat Hunting',
  'THM SOC Level 1': 'Guided, Hands-On SOC Analyst Path',
  'Blue Team Level 1': 'Practical Defensive Security Certification',
  'CISCO Cybersecurity Defense Analyst': 'Splunk-Powered SOC Detection & Response Career Path',
  // Offensive certs (Cybersecurity Analyst Specialization and Advanced)
  'eJPT': 'Entry-Level, Practical Pentesting Cert',
  'THM Junior Pentester': 'Guided Path to Your First Pentest Skills',
  'THM Offensive Pentesting': 'Advanced, Realistic Attack Simulation Path',
  'Burp Suite Certified Practitioner': 'Official Web App Testing Certification',
  'OSCP': 'The Industry-Standard Practical Pentesting Cert',
  // Specialization - Cloud Security
  'AZ-104': 'Hands-On Azure Administration',
  'SC-500': 'Cloud & AI Security Engineering',
  'Terraform Associate': 'Infrastructure as Code Fundamentals',
  'SC-100': 'Security Architecture Design',
  'AZ-305': 'Expert-Level Cloud Solutions Architecture',
  'KodeKloud 100 Days of Cloud': 'Free Daily Hands-On Cloud Practice',
  'CCSK': 'Vendor-Neutral Cloud Security Knowledge',
  'Run a Cloud Posture Review at Your Job': 'Check a Real Environment Against a Benchmark',
  // Specialization - DevSecOps
  'Linux Essentials': 'Linux Fundamentals Certification',
  'GH-900': 'GitHub Fundamentals',
  'GH-500': 'Securing Code in the CI/CD Pipeline',
  'KCNA': 'Kubernetes & Cloud Native Fundamentals',
  'KCSA': 'Kubernetes Security Fundamentals',
  'AZ-400': 'DevOps Engineering on Azure',
  'CDP': 'Hands-On DevSecOps Capstone Certification',
  'Python (or any programming language)': 'Optional - Scripting & Automation',
  // Specialization - IAM
  'SC-300': 'Identity & Access Administration',
  'THM Active Directory Basics': 'Hands-On Active Directory Fundamentals',
  'Okta Certified Professional': 'Enterprise Identity Platform Certification',
  'CyberArk Defender': 'Privileged Access Management (PAM)',
  'SailPoint Certified Identity Security Administrator': 'Identity Governance & Administration',
  // Specialization - AI Security
  'AI-901': 'AI Fundamentals',
  'AI-103': 'Building AI Apps & Agents on Azure',
  'CompTIA SecAI+': 'Security Fundamentals for AI Systems',
  'OWASP Top 10 for LLM Applications': 'The Standard Reference for LLM Vulnerabilities',
  'LLM Security Fundamentals': 'Free Course on Securing Language Models',
  'MCP Security Fundamentals': 'Free Course on Securing AI Agent Connections',
  'THM AI Security': 'Hands-On AI Attack & Defense Labs',
  'Lakera Gandalf': 'Free Prompt-Injection Game',
  'PortSwigger LLM Attack Labs': 'Free Hands-On LLM Attack Labs',
  // Specialization - GRC
  'ISO/IEC 27001 Foundation': 'Information Security Management Systems',
  'NIST Cybersecurity Framework (CSF)': "The US Government's Risk Framework",
  'ISC2 Certified in Cybersecurity (CC)': 'Entry-Level ISC2 Cybersecurity Certification',
  'ISC2 CGRC': 'Full Professional GRC Certification',
  'ISACA CRISC': 'Risk Management for IT Systems',
  'ISACA IT Risk Fundamentals': 'Entry-Level IT Risk Certificate',
  'POPIA/GDPR Practitioner': 'Data Protection & Privacy Compliance',
  'ITIL 4 Foundation': 'IT Service Management Fundamentals',
  // Projects - SOC
  'Cloud SIEM Detection Lab': 'Build & Prove Real Detection Skills',
  'Incident Response Write-Up': 'Practice the Full IR Lifecycle',
  // Projects - Cybersecurity Analyst (Full Pentest Report and Mock Risk
  // Assessment are shared with the old offensive and GRC lists)
  'Purple Team Detection Lab': 'Attack It, Then Catch Yourself Doing It',
  'Full Pentest Report': "Prove You Can Deliver Client-Ready Work",
  'Custom Offensive Tool Build': 'Show You Understand the Tools, Not Just Use Them',
  // Projects - Cloud Security
  'Secure a Cloud Environment': 'Harden Real Infrastructure, Not a Slide Deck',
  'Cloud Security Posture Audit': 'Practice Real Cloud Security Auditing',
  // Projects - DevSecOps
  'Secure CI/CD Pipeline': 'Build Security Into the Pipeline Itself',
  'IaC Security Review': 'Find and Fix Real Infrastructure Misconfigurations',
  // Projects - IAM
  'Zero Trust Access Design': 'Design a Real Identity Architecture',
  'Active Directory Hardening Lab': 'Apply Real AD Security Best Practices',
  // Projects - AI Security
  'Red Team an LLM App': 'Practice Real AI Attack Techniques',
  'AI Risk Assessment Write-Up': 'Connect AI Risk to Real Business Impact',
  // Projects - GRC
  'Mock Risk Assessment': 'Run a Real Risk Assessment Process',
  'Compliance Gap Analysis': 'Practice Real Regulatory Compliance Work',
  // Specialization - Network Security
  'CCNA': 'Professional-Level Networking Fundamentals',
  'TryHackMe Network Fundamentals': 'Hands-On Networking & Packet Basics',
  'Fortinet NSE 4': 'Firewall & Network Security Administration',
  'Palo Alto Networks PCNSA': 'Next-Gen Firewall Administration',
  'Wireshark Certified Network Analyst (WCNA)': 'Deep Packet Analysis Certification',
  'AZ-700': 'Azure Networking & Network Security',
  // Projects - Network Security
  'Segment a Home/Lab Network': 'Apply Real Network Segmentation & Hardening',
  'Packet Capture Analysis Write-Up': 'Practice Real Traffic Analysis',
  // Advanced - SOC
  'CompTIA SecurityX': 'Advanced Security Architecture & Engineering',
  'AWS Certified Security – Specialty': 'Deep AWS Security Specialization',
  'Write & Tune 3 Detection Rules': 'Build & Prove Real Detection Logic',
  'Run a Real Threat Hunt': 'Practice Proactive Threat Hunting',
  'THM SOC Level 2': 'Advanced Threat Hunting & Malware Analysis',
  'Automate a Real SOC Workflow': 'Automate Real, Manual SOC Work',
  'Build a SOAR Playbook': 'Practice Real Security Orchestration',
  'Own a Real Incident End-to-End': 'Lead a Real Incident, Start to Finish',
  'Mentor a Tier 1 Analyst': 'Practice Real Technical Mentorship',
  'Present Findings to a Stakeholder': 'Practice Communicating Up, Not Just Analyzing',
};

// The longer "what does this actually teach me, and why am I doing it"
// explanation shown in CoreFoundationInfoModal when a member clicks an
// item - ROADMAP_ITEM_DESCRIPTIONS above stays the short one-line tag shown
// inline on the checklist itself. Covers every Core Foundations,
// Specialization, and Projects item across every track.
export const ROADMAP_ITEM_INFO = {
  // ---- Core Foundations ----
  'Immersive Labs': {
    teaches: "Hands-on, browser-based labs spanning dozens of foundational topics - from basic Linux commands to intro malware analysis - no local lab setup required.",
    journey: "This is where theory turns into muscle memory. Instead of just reading about a concept, you're actually doing it in a real (safe) environment - exactly what technical interviews and real SOC/analyst work expect from you.",
  },
  'TryHackMe Pre-Security': {
    teaches: "The absolute basics: how networks work, what a web request actually is, and core security terminology - aimed at someone with zero technical background.",
    journey: "If cybersecurity is a completely new field for you, this is the true starting line. It exists specifically so nobody gets lost in jargon before they've even had a chance to get curious about the field.",
  },
  'TryHackMe Cyber 101': {
    teaches: "A hands-on, guided tour through common attacker tools and techniques - your first real look at things like Nmap, Metasploit, or a phishing simulation - inside a safe lab environment.",
    journey: "This is usually the first time it \"clicks\" that cybersecurity is something you do, not just something you read about. It's the on-ramp to thinking like both an attacker and a defender, whichever track you end up specializing in.",
  },
  'AZ-900': {
    teaches: "Core cloud concepts - what Azure actually is, its main services, how pricing works, and basic governance - with zero prior cloud experience assumed.",
    journey: "The overwhelming majority of companies you'll interview at run at least part of their infrastructure on a cloud platform. This is a fast, cheap way to speak that language credibly in an interview, no matter which of the 8 specializations you end up on.",
  },
  'Introduction to AI Security': {
    teaches: "How AI systems get attacked and how to defend them - data poisoning, prompt injection, model theft, privacy and supply chain risks - in nine short sessions of about 80 minutes in total. No AI or security background needed.",
    journey: "AI is already inside the tools you'll use day to day, and AI Security is one of the 8 specialization tracks here. This gives you the vocabulary early, isn't tied to any one cloud provider, and ends with a certificate you can add to LinkedIn.",
  },
  'AI-901': {
    teaches: "What AI and machine learning actually are, common AI workloads, and responsible AI principles - no coding or data science background needed.",
    journey: "You can't secure AI systems without knowing how they work. This is the gentlest start on the AI Security track, and it sets you up for AI-103 next.",
  },
  'SC-900': {
    teaches: "The building blocks of identity, access management, and compliance in a Microsoft cloud environment - Zero Trust, MFA, and the reasoning behind access controls.",
    journey: "This maps most directly onto real analyst work of any Core Foundations item. Identity and access sit at the center of almost every major breach you'll ever read about, so this gives you real, working vocabulary for it early.",
  },
  'CompTIA Security+': {
    teaches: "The industry-standard baseline for cybersecurity knowledge - threats, cryptography, risk management, and security operations - vendor-neutral and globally recognized.",
    journey: "This is the one cert almost every entry-level cybersecurity job posting names outright. It's the last Core Foundations item on purpose - it pulls together everything the others introduced, and it's usually the credential that gets your CV past the first filter.",
  },

  // ---- Specialization: SOC ----
  'CySA+': {
    teaches: "Behavioral threat detection, log/SIEM analysis, vulnerability management, and incident response - the practical, day-to-day skills of a SOC analyst, building directly on what Security+ introduced.",
    journey: "This is the specialization-level cert that actually matches the job title you're chasing on the SOC side of the Cybersecurity Analyst pathway. Where Security+ proves you know the concepts, CySA+ proves you can apply them to real alerts and real incidents.",
  },
  'SC-200': {
    teaches: "How to investigate, respond to, and hunt for threats using Microsoft Sentinel, Defender XDR, and Kusto Query Language (KQL) - the actual tools a SOC analyst uses in a Microsoft shop.",
    journey: "A huge share of real SOC jobs run on Microsoft's security stack. This is the cert that proves you can operate the specific tools you'll be handed on day one, not just the theory behind them.",
  },
  'THM SOC Level 1': {
    teaches: "A structured TryHackMe path covering the full SOC analyst toolkit hands-on - SIEM triage, phishing analysis, log analysis, and endpoint detection - through real guided labs.",
    journey: "This is where the SOC side of the pathway stops being theoretical. It's the practical rehearsal for the exact kind of alert triage you'd be doing in a junior SOC analyst seat.",
  },
  'Blue Team Level 1': {
    teaches: "A practical, exam-based certification covering security fundamentals, phishing analysis, digital forensics, SIEM, and incident response - built entirely around real defensive work, not multiple-choice theory.",
    journey: "BTL1's exam is a practical investigation, not a quiz - it's often cited by hiring managers as genuine proof you can actually do defensive work, which makes it a strong complement to the more theory-heavy certs on this track.",
  },
  'CISCO Cybersecurity Defense Analyst': {
    teaches: "A Splunk-powered SOC detection and response career path through Cisco's free NetAcad courses - SIEM fundamentals, log analysis and correlation, threat detection techniques, and incident response workflows, all hands-on with Splunk itself.",
    journey: "Splunk is one of the most widely deployed SIEM platforms in real SOCs, and this is the one item on this pathway that gets you free, genuine hands-on time in it. It rounds out the SOC tool coverage alongside SC-200's Microsoft stack.",
  },

  // ---- Offensive certs (Cybersecurity Analyst Specialization and Advanced) ----
  'eJPT': {
    teaches: "Core penetration testing methodology - reconnaissance, scanning, exploitation, and reporting - validated through a genuinely hands-on practical exam rather than multiple-choice questions.",
    journey: "This is usually the first real proof-of-skill cert on the offensive side of the Cybersecurity Analyst pathway - affordable, genuinely practical, and a common first rung before something like OSCP.",
  },
  'THM Junior Pentester': {
    teaches: "A structured TryHackMe learning path covering the fundamentals of penetration testing - web app attacks, network exploitation, and privilege escalation - through guided, hands-on rooms.",
    journey: "This is the practical on-ramp for the whole track: it takes the concepts from Pre-Security/Cyber 101 and turns them into an actual, repeatable pentesting workflow.",
  },
  'THM Offensive Pentesting': {
    teaches: "A harder, more realistic TryHackMe path simulating full attack chains against more complex, less guided environments - closer to what a real engagement actually looks like.",
    journey: "This is the step up in difficulty right before OSCP - it's where members build the independence and troubleshooting stamina that a real, unguided exam like OSCP actually demands.",
  },
  'Burp Suite Certified Practitioner': {
    teaches: "Rigorous, exam-based validation of web application penetration testing skills, using Burp Suite - the industry-standard tool - set and administered by PortSwigger themselves.",
    journey: "Web apps are still one of the most common entry points in real engagements, and BSCP is the one credential that specifically proves you can find and exploit real web vulnerabilities, not just recite the OWASP Top 10.",
  },
  'OSCP': {
    teaches: "A grueling, fully hands-on 24-hour practical exam - compromise real machines, escalate privileges, and write a professional-grade report, with zero multiple-choice questions anywhere in the process.",
    journey: "This is the single most recognized credential in offensive security hiring, full stop. It's deliberately the hardest, most expensive item on this track - everything else here exists to get you ready for this one.",
  },

  // ---- Specialization: Cloud Security ----
  'AZ-104': {
    teaches: "Day-to-day Azure administration - managing identities, storage, virtual networks, and compute resources - the practical skills behind actually running an Azure environment, not just knowing what it is.",
    journey: "AZ-900 proved you know the concepts; this proves you can actually operate the platform. It's usually the first \"real\" cert on the Cloud Security track, before the security-specific ones layer on top.",
  },
  'SC-500': {
    teaches: "How to design and implement end-to-end security controls across cloud AND AI workloads - Microsoft Entra ID, Defender for Cloud, Sentinel, Security Copilot, and securing AI agents themselves - Microsoft's newest security engineering cert, replacing the retiring AZ-500.",
    journey: "This is the most current, forward-looking cert on the Cloud Security track - it folds AI workload security directly into cloud security engineering, which is exactly where the industry is heading right now.",
  },
  'Terraform Associate': {
    teaches: "How to write, plan, apply, and manage infrastructure configurations using Terraform across multi-cloud environments (AWS, Azure, GCP) - the industry-standard tool for Infrastructure as Code.",
    journey: "Cloud and DevSecOps teams don't click through consoles anymore - they write code that provisions infrastructure. This is the cert that proves you can work the way real cloud teams actually work day to day.",
  },
  'SC-100': {
    teaches: "How to design security strategy and architecture across identity, infrastructure, data, and applications - a higher-level, cross-domain view than any single fundamentals or associate exam covers.",
    journey: "This is an Expert-level cert - it sits above the others on this track deliberately, aimed at someone ready to design a security strategy, not just implement one piece of it. A strong signal for anyone eyeing a senior or lead cloud security role.",
  },
  'AZ-305': {
    teaches: "How to design solutions across compute, networking, storage, and security on Azure at an Expert level - translating business requirements into a real, working cloud architecture.",
    journey: "This is the general cloud-architecture counterpart to SC-100's security-specific focus - between the two, you can credibly design an Azure environment and defend why it's secure.",
  },

  // ---- Specialization: DevSecOps ----
  'Linux Essentials': {
    teaches: "Core Linux skills - the command line, file systems, basic scripting, and how open-source software actually works - from the Linux Professional Institute.",
    journey: "DevSecOps runs almost entirely on Linux - CI/CD runners, containers, cloud VMs, all of it. This is the foundation that makes every other DevSecOps cert and tool on this track actually make sense.",
  },
  'GH-900': {
    teaches: "The fundamentals of GitHub itself - repositories, branching, pull requests, and collaboration workflows - the basic mechanics of how modern software actually gets built and shipped.",
    journey: "Before you can secure a CI/CD pipeline, you need to understand the platform it's built on. This is the on-ramp to GH-500 and to the DevSecOps track's whole \"secure the pipeline\" theme.",
  },
  'GH-500': {
    teaches: "How to use GitHub's Advanced Security features - code scanning, secret scanning, and dependency review - to catch vulnerabilities before they ever reach production.",
    journey: "This is DevSecOps in one certification: security folded directly into the same pipeline developers already use, not bolted on afterward. It's one of the most directly job-relevant certs on this track.",
  },
  'KCNA': {
    teaches: "The fundamentals of Kubernetes and the broader cloud native ecosystem - containers, orchestration, observability, and application delivery - CNCF's own entry-level certification.",
    journey: "Kubernetes now runs a huge share of modern infrastructure. This is the credential that proves you understand the platform DevSecOps teams are actually securing, before you specialize in securing it specifically.",
  },
  'KCSA': {
    teaches: "Security-specific Kubernetes concepts - the 4C's of cloud native security, pod security, network policies, and supply chain security - building directly on what KCNA introduces.",
    journey: "This is where the DevSecOps track's two halves - \"Dev\" and \"Sec\" - actually meet on Kubernetes specifically. It's the natural next step right after KCNA.",
  },
  'AZ-400': {
    teaches: "How to design and implement DevOps practices on Azure end to end - CI/CD pipelines, infrastructure as code, dependency management, and application monitoring.",
    journey: "This is an Expert-level cert that ties the whole DevSecOps track together on Microsoft's platform specifically - the natural \"capstone\" alongside AZ-104, once the fundamentals are solid.",
  },
  'CDP': {
    teaches: "The full practical DevSecOps skill set in one six-hour, hands-on exam (80% pass mark, no multiple choice) - building secure CI/CD pipelines, running SCA/SAST/DAST tooling, and securing Infrastructure as Code under real exam conditions.",
    journey: "This is the track's real capstone - vendor-neutral, unlike AZ-400 or SC-500, and a direct test of whether you can actually DO DevSecOps end to end rather than describe it. Most people take it last, once every other cert on this track is behind them.",
  },
  'Python (or any programming language)': {
    teaches: "Enough scripting ability to automate repetitive tasks, parse logs, or write a small security tool - Python is the most common choice in this field, but the underlying skill (not the specific language) is what matters.",
    journey: "This is marked optional for a reason - it's not a certification, it's a genuinely useful skill. Being able to write even simple scripts sets DevSecOps (and honestly, every track's) candidates apart in interviews.",
  },

  // ---- Specialization: IAM ----
  'SC-300': {
    teaches: "How to design, implement, and operate identity and access management using Microsoft Entra ID - authentication, authorization, governance, and hybrid identity.",
    journey: "Identity is the core of the IAM track, and this is the Microsoft-specific version of exactly that - directly relevant since Entra ID is one of the most widely deployed identity platforms in the industry.",
  },
  'THM Active Directory Basics': {
    teaches: "How Active Directory actually works under the hood - domains, users, groups, and group policy - through a real, hands-on TryHackMe lab environment.",
    journey: "Active Directory still runs identity for most large organizations. This is the hands-on counterpart to SC-300's theory - actually seeing how AD is structured before you're asked to secure or attack it.",
  },
  'Okta Certified Professional': {
    teaches: "How to configure and administer Okta - one of the most widely used enterprise identity and single sign-on platforms - covering provisioning, authentication policies, and integrations.",
    journey: "Where SC-300 covers Microsoft's identity platform, this covers the other major one companies actually run. Between the two, you can speak credibly about identity in almost any enterprise environment you interview at.",
  },
  'CyberArk Defender': {
    teaches: "How to operate CyberArk's Privileged Access Management platform - the tools that control, monitor, and secure access to an organization's most sensitive accounts and credentials.",
    journey: "Privileged accounts are the target in almost every major breach - this cert proves you understand the specific discipline (PAM) built to stop that, which is a genuinely specialized, in-demand corner of IAM.",
  },
  'SailPoint Certified Identity Security Administrator': {
    teaches: "How to administer SailPoint's identity governance platform - access certifications, provisioning workflows, and policy enforcement across an organization's full identity lifecycle.",
    journey: "This rounds out the IAM track with identity governance specifically - the \"who should have access to what, and who signs off on it\" side of IAM, distinct from the authentication-focused certs earlier on this track.",
  },

  // ---- Specialization: AI Security ----
  'AI-103': {
    teaches: "How to design and build AI-powered applications and agents on Azure - integrating language models, orchestrating agent workflows, and deploying AI solutions responsibly.",
    journey: "You can't secure what you don't understand how to build. This gives you the builder's-eye view of how AI applications and agents actually work, which is exactly what you need before specializing in attacking or defending them.",
  },
  'CompTIA SecAI+': {
    teaches: "The security-specific side of AI systems - securing AI models, data pipelines, and deployments, plus using AI as a security tool itself - CompTIA's own dedicated AI security certification.",
    journey: "This is the direct AI Security counterpart to CompTIA Security+ on the general track - the credential that maps most literally onto \"AI Security\" as a job title.",
  },
  'OWASP Top 10 for LLM Applications': {
    teaches: "The ten most critical, most common vulnerability classes specific to large language model applications - prompt injection, insecure output handling, training data poisoning, and more - maintained by the same OWASP project behind the original web Top 10.",
    journey: "This is a free reference guide, not a paid cert - but it's the one document almost every real AI Security job posting and interview will assume you've read. It's the fastest way to sound credible on this specific, fast-moving topic.",
  },
  'LLM Security Fundamentals': {
    teaches: "How applications built on large language models are attacked and secured - the OWASP LLM Top 10 explained one risk at a time, an 8-step security pipeline, and the frameworks behind it (MITRE ATLAS, the EU AI Act, ISO 42001). Free from AI Security University, just over two hours.",
    journey: "It turns the OWASP Top 10 for LLMs from a document you've read into risks you can explain out loud, which is what an interviewer will ask you to do. It ends with a certificate you can add to LinkedIn.",
  },
  'MCP Security Fundamentals': {
    teaches: "What the Model Context Protocol is - the way AI agents connect to tools, files and company data - and how those connections get abused, through the OWASP MCP Top 10 and best practices. Free from AI Security University, just over two hours.",
    journey: "Companies are connecting AI agents to their real systems right now, and few security people understand the risk yet. Being able to talk about it clearly sets you apart early. It ends with a certificate you can add to LinkedIn.",
  },
  'THM AI Security': {
    teaches: "Practical, hands-on labs covering real AI security scenarios - attacking and defending LLM applications - through TryHackMe's guided rooms.",
    journey: "This is where the OWASP Top 10 for LLMs stops being a reading list and becomes something you've actually done. Hands-on practice here is genuinely rare in this field right now, which makes it a real differentiator.",
  },

  // ---- Specialization: GRC ----
  'ISO/IEC 27001 Foundation': {
    teaches: "The structure and requirements of ISO/IEC 27001 - the internationally recognized standard for building and running an Information Security Management System (ISMS).",
    journey: "ISO 27001 is one of the most universally recognized security standards in the world - this is often the very first GRC credential someone earns, since so many other frameworks and audits reference it directly.",
  },
  'NIST Cybersecurity Framework (CSF)': {
    teaches: "The structure of the NIST CSF - Identify, Protect, Detect, Respond, Recover - a widely adopted framework for understanding and managing cybersecurity risk at an organizational level.",
    journey: "NIST CSF shows up constantly in GRC work, especially with US-facing or regulated organizations. Fluency here is often assumed rather than explicitly asked for in interviews, which makes it easy to underestimate how often you'll actually need it.",
  },
  'ISC2 CGRC': {
    teaches: "A comprehensive view of governance, risk management, and compliance from ISC2 - the same organization behind CISSP - covering the full risk management lifecycle end to end.",
    journey: "This is one of the two full professional-level GRC certifications on this track (alongside CRISC) - a genuinely respected, harder-earned credential once you're ready to go beyond the foundational frameworks.",
  },
  'ISACA CRISC': {
    teaches: "How to identify, assess, and manage IT risk specifically - connecting technical risk directly to business impact, from ISACA, one of the most established names in GRC certification.",
    journey: "CRISC is one of the most consistently in-demand GRC credentials on real job postings. It's the natural full-certification step up once the fundamentals-level frameworks (ISO 27001, NIST CSF) feel solid.",
  },
  'ISACA IT Risk Fundamentals': {
    teaches: "The foundational principles of IT risk management - identifying, assessing, and responding to risk - as a genuinely entry-level certificate, no prior experience required.",
    journey: "This is the accessible on-ramp to CRISC - real ISACA content at a fraction of the cost and difficulty, which makes it a smart first step into risk management specifically before committing to the full certification.",
  },
  'POPIA/GDPR Practitioner': {
    teaches: "The practical requirements of South Africa's POPIA and the EU's GDPR - two of the most consequential data protection laws in the world - and how organizations actually stay compliant with them.",
    journey: "Privacy law isn't going away, and for a South African-based community, POPIA fluency is genuinely locally relevant in a way most international certs aren't. This is often the most directly applicable GRC item for a local employer.",
  },
  'ITIL 4 Foundation': {
    teaches: "The fundamentals of IT Service Management (ITSM) - how organizations actually deliver, support, and continually improve IT services - the global standard framework for it.",
    journey: "GRC work rarely happens in a vacuum - it touches how IT services are actually run day to day. ITIL gives you that operational vocabulary, which is often what separates a GRC hire who can only talk policy from one who can talk to the IT team too.",
  },

  // ---- Projects: SOC ----
  'Cloud SIEM Detection Lab': {
    teaches: "How to actually stand up a SIEM - not just use one someone else configured - by deploying a real platform (Wazuh or Elastic), feeding it real log data, and writing detection rules that catch real behavior.",
    journey: "This is the project that turns \"I've studied SIEM concepts\" into \"I've built one.\" It's exactly the kind of concrete, demonstrable proof a hiring manager can ask you to walk through in an interview.",
  },
  'Incident Response Write-Up': {
    teaches: "How to run and document a complete incident response, start to finish - detection, containment, eradication, and lessons learned - the same structure real IR teams use.",
    journey: "Almost every SOC interview eventually asks \"walk me through how you'd handle an incident.\" This project means you have a real, specific answer instead of a generic textbook one.",
  },

  // ---- Projects: Cybersecurity Analyst ----
  'Purple Team Detection Lab': {
    teaches: "How an attack looks from both sides - run a small attack against your own lab (a brute-force or a web exploit), then find it in your SIEM logs, write a detection rule that catches it, and record the risk it poses to the business.",
    journey: "This is the Cybersecurity Analyst pathway in one project: offensive, SOC and GRC skills used together on the same problem. Being able to say \"I attacked it, caught it and explained the risk\" shows an employer you understand the whole security team, not just one seat in it.",
  },
  'Full Pentest Report': {
    teaches: "How to run a complete penetration test against a vulnerable-by-design target and write it up the way a real client would actually receive it - findings, CVSS scoring, and remediation guidance.",
    journey: "Finding vulnerabilities is only half the job - the report is what a client actually pays for. This project proves you can do both halves, which is exactly what separates a hobbyist from someone ready to be paid for this work.",
  },
  'Custom Offensive Tool Build': {
    teaches: "How to design, write, and document a small offensive security tool of your own - a scanner, a fuzzer, or similar - instead of only ever running tools someone else built.",
    journey: "Building even a simple tool proves a level of understanding that using off-the-shelf tools alone can't. It's a genuine standout on a CV, since most junior candidates have only ever run Nmap and Metasploit, never built anything themselves.",
  },

  // ---- Projects: Cloud Security ----
  'Secure a Cloud Environment': {
    teaches: "How to stand up a small real cloud environment and then actually harden it - least-privilege IAM, network segmentation, logging - and document the before-and-after state.",
    journey: "Cloud Security certs prove you know the concepts; this project proves you can apply them to something real. \"I secured a real environment and can show you what changed\" is a genuinely strong interview answer.",
  },
  'Cloud Security Posture Audit': {
    teaches: "How to audit a cloud environment against an actual industry benchmark (CIS Benchmarks or the Well-Architected Framework) and document what you found.",
    journey: "Auditing is a distinct, real skill from building - a lot of cloud security work is reviewing someone else's environment, not your own. This project proves you can do that half of the job too.",
  },

  // ---- Projects: DevSecOps ----
  'Secure CI/CD Pipeline': {
    teaches: "How to build a real CI/CD pipeline with security scanning gates built in - SAST, dependency scanning, or container scanning - and document exactly how it's wired together.",
    journey: "This is DevSecOps in its purest form: security that's automated into the pipeline, not a manual review bolted on afterward. It's the single most representative project you could build for this track.",
  },
  'IaC Security Review': {
    teaches: "How to write real Terraform for a small environment, scan it with a real tool (Checkov or tfsec), and then actually fix what it finds - documenting the before-and-after.",
    journey: "Misconfigured infrastructure is one of the most common real-world breach causes. This project proves you can catch that class of mistake before it ever gets deployed, not just after the fact.",
  },

  // ---- Projects: IAM ----
  'Zero Trust Access Design': {
    teaches: "How to actually design an IAM access model from scratch for a hypothetical organization - least-privilege roles, MFA enforcement, and conditional access - not just describe Zero Trust as a concept.",
    journey: "Anyone can define \"Zero Trust\" in an interview. Far fewer candidates can actually design what it looks like in practice - this project is proof you're one of them.",
  },
  'Active Directory Hardening Lab': {
    teaches: "How to set up a small Active Directory lab and then actually harden it using real, documented best practices - and explain exactly what you changed and why.",
    journey: "AD attacks are still one of the most common paths to a full domain compromise. Showing you can harden AD, not just describe how it works, is a genuine, specific signal for an IAM-focused role.",
  },

  // ---- Projects: AI Security ----
  'Red Team an LLM App': {
    teaches: "How to actually attempt prompt injection and jailbreak attacks against a real LLM-powered application, and document what worked, what didn't, and why - grounded in the OWASP Top 10 for LLMs.",
    journey: "AI Security is new enough that very few candidates have hands-on attack experience yet. Being able to say \"I've actually red-teamed an LLM app\" puts you meaningfully ahead in a field where most people only have theory.",
  },
  'AI Risk Assessment Write-Up': {
    teaches: "How to research a genuine AI security risk - model poisoning or data leakage, for example - and write up exactly how it would apply to a hypothetical company's real AI deployment.",
    journey: "This is the analytical, risk-focused half of AI Security, distinct from the hands-on red-teaming project - together they cover both how AI systems get attacked and how organizations should think about that risk.",
  },

  // ---- Projects: GRC ----
  'Mock Risk Assessment': {
    teaches: "How to actually perform a risk assessment for a hypothetical organization using a real, recognized framework (NIST RMF or ISO 27001) - not just describe what a risk assessment is.",
    journey: "Risk assessment is the core, repeatable activity of GRC work. This project proves you can actually run the process end to end, which is exactly what a GRC analyst is hired to do.",
  },
  'Compliance Gap Analysis': {
    teaches: "How to assess a hypothetical company's actual compliance posture against a real regulation (POPIA or GDPR) and document the specific gaps and a remediation plan.",
    journey: "Gap analysis is one of the most common real deliverables in GRC work - this project is direct, portfolio-ready practice for exactly that, using regulations that are genuinely, currently in force.",
  },

  // ---- Specialization: Network Security ----
  'CCNA': {
    teaches: "Professional-level networking fundamentals - routing, switching, IP addressing, and network security basics - Cisco's own flagship associate-level certification.",
    journey: "This is the foundational credential almost every network security role assumes you already have. Where the free Cisco Junior Cyber Pathway (see Resources) gives you a first taste, CCNA is the real, industry-recognized proof you understand networking at a professional level.",
  },
  'TryHackMe Network Fundamentals': {
    teaches: "A hands-on, guided module covering how networks actually work in practice - packet analysis, common protocols, and traffic patterns - through real TryHackMe labs.",
    journey: "This is where CCNA's theory turns into something you've actually done - capturing and reading real traffic, not just answering exam questions about it.",
  },
  'Fortinet NSE 4': {
    teaches: "How to administer FortiGate firewalls in production - policies, VPNs, and security profiles - Fortinet's own official Network Security Professional certification.",
    journey: "Fortinet is one of the most widely deployed firewall platforms in the world, and NSE 4 is the entry point into their genuinely respected NSE certification track - a strong, specific signal for network security hiring.",
  },
  'Palo Alto Networks PCNSA': {
    teaches: "How to configure and administer Palo Alto Networks' next-generation firewalls - security policies, App-ID, and threat prevention - the other major enterprise firewall platform.",
    journey: "Between this and NSE 4, you can credibly operate the two firewall platforms companies actually run in production, not just describe firewall concepts in the abstract.",
  },
  'Wireshark Certified Network Analyst (WCNA)': {
    teaches: "Deep, exam-based validation of packet-level traffic analysis using Wireshark - the industry-standard protocol analyzer - reading and interpreting real network behavior at the byte level.",
    journey: "Almost every serious network security investigation eventually comes down to reading packets. WCNA is the credential that proves you can actually do that, not just recognize the tool's icon.",
  },
  // AZ-104 is shared with the Cloud Security track and keeps its entry there.
  'AZ-700': {
    teaches: "How to design, implement, and secure Azure networking - virtual networks, hybrid connectivity, load balancing, routing, and network security services like Azure Firewall - Microsoft's Azure Network Engineer Associate certification.",
    journey: "Most of the networks you will protect now run partly in the cloud. After CCNA and a firewall platform, AZ-700 proves you can apply the same networking and security skills in Azure, and it builds directly on AZ-104.",
  },

  // ---- Projects: Network Security ----
  'Segment a Home/Lab Network': {
    teaches: "How to actually design and implement network segmentation - VLANs, firewall rules, and basic intrusion detection - on a real home or lab network, not just diagram it.",
    journey: "This is the project that turns \"I know what network segmentation is\" into \"I've built it.\" It's exactly the kind of concrete, walk-me-through-it proof a hiring manager can ask about in an interview.",
  },
  'Packet Capture Analysis Write-Up': {
    teaches: "How to capture and analyze real network traffic with Wireshark, identify a genuinely suspicious pattern, and document what it means and why it matters.",
    journey: "This is the practical counterpart to WCNA's exam-based proof - a real, portfolio-ready write-up showing you can find something meaningful in a packet capture, not just pass a multiple-choice test about one.",
  },

  // ---- Advanced: SOC ----
  'CompTIA SecurityX': {
    teaches: "Advanced security architecture and engineering - governance/risk/compliance, security architecture, security engineering, and security operations at a senior, design-level depth, not just day-to-day operation.",
    journey: "This is CompTIA's top-tier cert (formerly CASP+), aimed at someone ready to architect enterprise security solutions, not just run them. It's the Tier 2 certification on the Advanced phase of the Cybersecurity Analyst pathway.",
  },
  'AWS Certified Security – Specialty': {
    teaches: "Deep, AWS-specific security specialization - threat detection and incident response, security logging and monitoring, infrastructure security, identity and access management, and data protection at cloud scale.",
    journey: "A huge share of real infrastructure runs on AWS specifically, and this proves you can secure it at depth, not just generally understand cloud security concepts. The AWS counterpart to SC-500 on this track.",
  },
  'Write & Tune 3 Detection Rules': {
    teaches: "How to actually write, deploy, and tune detection rules at your own SOC - not just study detection theory - including documenting each rule's logic and its real false-positive rate.",
    journey: "Tier 1 analysts triage alerts someone else wrote the rules for. Writing and tuning your own is the first real step toward Tier 2/3 work - proof you understand detection logic well enough to build it, not just respond to it.",
  },
  'Run a Real Threat Hunt': {
    teaches: "How to run a real, proactive threat hunt - pick one MITRE ATT&CK technique, hunt for evidence of it in your own environment, and write up exactly what you found (or didn't).",
    journey: "Threat hunting is the proactive counterpart to reactive alert triage - going looking for what your detections might be missing. This is proof you can work ahead of an alert, not just respond to one.",
  },
  'THM SOC Level 2': {
    teaches: "The advanced follow-on to SOC Level 1 - deeper threat hunting, malware analysis fundamentals, advanced incident response, and threat intelligence, aimed at analysts ready to move beyond Tier 1 triage.",
    journey: "This is where the pathway's hands-on TryHackMe SOC path continues past the fundamentals - the natural next step once SOC Level 1 and CySA+/SC-200 feel solid, and a strong companion to the real threat-hunting item above.",
  },
  'Automate a Real SOC Workflow': {
    teaches: "How to actually automate a real, manual SOC task - AI-assisted or scripted - and document exactly how much manual time it replaces.",
    journey: "SOC teams increasingly expect analysts who can automate their own repetitive work, not just do it by hand every time. This is concrete proof you can spot a manual bottleneck and actually fix it.",
  },
  'Build a SOAR Playbook': {
    teaches: "How to design and build a real SOAR (Security Orchestration, Automation and Response) playbook, if your SOC has the tooling for it - automating the response side, not just detection.",
    journey: "This is the automation track's natural extension from detection into response - SOAR is where a lot of modern SOC efficiency actually comes from, and hands-on playbook experience is a genuine differentiator at the senior analyst level.",
  },
  'Own a Real Incident End-to-End': {
    teaches: "How to own a real security incident completely, start to finish - detection, containment, eradication, and lessons learned - written up as a sanitized case study.",
    journey: "This is one of the clearest signs of Tier 2/3 readiness: not just contributing to an incident response, but actually owning one from first alert to final write-up.",
  },
  'Mentor a Tier 1 Analyst': {
    teaches: "How to actually mentor someone more junior than you - walking a Tier 1 analyst through one real triage case this quarter, not just doing the work yourself.",
    journey: "Leadership on a SOC team isn't a title, it's a demonstrated skill - and mentoring is usually the very first form it takes. This is proof you're ready to help build the next analyst, not just be one.",
  },
  'Present Findings to a Stakeholder': {
    teaches: "How to present technical security findings to a non-technical stakeholder - translating what you found into what it actually means for the business.",
    journey: "The best technical analysis in the world doesn't matter if you can't explain it to the person who has to act on it. This is the communication skill that separates a strong individual contributor from someone ready for a lead or client-facing role.",
  },
  // ---- Added with the SOC -> Cybersecurity Analyst move and the track
  // updates of 2026-10-26 ----
  'ISC2 Certified in Cybersecurity (CC)': {
    teaches: "The core ideas of cybersecurity in five areas - security principles, business continuity and incident response, access control concepts, network security, and security operations - tested by a multiple-choice exam. It asks for no work experience.",
    journey: "The first step on the GRC track. It teaches the vocabulary that ISO 27001 and the risk exams assume you already know, and it is a recognised ISC2 credential from day one.",
  },
  'KodeKloud 100 Days of Cloud': {
    teaches: "A free, daily set of hands-on cloud tasks you do in a real environment in your browser, so the services you read about for the exams are ones you have actually used.",
    journey: "Six exams with no practice makes a paper-certified engineer. This is the hands-on side of the Cloud Security track, and it runs alongside the exams, not after them.",
  },
  'CCSK': {
    teaches: "Cloud security from the Cloud Security Alliance - governance, risk and compliance, identity, data security, and how responsibility is shared between you and the cloud provider - tested by an open-book online exam.",
    journey: "It is vendor-neutral, so it counts whether you studied Azure or AWS. A good capstone once the associate exams are done, and a respected name on a cloud security CV.",
  },
  'Run a Cloud Posture Review at Your Job': {
    teaches: "How to review the security settings of a real cloud environment against a benchmark such as CIS or the Well-Architected Framework, and write up what you found and what you would fix first.",
    journey: "Advanced work is proof you can do the job, not another exam. A real review at your own workplace, written up with the sensitive details removed, is the strongest thing you can bring to a cloud security interview.",
  },
  'Lakera Gandalf': {
    teaches: "A game where you trick an AI chatbot into giving up a secret password. Each level adds a stronger defence, so you feel how prompt injection works and why simple filters fail.",
    journey: "The quickest way to see prompt injection for yourself. It is a free warm-up for the PortSwigger labs and for the Red Team an LLM App project.",
  },
  'PortSwigger LLM Attack Labs': {
    teaches: "Free labs from PortSwigger's Web Security Academy on attacking apps built on large language models - prompt injection, insecure handling of model output, and abusing the APIs a model is allowed to call.",
    journey: "These are guided, graded practice for the Red Team an LLM App project. They need only a free PortSwigger account.",
  },
};

// A member only sees their Specialization section once they've completed
// this many Core Foundations certs. It was 5 of 8; when the CISCO Junior
// Cyber Pathway was retired (2026-10-14, still available under Resources)
// the catalog became 7 items and the bar dropped to 4, the same count as
// CORE_FOUNDATIONS_MIN_REQUIRED ("foundations met").
export const SPECIALIZATION_UNLOCK_MIN = 4;

// Refer a Friend's reward, in Rand - single source of truth so the member
// modal, the referrals list, and the admin table all show the same figure
// instead of three hardcoded "R500"s that could quietly drift apart if the
// amount ever changes. See supabase/039_referrals.sql's status column for
// how a referral moves from Pending -> Joined -> Reward Paid Out Out (or Not Interested).
export const REFERRAL_REWARD_AMOUNT = 500;

// Standard Specialization catalogs, by roadmap_track and the category name
// each track's specialization items are grouped under. Only tracks with a
// defined catalog here get the admin "Add Standard Specialization"
// quick-fill.
export const SPECIALIZATION_CATALOGS = {
  // The generalist pathway that replaced the Offensive Security track
  // (2026-10-22), and that took the SOC track in on 2026-10-26: SOC, cloud,
  // GRC, AI security, DevSecOps and offensive items in one list. Finished
  // work always still counts (progress is matched by title). The two
  // "Optional" items are the paid and longer SOC extras and still count
  // toward the Projects unlock percentage, the same as the optional Python
  // item on DevSecOps. The deeper offensive certs, and SOC's Tier 2 and
  // detection work, are in ADVANCED_CATALOGS below.
  'Cybersecurity Analyst': {
    category: 'Cybersecurity Analyst',
    items: [
      { title: 'CySA+', defaultDetail: 'SOC' },
      { title: 'THM SOC Level 1', defaultDetail: 'SOC' },
      { title: 'SC-200', defaultDetail: 'SOC' },
      { title: 'AZ-104', defaultDetail: 'Cloud' },
      { title: 'ISACA IT Risk Fundamentals', defaultDetail: 'GRC' },
      { title: 'THM AI Security', defaultDetail: 'AI Security' },
      { title: 'GH-900', defaultDetail: 'DevSecOps' },
      { title: 'GH-500', defaultDetail: 'DevSecOps' },
      { title: 'THM Junior Pentester', defaultDetail: 'Offensive' },
      { title: 'Blue Team Level 1', defaultDetail: 'SOC - Optional' },
      { title: 'CISCO Cybersecurity Defense Analyst', defaultDetail: 'SOC - Optional' },
    ],
  },
  'Cloud Security': {
    category: 'Cloud Security',
    // SC-100 and AZ-305 moved to ADVANCED_CATALOGS (2026-10-26). The order
    // is deliberate: on AWS the Microsoft security exams all show as the one
    // AWS Security Specialty, which then lands last, after the associate
    // exam and the hands-on practice it expects.
    items: [
      { title: 'AZ-104', defaultDetail: '' },
      { title: 'KodeKloud 100 Days of Cloud', defaultDetail: 'Free' },
      { title: 'Terraform Associate', defaultDetail: '' },
      { title: 'KCNA', defaultDetail: '' },
      { title: 'KCSA', defaultDetail: '' },
      { title: 'SC-200', defaultDetail: '' },
      { title: 'SC-500', defaultDetail: '' },
    ],
  },
  DevSecOps: {
    category: 'DevSecOps',
    items: [
      { title: 'Linux Essentials', defaultDetail: '' },
      { title: 'GH-900', defaultDetail: '' },
      { title: 'GH-500', defaultDetail: '' },
      { title: 'KCNA', defaultDetail: '' },
      { title: 'KCSA', defaultDetail: '' },
      { title: 'Terraform Associate', defaultDetail: '' },
      { title: 'AZ-104', defaultDetail: '' },
      { title: 'AZ-400', defaultDetail: '' },
      { title: 'SC-500', defaultDetail: '' },
      { title: 'CDP', defaultDetail: '' },
      { title: 'Python (or any programming language)', defaultDetail: 'Optional' },
    ],
  },
  GRC: {
    category: 'GRC',
    // ISC2 CGRC and ISACA CRISC moved to ADVANCED_CATALOGS and ITIL 4
    // Foundation was dropped (2026-10-26).
    items: [
      { title: 'ISC2 Certified in Cybersecurity (CC)', defaultDetail: '' },
      { title: 'ISO/IEC 27001 Foundation', defaultDetail: '' },
      { title: 'NIST Cybersecurity Framework (CSF)', defaultDetail: '' },
      { title: 'ISACA IT Risk Fundamentals', defaultDetail: '' },
      { title: 'POPIA/GDPR Practitioner', defaultDetail: '' },
    ],
  },
  IAM: {
    category: 'IAM',
    items: [
      { title: 'SC-300', defaultDetail: '' },
      { title: 'THM Active Directory Basics', defaultDetail: '' },
      { title: 'Okta Certified Professional', defaultDetail: '' },
      { title: 'CyberArk Defender', defaultDetail: '' },
      { title: 'SailPoint Certified Identity Security Administrator', defaultDetail: '' },
    ],
  },
  'AI Security': {
    category: 'AI Security',
    items: [
      { title: 'AI-901', defaultDetail: '' },
      { title: 'AI-103', defaultDetail: '' },
      { title: 'CompTIA SecAI+', defaultDetail: '' },
      { title: 'OWASP Top 10 for LLM Applications', defaultDetail: '' },
      { title: 'LLM Security Fundamentals', defaultDetail: 'Free' },
      { title: 'MCP Security Fundamentals', defaultDetail: 'Free' },
      { title: 'THM AI Security', defaultDetail: '' },
      { title: 'Lakera Gandalf', defaultDetail: 'Free' },
      { title: 'PortSwigger LLM Attack Labs', defaultDetail: 'Free' },
    ],
  },
  'Network Security': {
    category: 'Network Security',
    items: [
      { title: 'CCNA', defaultDetail: '' },
      { title: 'TryHackMe Network Fundamentals', defaultDetail: '' },
      { title: 'Fortinet NSE 4', defaultDetail: '' },
      { title: 'Palo Alto Networks PCNSA', defaultDetail: '' },
      { title: 'Wireshark Certified Network Analyst (WCNA)', defaultDetail: '' },
      { title: 'AZ-104', defaultDetail: '' },
      { title: 'AZ-700', defaultDetail: '' },
    ],
  },
};

// Standard Projects catalogs, by roadmap_track - unlocked once a member
// clears PROJECTS_UNLOCK_PERCENT of their own track's SPECIALIZATION_CATALOGS
// entry (see the "Projects" phase gate in My Roadmap). Two real, portfolio-
// grade projects per track, each tailored to what that track actually does
// day to day, rather than a generic "build something" prompt.
export const PROJECT_CATALOGS = {
  'Cybersecurity Analyst': {
    category: 'Cybersecurity Analyst Projects',
    items: [
      { title: 'Purple Team Detection Lab', defaultDetail: 'Attack your own lab, find the attack in your SIEM, write a rule that catches it, and record the business risk' },
      { title: 'Full Pentest Report', defaultDetail: 'Run a complete pentest against a vulnerable-by-design target, write a professional report with CVSS scoring and remediation' },
      { title: 'Mock Risk Assessment', defaultDetail: 'Perform a risk assessment for a hypothetical org using a real framework (NIST RMF or ISO 27001), document findings' },
      // The two SOC projects, which came across with the SOC track (2026-10-26).
      { title: 'Cloud SIEM Detection Lab', defaultDetail: 'Deploy a SIEM (e.g. Wazuh or Elastic), ingest logs from a cloud source, build 3 real detection rules' },
      { title: 'Incident Response Write-Up', defaultDetail: 'Document a full simulated incident end-to-end: detection, containment, eradication, lessons learned' },
    ],
  },
  'Cloud Security': {
    category: 'Cloud Security Projects',
    items: [
      { title: 'Secure a Cloud Environment', defaultDetail: 'Stand up a small Azure/AWS environment and harden it (least privilege, network segmentation, logging) - document before/after' },
      { title: 'Cloud Security Posture Audit', defaultDetail: 'Audit an environment against a real benchmark (CIS or the Well-Architected Framework), document findings' },
    ],
  },
  DevSecOps: {
    category: 'DevSecOps Projects',
    items: [
      { title: 'Secure CI/CD Pipeline', defaultDetail: 'Build a pipeline with integrated security scanning (SAST, dependency, or container scanning gates), document the setup' },
      { title: 'IaC Security Review', defaultDetail: 'Write Terraform for a small environment, scan it with Checkov or tfsec, fix the findings, document before/after' },
    ],
  },
  IAM: {
    category: 'IAM Projects',
    items: [
      { title: 'Zero Trust Access Design', defaultDetail: 'Design and document an IAM access model for a hypothetical org: least-privilege roles, MFA, conditional access' },
      { title: 'Active Directory Hardening Lab', defaultDetail: 'Set up a small AD lab, apply real hardening best practices, document what changed and why' },
    ],
  },
  'AI Security': {
    category: 'AI Security Projects',
    items: [
      { title: 'Red Team an LLM App', defaultDetail: 'Attempt prompt injection/jailbreak attacks against an LLM-powered app, document findings against the OWASP Top 10 for LLMs' },
      { title: 'AI Risk Assessment Write-Up', defaultDetail: "Research a real AI security risk (model poisoning, data leakage), document how it applies to a hypothetical company's deployment" },
    ],
  },
  GRC: {
    category: 'GRC Projects',
    items: [
      { title: 'Mock Risk Assessment', defaultDetail: 'Perform a risk assessment for a hypothetical org using a real framework (NIST RMF or ISO 27001), document findings' },
      { title: 'Compliance Gap Analysis', defaultDetail: "Assess a hypothetical company's posture against a real regulation (POPIA or GDPR), document gaps and remediation" },
    ],
  },
  'Network Security': {
    category: 'Network Security Projects',
    items: [
      { title: 'Segment a Home/Lab Network', defaultDetail: 'Design and implement VLANs, a firewall ruleset, and basic IDS/IPS on a home or lab network - document before/after' },
      { title: 'Packet Capture Analysis Write-Up', defaultDetail: 'Capture and analyze real traffic (or a public PCAP) with Wireshark, document a suspicious pattern you found and why it matters' },
    ],
  },
};

// The Advanced phase - for members already working the job, not trying to
// land it. Cybersecurity Analyst (which took in the old SOC track's Tier 1
// -> Tier 2 progression), Cloud Security and GRC have a catalog today; the
// other tracks would each need their own genuinely-researched "what comes
// after the first job" content, not a reskin of these, so they're
// deliberately left undefined for now rather than guessed at.
//
// Unlike SPECIALIZATION_CATALOGS/PROJECT_CATALOGS above, items carry their
// own `category` instead of one shared category on the catalog - Advanced
// content spans genuinely different themes (certs, hands-on detection work,
// automation, leadership) that read better as separate groups on the
// roadmap than one flat list.
export const ADVANCED_CATALOGS = {
  // Two lanes after the broad pathway: the offensive certs the old Offensive
  // Security track had (OSCP was dropped on 2026-10-26 as too expensive,
  // and CompTIA SecurityX added), and the defensive Tier 2 work that came
  // across with the SOC track. SOC's SC-500 and AWS Security Specialty
  // exams moved to Cloud Security's Advanced phase.
  'Cybersecurity Analyst': {
    items: [
      { category: 'Offensive Specialisation', title: 'THM Offensive Pentesting', defaultDetail: '' },
      { category: 'Offensive Specialisation', title: 'Burp Suite Certified Practitioner', defaultDetail: '' },
      { category: 'Tier 2 Certifications', title: 'CompTIA SecurityX', defaultDetail: '' },
      { category: 'Detection & Threat Hunting', title: 'Write & Tune 3 Detection Rules', defaultDetail: 'Document the logic and false-positive rate for each, at your own SOC' },
      { category: 'Detection & Threat Hunting', title: 'Run a Real Threat Hunt', defaultDetail: 'Pick one MITRE ATT&CK technique, hunt for it in your environment, write up what you found' },
      { category: 'Detection & Threat Hunting', title: 'THM SOC Level 2', defaultDetail: '' },
      { category: 'Automation & AI Workflows', title: 'Automate a Real SOC Workflow', defaultDetail: 'AI-assisted or scripted - document the manual time it replaces' },
      { category: 'Automation & AI Workflows', title: 'Build a SOAR Playbook', defaultDetail: 'If your SOC has the tooling for it' },
      { category: 'Incident Leadership', title: 'Own a Real Incident End-to-End', defaultDetail: 'Sanitized write-up: detection, containment, eradication, lessons learned' },
      { category: 'Incident Leadership', title: 'Mentor a Tier 1 Analyst', defaultDetail: 'Through one real triage case this quarter' },
      { category: 'Incident Leadership', title: 'Present Findings to a Stakeholder', defaultDetail: '' },
    ],
  },
  // Cloud Security's Advanced phase (2026-10-26): the expert-level exams that
  // used to sit in Specialization, plus the AWS Security Specialty from SOC.
  'Cloud Security': {
    items: [
      { category: 'Tier 2 Certifications', title: 'SC-100', defaultDetail: '' },
      { category: 'Tier 2 Certifications', title: 'AZ-305', defaultDetail: '' },
      { category: 'Tier 2 Certifications', title: 'AWS Certified Security – Specialty', defaultDetail: '' },
      { category: 'Tier 2 Certifications', title: 'CCSK', defaultDetail: '' },
      { category: 'Real-World Work', title: 'Run a Cloud Posture Review at Your Job', defaultDetail: 'Review a real environment against CIS or the Well-Architected Framework and write up the findings, with sensitive details removed' },
    ],
  },
  // GRC's Advanced phase (2026-10-26): the two certs that expect real work
  // experience, moved out of Specialization.
  GRC: {
    items: [
      { category: 'Tier 2 Certifications', title: 'ISC2 CGRC', defaultDetail: '' },
      { category: 'Tier 2 Certifications', title: 'ISACA CRISC', defaultDetail: '' },
    ],
  },
};

// ============================================================================
// EXAM READINESS - per-cert prep checklist + latest practice-test score,
// surfaced on the member-facing Cert Calendar tab. Deliberately not built
// on roadmap_items.detail (free text, never parsed anywhere) - these are
// real, structured milestones instead (051_exam_readiness.sql).
// ============================================================================

// Same 4 milestone keys for every cert so the readiness formula (50%
// checklist + 50% latest practice score) never has to special-case a
// cert's checklist length - only the labels differ. Security+ gets real,
// specific labels drawn from SecurityPlusGuideModal.jsx's own content
// (it's the one cert with a full in-app guide today); the other five get
// the same honest, generic milestones until someone writes cert-specific
// guide content for them too.
const GENERIC_READINESS_MILESTONES = [
  { key: 'study_course', label: 'Completed a full study course for this exam' },
  { key: 'objectives_reviewed', label: "Reviewed the exam's official objectives/skills outline" },
  { key: 'practice_test_1', label: 'Taken a first practice test' },
  { key: 'practice_test_2', label: 'Taken a second practice test' },
];

export const EXAM_READINESS_CATALOGS = {
  'Security+': {
    label: 'CompTIA Security+',
    milestones: [
      { key: 'study_course', label: "Watched Professor Messer's full Security+ video course" },
      { key: 'objectives_reviewed', label: 'Reviewed the official CompTIA Security+ exam objectives' },
      { key: 'practice_test_1', label: 'Taken a first ExamCompass/PocketPrep practice test' },
      { key: 'practice_test_2', label: 'Taken a second practice test' },
    ],
  },
  'AZ-900': { label: 'Microsoft AZ-900 (Azure Fundamentals)', milestones: GENERIC_READINESS_MILESTONES },
  'SC-200': { label: 'Microsoft SC-200 (Security Operations Analyst)', milestones: GENERIC_READINESS_MILESTONES },
  'SC-900': { label: 'Microsoft SC-900 (Security, Compliance & Identity Fundamentals)', milestones: GENERIC_READINESS_MILESTONES },
  'CySA+': { label: 'CompTIA CySA+', milestones: GENERIC_READINESS_MILESTONES },
  eJPT: { label: 'INE eJPT (Junior Penetration Tester)', milestones: GENERIC_READINESS_MILESTONES },
};

// Matches a free-text cert_calendar.cert_name (members type whatever they
// want, e.g. "CompTIA Security+" or "Security+ (SY0-701)") against the
// catalog above - same lowercase-substring approach CertDetailsModal.jsx
// already uses for its own cert knowledge base, so the two stay consistent
// rather than each inventing a different matching rule. Returns the
// catalog key, or null if this cert has no defined readiness program yet.
export function matchExamReadinessCert(certName) {
  const clean = (certName || '').toLowerCase();
  if (clean.includes('cysa')) return 'CySA+';
  if (clean.includes('ejpt')) return 'eJPT';
  if (clean.includes('az-900') || clean.includes('az900')) return 'AZ-900';
  if (clean.includes('sc-200') || clean.includes('sc200')) return 'SC-200';
  if (clean.includes('sc-900') || clean.includes('sc900')) return 'SC-900';
  // Checked after the more specific Microsoft/CySA+ matches above so
  // "Security Operations Analyst (SC-200)" doesn't get misread as
  // Security+ just for containing the word "security" - same permissive
  // 'security'/'sec+' substring CertDetailsModal.jsx already matches on.
  if (clean.includes('security') || clean.includes('sec+') || clean.includes('sy0-')) return 'Security+';
  return null;
}

// Every real cert name that shows up anywhere across CORE_FOUNDATIONS_CATALOG/
// SPECIALIZATION_CATALOGS/PROJECT_CATALOGS/ADVANCED_CATALOGS above, regrouped
// by the certifying vendor - feeds the Cert Calendar "Add to Calendar" form's
// dropdown so a member picks a real, correctly-spelled cert name instead of
// typing free text (which is what cert_calendar.cert_name still stores under
// the hood - this is just a better way to fill it in, and matchExamReadinessCert
// above still does its own loose matching against whatever ends up there).
// Deliberately excludes non-cert Projects/Advanced items (e.g. "Write & Tune
// 3 Detection Rules") - those aren't something you'd book an exam date for.
export const CERT_CATALOG_BY_VENDOR = [
  {
    vendor: 'CompTIA',
    // Every CompTIA cert currently on offer, not just the ones this
    // portal's own roadmap catalogs reference - a member booking through
    // Cert Calendar isn't limited to only their track's catalog certs.
    certs: [
      'CompTIA Tech+', 'CompTIA A+', 'CompTIA Network+', 'CompTIA Security+', 'CompTIA Linux+', 'CompTIA Server+',
      'CompTIA Cloud Essentials+', 'CompTIA Cloud+', 'CompTIA Data+', 'CompTIA DataSys+', 'CompTIA Project+',
      'CompTIA CySA+', 'CompTIA PenTest+', 'CompTIA SecurityX', 'CompTIA SecAI+',
    ],
  },
  {
    vendor: 'Microsoft/Azure',
    // Every current Microsoft Azure/security certification, fundamentals
    // through expert - not just the ones this portal's own roadmap
    // catalogs reference.
    certs: [
      'AZ-900', 'AI-901', 'DP-900', 'SC-900',
      'AZ-104', 'AZ-204', 'AZ-700', 'AZ-800', 'AZ-801', 'DP-100', 'DP-203', 'AI-102', 'SC-300', 'SC-200', 'SC-500',
      'AZ-305', 'AZ-400', 'SC-100',
      'AI-103',
    ],
  },
  {
    vendor: 'AI Security University',
    certs: ['Introduction to AI Security', 'LLM Security Fundamentals', 'MCP Security Fundamentals'],
  },
  {
    vendor: 'GitHub',
    certs: ['GH-900', 'GH-500'],
  },
  {
    vendor: 'Cisco',
    certs: ['CISCO Junior Cyber Pathway', 'CISCO Cybersecurity Defense Analyst', 'CCNA'],
  },
  {
    vendor: 'AWS',
    // The full current AWS certification lineup, foundational through
    // specialty - not just the one this portal's own roadmap catalogs
    // reference (AWS Certified Security – Specialty).
    certs: [
      'AWS Certified Cloud Practitioner', 'AWS Certified AI Practitioner',
      'AWS Certified Solutions Architect – Associate', 'AWS Certified Developer – Associate',
      'AWS Certified SysOps Administrator – Associate', 'AWS Certified Data Engineer – Associate',
      'AWS Certified Machine Learning Engineer – Associate',
      'AWS Certified Solutions Architect – Professional', 'AWS Certified DevOps Engineer – Professional',
      'AWS Certified Security – Specialty', 'AWS Certified Advanced Networking – Specialty',
      'AWS Certified SAP on AWS – Specialty',
    ],
  },
  {
    vendor: 'ISC2',
    certs: ['CISSP', 'ISC2 CGRC'],
  },
  {
    vendor: 'ISACA',
    certs: ['ISACA CRISC', 'ISACA IT Risk Fundamentals'],
  },
  {
    vendor: 'Offensive Security (OffSec)',
    certs: ['OSCP'],
  },
  {
    vendor: 'INE',
    certs: ['eJPT'],
  },
  {
    vendor: 'PortSwigger',
    certs: ['Burp Suite Certified Practitioner'],
  },
  {
    vendor: 'CNCF / Linux Foundation',
    certs: ['KCNA', 'KCSA'],
  },
  {
    vendor: 'LPI',
    certs: ['Linux Essentials'],
  },
  {
    vendor: 'HashiCorp',
    certs: ['Terraform Associate'],
  },
  {
    vendor: 'TryHackMe',
    certs: [
      'TryHackMe Pre-Security', 'TryHackMe Cyber 101', 'THM SOC Level 1', 'THM SOC Level 2',
      'THM Junior Pentester', 'THM Offensive Pentesting', 'THM Active Directory Basics', 'THM AI Security',
    ],
  },
  {
    vendor: 'Centri',
    certs: ['Blue Team Level 1'],
  },
  {
    vendor: 'Okta',
    certs: ['Okta Certified Professional'],
  },
  {
    vendor: 'CyberArk',
    certs: ['CyberArk Defender'],
  },
  {
    vendor: 'SailPoint',
    certs: ['SailPoint Certified Identity Security Administrator'],
  },
  {
    vendor: 'ISO',
    certs: ['ISO/IEC 27001 Foundation'],
  },
  {
    vendor: 'NIST',
    certs: ['NIST Cybersecurity Framework (CSF)'],
  },
  {
    vendor: 'PeopleCert',
    certs: ['ITIL 4 Foundation'],
  },
  {
    vendor: 'OWASP',
    certs: ['OWASP Top 10 for LLM Applications'],
  },
];

// Real breakdown info for every cert in CERT_CATALOG_BY_VENDOR above,
// keyed by the EXACT cert name string the dropdown writes into
// cert_calendar.cert_name - CertDetailsModal.jsx looks this up first
// (an exact match, not a fuzzy one), so every cert a member can actually
// pick now gets its own real breakdown instead of only the handful the
// modal's old fuzzy keyword matching happened to recognize (which also
// meant most calendar entries silently fell back to a generic filler, or
// worse, mismatched onto Security+'s breakdown for any cert whose name
// happened to contain "security"). Prices are real-world approximate
// USD list prices with a rough ZAR conversion - exact figures move with
// exchange rates and vendor promotions, so treat these as indicative,
// same as the original Security+/OSCP entries this replaces.
export const CERT_DETAILS_BY_NAME = {
  // ---- CompTIA ----
  'CompTIA Tech+': {
    title: 'CompTIA Tech+ (FC0-U71)',
    price: '$138 USD (~R 2,550 ZAR)',
    format: '72 Multiple Choice Questions (75 Minutes)',
    difficulty: 'Absolute Beginner IT Literacy',
    description: 'An entry point for anyone with no IT background at all - covers the basic building blocks of computing, from hardware and software to networking and security concepts, before any specialization.',
    domains: ['IT Concepts & Terminology', 'Infrastructure Basics', 'Applications & Software', 'Software Development Concepts', 'Database Fundamentals', 'Security Basics'],
    prerequisites: 'None - designed for complete beginners.',
  },
  'CompTIA A+': {
    title: 'CompTIA A+ (Core 1 & Core 2)',
    price: '$278 USD total (~R 5,150 ZAR, two exams)',
    format: 'Two Exams, ~90 Questions Each (90 Minutes Each)',
    difficulty: 'Foundational IT Support',
    description: 'The industry-standard entry cert for IT support roles - hardware, networking, mobile devices, troubleshooting, operating systems, and basic security, split across two required exams.',
    domains: ['Mobile Devices & Hardware', 'Networking Fundamentals', 'Operating Systems (Windows/Mac/Linux)', 'Troubleshooting Methodology', 'Security Fundamentals', 'Operational Procedures'],
    prerequisites: 'None recommended, though basic computer familiarity helps.',
  },
  'CompTIA Network+': {
    title: 'CompTIA Network+ (N10-009)',
    price: '$358 USD (~R 6,600 ZAR)',
    format: '90 Performance-Based & Multiple Choice Questions (90 Minutes)',
    difficulty: 'Foundational Networking Baseline',
    description: 'Establishes a career in core network infrastructure - validates skills to design, implement, troubleshoot, and secure essential wired and wireless networks.',
    domains: ['Networking Fundamentals & OSI/TCP-IP Models', 'Network Implementations & Routing Protocols', 'Network Operations & High Availability', 'Network Security Concepts & Firewall Policies', 'Network Troubleshooting & Diagnostic Tools'],
    prerequisites: 'Basic computer literacy or CompTIA A+ certification.',
  },
  'CompTIA Security+': {
    title: 'CompTIA Security+ (SY0-701)',
    price: '$392 USD (~R 7,100 ZAR — Discounted for HH Members)',
    format: '90 Multiple Choice & Performance-Based Questions (90 Minutes)',
    difficulty: 'Core Foundational Security Baseline',
    description: 'Global baseline certification validating foundational cybersecurity knowledge. Covers core principles of risk management, threat mitigation, network security architecture, and incident response operations.',
    domains: ['General Security Concepts & Cryptography', 'Threats, Vulnerabilities, and Mitigations', 'Security Architecture & Infrastructure Design', 'Security Operations & Incident Response Protocols', 'Governance, Risk Management, and Compliance (GRC)'],
    prerequisites: 'CompTIA Network+ or 2 years IT administration experience recommended.',
  },
  'CompTIA Linux+': {
    title: 'CompTIA Linux+ (XK0-005)',
    price: '$358 USD (~R 6,600 ZAR)',
    format: '90 Multiple Choice & Performance-Based Questions (90 Minutes)',
    difficulty: 'Intermediate Systems Administration',
    description: 'Validates the skills needed to manage and support Linux systems in the real world - command line, system configuration, scripting, security, and troubleshooting across major distributions.',
    domains: ['System Management', 'Security', 'Scripting, Containers & Automation', 'Troubleshooting'],
    prerequisites: '6-12 months of hands-on Linux experience recommended.',
  },
  'CompTIA Server+': {
    title: 'CompTIA Server+ (SK0-005)',
    price: '$358 USD (~R 6,600 ZAR)',
    format: '90 Multiple Choice & Performance-Based Questions (90 Minutes)',
    difficulty: 'Intermediate Server Administration',
    description: 'Vendor-neutral validation of server hardware and software administration skills - installation, security, troubleshooting, and disaster recovery for on-prem and hybrid environments.',
    domains: ['Server Hardware & Installation', 'Server Administration', 'Security', 'Troubleshooting'],
    prerequisites: 'CompTIA A+ and 18-24 months of server/IT experience recommended.',
  },
  'CompTIA Cloud Essentials+': {
    title: 'CompTIA Cloud Essentials+ (CLO-002)',
    price: '$126 USD (~R 2,350 ZAR)',
    format: '60 Multiple Choice Questions (60 Minutes)',
    difficulty: 'Foundational Cloud Literacy',
    description: 'A business-and-technical hybrid cert aimed at anyone who needs to make or support cloud adoption decisions, without deep hands-on cloud engineering.',
    domains: ['Cloud Concepts', 'Business Principles of Cloud Environments', 'Management & Technical Operations', 'Governance, Risk, Compliance & Security for the Cloud'],
    prerequisites: 'None - suited to both technical and non-technical roles.',
  },
  'CompTIA Cloud+': {
    title: 'CompTIA Cloud+ (CV0-004)',
    price: '$392 USD (~R 7,100 ZAR)',
    format: '90 Multiple Choice & Performance-Based Questions (90 Minutes)',
    difficulty: 'Intermediate Cloud Infrastructure',
    description: 'Vendor-neutral validation of skills to deploy and automate secure cloud environments - a broader, multi-cloud counterpart to the single-vendor associate certs (AWS/Azure/GCP).',
    domains: ['Cloud Architecture & Design', 'Security', 'Deployment', 'Operations & Support', 'Troubleshooting'],
    prerequisites: 'Network+ and Server+ recommended, plus 2-3 years of systems administration experience.',
  },
  'CompTIA Data+': {
    title: 'CompTIA Data+ (DA0-001)',
    price: '$246 USD (~R 4,550 ZAR)',
    format: '90 Multiple Choice & Performance-Based Questions (90 Minutes)',
    difficulty: 'Foundational Data Analytics',
    description: 'Validates the skills to transform raw data into meaningful insight - data mining, visualization, statistics, and data governance for early-career data analyst roles.',
    domains: ['Data Concepts & Environments', 'Data Mining', 'Data Analysis', 'Visualization', 'Data Governance, Quality & Controls'],
    prerequisites: 'None formally, though basic spreadsheet/reporting experience helps.',
  },
  'CompTIA DataSys+': {
    title: 'CompTIA DataSys+ (DS0-001)',
    price: '$282 USD (~R 5,200 ZAR)',
    format: '90 Multiple Choice & Performance-Based Questions (90 Minutes)',
    difficulty: 'Early-Career Database Administration',
    description: "CompTIA's database administration cert - installing, configuring, securing, and maintaining relational and non-relational databases day to day.",
    domains: ['Database Administration Concepts', 'Database Deployment', 'Security', 'Operations & Maintenance', 'Troubleshooting'],
    prerequisites: 'Data+ or 12+ months of database/systems experience recommended.',
  },
  'CompTIA Project+': {
    title: 'CompTIA Project+ (PK0-005)',
    price: '$358 USD (~R 6,600 ZAR)',
    format: '95 Multiple Choice Questions (90 Minutes)',
    difficulty: 'Foundational Project Management',
    description: 'A lighter-weight alternative to PMP, aimed at IT and technical staff who manage smaller projects alongside their day-to-day technical role.',
    domains: ['Project Management Concepts', 'Project Life Cycle Phases', 'Tools & Documentation', 'Basics of IT & Governance'],
    prerequisites: 'None formally, though some project coordination experience helps.',
  },
  'CompTIA CySA+': {
    title: 'CompTIA CySA+ (CS0-003)',
    price: '$392 USD (~R 7,100 ZAR)',
    format: '85 Multiple Choice & Performance-Based Questions (165 Minutes)',
    difficulty: 'Intermediate SOC Analyst',
    description: 'Behavioral threat detection, log/SIEM analysis, vulnerability management, and incident response - the practical, day-to-day skills of a SOC analyst, building directly on what Security+ introduced.',
    domains: ['Security Operations', 'Vulnerability Management', 'Incident Response & Management', 'Reporting & Communication'],
    prerequisites: 'CompTIA Security+ and 4 years of hands-on security experience recommended.',
  },
  'CompTIA PenTest+': {
    title: 'CompTIA PenTest+ (PT0-003)',
    price: '$392 USD (~R 7,100 ZAR)',
    format: '85 Multiple Choice & Performance-Based Questions (165 Minutes)',
    difficulty: 'Intermediate Penetration Testing',
    description: 'Hands-on validation of penetration testing and vulnerability assessment skills - planning, scoping, executing an engagement, and reporting findings, more offense-focused than CySA+.',
    domains: ['Engagement Management', 'Reconnaissance & Enumeration', 'Vulnerability Discovery & Exploitation', 'Post-Exploitation & Lateral Movement', 'Reporting & Communication'],
    prerequisites: 'Network+ and Security+ recommended, plus 3-4 years of hands-on security experience.',
  },
  'CompTIA SecurityX': {
    title: 'CompTIA SecurityX (CAS-005)',
    price: '$511 USD (~R 9,450 ZAR)',
    format: '90 Multiple Choice & Performance-Based Questions (165 Minutes)',
    difficulty: 'Advanced Security Architecture & Engineering',
    description: "CompTIA's advanced-level cert (formerly CASP+) for senior practitioners who architect and engineer enterprise security solutions, not just operate them.",
    domains: ['Governance, Risk & Compliance', 'Security Architecture', 'Security Engineering', 'Security Operations'],
    prerequisites: '10 years general IT experience, 5 of them hands-on security, recommended.',
  },
  'CompTIA SecAI+': {
    title: 'CompTIA SecAI+',
    price: '$282 USD (~R 5,200 ZAR)',
    format: 'Multiple Choice & Performance-Based Questions (~90 Minutes)',
    difficulty: 'Intermediate AI Security',
    description: "The security-specific side of AI systems - securing AI models, data pipelines, and deployments, plus using AI as a security tool itself - CompTIA's own dedicated AI security certification.",
    domains: ['AI Security Fundamentals', 'Securing AI Data & Models', 'Threats & Vulnerabilities Unique to AI', 'Governance & Responsible AI Use'],
    prerequisites: 'CompTIA Security+ or equivalent security fundamentals recommended.',
  },

  // ---- Microsoft/Azure ----
  'AZ-900': {
    title: 'Microsoft Certified: Azure Fundamentals (AZ-900)',
    price: '$99 USD (~R 1,850 ZAR)',
    format: '40-60 Questions (85 Minutes)',
    difficulty: 'Foundational Cloud Literacy',
    description: 'Core cloud concepts - what Azure actually is, its main services, how pricing works, and basic governance - with zero prior cloud experience assumed.',
    domains: ['Cloud Concepts', 'Azure Architecture & Services', 'Azure Management & Governance'],
    prerequisites: 'None - a genuine starting point for Azure.',
  },
  'Introduction to AI Security': {
    title: 'Introduction to AI Security (AI Security University)',
    price: 'Free',
    format: 'Online, Self-Paced (About 80 Minutes) + Final Quiz',
    difficulty: 'Foundational AI Security',
    description: 'A free introduction to how AI systems are attacked and defended, from data poisoning and prompt injection to running AI safely in production. Passing the quiz earns a certificate.',
    domains: ['Data Poisoning', 'Adversarial Attacks', 'Prompt Injection & LLM Security', 'Model Extraction', 'Privacy & Supply Chain Risks', 'Governance & Responsible AI'],
    prerequisites: 'None.',
  },
  'AI-901': {
    title: 'Microsoft Certified: Azure AI Fundamentals (AI-901)',
    price: '$99 USD (~R 1,850 ZAR)',
    format: '40-60 Questions (85 Minutes)',
    difficulty: 'Foundational AI Literacy',
    description: 'What AI and machine learning actually are, common AI workloads, and responsible AI principles - no coding or data science background needed.',
    domains: ['AI Workloads & Considerations', 'Machine Learning Fundamentals on Azure', 'Computer Vision Workloads', 'NLP Workloads', 'Generative AI Workloads'],
    prerequisites: 'None, though AZ-900 first is a common on-ramp.',
  },
  'DP-900': {
    title: 'Microsoft Certified: Azure Data Fundamentals (DP-900)',
    price: '$99 USD (~R 1,850 ZAR)',
    format: '40-60 Questions (85 Minutes)',
    difficulty: 'Foundational Data Literacy',
    description: 'Core data concepts - relational vs. non-relational data, and how Azure data services (SQL, Cosmos DB, Synapse) fit together.',
    domains: ['Core Data Concepts', 'Relational Data on Azure', 'Non-Relational Data on Azure', 'Analytics Workloads on Azure'],
    prerequisites: 'None.',
  },
  'SC-900': {
    title: 'Microsoft Certified: Security, Compliance, and Identity Fundamentals (SC-900)',
    price: '$99 USD (~R 1,850 ZAR)',
    format: '40-60 Questions (60 Minutes)',
    difficulty: 'Foundational Security Literacy',
    description: 'The building blocks of identity, access management, and compliance in a Microsoft cloud environment - Zero Trust, MFA, and the reasoning behind access controls.',
    domains: ['Security, Compliance & Identity Concepts', 'Microsoft Entra Identity & Access', 'Microsoft Security Solutions', 'Microsoft Compliance Solutions'],
    prerequisites: 'None.',
  },
  'AZ-104': {
    title: 'Microsoft Certified: Azure Administrator Associate (AZ-104)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Cloud Administration',
    description: 'Day-to-day Azure administration - managing identities, storage, virtual networks, and compute resources - the practical skills behind actually running an Azure environment.',
    domains: ['Manage Identities & Governance', 'Implement & Manage Storage', 'Deploy & Manage Compute Resources', 'Configure & Manage Virtual Networking', 'Monitor & Maintain Resources'],
    prerequisites: 'AZ-900 recommended, plus 6+ months of hands-on Azure administration.',
  },
  'AZ-204': {
    title: 'Microsoft Certified: Azure Developer Associate (AZ-204)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Cloud Development',
    description: 'Designing, building, testing, and maintaining cloud applications and services on Azure - compute solutions, storage, security, and monitoring, from a developer perspective.',
    domains: ['Develop Azure Compute Solutions', 'Develop for Azure Storage', 'Implement Azure Security', 'Monitor & Optimize Solutions', 'Connect to & Consume Azure Services'],
    prerequisites: '1-2 years of professional development experience recommended.',
  },
  'AZ-700': {
    title: 'Microsoft Certified: Azure Network Engineer Associate (AZ-700)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Network Engineering',
    description: 'Designing and implementing core Azure networking infrastructure - hybrid connectivity, load balancing, private access, and network security.',
    domains: ['Design & Implement Core Networking', 'Design & Implement Hybrid Networking', 'Design & Implement Load Balancing', 'Secure & Monitor Networks'],
    prerequisites: 'AZ-104 or equivalent Azure administration experience recommended.',
  },
  'AZ-800': {
    title: 'Administering Windows Server Hybrid Core Infrastructure (AZ-800)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Hybrid Infrastructure',
    description: 'Managing on-prem and hybrid Windows Server workloads - core infrastructure services, identity, and hybrid connectivity to Azure. Paired with AZ-801 for the full Associate cert.',
    domains: ['Deploy & Manage AD DS in Hybrid Environments', 'Manage Windows Servers & Workloads', 'Implement On-Premises & Hybrid Networking', 'Manage Storage & File Services'],
    prerequisites: 'Solid Windows Server administration background recommended.',
  },
  'AZ-801': {
    title: 'Configuring Windows Server Hybrid Advanced Services (AZ-801)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Hybrid Infrastructure',
    description: 'The advanced-services counterpart to AZ-800 - securing, monitoring, and disaster-recovering hybrid Windows Server workloads, and migrating on-prem servers to Azure.',
    domains: ['Secure Windows Server On-Premises & Hybrid Infrastructure', 'Implement High Availability', 'Implement Disaster Recovery', 'Migrate Servers & Workloads'],
    prerequisites: 'AZ-800 companion exam - both are needed for the full Associate certification.',
  },
  'DP-100': {
    title: 'Microsoft Certified: Azure Data Scientist Associate (DP-100)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Data Science',
    description: 'Designing and implementing machine learning solutions on Azure Machine Learning - data prep, model training, and deployment at a hands-on data-scientist level.',
    domains: ['Design & Prepare a Machine Learning Solution', 'Explore Data & Train Models', 'Prepare a Model for Deployment', 'Deploy & Retrain a Model'],
    prerequisites: 'DP-900 and AI-900 recommended, plus data science/ML fundamentals.',
  },
  'DP-203': {
    title: 'Microsoft Certified: Azure Data Engineer Associate (DP-203)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Data Engineering',
    description: 'Designing and implementing data storage, processing, and security for analytics solutions on Azure - Data Factory, Synapse, and streaming pipelines.',
    domains: ['Design & Implement Data Storage', 'Develop Data Processing', 'Secure, Monitor & Optimize Data Storage & Processing'],
    prerequisites: 'DP-900 recommended, plus SQL and data pipeline familiarity.',
  },
  'AI-102': {
    title: 'Microsoft Certified: Azure AI Engineer Associate (AI-102)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate AI Engineering',
    description: 'Building, deploying, and maintaining AI solutions using Azure AI services - computer vision, NLP, knowledge mining, and generative AI, from a hands-on engineering perspective.',
    domains: ['Plan & Manage an Azure AI Solution', 'Implement Generative AI Solutions', 'Implement Computer Vision Solutions', 'Implement NLP Solutions', 'Implement Knowledge Mining & Document Intelligence'],
    prerequisites: 'AI-900 recommended, plus programming experience (C# or Python).',
  },
  'SC-300': {
    title: 'Microsoft Certified: Identity and Access Administrator Associate (SC-300)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Identity Administration',
    description: 'How to design, implement, and operate identity and access management using Microsoft Entra ID - authentication, authorization, governance, and hybrid identity.',
    domains: ['Implement Identity Management Solutions', 'Implement Authentication & Access Management', 'Implement Access Management for Apps', 'Plan & Implement Identity Governance'],
    prerequisites: 'SC-900 recommended, plus hands-on Entra ID experience.',
  },
  'SC-200': {
    title: 'Microsoft Certified: Security Operations Analyst Associate (SC-200)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate SOC Analyst',
    description: 'How to investigate, respond to, and hunt for threats using Microsoft Sentinel, Defender XDR, and Kusto Query Language (KQL) - the actual tools a SOC analyst uses in a Microsoft shop.',
    domains: ['Mitigate Threats Using Defender XDR', 'Mitigate Threats Using Defender for Cloud', 'Mitigate Threats Using Sentinel'],
    prerequisites: 'SC-900 recommended, plus familiarity with Windows/Linux and cloud networking.',
  },
  'SC-500': {
    title: 'Microsoft Certified: Cloud and AI Security Engineer Associate (SC-500)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate Cloud & AI Security Engineering',
    description: "How to design and implement end-to-end security controls across cloud AND AI workloads - Microsoft Entra ID, Defender for Cloud, Sentinel, Security Copilot, and securing AI agents themselves - Microsoft's newest security engineering cert, replacing the retiring AZ-500.",
    domains: ['Secure Identity & Access', 'Secure Networking', 'Secure Compute, Storage, Data & Apps', 'Secure AI Workloads'],
    prerequisites: 'SC-900 and hands-on Azure security experience recommended.',
  },
  'AZ-305': {
    title: 'Microsoft Certified: Azure Solutions Architect Expert (AZ-305)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Expert Cloud Architecture',
    description: 'How to design solutions across compute, networking, storage, and security on Azure at an Expert level - translating business requirements into a real, working cloud architecture.',
    domains: ['Design Identity, Governance & Monitoring Solutions', 'Design Data Storage Solutions', 'Design Business Continuity Solutions', 'Design Infrastructure Solutions'],
    prerequisites: 'AZ-104 (Expert-level exam - requires an underlying Associate cert).',
  },
  'AZ-400': {
    title: 'Microsoft Certified: DevOps Engineer Expert (AZ-400)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Expert DevOps Engineering',
    description: 'How to design and implement DevOps practices on Azure end to end - CI/CD pipelines, infrastructure as code, dependency management, and application monitoring.',
    domains: ['Design & Implement Processes & Communications', 'Design & Implement a Source Control Strategy', 'Design & Implement Build & Release Pipelines', 'Develop a Security & Compliance Plan', 'Implement an Instrumentation Strategy'],
    prerequisites: 'AZ-104 or AZ-204 (Expert-level exam - requires an underlying Associate cert).',
  },
  'SC-100': {
    title: 'Microsoft Certified: Cybersecurity Architect Expert (SC-100)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Expert Security Architecture',
    description: 'How to design security strategy and architecture across identity, infrastructure, data, and applications - a higher-level, cross-domain view than any single fundamentals or associate exam covers.',
    domains: ['Design a Zero Trust Strategy', 'Design Security Operations, Identity & Compliance Capabilities', 'Design Security for Infrastructure', 'Design a Strategy for Data & Applications'],
    prerequisites: 'One of AZ-500, SC-200, or SC-300 (Expert-level exam - requires an underlying Associate cert).',
  },
  'AI-103': {
    title: 'Microsoft Certified: Azure AI Apps and Agents Developer Associate (AI-103)',
    price: '$165 USD (~R 3,050 ZAR)',
    format: '40-60 Questions (120-150 Minutes)',
    difficulty: 'Intermediate AI Application Development',
    description: 'How to design and build AI-powered applications and agents on Azure - integrating language models, orchestrating agent workflows, and deploying AI solutions responsibly.',
    domains: ['Plan & Manage AI Solutions', 'Build Generative AI Apps', 'Build AI Agents', 'Implement Responsible AI & Security Practices'],
    prerequisites: 'AI-900 recommended, plus programming experience.',
  },

  // ---- GitHub ----
  'GH-900': {
    title: 'GitHub Foundations (GH-900)',
    price: '$99 USD (~R 1,850 ZAR)',
    format: '45-60 Questions (~50 Minutes)',
    difficulty: 'Foundational',
    description: 'The fundamentals of GitHub itself - repositories, branching, pull requests, and collaboration workflows - the basic mechanics of how modern software actually gets built and shipped.',
    domains: ['GitHub Basics', 'Working with Repositories', 'Collaborating with Git & GitHub', 'GitHub Ecosystem & Community'],
    prerequisites: 'None - a genuine starting point for GitHub.',
  },
  'GH-500': {
    title: 'GitHub Advanced Security (GH-500)',
    price: '$99 USD (~R 1,850 ZAR)',
    format: '45-60 Questions (~50 Minutes)',
    difficulty: 'Intermediate DevSecOps',
    description: "How to use GitHub's Advanced Security features - code scanning, secret scanning, and dependency review - to catch vulnerabilities before they ever reach production.",
    domains: ['Code Scanning (CodeQL)', 'Secret Scanning', 'Dependency Review & Supply Chain Security', 'Security Policies & Configuration'],
    prerequisites: 'GH-900 and hands-on GitHub Actions/CI-CD experience recommended.',
  },

  // ---- Cisco ----
  'CISCO Junior Cyber Pathway': {
    title: 'Cisco Networking & Cybersecurity Fundamentals (NetAcad)',
    price: 'Free (Cisco Networking Academy, self-paced)',
    format: 'Self-Paced Online Courses + Course-End Assessments',
    difficulty: 'Foundational',
    description: 'How data actually moves across a network - IP addressing, routing, switching - plus a first pass at core cybersecurity concepts, through a free, self-paced Cisco Networking Academy course.',
    domains: ['Networking Basics', 'Network Devices & Cabling', 'IP Addressing & Subnetting', 'Introduction to Cybersecurity Concepts'],
    prerequisites: 'None.',
  },
  'CISCO Cybersecurity Defense Analyst': {
    title: 'Cisco Cybersecurity Defense Analyst Career Path (NetAcad + Splunk)',
    price: 'Free (Cisco Networking Academy, self-paced)',
    format: 'Self-Paced Online Courses + Hands-On Splunk Labs',
    difficulty: 'Intermediate SOC Detection & Response',
    description: 'A Splunk-powered SOC detection and response career path - log analysis, SIEM operations, and threat detection workflows, building toward real SOC analyst readiness.',
    domains: ['SIEM Fundamentals with Splunk', 'Log Analysis & Correlation', 'Threat Detection Techniques', 'Incident Response Workflows'],
    prerequisites: 'Basic networking and security fundamentals recommended.',
  },
  CCNA: {
    title: 'Cisco Certified Network Associate (CCNA)',
    price: '$300 USD (~R 5,550 ZAR)',
    format: '90-110 Questions (120 Minutes)',
    difficulty: 'Intermediate Networking',
    description: "Cisco's flagship associate-level networking certification - a broad, practical baseline covering everything a network associate needs day to day, from switching to automation.",
    domains: ['Network Fundamentals', 'Network Access', 'IP Connectivity', 'IP Services', 'Security Fundamentals', 'Automation & Programmability'],
    prerequisites: '1-2 years of hands-on networking experience recommended, though not formally required.',
  },

  // ---- AWS ----
  'AWS Certified Cloud Practitioner': {
    price: '$100 USD (~R 1,850 ZAR)',
    format: '65 Questions (90 Minutes)',
    difficulty: 'Foundational Cloud Literacy',
    description: 'A broad, non-technical introduction to AWS - core services, pricing, security, and the AWS shared responsibility model, for anyone who needs to speak credibly about AWS.',
    domains: ['Cloud Concepts', 'Security & Compliance', 'Cloud Technology & Services', 'Billing, Pricing & Support'],
    prerequisites: 'None.',
  },
  'AWS Certified AI Practitioner': {
    price: '$100 USD (~R 1,850 ZAR)',
    format: '65 Questions (90 Minutes)',
    difficulty: 'Foundational AI Literacy',
    description: 'A foundational look at AI, ML, and generative AI concepts and AWS AI services - aimed at business and technical roles who need AI fluency without building models themselves.',
    domains: ['AI & ML Fundamentals', 'Fundamentals of Generative AI', 'Applications of Foundation Models', 'Guidelines for Responsible AI', 'Security, Compliance & Governance for AI'],
    prerequisites: 'None.',
  },
  'AWS Certified Solutions Architect – Associate': {
    price: '$150 USD (~R 2,750 ZAR)',
    format: '65 Questions (130 Minutes)',
    difficulty: 'Intermediate Cloud Architecture',
    description: 'Designing available, cost-efficient, fault-tolerant, and scalable distributed systems on AWS - the most widely held AWS cert, and a common first "real" AWS credential.',
    domains: ['Design Secure Architectures', 'Design Resilient Architectures', 'Design High-Performing Architectures', 'Design Cost-Optimized Architectures'],
    prerequisites: '1 year of hands-on AWS experience recommended.',
  },
  'AWS Certified Developer – Associate': {
    price: '$150 USD (~R 2,750 ZAR)',
    format: '65 Questions (130 Minutes)',
    difficulty: 'Intermediate Cloud Development',
    description: 'Developing and maintaining applications on AWS - core AWS services, serverless architectures (Lambda, API Gateway), and deployment via CI/CD, from a developer perspective.',
    domains: ['Development with AWS Services', 'Security', 'Deployment', 'Troubleshooting & Optimization'],
    prerequisites: '1+ years of hands-on development experience on AWS recommended.',
  },
  'AWS Certified SysOps Administrator – Associate': {
    price: '$150 USD (~R 2,750 ZAR)',
    format: '65 Questions incl. Labs (130 Minutes)',
    difficulty: 'Intermediate Cloud Operations',
    description: 'Deploying, managing, and operating workloads on AWS day to day - monitoring, automation, networking, and cost optimization from an operations/administration seat.',
    domains: ['Monitoring, Logging & Remediation', 'Reliability & Business Continuity', 'Deployment, Provisioning & Automation', 'Security & Compliance', 'Networking & Content Delivery', 'Cost & Performance Optimization'],
    prerequisites: '1+ years of hands-on AWS operations experience recommended.',
  },
  'AWS Certified Data Engineer – Associate': {
    price: '$150 USD (~R 2,750 ZAR)',
    format: '65 Questions (130 Minutes)',
    difficulty: 'Intermediate Data Engineering',
    description: 'Building and maintaining data pipelines on AWS - ingestion, transformation, storage, and orchestration for analytics and ML workloads.',
    domains: ['Data Ingestion & Transformation', 'Data Store Management', 'Data Operations & Support', 'Data Security & Governance'],
    prerequisites: '1-2 years of data engineering experience on AWS recommended.',
  },
  'AWS Certified Machine Learning Engineer – Associate': {
    price: '$150 USD (~R 2,750 ZAR)',
    format: '65 Questions (130 Minutes)',
    difficulty: 'Intermediate ML Engineering',
    description: 'Building, training, deploying, and maintaining ML solutions on AWS (particularly SageMaker) from an ML engineering (not pure data science) perspective.',
    domains: ['Data Preparation for ML', 'ML Model Development', 'Deployment & Orchestration of ML Workflows', 'ML Solution Monitoring, Maintenance & Security'],
    prerequisites: '1+ years of ML engineering experience recommended.',
  },
  'AWS Certified Solutions Architect – Professional': {
    price: '$300 USD (~R 5,550 ZAR)',
    format: '75 Questions (180 Minutes)',
    difficulty: 'Advanced Cloud Architecture',
    description: 'Designing complex, multi-account, hybrid, and migration-heavy AWS architectures at an enterprise level - the professional-level step up from the Associate cert.',
    domains: ['Design for Organizational Complexity', 'Design for New Solutions', 'Continuous Improvement for Existing Solutions', 'Accelerate Workload Migration & Modernization'],
    prerequisites: 'AWS Certified Solutions Architect – Associate and 2+ years of hands-on AWS experience recommended.',
  },
  'AWS Certified DevOps Engineer – Professional': {
    price: '$300 USD (~R 5,550 ZAR)',
    format: '75 Questions (180 Minutes)',
    difficulty: 'Advanced DevOps Engineering',
    description: 'Implementing and managing continuous delivery systems and methodologies on AWS at scale - CI/CD, monitoring, incident response, and governance.',
    domains: ['SDLC Automation', 'Configuration Management & IaC', 'Resilient Cloud Solutions', 'Monitoring & Logging', 'Incident & Event Response', 'Security & Compliance'],
    prerequisites: 'AWS Certified Developer or SysOps Associate and 2+ years of DevOps experience recommended.',
  },
  'AWS Certified Security – Specialty': {
    price: '$300 USD (~R 5,550 ZAR)',
    format: '65 Questions (170 Minutes)',
    difficulty: 'Advanced Cloud Security',
    description: 'Deep specialization in securing AWS workloads - incident response, logging/monitoring, infrastructure security, identity/access management, and data protection at scale.',
    domains: ['Threat Detection & Incident Response', 'Security Logging & Monitoring', 'Infrastructure Security', 'Identity & Access Management', 'Data Protection'],
    prerequisites: '5 years IT security experience, 2+ years hands-on AWS security, recommended.',
  },
  'AWS Certified Advanced Networking – Specialty': {
    price: '$300 USD (~R 5,550 ZAR)',
    format: '65 Questions (170 Minutes)',
    difficulty: 'Advanced Cloud Networking',
    description: 'Designing and implementing complex AWS and hybrid networking architectures at scale - one of the hardest AWS specialty exams.',
    domains: ['Network Design', 'Network Implementation', 'Network Management & Operations', 'Network Security, Compliance & Governance'],
    prerequisites: '5 years networking experience, including hands-on AWS networking, recommended.',
  },
  'AWS Certified SAP on AWS – Specialty': {
    price: '$300 USD (~R 5,550 ZAR)',
    format: '65 Questions (170 Minutes)',
    difficulty: 'Advanced, Niche Specialization',
    description: 'A narrow specialty for architects/engineers who specifically design, migrate, and operate SAP workloads on AWS.',
    domains: ['Design SAP Workloads on AWS', 'Migration of SAP Workloads', 'Deployment & Provisioning', 'Operations & Security for SAP on AWS'],
    prerequisites: 'Hands-on SAP administration AND AWS experience recommended.',
  },

  // ---- ISC2 ----
  CISSP: {
    title: 'ISC2 Certified Information Systems Security Professional (CISSP)',
    price: '$749 USD (~R 13,850 ZAR)',
    format: '100-150 Adaptive Questions (3-4 Hours, CAT format)',
    difficulty: 'Advanced, Senior-Level Security Management',
    description: 'The most widely recognized senior/management-level security certification in the industry - broad, deep coverage of security and risk management across an entire organization, not a single technical specialty.',
    domains: ['Security & Risk Management', 'Asset Security', 'Security Architecture & Engineering', 'Communication & Network Security', 'Identity & Access Management', 'Security Assessment & Testing', 'Security Operations', 'Software Development Security'],
    prerequisites: '5 years of cumulative, paid work experience in 2+ of the 8 domains (a 4-year degree waives 1 year).',
  },
  'ISC2 CGRC': {
    title: 'ISC2 Certified in Governance, Risk and Compliance (CGRC)',
    price: '$599 USD (~R 11,100 ZAR)',
    format: '100 Multiple Choice Questions (3 Hours)',
    difficulty: 'Full Professional GRC Certification',
    description: 'A comprehensive view of governance, risk management, and compliance from ISC2 - the same organization behind CISSP - covering the full risk management lifecycle end to end.',
    domains: ['Information Security Risk Management Program', 'Scope of the System', 'Selection & Approval of Security & Privacy Controls', 'Implementation of Controls', 'Assessment/Audit of Controls', 'Authorization/Approval', 'Continuous Monitoring'],
    prerequisites: '2 years of relevant experience in 1+ of the domains, or a qualifying degree/credential.',
  },

  // ---- ISACA ----
  'ISACA CRISC': {
    title: 'ISACA Certified in Risk and Information Systems Control (CRISC)',
    price: '$575-$760 USD depending on membership (~R 10,650-14,100 ZAR)',
    format: '150 Multiple Choice Questions (4 Hours)',
    difficulty: 'Full Professional Risk Certification',
    description: 'How to identify, assess, and manage IT risk specifically - connecting technical risk directly to business impact, from ISACA, one of the most established names in GRC certification.',
    domains: ['Governance', 'IT Risk Assessment', 'Risk Response & Reporting', 'Information Technology & Security'],
    prerequisites: '3+ years of relevant risk management/IS control work experience required for full certification.',
  },
  'ISACA IT Risk Fundamentals': {
    title: 'ISACA IT Risk Fundamentals Certificate',
    price: '$190 USD (~R 3,500 ZAR)',
    format: '75 Multiple Choice Questions (2 Hours)',
    difficulty: 'Entry-Level Risk Certificate',
    description: 'The foundational principles of IT risk management - identifying, assessing, and responding to risk - as a genuinely entry-level certificate, no prior experience required.',
    domains: ['Risk Concepts & Governance', 'Risk Identification & Assessment', 'Risk Response', 'Information Systems & Technology Context'],
    prerequisites: 'None - the accessible on-ramp to CRISC.',
  },

  // ---- Offensive Security (OffSec) ----
  OSCP: {
    title: 'OSCP — Offensive Security Certified Professional',
    provider: 'OffSec (Offensive Security)',
    price: '$1,649 USD (~R 30,000 ZAR)',
    format: '24-Hour Hands-on Exam + 24-Hour Report Writing',
    difficulty: 'Advanced Hands-on Penetration Testing',
    description: 'The gold standard in ethical hacking and penetration testing certifications. Candidates must demonstrate practical mastery in identifying, exploiting, and escalating privileges across vulnerable target machines in a strict lab environment.',
    domains: ['Active Directory Attacks & Kerberoasting', 'Web Application Exploitation (SQLi, XSS, LFI/RFI)', 'Windows & Linux Privilege Escalation', 'Buffer Overflows & Manual Exploit Modification', 'Client-Side Attacks & Tunneling/Port Forwarding'],
    prerequisites: 'Solid networking foundations, Python/Bash scripting, Linux & Command Line fluency.',
  },

  // ---- INE ----
  eJPT: {
    title: 'eJPT — eLearnSecurity Junior Penetration Tester',
    price: '$250 USD (~R 4,650 ZAR)',
    format: 'Fully Practical Exam, No Multiple Choice (48 Hours)',
    difficulty: 'Entry-Level Practical Pentesting',
    description: 'Core penetration testing methodology - reconnaissance, scanning, exploitation, and reporting - validated through a genuinely hands-on practical exam rather than multiple-choice questions.',
    domains: ['Assessment Methodologies', 'Host & Network Auditing', 'Host & Network Penetration Testing', 'Web Application Penetration Testing'],
    prerequisites: 'Basic networking and Linux/Windows fundamentals.',
  },

  // ---- PortSwigger ----
  'Burp Suite Certified Practitioner': {
    price: '$99 USD (~R 1,850 ZAR)',
    format: '4 Hands-On Practical Challenges (4 Hours)',
    difficulty: 'Intermediate Web Application Testing',
    description: 'Rigorous, exam-based validation of web application penetration testing skills, using Burp Suite - the industry-standard tool - set and administered by PortSwigger themselves.',
    domains: ['Business Logic Vulnerabilities', 'Authentication Vulnerabilities', 'Access Control Vulnerabilities', 'SSRF / Injection-Class Vulnerabilities'],
    prerequisites: 'Completion of the free Web Security Academy content strongly recommended.',
  },

  // ---- CNCF / Linux Foundation ----
  KCNA: {
    title: 'Kubernetes and Cloud Native Associate (KCNA)',
    price: '$250 USD (~R 4,650 ZAR, includes 1 free retake)',
    format: '60 Multiple Choice Questions (90 Minutes)',
    difficulty: 'Foundational Kubernetes & Cloud Native',
    description: 'The fundamentals of Kubernetes and the broader cloud native ecosystem - containers, orchestration, observability, and application delivery - CNCF\'s own entry-level certification.',
    domains: ['Kubernetes Fundamentals', 'Container Orchestration', 'Cloud Native Architecture', 'Cloud Native Observability', 'Cloud Native Application Delivery'],
    prerequisites: 'None - a common on-ramp before KCSA or the harder, hands-on CKA.',
  },
  KCSA: {
    title: 'Kubernetes and Cloud Native Security Associate (KCSA)',
    price: '$250 USD (~R 4,650 ZAR, includes 1 free retake)',
    format: '60 Multiple Choice Questions (90 Minutes)',
    difficulty: 'Foundational Kubernetes Security',
    description: "Security-specific Kubernetes concepts - the 4C's of cloud native security, pod security, network policies, and supply chain security - building directly on what KCNA introduces.",
    domains: ["Overview of Cloud Native Security (4C's)", 'Kubernetes Cluster Component Security', 'Kubernetes Security Fundamentals', 'Kubernetes Threat Model', 'Platform Security', 'Compliance & Security Frameworks'],
    prerequisites: 'KCNA recommended first.',
  },

  // ---- LPI ----
  'Linux Essentials': {
    title: 'LPI Linux Essentials',
    price: '$110 USD (~R 2,050 ZAR)',
    format: '40 Multiple Choice Questions (65 Minutes)',
    difficulty: 'Absolute Beginner Linux',
    description: 'Core Linux skills - the command line, file systems, basic scripting, and how open-source software actually works - from the Linux Professional Institute.',
    domains: ['The Linux Community & Open Source Careers', 'Finding Your Way on a Linux System', 'The Power of the Command Line', 'The Linux Operating System', 'Security & File Permissions'],
    prerequisites: 'None.',
  },

  // ---- HashiCorp ----
  'Terraform Associate': {
    title: 'HashiCorp Certified: Terraform Associate (003)',
    price: '$70.50 USD (~R 1,300 ZAR)',
    format: '57 Multiple Choice/Multi-Select Questions (60 Minutes)',
    difficulty: 'Intermediate Infrastructure as Code',
    description: 'How to write, plan, apply, and manage infrastructure configurations using Terraform across multi-cloud environments (AWS, Azure, GCP) - the industry-standard tool for Infrastructure as Code.',
    domains: ['IaC Concepts', 'Terraform Purpose & Workflow', 'Terraform Modules', 'State Management', 'Terraform Cloud & Enterprise Capabilities'],
    prerequisites: 'Basic cloud and command-line familiarity recommended.',
  },

  // ---- TryHackMe ----
  'TryHackMe Pre-Security': {
    price: 'Included with TryHackMe Premium (~$14 USD/month)',
    format: 'Self-Paced, Hands-On Rooms - No Formal Exam',
    difficulty: 'Absolute Beginner',
    description: 'The absolute basics: how networks work, what a web request actually is, and core security terminology - aimed at someone with zero technical background.',
    domains: ['Networking Basics', 'How the Web Works', 'Linux Fundamentals', 'Windows Fundamentals'],
    prerequisites: 'None - the true starting line.',
  },
  'TryHackMe Cyber 101': {
    price: 'Included with TryHackMe Premium (~$14 USD/month)',
    format: 'Self-Paced, Hands-On Rooms - No Formal Exam',
    difficulty: 'Beginner',
    description: 'A hands-on, guided tour through common attacker tools and techniques - your first real look at things like Nmap, Metasploit, or a phishing simulation - inside a safe lab environment.',
    domains: ['Introductory Networking', 'Offensive Security Tooling', 'Defensive Security Basics', 'Capture the Flag Fundamentals'],
    prerequisites: 'TryHackMe Pre-Security recommended first.',
  },
  'THM SOC Level 1': {
    price: 'Included with TryHackMe Premium (~$14 USD/month)',
    format: 'Self-Paced, Hands-On Rooms - No Formal Exam',
    difficulty: 'Intermediate SOC Analyst',
    description: 'A structured TryHackMe path covering the full SOC analyst toolkit hands-on - SIEM triage, phishing analysis, log analysis, and endpoint detection - through real guided labs.',
    domains: ['Cyber Defense Frameworks', 'SIEM & Log Analysis', 'Phishing Analysis', 'Digital Forensics & Incident Response Basics'],
    prerequisites: 'Basic networking/security fundamentals recommended.',
  },
  'THM SOC Level 2': {
    price: 'Included with TryHackMe Premium (~$14 USD/month)',
    format: 'Self-Paced, Hands-On Rooms - No Formal Exam',
    difficulty: 'Advanced SOC Analyst',
    description: 'The advanced follow-on to SOC Level 1 - deeper threat hunting, malware analysis, and advanced incident response, aimed at analysts ready to move beyond Tier 1 triage.',
    domains: ['Advanced Threat Hunting', 'Malware Analysis Fundamentals', 'Advanced Incident Response', 'Threat Intelligence'],
    prerequisites: 'THM SOC Level 1 recommended first.',
  },
  'THM Junior Pentester': {
    price: 'Included with TryHackMe Premium (~$14 USD/month)',
    format: 'Self-Paced, Hands-On Rooms - No Formal Exam',
    difficulty: 'Beginner-Intermediate Pentesting',
    description: 'A structured TryHackMe learning path covering the fundamentals of penetration testing - web app attacks, network exploitation, and privilege escalation - through guided, hands-on rooms.',
    domains: ['Web Application Fundamentals', 'Network Security & Exploitation', 'Privilege Escalation (Windows & Linux)', 'Pentesting Methodology & Reporting'],
    prerequisites: 'TryHackMe Cyber 101 recommended first.',
  },
  'THM Offensive Pentesting': {
    price: 'Included with TryHackMe Premium (~$14 USD/month)',
    format: 'Self-Paced, Hands-On Rooms - No Formal Exam',
    difficulty: 'Advanced Pentesting',
    description: 'A harder, more realistic TryHackMe path simulating full attack chains against more complex, less guided environments - closer to what a real engagement actually looks like.',
    domains: ['Advanced Exploitation Techniques', 'Active Directory Attacks', 'Realistic Attack Chain Simulation', 'Independent Problem-Solving Under Time Pressure'],
    prerequisites: 'THM Junior Pentester recommended first - this is the step right before OSCP.',
  },
  'THM Active Directory Basics': {
    price: 'Included with TryHackMe Premium (~$14 USD/month)',
    format: 'Self-Paced, Hands-On Rooms - No Formal Exam',
    difficulty: 'Beginner-Intermediate Identity',
    description: 'How Active Directory actually works under the hood - domains, users, groups, and group policy - through a real, hands-on TryHackMe lab environment.',
    domains: ['AD Structure & Objects', 'Group Policy', 'Authentication in AD (Kerberos/NTLM)', 'Common AD Attack Surfaces'],
    prerequisites: 'Basic networking fundamentals recommended.',
  },
  'LLM Security Fundamentals': {
    title: 'LLM Security Fundamentals (AI Security University)',
    price: 'Free',
    format: 'Online, Self-Paced (About 2 Hours 15 Minutes) + Final Assessment',
    difficulty: 'Foundational-Intermediate AI Security',
    description: 'How applications built on large language models are attacked and secured, through the OWASP LLM Top 10, an 8-step security pipeline and the main governance frameworks. Passing the assessment earns a certificate.',
    domains: ['8-Step Security Pipeline', 'OWASP LLM Top 10', 'MITRE ATLAS', 'EU AI Act & ISO 42001'],
    prerequisites: 'Introduction to AI Security recommended.',
  },
  'MCP Security Fundamentals': {
    title: 'MCP Security Fundamentals (AI Security University)',
    price: 'Free',
    format: 'Online, Self-Paced (About 2 Hours 10 Minutes) + Final Quiz',
    difficulty: 'Foundational-Intermediate AI Security',
    description: 'What the Model Context Protocol is, how AI agents use it to reach tools and data, and how those connections are attacked and secured. Passing the quiz earns a certificate.',
    domains: ['Introduction to MCP', 'OWASP MCP Top 10', 'MCP Best Practices'],
    prerequisites: 'Introduction to AI Security recommended.',
  },
  'THM AI Security': {
    price: 'Included with TryHackMe Premium (~$14 USD/month)',
    format: 'Self-Paced, Hands-On Rooms - No Formal Exam',
    difficulty: 'Intermediate AI Security',
    description: 'Practical, hands-on labs covering real AI security scenarios - attacking and defending LLM applications - through TryHackMe\'s guided rooms.',
    domains: ['Prompt Injection Attacks', 'LLM Application Vulnerabilities', 'AI Red Teaming Basics', 'Defending AI Systems'],
    prerequisites: 'Familiarity with the OWASP Top 10 for LLM Applications recommended.',
  },

  // ---- Centri ----
  'Blue Team Level 1': {
    price: '$399 USD (~R 7,400 ZAR)',
    format: 'Fully Practical, Scenario-Based Exam (Multi-Day Access Window)',
    difficulty: 'Intermediate Defensive Security',
    description: 'A practical, exam-based certification covering security fundamentals, phishing analysis, digital forensics, SIEM, and incident response - built entirely around real defensive work, not multiple-choice theory.',
    domains: ['Security Fundamentals', 'Phishing Analysis', 'Digital Forensics', 'SIEM & Log Analysis', 'Incident Response'],
    prerequisites: 'Basic security fundamentals recommended, though genuinely accessible to newcomers.',
  },

  // ---- Okta ----
  'Okta Certified Professional': {
    price: '$75 USD (~R 1,400 ZAR)',
    format: '60 Multiple Choice Questions (90 Minutes)',
    difficulty: 'Intermediate Identity Administration',
    description: 'How to configure and administer Okta - one of the most widely used enterprise identity and single sign-on platforms - covering provisioning, authentication policies, and integrations.',
    domains: ['Directory & User Management', 'Authentication Policies & MFA', 'Application Integration & SSO', 'Provisioning & Lifecycle Management'],
    prerequisites: 'Hands-on Okta admin console experience recommended (a free Okta trial org is enough to practice on).',
  },

  // ---- CyberArk ----
  'CyberArk Defender': {
    price: '$300 USD (~R 5,550 ZAR)',
    format: '60 Multiple Choice Questions (90 Minutes)',
    difficulty: 'Intermediate Privileged Access Management',
    description: "How to operate CyberArk's Privileged Access Management platform - the tools that control, monitor, and secure access to an organization's most sensitive accounts and credentials.",
    domains: ['PAM Core Concepts', 'Vault Administration', 'Privileged Session Management', 'Password/Credential Rotation'],
    prerequisites: 'Hands-on CyberArk PAM experience or official training recommended.',
  },

  // ---- SailPoint ----
  'SailPoint Certified Identity Security Administrator': {
    price: '$200 USD (~R 3,700 ZAR)',
    format: 'Multiple Choice Questions (~90 Minutes)',
    difficulty: 'Intermediate Identity Governance',
    description: "How to administer SailPoint's identity governance platform - access certifications, provisioning workflows, and policy enforcement across an organization's full identity lifecycle.",
    domains: ['Identity Governance Concepts', 'Access Certifications', 'Provisioning & Lifecycle Management', 'Policy Enforcement & Reporting'],
    prerequisites: 'SailPoint University coursework or hands-on platform experience recommended.',
  },

  // ---- ISO ----
  'ISO/IEC 27001 Foundation': {
    price: '~$400-600 USD depending on training provider (~R 7,400-11,100 ZAR)',
    format: 'Multiple Choice Exam After a Foundation Training Course',
    difficulty: 'Foundational Information Security Management',
    description: 'The structure and requirements of ISO/IEC 27001 - the internationally recognized standard for building and running an Information Security Management System (ISMS).',
    domains: ['ISMS Fundamental Concepts & Principles', 'Information Security Controls', 'ISO/IEC 27001 Requirements', 'Certification Process Basics'],
    prerequisites: 'None - a common first GRC credential.',
  },

  // ---- NIST ----
  'NIST Cybersecurity Framework (CSF)': {
    price: 'Free (NIST CSF itself is a public standard - paid training/certificates vary by provider)',
    format: 'Varies by Training Provider (Self-Study or Instructor-Led)',
    difficulty: 'Foundational Risk Framework Literacy',
    description: 'The structure of the NIST CSF - Identify, Protect, Detect, Respond, Recover - a widely adopted framework for understanding and managing cybersecurity risk at an organizational level.',
    domains: ['Identify', 'Protect', 'Detect', 'Respond', 'Recover', 'Govern (CSF 2.0)'],
    prerequisites: 'None - the framework document itself is freely available from nist.gov.',
  },

  // ---- PeopleCert ----
  'ITIL 4 Foundation': {
    price: '$415 USD (~R 7,700 ZAR, varies by region/training provider)',
    format: '40 Multiple Choice Questions (60 Minutes)',
    difficulty: 'Foundational IT Service Management',
    description: 'The fundamentals of IT Service Management (ITSM) - how organizations actually deliver, support, and continually improve IT services - the global standard framework for it.',
    domains: ['Service Management Key Concepts', 'The ITIL 4 Guiding Principles', 'The Four Dimensions of Service Management', 'The ITIL Service Value System', 'Key ITIL Practices'],
    prerequisites: 'None.',
  },

  // ---- OWASP ----
  'OWASP Top 10 for LLM Applications': {
    price: 'Free (open reference document, not a paid certification)',
    format: 'Reference Guide, No Exam',
    difficulty: 'Foundational-Intermediate AI Security Awareness',
    description: 'The ten most critical, most common vulnerability classes specific to large language model applications - prompt injection, insecure output handling, training data poisoning, and more - maintained by the same OWASP project behind the original web Top 10.',
    domains: ['Prompt Injection', 'Insecure Output Handling', 'Training Data Poisoning', 'Model Denial of Service', 'Supply Chain Vulnerabilities'],
    prerequisites: 'None - freely available at genai.owasp.org.',
  },
};

// A member is flagged "Lapsed" if they haven't paid in this many days and haven't
// been explicitly marked Active or Left by an admin - a nudge to go check on them,
// not a verdict.
export const LAPSED_AFTER_DAYS = 45;

// A member's "Last 1on1 Meeting" is flagged once it's this many days old.
export const MEETING_OVERDUE_AFTER_DAYS = 30;

// A member's roadmap is flagged "gone quiet" once the most recent item
// update is this many days old - shared by the member-facing dashboard
// banner and the admin Stale Roadmaps queue so both sides agree on what
// "stale" means.
export const ROADMAP_STALE_AFTER_DAYS = 14;

// The admin Insights "Exam Readiness" nudge flags a member whose booked
// exam (cert_calendar, still Pending) falls within this many days AND
// whose computeReadinessPercent() score is under this threshold - the
// window and the bar for "worth a proactive check-in", not a verdict on
// whether they'll pass.
export const EXAM_NUDGE_WINDOW_DAYS = 14;
export const EXAM_NUDGE_THRESHOLD_PCT = 50;

// The email escalation (supabase/functions/roadmap-reminder-email) is a
// full checkpoint cadence, not a single threshold like the in-app nudge
// above - fully computed inside get_stale_roadmap_members_for_reminder()
// in 028_roadmap.sql, which can't import this file (separate Deno/Postgres
// runtime), so these exist here purely as documentation for any future
// client-side UI that wants to reference the same numbers, not as values
// anything actually reads from at send-time.
export const ROADMAP_REMINDER_CHECKPOINTS_DAYS = [7, 14, 21, 30];
export const ROADMAP_NEWCOMER_REMINDER_INTERVAL_DAYS = 3;
export const ROADMAP_NEWCOMER_WINDOW_DAYS = 30;
export const ROADMAP_DISENGAGEMENT_ALERT_AFTER_DAYS = 21;

// ============================================================================
// MEMBERS DIRECTORY - GROUPED BY DOMAIN VIEW
// ============================================================================

// The Team - founder + mentors, shown in their own group ahead of the
// Specialization tracks in both the admin and member Members views. Small
// and rarely changes membership, so it's a plain constant here rather than
// a database table or admin-editable setting - the same "just hardcode it,
// it barely changes" treatment gemma-chat/index.ts's FAQ_KNOWLEDGE gives
// mentor info. Same people as the real MENTORS list in
// MemberPortal.jsx's Book a 1on1 screen. Nokulunga's real email isn't
// confirmed yet (2026-08) - add her here once it is; until then she just
// won't show up in this grouped view, same as anyone else with no matching
// row. Extend this array (by email, lowercase) as mentors change - the
// display name always comes from that person's own real profile, never
// duplicated here.
export const TEAM_MEMBERS = [
  { email: 'siya@hackinghub.co.za', role: 'Founder' },
  { email: 'nonhlanhlakamangethe@gmail.com', role: 'Community Mentor · Data Security & AI' },
  { email: 'kmchunu029@gmail.com', role: 'Community Mentor · Red Teaming' },
  { email: 'tsheponchabeng03@gmail.com', role: 'Community Mentor · Cyber Security Supervisor at KPMG' },
];

// One accent hue per track, reused for both the compact group card's accent
// border and its avatar-stack tint - keeps a track visually identifiable at
// a glance across the whole grouped view. Cybersecurity Analyst keeps the
// red the Offensive Security track had before it replaced it; the rest are
// hues already used elsewhere in this app (release-note group colors) so
// nothing here is a freshly invented palette.
export const TRACK_COLORS = {
  'Cybersecurity Analyst': '#ef4444',
  'Cloud Security': '#22d3ee',
  'DevSecOps': '#a78bfa',
  'IAM': '#f5b942',
  'AI Security': '#f472b6',
  'GRC': '#22c55e',
  'Network Security': '#6366f1',
};
export const OTHER_GROUP_COLOR = '#94a3b8';
export const TEAM_GROUP_COLOR = '#f5b942';

// One-line "what actually is this domain" - shown as a hover tooltip on
// each group's name in the Members directory's By Domain view
// (GroupedMemberDirectory.jsx), so someone browsing the roster gets a real
// answer without leaving the page.
export const TRACK_DESCRIPTIONS = {
  'Cybersecurity Analyst': 'The all-rounder - SOC, cloud, networking, GRC, AI security, DevSecOps and pen testing in one pathway.',
  'Cloud Security': 'Securing AWS and Azure environments - identity, network, and posture in infrastructure that never stops changing.',
  'DevSecOps': 'Security built into the pipeline itself - CI/CD, infrastructure as code, and container security.',
  'IAM': 'Who gets access to what, and proving it - identity, authentication, and access governance.',
  'AI Security': 'Securing AI systems, and using AI as a security tool - prompt injection, model risk, and the newest attack surface.',
  'GRC': 'Governance, Risk & Compliance - policy, audits, and translating security into language the business understands.',
  'Network Security': 'Defending the network layer itself - firewalls, VPNs, segmentation, and the routes data actually travels on.',
};

// Fuller "what is this domain, really" copy for the modal opened by
// clicking a domain's name in the Members directory's By Domain view
// (GroupedMemberDirectory.jsx / DomainInfoModal.jsx) - same idea as
// ROADMAP_ITEM_INFO for a single roadmap item, one level up at the whole
// specialty. Salary figures are indicative South African market ranges
// (broad entry-to-senior spans, real compensation varies a lot by
// employer/experience/certs) - a "roughly what to expect" anchor for
// someone choosing a track, not a quoted, sourced statistic.
export const TRACK_INFO = {
  'Cybersecurity Analyst': {
    whatItIs: "A broad base across the whole security team - watching alerts in a SOC, securing cloud and networks, knowing the risk and compliance side, and testing systems the way an attacker would. Most first cyber jobs ask for exactly this mix, and it leaves every specialisation open, pen testing included.",
    roles: ['Cybersecurity Analyst', 'SOC Analyst', 'Incident Responder', 'Security Analyst', 'GRC Analyst', 'Junior Penetration Tester'],
    salaryRange: 'R15,000 – R25,000/month entry, R30,000 – R45,000/month mid, R50,000+/month senior',
  },
  'Cloud Security': {
    whatItIs: "Securing environments that never sit still - AWS and Azure workloads, identity, network posture, and misconfigurations, in infrastructure that changes daily instead of once a year.",
    roles: ['Cloud Security Engineer', 'Cloud Security Analyst', 'Cloud Security Architect'],
    salaryRange: 'R30,000 – R55,000/month mid-level, R60,000 – R90,000+/month senior/architect',
  },
  'DevSecOps': {
    whatItIs: "Building security into the pipeline itself, not bolting it on at the end - CI/CD, infrastructure as code, and container security, working alongside engineering rather than gatekeeping it.",
    roles: ['DevSecOps Engineer', 'Application Security Engineer', 'Security Automation Engineer', 'Platform Security Engineer'],
    salaryRange: 'R35,000 – R60,000/month mid-level, R65,000 – R100,000+/month senior',
  },
  'IAM': {
    whatItIs: "Deciding, enforcing, and proving who gets access to what - identity, authentication, and access governance, the control that sits underneath almost every other security domain.",
    roles: ['IAM Analyst', 'IAM Engineer', 'Access Governance Specialist', 'IAM Architect'],
    salaryRange: 'R28,000 – R50,000/month mid-level, R55,000 – R85,000+/month senior/architect',
  },
  'AI Security': {
    whatItIs: "The newest attack surface, on both sides - securing AI systems against prompt injection and model risk, and using AI as a security tool yourself. Small talent pool today, growing fast.",
    roles: ['AI/ML Security Engineer', 'AI Red Teamer', 'AI Governance Specialist', 'Applied AI Security Researcher'],
    salaryRange: 'R35,000 – R70,000/month, often paid at a premium given how few people specialize here yet',
  },
  'GRC': {
    whatItIs: "Governance, Risk & Compliance - policy, audits, frameworks, and translating security into language a board or regulator actually understands. Less hands-on-keyboard, more structured and strategic.",
    roles: ['GRC Analyst', 'Compliance Officer', 'Risk Analyst', 'IT Auditor', 'GRC Manager'],
    salaryRange: 'R22,000 – R40,000/month entry-to-mid, R45,000 – R75,000+/month senior/manager',
  },
  'Network Security': {
    whatItIs: "The infrastructure layer everything else sits on top of - firewalls, VPNs, segmentation, and intrusion detection, defending how data actually moves rather than the systems sitting at its endpoints.",
    roles: ['Network Security Engineer', 'Network Security Analyst', 'Firewall Administrator', 'Network Security Architect'],
    salaryRange: 'R25,000 – R45,000/month mid-level, R50,000 – R85,000+/month senior/architect',
  },
};

/**
 * Splits a flat member list into { team, tracks, other } for the grouped
 * directory view - team matched by email against TEAM_MEMBERS, then each
 * real ROADMAP_TRACKS entry (excluding the "Not Assigned" placeholder
 * value), then "other" for anyone left with no track assigned at all.
 * `getEmail`/`getTrack` adapt this to whichever shape of member object the
 * caller has (the admin roster and the member-facing directory use
 * different field names for the same underlying data).
 */
export function groupMembersByDomain(members, getEmail, getTrack) {
  const teamEmails = new Set(TEAM_MEMBERS.map((t) => t.email.toLowerCase()));
  const team = [];
  const tracks = {};
  ROADMAP_TRACKS.filter((t) => t !== 'Not Assigned').forEach((t) => { tracks[t] = []; });
  const other = [];

  (members || []).forEach((m) => {
    const email = (getEmail(m) || '').toLowerCase();
    if (teamEmails.has(email)) {
      team.push(m);
      return;
    }
    const track = getTrack(m);
    if (track && tracks[track]) {
      tracks[track].push(m);
    } else {
      other.push(m);
    }
  });

  return { team, tracks, other };
}

// AWS equivalents of the Azure certs (awsEquivalents.js), merged into the
// same title-keyed maps so a roadmap item shown as its AWS twin finds its
// link, tagline, info, subtasks and price exactly like any other title.
Object.assign(ROADMAP_ITEM_LINKS, AWS_ROADMAP_LINKS);
Object.assign(ROADMAP_ITEM_DESCRIPTIONS, AWS_ROADMAP_DESCRIPTIONS);
Object.assign(ROADMAP_ITEM_INFO, AWS_ROADMAP_INFO);
Object.assign(CORE_FOUNDATION_SUBTASKS, AWS_FOUNDATION_SUBTASKS);
Object.assign(CORE_FOUNDATION_PRICING, AWS_FOUNDATION_PRICING);
