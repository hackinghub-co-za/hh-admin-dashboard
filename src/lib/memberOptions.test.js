import { describe, it, expect } from 'vitest';
import {
  matchExamReadinessCert,
  SPECIALTIES,
  ROADMAP_TRACKS,
  SPECIALIZATION_CATALOGS,
  PROJECT_CATALOGS,
  ADVANCED_CATALOGS,
  ROADMAP_ITEM_DESCRIPTIONS,
  ROADMAP_ITEM_INFO,
  CERT_CATALOG_BY_VENDOR,
  CORE_FOUNDATIONS_CATALOG,
  CORE_FOUNDATIONS_RETIRED,
  CORE_FOUNDATION_TITLES,
  CORE_FOUNDATION_SUBTASKS,
  ROADMAP_ITEM_LINKS,
  missingCoreFoundations,
  CORE_FOUNDATION_PRICING,
  QUALIFICATION_LEVELS,
  QUALIFICATION_STATUSES,
  QUALIFICATION_STUDY_YEARS,
  studyYearLabel,
} from './memberOptions';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { displayTitleFor } from './cloudPlatform';

describe('matchExamReadinessCert', () => {
  it('matches each supported cert from a plain name', () => {
    expect(matchExamReadinessCert('CompTIA CySA+')).toBe('CySA+');
    expect(matchExamReadinessCert('eJPT')).toBe('eJPT');
    expect(matchExamReadinessCert('AZ-900')).toBe('AZ-900');
    expect(matchExamReadinessCert('SC-200')).toBe('SC-200');
    expect(matchExamReadinessCert('SC-900')).toBe('SC-900');
    expect(matchExamReadinessCert('CompTIA Security+')).toBe('Security+');
  });

  it('is case-insensitive and tolerates no-hyphen spelling', () => {
    expect(matchExamReadinessCert('az900')).toBe('AZ-900');
    expect(matchExamReadinessCert('sc200')).toBe('SC-200');
    expect(matchExamReadinessCert('SEC+')).toBe('Security+');
  });

  // The exact regression this function's own comment calls out by name:
  // a Microsoft cert whose real title contains the word "security" must
  // not be swallowed by the permissive Security+ substring match. Checked
  // for every non-Security+ branch, since a future new branch appended
  // after Security+'s check would reintroduce this class of bug.
  it('does not misread a Microsoft cert containing "security" as CompTIA Security+', () => {
    expect(matchExamReadinessCert('Security Operations Analyst (SC-200)')).toBe('SC-200');
    expect(matchExamReadinessCert('Microsoft Security, Compliance, and Identity Fundamentals (SC-900)')).toBe('SC-900');
  });

  it('returns null for an unrecognized cert name', () => {
    expect(matchExamReadinessCert('OSCP')).toBeNull();
    expect(matchExamReadinessCert('')).toBeNull();
    expect(matchExamReadinessCert(null)).toBeNull();
    expect(matchExamReadinessCert(undefined)).toBeNull();
  });
});

// SPECIALTIES (a member's self-described directory badge) and ROADMAP_TRACKS
// (a coach-assigned track) are documented as deliberately sharing one
// vocabulary - memberOptions.js's own header comment says they "used to
// diverge" (Red/Blue Team vs Offensive Security/SOC, DevSecOps missing
// entirely) and that this was a real bug. This test exists so that bug
// class can't come back silently: adding a track without its specialty
// counterpart (or vice versa) fails here instead of surfacing months later
// as "my specialty badge doesn't match my roadmap".
describe('SPECIALTIES / ROADMAP_TRACKS vocabulary', () => {
  const realTracks = ROADMAP_TRACKS.filter((t) => t !== 'Not Assigned');
  const realSpecialties = SPECIALTIES.filter((s) => s !== 'Not Set');

  it('every real roadmap track has a matching specialty', () => {
    for (const track of realTracks) {
      expect(realSpecialties).toContain(track);
    }
  });

  it('every real specialty has a matching roadmap track', () => {
    for (const specialty of realSpecialties) {
      expect(realTracks).toContain(specialty);
    }
  });
});

// The roadmap catalogs are keyed by track name (SPECIALIZATION_CATALOGS.SOC,
// .GRC, etc.) - a typo'd or renamed key here silently orphans that track's
// content (it would just never render for anyone assigned to it), with no
// error anywhere to catch it.
describe('roadmap catalogs are keyed by real ROADMAP_TRACKS entries', () => {
  const realTracks = ROADMAP_TRACKS.filter((t) => t !== 'Not Assigned');

  it('every SPECIALIZATION_CATALOGS key is a real track', () => {
    for (const key of Object.keys(SPECIALIZATION_CATALOGS)) {
      expect(realTracks).toContain(key);
    }
  });

  it('every PROJECT_CATALOGS key is a real track', () => {
    for (const key of Object.keys(PROJECT_CATALOGS)) {
      expect(realTracks).toContain(key);
    }
  });

  it('every ADVANCED_CATALOGS key is a real track', () => {
    for (const key of Object.keys(ADVANCED_CATALOGS)) {
      expect(realTracks).toContain(key);
    }
  });

  it('SOC is no longer a track: it was folded into Cybersecurity Analyst', () => {
    expect(ROADMAP_TRACKS).not.toContain('SOC');
    expect(SPECIALTIES).not.toContain('SOC');
    const analystTitles = SPECIALIZATION_CATALOGS['Cybersecurity Analyst'].items.map((i) => i.title);
    ['CySA+', 'THM SOC Level 1', 'SC-200', 'Blue Team Level 1', 'CISCO Cybersecurity Defense Analyst'].forEach((t) => expect(analystTitles).toContain(t));
    const analystProjects = PROJECT_CATALOGS['Cybersecurity Analyst'].items.map((i) => i.title);
    ['Cloud SIEM Detection Lab', 'Incident Response Write-Up'].forEach((t) => expect(analystProjects).toContain(t));
  });

  it('no item is on both a Specialization list and the same track\'s Advanced list', () => {
    for (const track of Object.keys(ADVANCED_CATALOGS)) {
      const spec = new Set((SPECIALIZATION_CATALOGS[track]?.items || []).map((i) => i.title));
      ADVANCED_CATALOGS[track].items.forEach((i) => expect(spec.has(i.title), `${track}: ${i.title}`).toBe(false));
    }
  });

  it('every item on every roadmap has a description and an info entry', () => {
    const titles = [
      ...Object.values(SPECIALIZATION_CATALOGS).flatMap((c) => c.items),
      ...Object.values(PROJECT_CATALOGS).flatMap((c) => c.items),
      ...Object.values(ADVANCED_CATALOGS).flatMap((c) => c.items),
    ].map((i) => i.title);
    titles.forEach((t) => {
      expect(ROADMAP_ITEM_DESCRIPTIONS[t], `${t} has no description`).toBeTruthy();
      expect(ROADMAP_ITEM_INFO[t], `${t} has no info`).toBeTruthy();
    });
  });
});

// CERT_CATALOG_BY_VENDOR feeds the Cert Calendar / Study Hours vendor-then-
// cert picker - a vendor group with no certs (or a duplicate cert name
// across groups) would silently break that dropdown.
describe('CERT_CATALOG_BY_VENDOR', () => {
  it('every vendor group has a name and at least one real cert', () => {
    for (const group of CERT_CATALOG_BY_VENDOR) {
      expect(typeof group.vendor).toBe('string');
      expect(group.vendor.length).toBeGreaterThan(0);
      expect(Array.isArray(group.certs)).toBe(true);
      expect(group.certs.length).toBeGreaterThan(0);
      for (const cert of group.certs) {
        expect(typeof cert).toBe('string');
        expect(cert.length).toBeGreaterThan(0);
      }
    }
  });

  it('has no duplicate vendor name', () => {
    const vendors = CERT_CATALOG_BY_VENDOR.map((g) => g.vendor);
    expect(new Set(vendors).size).toBe(vendors.length);
  });
});

describe('CORE_FOUNDATION_PRICING', () => {
  it('has a price and a note for every Core Foundations catalog item', () => {
    CORE_FOUNDATIONS_CATALOG.forEach(({ title }) => {
      const entry = CORE_FOUNDATION_PRICING[title];
      expect(entry, `${title} has no pricing`).toBeTruthy();
      expect(entry.price).toBeTruthy();
      expect(entry.note).toBeTruthy();
      expect(typeof entry.free).toBe('boolean');
    });
  });

  it('tags exactly the free items as free', () => {
    const free = Object.entries(CORE_FOUNDATION_PRICING).filter(([, v]) => v.free).map(([k]) => k).sort();
    expect(free).toEqual(['AWS Security Fundamentals', 'Immersive Labs', 'Introduction to AI Security']);
  });

  it('only prices Core items (retired ones too) or their AWS equivalents', () => {
    const titles = new Set(CORE_FOUNDATION_TITLES);
    CORE_FOUNDATION_TITLES.forEach((t) => titles.add(displayTitleFor(t, 'AWS')));
    Object.keys(CORE_FOUNDATION_PRICING).forEach((k) => expect(titles.has(k)).toBe(true));
  });
});

// The qualification lists in the UI and the CHECK constraints in
// 109_qualifications.sql must say the same thing: a value the form offers but
// the database refuses would only show up as a failed Save Profile.
describe('qualification options match 109_qualifications.sql', () => {
  const sql = readFileSync(resolve(process.cwd(), 'supabase/109_qualifications.sql'), 'utf8');
  const sqlText = (v) => `'${v.replace(/'/g, "''")}'`;

  it('every level is allowed by the level constraint', () => {
    QUALIFICATION_LEVELS.forEach((l) => expect(sql, l).toContain(sqlText(l)));
  });
  it('every status is allowed by the status constraint', () => {
    QUALIFICATION_STATUSES.forEach((st) => expect(sql, st).toContain(sqlText(st)));
  });
  it('the year of study list is as long as the constraint allows', () => {
    expect(sql).toContain(`BETWEEN 1 AND ${QUALIFICATION_STUDY_YEARS.length}`);
    expect(studyYearLabel(1)).toBe('1st year');
    expect(studyYearLabel(QUALIFICATION_STUDY_YEARS.length)).toBe('6th year or later');
    expect(studyYearLabel('')).toBe('');
    expect(studyYearLabel(null)).toBe('');
  });
  it('the final-year answer has a column and is saved through the same function', () => {
    expect(sql).toContain('qualification_final_year BOOLEAN');
    expect(sql).toContain('p_final_year BOOLEAN');
  });
});

describe('Core Foundations catalog', () => {
  const titles = CORE_FOUNDATIONS_CATALOG.map((c) => c.title);

  it('gives every item steps, a link or guide, and info', () => {
    titles.forEach((t) => {
      expect(CORE_FOUNDATION_SUBTASKS[t]?.length, `${t} steps`).toBeGreaterThan(0);
      expect(ROADMAP_ITEM_LINKS[t] || t === 'CompTIA Security+', `${t} link`).toBeTruthy();
      expect(ROADMAP_ITEM_INFO[t] && ROADMAP_ITEM_DESCRIPTIONS[t], `${t} info`).toBeTruthy();
    });
  });

  it('never adds the replacement for a retired item the member still has', () => {
    expect(missingCoreFoundations([])).toHaveLength(7);
    expect(missingCoreFoundations(titles)).toHaveLength(0);
    expect(missingCoreFoundations(titles.map((t) => (t === 'Introduction to AI Security' ? 'AI-901' : t)))).toHaveLength(0);
    Object.entries(CORE_FOUNDATIONS_RETIRED).forEach(([old, now]) => {
      expect(titles).not.toContain(old);
      expect(titles).toContain(now);
    });
  });

  it('puts AI-901 on the AI Security track', () => {
    expect(SPECIALIZATION_CATALOGS['AI Security'].items.map((i) => i.title)).toContain('AI-901');
  });

  // Four database functions repeat these titles; one that drifts would lock
  // a member out or count them short without any error.
  it('matches the titles in the database functions', () => {
    const read = (f) => readFileSync(resolve(process.cwd(), 'supabase', f), 'utf8');
    const lists = [...read('102_core_pathway.sql').matchAll(/title IN \(('Immersive Labs'[^)]*)\)/g), ...read('059_linkedin_weekly_post.sql').matchAll(/title IN \(\s*('Immersive Labs'[^)]*)\)/g)];
    expect(lists).toHaveLength(4);
    lists.forEach(([, body]) => expect([...body.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort()).toEqual([...CORE_FOUNDATION_TITLES].sort()));
    const assigned = [...read('028_roadmap.sql').matchAll(/VALUES\s*\(('Immersive Labs'[\s\S]*?)\) AS c\(title, detail, ord\)/g)];
    expect(assigned).toHaveLength(3);
    assigned.forEach(([, body]) => expect([...body.matchAll(/\(?'([^']+)', '[^']*', \d+\)/g)].map((m) => m[1]).sort()).toEqual([...titles].sort()));
  });
});
