/**
 * Simbli bot-protection block: recognised, recorded, tolerated for
 * SIMBLI_BLOCKED_GRACE_DAYS, then fatal. Guard tests run the real
 * check-pipeline-health.mjs against a throwaway root.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isIncapsulaBlock, nextSimbliHealth, SIMBLI_BLOCKED_GRACE_DAYS, SIMBLI_BLOCKED_EXIT,
} from '../scripts/lib/simbli-health.mjs';

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function runGuard(simbliHealth) {
  const root = mkdtempSync(resolve(tmpdir(), 'rcsd-simbli-guard-'));
  mkdirSync(resolve(root, 'scripts/lib'), { recursive: true });
  mkdirSync(resolve(root, 'data'), { recursive: true });
  for (const f of ['scripts/check-pipeline-health.mjs', 'scripts/lib/audio-retirement.mjs', 'scripts/lib/simbli-health.mjs']) {
    copyFileSync(resolve(REPO, f), resolve(root, f));
  }
  if (simbliHealth) writeFileSync(resolve(root, 'data/simbli-health.json'), JSON.stringify(simbliHealth));
  const r = spawnSync('node', [resolve(root, 'scripts/check-pipeline-health.mjs')], { cwd: root, encoding: 'utf-8' });
  return { code: r.status, out: r.stdout + r.stderr };
}

const daysAgo = (n) => new Date(Date.now() - n * 86_400_000).toISOString();

// The body Simbli served the runner on 2026-12-03, identifying values elided.
const BLOCK_PAGE = `<html style="height:100%"><head><META NAME="ROBOTS" CONTENT="NOINDEX, NOFOLLOW">
<script src="/x" async></script></head><body style="margin:0px;height:100%">
<iframe id="main-iframe" src="/_Incapsula_Resource?SWUDNSAI=31&incident_id=0-0" frameborder=0>
Request unsuccessful. Incapsula incident ID: 0-0</iframe></body></html>`;

test('the Imperva block page is recognised, and a real listing is not', () => {
  assert.equal(isIncapsulaBlock(BLOCK_PAGE), true);
  assert.equal(isIncapsulaBlock('<table><tr><td><a onclick="ViewMeeting(\'x\',\'77702\')">Regular</a></td></tr></table>'), false);
  assert.equal(isIncapsulaBlock(''), false);
  assert.equal(isIncapsulaBlock(undefined), false);
});

test('a block keeps the date it began; a successful read clears it', () => {
  const t0 = '2026-12-01T06:15:00Z', t1 = '2026-12-02T06:15:00Z', t2 = '2026-12-03T06:15:00Z';
  const ok = nextSimbliHealth(null, 'ok', t0);
  const b1 = nextSimbliHealth(ok, 'blocked', t1, 'blocked');
  const b2 = nextSimbliHealth(b1, 'blocked', t2, 'blocked');
  assert.deepEqual([b2.blockedSince, b2.lastSuccessAt], [t1, t0]);
  const back = nextSimbliHealth(b2, 'ok', t2);
  assert.equal(back.blockedSince, null);
});

test('the blocked exit status is distinct from an ordinary failure', () => {
  assert.notEqual(SIMBLI_BLOCKED_EXIT, 1);
  assert.notEqual(SIMBLI_BLOCKED_EXIT, 0);
});

test('guard warns but passes while Simbli has been blocked less than the grace period', () => {
  const r = runGuard({ blockedSince: daysAgo(2), lastSuccessAt: daysAgo(3), lastCheckedAt: daysAgo(0), lastError: 'blocked' });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /WARNING .*Simbli blocked by bot protection/);
});

test('guard fails once Simbli has been blocked past the grace period', () => {
  const r = runGuard({ blockedSince: daysAgo(SIMBLI_BLOCKED_GRACE_DAYS + 1), lastSuccessAt: null, lastCheckedAt: daysAgo(0), lastError: 'blocked' });
  assert.equal(r.code, 1);
  assert.match(r.out, /Simbli blocked .*last successful read unknown.*Over the 7-day limit/s);
});

test('guard fails on an unparseable block date rather than passing', () => {
  const r = runGuard({ blockedSince: 'garbage', lastSuccessAt: null, lastCheckedAt: daysAgo(0), lastError: 'x' });
  assert.equal(r.code, 1);
});

test('a healthy or absent Simbli record does not affect the guard', () => {
  assert.equal(runGuard({ blockedSince: null, lastSuccessAt: daysAgo(0), lastCheckedAt: daysAgo(0), lastError: null }).code, 0);
  const absent = runGuard(null);
  assert.equal(absent.code, 0);
  assert.match(absent.out, /No Simbli health record/);
});
