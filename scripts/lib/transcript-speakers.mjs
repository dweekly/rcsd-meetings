/**
 * Which speaker names may be attached to a slim transcript, and keeping the
 * Spanish copy's names in step with the English one.
 *
 * Speaker labels (A, B, C…) mean something only within the transcription that
 * produced them. When a recording is re-transcribed, the names extracted from
 * the old transcript would land on the wrong people under the new labels, so a
 * name map is used only while its transcriptHash matches the raw transcript on
 * disk. Until extract-chapter-markers.mjs catches up, the page shows letters.
 */

import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

const hash16 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);

/** Identity of a raw transcript file, as extract-chapter-markers.mjs records it. */
export const rawTranscriptHash = (raw) => hash16(raw);

/** Identity of a translation's input: the EN utterance texts (`_sourceHash` in ES files). */
export const sourceHash = (en) => hash16(JSON.stringify((en.utterances || []).map((u) => u.text)));

/**
 * Speaker names for a meeting, or {} when they were extracted from a different
 * transcription than `raw`.
 */
export function speakersFor(cacheDir, { slug, date }, raw) {
  const file = [slug, date].filter(Boolean).map((k) => resolve(cacheDir, `${k}.json`)).find((p) => existsSync(p));
  if (!file) return {};
  try {
    const cache = JSON.parse(readFileSync(file, 'utf-8'));
    return cache.transcriptHash === rawTranscriptHash(raw) ? cache.result?.speakers || {} : {};
  } catch {
    return {};
  }
}

/**
 * The ES transcript with the EN one's speaker names, or null if nothing should
 * change. A translation of an older EN text keeps its own names: they belong
 * to the labels it still carries.
 */
export function withSyncedSpeakers(es, en) {
  if (es._sourceHash !== sourceHash(en)) return null;
  if (JSON.stringify(es.speakers || {}) === JSON.stringify(en.speakers || {})) return null;
  return { ...es, speakers: en.speakers || {} };
}
