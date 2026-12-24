/** Compare two copies of the district's policy catalog. */

/** Exit code for "the check worked, and the portal has changes". */
export const CHANGES_FOUND_EXIT = 3;

const keyOf = (policy) => `${policy.code}-${policy.type}`;

/** Simbli issues a new revision id whenever a policy's text changes. */
export function isSameRevision(a, b) {
  return ['revid', 'title', 'lastRevised'].every((field) => a[field] === b[field]);
}

export function diffPolicyCatalogs(saved, current) {
  // A portal error that returns an empty list must not read as "all withdrawn".
  if (!current.length) throw new Error('The portal returned an empty policy catalog.');
  const savedByKey = new Map(saved.map((policy) => [keyOf(policy), policy]));
  const currentKeys = new Set(current.map(keyOf));
  return {
    added: current.filter((policy) => !savedByKey.has(keyOf(policy))),
    revised: current.filter((policy) => savedByKey.has(keyOf(policy)) && !isSameRevision(savedByKey.get(keyOf(policy)), policy)),
    withdrawn: saved.filter((policy) => !currentKeys.has(keyOf(policy))),
  };
}

export function formatCatalogDiff({ added, revised, withdrawn }, savedAt) {
  const since = savedAt ? ` since the copy saved ${savedAt.slice(0, 10)}` : '';
  if (!added.length && !revised.length && !withdrawn.length) return `No policy changes${since}.`;
  const lines = [`Policy changes${since}: ${added.length} added, ${revised.length} revised, ${withdrawn.length} withdrawn.`];
  for (const [label, policies] of [['Added', added], ['Revised', revised], ['Withdrawn', withdrawn]]) {
    if (!policies.length) continue;
    lines.push('', `${label}:`, ...policies.map((policy) => `- ${policy.code} ${policy.type}: ${policy.title} (${policy.lastRevised || 'no date'})`));
  }
  return lines.join('\n');
}
