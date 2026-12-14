const test = require('node:test');
const assert = require('node:assert');
const { getQuarterStats, generateQuarterProgressImage } = require('./imageGenerator');

test('quarter stats are internally consistent', () => {
  const stats = getQuarterStats('UTC');
  assert.ok(stats.quarter >= 1 && stats.quarter <= 4);
  assert.strictEqual(stats.quarterLabel, `Q${stats.quarter}`);
  assert.ok(stats.totalDays >= 90 && stats.totalDays <= 92);
  assert.strictEqual(stats.daysPassed + stats.daysRemaining, stats.totalDays);
  assert.ok(Number(stats.percentagePassed) >= 0 && Number(stats.percentagePassed) <= 100);
  assert.ok(stats.weeksPassed >= 0 && stats.weeksRemaining >= 0);
});

test('quarter stats validates timezone', () => {
  assert.throws(() => getQuarterStats('Not/AZone'), { message: 'Invalid timezone' });
});

test('quarter image renders as PNG', async () => {
  const png = await generateQuarterProgressImage('UTC', 800, 500, 0, 0);
  assert.strictEqual(png[0], 0x89, 'Should be PNG');
  assert.ok(png.length > 1000);
});
