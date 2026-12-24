/**
 * Read the text out of a Claude Messages API response.
 *
 * Claude Sonnet 5.6 always thinks, so `content[0]` can be a thinking block with
 * no text in it: select blocks by type, never by position. The API can also
 * return HTTP 200 for a response that must not be used (a refusal, a reply cut
 * off at max_tokens, output that never matched its schema), so `stop_reason` has
 * to be checked before the text is parsed or published.
 */

/** All text blocks joined, or '' when there are none. */
export function textOf(response) {
  return (response.content || [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');
}

/** @returns {string|null} why this response must not be used, or null if it finished normally. */
export function stopProblem(response) {
  if (response.stop_reason === 'end_turn') return null;
  const category = response.stop_details?.category;
  return `unexpected stop_reason "${response.stop_reason}"${category ? ` (${category})` : ''}`;
}

/** The text of a response that finished normally; throws for any other. */
export function finishedText(response) {
  const problem = stopProblem(response);
  if (problem) throw new Error(problem);
  const text = textOf(response).trim();
  if (!text) throw new Error('response has no text');
  return text;
}
