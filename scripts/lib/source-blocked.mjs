/**
 * A source that answers with a bot-protection challenge has neither confirmed
 * nor contradicted anything. It is recorded as BLOCKED, distinct from a probe
 * failure (404, changed markup, network error), so the freshness guard can say
 * "unverified since <date>" for a while instead of turning every run red over
 * a wall the district put up and we cannot honestly get through.
 *
 * Shared by scripts/verify-live-facts.mjs (writes lastRun.blocked) and
 * scripts/check-freshness.mjs (decides advisory vs. failure).
 */

/**
 * Days a source may stay blocked before the guard fails the run. Principals
 * change on a school-year boundary, rarely mid-year; two weeks unverified is a
 * tolerable gap, and the red run after it is the prompt to get the probe
 * allowlisted rather than live with an unchecked fact.
 */
export const BLOCKED_GRACE_DAYS = 14;

/**
 * True when a response is a bot-protection challenge rather than the page.
 * Cloudflare marks its managed/JS challenges with `cf-mitigated: challenge`
 * (observed on every *.rcsdk8.net school host from 2026-12-02).
 */
export function isBotChallenge(status, headers) {
  const get = (k) => (typeof headers?.get === 'function' ? headers.get(k) : headers?.[k]);
  return (status === 403 || status === 503) && /challenge/i.test(get('cf-mitigated') ?? '');
}

/**
 * Build this run's lastRun.blocked entry for one source, carrying forward when
 * the block began and when the source was last read successfully.
 *
 * @param {string} id       observation id, e.g. "principal:kennedy"
 * @param {string} source   URL that served the challenge
 * @param {object} prior    the previous data/freshness.json (may be {})
 * @param {string} probedAt this run's ISO timestamp
 */
export function blockedEntry(id, source, prior, probedAt) {
  const before = (prior.lastRun?.blocked ?? []).find(b => b.id === id);
  const hadObservation = (prior.observations ?? []).some(o => o.id === id);
  return {
    id,
    source,
    since: before?.since ?? probedAt,
    // Null means no record of it ever having been read.
    lastVerifiedAt: hadObservation ? (prior.lastRun?.probedAt ?? null) : (before?.lastVerifiedAt ?? null),
  };
}
