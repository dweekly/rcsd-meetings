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
 * When did this source stop being verified, and when was it last read? Carried
 * in lastRun.unverified for every source that was blocked OR failed, and
 * cleared only by a successful read. Tracking failures too matters: a timeout
 * between two challenges must not restart the grace clock, or a source could
 * stay unchecked forever while the guard stays green.
 *
 * @param {string} id       observation id, e.g. "principal:kennedy"
 * @param {object} prior    the previous data/freshness.json (may be {})
 * @param {string} probedAt this run's ISO timestamp
 * @returns {{since: string, lastVerifiedAt: string|null}} null = date unknown
 */
export function unverifiedState(id, prior, probedAt) {
  const carried = prior.lastRun?.unverified?.[id]
    ?? (prior.lastRun?.blocked ?? []).find(b => b.id === id);
  const readLastRun = (prior.observations ?? []).some(o => o.id === id);
  return {
    since: readLastRun ? probedAt : (carried?.since ?? probedAt),
    lastVerifiedAt: readLastRun ? (prior.lastRun?.probedAt ?? null) : (carried?.lastVerifiedAt ?? null),
  };
}

/**
 * A person can open a blocked page in a normal browser and record what it says in
 * data/manual-fact-checks.json. That counts for as long as the grace period does:
 * past it, the fact is as unverified as if nobody had looked.
 *
 * @param {object} b        a lastRun.blocked entry
 * @param {object[]} checks `checks` from data/manual-fact-checks.json
 * @param {number} now      epoch milliseconds
 * @returns {object|null}   the newest check of the same page still in force
 */
export function currentManualCheck(b, checks, now) {
  return checks
    .filter((c) => {
      const at = Date.parse(c.checkedAt);
      // An unparseable or future date must not count: it would never expire.
      return c.id === b.id && c.source === b.source && at <= now
        && now - at <= BLOCKED_GRACE_DAYS * 24 * 60 * 60 * 1000;
    })
    .sort((x, y) => Date.parse(y.checkedAt) - Date.parse(x.checkedAt))[0] ?? null;
}

/** This run's lastRun.blocked entry for one source. */
export function blockedEntry(id, source, prior, probedAt) {
  return { id, source, ...unverifiedState(id, prior, probedAt) };
}
