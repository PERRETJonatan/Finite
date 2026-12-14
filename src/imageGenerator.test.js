const { test, describe } = require('node:test');
const assert = require('node:assert');
const { generateYearProgressImage, generateLifeWeeksImage, generateLifeDaysImage, generateCountdownImage, generateMonthProgressImage, getMonthStats } = require('./imageGenerator');

describe('Year Progress Image', () => {
  test('generates a valid PNG buffer', async () => {
    const buffer = await generateYearProgressImage('UTC', 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
    assert.ok(buffer.length > 0, 'Buffer should not be empty');
    // PNG magic bytes
    assert.strictEqual(buffer[0], 0x89, 'Should start with PNG magic byte');
    assert.strictEqual(buffer[1], 0x50, 'Should have P');
    assert.strictEqual(buffer[2], 0x4E, 'Should have N');
    assert.strictEqual(buffer[3], 0x47, 'Should have G');
  });

  test('generates image with custom dimensions', async () => {
    const buffer = await generateYearProgressImage('UTC', 1200, 800, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
    assert.ok(buffer.length > 0, 'Buffer should not be empty');
  });

  test('generates image with padding', async () => {
    const buffer = await generateYearProgressImage('UTC', 1170, 2532, 200, 300);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
    assert.ok(buffer.length > 0, 'Buffer should not be empty');
  });

  test('works with different timezones', async () => {
    const timezones = ['America/New_York', 'Europe/London', 'Asia/Tokyo'];
    for (const tz of timezones) {
      const buffer = await generateYearProgressImage(tz, 800, 500, 0, 0);
      assert.ok(buffer instanceof Buffer, `Should work with ${tz}`);
    }
  });

  test('throws error for invalid timezone', async () => {
    await assert.rejects(
      async () => generateYearProgressImage('Invalid/Timezone', 800, 500, 0, 0),
      { message: 'Invalid timezone' }
    );
  });
});

describe('Life Weeks Image', () => {
  test('generates a valid PNG buffer', async () => {
    const buffer = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
    assert.ok(buffer.length > 0, 'Buffer should not be empty');
    // PNG magic bytes
    assert.strictEqual(buffer[0], 0x89, 'Should start with PNG magic byte');
  });

  test('generates image with custom max age', async () => {
    const buffer = await generateLifeWeeksImage('1990-05-15', 'UTC', 90, 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
  });

  test('generates image with iPhone preset dimensions', async () => {
    const buffer = await generateLifeWeeksImage('1990-05-15', 'UTC', 80, 1290, 2796, 220, 340);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
  });

  test('works with different timezones', async () => {
    const buffer = await generateLifeWeeksImage('1990-05-15', 'America/New_York', 80, 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should work with timezone');
  });

  test('throws error for invalid timezone', async () => {
    await assert.rejects(
      async () => generateLifeWeeksImage('1990-05-15', 'Invalid/Timezone', 80, 800, 500, 0, 0),
      { message: 'Invalid timezone' }
    );
  });

  test('throws error for invalid birthdate', async () => {
    await assert.rejects(
      async () => generateLifeWeeksImage('invalid-date', 'UTC', 80, 800, 500, 0, 0),
      { message: 'Invalid birthdate' }
    );
  });
});

describe('Life Days Image', () => {
  test('generates a valid PNG buffer', async () => {
    const buffer = await generateLifeDaysImage('1990-05-15', 'UTC', 80, 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
    assert.ok(buffer.length > 0, 'Buffer should not be empty');
    // PNG magic bytes
    assert.strictEqual(buffer[0], 0x89, 'Should start with PNG magic byte');
  });

  test('generates image with custom max age', async () => {
    const buffer = await generateLifeDaysImage('1990-05-15', 'UTC', 100, 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
  });

  test('generates image with iPhone preset dimensions', async () => {
    const buffer = await generateLifeDaysImage('1990-05-15', 'UTC', 80, 1290, 2796, 220, 340);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
  });

  test('works with different birthdates', async () => {
    const dates = ['2000-01-01', '1985-12-25', '1970-06-15'];
    for (const date of dates) {
      const buffer = await generateLifeDaysImage(date, 'UTC', 80, 800, 500, 0, 0);
      assert.ok(buffer instanceof Buffer, `Should work with birthdate ${date}`);
    }
  });

  test('throws error for invalid timezone', async () => {
    await assert.rejects(
      async () => generateLifeDaysImage('1990-05-15', 'Invalid/Timezone', 80, 800, 500, 0, 0),
      { message: 'Invalid timezone' }
    );
  });

  test('throws error for invalid birthdate', async () => {
    await assert.rejects(
      async () => generateLifeDaysImage('not-a-date', 'UTC', 80, 800, 500, 0, 0),
      { message: 'Invalid birthdate' }
    );
  });
});

describe('Countdown Image', () => {
  test('generates a valid PNG buffer for future date', async () => {
    const buffer = await generateCountdownImage('2027-12-31', 'UTC', 'New Year', 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
    assert.ok(buffer.length > 0, 'Buffer should not be empty');
    // PNG magic bytes
    assert.strictEqual(buffer[0], 0x89, 'Should start with PNG magic byte');
    assert.strictEqual(buffer[1], 0x50, 'Should have P');
    assert.strictEqual(buffer[2], 0x4E, 'Should have N');
    assert.strictEqual(buffer[3], 0x47, 'Should have G');
  });

  test('generates image for past date', async () => {
    const buffer = await generateCountdownImage('2020-01-01', 'UTC', 'Past Event', 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
  });

  test('generates image with custom title', async () => {
    const buffer = await generateCountdownImage('2027-06-15', 'UTC', 'My Birthday 🎂', 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
  });

  test('generates image with iPhone preset dimensions', async () => {
    const buffer = await generateCountdownImage('2027-12-25', 'UTC', 'Christmas', 1290, 2796, 220, 340);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
  });

  test('works with different timezones', async () => {
    const timezones = ['America/New_York', 'Europe/London', 'Asia/Tokyo'];
    for (const tz of timezones) {
      const buffer = await generateCountdownImage('2027-07-04', tz, 'Event', 800, 500, 0, 0);
      assert.ok(buffer instanceof Buffer, `Should work with ${tz}`);
    }
  });

  test('throws error for invalid timezone', async () => {
    await assert.rejects(
      async () => generateCountdownImage('2027-12-31', 'Invalid/Timezone', 'Event', 800, 500, 0, 0),
      { message: 'Invalid timezone' }
    );
  });

  test('throws error for invalid target date', async () => {
    await assert.rejects(
      async () => generateCountdownImage('not-a-date', 'UTC', 'Event', 800, 500, 0, 0),
      { message: 'Invalid target date' }
    );
  });
});

describe('Month Progress Image', () => {
  test('generates a valid PNG buffer', async () => {
    const buffer = await generateMonthProgressImage('UTC', 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
    assert.ok(buffer.length > 0, 'Buffer should not be empty');
    assert.strictEqual(buffer[0], 0x89, 'Should start with PNG magic byte');
    assert.strictEqual(buffer[1], 0x50, 'Should have P');
    assert.strictEqual(buffer[2], 0x4E, 'Should have N');
    assert.strictEqual(buffer[3], 0x47, 'Should have G');
  });

  test('generates valid PNG with max dimensions', async () => {
    const buffer = await generateMonthProgressImage('UTC', 3000, 4000, 100, 100);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
    assert.strictEqual(buffer[0], 0x89, 'Should start with PNG magic byte');
  });

  test('works with different timezones', async () => {
    const buffer = await generateMonthProgressImage('America/New_York', 800, 500, 0, 0);
    assert.ok(buffer instanceof Buffer, 'Should return a Buffer');
  });

  test('throws error for invalid timezone', async () => {
    await assert.rejects(
      async () => generateMonthProgressImage('Invalid/Timezone', 800, 500, 0, 0),
      { message: 'Invalid timezone' }
    );
  });
});

describe('getMonthStats', () => {
  test('returns complete month stats for UTC', () => {
    const stats = getMonthStats('UTC');
    assert.ok(stats.year >= 2020, 'Year should be sane');
    assert.ok(stats.month >= 1 && stats.month <= 12, 'Month should be 1-12');
    assert.ok(typeof stats.monthName === 'string' && stats.monthName.length > 0, 'Month name should be non-empty');
    assert.ok(stats.totalDays >= 28 && stats.totalDays <= 31, 'Month should have 28-31 days');
    assert.strictEqual(stats.daysPassed + stats.daysRemaining, stats.totalDays, 'Days should add up');
    assert.ok(stats.daysPassed >= 1 && stats.daysPassed <= stats.totalDays, 'Days passed should be within the month');
  });

  test('percentages add up to ~100', () => {
    const stats = getMonthStats('Europe/Zurich');
    const total = stats.percentagePassed + stats.percentageRemaining;
    assert.ok(Math.abs(total - 100) < 0.2, `Percentages should sum to ~100, got ${total}`);
  });

  test('throws error for invalid timezone', () => {
    assert.throws(() => getMonthStats('Invalid/Timezone'), { message: 'Invalid timezone' });
  });
});
