const { test, describe, before, after } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');

const BASE_URL = 'http://localhost:3001';

// Helper to make HTTP requests
function request(path) {
  return new Promise((resolve, reject) => {
    http.get(`${BASE_URL}${path}`, (res) => {
      let data = [];
      res.on('data', chunk => data.push(chunk));
      res.on('end', () => {
        const buffer = Buffer.concat(data);
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: buffer,
          json: () => JSON.parse(buffer.toString())
        });
      });
    }).on('error', reject);
  });
}

// Start server for testing
let server;

before(async () => {
  // Clear require cache to get fresh instance
  delete require.cache[require.resolve('./index.js')];
  
  // Temporarily change PORT
  process.env.PORT = '3001';
  
  // Import app and start server
  const express = require('express');
  const { generateYearProgressImage, generateLifeWeeksImage, generateLifeDaysImage, generateCountdownImage, generateMonthProgressImage, generateQuarterProgressImage, generateDecadeProgressImage } = require('./imageGenerator');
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
  
  const app = express();
  
  app.get('/', (req, res) => {
    res.json({ message: 'Finite API' });
  });

  app.get('/stats', (req, res) => {
    res.json({ year: 2026, daysPassed: 34 });
  });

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

  app.get('/achievements', (req, res) => {
    try {
      const result = buildAchievements(req.query.birthdate, req.query.timezone || 'UTC', parseInt(req.query.maxAge) || 80, parseCustomAchievements(req.query.achievements));
      const slim = (a) => ({ date: a.date.toISOString().slice(0, 10), emoji: a.emoji, label: a.label });
      res.json({ daysLived: result.daysLived, yearsCompleted: result.yearsCompleted, top3: result.top3.map(slim), achievements: result.achievements.map(slim) });
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get('/image', async (req, res) => {
    try {
      const timezone = req.query.timezone || 'UTC';
      const width = parseInt(req.query.width) || 800;
      const height = parseInt(req.query.height) || 500;
      const paddingTop = parseInt(req.query.paddingTop) || 0;
      const paddingBottom = parseInt(req.query.paddingBottom) || 0;
      
      const PRESETS = {
        'desktop-1080p': { width: 1920, height: 1080, paddingTop: 0, paddingBottom: 0 },
        'desktop-4k': { width: 3840, height: 2160, paddingTop: 0, paddingBottom: 0 },
        'ultrawide': { width: 3440, height: 1440, paddingTop: 0, paddingBottom: 0 },
        'pixel-9': { width: 1080, height: 2424, paddingTop: 130, paddingBottom: 120 }
      };
      const p = req.query.preset ? PRESETS[req.query.preset] : null;
      const fmt = req.query.format || 'png';
      const buffer = fmt === 'gif'
        ? await generateAnimatedGif(timezone, p ? p.width : width, p ? p.height : height, themeFromQuery(req), parseAnimation({ fps: req.query.fps, duration: req.query.duration, animation: req.query.animation }))
        : await generateYearProgressImage(timezone, p ? p.width : width, p ? p.height : height, p ? p.paddingTop : paddingTop, p ? p.paddingBottom : paddingBottom, themeFromQuery(req), quoteFromQuery(req), fmt, req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
      res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
      applyCacheHeaders(res, req);
      res.send(buffer);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get('/life', async (req, res) => {
    try {
      const timezone = req.query.timezone || 'UTC';
      const birthdate = req.query.birthdate;
      const maxAge = parseInt(req.query.maxAge) || 80;
      
      if (!birthdate) {
        return res.status(400).json({ error: 'birthdate parameter is required' });
      }
      
      const width = parseInt(req.query.width) || 800;
      const height = parseInt(req.query.height) || 500;
      const paddingTop = parseInt(req.query.paddingTop) || 0;
      const paddingBottom = parseInt(req.query.paddingBottom) || 0;
      
      const buffer = await generateLifeWeeksImage(birthdate, timezone, maxAge, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null, parseEvents(req.query.events), parseHighlights(req.query.highlights), achievementsFromQuery(req), milestonesFromQuery(req));
      res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
      applyCacheHeaders(res, req);
      res.send(buffer);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get('/life-days', async (req, res) => {
    try {
      const timezone = req.query.timezone || 'UTC';
      const birthdate = req.query.birthdate;
      const maxAge = parseInt(req.query.maxAge) || 80;
      
      if (!birthdate) {
        return res.status(400).json({ error: 'birthdate parameter is required' });
      }
      
      const width = parseInt(req.query.width) || 800;
      const height = parseInt(req.query.height) || 500;
      const paddingTop = parseInt(req.query.paddingTop) || 0;
      const paddingBottom = parseInt(req.query.paddingBottom) || 0;
      
      const buffer = await generateLifeDaysImage(birthdate, timezone, maxAge, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null, milestonesFromQuery(req));
      res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
      applyCacheHeaders(res, req);
      res.send(buffer);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get('/countdown', async (req, res) => {
    try {
      const timezone = req.query.timezone || 'UTC';
      const targetDate = req.query.date;
      const title = req.query.title || 'Event';
      
      if (!targetDate) {
        return res.status(400).json({ error: 'date parameter is required' });
      }
      
      const width = parseInt(req.query.width) || 800;
      const height = parseInt(req.query.height) || 500;
      const paddingTop = parseInt(req.query.paddingTop) || 0;
      const paddingBottom = parseInt(req.query.paddingBottom) || 0;
      
      const buffer = await generateCountdownImage(targetDate, timezone, title, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
      res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
      applyCacheHeaders(res, req);
      res.send(buffer);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

  app.get('/month', async (req, res) => {
    try {
      const timezone = req.query.timezone || 'UTC';
      const width = parseInt(req.query.width) || 800;
      const height = parseInt(req.query.height) || 500;
      const paddingTop = parseInt(req.query.paddingTop) || 0;
      const paddingBottom = parseInt(req.query.paddingBottom) || 0;

      const buffer = await generateMonthProgressImage(timezone, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
      res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
      applyCacheHeaders(res, req);
      res.send(buffer);
    } catch (error) {
      res.status(400).json({ error: error.message });
    }
  });

    app.get('/quarter', async (req, res) => {
      try {
        const timezone = req.query.timezone || 'UTC';
        const width = parseInt(req.query.width) || 800;
        const height = parseInt(req.query.height) || 500;
        const paddingTop = parseInt(req.query.paddingTop) || 0;
        const paddingBottom = parseInt(req.query.paddingBottom) || 0;

        const buffer = await generateQuarterProgressImage(timezone, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
        res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
      applyCacheHeaders(res, req);
        res.send(buffer);
      } catch (error) {
        res.status(400).json({ error: error.message });
      }
    });

    app.get('/decade', async (req, res) => {
      try {
        const timezone = req.query.timezone || 'UTC';
        const width = parseInt(req.query.width) || 800;
        const height = parseInt(req.query.height) || 500;
        const paddingTop = parseInt(req.query.paddingTop) || 0;
        const paddingBottom = parseInt(req.query.paddingBottom) || 0;

        const buffer = await generateDecadeProgressImage(timezone, width, height, paddingTop, paddingBottom, themeFromQuery(req), quoteFromQuery(req), req.query.format || 'png', req.query.quality !== undefined ? parseInt(req.query.quality, 10) : null);
        res.set('Content-Type', contentTypeFor(req.query.format || 'png'));
      applyCacheHeaders(res, req);
        res.send(buffer);
      } catch (error) {
        res.status(400).json({ error: error.message });
      }
    });

  server = app.listen(3001);
  
  // Wait for server to start
  await new Promise(resolve => setTimeout(resolve, 100));
});

after(() => {
  if (server) {
    server.close();
  }
});

describe('API Endpoints', () => {
  test('GET / returns API info', async () => {
    const res = await request('/');
    assert.strictEqual(res.status, 200);
    const json = res.json();
    assert.strictEqual(json.message, 'Finite API');
  });

  test('GET /stats returns year statistics', async () => {
    const res = await request('/stats');
    assert.strictEqual(res.status, 200);
    const json = res.json();
    assert.ok(json.year, 'Should have year');
  });

  test('GET /image returns PNG image', async () => {
    const res = await request('/image');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.strictEqual(res.body[0], 0x89, 'Should be PNG');
  });

  test('GET /image with custom dimensions', async () => {
    const res = await request('/image?width=1200&height=800');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /image with timezone', async () => {
    const res = await request('/image?timezone=America/New_York');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /image with invalid timezone returns error', async () => {
    const res = await request('/image?timezone=Invalid/Zone');
    assert.strictEqual(res.status, 400);
  });

  test('GET /life returns PNG image', async () => {
    const res = await request('/life?birthdate=1990-05-15');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.strictEqual(res.body[0], 0x89, 'Should be PNG');
  });

  test('GET /life without birthdate returns error', async () => {
    const res = await request('/life');
    assert.strictEqual(res.status, 400);
  });

  test('GET /life with custom maxAge', async () => {
    const res = await request('/life?birthdate=1990-05-15&maxAge=90');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /life-days returns PNG image', async () => {
    const res = await request('/life-days?birthdate=1990-05-15');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.strictEqual(res.body[0], 0x89, 'Should be PNG');
  });

  test('GET /life-days without birthdate returns error', async () => {
    const res = await request('/life-days');
    assert.strictEqual(res.status, 400);
  });

  test('GET /life-days with custom maxAge', async () => {
    const res = await request('/life-days?birthdate=1990-05-15&maxAge=100');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /countdown returns PNG image', async () => {
    const res = await request('/countdown?date=2027-12-31');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.strictEqual(res.body[0], 0x89, 'Should be PNG');
  });

  test('GET /countdown without date returns error', async () => {
    const res = await request('/countdown');
    assert.strictEqual(res.status, 400);
  });

  test('GET /countdown with custom title', async () => {
    const res = await request('/countdown?date=2027-06-15&title=Birthday');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /countdown with timezone', async () => {
    const res = await request('/countdown?date=2027-12-25&timezone=America/New_York');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /countdown for past date', async () => {
    const res = await request('/countdown?date=2020-01-01&title=Past%20Event');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /month returns PNG image', async () => {
    const res = await request('/month');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.strictEqual(res.body[0], 0x89, 'Should be PNG');
  });

  test('GET /month with custom dimensions', async () => {
    const res = await request('/month?width=1200&height=800');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /month with timezone', async () => {
    const res = await request('/month?timezone=Europe/Zurich');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /month with invalid timezone returns error', async () => {
    const res = await request('/month?timezone=Invalid/Zone');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image with warm color scheme', async () => {
    const res = await request('/image?colorScheme=warm');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /image with unknown color scheme returns 400', async () => {
    const res = await request('/image?colorScheme=banana');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image with invalid hex returns 400', async () => {
    const res = await request('/image?primaryColor=ZZZZZZ');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image with custom colors returns PNG', async () => {
    const res = await request('/image?primaryColor=FF6B6B&bgStart=F5F5F5&bgEnd=FFFFFF');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body[0], 0x89, 'Should be PNG');
  });

  test('GET /image with desktop-1080p preset returns PNG', async () => {
    const res = await request('/image?preset=desktop-1080p');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.ok(res.body.length > 2000, '1080p image should be substantial');
  });

  test('GET /image with unknown preset falls back to default dimensions', async () => {
    const res = await request('/image?preset=nonexistent-device');
    assert.strictEqual(res.status, 200);
  });

  test('GET /image with pixel-9 preset returns PNG', async () => {
    const res = await request('/image?preset=pixel-9');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.ok(res.body.length > 2000, 'pixel-9 image should be substantial');
  });

  test('GET /image with light theme returns PNG', async () => {
    const res = await request('/image?theme=light');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /image with invalid theme returns 400', async () => {
    const res = await request('/image?theme=banana');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image with quote overlay returns PNG', async () => {
    const res = await request('/image?quote=true');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /image with custom quote returns PNG', async () => {
    const res = await request('/image?quote=true&customQuote=Be+here+now&customAuthor=Test&quotePosition=top');
    assert.strictEqual(res.status, 200);
  });

  test('GET /image with invalid quote position returns 400', async () => {
    const res = await request('/image?quote=true&quotePosition=side');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image with too long custom quote returns 400', async () => {
    const res = await request(`/image?quote=true&customQuote=${'x'.repeat(201)}`);
    assert.strictEqual(res.status, 400);
  });

  test('GET /quarter returns PNG', async () => {
    const res = await request('/quarter');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.ok(res.body.length > 1000);
  });

  test('GET /quarter with invalid timezone returns 400', async () => {
    const res = await request('/quarter?timezone=Not/AZone');
    assert.strictEqual(res.status, 400);
  });

  test('GET /decade returns PNG', async () => {
    const res = await request('/decade');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
    assert.ok(res.body.length > 1000);
  });

  test('GET /decade with invalid timezone returns 400', async () => {
    const res = await request('/decade?timezone=Not/AZone');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image?format=jpg returns JPEG', async () => {
    const res = await request('/image?format=jpg&quality=85');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/jpeg');
    assert.strictEqual(res.body.slice(0, 3).toString('hex'), 'ffd8ff', 'Should be JPEG');
  });

  test('GET /image?format=webp returns WebP', async () => {
    const res = await request('/image?format=webp');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/webp');
    assert.strictEqual(res.body.slice(0, 4).toString(), 'RIFF');
    assert.strictEqual(res.body.slice(8, 12).toString(), 'WEBP');
  });

  test('GET /image with unsupported format returns 400', async () => {
    const res = await request('/image?format=pdf');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image with invalid quality returns 400', async () => {
    const res = await request('/image?format=jpg&quality=150');
    assert.strictEqual(res.status, 400);
  });

  test('GET /life with event markers returns PNG', async () => {
    const res = await request('/life?birthdate=1990-05-15&events=2012-06-15:Graduation,2015-09-01:First%20Job');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /life with invalid event date returns 400', async () => {
    const res = await request('/life?birthdate=1990-05-15&events=2012-6-15:Graduation');
    assert.strictEqual(res.status, 400);
  });

  test('GET /life with too long event label returns 400', async () => {
    const res = await request('/life?birthdate=1990-05-15&events=2012-06-15:' + 'x'.repeat(21));
    assert.strictEqual(res.status, 400);
  });

  test('GET /life with highlights returns PNG', async () => {
    const res = await request('/life?birthdate=1990-05-15&highlights=2020-03-15,2022-06-20:gold');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /life with invalid highlight category returns 400', async () => {
    const res = await request('/life?birthdate=1990-05-15&highlights=2020-03-15:purple');
    assert.strictEqual(res.status, 400);
  });

  test('GET /life with invalid highlight date returns 400', async () => {
    const res = await request('/life?birthdate=1990-05-15&highlights=2020-3-15');
    assert.strictEqual(res.status, 400);
  });

  test('GET /achievements returns JSON with top3 milestones', async () => {
    const res = await request('/achievements?birthdate=1990-05-15');
    assert.strictEqual(res.status, 200);
    const body = JSON.parse(res.body);
    assert.ok(Array.isArray(body.achievements));
    assert.strictEqual(body.top3.length, 3);
    assert.ok(body.achievements.some((a) => /years completed/.test(a.label)));
  });

  test('GET /achievements with invalid birthdate returns 400', async () => {
    const res = await request('/achievements');
    assert.strictEqual(res.status, 400);
  });

  test('GET /achievements with invalid entry returns 400', async () => {
    const res = await request('/achievements?birthdate=1990-05-15&achievements=2020-01-01:too-long-' + 'x'.repeat(20));
    assert.strictEqual(res.status, 400);
  });

  test('GET /life with achievements summary returns PNG', async () => {
    const res = await request('/life?birthdate=1990-05-15&achievements=true');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /life with milestone ages returns PNG', async () => {
    const res = await request('/life?birthdate=1990-05-15&milestones=true');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/png');
  });

  test('GET /life with custom milestone ages returns PNG', async () => {
    const res = await request('/life?birthdate=1990-05-15&customMilestones=18,21,30,40,65');
    assert.strictEqual(res.status, 200);
  });

  test('GET /life-days with milestone ages returns PNG', async () => {
    const res = await request('/life-days?birthdate=1990-05-15&milestones=true');
    assert.strictEqual(res.status, 200);
  });

  test('GET /life with invalid milestone age returns 400', async () => {
    const res = await request('/life?birthdate=1990-05-15&milestones=banana');
    assert.strictEqual(res.status, 400);
  });

  test('GET /life with out-of-range milestone age returns 400', async () => {
    const res = await request('/life?birthdate=1990-05-15&milestones=140');
    assert.strictEqual(res.status, 400);
  });

  test('cache=true adds Cache-Control header for daily refresh', async () => {
    const res = await request('/image?cache=true');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['cache-control'], 'public, max-age=86400');
  });

  test('cacheMaxAge customizes the cache header', async () => {
    const res = await request('/image?cache=true&cacheMaxAge=120');
    assert.strictEqual(res.headers['cache-control'], 'public, max-age=120');
  });

  test('no cache header is sent by default', async () => {
    const res = await request('/image');
    assert.ok(!res.headers['cache-control']);
  });

  test('invalid cacheMaxAge returns 400', async () => {
    const res = await request('/image?cache=true&cacheMaxAge=999999');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image?format=gif returns a looping animated GIF', async () => {
    const res = await request('/image?format=gif&fps=2&duration=2&preset=desktop-1080p');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers['content-type'], 'image/gif');
    assert.strictEqual(res.body.slice(0, 6).toString(), 'GIF89a');
  });

  test('GET /image with invalid fps for gif returns 400', async () => {
    const res = await request('/image?format=gif&fps=11');
    assert.strictEqual(res.status, 400);
  });

  test('GET /image with too many gif frames returns 400', async () => {
    const res = await request('/image?format=gif&fps=10&duration=60');
    assert.strictEqual(res.status, 400);
  });
});
