const test = require('node:test');
const assert = require('node:assert');
const { parseMilestoneAges, DEFAULT_AGES } = require('./milestones');
const { generateLifeWeeksImage, generateLifeDaysImage } = require('./imageGenerator');

test('default milestone ages', () => {
  assert.deepStrictEqual(DEFAULT_AGES, [18, 21, 30, 40, 50, 60, 70]);
});

test('parseMilestoneAges sorts, dedupes and validates', () => {
  assert.deepStrictEqual(parseMilestoneAges('40,18,18,65'), [18, 40, 65]);
  assert.throws(() => parseMilestoneAges('banana'), /Invalid milestone age/);
  assert.throws(() => parseMilestoneAges('140'), /Invalid milestone age/);
  assert.throws(() => parseMilestoneAges('0'), /Invalid milestone age/);
  assert.throws(() => parseMilestoneAges(''), /Invalid milestone age/);
});

test('milestones change the rendered life-weeks PNG', async () => {
  const plain = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0);
  const withMilestones = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0, null, null, 'png', null, null, null, null, parseMilestoneAges('30'));
  assert.ok(!withMilestones.equals(plain), 'milestone bands/labels should change the output');
});

test('milestones change the rendered life-days PNG', async () => {
  const plain = await generateLifeDaysImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0);
  const withMilestones = await generateLifeDaysImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0, null, null, 'png', null, parseMilestoneAges('30'));
  assert.ok(!withMilestones.equals(plain), 'milestone bands/labels should change the output');
});
