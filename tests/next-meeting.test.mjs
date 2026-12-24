// The banner sends people to a live meeting, so the failures that matter are sending
// them to the wrong one (an earlier meeting's Zoom link, a date that has passed) or
// stating a start time or place nothing supports.
import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';

import { nextMeetings, nextMeetingBody, nextMeetingScript, renderNextMeeting } from '../scripts/lib/next-meeting.mjs';

const calendars = [{
  boardMeetingsSource: { url: 'https://example.org/calendar.pdf', checked: '2026-12-24' },
  events: [
    { date: '2026-12-16', type: 'board-meeting', en: 'Board Meeting' },
    { date: '2027-01-01', type: 'no-school', en: 'New Year' },
    { date: '2027-01-13', type: 'board-meeting', en: 'Board Meeting' },
    { date: '2027-01-20', type: 'board-meeting', en: 'Board Meeting' },
    { date: '2027-03-31', type: 'board-meeting', en: 'Board Study Session, 6:00 PM', startTime: '18:00' },
    { date: '2027-04-07', type: 'board-meeting', en: 'Board Meeting' },
  ],
}];
const participation = { memosByDate: {}, announcedIndex: {} };
const past = { date: '2026-12-16', type: 'Regular', zoom: 'https://rcsdk8-net.zoom.us/j/1' };
const posted = { date: '2027-01-13', type: 'Regular', zoom: 'https://rcsdk8-net.zoom.us/j/2', simbli: 'https://simbli.example/2' };
const upcoming = (meetings, today = '2026-12-24') => nextMeetings({ meetings, calendars, participation, today });

test('before the agenda posts there is no Zoom button, in either language', () => {
  const [next] = upcoming([past]);
  assert.equal(next.date, '2027-01-13');
  for (const [lang, text] of [['en', /The Zoom link comes with the agenda/], ['es', /El enlace de Zoom se publica con la agenda/]]) {
    const html = nextMeetingBody(next, lang);
    assert.match(html, text);
    assert.doesNotMatch(html, /zoom\.us/, "an earlier meeting's link must never stand in");
  }
});

test('once the agenda posts, the button carries that meeting\'s own link', () => {
  const [next] = upcoming([past, posted]);
  assert.match(nextMeetingBody(next, 'en'), /class="next-meeting-zoom" href="https:\/\/rcsdk8-net\.zoom\.us\/j\/2"[^>]*>Join with Zoom</);
  assert.match(nextMeetingBody(next, 'es'), /\/j\/2"[^>]*>Unirse por Zoom</);
  assert.match(nextMeetingBody(next, 'es'), /href="\/reuniones\/2027-01-13\/"/);
});

test('a posted agenda without a Zoom link says so', () => {
  const [next] = upcoming([{ ...posted, zoom: null }]);
  assert.match(nextMeetingBody(next, 'en'), /does not list a Zoom link/);
});

test('a special meeting that is not on the adopted calendar still comes first', () => {
  const [next] = upcoming([{ date: '2027-01-05', type: 'Special', zoom: null }]);
  assert.equal(next.date, '2027-01-05');
  assert.equal(next.start, null, 'nothing states its start time, so none is claimed');
  assert.match(nextMeetingBody(next, 'en'), /See the agenda for the start time/);
});

test('an offsite retreat does not give the District Office address', () => {
  const [next] = upcoming([{ date: '2027-01-05', type: 'Retreat (Offsite)', zoom: null }]);
  assert.doesNotMatch(nextMeetingBody(next, 'en'), /Bradford/);
});

test('start times come from the calendar, including a study session at 6:00 PM', () => {
  const list = upcoming([]);
  assert.deepEqual(list.map((m) => [m.date, m.start.displayEn]),
    [['2027-01-13', '7:00 PM'], ['2027-01-20', '7:00 PM'], ['2027-03-31', '6:00 PM']]);
  assert.match(nextMeetingBody(list[2], 'es'), /Miércoles, 31 de marzo, 6:00\u00a0p\.\u00a0m\./);
  assert.match(nextMeetingBody(list[2], 'es'), /Sesión de estudio/);
});

test('nothing scheduled renders nothing', () => {
  assert.equal(renderNextMeeting(upcoming([], '2030-01-01'), () => ''), '');
});

// Runs the shipped client script against stand-in panels at a given moment.
function showAt(iso) {
  const banner = { hidden: false };
  const label = () => ({ dataset: { today: 'Today' }, textContent: 'Next' });
  const panels = ['2027-01-13', '2027-01-20'].map((date, i) => {
    const el = label();
    return { dataset: { date }, hidden: i > 0, parentNode: banner, el, querySelectorAll: () => [el] };
  });
  class FixedDate extends Date { constructor() { super(iso); } }
  vm.runInNewContext(nextMeetingScript().slice('<script>'.length, -'</script>'.length),
    { document: { querySelectorAll: () => panels }, Date: FixedDate });
  return { shown: panels.filter((p) => !p.hidden).map((p) => p.dataset.date), labels: panels.map((p) => p.el.textContent), banner };
}

test('a stale page moves on by itself at midnight Pacific', () => {
  assert.deepEqual(showAt('2027-01-10T20:00:00Z').shown, ['2027-01-13']);
  // 11:30 PM Pacific on meeting day is already the 14th in UTC.
  const during = showAt('2027-01-14T07:30:00Z');
  assert.deepEqual(during.shown, ['2027-01-13']);
  assert.deepEqual(during.labels, ['Today', 'Next']);
  assert.deepEqual(showAt('2027-01-14T08:30:00Z').shown, ['2027-01-20']);
  assert.equal(showAt('2027-01-22T08:30:00Z').banner.hidden, true);
});
