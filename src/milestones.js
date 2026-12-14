// Age milestones for life views (issue #9): milestone ages render as
// accent-colored rows with right-margin labels, plus alternating decade bands.
const DEFAULT_AGES = [18, 21, 30, 40, 50, 60, 70];

function parseMilestoneAges(raw) {
  const ages = String(raw).split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
    if (!/^\d+$/.test(s)) throw new Error('Invalid milestone age');
    const age = parseInt(s, 10);
    if (age < 1 || age > 120) throw new Error('Invalid milestone age. Must be 1-120');
    return age;
  });
  if (!ages.length) throw new Error('Invalid milestone age. Provide ages like 18,21,30');
  return [...new Set(ages)].sort((a, b) => a - b);
}

module.exports = { parseMilestoneAges, DEFAULT_AGES };
