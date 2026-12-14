const test = require('node:test');
const assert = require('node:assert');
const { QUOTES, dayOfYear, selectQuote, resolveQuote, MAX_QUOTE_LENGTH } = require('./quotes');
const { generateYearProgressImage } = require('./imageGenerator');

test('quote selection is deterministic for a given day', () => {
  const day = new Date('2026-12-14T12:00:00Z');
  assert.deepStrictEqual(selectQuote('UTC', false, day), selectQuote('UTC', false, day));
  assert.ok(QUOTES.includes(selectQuote('Europe/Zurich', false, day)));
});

test('dayOfYear matches known values', () => {
  assert.strictEqual(dayOfYear('UTC', new Date('2026-01-01T00:00:00Z')), 0);
  assert.strictEqual(dayOfYear('UTC', new Date('2026-12-31T00:00:00Z')), 364);
});

test('custom quote and author override the daily quote', () => {
  const q = resolveQuote({ customQuote: 'Be here now', customAuthor: 'Me', position: 'top' });
  assert.strictEqual(q.text, 'Be here now');
  assert.strictEqual(q.author, 'Me');
  assert.strictEqual(q.position, 'top');
});

test('rejects invalid quote position', () => {
  assert.throws(() => resolveQuote({ position: 'side' }), { message: 'Invalid quote position' });
});

test('rejects quotes longer than the limit', () => {
  assert.throws(() => resolveQuote({ customQuote: 'x'.repeat(MAX_QUOTE_LENGTH + 1) }), /Invalid quote/);
});

test('quote overlay changes the rendered PNG', async () => {
  const plain = await generateYearProgressImage('UTC', 800, 500, 0, 0);
  const quoted = await generateYearProgressImage('UTC', 800, 500, 0, 0, null, resolveQuote({ position: 'top' }));
  assert.ok(quoted.equals(plain) === false, 'quote overlay should change the output');
});
