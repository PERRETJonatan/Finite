const test = require('node:test');
const assert = require('node:assert');
const { generateAnimatedGif, parseAnimation, MAX_FRAMES } = require('./animatedGif');

test('parseAnimation defaults', () => {
  assert.deepStrictEqual(parseAnimation({}), { fps: 1, duration: 10, frames: 10, animation: 'progress' });
});

test('parseAnimation validates fps, duration and frame budget', () => {
  assert.throws(() => parseAnimation({ fps: 11 }), /Invalid fps/);
  assert.throws(() => parseAnimation({ fps: 0 }), /Invalid fps/);
  assert.throws(() => parseAnimation({ duration: 61 }), /Invalid duration/);
  assert.throws(() => parseAnimation({ fps: 10, duration: 60 }), /Too many frames/);
  assert.throws(() => parseAnimation({ animation: 'spin' }), /Invalid animation/);
  assert.strictEqual(MAX_FRAMES, 500);
  assert.deepStrictEqual(parseAnimation({ fps: 10, duration: 50 }), { fps: 10, duration: 50, frames: 500, animation: 'progress' });
});

test('generateAnimatedGif produces a looping GIF89a', async () => {
  const buf = await generateAnimatedGif('UTC', 200, 120, null, parseAnimation({ fps: 2, duration: 2 }));
  assert.strictEqual(buf.slice(0, 6).toString(), 'GIF89a');
  assert.ok(buf.length > 200, 'GIF should have a reasonable size');
  assert.ok(buf.includes(Buffer.from('NETSCAPE2.0')), 'GIF should loop forever');
});
