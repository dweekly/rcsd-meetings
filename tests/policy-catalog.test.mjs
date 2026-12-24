import assert from 'node:assert/strict';
import test from 'node:test';
import { diffPolicyCatalogs, formatCatalogDiff } from '../scripts/lib/policy-catalog.mjs';

const policy = (code, revid = 'r1', extra = {}) => ({ code, type: 'BP', title: `Title ${code}`, lastRevised: '05/13/2026', revid, ...extra });

test('identical catalogs have no changes', () => {
  const diff = diffPolicyCatalogs([policy('0100')], [policy('0100')]);
  assert.deepEqual(diff, { added: [], revised: [], withdrawn: [] });
  assert.equal(formatCatalogDiff(diff, '2026-12-24T10:50:28.320Z'), 'No policy changes since the copy saved 2026-12-24.');
});

test('finds added, revised and withdrawn policies', () => {
  const diff = diffPolicyCatalogs(
    [policy('0100'), policy('0200'), policy('0300')],
    [policy('0100', 'r2'), policy('0200'), policy('0400')],
  );
  assert.deepEqual(diff.added.map((p) => p.code), ['0400']);
  assert.deepEqual(diff.revised.map((p) => p.code), ['0100']);
  assert.deepEqual(diff.withdrawn.map((p) => p.code), ['0300']);
  assert.match(formatCatalogDiff(diff), /1 added, 1 revised, 1 withdrawn/);
});

test('a policy and a regulation with the same code are separate', () => {
  const diff = diffPolicyCatalogs([policy('0100')], [policy('0100'), policy('0100', 'r1', { type: 'AR' })]);
  assert.deepEqual(diff.added.map((p) => p.type), ['AR']);
  assert.equal(diff.revised.length, 0);
});

test('an empty catalog is an error, not a mass withdrawal', () => {
  assert.throws(() => diffPolicyCatalogs([policy('0100')], []), /empty/);
});
