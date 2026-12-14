// highlights=YYYY-MM-DD[,YYYY-MM-DD:category] — bare dates get the default
// color; categories map to colors per issue #19 (happy/green, sad/red,
// milestone/gold), and the plain color names are accepted too.
const CATEGORY_COLORS = {
  happy: '#69db7c',
  green: '#69db7c',
  sad: '#ff6b6b',
  red: '#ff6b6b',
  milestone: '#ffd43b',
  gold: '#ffd43b'
};

const DEFAULT_CATEGORY = 'green';

function parseHighlights(raw) {
  if (!raw) return [];
  return raw.split(',').map((entry) => {
    const trimmed = entry.trim();
    if (!trimmed) throw new Error('Invalid highlight (empty entry)');
    const sep = trimmed.indexOf(':');
    const dateStr = (sep === -1 ? trimmed : trimmed.slice(0, sep)).trim();
    const category = sep === -1 ? DEFAULT_CATEGORY : trimmed.slice(sep + 1).trim().toLowerCase();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error('Invalid highlight date. Use YYYY-MM-DD');
    if (!CATEGORY_COLORS[category]) throw new Error(`Invalid highlight category. Use: ${Object.keys(CATEGORY_COLORS).join(', ')}`);
    return { date: new Date(`${dateStr}T00:00:00Z`), category, color: CATEGORY_COLORS[category] };
  });
}

module.exports = { parseHighlights, CATEGORY_COLORS, DEFAULT_CATEGORY };
