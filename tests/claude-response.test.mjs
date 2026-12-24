import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finishedText, stopProblem, textOf } from '../scripts/lib/claude-response.mjs';

const thinking = { type: 'thinking', thinking: '', signature: 'x' };
const reply = (stop_reason, content, extra = {}) => ({ stop_reason, content, ...extra });

test('text is found behind a leading thinking block', () => {
  const r = reply('end_turn', [thinking, { type: 'text', text: ' [1' }, { type: 'text', text: ',2] ' }]);
  assert.equal(textOf(r), ' [1,2] ');
  assert.equal(finishedText(r), '[1,2]');
});

test('a response that did not finish is never usable, even with text in it', () => {
  for (const stop of ['refusal', 'max_tokens', 'schema_enforcement_failed']) {
    assert.throws(() => finishedText(reply(stop, [{ type: 'text', text: '{"en":"x"}' }])), new RegExp(stop));
  }
});

test('a refusal names its category', () => {
  assert.match(stopProblem(reply('refusal', [], { stop_details: { category: 'bio' } })), /refusal.*bio/);
});

test('a finished response with no text is an error', () => {
  assert.throws(() => finishedText(reply('end_turn', [thinking])), /no text/);
});
