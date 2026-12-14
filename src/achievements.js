const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;
const MAX_LABEL_LENGTH = 20;

function parseCustomAchievements(raw) {
  if (!raw || raw === 'true' || raw === 'false') return [];
  return raw.split(',').map((entry) => {
    const trimmed = entry.trim();
    if (!trimmed) throw new Error('Invalid achievement (empty entry)');
    const sep = trimmed.indexOf(':');
    const dateStr = (sep === -1 ? trimmed : trimmed.slice(0, sep)).trim();
    const label = sep === -1 ? '' : trimmed.slice(sep + 1).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error('Invalid achievement date. Use YYYY-MM-DD');
    if (!label) throw new Error('Invalid achievement label. Use YYYY-MM-DD:Label');
    if (label.length > MAX_LABEL_LENGTH) throw new Error(`Invalid achievement label (max ${MAX_LABEL_LENGTH} characters)`);
    return { date: new Date(`${dateStr}T00:00:00Z`), label, emoji: '✨' };
  });
}

// Auto milestones: every 1,000 days, every 100 weeks, every completed year,
// and halfway to maxAge. Chronologically sorted; top3 = most recent three.
function buildAchievements(birthdate, timezone = 'UTC', maxAge = 80, custom = [], now = new Date()) {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
  } catch (e) {
    throw new Error('Invalid timezone');
  }
  const [by, bm, bd] = birthdate.split('-').map(Number);
  if (!by || !bm || !bd) throw new Error('Invalid birthdate');

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(now)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)])
  );
  const birthDate = new Date(Date.UTC(by, bm - 1, bd));
  const nowDate = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const daysLived = Math.floor((nowDate - birthDate) / 86400000);
  const weeksLived = Math.floor(daysLived / 7);
  const yearsCompleted = Math.floor(daysLived / 365.25);

  const auto = [];
  for (let n = 1000; n <= daysLived; n += 1000) auto.push({ date: new Date(birthDate.getTime() + n * 86400000), emoji: '🎂', label: `${n} days lived` });
  for (let n = 100; n <= weeksLived; n += 100) auto.push({ date: new Date(birthDate.getTime() + n * MS_PER_WEEK), emoji: '📅', label: `${n} weeks lived` });
  for (let y = 1; y <= yearsCompleted; y++) auto.push({ date: new Date(Date.UTC(by + y, bm - 1, bd)), emoji: '🎉', label: `${y} years completed` });
  if (yearsCompleted >= maxAge / 2) auto.push({ date: new Date(Date.UTC(by + Math.floor(maxAge / 2), bm - 1, bd)), emoji: '⭐', label: `Halfway to ${maxAge}` });

  const achievements = [...auto, ...custom].sort((a, b) => a.date - b.date);
  return { daysLived, weeksLived, yearsCompleted, achievements, top3: achievements.slice(-3) };
}

module.exports = { parseCustomAchievements, buildAchievements, MAX_LABEL_LENGTH, MS_PER_WEEK };
