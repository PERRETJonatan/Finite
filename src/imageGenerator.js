const { createCanvas } = require('@napi-rs/canvas');
const { resolveTheme, ensureContrast, mix, THEMES } = require('./themes');
const { CATEGORY_COLORS } = require('./highlights');
const { MS_PER_WEEK } = require('./achievements');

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
  const percentagePassed = ((daysPassed / totalDays) * 100).toFixed(1);
  const percentageRemaining = ((daysRemaining / totalDays) * 100).toFixed(1);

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

function getMonthStats(timezone = 'UTC') {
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
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];

  const daysPassed = day;
  const daysRemaining = daysInMonth - day;
  const percentagePassed = ((daysPassed / daysInMonth) * 100).toFixed(1);
  const percentageRemaining = ((daysRemaining / daysInMonth) * 100).toFixed(1);

  const monthName = new Intl.DateTimeFormat('en', { timeZone: timezone, month: 'long' }).format(now);

  return {
    year,
    month,
    monthName,
    timezone,
    totalDays: daysInMonth,
    daysPassed,
    daysRemaining,
    percentagePassed: parseFloat(percentagePassed),
    percentageRemaining: parseFloat(percentageRemaining)
  };
}

async function generateYearProgressImage(timezone = 'UTC', width = 800, height = 500, paddingTop = 0, paddingBottom = 0, theme = null, quote = null, format = 'png', quality = null) {
  const stats = getYearStats(timezone);
  const t = theme || resolveTheme();
  
  const canvas = createCanvas(width, height);
  
  // Calculate content area (excluding padding for clock/widgets)
  const contentTop = paddingTop;
  const contentBottom = height - paddingBottom;
  const contentHeight = contentBottom - contentTop;
  
  // Scale based on content area
  const scaleX = width / 800;
  const scaleY = contentHeight / 500;
  const scale = Math.min(scaleX, scaleY);
  const ctx = canvas.getContext('2d');

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, t.bgStart);
  gradient.addColorStop(1, t.bgEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Title
  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(48 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`Year ${stats.year} Progress`, width / 2, contentTop + 70 * scaleY);

  // Progress bar background
  const barX = 50 * scaleX;
  const barY = contentTop + 100 * scaleY;
  const barWidth = width - 100 * scaleX;
  const barHeight = 50 * scale;
  const borderRadius = 25 * scale;

  ctx.fillStyle = t.barBg;
  roundRect(ctx, barX, barY, barWidth, barHeight, borderRadius);
  ctx.fill();

  // Progress bar fill
  const progressWidth = (stats.daysPassed / stats.totalDays) * barWidth;
  const progressGradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  progressGradient.addColorStop(0, t.primary);
  progressGradient.addColorStop(1, t.secondary);
  ctx.fillStyle = progressGradient;
  roundRect(ctx, barX, barY, progressWidth, barHeight, borderRadius);
  ctx.fill();

  // Progress percentage on bar
  ctx.fillStyle = t.textOnBar;
  ctx.font = `bold ${Math.round(24 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`${stats.percentagePassed}%`, width / 2, barY + barHeight * 0.7);

  // Stats cards
  const cardY = barY + barHeight + 20 * scale;
  const cardHeight = 120 * scale;
  const cardWidth = 220 * scale;
  const cardGap = 30 * scale;
  const startX = (width - (3 * cardWidth + 2 * cardGap)) / 2;

  // Days Passed Card
  drawCard(ctx, startX, cardY, cardWidth, cardHeight, t.primary, 'Days Passed', stats.daysPassed.toString(), scale, t);

  // Days Remaining Card
  drawCard(ctx, startX + cardWidth + cardGap, cardY, cardWidth, cardHeight, t.accent, 'Days Remaining', stats.daysRemaining.toString(), scale, t);

  // Percentage Remaining Card
  drawCard(ctx, startX + 2 * (cardWidth + cardGap), cardY, cardWidth, cardHeight, t.tertiary, 'Remaining', `${stats.percentageRemaining}%`, scale, t);

  // Days dots visualization
  const dotsStartY = cardY + cardHeight + 40 * scale;
  const dotsAreaWidth = width - 80 * scaleX;
  const dotsAreaHeight = contentBottom - dotsStartY - 20 * scale;
  const dotsStartX = 40 * scaleX;
  
  // Calculate optimal grid layout for dots
  const totalDots = stats.totalDays;
  const aspectRatio = dotsAreaWidth / dotsAreaHeight;
  
  // Find the best number of columns to fill the area nicely
  let cols = Math.ceil(Math.sqrt(totalDots * aspectRatio));
  let rows = Math.ceil(totalDots / cols);
  
  // Adjust to fit better
  while (cols * rows < totalDots) {
    rows++;
  }
  
  // Calculate dot size and spacing
  const dotSpacingX = dotsAreaWidth / cols;
  const dotSpacingY = dotsAreaHeight / rows;
  const dotRadius = Math.min(dotSpacingX, dotSpacingY) * 0.35;
  
  // Draw all dots
  for (let i = 0; i < totalDots; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    
    const dotX = dotsStartX + col * dotSpacingX + dotSpacingX / 2;
    const dotY = dotsStartY + row * dotSpacingY + dotSpacingY / 2;
    
    ctx.beginPath();
    ctx.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
    
    if (i < stats.daysPassed) {
      // Passed days - gradient color
      const gradientProgress = i / totalDots;
      ctx.fillStyle = mix(t.primary, t.secondary, gradientProgress);
    } else {
      // Remaining days - grey
      ctx.fillStyle = t.upcoming;
    }
    
    ctx.fill();
  }

  if (quote) drawQuoteOverlay(ctx, quote, t, width, height, scale);
  return renderFormat(canvas, format, quality);
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCard(ctx, x, y, width, height, color, label, value, scale = 1, theme = null) {
  const t = theme || resolveTheme();
  // Accessibility guard: labels must stay readable on the (translucent) card surface
  const labelColor = ensureContrast(color, t._bgAvg, 3.0);

  // Card background
  ctx.fillStyle = t.cardFill;
  roundRect(ctx, x, y, width, height, 15 * scale);
  ctx.fill();

  // Card border
  ctx.strokeStyle = color;
  ctx.lineWidth = 3 * scale;
  roundRect(ctx, x, y, width, height, 15 * scale);
  ctx.stroke();

  // Value
  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(42 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(value, x + width / 2, y + height * 0.5);

  // Label
  ctx.fillStyle = labelColor;
  ctx.font = `${Math.round(18 * scale)}px Inter`;
  ctx.fillText(label, x + width / 2, y + height * 0.8);
}

function getLifeStats(birthdate, timezone = 'UTC', maxAge = 80) {
  // Validate timezone
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch (e) {
    throw new Error('Invalid timezone');
  }

  // Parse birthdate
  const [birthYear, birthMonth, birthDay] = birthdate.split('-').map(Number);
  if (!birthYear || !birthMonth || !birthDay) {
    throw new Error('Invalid birthdate');
  }

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const [nowYearStr, nowMonthStr, nowDayStr] = formatter.format(now).split('-');
  const nowYear = parseInt(nowYearStr);
  const nowMonth = parseInt(nowMonthStr);
  const nowDay = parseInt(nowDayStr);

  // Calculate weeks
  const birthDate = new Date(birthYear, birthMonth - 1, birthDay);
  const currentDate = new Date(nowYear, nowMonth - 1, nowDay);
  
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const weeksLived = Math.floor((currentDate - birthDate) / msPerWeek);
  const totalWeeks = maxAge * 52;
  const weeksRemaining = Math.max(0, totalWeeks - weeksLived);
  
  const currentAge = (currentDate - birthDate) / (365.25 * 24 * 60 * 60 * 1000);
  const percentageLived = ((weeksLived / totalWeeks) * 100).toFixed(1);

  return {
    birthdate,
    timezone,
    maxAge,
    currentAge: parseFloat(currentAge.toFixed(1)),
    totalWeeks,
    weeksLived,
    weeksRemaining,
    percentageLived: parseFloat(percentageLived)
  };
}

async function generateLifeWeeksImage(birthdate, timezone = 'UTC', maxAge = 80, width = 800, height = 500, paddingTop = 0, paddingBottom = 0, theme = null, quote = null, format = 'png', quality = null, events = null, highlights = null, achievements = null, milestones = null) {
  const stats = getLifeStats(birthdate, timezone, maxAge);
  const t = theme || resolveTheme();
  
  const canvas = createCanvas(width, height);
  
  // Calculate content area (excluding padding for clock/widgets)
  const contentTop = paddingTop;
  const contentBottom = height - paddingBottom;
  const contentHeight = contentBottom - contentTop;
  
  // Scale based on content area
  const scaleX = width / 800;
  const scaleY = contentHeight / 500;
  const scale = Math.min(scaleX, scaleY);
  const ctx = canvas.getContext('2d');

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, t.bgStart);
  gradient.addColorStop(1, t.bgEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Title
  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(44 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`Life in Weeks`, width / 2, contentTop + 60 * scaleY);
  
  // Subtitle with age
  ctx.fillStyle = t.textMuted;
  ctx.font = `${Math.round(22 * scale)}px Inter`;
  ctx.fillText(`${stats.currentAge} years old • ${stats.maxAge} year lifespan`, width / 2, contentTop + 95 * scaleY);

  // Top-3 achievement summary strip
  const summaryHeight = achievements && achievements.length ? 78 * scale : 0;

  if (achievements && achievements.length) {
    ctx.textAlign = 'left';
    ctx.font = `bold ${Math.round(13 * scale)}px Inter`;
    ctx.fillStyle = t.textMuted;
    ctx.fillText('Top achievements', 40 * scaleX, contentTop + 106 * scaleY);
    ctx.font = `${Math.round(14 * scale)}px Inter`;
    ctx.fillStyle = t.text;
    let summaryY = contentTop + 126 * scaleY;
    for (const a of achievements.slice(-3)) {
      ctx.fillText(`${a.emoji} ${a.label}`, 40 * scaleX, summaryY);
      summaryY += 18 * scaleY;
    }
  }

  // Stats cards
  const cardY = contentTop + (120 + summaryHeight) * scaleY;
  const cardHeight = 90 * scale;
  const cardWidth = 200 * scale;
  const cardGap = 25 * scale;
  const startX = (width - (3 * cardWidth + 2 * cardGap)) / 2;

  // Weeks Lived Card
  drawCard(ctx, startX, cardY, cardWidth, cardHeight, t.primary, 'Weeks Lived', stats.weeksLived.toLocaleString(), scale * 0.85, t);

  // Weeks Remaining Card
  drawCard(ctx, startX + cardWidth + cardGap, cardY, cardWidth, cardHeight, t.accent, 'Weeks Left', stats.weeksRemaining.toLocaleString(), scale * 0.85, t);

  // Percentage Card
  drawCard(ctx, startX + 2 * (cardWidth + cardGap), cardY, cardWidth, cardHeight, t.tertiary, 'Life Lived', `${stats.percentageLived}%`, scale * 0.85, t);

  // Weeks dots visualization
  const dotsStartY = cardY + cardHeight + 30 * scale;
  const dotsAreaWidth = width - 60 * scaleX;
  const dotsAreaHeight = contentBottom - dotsStartY - 46 * scale;
  const dotsStartX = 30 * scaleX;
  
  // Calculate optimal grid layout - 52 columns (weeks per year) x maxAge rows
  const cols = 52; // weeks per year
  const rows = stats.maxAge;
  
  // Calculate dot size and spacing
  const dotSpacingX = dotsAreaWidth / cols;
  const dotSpacingY = dotsAreaHeight / rows;
  const dotRadius = Math.min(dotSpacingX, dotSpacingY) * 0.4;
  
  // Age milestone decade bands + row labels
  if (milestones && milestones.length) {
    for (let decade = 0; decade * 10 < rows; decade++) {
      const bandTop = dotsStartY + decade * 10 * dotSpacingY;
      const bandH = Math.min(10 * dotSpacingY, dotsStartY + dotsAreaHeight - bandTop);
      if (bandH > 0 && decade % 2 === 0) {
        ctx.fillStyle = t.cardFill;
        roundRect(ctx, dotsStartX - 6 * scale, bandTop, dotsAreaWidth + 12 * scale, bandH, 6 * scale);
        ctx.fill();
      }
    }
    ctx.font = `bold ${Math.round(12 * scale)}px Inter`;
    ctx.textAlign = 'right';
    ctx.fillStyle = t.accent;
    for (const age of milestones) {
      if (age >= rows) continue;
      const rowY = dotsStartY + age * dotSpacingY + dotSpacingY / 2 + 4 * scale;
      ctx.fillText(String(age), width - 42 * scaleX, rowY);
    }
    ctx.textAlign = 'center';
  }

  // Draw all weeks as dots
  for (let year = 0; year < rows; year++) {
    for (let week = 0; week < cols; week++) {
      const weekIndex = year * 52 + week;
      if (weekIndex >= stats.totalWeeks) continue;
      
      const dotX = dotsStartX + week * dotSpacingX + dotSpacingX / 2;
      const dotY = dotsStartY + year * dotSpacingY + dotSpacingY / 2;
      
      ctx.beginPath();
      ctx.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
      
      if (weekIndex < stats.weeksLived) {
        // Lived weeks - gradient from blue to purple
        const gradientProgress = weekIndex / stats.totalWeeks;
        const r = Math.round(102 + (240 - 102) * gradientProgress);
        const g = Math.round(126 + (147 - 126) * gradientProgress);
        const b = Math.round(234 + (251 - 234) * gradientProgress);
        ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      } else {
        // Remaining weeks - grey
        ctx.fillStyle = t.upcoming;
      }
      
      if (milestones && milestones.includes(year)) ctx.fillStyle = t.accent;
      ctx.fill();
    }
  }

  // Event markers: ring around the event's week + legend row
  if (events && events.length) {
    const msPerWeek = 7 * 24 * 60 * 60 * 1000;
    const [by, bm, bd] = birthdate.split('-').map(Number);
    const birthDate = new Date(by, bm - 1, bd);

    ctx.strokeStyle = t.text;
    ctx.lineWidth = Math.max(1, Math.round(2 * scale));
    for (const ev of events) {
      const weekIndex = Math.floor((ev.date - birthDate) / msPerWeek);
      if (weekIndex < 0 || weekIndex >= stats.totalWeeks) continue;
      const year = Math.floor(weekIndex / 52);
      const week = weekIndex % 52;
      const dotX = dotsStartX + week * dotSpacingX + dotSpacingX / 2;
      const dotY = dotsStartY + year * dotSpacingY + dotSpacingY / 2;
      ctx.beginPath();
      ctx.arc(dotX, dotY, dotRadius + 2 * scale, 0, Math.PI * 2);
      ctx.stroke();
    }

    const eventLegendY = contentBottom - (highlights && highlights.length ? 40 : 14) * scale;
    ctx.font = `${Math.round(14 * scale)}px Inter`;
    ctx.textAlign = 'left';
    let legendX = dotsStartX;
    for (const ev of events.slice(0, 5)) {
      if (legendX > width - 120 * scaleX) break;
      ctx.strokeStyle = t.text;
      ctx.lineWidth = Math.max(1, Math.round(2 * scale));
      ctx.beginPath();
      ctx.arc(legendX + 6 * scale, eventLegendY - 4 * scale, 4 * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = t.textMuted;
      ctx.fillText(ev.label, legendX + 14 * scale, eventLegendY);
      legendX += ctx.measureText(ev.label).width + 30 * scale;
    }
  }

  // Highlighted weeks: colored fill + legend row
  if (highlights && highlights.length) {
    const msPerWeek = 7 * 24 * 60 * 60 * 1000;
    const [by, bm, bd] = birthdate.split('-').map(Number);
    const birthDate = new Date(by, bm - 1, bd);

    for (const hl of highlights) {
      const weekIndex = Math.floor((hl.date - birthDate) / msPerWeek);
      if (weekIndex < 0 || weekIndex >= stats.totalWeeks) continue;
      const year = Math.floor(weekIndex / 52);
      const week = weekIndex % 52;
      const dotX = dotsStartX + week * dotSpacingX + dotSpacingX / 2;
      const dotY = dotsStartY + year * dotSpacingY + dotSpacingY / 2;
      ctx.fillStyle = hl.color;
      ctx.beginPath();
      ctx.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    const highlightLegendY = contentBottom - 14 * scale;
    ctx.font = `${Math.round(14 * scale)}px Inter`;
    ctx.textAlign = 'left';
    const seen = [...new Set(highlights.map((h) => h.category))];
    let hlLegendX = dotsStartX;
    for (const category of seen) {
      if (hlLegendX > width - 120 * scaleX) break;
      ctx.fillStyle = CATEGORY_COLORS[category];
      roundRect(ctx, hlLegendX, highlightLegendY - 12 * scale, 12 * scale, 12 * scale, 3 * scale);
      ctx.fill();
      ctx.fillStyle = t.textMuted;
      ctx.fillText(category, hlLegendX + 18 * scale, highlightLegendY);
      hlLegendX += ctx.measureText(category).width + 34 * scale;
    }
  }

  // Achievement markers: emoji at the achievement week
  if (achievements && achievements.length) {
    const [by, bm, bd] = birthdate.split('-').map(Number);
    const birthDate = new Date(by, bm - 1, bd);
    ctx.font = `${Math.round(11 * scale)}px Inter`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = t.text;
    for (const a of achievements) {
      const weekIndex = Math.floor((a.date - birthDate) / MS_PER_WEEK);
      if (weekIndex < 0 || weekIndex >= stats.totalWeeks) continue;
      const year = Math.floor(weekIndex / 52);
      const week = weekIndex % 52;
      const dotX = dotsStartX + week * dotSpacingX + dotSpacingX / 2;
      const dotY = dotsStartY + year * dotSpacingY + dotSpacingY / 2;
      ctx.fillText(a.emoji, dotX, dotY);
    }
    ctx.textBaseline = 'alphabetic';
  }

  if (quote) drawQuoteOverlay(ctx, quote, t, width, height, scale);
  return renderFormat(canvas, format, quality);
}

function getLifeDaysStats(birthdate, timezone = 'UTC', maxAge = 80) {
  // Validate timezone
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch (e) {
    throw new Error('Invalid timezone');
  }

  // Parse birthdate
  const [birthYear, birthMonth, birthDay] = birthdate.split('-').map(Number);
  if (!birthYear || !birthMonth || !birthDay) {
    throw new Error('Invalid birthdate');
  }

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const [nowYearStr, nowMonthStr, nowDayStr] = formatter.format(now).split('-');
  const nowYear = parseInt(nowYearStr);
  const nowMonth = parseInt(nowMonthStr);
  const nowDay = parseInt(nowDayStr);

  // Calculate days
  const birthDate = new Date(birthYear, birthMonth - 1, birthDay);
  const currentDate = new Date(nowYear, nowMonth - 1, nowDay);
  
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysLived = Math.floor((currentDate - birthDate) / msPerDay);
  const totalDays = Math.round(maxAge * 365.25);
  const daysRemaining = Math.max(0, totalDays - daysLived);
  
  const currentAge = (currentDate - birthDate) / (365.25 * 24 * 60 * 60 * 1000);
  const percentageLived = ((daysLived / totalDays) * 100).toFixed(1);

  return {
    birthdate,
    timezone,
    maxAge,
    currentAge: parseFloat(currentAge.toFixed(1)),
    totalDays,
    daysLived,
    daysRemaining,
    percentageLived: parseFloat(percentageLived)
  };
}

async function generateLifeDaysImage(birthdate, timezone = 'UTC', maxAge = 80, width = 800, height = 500, paddingTop = 0, paddingBottom = 0, theme = null, quote = null, format = 'png', quality = null, milestones = null) {
  const stats = getLifeDaysStats(birthdate, timezone, maxAge);
  const t = theme || resolveTheme();
  
  const canvas = createCanvas(width, height);
  
  // Calculate content area (excluding padding for clock/widgets)
  const contentTop = paddingTop;
  const contentBottom = height - paddingBottom;
  const contentHeight = contentBottom - contentTop;
  
  // Scale based on content area
  const scaleX = width / 800;
  const scaleY = contentHeight / 500;
  const scale = Math.min(scaleX, scaleY);
  const ctx = canvas.getContext('2d');

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, t.bgStart);
  gradient.addColorStop(1, t.bgEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Title
  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(44 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`Life in Days`, width / 2, contentTop + 60 * scaleY);
  
  // Subtitle with age
  ctx.fillStyle = t.textMuted;
  ctx.font = `${Math.round(22 * scale)}px Inter`;
  ctx.fillText(`${stats.currentAge} years old • ${stats.maxAge} year lifespan`, width / 2, contentTop + 95 * scaleY);

  // Stats cards
  const cardY = contentTop + 120 * scaleY;
  const cardHeight = 90 * scale;
  const cardWidth = 200 * scale;
  const cardGap = 25 * scale;
  const startX = (width - (3 * cardWidth + 2 * cardGap)) / 2;

  // Days Lived Card
  drawCard(ctx, startX, cardY, cardWidth, cardHeight, t.primary, 'Days Lived', stats.daysLived.toLocaleString(), scale * 0.85, t);

  // Days Remaining Card
  drawCard(ctx, startX + cardWidth + cardGap, cardY, cardWidth, cardHeight, t.accent, 'Days Left', stats.daysRemaining.toLocaleString(), scale * 0.85, t);

  // Percentage Card
  drawCard(ctx, startX + 2 * (cardWidth + cardGap), cardY, cardWidth, cardHeight, t.tertiary, 'Life Lived', `${stats.percentageLived}%`, scale * 0.85, t);

  // Days dots visualization
  const dotsStartY = cardY + cardHeight + 30 * scale;
  const dotsAreaWidth = width - 60 * scaleX;
  const dotsAreaHeight = contentBottom - dotsStartY - 10 * scale;
  const dotsStartX = 30 * scaleX;
  
  // Calculate optimal grid layout for days
  // Use 365 columns (days per year) x maxAge rows
  const cols = 365;
  const rows = stats.maxAge;
  
  // Calculate dot size and spacing
  const dotSpacingX = dotsAreaWidth / cols;
  const dotSpacingY = dotsAreaHeight / rows;
  const dotRadius = Math.min(dotSpacingX, dotSpacingY) * 0.4;
  
  // Age milestone decade bands + row labels
  if (milestones && milestones.length) {
    for (let decade = 0; decade * 10 < rows; decade++) {
      const bandTop = dotsStartY + decade * 10 * dotSpacingY;
      const bandH = Math.min(10 * dotSpacingY, dotsStartY + dotsAreaHeight - bandTop);
      if (bandH > 0 && decade % 2 === 0) {
        ctx.fillStyle = t.cardFill;
        roundRect(ctx, dotsStartX - 6 * scale, bandTop, dotsAreaWidth + 12 * scale, bandH, 6 * scale);
        ctx.fill();
      }
    }
    ctx.font = `bold ${Math.round(12 * scale)}px Inter`;
    ctx.textAlign = 'right';
    ctx.fillStyle = t.accent;
    for (const age of milestones) {
      if (age >= rows) continue;
      const rowY = dotsStartY + age * dotSpacingY + dotSpacingY / 2 + 4 * scale;
      ctx.fillText(String(age), width - 42 * scaleX, rowY);
    }
    ctx.textAlign = 'center';
  }

  // Draw all days as dots
  for (let year = 0; year < rows; year++) {
    for (let day = 0; day < cols; day++) {
      const dayIndex = year * 365 + day;
      if (dayIndex >= stats.totalDays) continue;
      
      const dotX = dotsStartX + day * dotSpacingX + dotSpacingX / 2;
      const dotY = dotsStartY + year * dotSpacingY + dotSpacingY / 2;
      
      ctx.beginPath();
      ctx.arc(dotX, dotY, dotRadius, 0, Math.PI * 2);
      
      if (dayIndex < stats.daysLived) {
        // Lived days - gradient from blue to pink
        const gradientProgress = dayIndex / stats.totalDays;
        ctx.fillStyle = mix(t.primary, t.accent, gradientProgress);
      } else {
        // Remaining days - grey
        ctx.fillStyle = t.upcoming;
      }
      
      ctx.fill();
    }
  }

  if (quote) drawQuoteOverlay(ctx, quote, t, width, height, scale);
  return renderFormat(canvas, format, quality);
}

function getCountdownStats(targetDate, timezone = 'UTC', title = 'Event') {
  // Validate timezone
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch (e) {
    throw new Error('Invalid timezone');
  }

  // Parse target date
  const [targetYear, targetMonth, targetDay] = targetDate.split('-').map(Number);
  if (!targetYear || !targetMonth || !targetDay) {
    throw new Error('Invalid target date');
  }

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  const [nowYearStr, nowMonthStr, nowDayStr] = formatter.format(now).split('-');
  const nowYear = parseInt(nowYearStr);
  const nowMonth = parseInt(nowMonthStr);
  const nowDay = parseInt(nowDayStr);

  const currentDate = new Date(nowYear, nowMonth - 1, nowDay);
  const target = new Date(targetYear, targetMonth - 1, targetDay);
  
  const msPerDay = 24 * 60 * 60 * 1000;
  const diffMs = target - currentDate;
  const daysRemaining = Math.ceil(diffMs / msPerDay);
  
  const weeksRemaining = Math.floor(daysRemaining / 7);
  const monthsRemaining = Math.floor(daysRemaining / 30.44);
  
  const isPast = daysRemaining < 0;
  const isToday = daysRemaining === 0;

  return {
    title,
    targetDate,
    timezone,
    daysRemaining: Math.abs(daysRemaining),
    weeksRemaining: Math.abs(weeksRemaining),
    monthsRemaining: Math.abs(monthsRemaining),
    isPast,
    isToday
  };
}

async function generateCountdownImage(targetDate, timezone = 'UTC', title = 'Event', width = 800, height = 500, paddingTop = 0, paddingBottom = 0, theme = null, quote = null, format = 'png', quality = null) {
  const stats = getCountdownStats(targetDate, timezone, title);
  const t = theme || resolveTheme();
  
  const canvas = createCanvas(width, height);
  
  // Calculate content area (excluding padding for clock/widgets)
  const contentTop = paddingTop;
  const contentBottom = height - paddingBottom;
  const contentHeight = contentBottom - contentTop;
  
  // Scale based on content area
  const scaleX = width / 800;
  const scaleY = contentHeight / 500;
  const scale = Math.min(scaleX, scaleY);
  const ctx = canvas.getContext('2d');

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, t.bgStart);
  gradient.addColorStop(1, t.bgEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Title (event name)
  ctx.fillStyle = t.textMuted;
  ctx.font = `${Math.round(28 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(stats.isToday ? '🎉 TODAY 🎉' : (stats.isPast ? 'Since' : 'Countdown to'), width / 2, contentTop + 50 * scaleY);
  
  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(48 * scale)}px Inter`;
  ctx.fillText(stats.title, width / 2, contentTop + 110 * scaleY);

  // Target date subtitle
  const dateFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
  const [year, month, day] = targetDate.split('-').map(Number);
  const displayDate = dateFormatter.format(new Date(year, month - 1, day));
  ctx.fillStyle = t.textMuted;
  ctx.font = `${Math.round(22 * scale)}px Inter`;
  ctx.fillText(displayDate, width / 2, contentTop + 150 * scaleY);

  if (stats.isToday) {
    // Special "Today" display
    ctx.fillStyle = t.tertiary;
    ctx.font = `bold ${Math.round(120 * scale)}px Inter`;
    ctx.fillText('🎊', width / 2, contentTop + 300 * scaleY);
  } else {
    // Big number display
    const bigNumber = stats.daysRemaining;
    const bigNumberGradient = ctx.createLinearGradient(0, contentTop + 180 * scaleY, 0, contentTop + 320 * scaleY);
    if (stats.isPast) {
      bigNumberGradient.addColorStop(0, t.textMuted);
      bigNumberGradient.addColorStop(1, t.textMuted);
    } else {
      bigNumberGradient.addColorStop(0, t.primary);
      bigNumberGradient.addColorStop(1, t.secondary);
    }
    ctx.fillStyle = bigNumberGradient;
    ctx.font = `bold ${Math.round(140 * scale)}px Inter`;
    ctx.fillText(bigNumber.toLocaleString(), width / 2, contentTop + 310 * scaleY);
    
    ctx.fillStyle = t.text;
    ctx.font = `${Math.round(32 * scale)}px Inter`;
    ctx.fillText(stats.isPast ? 'days ago' : 'days to go', width / 2, contentTop + 360 * scaleY);
  }

  // Stats cards
  const cardY = contentTop + 390 * scaleY;
  const cardHeight = 80 * scale;
  const cardWidth = 180 * scale;
  const cardGap = 25 * scale;
  const startX = (width - (3 * cardWidth + 2 * cardGap)) / 2;

  if (!stats.isToday) {
    // Weeks Card
    drawCard(ctx, startX, cardY, cardWidth, cardHeight, t.primary, 'Weeks', stats.weeksRemaining.toLocaleString(), scale * 0.8, t);

    // Months Card
    drawCard(ctx, startX + cardWidth + cardGap, cardY, cardWidth, cardHeight, t.accent, 'Months', stats.monthsRemaining.toLocaleString(), scale * 0.8, t);

    // Hours Card
    const hoursRemaining = stats.daysRemaining * 24;
    drawCard(ctx, startX + 2 * (cardWidth + cardGap), cardY, cardWidth, cardHeight, t.tertiary, 'Hours', hoursRemaining.toLocaleString(), scale * 0.8, t);
  }

  if (quote) drawQuoteOverlay(ctx, quote, t, width, height, scale);
  return renderFormat(canvas, format, quality);
}

async function generateMonthProgressImage(timezone = 'UTC', width = 800, height = 500, paddingTop = 0, paddingBottom = 0, theme = null, quote = null, format = 'png', quality = null) {
  const stats = getMonthStats(timezone);
  const t = theme || resolveTheme();

  const canvas = createCanvas(width, height);

  // Calculate content area (excluding padding for clock/widgets)
  const contentTop = paddingTop;
  const contentBottom = height - paddingBottom;
  const contentHeight = contentBottom - contentTop;

  // Scale based on content area
  const scaleX = width / 800;
  const scaleY = contentHeight / 500;
  const scale = Math.min(scaleX, scaleY);
  const ctx = canvas.getContext('2d');

  // Background gradient
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, t.bgStart);
  gradient.addColorStop(1, t.bgEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // Title
  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(48 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`${stats.monthName} ${stats.year} Progress`, width / 2, contentTop + 70 * scaleY);

  // Progress bar background
  const barX = 50 * scaleX;
  const barY = contentTop + 100 * scaleY;
  const barWidth = width - 100 * scaleX;
  const barHeight = 50 * scale;
  const borderRadius = 25 * scale;

  ctx.fillStyle = t.barBg;
  roundRect(ctx, barX, barY, barWidth, barHeight, borderRadius);
  ctx.fill();

  // Progress bar fill
  const progressWidth = (stats.daysPassed / stats.totalDays) * barWidth;
  const progressGradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  progressGradient.addColorStop(0, t.primary);
  progressGradient.addColorStop(1, t.secondary);
  ctx.fillStyle = progressGradient;
  roundRect(ctx, barX, barY, progressWidth, barHeight, borderRadius);
  ctx.fill();

  // Progress percentage on bar
  ctx.fillStyle = t.textOnBar;
  ctx.font = `bold ${Math.round(24 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`${stats.percentagePassed}%`, width / 2, barY + barHeight * 0.7);

  // Stats cards
  const cardY = barY + barHeight + 20 * scale;
  const cardHeight = 120 * scale;
  const cardWidth = 220 * scale;
  const cardGap = 30 * scale;
  const startX = (width - (3 * cardWidth + 2 * cardGap)) / 2;

  drawCard(ctx, startX, cardY, cardWidth, cardHeight, t.primary, 'Days Passed', stats.daysPassed.toString(), scale, t);
  drawCard(ctx, startX + cardWidth + cardGap, cardY, cardWidth, cardHeight, t.accent, 'Days Remaining', stats.daysRemaining.toString(), scale, t);
  drawCard(ctx, startX + 2 * (cardWidth + cardGap), cardY, cardWidth, cardHeight, t.tertiary, 'Remaining', `${stats.percentageRemaining}%`, scale, t);

  // Calendar grid: one block per day, weeks as rows starting Sunday
  const gridStartY = cardY + cardHeight + 40 * scale;
  const gridAreaWidth = width - 80 * scaleX;
  const gridAreaHeight = contentBottom - gridStartY - 40 * scale;
  const gridStartX = 40 * scaleX;

  const cols = 7;
  const firstDayWeekday = new Date(Date.UTC(stats.year, stats.month - 1, 1)).getUTCDay(); // 0 = Sunday
  const rows = Math.ceil((firstDayWeekday + stats.totalDays) / 7);

  const cellSpacingX = gridAreaWidth / cols;
  const cellSpacingY = gridAreaHeight / rows;
  const blockW = cellSpacingX * 0.75;
  const blockH = cellSpacingY * 0.75;
  const blockRadius = Math.min(blockW, blockH) * 0.2;

  for (let day = 1; day <= stats.totalDays; day++) {
    const slot = firstDayWeekday + day - 1;
    const col = slot % 7;
    const row = Math.floor(slot / 7);

    const blockX = gridStartX + col * cellSpacingX + (cellSpacingX - blockW) / 2;
    const blockY = gridStartY + row * cellSpacingY + (cellSpacingY - blockH) / 2;

    const isWeekend = col === 0 || col === 6;
    const isToday = day === stats.daysPassed;
    const isPassed = day <= stats.daysPassed;

    if (isPassed) {
      if (isWeekend) {
        ctx.fillStyle = t.accent;
      } else {
        const gradientProgress = day / stats.totalDays;
        ctx.fillStyle = mix(t.primary, t.secondary, gradientProgress);
      }
    } else {
      ctx.fillStyle = isWeekend ? t.upcomingWeekend : t.upcoming;
    }

    roundRect(ctx, blockX, blockY, blockW, blockH, blockRadius);
    ctx.fill();

    if (isToday) {
      // Highlight today with a white outline
      ctx.strokeStyle = t.text;
      ctx.lineWidth = Math.max(2, Math.round(3 * scale));
      roundRect(ctx, blockX, blockY, blockW, blockH, blockRadius);
      ctx.stroke();
    }
  }

  // Legend
  const legendY = contentBottom - 20 * scale;
  ctx.font = `${Math.round(16 * scale)}px Inter`;
  ctx.textAlign = 'left';
  ctx.fillStyle = t.accent;
  roundRect(ctx, gridStartX, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Weekends', gridStartX + 20 * scale, legendY);

  ctx.fillStyle = t.upcoming;
  roundRect(ctx, gridStartX + 100 * scale, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Upcoming weekdays', gridStartX + 120 * scale, legendY);

  ctx.strokeStyle = t.text;
  ctx.lineWidth = Math.max(1, Math.round(2 * scale));
  roundRect(ctx, gridStartX + 260 * scale, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.stroke();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Today', gridStartX + 280 * scale, legendY);

  if (quote) drawQuoteOverlay(ctx, quote, t, width, height, scale);
  return renderFormat(canvas, format, quality);
}

function getDecadeStats(timezone = 'UTC') {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch (e) {
    throw new Error('Invalid timezone');
  }

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const [yearStr, monthStr, dayStr] = formatter.format(now).split('-');
  const year = parseInt(yearStr);
  const month = parseInt(monthStr);
  const day = parseInt(dayStr);

  const isLeapYear = (y) => (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  const decadeStart = Math.floor(year / 10) * 10;
  let totalDays = 0;
  for (let y = decadeStart; y <= decadeStart + 9; y++) totalDays += isLeapYear(y) ? 366 : 365;

  let daysPassed = day;
  for (let m = 1; m < month; m++) daysPassed += daysInMonth[m - 1] + (m === 2 && isLeapYear(year) ? 1 : 0);
  for (let y = decadeStart; y < year; y++) daysPassed += isLeapYear(y) ? 366 : 365;

  const daysRemaining = totalDays - daysPassed;

  return {
    year,
    decadeStart,
    decadeLabel: `${decadeStart}s`,
    yearIndex: year - decadeStart + 1,
    timezone,
    totalDays,
    daysPassed,
    daysRemaining,
    percentagePassed: ((daysPassed / totalDays) * 100).toFixed(1),
    percentageRemaining: ((daysRemaining / totalDays) * 100).toFixed(1)
  };
}

async function generateDecadeProgressImage(timezone = 'UTC', width = 800, height = 500, paddingTop = 0, paddingBottom = 0, theme = null, quote = null, format = 'png', quality = null) {
  const stats = getDecadeStats(timezone);
  const t = theme || resolveTheme();

  const canvas = createCanvas(width, height);
  const contentTop = paddingTop;
  const contentBottom = height - paddingBottom;
  const contentHeight = contentBottom - contentTop;
  const scaleX = width / 800;
  const scaleY = contentHeight / 500;
  const scale = Math.min(scaleX, scaleY);
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, t.bgStart);
  gradient.addColorStop(1, t.bgEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(48 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`${stats.decadeLabel} Progress`, width / 2, contentTop + 70 * scaleY);

  const barX = 50 * scaleX;
  const barY = contentTop + 100 * scaleY;
  const barWidth = width - 100 * scaleX;
  const barHeight = 50 * scale;
  const borderRadius = 25 * scale;

  ctx.fillStyle = t.barBg;
  roundRect(ctx, barX, barY, barWidth, barHeight, borderRadius);
  ctx.fill();

  const progressWidth = (stats.daysPassed / stats.totalDays) * barWidth;
  const progressGradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  progressGradient.addColorStop(0, t.primary);
  progressGradient.addColorStop(1, t.secondary);
  ctx.fillStyle = progressGradient;
  roundRect(ctx, barX, barY, progressWidth, barHeight, borderRadius);
  ctx.fill();

  ctx.fillStyle = t.textOnBar;
  ctx.font = `bold ${Math.round(24 * scale)}px Inter`;
  ctx.fillText(`${stats.percentagePassed}%`, width / 2, barY + barHeight * 0.7);

  const cardY = barY + barHeight + 20 * scale;
  const cardHeight = 120 * scale;
  const cardWidth = 220 * scale;
  const cardGap = 30 * scale;
  const startX = (width - (3 * cardWidth + 2 * cardGap)) / 2;

  drawCard(ctx, startX, cardY, cardWidth, cardHeight, t.primary, 'Days Passed', stats.daysPassed.toLocaleString(), scale, t);
  drawCard(ctx, startX + cardWidth + cardGap, cardY, cardWidth, cardHeight, t.accent, 'Days Remaining', stats.daysRemaining.toLocaleString(), scale, t);
  drawCard(ctx, startX + 2 * (cardWidth + cardGap), cardY, cardWidth, cardHeight, t.tertiary, 'Year of Decade', stats.yearIndex.toString(), scale, t);

  // 10 year blocks, 5 per row, past years filled, current year highlighted
  const gridStartY = cardY + cardHeight + 40 * scale;
  const gridAreaWidth = width - 80 * scaleX;
  const gridAreaHeight = contentBottom - gridStartY - 40 * scale;
  const gridStartX = 40 * scaleX;
  const cellW = gridAreaWidth / 5;
  const cellH = gridAreaHeight / 2;
  const blockW = cellW * 0.8;
  const blockH = cellH * 0.8;
  const blockRadius = Math.min(blockW, blockH) * 0.2;

  for (let i = 0; i < 10; i++) {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const blockX = gridStartX + col * cellW + (cellW - blockW) / 2;
    const blockY = gridStartY + row * cellH + (cellH - blockH) / 2;
    const blockColor = i < stats.yearIndex - 1 ? t.secondary : i === stats.yearIndex - 1 ? t.accent : t.upcoming;

    ctx.fillStyle = blockColor;
    roundRect(ctx, blockX, blockY, blockW, blockH, blockRadius);
    ctx.fill();

    ctx.fillStyle = ensureContrast(t.text, blockColor, 3.0);
    ctx.font = `bold ${Math.round(18 * scale)}px Inter`;
    ctx.fillText((stats.decadeStart + i).toString(), blockX + blockW / 2, blockY + blockH / 2);
  }

  // Legend
  const legendY = contentBottom - 20 * scale;
  ctx.font = `${Math.round(16 * scale)}px Inter`;
  ctx.textAlign = 'left';
  ctx.fillStyle = t.secondary;
  roundRect(ctx, gridStartX, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Past years', gridStartX + 20 * scale, legendY);

  ctx.fillStyle = t.accent;
  roundRect(ctx, gridStartX + 110 * scale, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Current year', gridStartX + 130 * scale, legendY);

  ctx.fillStyle = t.upcoming;
  roundRect(ctx, gridStartX + 240 * scale, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Upcoming years', gridStartX + 260 * scale, legendY);

  if (quote) drawQuoteOverlay(ctx, quote, t, width, height, scale);
  return renderFormat(canvas, format, quality);
}

function getQuarterStats(timezone = 'UTC') {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch (e) {
    throw new Error('Invalid timezone');
  }

  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const [yearStr, monthStr, dayStr] = formatter.format(now).split('-');
  const year = parseInt(yearStr);
  const month = parseInt(monthStr);
  const day = parseInt(dayStr);

  const isLeapYear = (year % 4 === 0 && year % 100 !== 0) || (year % 400 === 0);
  const daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

  const quarter = Math.ceil(month / 3);
  const quarterStartMonth = quarter * 3 - 2; // 1-based first month of the quarter
  let totalDays = 0;
  for (let m = quarterStartMonth; m <= quarterStartMonth + 2; m++) totalDays += daysInMonth[m - 1];

  let daysPassed = day;
  for (let m = quarterStartMonth; m < month; m++) daysPassed += daysInMonth[m - 1];

  const daysRemaining = totalDays - daysPassed;

  return {
    year,
    quarter,
    quarterLabel: `Q${quarter}`,
    timezone,
    totalDays,
    daysPassed,
    daysRemaining,
    weeksPassed: Math.floor(daysPassed / 7),
    weeksRemaining: Math.floor(daysRemaining / 7),
    percentagePassed: ((daysPassed / totalDays) * 100).toFixed(1),
    percentageRemaining: ((daysRemaining / totalDays) * 100).toFixed(1)
  };
}

async function generateQuarterProgressImage(timezone = 'UTC', width = 800, height = 500, paddingTop = 0, paddingBottom = 0, theme = null, quote = null, format = 'png', quality = null) {
  const stats = getQuarterStats(timezone);
  const t = theme || resolveTheme();

  const canvas = createCanvas(width, height);
  const contentTop = paddingTop;
  const contentBottom = height - paddingBottom;
  const contentHeight = contentBottom - contentTop;
  const scaleX = width / 800;
  const scaleY = contentHeight / 500;
  const scale = Math.min(scaleX, scaleY);
  const ctx = canvas.getContext('2d');

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, t.bgStart);
  gradient.addColorStop(1, t.bgEnd);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = t.text;
  ctx.font = `bold ${Math.round(48 * scale)}px Inter`;
  ctx.textAlign = 'center';
  ctx.fillText(`${stats.quarterLabel} ${stats.year} Progress`, width / 2, contentTop + 70 * scaleY);

  const barX = 50 * scaleX;
  const barY = contentTop + 100 * scaleY;
  const barWidth = width - 100 * scaleX;
  const barHeight = 50 * scale;
  const borderRadius = 25 * scale;

  ctx.fillStyle = t.barBg;
  roundRect(ctx, barX, barY, barWidth, barHeight, borderRadius);
  ctx.fill();

  const progressWidth = (stats.daysPassed / stats.totalDays) * barWidth;
  const progressGradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
  progressGradient.addColorStop(0, t.primary);
  progressGradient.addColorStop(1, t.secondary);
  ctx.fillStyle = progressGradient;
  roundRect(ctx, barX, barY, progressWidth, barHeight, borderRadius);
  ctx.fill();

  ctx.fillStyle = t.textOnBar;
  ctx.font = `bold ${Math.round(24 * scale)}px Inter`;
  ctx.fillText(`${stats.percentagePassed}%`, width / 2, barY + barHeight * 0.7);

  const cardY = barY + barHeight + 20 * scale;
  const cardHeight = 120 * scale;
  const cardWidth = 220 * scale;
  const cardGap = 30 * scale;
  const startX = (width - (3 * cardWidth + 2 * cardGap)) / 2;

  drawCard(ctx, startX, cardY, cardWidth, cardHeight, t.primary, 'Days Passed', stats.daysPassed.toString(), scale, t);
  drawCard(ctx, startX + cardWidth + cardGap, cardY, cardWidth, cardHeight, t.accent, 'Days Remaining', stats.daysRemaining.toString(), scale, t);
  drawCard(ctx, startX + 2 * (cardWidth + cardGap), cardY, cardWidth, cardHeight, t.tertiary, 'Weeks Remaining', stats.weeksRemaining.toString(), scale, t);

  // Quarter blocks Q1-Q4, past quarters filled, current quarter highlighted
  const blocksY = cardY + cardHeight + 40 * scale;
  const blocksStartX = 40 * scaleX;
  const blocksAreaWidth = width - 80 * scaleX;
  const blockGap = 20 * scale;
  const blockW = (blocksAreaWidth - 3 * blockGap) / 4;
  const blockH = contentBottom - blocksY - 60 * scale;
  const blockRadius = Math.min(blockW, blockH) * 0.15;

  for (let q = 1; q <= 4; q++) {
    const blockX = blocksStartX + (q - 1) * (blockW + blockGap);
    const blockColor = q < stats.quarter ? t.secondary : q === stats.quarter ? t.accent : t.upcoming;

    ctx.fillStyle = blockColor;
    roundRect(ctx, blockX, blocksY, blockW, blockH, blockRadius);
    ctx.fill();

    ctx.fillStyle = ensureContrast(t.text, blockColor, 3.0);
    ctx.font = `bold ${Math.round(28 * scale)}px Inter`;
    ctx.fillText(`Q${q}`, blockX + blockW / 2, blocksY + blockH / 2);
  }

  // Legend
  const legendY = contentBottom - 20 * scale;
  ctx.font = `${Math.round(16 * scale)}px Inter`;
  ctx.textAlign = 'left';
  ctx.fillStyle = t.secondary;
  roundRect(ctx, blocksStartX, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Past quarters', blocksStartX + 20 * scale, legendY);

  ctx.fillStyle = t.accent;
  roundRect(ctx, blocksStartX + 130 * scale, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Current quarter', blocksStartX + 150 * scale, legendY);

  ctx.fillStyle = t.upcoming;
  roundRect(ctx, blocksStartX + 280 * scale, legendY - 14 * scale, 14 * scale, 14 * scale, 3 * scale);
  ctx.fill();
  ctx.fillStyle = t.textMuted;
  ctx.fillText('Upcoming quarters', blocksStartX + 300 * scale, legendY);

  if (quote) drawQuoteOverlay(ctx, quote, t, width, height, scale);
  return renderFormat(canvas, format, quality);
}

function parseQuality(quality) {
  if (quality === null || quality === undefined || quality === '') return 80;
  const q = Number(quality);
  if (!Number.isInteger(q) || q < 1 || q > 100) throw new Error('Invalid quality. Must be an integer between 1 and 100');
  return q;
}

function renderFormat(canvas, format = 'png', quality = null) {
  if (format === 'png' || format === undefined || format === '') return canvas.toBuffer('image/png');
  if (format === 'jpg' || format === 'jpeg') return canvas.toBuffer('image/jpeg', parseQuality(quality));
  if (format === 'webp') return canvas.toBuffer('image/webp', parseQuality(quality));
  throw new Error('Invalid format. Supported: png, jpg, webp (pdf and svg are not supported by @napi-rs/canvas)');
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 4);
}

function drawQuoteOverlay(ctx, quote, t, width, height, scale) {
  const fontSize = Math.max(11, Math.round(14 * scale));
  ctx.font = `${fontSize}px sans-serif`;
  const maxTextWidth = width - 60 * scale;
  const lines = wrapText(ctx, quote.text, maxTextWidth);
  const lineH = fontSize * 1.45;
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
  const blockW = Math.min(maxTextWidth, widest + 24 * scale);
  const blockH = lines.length * lineH + lineH + 20 * scale;

  let topY;
  if (quote.position === 'top') topY = 20 * scale;
  else if (quote.position === 'center') topY = height / 2 - blockH / 2;
  else topY = height - blockH - 20 * scale;
  topY = Math.max(10, Math.min(height - blockH - 10, topY));

  ctx.fillStyle = t.cardFill;
  ctx.fillRect((width - blockW) / 2, topY, blockW, blockH);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const centerX = width / 2;
  let y = topY + fontSize + 10 * scale;
  ctx.fillStyle = t.text;
  for (const line of lines) {
    ctx.fillText(line, centerX, y);
    y += lineH;
  }
  ctx.font = `italic ${Math.round(fontSize * 0.85)}px sans-serif`;
  ctx.fillStyle = t.textMuted;
  ctx.fillText(`— ${quote.author}`, centerX, y);
}

module.exports = { generateYearProgressImage, generateLifeWeeksImage, generateLifeDaysImage, generateCountdownImage, generateMonthProgressImage, generateQuarterProgressImage, generateDecadeProgressImage, getYearStats, getMonthStats, getQuarterStats, getDecadeStats, renderFormat, resolveTheme, THEMES };
