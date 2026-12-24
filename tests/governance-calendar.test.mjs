// data/governance-calendar.json is what the site shows for a meeting that has no
// formal agenda yet — on the homepage, the meeting calendar and the ICS feed. It is
// extracted from the district's Schedule of Agenda Items, a document that marks its
// own edits: additions in red, deletions struck through. Publishing a struck row
// would tell families a meeting will cover something the district has removed.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';

import { plannedTopics } from '../scripts/lib/planned-topics.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const doc = JSON.parse(readFileSync(resolve(ROOT, 'data/governance-calendar.json'), 'utf8'));
const topics = doc.provisionalTopics ?? {};

test('every provisional topic carries both languages', () => {
  // build-homepage.mjs and build-ics.mjs read `.es` directly; an entry without it
  // renders English on a Spanish page, which the project treats as a bug.
  const missing = Object.entries(topics)
    .filter(([, v]) => !v.en?.trim() || !v.es?.trim())
    .map(([date]) => date);
  assert.deepEqual(missing, [],
    `these dates lack en or es: ${missing.join(', ')} — run scripts/translate-governance-calendar.mjs`);
});

test('the English and Spanish lines list the same number of topics', () => {
  // Topics are joined with "; ". A translation that merges or drops a segment is
  // silently showing Spanish readers a different agenda.
  const skewed = Object.entries(topics)
    .filter(([, v]) => v.en.split(';').length !== v.es.split(';').length)
    .map(([date]) => date);
  assert.deepEqual(skewed, [], `segment counts differ between languages on: ${skewed.join(', ')}`);
});

test('rows struck through in the Schedule are not published as planned topics', () => {
  // Earlier postings carried struck rows ("Communications Update" on Sept 9 2026,
  // "Parent Engagement Report" on Dec 9 2026). Staff remove struck rows outright a
  // revision or two later, so the count can legitimately be zero: the 11/05/2026
  // Schedule has none, and the 12/10/2026 one strikes the trustee assignments row on
  // Feb 10 2027 (both checked on the rendered pages). The count must still be
  // reported, and the topics below must stay unpublished either way.
  assert.ok(Number.isInteger(doc._droppedStruckRows) && doc._droppedStruckRows >= 0,
    `expected the extractor to report how many struck rows it dropped, got ${doc._droppedStruckRows}`);

  assert.doesNotMatch(topics['2026-09-09']?.en ?? '', /Communications Update/i,
    'Sept 9 2026 is publishing a topic the district struck from the Schedule');
  assert.doesNotMatch(topics['2026-12-09']?.en ?? '', /Parent Engagement/i,
    'Dec 9 2026 is publishing a topic the district removed from the Schedule');
  assert.doesNotMatch(topics['2027-02-10']?.en ?? '', /Committee Assignments/i,
    'Feb 10 2027 is publishing a topic the district struck from the Schedule');
  assert.match(topics['2027-05-26']?.en ?? '', /Parent Engagement/i,
    'May 26 2027 should keep Parent Engagement Report');
});

test('rows added in red are published', () => {
  // The 10/06/2026 Schedule adds the KIPP Excelencia charter renewal public hearing
  // to Oct 14 2026 in red. A red row is current; losing it would hide a public
  // hearing from families before its agenda posts.
  assert.match(topics['2026-10-14']?.en ?? '', /KIPP Charter Renewal - Public Hearing/,
    'Oct 14 2026 should carry the KIPP charter renewal public hearing');
  assert.match(topics['2026-09-23']?.en ?? '', /Enrollment Presentation/,
    'Sept 23 2026 should carry the enrollment presentation');
});

test('dates are ISO and provenance names its source document', () => {
  for (const date of Object.keys(topics)) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/, `not an ISO date: ${date}`);
  }
  for (const field of ['_source', '_sourceUrl', '_sourceSha256', '_retrieved', '_generated', '_method']) {
    assert.ok(doc[field], `provenance field ${field} is missing`);
  }
  // The posted PDF is a public record on the R2 mirror, and _source names the packet
  // it came with. Both must name the same meeting: a stale label beside a fresh URL
  // misstates which posting of the Schedule the topics were read from.
  const urlPacket = doc._sourceUrl.match(/\/board-packets\/(\d{4}-\d{2}-\d{2})\//)?.[1];
  assert.ok(urlPacket, `_sourceUrl is not a board-packet URL: ${doc._sourceUrl}`);
  assert.ok(doc._source.includes(`for the ${urlPacket} meeting`),
    `_source names a different packet than _sourceUrl (${urlPacket}): ${doc._source}`);
  assert.match(doc._sourceSha256, /^[0-9a-f]{64}$/, '_sourceSha256 is not a SHA-256 hex digest');
  assert.match(doc._retrieved, /^\d{4}-\d{2}-\d{2}$/, '_retrieved is not an ISO date');
});

// The three tests below exist because the first version of the extractor passed
// every other assertion in this file while publishing wrong data. Each pins one
// class of parsing mistake against a case taken from the 2026-27 Schedule.

test('a date heading with a qualifier is its own meeting', () => {
  // "September 30, 2026 - Study Session" carries a suffix after the year. A date
  // pattern anchored to the year rejects the whole heading, and the study session's
  // topics are then filed under the meeting above it — telling families the wrong
  // date for a real discussion.
  assert.ok(topics['2026-09-30'], 'September 30 2026 is a scheduled meeting and must have its own entry');
  assert.match(topics['2026-09-30'].en, /Formative Assessment|PLC/i,
    'September 30 should carry the study-session topics');
  assert.doesNotMatch(topics['2026-09-23'].en, /Board Study Session Re:/i,
    'September 23 is publishing September 30 topics — the date heading was not recognised');
});

test('a date heading with a colon is its own meeting', () => {
  // The 12/10/2026 Schedule writes "March 31, 2027: Board Study Session – 6:00 - 7:30 PM".
  assert.match(topics['2027-03-31']?.en ?? '', /Technology for Empowered Learning/i,
    'March 31 should carry the technology committee study session');
  assert.doesNotMatch(topics['2027-03-24'].en, /Study Session|Technology/i,
    'March 24 is publishing March 31 topics — the date heading was not recognised');
});

test('durations are not left inside the administrator', () => {
  for (const [date, { items }] of Object.entries(topics)) {
    for (const { administrator = '', topic } of items) {
      assert.doesNotMatch(administrator, /N\/A|\d+\s*(?:min|hr)/i, `${date} ${topic}: ${administrator}`);
    }
  }
});

test('the page shows what the Schedule says about a planned topic, in both languages', () => {
  assert.deepEqual(plannedTopics(topics['2027-01-20'], 'en'),
    [{ text: 'Declaration of Need', details: ['Board vote'], background: null }]);
  assert.deepEqual(plannedTopics(topics['2027-01-20'], 'es')[0].details, ['Votación de la Junta']);
  const audit = plannedTopics(topics['2027-02-10'], 'es').find((t) => /del RCSD/.test(t.text));
  assert.deepEqual(audit?.details, ['Reporte', 'presentación de 15 min'].filter((d) => !audit.text.includes(d)));
  assert.deepEqual(plannedTopics(undefined, 'en'), []);
});

test('every planned topic finds its Schedule row', () => {
  // Details are looked up by topic text; a mismatch would drop them without an error.
  for (const [date, entry] of Object.entries(topics)) {
    const rows = new Set(entry.items.map((item) => item.topic));
    for (const text of entry.en.split('; ')) assert.ok(rows.has(text), `${date}: no row for "${text}"`);
  }
});

test('topics whose text starts outside their cell are still topics', () => {
  // Cell text can begin a few points left of its own column border, so assigning a
  // span by its left edge files it under Department, where summarise() drops it
  // silently. These four are the cases that occur in the 2026-27 Schedule.
  const expected = [
    ['2027-01-20', /Declaration of Need/i],
    ['2027-02-24', /Personnel Report/i],
    ['2027-04-28', /Personnel Report/i],
    ['2027-06-23', /Personnel Report/i],
  ];
  for (const [date, pattern] of expected) {
    assert.match(topics[date]?.en ?? '', pattern,
      `${date} is missing a topic — check column assignment, not the source document`);
  }
});

test('a meeting continued onto a page with no column header keeps its rows', () => {
  // The 10/22/2026 Schedule starts June 23 2027 at the foot of p. 12 and runs the
  // LCAP adoption rows onto p. 13, which repeats no header. Skipping that page
  // publishes budget adoption without the LCAP the law requires adopting with it.
  assert.match(topics['2027-06-23']?.en ?? '', /LCAP \(Action\)/,
    'June 23 2027 lost its LCAP adoption row — check pages without a header');
  assert.match(topics['2027-06-23']?.en ?? '', /ESSA Addendum/);
});

test('undated suggestions are not attached to a meeting', () => {
  // The Schedule closes with "Future Agenda Items/Suggestions:", an undated table of
  // ideas trustees have raised — currently one entry, "Discussion Re: Technology
  // use/AI within the district", requested by Trustee Li. Carrying the last seen date
  // into that section publishes an unscheduled idea as a planned topic and records
  // the trustee who raised it as the presenting administrator.
  //
  // Matched on the section's own content as well as its heading: the heading alone
  // can be filtered out by unrelated parsing while the rows beneath it still leak.
  const patterns = [
    /Future Agenda Items/i,
    /Requested by/i,
    /Technology use\/AI/i,
    /Trustee\s+\w+/i,
    /All Board Meetings at District Office/i,
  ];
  for (const [date, entry] of Object.entries(topics)) {
    const blob = JSON.stringify(entry);
    for (const pattern of patterns) {
      assert.doesNotMatch(blob, pattern,
        `${date} carries content from the undated suggestions section (${pattern})`);
    }
  }
});

test('retained Spanish keeps its translation provenance', () => {
  // The extractor rewrites this file wholesale and carries cached Spanish forward.
  // If it dropped _translation, the translator would skip those entries (they already
  // have es) and the provider, model and date behind them would be unrecoverable.
  const translated = Object.values(topics).filter((v) => v.es?.trim()).length;
  if (translated === 0) return;
  assert.ok(doc._translation, 'entries carry Spanish but no _translation provenance block');
  for (const field of ['provider', 'model', 'translated']) {
    assert.ok(doc._translation[field], `_translation.${field} is missing`);
  }
});

test('topic background names a real district memo, in both languages', () => {
  const { topics: background } = JSON.parse(
    readFileSync(resolve(ROOT, 'data/planned-topic-background.json'), 'utf8'));
  for (const b of background) {
    assert.ok(b.en && b.es && b.sourceUrl, `${b.topicPrefix} is missing a language or its source`);
    const memo = JSON.parse(readFileSync(resolve(ROOT, `data/board-memos/${b.memoDate}.json`), 'utf8'));
    assert.ok(memo.items.some((item) => item.title === b.memoTitle), `no such memo: ${b.memoTitle}`);
    assert.ok(b.sourceUrl.endsWith(`MID=${memo.mid}`), `${b.topicPrefix} links a different meeting`);
  }
  for (const date of ['2027-01-13', '2027-01-20']) {
    assert.ok(plannedTopics(topics[date], 'es', background)[0].background, `${date} has no background`);
  }
});
