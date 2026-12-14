const { createCanvas } = require('@napi-rs/canvas');
const GIFEncoder2 = require('gif-encoder-2');
const { resolveTheme } = require('./themes');
const { getYearStats } = require('./imageGenerator');

const MAX_FRAMES = 500;

function parseAnimation(opts = {}) {
  const fps = opts.fps !== undefined && opts.fps !== '' ? parseInt(opts.fps, 10) : 1;
  const duration = opts.duration !== undefined && opts.duration !== '' ? parseInt(opts.duration, 10) : 10;
  if (!Number.isInteger(fps) || fps < 1 || fps > 10) throw new Error('Invalid fps. Must be an integer 1-10');
  if (!Number.isInteger(duration) || duration < 1 || duration > 60) throw new Error('Invalid duration. Must be an integer 1-60 seconds');
  const frames = fps * duration;
  if (frames > MAX_FRAMES) throw new Error(`Invalid animation. Too many frames (${frames}). Max ${MAX_FRAMES}`);
  const animation = opts.animation || 'progress';
  if (animation !== 'progress') throw new Error("Invalid animation. Supported: 'progress' (dots fill in over the loop)");
  return { fps, duration, frames, animation };
}

function drawFrame(ctx, width, height, t, scale, scaleX, scaleY, stats, progress) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, t.bgStart);
  gradient.addColorStop(1, t.bgEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(30 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`Year ${stats.year}`, width / 2, 50 * scaleY);

  ctx.fillStyle = t.textMuted;
  ctx.font = `${Math.round(16 * scale)}px Inter`;
  ctx.fillText(`${Math.round(progress * 100)}% complete`, width / 2, 78 * scaleY);

  const cols = 31;
  const rows = 12;
  const gridTop = 100 * scaleY;
  const gridBottom = height - 40 * scaleY;
  const spacingX = (width - 80 * scaleX) / cols;
  const spacingY = (gridBottom - gridTop) / rows;
  const radius = Math.min(spacingX, spacingY) * 0.35;
  const filledDays = Math.floor(progress * 365);

  for (let month = 0; month < rows; month++) {
    for (let day = 0; day < cols; day++) {
      const dayIndex = month * 31 + day;
      if (dayIndex >= 365) continue;
      const x = 40 * scaleX + day * spacingX + spacingX / 2;
      const y = gridTop + month * spacingY + spacingY / 2;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = dayIndex <= filledDays ? t.primary : t.upcoming;
      ctx.fill();
    }
  }

  const cur = Math.min(364, filledDays);
  const curMonth = Math.floor(cur / 31);
  const curDay = cur % 31;
  ctx.beginPath();
  ctx.arc(40 * scaleX + curDay * spacingX + spacingX / 2, gridTop + curMonth * spacingY + spacingY / 2, radius + 3 * scale, 0, Math.PI * 2);
  ctx.strokeStyle = t.accent;
  ctx.lineWidth = Math.max(2, Math.round(3 * scale));
  ctx.stroke();
}

async function generateAnimatedGif(timezone, width, height, theme = null, anim = null) {
  const a = anim || parseAnimation({});
  const t = theme || resolveTheme();
  const stats = getYearStats(timezone);

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const scaleX = width / 800;
  const scaleY = height / 500;
  const scale = Math.min(scaleX, scaleY);

  const encoder = new GIFEncoder2(width, height, 'neuquant', false);
  encoder.setDelay(Math.round(1000 / a.fps));
  encoder.setRepeat(0); // loop forever
  encoder.start();

  for (let f = 0; f < a.frames; f++) {
    const progress = a.frames === 1 ? 1 : (f + 1) / a.frames;
    drawFrame(ctx, width, height, t, scale, scaleX, scaleY, stats, progress);
    encoder.addFrame(ctx);
  }
  encoder.finish();

  return Buffer.from(encoder.out.data);
}

module.exports = { generateAnimatedGif, parseAnimation, MAX_FRAMES };
