/**
 * Turn one meeting's entry in data/governance-calendar.json into the topics a page
 * shows: the topic text plus what the Schedule of Agenda Items says about it (whether
 * the Board votes, and how long the presentation runs).
 */

// The Schedule's Note column, in the words families see. A note that is not one of
// these (a guest's name, a clock time) is left off the page rather than shown in
// English on the Spanish one.
const NOTE_LABELS = [
  [/^(?:needs resolution; )?action\b|^must be approved as an action item/i, { en: 'Board vote', es: 'Votación de la Junta' }],
  [/^consent\b/i, { en: 'Consent item', es: 'Punto de consentimiento' }],
  [/^public hearing\b/i, { en: 'Public hearing', es: 'Audiencia pública' }],
  [/^information\b/i, { en: 'Information only, no vote', es: 'Solo información, sin votación' }],
  [/^report\b/i, { en: 'Report', es: 'Reporte' }],
  [/^discussion\b/i, { en: 'Discussion', es: 'Discusión' }],
];

function noteLabel(note, lang) {
  const hit = NOTE_LABELS.find(([pattern]) => pattern.test((note || '').trim()));
  return hit ? hit[1][lang] : null;
}

function durationLabel(duration, lang) {
  const time = (duration || '').match(/(?:\d+\s*hrs?\s*)?\d+\s*min|\d+\s*hrs?/i)?.[0];
  if (!time) return null;
  return lang === 'es' ? `presentación de ${time}` : `${time} presentation`;
}

/**
 * @param {{en: string, es?: string, items?: object[]}} entry
 * @param {'en'|'es'} lang
 * @param {object[]} [background] `topics` from data/planned-topic-background.json
 * @returns {{text: string, details: string[], background: object|null}[]}
 */
export function plannedTopics(entry, lang, background = []) {
  if (!entry?.en) return [];
  // `en` and `es` are the topics joined by "; ", in the same order and number
  // (tests/governance-calendar.test.mjs), so a position identifies a topic in both.
  const english = entry.en.split('; ');
  const shown = (entry[lang] || entry.en).split('; ');
  return shown.map((text, i) => {
    const row = (entry.items || []).find((item) => item.topic === english[i]);
    const details = [noteLabel(row?.note, lang), durationLabel(row?.duration, lang)]
      .filter((label) => label && !text.toLowerCase().includes(label.toLowerCase()));
    const about = background.find((b) => english[i].startsWith(b.topicPrefix)) || null;
    return { text, details, background: about };
  });
}
