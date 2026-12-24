/**
 * Tests for the freshness guard.
 *
 * These drive check-freshness.mjs through its real entry point — the CLI, with
 * a fixture ROOT — rather than importing pieces of it. The bug class this whole
 * mechanism exists to catch (a check that quietly stops checking) is invisible
 * to a unit test of the comparison helper: the helper can be perfect while the
 * script exits 0 because it read nothing.
 *
 * Fixtures only. Nothing here touches the network; the probe is exercised
 * against saved markup, not against rcsdk8.net.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, cpSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { nameKey, sameName, displayName, decodeEntities } from '../scripts/lib/person-name.mjs';
import { classifyAvailability, cyclesBehind, nextSchoolYear, datasetFor, hasDataRows } from '../scripts/lib/cde-datasets.mjs';
import { evaluateSchedule, currentValues, todayInLA } from '../scripts/lib/refresh-schedule.mjs';
import { isBotChallenge, blockedEntry, unverifiedState, BLOCKED_GRACE_DAYS } from '../scripts/lib/source-blocked.mjs';
import { currentSchoolYear, loadYearScopedJson, cdeDatasetPath, SARC_YEAR, SPSA_YEAR, LCAP_YEAR, LCAP_PDF_URL, IREADY_YEAR, CDE_DATA_YEARS, priorSchoolYear } from '../scripts/lib/school-year.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const GUARD = resolve(ROOT, 'scripts/check-freshness.mjs');

// Refresh-schedule values that satisfy every rule on SCHEDULE_DAY. Each CLI
// test runs the schedule against these unless it overrides them, so the
// observation tests are unaffected by today's real calendar.
const SCHEDULE_DAY = '2027-02-20';
const SATISFIED = {
  'ca-dashboard': 2026,   // 2026 Dashboard, due 2027-01-05
  lcap: 2026,             // 2026-27 LCAP, due 2026-07-15
  budget: 20262,          // 2026-27 First Interim, due 2027-01-15
  actuals: 2025,          // 2025-26 Unaudited Actuals, due 2026-10-15
  sarc: 2024, iready: 2025, spsa: 2025, ltel: 2025,
  officers: 20261216,     // December 2026 reorganization, due 2027-01-15
};

/**
 * Build a throwaway repo root holding just the files the guard reads, and run
 * the guard against it. Returns { code, stdout, stderr }. A null `freshness`
 * leaves data/freshness.json out entirely.
 */
function runGuard({ freshness, schools, trustees, values = SATISFIED, today = SCHEDULE_DAY, manual }) {
  const dir = mkdtempSync(join(tmpdir(), 'freshness-'));
  mkdirSync(join(dir, 'data'), { recursive: true });
  mkdirSync(join(dir, 'scripts', 'lib'), { recursive: true });
  if (freshness) writeFileSync(join(dir, 'data/freshness.json'), JSON.stringify(freshness, null, 2));
  if (manual) writeFileSync(join(dir, 'data/manual-fact-checks.json'), JSON.stringify({ checks: manual }));
  writeFileSync(join(dir, 'data/schools.json'), JSON.stringify(schools, null, 2));
  writeFileSync(join(dir, 'data/trustees.json'), JSON.stringify(trustees, null, 2));
  writeFileSync(join(dir, 'schedule-values.json'), JSON.stringify(values));
  cpSync(GUARD, join(dir, 'scripts/check-freshness.mjs'));
  for (const lib of ['person-name.mjs', 'cde-datasets.mjs', 'refresh-schedule.mjs', 'source-blocked.mjs']) {
    cpSync(resolve(ROOT, 'scripts/lib', lib), join(dir, 'scripts/lib', lib));
  }
  try {
    const stdout = execFileSync(process.execPath, [
      join(dir, 'scripts/check-freshness.mjs'),
      '--today', today, '--values', join(dir, 'schedule-values.json'),
    ], {
      encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { code: 0, stdout, stderr: '' };
  } catch (err) {
    return { code: err.status, stdout: err.stdout ?? '', stderr: err.stderr ?? '' };
  }
}

const NOW = () => new Date().toISOString();

const baseSchools = { schools: [{ slug: 'kennedy', principal: 'Dr. Rangel Fernández' }] };
const baseTrustees = {
  superintendent: { current: { name: 'Dr. Christian J. Rubalcaba' } },
  cabinet: [], directors: [],
};
const baseFreshness = (overrides = {}) => ({
  maxObservationAgeDays: 7,
  lastRun: { probedAt: NOW(), probed: 2, failed: 0, failures: [] },
  observations: [
    { id: 'principal:kennedy', kind: 'principal', slug: 'kennedy', observed: 'Dr. Rangel Fernández', source: 'https://example.test/a' },
    { id: 'superintendent:current', kind: 'superintendent', observed: 'Dr. Christian J. Rubalcaba', source: 'https://example.test/b' },
  ],
  ...overrides,
});

test('passes when published values match the observed sources', () => {
  const r = runGuard({ freshness: baseFreshness(), schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /Freshness OK/);
});

test('fails when a principal in schools.json no longer matches the school site', () => {
  const schools = { schools: [{ slug: 'kennedy', principal: 'Chandra Leonardo' }] };
  const r = runGuard({ freshness: baseFreshness(), schools, trustees: baseTrustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /kennedy principal drifted/);
  assert.match(r.stderr, /Chandra Leonardo/);
  assert.match(r.stderr, /Dr\. Rangel Fernández/);
});

test('interim principal: passes when flags agree, fails when the interim is made permanent', () => {
  const interimObs = baseFreshness();
  interimObs.observations[0] = { ...interimObs.observations[0], interim: true };
  const interimSchools = { schools: [{ ...baseSchools.schools[0], principalInterim: true }] };
  const ok = runGuard({ freshness: interimObs, schools: interimSchools, trustees: baseTrustees });
  assert.equal(ok.code, 0, ok.stderr);

  const permanentObs = baseFreshness();
  permanentObs.observations[0] = { ...permanentObs.observations[0], interim: false };
  const r = runGuard({ freshness: permanentObs, schools: interimSchools, trustees: baseTrustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /kennedy principal interim status drifted/);
});

test('fails when the sitting superintendent no longer matches the district page', () => {
  const trustees = { ...baseTrustees, superintendent: { current: { name: 'Dr. John R. Baker, Ed.D.' } } };
  const r = runGuard({ freshness: baseFreshness(), schools: baseSchools, trustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /Superintendent drifted/);
});

test('fails when a completed transition was never flipped out of `incoming`', () => {
  // The exact Baker/Rubalcaba shape: the site kept rendering "the district is
  // in a superintendent transition" because nobody moved the record.
  const trustees = {
    ...baseTrustees,
    superintendent: {
      current: { name: 'Dr. John R. Baker, Ed.D.' },
      incoming: { name: 'Dr. Christian J. Rubalcaba' },
    },
  };
  const r = runGuard({ freshness: baseFreshness(), schools: baseSchools, trustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /transition never flipped/);
});

test('fails when the probe could not read a source', () => {
  // A source that cannot be read is not a source that agrees.
  const freshness = baseFreshness({
    lastRun: { probedAt: NOW(), probed: 1, failed: 1, failures: ['principal:taft — HTTP 404'] },
  });
  const r = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /Source could not be probed.*taft/s);
});

test('a bot-protection challenge is advised, not failed, within the grace period', () => {
  const since = new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString();
  const freshness = baseFreshness({
    lastRun: {
      probedAt: NOW(), probed: 2, failed: 0, failures: [],
      blocked: [{ id: 'principal:taft', source: 'https://taft.example.test/x', since, lastVerifiedAt: '2026-12-01T18:20:00Z' }],
    },
  });
  const r = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /principal:taft unverified .* last verified 2026-12-01/);
});

test('a bot-protection challenge fails the run once it outlasts the grace period', () => {
  const since = new Date(Date.now() - (BLOCKED_GRACE_DAYS + 1) * 24 * 3600 * 1000).toISOString();
  const freshness = baseFreshness({
    lastRun: {
      probedAt: NOW(), probed: 2, failed: 0, failures: [],
      blocked: [{ id: 'principal:taft', source: 'https://taft.example.test/x', since, lastVerifiedAt: null }],
    },
  });
  const r = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /principal:taft unverified .*last verification date unknown.*Over the 14-day limit/s);
});

test('a check by hand stands in for a blocked probe for 14 days, and still catches drift', () => {
  const ago = (days) => new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  const source = 'https://kennedy.example.test/x';
  const freshness = baseFreshness({
    lastRun: { probedAt: NOW(), probed: 2, failed: 0, failures: [],
      blocked: [{ id: 'principal:kennedy', source, since: ago(30), lastVerifiedAt: null }] },
  });
  const check = { id: 'principal:kennedy', kind: 'principal', slug: 'kennedy',
    observed: 'Dr. Rangel Fernández', interim: false, source, checkedAt: ago(1) };
  const run = (overrides) => runGuard({ freshness, schools: baseSchools, trustees: baseTrustees,
    manual: [{ ...check, ...overrides }] });

  const ok = run({});
  assert.equal(ok.code, 0, ok.stderr);
  assert.match(ok.stdout, /principal:kennedy checked by hand/);

  const drifted = run({ observed: 'Someone Else' });
  assert.equal(drifted.code, 1);
  assert.match(drifted.stderr, /kennedy principal drifted/);

  // Expired, dated in the future, undated, or a different page: the block fails as before.
  for (const bad of [{ checkedAt: ago(BLOCKED_GRACE_DAYS + 1) }, { checkedAt: ago(-2) },
    { checkedAt: 'garbage' }, { source: 'https://other.example.test/x' }]) {
    const r = run(bad);
    assert.equal(r.code, 1, JSON.stringify(bad));
    assert.match(r.stderr, /principal:kennedy unverified .*Over the 14-day limit/s);
  }
});

test('a blocked entry with an unparseable date fails rather than passing', () => {
  const freshness = baseFreshness({
    lastRun: { probedAt: NOW(), probed: 2, failed: 0, failures: [],
      blocked: [{ id: 'principal:taft', source: 'x', since: 'garbage', lastVerifiedAt: null }] },
  });
  const r = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 1);
});

test('a failed read between two challenges does not restart the grace clock', () => {
  const day = (n) => new Date(Date.UTC(2026, 11, 1 + n)).toISOString();
  // Day 0 read fine; days 1-13 challenged; day 14 times out; day 15 challenged.
  const read = { lastRun: { probedAt: day(0) }, observations: [{ id: 'principal:taft' }] };
  const blocked1 = { lastRun: { probedAt: day(1),
    blocked: [blockedEntry('principal:taft', 'u', read, day(1))],
    unverified: { 'principal:taft': unverifiedState('principal:taft', read, day(1)) } }, observations: [] };
  const timedOut = { lastRun: { probedAt: day(14), blocked: [],
    unverified: { 'principal:taft': unverifiedState('principal:taft', blocked1, day(14)) } }, observations: [] };
  const e = blockedEntry('principal:taft', 'u', timedOut, day(15));
  assert.equal(e.since, day(1));
  assert.equal(e.lastVerifiedAt, day(0));
  // And the guard, given that day-15 entry with a real clock, fails it.
  const since = new Date(Date.now() - 15 * 24 * 3600 * 1000).toISOString();
  const r = runGuard({
    freshness: baseFreshness({ lastRun: { probedAt: NOW(), probed: 2, failed: 0, failures: [],
      blocked: [{ ...e, since }] } }),
    schools: baseSchools, trustees: baseTrustees,
  });
  assert.equal(r.code, 1);
});

test('only a Cloudflare challenge counts as blocked; a plain 403 or 404 is a failure', () => {
  assert.equal(isBotChallenge(403, { 'cf-mitigated': 'challenge' }), true);
  assert.equal(isBotChallenge(403, new Headers({ 'cf-mitigated': 'challenge' })), true);
  assert.equal(isBotChallenge(403, {}), false);
  assert.equal(isBotChallenge(404, { 'cf-mitigated': 'challenge' }), false);
  assert.equal(isBotChallenge(200, {}), false);
});

test('a block keeps the date it began and the last good read across runs', () => {
  const t0 = '2026-12-02T06:24:00Z', t1 = '2026-12-02T18:12:00Z', t2 = '2026-12-03T06:27:00Z';
  // Run 0 read Taft fine; run 1 is blocked.
  const run0 = { lastRun: { probedAt: t0, blocked: [] }, observations: [{ id: 'principal:taft' }] };
  const e1 = blockedEntry('principal:taft', 'u', run0, t1);
  assert.deepEqual([e1.since, e1.lastVerifiedAt], [t1, t0]);
  // Run 2 is still blocked: both dates carry forward unchanged.
  const run1 = { lastRun: { probedAt: t1, blocked: [e1] }, observations: [] };
  const e2 = blockedEntry('principal:taft', 'u', run1, t2);
  assert.deepEqual([e2.since, e2.lastVerifiedAt], [t1, t0]);
  // No history at all: blocked from now, last read unknown.
  const e3 = blockedEntry('principal:taft', 'u', {}, t2);
  assert.deepEqual([e3.since, e3.lastVerifiedAt], [t2, null]);
});

test('fails when observations have gone stale, i.e. the probe stopped running', () => {
  const old = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const freshness = baseFreshness({ lastRun: { probedAt: old, probed: 2, failed: 0, failures: [] } });
  const r = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /observations are .* days old/);
});

test('fails when the record contains no observations at all', () => {
  const r = runGuard({ freshness: baseFreshness({ observations: [] }), schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /no observations/);
});

test('fails on an observation kind it does not understand rather than ignoring it', () => {
  // Adding a probe without teaching the guard about it must not read as "clean".
  const freshness = baseFreshness();
  freshness.observations.push({ id: 'x', kind: 'enrollment', observed: 1, source: 'https://example.test/c' });
  const r = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 1);
  assert.match(r.stderr, /unknown kind "enrollment"/);
});

test('cabinet roster drift is reported but does not fail the build', () => {
  const freshness = baseFreshness();
  freshness.observations.push({
    id: 'cabinet:roster', kind: 'cabinet', source: 'https://example.test/d',
    observed: [{ name: 'Tina Mercer', title: 'Executive Director of Special Education' }],
  });
  const r = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /advisor/i);
  assert.match(r.stdout, /Tina Mercer/);
});

test('a missing freshness record passes, so a first run is not a failure', () => {
  const r = runGuard({ freshness: null, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 0, r.stderr);
  assert.match(r.stdout, /No freshness record yet/);
});

// --- refresh schedule ---------------------------------------------------------

test('the refresh schedule passes when every fact is current, and fails naming the one that is not', () => {
  const ok = runGuard({ freshness: baseFreshness(), schools: baseSchools, trustees: baseTrustees });
  assert.equal(ok.code, 0, ok.stderr);
  const stale = runGuard({
    freshness: baseFreshness(), schools: baseSchools, trustees: baseTrustees,
    values: { ...SATISFIED, 'ca-dashboard': 2025 },
  });
  assert.equal(stale.code, 1);
  assert.match(stale.stderr, /CA_DASHBOARD_YEAR/);
  assert.doesNotMatch(stale.stderr, /LCAP_YEAR|BUDGET_SOURCE|OFFICER/);
});

test('a missing freshness record does not switch the refresh schedule off', () => {
  const r = runGuard({
    freshness: null, schools: baseSchools, trustees: baseTrustees,
    values: { ...SATISFIED, lcap: 2024 },
  });
  assert.equal(r.code, 1);
  assert.match(r.stdout, /No freshness record yet/);
  assert.match(r.stderr, /LCAP_YEAR/);
});

const dashboard = (today, value = 2025, extra = {}) =>
  evaluateSchedule({ today, values: { ...SATISFIED, 'ca-dashboard': value }, ...extra });

test('a due date turns into an advisory on the day, and a failure after the grace period', () => {
  // The 2026 Dashboard is due 2027-01-05; with 30 days' grace it fails from 2027-02-04.
  // Other rules are held at values that satisfy every date used here.
  const quiet = { ...SATISFIED, budget: 20263, officers: 20261216 };
  const at = (today) => evaluateSchedule({ today, values: { ...quiet, 'ca-dashboard': 2025 } });
  assert.deepEqual(at('2027-01-04'), { problems: [], advisories: [] });
  assert.equal(at('2027-01-05').advisories.length, 1);
  assert.equal(at('2027-01-05').problems.length, 0);
  assert.equal(at('2027-02-03').problems.length, 0, 'last grace day is still an advisory');
  assert.match(at('2027-02-04').problems[0], /CA_DASHBOARD_YEAR/);
});

test('an overdue fact stays overdue across New Year', () => {
  // The 2026-27 LCAP was due 2026-07-15. On Jan 2 the only occurrence for the
  // new calendar year is still months away, so a check of this year alone would
  // go quiet until July.
  const r = evaluateSchedule({ today: '2027-01-02', values: { ...SATISFIED, lcap: 2025 } });
  assert.match(r.problems.join('\n'), /LCAP_YEAR\) is 2025-26; 2026-27 was due 2026-07-15/);
});

test('a newer edition satisfies an older requirement', () => {
  assert.deepEqual(dashboard(SCHEDULE_DAY, 2027).problems, []);
  // A later fiscal year's Adopted Budget outranks this year's Second Interim.
  const r = evaluateSchedule({ today: '2027-05-01', values: { ...SATISFIED, budget: 20271, sarc: 2025 } });
  assert.deepEqual(r.problems, []);
});

test('budget reports are ranked within a fiscal year', () => {
  // The 2026-27 Second Interim is due 2027-04-15; holding the First Interim is behind it.
  const r = evaluateSchedule({ today: '2027-04-20', values: { ...SATISFIED, budget: 20262 } });
  assert.match(r.advisories.join('\n'), /2026-27 First Interim; 2026-27 Second Interim was due 2027-04-15/);
});

test('bad input fails loudly instead of passing', () => {
  assert.match(evaluateSchedule({ today: '2027-13-01', values: SATISFIED }).problems[0], /not a valid/);
  assert.match(
    evaluateSchedule({ today: SCHEDULE_DAY, values: { ...SATISFIED, budget: null } }).problems[0],
    /could not read .*BUDGET_SOURCE/,
  );
});

test('a deferral snoozes one occurrence until it expires, with no fresh grace after', () => {
  const deferral = { id: 'ca-dashboard', due: '2027-01-05', until: '2027-03-01', reason: 'CDE delayed the release' };
  const active = dashboard('2027-02-20', 2025, { deferrals: [deferral] });
  assert.equal(active.problems.length, 0);
  assert.match(active.advisories.join('\n'), /Deferred until 2027-03-01: CDE delayed the release/);
  const expired = dashboard('2027-03-01', 2025, { deferrals: [deferral] });
  assert.match(expired.problems.join('\n'), /CA_DASHBOARD_YEAR/);
  const malformed = dashboard(SCHEDULE_DAY, 2026, { deferrals: [{ ...deferral, reason: ' ' }] });
  assert.match(malformed.problems.join('\n'), /malformed deferral/);
});

test('the schedule reads both officer-rotation arrays, and the older one counts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'schedule-'));
  mkdirSync(join(dir, 'scripts', 'lib'), { recursive: true });
  cpSync(resolve(ROOT, 'scripts/lib/school-year.mjs'), join(dir, 'scripts/lib/school-year.mjs'));
  const rotations = (...dates) => `const OFFICER_ROTATIONS = [\n${dates.map(d => `  { afterDate: '${d}' },`).join('\n')}\n];\n`;
  writeFileSync(join(dir, 'scripts/extract-chapter-markers.mjs'), rotations('2026-12-16', '2025-12-17'));
  writeFileSync(join(dir, 'scripts/build-meetings-html.mjs'), rotations('2025-12-17', '2024-12-17'));
  assert.equal((await currentValues(dir)).officers, 20251217);
});

test('every schedule value is readable from the real repo', async () => {
  const values = await currentValues(ROOT);
  for (const [id, v] of Object.entries(values)) {
    assert.equal(typeof v, 'number', `refresh-schedule value "${id}" could not be read`);
  }
});

test('the schedule clock is Pacific time', () => {
  // 2027-01-05T07:30Z is still the evening of Jan 4 in Redwood City.
  assert.equal(todayInLA(new Date('2027-01-05T07:30:00Z')), '2027-01-04');
});

// --- name normalization -----------------------------------------------------

test('courtesy titles do not read as a changed person, but a real change does', () => {
  assert.ok(sameName('Ms. Melissa Bowdoin', 'Melissa Bowdoin'));
  assert.ok(sameName('Mrs. Joanne Ongoco', 'Joanne Ongoco'));
  assert.ok(!sameName('Dr. Luis Arreola', 'Nick Fanourgiakis'));
});

test('an earned doctorate is kept, since it is part of the published name', () => {
  assert.ok(!sameName('Dr. Rangel Fernández', 'Rangel Fernández'));
  assert.equal(displayName('Dr. Rangel Fernández'), 'Dr. Rangel Fernández');
  assert.equal(displayName('Ms. Melissa Bowdoin'), 'Melissa Bowdoin');
});

test('post-nominal credentials do not read as a changed person', () => {
  // The district writes the same person both ways on different pages.
  assert.ok(sameName('Wendy Kelly, MPA, MA', 'Wendy Kelly'));
  assert.ok(sameName('Dr. John R. Baker, Ed.D.', 'Dr. John R. Baker'));
});

test('accents fold for comparison but survive in the display form', () => {
  assert.equal(nameKey('Lupe Guzmán'), nameKey('Lupe Guzman'));
  assert.equal(displayName('Lupe Guzm&aacute;n'), 'Lupe Guzmán');
  assert.equal(decodeEntities('Jos&eacute; Luna'), 'José Luna');
});

// --- CDE year staleness ------------------------------------------------------

const HEADER = 'AcademicYear\tCountyCode\tSchoolName';
const WITH_ROWS = `${HEADER}\n2025-26\t41\tKennedy Middle\n2025-26\t41\tTaft`;

test('a blocked probe decides nothing, in either direction', () => {
  // CDE's bot protection answers 303/403 under load. Treating that as "nothing
  // new" would hide a real refresh; treating it as "something new" would nag.
  assert.equal(classifyAvailability(303), 'unknown');
  assert.equal(classifyAvailability(403), 'unknown');
  assert.equal(classifyAvailability(500), 'unknown');
  assert.equal(classifyAvailability(404), false);
  // 200 with an unreadable body is not evidence either.
  assert.equal(classifyAvailability(200, null), 'unknown');
});

test('a 200 carrying only a header is NOT a published year', () => {
  // DataQuest serves LTEL from a query parameter and answers 200 for ANY year:
  // verified 2026-08-20, 2030-31 returned 200 with a 190-byte header-only body
  // while 2024-25 returned 27 MB. Trusting the status alone would have reported
  // LTEL two cycles behind and failed the build for nothing.
  assert.equal(classifyAvailability(200, HEADER), false);
  assert.equal(classifyAvailability(200, `${HEADER}\n`), false);
  assert.equal(classifyAvailability(200, WITH_ROWS), true);
  assert.equal(classifyAvailability(206, WITH_ROWS), true);

  assert.equal(hasDataRows(HEADER), false);
  assert.equal(hasDataRows(WITH_ROWS), true);
  assert.equal(hasDataRows(''), false);
});

test('a bot-protection HTML page is NOT a published year', () => {
  // From 2026-10-15 DataQuest 302'd LTEL requests to a Radware CAPTCHA page
  // that answers 200 with many lines of HTML; line-counting read it as data and
  // failed every scheduled run with "LTEL is 2 release cycles behind".
  const CAPTCHA = '<!DOCTYPE html>\n<html lang="en">\n<head>\n    <title>Radware Captcha Page</title>\n';
  assert.equal(classifyAvailability(200, CAPTCHA), 'unknown');
  assert.equal(classifyAvailability(200, '<html><body>\nblocked\n</body></html>'), 'unknown');
});

test('one cycle behind advises; two cycles behind fails the build', () => {
  const freshness = baseFreshness();
  freshness.observations.push({
    id: 'cde-year:staff-ratios', kind: 'cde-year', dataset: 'staff-ratios',
    ingestedYear: '2024-25', availability: { '2025-26': true, '2026-27': false },
    source: 'https://example.test/cde',
  });
  const one = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(one.code, 0, one.stderr);
  assert.match(one.stdout, /staff-ratios/);

  freshness.observations.at(-1).availability = { '2025-26': true, '2026-27': true };
  const two = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(two.code, 1);
  assert.match(two.stderr, /2 release cycles behind/);
  assert.match(two.stderr, /pull-cde-data\.mjs --dataset staff-ratios/);
});

test('a blocked CDE probe neither advises nor fails', () => {
  const freshness = baseFreshness();
  freshness.observations.push({
    id: 'cde-year:ltel', kind: 'cde-year', dataset: 'ltel',
    ingestedYear: '2024-25', availability: { '2025-26': 'unknown' },
    source: 'https://example.test/cde',
  });
  const r = runGuard({ freshness, schools: baseSchools, trustees: baseTrustees });
  assert.equal(r.code, 0, r.stderr);
  assert.doesNotMatch(r.stdout, /ltel/);
});

// --- year-scoped constants ---------------------------------------------------

test('CDE URLs are derived correctly for each year encoding', () => {
  // Verified against the live URLs on 2026-08-19.
  assert.equal(datasetFor('staff-ethnicity', '2024-25').url,
    'https://www3.cde.ca.gov/demo-downloads/staff/stre2425.txt');
  assert.equal(datasetFor('staff-ethnicity', '2025-26').url,
    'https://www3.cde.ca.gov/demo-downloads/staff/stre2526.txt');
  assert.equal(datasetFor('absenteeism', '2024-25').url,
    'https://www3.cde.ca.gov/demo-downloads/attendance/chronicabsenteeism25-v2.txt');
  assert.equal(datasetFor('ltel', '2024-25').url,
    'https://dq.cde.ca.gov/dataquest/longtermel/lteldnld.aspx?year=2024-25');
  assert.equal(datasetFor('staff-ratios', '2025-26').outputFile, 'staff-ratios-2025-26.json');
});

test('school years roll over in August, not January', () => {
  assert.equal(nextSchoolYear('2024-25'), '2025-26');
  assert.equal(nextSchoolYear('2099-00'), '2100-01');  // century rollover
  assert.equal(currentSchoolYear(new Date('2026-07-31T12:00:00Z')), '2025-26');
  assert.equal(currentSchoolYear(new Date('2026-08-01T12:00:00Z')), '2026-27');
  assert.equal(currentSchoolYear(new Date('2027-01-15T12:00:00Z')), '2026-27');
});

test('a missing year-scoped dataset throws instead of yielding empty data', () => {
  // The whole point: a year bump renames a file, and the old code returned {}
  // so pages rendered without the data and nothing failed.
  assert.throws(
    () => loadYearScopedJson('/nonexistent/cde/absenteeism-2099-00.json', { what: 'CDE absenteeism' }),
    /Missing CDE absenteeism/,
  );
  assert.match(cdeDatasetPath('/repo', 'absenteeism'), /\/repo\/data\/cde\/absenteeism-\d{4}-\d{2}\.json/);
});

test('year-scoped labels and paths are derived, not written out again', () => {
  // Per the "replace a stale fact, never annotate beside it" rule: once a year
  // moves into school-year.mjs, a literal copy left behind in a label or a path
  // is a second source of truth that will silently disagree. This greps for the
  // retired values so a reintroduced literal fails rather than drifts.
  const buildSchools = readFileSync(resolve(ROOT, 'scripts/build-schools.mjs'), 'utf-8');

  for (const key of ['cdeAbsenteeismNote', 'cdeLtelSource', 'cdeStaffDiversityNote', 'cdeStaffSource']) {
    // Each label exists twice (EN + ES) and both must interpolate their year.
    const lines = buildSchools.split('\n').filter(l => l.trimStart().startsWith(`${key}:`));
    assert.equal(lines.length, 2, `expected EN+ES definitions of ${key}`);
    for (const line of lines) {
      assert.match(line, /\$\{CDE_DATA_YEARS/, `${key} must derive its year from CDE_DATA_YEARS`);
      assert.doesNotMatch(line, /\b20\d{2}-\d{2}\b/, `${key} still hardcodes a school year`);
    }
  }

  // Dataset file paths and document URLs must not carry literal years either.
  assert.doesNotMatch(buildSchools, /data\/cde\/[a-z-]+-20\d{2}-\d{2}\.json/,
    'CDE dataset paths must come from cdeDatasetPath()');
  assert.doesNotMatch(buildSchools, /documents\/(sarc|spsa)\/20\d{2}-\d{2}\//,
    'SARC/SPSA document URLs must come from SARC_YEAR / SPSA_YEAR');
});

test('the linked LCAP is the one LCAP_YEAR names', () => {
  // The school-page source note prints LCAP_YEAR and links LCAP_PDF_URL. A plan
  // for year Y-(Y+1) is adopted at a late-spring Board meeting in year Y, so a
  // bump of one without the other shows up as a mismatched meeting date.
  const startYear = LCAP_YEAR.slice(0, 4);
  assert.match(LCAP_PDF_URL, new RegExp(`^https://data\\.rcsd\\.info/board-packets/${startYear}-0[5-6]-\\d{2}/`),
    `LCAP_PDF_URL should be a ${startYear} May/June board-packet attachment for the ${LCAP_YEAR} LCAP`);
});

test('extractor provenance reports the year it actually used', () => {
  // sarc-summary.json once hardcoded "2024-25 SARCs (covering 2023-24 data)",
  // which would have kept claiming 2024-25 after a bump.
  const sarc = readFileSync(resolve(ROOT, 'scripts/extract-sarc.mjs'), 'utf-8');
  assert.doesNotMatch(sarc, /source: '20\d{2}-\d{2} SARCs/, 'SARC provenance must be derived');
  assert.match(sarc, /\$\{SARC_YEAR_ARG\} SARCs/);

  const spsa = readFileSync(resolve(ROOT, 'scripts/extract-spsa-budgets.mjs'), 'utf-8');
  assert.doesNotMatch(spsa, /artifacts\/documents\/spsa\/20\d{2}-\d{2}\//,
    'SPSA provenance path must be derived from SPSA_YEAR');
});

test('a bumped year invalidates an extraction cache instead of reusing it', () => {
  // The caches are keyed by slug with no year in the path, so a bumped year
  // would otherwise hit last year's file and republish it as if fresh.
  const spsa = readFileSync(resolve(ROOT, 'scripts/extract-spsa-budgets.mjs'), 'utf-8');
  assert.match(spsa, /cached\.schoolYear === SPSA_YEAR/);
  const sarc = readFileSync(resolve(ROOT, 'scripts/extract-sarc.mjs'), 'utf-8');
  assert.match(sarc, /cached\.sarcYear === SARC_YEAR_ARG/);
});

test('the CDE puller can target a year other than the ingested one', () => {
  // Without --year the documented "pull, then bump" sequence had no first step:
  // the pull would re-fetch the year already recorded.
  const puller = readFileSync(resolve(ROOT, 'scripts/pull-cde-data.mjs'), 'utf-8');
  assert.match(puller, /--year/);
  assert.match(puller, /datasetFor\(singleDataset, targetYear\)/);
});

test('the years build-schools still writes out by hand are a known, bounded set', () => {
  // NOT a bump guard, and deliberately not pretending to be one. A literal does
  // not move when a constant moves, so no grep can tell "2025-26 the SPSA year"
  // from "2025-26 the LCAP year" — an earlier attempt here passed happily with
  // SPSA_YEAR bumped, because other constants still held the old value.
  //
  // What this DOES do is bound the debt: it records how many hand-written years
  // remain, so the number cannot quietly grow while the audit is pending
  // (tracked in ROADMAP). Converting one to its proper constant lowers the
  // count; adding a new literal fails here.
  const src = readFileSync(resolve(ROOT, 'scripts/build-schools.mjs'), 'utf-8');
  const literals = [...src.matchAll(/\b(20\d{2}-\d{2})(?![\d-])/g)].map(m => m[1]);
  const counts = {};
  for (const y of literals) counts[y] = (counts[y] ?? 0) + 1;

  // Baseline taken 2026-08-20. Lower these as years are bound to constants;
  // raising one means a new hand-written year was introduced — don't.
  const BASELINE = { '2022-23': 2, '2023-24': 2, '2024-25': 21, '2025-26': 28 };
  for (const [year, max] of Object.entries(BASELINE)) {
    assert.ok((counts[year] ?? 0) <= max,
      `build-schools.mjs now writes "${year}" ${counts[year]} times (was ${max}). `
      + 'Use the matching constant from scripts/lib/school-year.mjs instead.');
  }
  for (const year of Object.keys(counts)) {
    assert.ok(year in BASELINE,
      `New hand-written school year "${year}" in build-schools.mjs — use a constant.`);
  }
});
