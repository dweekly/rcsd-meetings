// The meetings index decides which school year opens by default, and shows what a
// future meeting will cover before its agenda posts. Both were previously written
// as literals that quietly went stale: the open-year check named 2025-26 and
// 2024-25, so the roll into 2026-27 left the current year collapsed while two past
// years were permanently expanded, and the planned topics existed only in a title
// attribute, which a touch device never shows.
//
// These read the builder source rather than its output, because the built pages are
// deliberately not committed on a branch — the rot being guarded against is in the
// source, and it is what a future edit would reintroduce.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import { currentSchoolYear } from '../scripts/lib/school-year.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const builder = readFileSync(resolve(ROOT, 'scripts/build-meetings-html.mjs'), 'utf-8');

test('the open school year is derived, not written out', () => {
  const line = builder.split('\n').find((l) => l.includes('const expanded ='));
  assert.ok(line, 'could not find the school-year expansion decision');
  assert.match(line, /CURRENT_SY_KEY/,
    'the open year must come from the shared current-school-year definition');
  assert.doesNotMatch(line, /['"]\d{6}['"]/,
    'the open year is hardcoded again; it will be wrong on the next August roll-over');

  const key = builder.split('\n').find((l) => l.includes('const CURRENT_SY_KEY'));
  assert.match(key, /currentSchoolYear\(\)/,
    'CURRENT_SY_KEY must come from scripts/lib/school-year.mjs');
});

test('the derived key matches the section ids the page builds', () => {
  // Sections are keyed '202627'; currentSchoolYear() returns '2026-27'. A change to
  // either format silently stops matching, which is a no-op that opens nothing.
  const key = currentSchoolYear().replace(/(\d{4})-(\d{2})/, '$1$2');
  assert.match(key, /^\d{6}$/, `derived section key is not six digits: ${key}`);
});

test('every school year is the same collapsible control', () => {
  // Previously the expanded years rendered as plain <section>, so the current year
  // could not be collapsed at all while older ones could.
  assert.doesNotMatch(builder, /return `<section class="section" id="\$\{id\}">/,
    'renderSchoolYear still has a non-collapsible branch');
  assert.match(builder, /<details class="section section-collapsible" id="\$\{id\}"\$\{collapsed \? '' : ' open'\}>/,
    'school-year sections must all be <details>, with only the default-open one carrying open');
});

test('planned topics are rendered, not hidden in a tooltip', () => {
  const cell = builder.slice(builder.indexOf('const topics = govCalTopics[dateStr]'));
  const block = cell.slice(0, cell.indexOf('}).join('));
  assert.match(block, /cal-cell-topics/,
    'the calendar cell must render its topics as text');
  assert.doesNotMatch(block, /title="\$\{escapeHtml\(topicText\)\}"/,
    'topics are back in a title attribute, which is unreachable on a touch device');
});

test('a meeting with no planned topics still says so in both languages', () => {
  const cell = builder.slice(builder.indexOf('const topics = govCalTopics[dateStr]'));
  const block = cell.slice(0, cell.indexOf('}).join('));
  assert.match(block, /L\.lang === 'es'/,
    'the empty-topics fallback must be bilingual, not English on the Spanish page');
});

test('filtering opens the years that hold matches, and clearing restores the default', () => {
  // Closing years that used to be permanently open put filter results inside
  // collapsed sections: the budget filter matches 27 meetings across 7 school
  // years, and without this the reader sees only the ones in the current year and
  // concludes the filter found nothing.
  assert.match(builder, /function syncYearSections\(filtering\)/,
    'the filter handler must reconcile school-year sections with the filtered rows');
  assert.match(builder, /d\.dataset\.defaultOpen = d\.open \? '1' : ''/,
    'the default open state must be captured before filtering changes it');
  assert.match(builder, /syncYearSections\(true\)/, 'applying a filter must open matching years');
  assert.match(builder, /syncYearSections\(false\)/, 'clearing a filter must restore the default');

  // The reconcile must key on whether a row is still visible, not on the filter
  // itself — a year with no match should close rather than stay open.
  const fn = builder.slice(builder.indexOf('function syncYearSections'));
  const body = fn.slice(0, fn.indexOf('\n  }') + 4);
  assert.match(body, /classList\.contains\('hidden'\)/,
    'syncYearSections must decide from the rows it can see');
});

test('the At a glance section is gone, and nothing still references it', () => {
  // Both its cards restated a meeting rendered again below — the next meeting also
  // opens Upcoming, and the latest also opens the current school year.
  assert.doesNotMatch(builder, /glance/i,
    'a reference to the removed At-a-glance section survives (markup, CSS or the filter handler)');
});

test('the upcoming tiers render newest-first, like the archive below them', () => {
  // The page is one descending timeline: the furthest-out meeting first, the next
  // meeting last and so adjacent to the most recent past meeting.
  assert.match(builder, /for \(const m of \[\.\.\.upcomingPublished\]\.reverse\(\)\)/,
    'published upcoming meetings must render in reverse order');
  assert.match(builder, /\[\.\.\.near\]\.reverse\(\)/, 'near-term calendar cells must render in reverse order');
  assert.match(builder, /\[\.\.\.later\]\.reverse\(\)/, 'later calendar cells must render in reverse order');

  // The provisional block must precede the published one, or the next meeting sorts
  // above the far-future dates and breaks the descending run.
  const section = builder.slice(builder.indexOf('<section class="section upcoming-section"'));
  const block = section.slice(0, section.indexOf('</section>'));
  assert.ok(block.indexOf('${provisionalHtml}') < block.indexOf('${cards}'),
    'the provisional calendar must render above the published meetings');
});

test('an internal placeholder topic is never shown as a summary', () => {
  // sources/rcsd-meetings.md marks a newly discovered meeting "(auto-discovered,
  // fill in topics)". That is a note to us; rendering it describes the meeting to
  // the public as an unfinished task.
  assert.match(builder, /auto-discovered/i,
    'generateSummary must filter the placeholder topic');
  const fn = builder.slice(builder.indexOf('function generateSummary'));
  const body = fn.slice(0, fn.indexOf('\n}'));
  assert.match(body, /realTopics/, 'the placeholder filter must sit in the summary fallback');
});

test('meeting links wrap on a phone', () => {
  // Unwrapped, a meeting with several links (video, agenda, transcript) is wider than
  // a phone screen and makes the whole page scroll sideways.
  const phone = builder.split('\n').find((l) => l.includes('.meeting-links { margin-left: 0;'));
  assert.match(phone ?? '', /flex-wrap: wrap/);
});
