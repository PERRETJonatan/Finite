const express = require('express');
const { GlobalFonts } = require('@napi-rs/canvas');
const path = require('path');
const { generateYearProgressImage, generateLifeWeeksImage, generateLifeDaysImage, generateCountdownImage, generateMonthProgressImage, generateQuarterProgressImage, generateDecadeProgressImage, getMonthStats, getQuarterStats, getDecadeStats } = require('./imageGenerator');
const { resolveTheme, isValidHex } = require('./themes');
const { resolveQuote } = require('./quotes');
const { parseEvents } = require('./events');
const { parseHighlights } = require('./highlights');
const { buildAchievements, parseCustomAchievements } = require('./achievements');
const { parseMilestoneAges, DEFAULT_AGES } = require('./milestones');
const { generateAnimatedGif, parseAnimation } = require('./animatedGif');

function themeFromQuery(req) {
  const opts = {};
  if (req.query.theme) opts.theme = req.query.theme;
  if (req.query.colorScheme) opts.colorScheme = req.query.colorScheme;
  for (const key of ['primaryColor', 'secondaryColor', 'bgStart', 'bgEnd']) {
    if (req.query[key]) {
      if (!isValidHex(req.query[key])) throw new Error('Invalid color hex');
      opts[key] = req.query[key];
    }
  }
  opts.timezone = req.query.timezone || 'UTC';
  return resolveTheme(opts);
}

function quoteFromQuery(req) {
  if (req.query.quote !== 'true') return null;
  return resolveQuote({
    customQuote: req.query.customQuote,
    customAuthor: req.query.customAuthor,
    position: req.query.quotePosition || 'bottom',
    timezone: req.query.timezone || 'UTC',
    random: req.query.randomQuote === 'true'
  });
}

function contentTypeFor(format) {
  if (!format || format === 'png') return 'image/png';
  if (format === 'jpg' || format === 'jpeg') return 'image/jpeg';
  if (format === 'webp') return 'image/webp';
  if (format === 'gif') return 'image/gif';
  throw new Error('Invalid format. Supported: png, jpg, webp, gif (pdf and svg are not supported by @napi-rs/canvas)');
}

function eventsFromQuery(req) {
  return parseEvents(req.query.events);
}

function highlightsFromQuery(req) {
  return parseHighlights(req.query.highlights);
}

function achievementsFromQuery(req) {
  const raw = req.query.achievements;
  if (!raw || raw === 'false') return null;
  return buildAchievements(req.query.birthdate, req.query.timezone || 'UTC', parseInt(req.query.maxAge) || 80, parseCustomAchievements(raw)).achievements;
}

function milestonesFromQuery(req) {
  const custom = req.query.customMilestones;
  const raw = req.query.milestones;
  if (custom) return parseMilestoneAges(custom);
  if (raw && raw !== 'false') {
    if (raw === 'true') return DEFAULT_AGES;
    return parseMilestoneAges(raw);
  }
  return null;
}

function applyCacheHeaders(res, req) {
  if (req.query.cache !== 'true') return;
  const maxAge = req.query.cacheMaxAge !== undefined ? parseInt(req.query.cacheMaxAge, 10) : 86400;
  if (!Number.isInteger(maxAge) || maxAge < 0 || maxAge > 604800) {
    throw new Error('Invalid cacheMaxAge. Must be an integer 0-604800 seconds');
  }
  res.set('Cache-Control', `public, max-age=${maxAge}`);
}

// Register fonts (do this once at startup)
GlobalFonts.registerFromPath(path.join(__dirname, '..', 'fonts', 'Inter-Regular.ttf'), 'Inter');
GlobalFonts.registerFromPath(path.join(__dirname, '..', 'fonts', 'Inter-Bold.ttf'), 'InterBold');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.json({
    message: 'Finite API',
    endpoints: {
      '/image': 'Generate year progress image (PNG)',
      '/life': 'Generate life weeks image (PNG) - shows weeks lived vs remaining until max age',
      '/life-days': 'Generate life days image (PNG) - shows days lived vs remaining until max age',
      '/countdown': 'Generate countdown image (PNG) - shows days remaining until a target date',
      '/month': 'Generate month progress image (PNG) - day blocks with weekends highlighted, today outlined',
      '/quarter': 'Generate quarter progress image (PNG) - Q1-Q4 blocks with the current quarter highlighted',
      '/decade': 'Generate decade progress image (PNG) - 10 year blocks with the current year highlighted',
      '/stats': 'Get year progress statistics as JSON',
      '/achievements': 'Get life milestone achievements as JSON (custom: YYYY-MM-DD:Label)'
    },
    parameters: {
      common: {
        timezone: 'Optional timezone (e.g., America/New_York, Europe/London, Asia/Tokyo). Defaults to UTC.',
        width: 'Optional image width in pixels. Defaults to 800.',
        height: 'Optional image height in pixels. Defaults to 500.',
        paddingTop: 'Optional top padding in pixels for clock/status bar area. Defaults to 0.',
        paddingBottom: 'Optional bottom padding in pixels for widgets/dock area. Defaults to 0.',
        preset: 'Optional device preset: iphone-standard, iphone-pro, iphone-pro-max, desktop-1080p, desktop-1440p, desktop-4k, ultrawide, ultrawide-5120, macbook, macbook-pro-14, macbook-pro-16, pixel-7, pixel-8, pixel-9, pixel-9-pro, pixel-9-pro-xl, galaxy-s24, galaxy-s24-ultra, galaxy-fold, galaxy-flip, oneplus-12, generic-android',
        colorScheme: 'Optional color theme on all image endpoints: warm, cool, sunset, ocean, forest',
        theme: 'Optional base theme on all image endpoints: dark (default), light, auto (follows local time in timezone)',
        quote: 'Optional quote overlay on all image endpoints (quote=true)',
        quotePosition: 'Quote overlay position: top, bottom (default) or center',
        customQuote: 'Optional override for the quote text (max 200 characters)',
        customAuthor: 'Optional override for the quote author',
        format: 'Optional output format on all image endpoints: png (default), jpg, webp, gif (animated, /image only). Note: pdf/svg require a different canvas library and are not supported.',
        animation: "Optional for format=gif on /image: 'progress' (default) — dots fill in over the loop",
        fps: 'Optional animation speed for format=gif: integer 1-10 (default 1)',
        duration: 'Optional loop length in seconds for format=gif: integer 1-60 (default 10); fps*duration max 500 frames',
        quality: 'Optional JPEG/WebP quality, integer 1-100 (default 80). Ignored for PNG.',
        events: 'Optional on /life: comma-separated event markers, YYYY-MM-DD:Label (labels max 20 chars)',
        highlights: 'Optional on /life: comma-separated highlighted dates, YYYY-MM-DD or YYYY-MM-DD:category (happy/green, sad/red, milestone/gold)',
        achievements: "Optional on /life and /achievements: 'true' for auto milestones, or comma list YYYY-MM-DD:Label (labels max 20 chars). Top-3 summary strip + emoji markers on /life",
        milestones: "Optional on /life and /life-days: 'true' highlights milestone ages (18, 21, 30, 40, 50, 60, 70) with decade bands and row labels",
        customMilestones: 'Optional on /life and /life-days: comma-separated ages, e.g. 18,21,30,40,65 (each 1-120)',
        cache: 'Optional on all image endpoints: cache=true adds Cache-Control public max-age headers for daily-refresh automation',
        cacheMaxAge: 'Seconds used by cache=true (default 86400 = one day, max 604800)',
        randomQuote: 'Set quote=true and randomQuote=true for a random quote per request instead of the daily quote',
        primaryColor: 'Optional 6-digit hex (e.g. FF6B6B) overriding the primary color',
        secondaryColor: 'Optional 6-digit hex overriding the secondary color',
        bgStart: 'Optional 6-digit hex for the background gradient start',
        bgEnd: 'Optional 6-digit hex for the background gradient end'
      },
      life: {
        birthdate: 'Required. Date of birth in YYYY-MM-DD format.',
        maxAge: 'Optional. Maximum age in years (default: 80).'
      },
      countdown: {
        date: 'Required. Target date in YYYY-MM-DD format.',
        title: 'Optional. Event title to display (default: Event).'
      }
    },
    presets: {
      'iphone-standard': { width: 1170, height: 2532, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro': { width: 1179, height: 2556, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro-max': { width: 1290, height: 2796, paddingTop: 220, paddingBottom: 340 },
      'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
      'desktop-1440p': { width: 2560, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
      'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'ultrawide-5120': { width: 5120, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'macbook': { width: 2560, height: 1600, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-14': { width: 2880, height: 1800, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-16': { width: 3024, height: 1964, paddingTop: 0, paddingBottom: 0 },
      'pixel-7': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-8': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro': { width: 1280, height: 2856, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro-xl': { width: 1344, height: 2992, paddingTop: 130, paddingBottom: 120 },
      'galaxy-s24': { width: 1080, height: 2340, paddingTop: 120, paddingBottom: 110 },
      'galaxy-s24-ultra': { width: 1440, height: 3120, paddingTop: 120, paddingBottom: 110 },
      'galaxy-fold': { width: 1812, height: 2176, paddingTop: 120, paddingBottom: 110 },
      'galaxy-flip': { width: 1080, height: 2640, paddingTop: 120, paddingBottom: 110 },
      'oneplus-12': { width: 1440, height: 3168, paddingTop: 120, paddingBottom: 110 },
      'generic-android': { width: 1080, height: 1920, paddingTop: 110, paddingBottom: 100 }
    }
  });
});

app.get('/life', async (req, res) => {
  try {
    const timezone = req.query.timezone || 'UTC';
    const birthdate = req.query.birthdate;
    const maxAge = parseInt(req.query.maxAge) || 80;
    
    if (!birthdate) {
      return res.status(400).json({ error: 'birthdate parameter is required (YYYY-MM-DD format)' });
    }
    
    // Validate birthdate format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) {
      return res.status(400).json({ error: 'Invalid birthdate format. Use YYYY-MM-DD' });
    }
    
    // Validate maxAge
    if (maxAge < 1 || maxAge > 150) {
      return res.status(400).json({ error: 'maxAge must be between 1 and 150' });
    }
    
    // Device presets for iPhone wallpapers
    const presets = {
      'iphone-standard': { width: 1170, height: 2532, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro': { width: 1179, height: 2556, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro-max': { width: 1290, height: 2796, paddingTop: 540, paddingBottom: 560 },
      'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
      'desktop-1440p': { width: 2560, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
      'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'ultrawide-5120': { width: 5120, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'macbook': { width: 2560, height: 1600, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-14': { width: 2880, height: 1800, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-16': { width: 3024, height: 1964, paddingTop: 0, paddingBottom: 0 },
      'pixel-7': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-8': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro': { width: 1280, height: 2856, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro-xl': { width: 1344, height: 2992, paddingTop: 130, paddingBottom: 120 },
      'galaxy-s24': { width: 1080, height: 2340, paddingTop: 120, paddingBottom: 110 },
      'galaxy-s24-ultra': { width: 1440, height: 3120, paddingTop: 120, paddingBottom: 110 },
      'galaxy-fold': { width: 1812, height: 2176, paddingTop: 120, paddingBottom: 110 },
      'galaxy-flip': { width: 1080, height: 2640, paddingTop: 120, paddingBottom: 110 },
      'oneplus-12': { width: 1440, height: 3168, paddingTop: 120, paddingBottom: 110 },
      'generic-android': { width: 1080, height: 1920, paddingTop: 110, paddingBottom: 100 }
    };
    
    let width, height, paddingTop, paddingBottom;
    
    if (req.query.preset && presets[req.query.preset]) {
      const preset = presets[req.query.preset];
      width = preset.width;
      height = preset.height;
      paddingTop = preset.paddingTop;
      paddingBottom = preset.paddingBottom;
    } else {
      width = parseInt(req.query.width) || 800;
      height = parseInt(req.query.height) || 500;
      paddingTop = parseInt(req.query.paddingTop) || 0;
      paddingBottom = parseInt(req.query.paddingBottom) || 0;
    }
    
    // Validate dimensions
    if (width < 400 || width > 6000 || height < 300 || height > 4000) {
      return res.status(400).json({ error: 'Invalid dimensions. Width: 400-6000, Height: 300-4000' });
    }
    
    const buffer = await generateLifeWeeksImage(birthdate, timezone, maxAge, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null, eventsFromQuery(req), highlightsFromQuery(req), achievementsFromQuery(req), milestonesFromQuery(req));
    res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
    applyCacheHeaders(res, req);
    res.send(buffer);
  } catch (error) {
    console.error('Error generating life image:', error);
    if (error.message.startsWith('Invalid')) {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Failed to generate image' });
    }
  }
});

app.get('/life-days', async (req, res) => {
  try {
    const timezone = req.query.timezone || 'UTC';
    const birthdate = req.query.birthdate;
    const maxAge = parseInt(req.query.maxAge) || 80;
    
    if (!birthdate) {
      return res.status(400).json({ error: 'birthdate parameter is required (YYYY-MM-DD format)' });
    }
    
    // Validate birthdate format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthdate)) {
      return res.status(400).json({ error: 'Invalid birthdate format. Use YYYY-MM-DD' });
    }
    
    // Validate maxAge
    if (maxAge < 1 || maxAge > 150) {
      return res.status(400).json({ error: 'maxAge must be between 1 and 150' });
    }
    
    // Device presets for iPhone wallpapers
    const presets = {
      'iphone-standard': { width: 1170, height: 2532, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro': { width: 1179, height: 2556, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro-max': { width: 1290, height: 2796, paddingTop: 540, paddingBottom: 560 },
      'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
      'desktop-1440p': { width: 2560, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
      'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'ultrawide-5120': { width: 5120, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'macbook': { width: 2560, height: 1600, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-14': { width: 2880, height: 1800, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-16': { width: 3024, height: 1964, paddingTop: 0, paddingBottom: 0 },
      'pixel-7': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-8': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro': { width: 1280, height: 2856, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro-xl': { width: 1344, height: 2992, paddingTop: 130, paddingBottom: 120 },
      'galaxy-s24': { width: 1080, height: 2340, paddingTop: 120, paddingBottom: 110 },
      'galaxy-s24-ultra': { width: 1440, height: 3120, paddingTop: 120, paddingBottom: 110 },
      'galaxy-fold': { width: 1812, height: 2176, paddingTop: 120, paddingBottom: 110 },
      'galaxy-flip': { width: 1080, height: 2640, paddingTop: 120, paddingBottom: 110 },
      'oneplus-12': { width: 1440, height: 3168, paddingTop: 120, paddingBottom: 110 },
      'generic-android': { width: 1080, height: 1920, paddingTop: 110, paddingBottom: 100 }
    };
    
    let width, height, paddingTop, paddingBottom;
    
    if (req.query.preset && presets[req.query.preset]) {
      const preset = presets[req.query.preset];
      width = preset.width;
      height = preset.height;
      paddingTop = preset.paddingTop;
      paddingBottom = preset.paddingBottom;
    } else {
      width = parseInt(req.query.width) || 800;
      height = parseInt(req.query.height) || 500;
      paddingTop = parseInt(req.query.paddingTop) || 0;
      paddingBottom = parseInt(req.query.paddingBottom) || 0;
    }
    
    // Validate dimensions
    if (width < 400 || width > 6000 || height < 300 || height > 4000) {
      return res.status(400).json({ error: 'Invalid dimensions. Width: 400-6000, Height: 300-4000' });
    }
    
    const buffer = await generateLifeDaysImage(birthdate, timezone, maxAge, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null, milestonesFromQuery(req));
    res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
    applyCacheHeaders(res, req);
    res.send(buffer);
  } catch (error) {
    console.error('Error generating life days image:', error);
    if (error.message.startsWith('Invalid')) {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Failed to generate image' });
    }
  }
});

app.get('/countdown', async (req, res) => {
  try {
    const timezone = req.query.timezone || 'UTC';
    const targetDate = req.query.date;
    const rawTitle = req.query.title;
    const title = rawTitle === undefined ? 'Event' : rawTitle;

    if (typeof title !== 'string') {
      return res.status(400).json({ error: 'Title must be a single string value' });
    }
    
    if (!targetDate) {
      return res.status(400).json({ error: 'date parameter is required (YYYY-MM-DD format)' });
    }
    
    // Validate date format
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
      return res.status(400).json({ error: 'Invalid date format. Use YYYY-MM-DD' });
    }
    
    // Validate title length
    if (title.length > 50) {
      return res.status(400).json({ error: 'Title must be 50 characters or less' });
    }
    
    // Device presets for iPhone wallpapers
    const presets = {
      'iphone-standard': { width: 1170, height: 2532, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro': { width: 1179, height: 2556, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro-max': { width: 1290, height: 2796, paddingTop: 540, paddingBottom: 560 },
      'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
      'desktop-1440p': { width: 2560, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
      'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'ultrawide-5120': { width: 5120, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'macbook': { width: 2560, height: 1600, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-14': { width: 2880, height: 1800, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-16': { width: 3024, height: 1964, paddingTop: 0, paddingBottom: 0 },
      'pixel-7': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-8': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro': { width: 1280, height: 2856, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro-xl': { width: 1344, height: 2992, paddingTop: 130, paddingBottom: 120 },
      'galaxy-s24': { width: 1080, height: 2340, paddingTop: 120, paddingBottom: 110 },
      'galaxy-s24-ultra': { width: 1440, height: 3120, paddingTop: 120, paddingBottom: 110 },
      'galaxy-fold': { width: 1812, height: 2176, paddingTop: 120, paddingBottom: 110 },
      'galaxy-flip': { width: 1080, height: 2640, paddingTop: 120, paddingBottom: 110 },
      'oneplus-12': { width: 1440, height: 3168, paddingTop: 120, paddingBottom: 110 },
      'generic-android': { width: 1080, height: 1920, paddingTop: 110, paddingBottom: 100 }
    };
    
    let width, height, paddingTop, paddingBottom;
    
    if (req.query.preset && presets[req.query.preset]) {
      const preset = presets[req.query.preset];
      width = preset.width;
      height = preset.height;
      paddingTop = preset.paddingTop;
      paddingBottom = preset.paddingBottom;
    } else {
      width = parseInt(req.query.width) || 800;
      height = parseInt(req.query.height) || 500;
      paddingTop = parseInt(req.query.paddingTop) || 0;
      paddingBottom = parseInt(req.query.paddingBottom) || 0;
    }
    
    // Validate dimensions
    if (width < 400 || width > 6000 || height < 300 || height > 4000) {
      return res.status(400).json({ error: 'Invalid dimensions. Width: 400-6000, Height: 300-4000' });
    }
    
    const buffer = await generateCountdownImage(targetDate, timezone, title, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
    res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
    applyCacheHeaders(res, req);
    res.send(buffer);
  } catch (error) {
    console.error('Error generating countdown image:', error);
    if (error.message.startsWith('Invalid')) {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Failed to generate image' });
    }
  }
});

app.get('/stats', (req, res) => {
  const timezone = req.query.timezone || 'UTC';
  try {
    const stats = getYearStats(timezone);
    res.json(stats);
  } catch (error) {
    res.status(400).json({ error: 'Invalid timezone' });
  }
});

app.get('/achievements', (req, res) => {
  try {
    const result = buildAchievements(req.query.birthdate, req.query.timezone || 'UTC', parseInt(req.query.maxAge) || 80, parseCustomAchievements(req.query.achievements));
    const slim = (a) => ({ date: a.date.toISOString().slice(0, 10), emoji: a.emoji, label: a.label });
    res.json({
      birthdate: req.query.birthdate,
      timezone: req.query.timezone || 'UTC',
      daysLived: result.daysLived,
      weeksLived: result.weeksLived,
      yearsCompleted: result.yearsCompleted,
      top3: result.top3.map(slim),
      achievements: result.achievements.map(slim)
    });
  } catch (error) {
    if (error.message.startsWith('Invalid')) res.status(400).json({ error: error.message });
    else res.status(500).json({ error: error.message });
  }
});

app.get('/image', async (req, res) => {
  try {
    const timezone = req.query.timezone || 'UTC';
    
    // Device presets for iPhone wallpapers
    const presets = {
      'iphone-standard': { width: 1170, height: 2532, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro': { width: 1179, height: 2556, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro-max': { width: 1290, height: 2796, paddingTop: 540, paddingBottom: 560 },
      'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
      'desktop-1440p': { width: 2560, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
      'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'ultrawide-5120': { width: 5120, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'macbook': { width: 2560, height: 1600, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-14': { width: 2880, height: 1800, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-16': { width: 3024, height: 1964, paddingTop: 0, paddingBottom: 0 },
      'pixel-7': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-8': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro': { width: 1280, height: 2856, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro-xl': { width: 1344, height: 2992, paddingTop: 130, paddingBottom: 120 },
      'galaxy-s24': { width: 1080, height: 2340, paddingTop: 120, paddingBottom: 110 },
      'galaxy-s24-ultra': { width: 1440, height: 3120, paddingTop: 120, paddingBottom: 110 },
      'galaxy-fold': { width: 1812, height: 2176, paddingTop: 120, paddingBottom: 110 },
      'galaxy-flip': { width: 1080, height: 2640, paddingTop: 120, paddingBottom: 110 },
      'oneplus-12': { width: 1440, height: 3168, paddingTop: 120, paddingBottom: 110 },
      'generic-android': { width: 1080, height: 1920, paddingTop: 110, paddingBottom: 100 }
    };
    
    let width, height, paddingTop, paddingBottom;
    
    if (req.query.preset && presets[req.query.preset]) {
      const preset = presets[req.query.preset];
      width = preset.width;
      height = preset.height;
      paddingTop = preset.paddingTop;
      paddingBottom = preset.paddingBottom;
    } else {
      width = parseInt(req.query.width) || 800;
      height = parseInt(req.query.height) || 500;
      paddingTop = parseInt(req.query.paddingTop) || 0;
      paddingBottom = parseInt(req.query.paddingBottom) || 0;
    }
    
    // Validate dimensions
    if (width < 400 || width > 6000 || height < 300 || height > 4000) {
      return res.status(400).json({ error: 'Invalid dimensions. Width: 400-6000, Height: 300-4000' });
    }
    
    const fmt = req.query.format || 'png';
    const buffer = fmt === 'gif'
      ? await generateAnimatedGif(timezone, width, height, themeFromQuery(req), parseAnimation({ fps: req.query.fps, duration: req.query.duration, animation: req.query.animation }))
      : await generateYearProgressImage(timezone, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), fmt, req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
    res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
    applyCacheHeaders(res, req);
    res.send(buffer);
  } catch (error) {
    console.error('Error generating image:', error);
    if (error.message.startsWith('Invalid')) {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Failed to generate image' });
    }
  }
});

app.get('/month', async (req, res) => {
  try {
    const timezone = req.query.timezone || 'UTC';

    // Device presets for iPhone wallpapers
    const presets = {
      'iphone-standard': { width: 1170, height: 2532, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro': { width: 1179, height: 2556, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro-max': { width: 1290, height: 2796, paddingTop: 540, paddingBottom: 560 },
      'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
      'desktop-1440p': { width: 2560, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
      'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'ultrawide-5120': { width: 5120, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'macbook': { width: 2560, height: 1600, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-14': { width: 2880, height: 1800, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-16': { width: 3024, height: 1964, paddingTop: 0, paddingBottom: 0 },
      'pixel-7': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-8': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro': { width: 1280, height: 2856, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro-xl': { width: 1344, height: 2992, paddingTop: 130, paddingBottom: 120 },
      'galaxy-s24': { width: 1080, height: 2340, paddingTop: 120, paddingBottom: 110 },
      'galaxy-s24-ultra': { width: 1440, height: 3120, paddingTop: 120, paddingBottom: 110 },
      'galaxy-fold': { width: 1812, height: 2176, paddingTop: 120, paddingBottom: 110 },
      'galaxy-flip': { width: 1080, height: 2640, paddingTop: 120, paddingBottom: 110 },
      'oneplus-12': { width: 1440, height: 3168, paddingTop: 120, paddingBottom: 110 },
      'generic-android': { width: 1080, height: 1920, paddingTop: 110, paddingBottom: 100 }
    };

    let width, height, paddingTop, paddingBottom;

    if (req.query.preset && presets[req.query.preset]) {
      const preset = presets[req.query.preset];
      width = preset.width;
      height = preset.height;
      paddingTop = preset.paddingTop;
      paddingBottom = preset.paddingBottom;
    } else {
      width = parseInt(req.query.width) || 800;
      height = parseInt(req.query.height) || 500;
      paddingTop = parseInt(req.query.paddingTop) || 0;
      paddingBottom = parseInt(req.query.paddingBottom) || 0;
    }

    // Validate dimensions
    if (width < 400 || width > 6000 || height < 300 || height > 4000) {
      return res.status(400).json({ error: 'Invalid dimensions. Width: 400-6000, Height: 300-4000' });
    }

    const buffer = await generateMonthProgressImage(timezone, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
    res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
    applyCacheHeaders(res, req);
    res.send(buffer);
  } catch (error) {
    console.error('Error generating image:', error);
    if (error.message.startsWith('Invalid')) {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Failed to generate image' });
    }
  }
});

app.get('/quarter', async (req, res) => {
  try {
    const timezone = req.query.timezone || 'UTC';
    const presets = {
      'iphone-standard': { width: 1170, height: 2532, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro': { width: 1179, height: 2556, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro-max': { width: 1290, height: 2796, paddingTop: 540, paddingBottom: 560 },
      'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
      'desktop-1440p': { width: 2560, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
      'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'ultrawide-5120': { width: 5120, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'macbook': { width: 2560, height: 1600, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-14': { width: 2880, height: 1800, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-16': { width: 3024, height: 1964, paddingTop: 0, paddingBottom: 0 },
      'pixel-7': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-8': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro': { width: 1280, height: 2856, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro-xl': { width: 1344, height: 2992, paddingTop: 130, paddingBottom: 120 },
      'galaxy-s24': { width: 1080, height: 2340, paddingTop: 120, paddingBottom: 110 },
      'galaxy-s24-ultra': { width: 1440, height: 3120, paddingTop: 120, paddingBottom: 110 },
      'galaxy-fold': { width: 1812, height: 2176, paddingTop: 120, paddingBottom: 110 },
      'galaxy-flip': { width: 1080, height: 2640, paddingTop: 120, paddingBottom: 110 },
      'oneplus-12': { width: 1440, height: 3168, paddingTop: 120, paddingBottom: 110 },
      'generic-android': { width: 1080, height: 1920, paddingTop: 110, paddingBottom: 100 }
    };

    let width, height, paddingTop, paddingBottom;
    if (req.query.preset && presets[req.query.preset]) {
      const preset = presets[req.query.preset];
      width = preset.width;
      height = preset.height;
      paddingTop = preset.paddingTop;
      paddingBottom = preset.paddingBottom;
    } else {
      width = parseInt(req.query.width) || 800;
      height = parseInt(req.query.height) || 500;
      paddingTop = parseInt(req.query.paddingTop) || 0;
      paddingBottom = parseInt(req.query.paddingBottom) || 0;
    }

    if (width < 400 || width > 6000 || height < 300 || height > 4000) {
      return res.status(400).json({ error: 'Invalid dimensions. Width: 400-6000, Height: 300-4000' });
    }

    const buffer = await generateQuarterProgressImage(timezone, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
    res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
    applyCacheHeaders(res, req);
    res.send(buffer);
  } catch (error) {
    console.error('Error generating image:', error);
    if (error.message.startsWith('Invalid')) {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Failed to generate image' });
    }
  }
});

app.get('/decade', async (req, res) => {
  try {
    const timezone = req.query.timezone || 'UTC';
    const presets = {
      'iphone-standard': { width: 1170, height: 2532, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro': { width: 1179, height: 2556, paddingTop: 200, paddingBottom: 300 },
      'iphone-pro-max': { width: 1290, height: 2796, paddingTop: 540, paddingBottom: 560 },
      'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
      'desktop-1440p': { width: 2560, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
      'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'ultrawide-5120': { width: 5120, height: 1440, paddingTop: 0, paddingBottom: 0 },
      'macbook': { width: 2560, height: 1600, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-14': { width: 2880, height: 1800, paddingTop: 0, paddingBottom: 0 },
      'macbook-pro-16': { width: 3024, height: 1964, paddingTop: 0, paddingBottom: 0 },
      'pixel-7': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-8': { width: 1080, height: 2400, paddingTop: 130, paddingBottom: 120 },
      'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro': { width: 1280, height: 2856, paddingTop: 130, paddingBottom: 120 },
      'pixel-9-pro-xl': { width: 1344, height: 2992, paddingTop: 130, paddingBottom: 120 },
      'galaxy-s24': { width: 1080, height: 2340, paddingTop: 120, paddingBottom: 110 },
      'galaxy-s24-ultra': { width: 1440, height: 3120, paddingTop: 120, paddingBottom: 110 },
      'galaxy-fold': { width: 1812, height: 2176, paddingTop: 120, paddingBottom: 110 },
      'galaxy-flip': { width: 1080, height: 2640, paddingTop: 120, paddingBottom: 110 },
      'oneplus-12': { width: 1440, height: 3168, paddingTop: 120, paddingBottom: 110 },
      'generic-android': { width: 1080, height: 1920, paddingTop: 110, paddingBottom: 100 }
    };

    let width, height, paddingTop, paddingBottom;
    if (req.query.preset && presets[req.query.preset]) {
      const preset = presets[req.query.preset];
      width = preset.width;
      height = preset.height;
      paddingTop = preset.paddingTop;
      paddingBottom = preset.paddingBottom;
    } else {
      width = parseInt(req.query.width) || 800;
      height = parseInt(req.query.height) || 500;
      paddingTop = parseInt(req.query.paddingTop) || 0;
      paddingBottom = parseInt(req.query.paddingBottom) || 0;
    }

    if (width < 400 || width > 6000 || height < 300 || height > 4000) {
      return res.status(400).json({ error: 'Invalid dimensions. Width: 400-6000, Height: 300-4000' });
    }

    const buffer = await generateDecadeProgressImage(timezone, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
    res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
    applyCacheHeaders(res, req);
    res.send(buffer);
  } catch (error) {
    console.error('Error generating image:', error);
    if (error.message.startsWith('Invalid')) {
      res.status(400).json({ error: error.message });
    } else {
      res.status(500).json({ error: 'Failed to generate image' });
    }
  }
});

function getYearStats(timezone = 'UTC') {
  // Validate timezone
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch (e) {
    throw new Error('Invalid timezone');
  }

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const [yearStr, monthStr, dayStr] = formatter.format(now).split('-');
  const year = parseInt(yearStr);
  const month = parseInt(monthStr);
  const day = parseInt(dayStr);
  
  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const totalDays = isLeapYear ? 366 : 365;
  
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let daysPassed = day;
  for (let i = 0; i < month - 1; i++) {
    daysPassed += daysInMonth[i];
  }
  
  const daysRemaining = totalDays - daysPassed;
  const percentagePassed = ((daysPassed / totalDays) * 100).toFixed(2);
  const percentageRemaining = ((daysRemaining / totalDays) * 100).toFixed(2);

  return {
    year,
    timezone,
    totalDays,
    daysPassed,
    daysRemaining,
    percentagePassed: parseFloat(percentagePassed),
    percentageRemaining: parseFloat(percentageRemaining)
  };
}

app.listen(PORT, () => {
  console.log(`🚀 Finite API running on http://localhost:${PORT}`);
});

module.exports = { getYearStats, getMonthStats, getQuarterStats, getDecadeStats };
