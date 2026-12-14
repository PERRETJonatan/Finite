const test = require('node:test');
const assert = require('node:assert');
const { parseHighlights, CATEGORY_COLORS, DEFAULT_CATEGORY } = require('./highlights');
const { generateLifeWeeksImage } = require('./imageGenerator');

test('bare highlight dates use the default category', () => {
  const highlights = parseHighlights('2020-03-15');
  assert.strictEqual(highlights.length, 1);
  assert.strictEqual(highlights[0].category, DEFAULT_CATEGORY);
  assert.strictEqual(highlights[0].color, CATEGORY_COLORS.green);
});

test('categories map to colors', () => {
  const highlights = parseHighlights('2020-03-15:green,2022-06-20:gold,2024-01-01:sad');
  assert.strictEqual(highlights[0].color, CATEGORY_COLORS.happy);
  assert.strictEqual(highlights[1].color, CATEGORY_COLORS.milestone);
  assert.strictEqual(highlights[2].color, CATEGORY_COLORS.red);
});

test('empty input yields empty array', () => {
  assert.deepStrictEqual(parseHighlights(undefined), []);
  assert.deepStrictEqual(parseHighlights(''), []);
});

test('rejects invalid category', () => {
  assert.throws(() => parseHighlights('2020-03-15:purple'), /Invalid highlight category/);
});

test('rejects invalid date', () => {
  assert.throws(() => parseHighlights('2020-3-15'), /Invalid highlight date/);
});

test('highlights change the rendered PNG', async () => {
  const plain = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0);
  const highlighted = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0, null, null, 'png', null, null, parseHighlights('2020-03-15:green'));
  assert.ok(!highlighted.equals(plain), 'highlights should change the output');
});
