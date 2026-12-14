const test = require('node:test');
const assert = require('node:assert');
const { parseEvents, MAX_LABEL_LENGTH } = require('./events');
const { generateLifeWeeksImage } = require('./imageGenerator');

test('parseEvents parses date:label pairs', () => {
  const events = parseEvents('2012-06-15:Graduation,2015-09-01:First Job');
  assert.strictEqual(events.length, 2);
  assert.strictEqual(events[0].label, 'Graduation');
  assert.strictEqual(events[0].date.toISOString().slice(0, 10), '2012-06-15');
  assert.strictEqual(events[1].label, 'First Job');
});

test('parseEvents returns empty array for no input', () => {
  assert.deepStrictEqual(parseEvents(undefined), []);
  assert.deepStrictEqual(parseEvents(''), []);
});

test('parseEvents rejects invalid dates', () => {
  assert.throws(() => parseEvents('2012-6-15:Graduation'), /Invalid event date/);
  assert.throws(() => parseEvents('not-a-date:Graduation'), /Invalid event date/);
});

test('parseEvents rejects missing or too long labels', () => {
  assert.throws(() => parseEvents('2012-06-15:'), /Invalid event label/);
  assert.throws(() => parseEvents(`2012-06-15:${'x'.repeat(MAX_LABEL_LENGTH + 1)}`), /Invalid event label/);
});

test('event markers change the rendered PNG', async () => {
  const plain = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0);
  const withEvents = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0, null, null, 'png', null, parseEvents('2012-06-15:Graduation'));
  assert.ok(!withEvents.equals(plain), 'event markers should change the output');
});
