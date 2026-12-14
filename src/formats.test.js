const test = require('node:test');
const assert = require('node:assert');
const { createCanvas } = require('@napi-rs/canvas');
const { renderFormat } = require('./imageGenerator');

test('renderFormat returns PNG by default', () => {
  const png = renderFormat(createCanvas(10, 10));
  assert.strictEqual(png[0], 0x89, 'Should be PNG');
});

test('renderFormat returns JPEG with magic bytes', () => {
  const jpg = renderFormat(createCanvas(10, 10), 'jpg', 80);
  assert.strictEqual(jpg.slice(0, 2).toString('hex'), 'ffd8ff', 'Should be JPEG');
});

test('renderFormat returns WebP with RIFF/WEBP header', () => {
  const webp = renderFormat(createCanvas(10, 10), 'webp');
  assert.strictEqual(webp.slice(0, 4).toString(), 'RIFF');
  assert.strictEqual(webp.slice(8, 12).toString(), 'WEBP');
});

test('rejects unsupported formats', () => {
  assert.throws(() => renderFormat(createCanvas(10, 10), 'pdf'), /Invalid format/);
  assert.throws(() => renderFormat(createCanvas(10, 10), 'svg'), /Invalid format/);
});

test('rejects out-of-range quality', () => {
  assert.throws(() => renderFormat(createCanvas(10, 10), 'jpg', 150), /Invalid quality/);
  assert.throws(() => renderFormat(createCanvas(10, 10), 'jpg', 0), /Invalid quality/);
  assert.throws(() => renderFormat(createCanvas(10, 10), 'jpg', 'abc'), /Invalid quality/);
});
