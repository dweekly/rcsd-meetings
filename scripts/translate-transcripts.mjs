#!/usr/bin/env node
/**
 * Translate meeting transcripts from English to plain Californian Spanish.
 *
 * For each slim transcript, sends all utterances to Claude Sonnet for
 * translation, preserving the exact structure (start, end, speaker).
 * Translated text replaces English text; everything else stays the same.
 *
 * Output: artifacts/transcripts-slim/{date}-es.json (cached locally)
 *       → R2 transcripts/{date}-es.json (when --upload is passed)
 *
 * Usage:
 *   node scripts/translate-transcripts.mjs                    # all untranslated
 *   node scripts/translate-transcripts.mjs --date 2026-02-26  # single meeting
 *   node scripts/translate-transcripts.mjs --force            # retranslate all
 *   node scripts/translate-transcripts.mjs --upload           # generate + upload to R2
 *
 * Requires ANTHROPIC_API_KEY in environment.
 */

import 'dotenv/config';
import Anthropic from '@anthropic-ai/sdk';
import { stopProblem, textOf } from './lib/claude-response.mjs';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';
import { createHash } from 'crypto';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SLIM_DIR = resolve(ROOT, 'artifacts/transcripts-slim');

// Identity of the translation *input*: the EN utterance texts. Stored in each
// ES file as _sourceHash so a changed EN transcript invalidates its
// translation; ES files without the field (pre-July-2026) count as stale.
function sourceHash(en) {
  return createHash('sha256').update(JSON.stringify((en.utterances || []).map(u => u.text))).digest('hex').slice(0, 16);
}

const args = process.argv.slice(2);
const force = args.includes('--force');
const doUpload = args.includes('--upload');
const dateFilter = args.includes('--date') ? args[args.indexOf('--date') + 1] : null;
// Cap per-run refreshes of translations whose EN source changed, so a
// corpus-wide re-transcription (July 2026 Universal-3.5 Pro backfill) spreads
// its translation cost across nightly runs instead of one giant API bill.
// Brand-new meetings are never capped.
const maxRefresh = args.includes('--max-refresh')
  ? parseInt(args[args.indexOf('--max-refresh') + 1], 10)
  : process.env.MAX_REFRESH === 'all'
    ? Infinity
    : process.env.MAX_REFRESH
      ? parseInt(process.env.MAX_REFRESH, 10)
      : 25;

// Per-run API spend ceiling (USD). A healthy incremental run (new meetings
// only) costs under ~$2; the Aug 2026 runaway (see pipeline.yml) burned ~$15
// per run for a month. When tripped, this script STOPS issuing API calls but
// exits 0 and records the trip in the health file — the workflow's final
// "Assert Pipeline Health Guards" step turns it into a red run AFTER
// upload/commit, so already-paid work is preserved (failing the translate
// step itself would discard the run's paid translations: checkout wipes
// artifacts/ next run). Raise via MAX_RUN_COST env for deliberate
// full-corpus drains (e.g. MAX_RUN_COST=150 with MAX_REFRESH=all).
const maxRunCost = process.env.MAX_RUN_COST ? parseFloat(process.env.MAX_RUN_COST) : 10;

// Committed health record read by scripts/check-pipeline-health.mjs in the
// workflow's final assert step. Lives in data/ (committed each run) because
// the runner workspace is wiped between runs.
const HEALTH_PATH = resolve(ROOT, 'data/translation-health.json');
// A drain that is making progress shrinks staleDeferred every run. This many
// consecutive saturated-cap runs with no shrink means completed work is being
// lost (the Aug 2026 failure mode: a poisoned cache re-marked everything
// stale forever) — the assert step fails the run at this threshold.
const STALE_STUCK_THRESHOLD = 4;

const client = new Anthropic();

// claude-sonnet-5-6: $2 in / $10 out per MTok (claude-api skill, model table
// cached 2026-12-10). Thinking tokens are billed, and counted, as output. The
// cost guard is only as accurate as these rates.
const usdCost = (inputTokens, outputTokens) => (inputTokens * 2 + outputTokens * 10) / 1_000_000;

// Live spend across ALL concurrent translateMeeting calls, updated the moment
// each response settles and checked before each API request. The batch-level
// guard in main() alone can't enforce the ceiling: with 10-way concurrency it
// only sees cost after a whole wave settles, so a $10 ceiling could spend
// ~$14–19 in-flight before stopping. This counter bounds overshoot to the
// requests already in flight (~10 sub-batch requests, cents each).
const runSpend = { total: 0 };

/**
 * Validation gate: refuse to write or upload a Spanish transcript whose
 * utterance texts aren't all non-empty strings (and, when enUtteranceCount is
 * given, whose utterance count doesn't match the EN source). Model-format
 * drift once wrote {"i","t"} objects into utterance.text on 22 published
 * files, which the transcript viewer renders as "Error al cargar la
 * transcripción." Throws with the offending indices; never write on failure.
 *
 * Pass enUtteranceCount only when es was built from that exact EN source:
 * historic published translations predate EN re-slims (93 of 163 cached
 * -es.json files have a small count drift vs today's EN) yet render fine,
 * since the viewer never pairs EN/ES rows by index.
 */
function assertValidTranslation(es, enUtteranceCount, label) {
  if (!es || !Array.isArray(es.utterances)) {
    throw new Error(`${label}: missing utterances array`);
  }
  if (enUtteranceCount !== null && es.utterances.length !== enUtteranceCount) {
    throw new Error(`${label}: ${es.utterances.length} utterances but EN source has ${enUtteranceCount}`);
  }
  const bad = [];
  es.utterances.forEach((u, i) => {
    if (typeof u.text !== 'string' || u.text.trim() === '') bad.push(i);
  });
  if (bad.length > 0) {
    const shown = bad.slice(0, 20).join(', ');
    throw new Error(`${label}: non-string or empty text at ${bad.length} indices [${shown}${bad.length > 20 ? ', …' : ''}]`);
  }
}

const SYSTEM_PROMPT = `You are a professional translator specializing in plain, accessible Spanish for California communities. You translate English board meeting transcripts into Spanish.

STYLE GUIDELINES:
- Write at a sixth-grade reading level
- Use natural Californian Spanish — the kind spoken by families in Redwood City
- Prefer common borrowed English terms over formal literary Spanish (e.g., "budget" not "presupuesto general", "email" not "correo electrónico", "staff" is fine)
- Keep it conversational, matching the speaker's register (formal for superintendent, casual for parents)
- District jargon stays in English with natural integration: LCAP, SPSA, SARC, CAASPP, IEP, PBIS, MTSS, TK
- School names stay in English: Roosevelt, Hoover, Adelante Selby, McKinley, etc.
- Personal names stay exactly as-is
- "Board" = "Junta" or "Mesa Directiva", "Superintendent" = "Superintendente", "Trustee" = "Miembro de la Junta"
- "Roll call" = "Pasar lista", "Public comment" = "Comentario público"
- Dollar amounts, dates, and numbers stay in their original format

TASK:
You will receive a JSON array of utterances. Each has an index number "i" and English text "t".
Return a JSON array of objects with the SAME "i" values, each carrying the Spanish translation as "t".
Translate every item separately — never merge or skip items, even one-word utterances.
Return ONLY the JSON array, no markdown fences or explanation.

Example input:
[{"i":0,"t":"Good evening, everyone. Let's call the meeting to order."},{"i":1,"t":"Here."}]

Example output:
[{"i":0,"t":"Buenas noches a todos. Vamos a iniciar la reunión."},{"i":1,"t":"Presente."}]`;

async function translateMeeting(date) {
  const enPath = resolve(SLIM_DIR, `${date}.json`);
  const esPath = resolve(SLIM_DIR, `${date}-es.json`);

  if (!existsSync(enPath)) return null;
  const en = JSON.parse(readFileSync(enPath, 'utf-8'));
  if (!en.utterances || en.utterances.length === 0) return 'empty';
  const enHash = sourceHash(en);
  if (!force && existsSync(esPath)) {
    try {
      if (JSON.parse(readFileSync(esPath, 'utf-8'))._sourceHash === enHash) return 'cached';
    } catch { /* unreadable ES: retranslate */ }
  }

  // Build compact input: just index + text
  const input = en.utterances.map((u, i) => ({ i, t: u.text }));
  const inputJson = JSON.stringify(input);

  // For very long transcripts, split into batches
  const MAX_CHARS = 30000; // Translate in medium-sized batches (~30k chars) to optimize speed and stay within output limits
  const batches = [];
  let currentBatch = [];
  let currentSize = 0;

  for (const item of input) {
    const itemSize = JSON.stringify(item).length;
    if (currentSize + itemSize > MAX_CHARS && currentBatch.length > 0) {
      batches.push(currentBatch);
      currentBatch = [];
      currentSize = 0;
    }
    currentBatch.push(item);
    currentSize += itemSize;
  }
  if (currentBatch.length > 0) batches.push(currentBatch);

  const allTranslations = [];
  let totalInput = 0, totalOutput = 0;
  // Billed spend so far for THIS meeting. Stamped onto any error thrown after
  // tokens were bought (API failure mid-batch, alignment/validation reject) so
  // main() can count discarded-but-paid work toward the run cost guard —
  // otherwise repeated validation failures spend real money while the health
  // record reports $0.
  let billedCost = 0;

  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b];
    const batchJson = JSON.stringify(batch);
    let attempt = 0;
    let translations;
    retry: while (true) {
    attempt++;

    // Enforce the run ceiling per-request, not just per-wave (see runSpend).
    if (runSpend.total >= maxRunCost) {
      const err = new Error(`${date}: stopped mid-meeting — live run spend $${runSpend.total.toFixed(2)} reached MAX_RUN_COST $${maxRunCost.toFixed(2)}`);
      err.billedCost = billedCost;
      err.costGuardStop = true;
      throw err;
    }

    // Use streaming to handle long requests
    let response;
    try {
      const stream = await client.messages.stream({
        model: 'claude-sonnet-5-6',
        // Mechanical translation: Sonnet 5.6 rejects `thinking: disabled`, so
        // `low` effort is how to keep billed reasoning tokens to a minimum.
        output_config: { effort: 'low' },
        max_tokens: 65536,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: batchJson }],
      });
      response = await stream.finalMessage();
    } catch (err) {
      err.billedCost = billedCost; // earlier batches' spend, lost with this meeting
      throw err;
    }
    totalInput += response.usage.input_tokens;
    totalOutput += response.usage.output_tokens;
    billedCost = usdCost(totalInput, totalOutput);
    runSpend.total += usdCost(response.usage.input_tokens, response.usage.output_tokens);

    // A reply cut off at max_tokens still goes through the repair path below.
    // Anything else that did not finish (a refusal) must fail the meeting: the
    // repair path would fill the batch with English and cache it as translated.
    const problem = response.stop_reason === 'max_tokens' ? null : stopProblem(response);
    if (problem) {
      const err = new Error(`${date} batch ${b + 1}/${batches.length}: ${problem}`);
      err.billedCost = billedCost;
      throw err;
    }
    const text = textOf(response);
    try {
      // Extract JSON array from response
      const match = text.match(/\[[\s\S]*\]/);
      if (!match) throw new Error('No JSON array in response');
      translations = JSON.parse(match[0]);
    } catch (err) {
      // Try to repair truncated JSON
      let repaired = text;
      const arrMatch = repaired.match(/\[[\s\S]*/);
      if (arrMatch) {
        repaired = arrMatch[0];
        // Remove trailing incomplete string
        repaired = repaired.replace(/,\s*"[^"]*$/, '');
        if (!repaired.endsWith(']')) repaired += ']';
        try {
          translations = JSON.parse(repaired);
        } catch {
          console.error(`  Batch ${b + 1}/${batches.length} FAILED: ${err.message}`);
          // Fill with original English as fallback
          translations = batch.map(item => item.t);
        }
      } else {
        translations = batch.map(item => item.t);
      }
    }

    // Output is requested in indexed form so alignment never depends on
    // position: each translation is keyed to its input by "i". (The earlier
    // bare-array contract let a model-merged short utterance shift every later
    // translation in the batch — published 2026-06-24-es carried wrong text
    // under right timestamps from utterance 7 on, and mass whole-batch English
    // fallbacks left files 70% untranslated.) A batch only retries when the
    // indexed keys are unusable.
    const byIndex = new Map();
    for (let k = 0; k < translations.length; k++) {
      const val = translations[k];
      if (val !== null && typeof val === 'object' && typeof val.i === 'number') {
        const t = [val.t, val.text, val.translation].find((v) => typeof v === 'string' && v.trim() !== '');
        if (t !== undefined && !byIndex.has(val.i)) byIndex.set(val.i, t);
      } else if (typeof val === 'string' && val.trim() !== '' && translations.length === batch.length) {
        // Legacy bare-string output: positional mapping is safe only when
        // counts match exactly.
        byIndex.set(batch[k].i, val);
      }
    }
    const missing = batch.filter((item) => !byIndex.has(item.i)).length;
    if (missing > 0) {
      console.warn(`  ${date} batch ${b + 1}/${batches.length}: ${missing}/${batch.length} items unmapped (attempt ${attempt})`);
      if (attempt < 2 && missing > batch.length * 0.05) continue retry;
    }
    translations = batch.map((item) => byIndex.get(item.i));
    break retry;
    } // retry loop

    // The model is asked for a bare string array but sometimes echoes the
    // indexed input format ([{"i":N,"t":"…"}]) instead — un-unwrapped, those
    // objects landed in utterance.text and corrupted 22 published -es.json
    // files through May 2026. Unwrap positionally (counts are known equal here).
    // Anything unusable falls back to the English source text.
    {}
    const fallbackIndices = [];
    let indexDrift = 0;
    const cleanTranslations = batch.map((item, idx) => {
      const val = translations[idx];
      if (typeof val === 'string' && val.trim() !== '') return val;
      if (val !== null && typeof val === 'object') {
        if (typeof val.i === 'number' && val.i !== item.i) indexDrift++;
        const t = [val.t, val.text, val.translation].find(v => typeof v === 'string' && v.trim() !== '');
        if (t !== undefined) return t;
      }
      fallbackIndices.push(item.i);
      return item.t;
    });
    if (indexDrift > 0) {
      console.warn(`  ${date} batch ${b + 1}/${batches.length}: echoed indices drifted on ${indexDrift} items (unwrapped positionally)`);
    }
    if (fallbackIndices.length > 0) {
      const shown = fallbackIndices.slice(0, 10).join(', ');
      console.warn(`  ${date} batch ${b + 1}/${batches.length}: fell back to English for ${fallbackIndices.length} utterances at [${shown}${fallbackIndices.length > 10 ? ', …' : ''}]`);
    }

    allTranslations.push(...cleanTranslations);

    if (batches.length > 1) {
      process.stdout.write(`  batch ${b + 1}/${batches.length} `);
    }
  }

  // Build Spanish transcript with same structure
  const es = {
    ...en,
    lang: 'es',
    translatedFrom: 'en',
    _sourceHash: enHash,
    utterances: en.utterances.map((u, i) => ({
      ...u,
      text: allTranslations[i] || u.text,
    })),
  };

  // Alignment guard: numbers survive translation verbatim, so utterances whose
  // digits match the NEXT English utterance instead of their own mean the
  // translation array shifted (model merged/dropped an item and slipped past
  // the count check). Refuse to write a shifted file — error now, retry next run.
  {
    const dig = (t) => ((t || '').match(/\d+/g) || []).join(',');
    let shifted = 0;
    for (let i = 0; i + 1 < en.utterances.length; i++) {
      const ds = dig(allTranslations[i]);
      if (!ds) continue;
      if (ds !== dig(en.utterances[i].text) && ds === dig(en.utterances[i + 1].text)) shifted++;
    }
    if (shifted >= 3) {
      const err = new Error(`${date}-es: translation alignment shift detected (${shifted} shifted digit matches)`);
      err.billedCost = billedCost;
      throw err;
    }
  }

  try {
    assertValidTranslation(es, en.utterances.length, `${date}-es`);
  } catch (err) {
    err.billedCost = billedCost;
    throw err;
  }
  writeFileSync(esPath, JSON.stringify(es));

  const cost = usdCost(totalInput, totalOutput);
  return { utterances: en.utterances.length, inputTokens: totalInput, outputTokens: totalOutput, cost };
}

// ---- Main ----

async function checkAndRestoreTranslation(date) {
  const enPath = resolve(SLIM_DIR, `${date}.json`);
  const esPath = resolve(SLIM_DIR, `${date}-es.json`);

  // Ensure SLIM_DIR exists
  if (!existsSync(SLIM_DIR)) {
    mkdirSync(SLIM_DIR, { recursive: true });
  }

  // 1. Try to restore English slim transcript if missing locally
  if (!existsSync(enPath)) {
    try {
      const url = `https://data.rcsd.info/transcripts/${date}.json?cb=${Date.now()}`; // cache-bust (see above)
      const res = await fetch(url);
      if (res.ok) {
        const text = await res.text();
        const parsed = JSON.parse(text);
        if (parsed.utterances && parsed.utterances.length > 0) {
          writeFileSync(enPath, JSON.stringify(parsed, null, 2));
          console.log(`  [Cache Restore] Restored English slim transcript for ${date} from CDN`);
        }
      }
    } catch (err) {
      console.warn(`  [Cache Restore] Failed to check English CDN cache for ${date}: ${err.message}`);
    }
  }

  // 2. Try to restore Spanish slim transcript if missing locally
  if (!force && !existsSync(esPath)) {
    try {
      const url = `https://data.rcsd.info/transcripts/${date}-es.json?cb=${Date.now()}`; // cache-bust: a stale edge copy resurrects old content and defeats hash caching
      const res = await fetch(url);
      if (res.ok) {
        const text = await res.text();
        const parsed = JSON.parse(text);
        if (parsed.utterances && parsed.utterances.length > 0) {
          // Gate the restore: a corrupt published file must not re-seed the
          // local cache. Count is not checked (see assertValidTranslation).
          assertValidTranslation(parsed, null, `${date}-es (CDN restore)`);
          writeFileSync(esPath, JSON.stringify(parsed, null, 2));
          console.log(`  [Cache Restore] Restored Spanish slim transcript for ${date} from CDN`);
          // no early return: fall through to the hash check below, so a
          // restored translation of a since-changed EN source reads as stale
        }
      }
    } catch (err) {
      console.warn(`  [Cache Restore] Failed to check Spanish CDN cache for ${date}: ${err.message}`);
    }
  }

  if (force || !existsSync(esPath)) return false;
  try {
    const en = JSON.parse(readFileSync(enPath, 'utf-8'));
    const es = JSON.parse(readFileSync(esPath, 'utf-8'));
    return es._sourceHash === sourceHash(en) ? 'cached' : 'stale';
  } catch {
    return 'stale';
  }
}

async function main() {
  // Transcript keys that should have translations: board dates (meetings-data.json) plus
  // committee transcriptKeys (<id>-<date>) from data/committees/*.json. Keys feed straight
  // into translateMeeting() since it builds <key>.json / <key>-es.json paths.
  let dbDates = [];
  try {
    const dataPath = resolve(ROOT, 'data/meetings-data.json');
    if (existsSync(dataPath)) {
      const data = JSON.parse(readFileSync(dataPath, 'utf-8'));
      dbDates = (data.meetings || data)
        .filter(m => m.youtube && m.hasTranscript)
        .map(m => m.date);
    }
  } catch (err) {
    console.warn(`  [Cache Restore] Failed to read meetings-data.json: ${err.message}`);
  }

  const committeesDir = resolve(ROOT, 'data/committees');
  if (existsSync(committeesDir)) {
    for (const file of readdirSync(committeesDir).filter(f => f.endsWith('.json'))) {
      try {
        const c = JSON.parse(readFileSync(resolve(committeesDir, file), 'utf-8'));
        for (const m of c.meetings || []) {
          if (m.youtube && m.hasTranscript && m.transcriptKey) dbDates.push(m.transcriptKey);
        }
      } catch { /* skip unreadable committee file */ }
    }
  }

  // Match board keys (2026-04-30.json) and committee keys (cboc-2026-04-30.json), excluding -es.
  const localFiles = existsSync(SLIM_DIR)
    ? readdirSync(SLIM_DIR)
        .filter(f => f.match(/^(?:[a-z][a-z0-9-]*-)?\d{4}-\d{2}-\d{2}\.json$/) && !f.includes('-es'))
        .map(f => f.replace('.json', ''))
    : [];

  const files = Array.from(new Set([...dbDates, ...localFiles])).sort();

  const toProcess = dateFilter ? files.filter(d => d === dateFilter) : files;
  let translated = 0, cached = 0, errors = 0;
  let totalCost = 0;

  // Filter to uncached; stale refreshes (EN source changed under an existing
  // translation) are capped per run via --max-refresh.
  const needsWork = [];
  let staleQueued = 0;
  let staleDeferred = 0;
  for (const date of toProcess) {
    const state = await checkAndRestoreTranslation(date);
    if (state === 'cached') {
      cached++;
      continue;
    }
    const enPath = resolve(SLIM_DIR, `${date}.json`);
    if (!existsSync(enPath)) continue;
    if (state === 'stale') {
      if (staleQueued >= maxRefresh) {
        staleDeferred++;
        continue;
      }
      staleQueued++;
    }
    needsWork.push(date);
  }

  console.log(`${needsWork.length} to translate (${staleQueued} stale refreshes queued, ${staleDeferred} deferred to later runs, ${cached} cached, ${toProcess.length} total)`);

  // Process in parallel batches of CONCURRENCY
  const CONCURRENCY = 10;
  let guardTripped = false;
  for (let i = 0; i < needsWork.length; i += CONCURRENCY) {
    if (totalCost >= maxRunCost) {
      guardTripped = true;
      console.error(`COST GUARD: $${totalCost.toFixed(2)} spent >= MAX_RUN_COST $${maxRunCost.toFixed(2)} — stopping API calls (${needsWork.length - i} meetings left undone). Completed work will still upload; the workflow's assert step will flag this run.`);
      break;
    }
    const batch = needsWork.slice(i, i + CONCURRENCY);
    const results = await Promise.allSettled(batch.map(date => translateMeeting(date)));

    for (let j = 0; j < results.length; j++) {
      const r = results[j];
      const date = batch[j];
      if (r.status === 'rejected') {
        console.error(`${date}: ERROR ${r.reason?.message || r.reason}`);
        errors++;
        // Discarded work was still billed — count it toward the cost guard.
        totalCost += r.reason?.billedCost || 0;
        // A mid-meeting per-request guard stop means the ceiling was hit
        // while work was in flight — flag it for the health assert.
        if (r.reason?.costGuardStop) guardTripped = true;
        continue;
      }
      const result = r.value;
      if (result === 'cached') { cached++; continue; }
      if (result === null || result === 'empty') continue;
      if (typeof result === 'object') {
        translated++;
        totalCost += result.cost;
        console.log(`${date}: ${result.utterances} utt ($${result.cost.toFixed(3)})`);
      }
    }
    console.log(`  [${Math.min(i + CONCURRENCY, needsWork.length)}/${needsWork.length}] $${totalCost.toFixed(2)} so far`);
  }
  // Re-check after the loop: the pre-batch check can't see a ceiling crossed
  // by the final batch, and the health assert must still flag that overrun.
  if (!guardTripped && totalCost >= maxRunCost) {
    guardTripped = true;
    console.error(`COST GUARD: run total $${totalCost.toFixed(2)} reached MAX_RUN_COST $${maxRunCost.toFixed(2)} (crossed during the final batch). The workflow's assert step will flag this run.`);
  }

  console.log(`\nDone: ${translated} translated, ${cached} cached, ${errors} errors`);
  console.log(`Total cost: $${totalCost.toFixed(2)}`);

  // Update the committed health record (skip single-date invocations, whose
  // partial counts would corrupt the stuck-drain comparison).
  if (!dateFilter) {
    let prev = {};
    try { prev = JSON.parse(readFileSync(HEALTH_PATH, 'utf-8')); } catch { /* first run */ }
    // Saturated cap + backlog not shrinking + work "completing" = completed
    // work is being lost. Deliberate uncapped drains (maxRefresh=Infinity)
    // never saturate, so they reset the counter via the healthy branch.
    const saturated = Number.isFinite(maxRefresh) && staleQueued >= maxRefresh;
    const prevDeferred = prev.lastRun?.staleDeferred;
    const stuck = saturated && translated > 0
      && typeof prevDeferred === 'number' && staleDeferred >= prevDeferred;
    const staleStuckRuns = stuck ? (prev.staleStuckRuns || 0) + 1 : 0;
    writeFileSync(HEALTH_PATH, JSON.stringify({
      _metadata: {
        source: 'scripts/translate-transcripts.mjs',
        note: `Per-run translation health, asserted by scripts/check-pipeline-health.mjs after deploy. staleStuckRuns counts consecutive saturated-cap runs where staleDeferred did not shrink (threshold ${STALE_STUCK_THRESHOLD}).`,
      },
      lastRun: {
        generatedAt: new Date().toISOString(),
        translated, cached, errors, staleQueued, staleDeferred,
        totalCost: Number(totalCost.toFixed(2)),
        maxRunCost, guardTripped,
      },
      staleStuckRuns,
      staleStuckThreshold: STALE_STUCK_THRESHOLD,
    }, null, 2) + '\n');
    if (stuck) console.warn(`Stale backlog not draining: ${staleStuckRuns} consecutive saturated runs without shrink (threshold ${STALE_STUCK_THRESHOLD}).`);
  }

  // Upload if requested
  if (doUpload) {
    let uploaded = 0;
    for (const date of toProcess) {
      const esPath = resolve(SLIM_DIR, `${date}-es.json`);
      if (!existsSync(esPath)) continue;
      // Never publish a corrupt file, even from a stale cache.
      try {
        assertValidTranslation(JSON.parse(readFileSync(esPath, 'utf-8')), null, `${date}-es (upload)`);
      } catch (err) {
        console.error(`  Upload BLOCKED for ${date}: ${err.message}`);
        errors++;
        continue;
      }
      try {
        execFileSync('npx', [
          'wrangler', 'r2', 'object', 'put',
          `rcsd-meetings/transcripts/${date}-es.json`,
          '--file', esPath,
          '--content-type', 'application/json',
          '--remote',
        ], { cwd: ROOT, timeout: 30000 });
        uploaded++;
      } catch (err) {
        console.error(`  Upload failed for ${date}: ${err.message}`);
      }
    }
    console.log(`Uploaded ${uploaded} Spanish transcripts to R2`);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
