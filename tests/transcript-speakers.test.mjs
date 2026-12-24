import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rawTranscriptHash, sourceHash, speakersFor, withSyncedSpeakers } from '../scripts/lib/transcript-speakers.mjs';

const names = { A: { name: 'Mike Wells' } };

function cacheWith(file, transcriptHash) {
  const dir = mkdtempSync(join(tmpdir(), 'markers-'));
  writeFileSync(join(dir, file), JSON.stringify({ transcriptHash, result: { speakers: names } }));
  return dir;
}

test('names are used while they match the transcript they came from', () => {
  const dir = cacheWith('2026-02-11-regular.json', rawTranscriptHash('raw'));
  assert.deepEqual(speakersFor(dir, { slug: '2026-02-11-regular', date: '2026-02-11' }, 'raw'), names);
});

test('names from an earlier transcription are not put on new labels', () => {
  const dir = cacheWith('2026-02-11-regular.json', rawTranscriptHash('raw'));
  assert.deepEqual(speakersFor(dir, { slug: '2026-02-11-regular', date: '2026-02-11' }, 're-transcribed'), {});
});

test('date-named cache files still work; a missing one means no names', () => {
  const dir = cacheWith('2026-02-11.json', rawTranscriptHash('raw'));
  assert.deepEqual(speakersFor(dir, { slug: '2026-02-11-regular', date: '2026-02-11' }, 'raw'), names);
  assert.deepEqual(speakersFor(dir, { slug: 'x', date: 'y' }, 'raw'), {});
});

test('a current translation takes the English names and keeps its text', () => {
  const en = { speakers: names, utterances: [{ speaker: 'A', text: 'Here.' }] };
  const es = { speakers: {}, _sourceHash: sourceHash(en), utterances: [{ speaker: 'A', text: 'Presente.' }] };
  assert.deepEqual(withSyncedSpeakers(es, en), { ...es, speakers: names });
  assert.equal(withSyncedSpeakers({ ...es, speakers: names }, en), null);
});

test('a translation of older English text keeps the names of its own labels', () => {
  const en = { speakers: names, utterances: [{ speaker: 'A', text: 'New wording.' }] };
  const es = { speakers: { A: { name: 'David Li' } }, _sourceHash: 'older', utterances: [] };
  assert.equal(withSyncedSpeakers(es, en), null);
});
