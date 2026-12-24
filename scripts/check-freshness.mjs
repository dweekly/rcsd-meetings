#!/usr/bin/env node
/**
 * Assert that what rcsd.info publishes still matches what its sources say.
 *
 * Reads data/freshness.json (written by scripts/verify-live-facts.mjs) and
 * compares each observation against the value the site actually publishes in
 * data/schools.json / data/trustees.json. Exits non-zero when they diverge.
 *
 * Companion to check-pipeline-health.mjs and runs in the same final workflow
 * slot, for the same reason: a red scheduled run triggers GitHub's
 * workflow-failure notification, which is the alert channel, and failing last
 * means the alert never discards the run's paid API work.
 *
 * The failure mode this exists for: principals and the superintendency rotate
 * on a school-year boundary, but the files holding them are hand-edited. Four
 * of twelve principals and the superintendent were stale in production on
 * 2026-08-19 — Kennedy's for an unknown length of time — because nothing ever
 * compared them to their source. A checklist would not have caught it; nothing
 * prompts anyone to open a checklist.
 *
 * Deliberately compares against the DATA files, not the rendered HTML, and
 * deliberately does not duplicate the published names into freshness.json:
 * one definition per fact. data/schools.json stays the single place a
 * principal's name is written.
 *
 * Usage: node scripts/check-freshness.mjs
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { sameName, nameKey } from './lib/person-name.mjs';
import { cyclesBehind } from './lib/cde-datasets.mjs';
import { currentValues, evaluateSchedule, todayInLA } from './lib/refresh-schedule.mjs';
import { BLOCKED_GRACE_DAYS, currentManualCheck } from './lib/source-blocked.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FRESHNESS_PATH = resolve(ROOT, 'data/freshness.json');
const SCHOOLS_PATH = resolve(ROOT, 'data/schools.json');
const TRUSTEES_PATH = resolve(ROOT, 'data/trustees.json');
const MANUAL_CHECKS_PATH = resolve(ROOT, 'data/manual-fact-checks.json');

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// --today YYYY-MM-DD moves only the refresh schedule's clock (to exercise it on
// any date); --values <json> replaces the values it reads (tests use fixtures).
const args = process.argv.slice(2);
const argValue = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined; };

const problems = [];
// ADVISORY findings are printed but do NOT fail the build. The cabinet /
// director roster on the district page churns (people are added, retitled, and
// dropped between board actions) and the page is not a complete roster of
// record. Making every roster nuance red would train the operator to ignore a
// red run, which would destroy the value of the fatal checks. Principals and
// the sitting superintendent are single-valued, unambiguous, and rarely change
// — those stay fatal.
const advisories = [];

// --- Is any year-scoped fact past its release date? -------------------------
// Runs before, and independently of, the observation record: a missing
// freshness.json must not switch the calendar off. See lib/refresh-schedule.mjs.
const scheduleToday = argValue('--today') ?? todayInLA();
const scheduleValues = argValue('--values')
  ? JSON.parse(readFileSync(argValue('--values'), 'utf-8'))
  : await currentValues(ROOT);
const schedule = evaluateSchedule({ today: scheduleToday, values: scheduleValues });
problems.push(...schedule.problems);
advisories.push(...schedule.advisories);

const hasRecord = existsSync(FRESHNESS_PATH);
if (!hasRecord) {
  console.log('No freshness record yet — observation checks skipped (first run, or the probe has never completed).');
}
const freshness = hasRecord ? JSON.parse(readFileSync(FRESHNESS_PATH, 'utf-8')) : {};
const schools = hasRecord ? JSON.parse(readFileSync(SCHOOLS_PATH, 'utf-8')).schools : [];
const trustees = hasRecord ? JSON.parse(readFileSync(TRUSTEES_PATH, 'utf-8')) : {};
const { observations = [], lastRun = {}, maxObservationAgeDays = 7 } = freshness;

const manualChecks = existsSync(MANUAL_CHECKS_PATH)
  ? JSON.parse(readFileSync(MANUAL_CHECKS_PATH, 'utf-8')).checks : [];
/** Manual checks standing in for a blocked probe, compared below like its observations. */
const manualObservations = [];

// --- Is the probe itself still running? ------------------------------------
// A probe that quietly stopped would otherwise read as "no drift found".
if (!hasRecord) {
  // Nothing to check; the schedule above still ran.
} else if (!lastRun.probedAt) {
  problems.push('data/freshness.json has no lastRun.probedAt — the probe has never completed a run.');
} else {
  const ageDays = (Date.now() - Date.parse(lastRun.probedAt)) / MS_PER_DAY;
  if (Number.isNaN(ageDays)) {
    problems.push(`data/freshness.json lastRun.probedAt is unparseable: ${lastRun.probedAt}`);
  } else if (ageDays > maxObservationAgeDays) {
    problems.push(
      `Freshness observations are ${ageDays.toFixed(1)} days old (ceiling ${maxObservationAgeDays}); `
      + `last probed ${lastRun.probedAt}. The probe step is not running — nothing is being checked.`,
    );
  }
}
for (const failure of lastRun.failures ?? []) {
  problems.push(`Source could not be probed: ${failure}`);
}
// A bot-protection challenge is not a broken probe, but it is not a check
// either: the fact goes unverified. Say so every run, and fail once it has
// lasted long enough that the gap needs fixing (allowlisting the probe), not
// tolerating. A recent check by hand stands in for the probe, and is held to the
// same comparison with the published value.
for (const b of lastRun.blocked ?? []) {
  const manual = currentManualCheck(b, manualChecks, Date.now());
  if (manual) {
    manualObservations.push(manual);
    const expires = new Date(Date.parse(manual.checkedAt) + BLOCKED_GRACE_DAYS * MS_PER_DAY);
    advisories.push(`${b.id} checked by hand ${manual.checkedAt.slice(0, 10)} — ${b.source} blocks the probe. `
      + `Check it again by ${expires.toISOString().slice(0, 10)}.`);
    continue;
  }
  const days = (Date.now() - Date.parse(b.since)) / MS_PER_DAY;
  const verified = b.lastVerifiedAt ? `last verified ${b.lastVerifiedAt.slice(0, 10)}` : 'last verification date unknown';
  const line = `${b.id} unverified — ${b.source} has served a bot-protection challenge since `
    + `${b.since.slice(0, 10)} (${days.toFixed(1)} days; ${verified}).`;
  if (Number.isNaN(days) || days > BLOCKED_GRACE_DAYS) {
    problems.push(`${line} Over the ${BLOCKED_GRACE_DAYS}-day limit: get the probe allowlisted, or verify by hand and record it in data/manual-fact-checks.json.`);
  } else {
    advisories.push(line);
  }
}
if (hasRecord && observations.length === 0) {
  problems.push('data/freshness.json contains no observations — nothing was checked.');
}

// --- Do the published values still match the sources? ----------------------
for (const obs of [...observations, ...manualObservations]) {
  if (obs.kind === 'principal') {
    const school = schools.find(s => s.slug === obs.slug);
    if (!school) {
      problems.push(`Observation ${obs.id} references slug "${obs.slug}", which is not in data/schools.json.`);
      continue;
    }
    if (!sameName(school.principal, obs.observed)) {
      problems.push(
        `${obs.slug} principal drifted — data/schools.json says "${school.principal}", `
        + `${obs.source} says "${obs.observed}".`,
      );
    }
    // Observations written before the probe read interim titles carry no flag.
    if (typeof obs.interim === 'boolean' && Boolean(school.principalInterim) !== obs.interim) {
      problems.push(
        `${obs.slug} principal interim status drifted — data/schools.json has principalInterim: `
        + `${Boolean(school.principalInterim)}, ${obs.source} says ${obs.interim ? '"Interim Principal"' : '"Principal"'}.`,
      );
    }
  } else if (obs.kind === 'superintendent') {
    const current = trustees.superintendent?.current;
    if (!current) {
      problems.push('data/trustees.json has no superintendent.current, but the district page names one.');
      continue;
    }
    if (!sameName(current.name, obs.observed)) {
      problems.push(
        `Superintendent drifted — data/trustees.json says "${current.name}", `
        + `${obs.source} says "${obs.observed}".`,
      );
    }
    // An `incoming` record that has passed its start date means the transition
    // completed and was never flipped — exactly the Baker/Rubalcaba failure.
    const incoming = trustees.superintendent?.incoming;
    if (incoming && sameName(incoming.name, obs.observed)) {
      problems.push(
        `Superintendent transition never flipped — "${incoming.name}" is still recorded as `
        + `\`incoming\` in data/trustees.json but ${obs.source} names them as sitting superintendent. `
        + 'Move them to `current`, retire the outgoing record, and re-check the parallel roster in '
        + 'scripts/extract-chapter-markers.mjs.',
      );
    }
  } else if (obs.kind === 'cabinet') {
    // Advisory, not fatal — see ADVISORY note below.
    const published = [...(trustees.cabinet ?? []), ...(trustees.directors ?? [])];
    const liveKeys = new Map(obs.observed.map(p => [nameKey(p.name), p]));
    const pubKeys = new Map(published.map(p => [nameKey(p.name), p]));

    for (const [key, live] of liveKeys) {
      const pub = pubKeys.get(key);
      if (!pub) {
        advisories.push(`cabinet: "${live.name} | ${live.title}" is listed on ${obs.source} but absent from data/trustees.json.`);
      } else if (pub.titleEn.trim() !== live.title.trim()) {
        advisories.push(`cabinet: ${live.name} retitled — data says "${pub.titleEn}", ${obs.source} says "${live.title}".`);
      }
    }
    for (const [key, pub] of pubKeys) {
      if (!liveKeys.has(key)) {
        advisories.push(`cabinet: "${pub.name} | ${pub.titleEn}" is in data/trustees.json but no longer listed on ${obs.source}.`);
      }
    }
  } else if (obs.kind === 'cde-year') {
    // Escalating, because these two situations are not the same thing:
    //   one cycle behind  — CDE just published; ingesting is a deliberate job
    //                       (tens of MB, then re-verifying the numbers on every
    //                       school page), so nudge rather than break the build.
    //   two cycles behind — a whole annual refresh was skipped. That is exactly
    //                       the failure this project exists to catch.
    // 'unknown' counts as neither: CDE's bot protection blocks the probe often
    // enough that a flapping red build would train the operator to ignore it.
    const behind = cyclesBehind(obs.availability ?? {});
    const years = Object.entries(obs.availability ?? {})
      .filter(([, v]) => v === true).map(([y]) => y).join(', ');
    if (behind >= 2) {
      problems.push(
        `CDE ${obs.dataset} is ${behind} release cycles behind — we hold ${obs.ingestedYear} `
        + `while CDE has published ${years}. Run: node scripts/pull-cde-data.mjs --dataset ${obs.dataset} `
        + `--year <newest>, `
        + 'then bump CDE_DATA_YEARS in scripts/lib/school-year.mjs. See docs/ANNUAL-REFRESH.md.',
      );
    } else if (behind === 1) {
      advisories.push(
        `CDE ${obs.dataset}: ${years} is published, we hold ${obs.ingestedYear}. `
        + `Ingest with: node scripts/pull-cde-data.mjs --dataset ${obs.dataset} --year ${years}`,
      );
    }
  } else {
    problems.push(`Observation ${obs.id} has unknown kind "${obs.kind}" — check-freshness.mjs needs updating.`);
  }
}

if (advisories.length > 0) {
  console.log('Freshness advisories (not build-failing):\n- ' + advisories.join('\n- '));
}

if (problems.length > 0) {
  console.error('FRESHNESS GUARD FAILED:\n- ' + problems.join('\n- '));
  console.error('\nFix the data (not this guard), then re-run: node scripts/verify-live-facts.mjs');
  console.error('See docs/ANNUAL-REFRESH.md for the refresh procedure.');
  process.exit(1);
}

console.log(`Freshness OK (${observations.length} observations, ${manualObservations.length} checked by hand, ${advisories.length} advisories, `
  + `refresh schedule checked for ${scheduleToday}, probed ${lastRun.probedAt ?? 'never'}).`);
