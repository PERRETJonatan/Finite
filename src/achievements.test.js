const test = require('node:test');
const assert = require('node:assert');
const { buildAchievements, parseCustomAchievements, MAX_LABEL_LENGTH } = require('./achievements');
const { generateLifeWeeksImage } = require('./imageGenerator');

const NOW = new Date('2026-12-14T00:00:00Z');

test('auto milestones are deterministic for a fixed now', () => {
  const result = buildAchievements('1990-05-15', 'UTC', 80, [], NOW);
  assert.strictEqual(result.daysLived, 13362);
  assert.strictEqual(result.weeksLived, 1908);
  assert.strictEqual(result.yearsCompleted, 36);

  const labels = result.achievements.map((a) => a.label);
  assert.ok(labels.includes('13000 days lived'));
  assert.ok(labels.includes('1900 weeks lived'));
  assert.ok(labels.includes('36 years completed'));

  // 13000 days lands Dec 2025, 36 years May 2026, 1900 weeks Oct 2026 — chronological
  assert.deepStrictEqual(result.top3.map((a) => a.label), [
    '13000 days lived',
    '36 years completed',
    '1900 weeks lived'
  ]);
});

test('halfway milestone only when past half of maxAge', () => {
  const result = buildAchievements('1990-05-15', 'UTC', 70, [], NOW);
  assert.ok(result.achievements.some((a) => a.label === 'Halfway to 70'));
  const result80 = buildAchievements('1990-05-15', 'UTC', 80, [], NOW);
  assert.ok(!result80.achievements.some((a) => a.label.startsWith('Halfway')));
});

test('custom achievements merge and sort chronologically', () => {
  const custom = parseCustomAchievements('2026-06-01:Wedding,2026-11-01:Retirement');
  assert.strictEqual(custom.length, 2);
  const result = buildAchievements('1990-05-15', 'UTC', 80, custom, NOW);
  assert.ok(result.achievements.some((a) => a.label === 'Wedding'));
  assert.deepStrictEqual(result.top3.map((a) => a.label).slice(-2), ['1900 weeks lived', 'Retirement']);
});

test('parseCustomAchievements handles true/false and rejects bad input', () => {
  assert.deepStrictEqual(parseCustomAchievements('true'), []);
  assert.deepStrictEqual(parseCustomAchievements('false'), []);
  assert.throws(() => parseCustomAchievements('2026-06-1:Wedding'), /Invalid achievement date/);
  assert.throws(() => parseCustomAchievements('2026-06-01:'), /Invalid achievement label/);
  assert.throws(() => parseCustomAchievements(`2026-06-01:${'x'.repeat(MAX_LABEL_LENGTH + 1)}`), /Invalid achievement label/);
});

test('rejects invalid birthdate and timezone', () => {
  assert.throws(() => buildAchievements('banana', 'UTC', 80, [], NOW), /Invalid birthdate/);
  assert.throws(() => buildAchievements('1990-05-15', 'Not/AZone', 80, [], NOW), /Invalid timezone/);
});

test('achievements change the rendered PNG', async () => {
  const plain = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0);
  const withAchievements = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0, null, null, 'png', null, null, null, buildAchievements('1990-05-15', 'UTC', 80, [], NOW).achievements);
  assert.ok(!withAchievements.equals(plain), 'achievements should change the output');
});
