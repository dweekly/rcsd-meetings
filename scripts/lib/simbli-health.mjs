/**
 * Simbli (the district's board-agenda portal) sits behind Imperva Incapsula.
 * When Imperva answers with its block page instead of the meeting listing, the
 * scraper cannot ingest anything, but that is not a reason to stop the rest of
 * the pipeline from building and deploying the agendas we already have. So a
 * block is recorded here as its own state, the pipeline carries on, and
 * check-pipeline-health.mjs fails the run once the block has lasted
 * SIMBLI_BLOCKED_GRACE_DAYS. We do not try to get past the block.
 *
 * Record: data/simbli-health.json
 *   { blockedSince: ISO|null, lastSuccessAt: ISO|null, lastCheckedAt: ISO, lastError: string|null }
 */

/** Exit status scrape-simbli-agendas.mjs uses for "blocked by bot protection" (EX_TEMPFAIL). */
export const SIMBLI_BLOCKED_EXIT = 75;

/**
 * The board posts an agenda a few days before each meeting and meets roughly
 * twice a month, so a week without being able to read Simbli can mean a
 * meeting goes unpublished. Past this, the run goes red.
 */
export const SIMBLI_BLOCKED_GRACE_DAYS = 7;

/**
 * True when page HTML is Imperva's block page rather than Simbli. Keyed on the
 * incident message only: a normal Simbli page also loads a script from
 * /_Incapsula_Resource, so that path alone proves nothing, and treating it as
 * a block would turn a real scraper break into a week of green runs.
 */
export function isIncapsulaBlock(html) {
  return /Incapsula incident ID/i.test(html ?? '');
}

/**
 * Combine two records written by overlapping runs (a rebase conflict): apply
 * this run's outcome on top of upstream's history, so a success clears the
 * streak and a continued block keeps its real start date.
 */
export function mergeSimbliHealth(upstream, mine) {
  const outcome = mine?.blockedSince ? 'blocked' : 'ok';
  return nextSimbliHealth(upstream, outcome, mine.lastCheckedAt, mine.lastError);
}

/** The next health record after a run's discovery outcome ('ok' | 'blocked'). */
export function nextSimbliHealth(prior, outcome, now, error = null) {
  const p = prior ?? {};
  if (outcome === 'ok') {
    return { blockedSince: null, lastSuccessAt: now, lastCheckedAt: now, lastError: null };
  }
  return {
    blockedSince: p.blockedSince ?? now,
    lastSuccessAt: p.lastSuccessAt ?? null,
    lastCheckedAt: now,
    lastError: error,
  };
}
