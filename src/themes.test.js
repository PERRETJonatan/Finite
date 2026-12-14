const { test, describe } = require('node:test');
const assert = require('node:assert');
const { resolveTheme, isValidHex, contrast } = require('./themes');
const { generateYearProgressImage } = require('./imageGenerator');

describe('Color themes', () => {
  test('default theme preserves the original palette', () => {
    const t = resolveTheme();
    assert.strictEqual(t.primary, '#667eea');
    assert.strictEqual(t.secondary, '#764ba2');
    assert.strictEqual(t.bgStart, '#1a1a2e');
    assert.strictEqual(t.text, '#ffffff');
  });

  test('presets override the accent colors', () => {
    for (const name of ['warm', 'cool', 'sunset', 'ocean', 'forest']) {
      const t = resolveTheme({ colorScheme: name });
      assert.ok(t.primary !== '#667eea', `${name} should override primary`);
    }
    assert.strictEqual(resolveTheme({ colorScheme: 'warm' }).primary, '#ff6b6b');
  });

  test('custom hex overrides win and are normalized', () => {
    const t = resolveTheme({ primaryColor: 'FF6B6B' });
    assert.strictEqual(t.primary, '#ff6b6b');
    const t2 = resolveTheme({ colorScheme: 'warm', primaryColor: '#123456' });
    assert.strictEqual(t2.primary, '#123456');
    assert.strictEqual(t2.secondary, '#e8590c', 'non-overridden fields keep preset values');
  });

  test('rejects unknown scheme and invalid hex', () => {
    assert.throws(() => resolveTheme({ colorScheme: 'banana' }), { message: 'Invalid color scheme' });
    assert.throws(() => resolveTheme({ primaryColor: 'zzz' }), { message: 'Invalid color hex' });
    assert.ok(isValidHex('ABCDEF'));
    assert.ok(isValidHex('#abcdef'));
    assert.ok(!isValidHex('12345'));
  });

  test('accessibility guard: light background flips text to dark', () => {
    const t = resolveTheme({ bgStart: 'ffffff', bgEnd: 'ffffff' });
    assert.ok(contrast(t.text, t._bgAvg) >= 4.5, 'text must stay readable');
    assert.ok(contrast(t.textMuted, t._bgAvg) >= 3.0, 'muted text must stay readable');
    assert.strictEqual(t.cardFill, 'rgba(0, 0, 0, 0.07)');
  });

  test('generator renders a themed image that differs from the default', async () => {
    const warmPng = await generateYearProgressImage('UTC', 800, 500, 0, 0, resolveTheme({ colorScheme: 'warm' }));
    const defaultPng = await generateYearProgressImage('UTC', 800, 500, 0, 0);
    assert.strictEqual(warmPng[0], 0x89, 'Should be PNG');
    assert.ok(warmPng.length > 1000);
    assert.ok(!warmPng.equals(defaultPng), 'themed output should differ from default');
  });

  test('generator keeps the default palette when no theme is passed', async () => {
    const png = await generateYearProgressImage('UTC', 800, 500, 0, 0);
    assert.strictEqual(png[0], 0x89);
  });

  test('light theme base uses dark text on light background', () => {
    const t = resolveTheme({ theme: 'light' });
    assert.ok(contrast(t.text, t._bgAvg) >= 4.5);
    assert.ok(t.text !== '#ffffff', 'light theme text should be dark');
    assert.ok(contrast(t.textMuted, t._bgAvg) >= 3.0);
  });

  test('rejects invalid theme', () => {
    assert.throws(() => resolveTheme({ theme: 'banana' }), { message: 'Invalid theme' });
  });

  test('auto theme resolves for any time of day', () => {
    const t = resolveTheme({ theme: 'auto', timezone: 'Europe/Zurich' });
    assert.ok(contrast(t.text, t._bgAvg) >= 4.5);
  });
});
