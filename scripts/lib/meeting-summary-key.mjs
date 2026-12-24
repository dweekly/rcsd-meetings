/**
 * The key a meeting's summary is stored under, in data/meeting-summaries.json
 * and data/meeting-summaries-es.json.
 *
 * Almost always the date. When two meetings share one date — a special session
 * before a regular meeting, say — the date cannot identify either, so both are
 * keyed by slug instead.
 *
 * This lives here because more than one generator writes those files, and a
 * second implementation of the rule would quietly write summaries under keys
 * that nothing reads.
 */

/**
 * @param {{date: string, slug: string}} meeting
 * @param {Array<{date: string}>} allMeetings - every meeting, to spot shared dates
 * @returns {string} the storage key
 */
export function getSummaryKey(meeting, allMeetings) {
  const sameDateMeetings = allMeetings.filter(m => m.date === meeting.date);
  if (sameDateMeetings.length > 1) {
    return meeting.slug;
  }
  return meeting.date;
}

/**
 * Read a summary for a meeting, tolerating the older files that keyed some
 * entries by date and others by slug.
 *
 * On a shared date only the slug is trusted. A date key there is left over from
 * before the second meeting was added; it does not say which meeting it
 * describes, and falling back to it would show one meeting's summary on both.
 *
 * @returns {string|undefined}
 */
export function lookupSummary(summaries, meeting, allMeetings) {
  const key = getSummaryKey(meeting, allMeetings);
  if (key === meeting.slug) return summaries[key];
  return summaries[key] ?? summaries[meeting.slug];
}
