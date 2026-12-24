/**
 * The "next board meeting" banner on the homepage and the meetings index: when and
 * where the next meeting is, and a Join with Zoom button once there is a link.
 *
 * Every meeting has its own Zoom link, which the district publishes with the agenda.
 * Until then the banner says so. It never falls back to an earlier meeting's link.
 *
 * Pages are rebuilt twice a day, so one can still be served after its meeting is over.
 * The banner therefore carries the next few dates, and nextMeetingScript() shows the
 * first one that has not passed in Pacific time.
 */

import { extractMeetingTimes, parseTimeToken } from './meeting-participation.mjs';
import { escapeHtml } from '../meeting-utils.mjs';

const SIMBLI_LISTING_URL = 'https://simbli.eboardsolutions.com/SB_Meetings/SB_MeetingListing.aspx?S=36030397';
const DATES_CARRIED = 3;

/** '18:00' -> the same shape parseTimeToken() returns. */
function time24ToDisplay(time24) {
  const [h, m] = time24.split(':').map(Number);
  return parseTimeToken(`${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`);
}

/**
 * Meetings on the next few meeting dates, soonest first. Includes meetings with a
 * posted agenda that are not on the adopted calendar (special meetings).
 *
 * @param {object} args
 * @param {object[]} args.meetings `meetings` from data/meetings-data.json
 * @param {object[]} args.calendars parsed data/district-calendar-*.json files
 * @param {object} args.participation loadParticipationContext()
 * @param {string} args.today YYYY-MM-DD, Pacific
 */
export function nextMeetings({ meetings, calendars, participation, today }) {
  const calendarByDate = {};
  for (const cal of calendars) {
    for (const event of cal.events) {
      if (event.type === 'board-meeting') calendarByDate[event.date] = { event, source: cal.boardMeetingsSource };
    }
  }
  const published = meetings.filter((m) => m.date >= today);
  const dates = [...new Set([...Object.keys(calendarByDate).filter((d) => d >= today), ...published.map((m) => m.date)])]
    .sort()
    .slice(0, DATES_CARRIED);

  return dates.flatMap((date) => {
    const onDate = published.filter((m) => m.date === date);
    const calendar = calendarByDate[date];
    return (onDate.length ? onDate : [null]).map((m) => {
      const memo = participation.memosByDate[date];
      const times = extractMeetingTimes(m || { date, type: 'Regular' }, m ? memo : null, participation.announcedIndex);
      // The type-based guess in extractMeetingTimes() is not evidence of a start time.
      // A date on the adopted calendar is: 7:00 PM unless the calendar gives another.
      let start = times.timeSource === 'inferred-type' ? null : times.primaryStart;
      if (!start && calendar) start = time24ToDisplay(calendar.event.startTime || '19:00');
      const type = m?.type || (/study session/i.test(calendar.event.en) ? 'Study Session' : 'Regular');
      return {
        date,
        type,
        start,
        closedStart: times.openSession ? times.closedSession : null,
        offsite: /offsite/i.test(type),
        agendaPosted: Boolean(m),
        zoom: m?.zoom || null,
        pageSlug: m ? (onDate.length > 1 ? m.slug : m.date) : null,
        source: m
          ? { url: m.simbli || SIMBLI_LISTING_URL, checked: memo && memo.mid === m.mid ? memo.scrapedAt?.slice(0, 10) : null }
          : { url: calendar.source?.url || SIMBLI_LISTING_URL, checked: calendar.source?.checked || calendar.source?.retrieved || null },
      };
    });
  });
}

const TEXT = {
  en: {
    eyebrow: 'Next school board meeting',
    today: 'School board meeting today',
    at: ' at ',
    closed: (t) => `Closed session starts at ${t}. The time above is when the public meeting opens.`,
    noTime: 'See the agenda for the start time.',
    place: 'In person: District Office, 750 Bradford St, Redwood City',
    offsite: 'See the agenda for the location.',
    join: 'Join with Zoom',
    pending: 'The Zoom link comes with the agenda, usually about 72 hours before the meeting.',
    noZoom: 'The posted agenda does not list a Zoom link.',
    agenda: 'See the agenda',
    topics: 'See planned topics',
    listing: 'Check the district’s agenda site',
    source: (posted) => (posted ? 'Official agenda on the district’s site' : 'District board calendar'),
    checked: 'checked',
    path: 'meetings',
    types: { Special: 'Special meeting', 'Special Meeting': 'Special meeting', 'Study Session': 'Study session', Workshop: 'Workshop', 'Special (Closed)': 'Special meeting (closed session)', 'Retreat (Offsite)': 'Board retreat' },
  },
  es: {
    eyebrow: 'Próxima reunión de la Junta Escolar',
    today: 'Hoy hay reunión de la Junta Escolar',
    at: ', ',
    closed: (t) => `La sesión cerrada empieza a las ${t}. La hora de arriba es cuando abre la reunión pública.`,
    noTime: 'Consulte la hora de inicio en la agenda.',
    place: 'En persona: Oficina del Distrito, 750 Bradford St, Redwood City',
    offsite: 'Consulte el lugar en la agenda.',
    join: 'Unirse por Zoom',
    pending: 'El enlace de Zoom se publica con la agenda, normalmente unas 72 horas antes de la reunión.',
    noZoom: 'La agenda publicada no incluye un enlace de Zoom.',
    agenda: 'Ver la agenda',
    topics: 'Ver los temas previstos',
    listing: 'Consultar el sitio de agendas del distrito',
    source: (posted) => (posted ? 'Agenda oficial en el sitio del distrito' : 'Calendario de la Junta del distrito'),
    checked: 'consultado el',
    path: 'reuniones',
    types: { Special: 'Reunión especial', 'Special Meeting': 'Reunión especial', 'Study Session': 'Sesión de estudio', Workshop: 'Taller', 'Special (Closed)': 'Reunión especial (sesión cerrada)', 'Retreat (Offsite)': 'Retiro de la Junta' },
  },
};

function longDate(date, lang, options) {
  const text = new Date(`${date}T12:00:00Z`)
    .toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', ...options });
  return text[0].toUpperCase() + text.slice(1);
}

/** One meeting in one language. */
export function nextMeetingBody(meeting, lang) {
  const T = TEXT[lang];
  const display = lang === 'es' ? 'displayEs' : 'displayEn';
  const link = (href, text) => `<a href="${escapeHtml(href)}"${href.startsWith('/') ? '' : ' target="_blank" rel="noopener"'}>${text}</a>`;

  const when = longDate(meeting.date, lang, { weekday: 'long' }) + (meeting.start ? `${T.at}${meeting.start[display].replaceAll(' ', '\u00a0')}` : '');
  const type = T.types[meeting.type];
  const notes = [
    meeting.start ? null : T.noTime,
    meeting.closedStart ? T.closed(meeting.closedStart[display]) : null,
    meeting.offsite ? T.offsite : T.place,
  ].filter(Boolean);

  const zoom = meeting.zoom
    ? `<a class="next-meeting-zoom" href="${escapeHtml(meeting.zoom)}" target="_blank" rel="noopener">${T.join}</a>`
    : `<p class="next-meeting-nolink">${meeting.agendaPosted ? T.noZoom : T.pending}</p>`;
  const links = meeting.agendaPosted
    ? [link(`/${T.path}/${meeting.pageSlug}/`, T.agenda)]
    : [link(`/${T.path}/#upcoming`, T.topics), link(SIMBLI_LISTING_URL, T.listing)];
  const checked = meeting.source.checked ? `, ${T.checked} ${longDate(meeting.source.checked, lang, { year: 'numeric' })}` : '';

  return `<p class="next-meeting-eyebrow" data-today="${T.today}">${T.eyebrow}</p>
      <h2 class="next-meeting-when">${escapeHtml(when)}</h2>
      ${type ? `<p class="next-meeting-type">${type}</p>` : ''}
      <p class="next-meeting-note">${notes.map(escapeHtml).join('<br>')}</p>
      ${zoom}
      <p class="next-meeting-links">${links.join(' · ')}</p>
      <p class="next-meeting-source">${link(meeting.source.url, T.source(meeting.agendaPosted))}${checked}</p>`;
}

/**
 * @param {object[]} meetings from nextMeetings()
 * @param {(meeting: object) => string} renderBody how the page lays out one meeting
 */
export function renderNextMeeting(meetings, renderBody) {
  if (!meetings.length) return '';
  return `<div class="next-meeting">
${meetings.map((m) => `  <section class="next-meeting-panel" data-date="${m.date}"${m.date === meetings[0].date ? '' : ' hidden'}>
      ${renderBody(m)}
  </section>`).join('\n')}
</div>`;
}

export function nextMeetingCSS() {
  return `
  /* ---- NEXT MEETING BANNER ---- */
  .next-meeting {
    background: var(--green-pale);
    border-bottom: 1px solid var(--rule);
  }
  .next-meeting p { margin: 0; }
  .next-meeting .next-meeting-eyebrow {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--green-mid);
  }
  .next-meeting-when {
    font-family: 'Fraunces', Georgia, serif;
    font-size: 1.45rem;
    font-weight: 600;
    line-height: 1.25;
    color: var(--green-deep);
    margin: 0.15rem 0 0.35rem;
  }
  .next-meeting-type { font-weight: 600; }
  .next-meeting-note,
  .next-meeting-nolink { font-size: 0.92rem; line-height: 1.5; }
  .next-meeting .next-meeting-nolink { font-weight: 600; margin-top: 0.5rem; }
  .next-meeting-zoom {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 48px;
    margin: 0.7rem 0 0.2rem;
    padding: 0.6rem 1.6rem;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 1rem;
    font-weight: 600;
    text-decoration: none;
    border-radius: 6px;
    background: var(--green-deep);
    color: #fff;
  }
  .next-meeting-zoom:hover { background: var(--green-mid); color: #fff; }
  .next-meeting-zoom:focus-visible { outline: 3px solid var(--green-deep); outline-offset: 2px; }
  .next-meeting .next-meeting-links { font-size: 0.92rem; margin-top: 0.45rem; }
  .next-meeting .next-meeting-source { font-size: 0.78rem; color: var(--text-secondary); margin-top: 0.3rem; }
  @media (max-width: 640px) {
    .next-meeting-zoom { display: flex; }
  }`;
}

/** Drops meetings whose day has passed in Pacific time, and says when one is today. */
export function nextMeetingScript() {
  return `<script>
(function() {
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });
  var panels = [].slice.call(document.querySelectorAll('.next-meeting-panel'));
  var next = panels.filter(function(p) { return p.dataset.date >= today; })[0];
  panels.forEach(function(p) {
    p.hidden = !next || p.dataset.date !== next.dataset.date;
    if (p.dataset.date === today) {
      [].forEach.call(p.querySelectorAll('[data-today]'), function(el) { el.textContent = el.dataset.today; });
    }
  });
  if (panels.length && !next) panels[0].parentNode.hidden = true;
})();
</script>`;
}
