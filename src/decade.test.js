const test = require('node:test');
const assert = require('node:assert');
const { getDecadeStats, generateDecadeProgressImage } = require('./imageGenerator');

test('decade stats are internally consistent', () => {
  const stats = getDecadeStats('UTC');
  assert.strictEqual(stats.decadeStart % 10, 0);
  assert.ok(stats.yearIndex >= 1 && stats.yearIndex <= 10);
  assert.ok(stats.totalDays >= 3650 && stats.totalDays <= 3654);
  assert.strictEqual(stats.daysPassed + stats.daysRemaining, stats.totalDays);
  assert.ok(Number(stats.percentagePassed) >= 0 && Number(stats.percentagePassed) <= 100);
  assert.strictEqual(stats.decadeLabel, `${stats.decadeStart}s`);
});

test('decade stats validates timezone', () => {
  assert.throws(() => getDecadeStats('Not/AZone'), { message: 'Invalid timezone' });
});

test('decade image renders as PNG', async () => {
  const png = await generateDecadeProgressImage('UTC', 800, 500, 0, 0);
  assert.strictEqual(png[0], 0x89, 'Should be PNG');
  assert.ok(png.length > 1000);
});
