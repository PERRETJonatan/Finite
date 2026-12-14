// Color themes for generated images (issue #10)

const DEFAULT_THEME = {
  bgStart: '#1a1a2e',
  bgEnd: '#16213e',
  primary: '#667eea',
  secondary: '#764ba2',
  accent: '#f093fb',
  tertiary: '#4fd1c5',
  text: '#ffffff',
  textMuted: '#a0aec0',
  barBg: '#2d3748',
  cardFill: 'rgba(255, 255, 255, 0.1)',
  upcoming: '#3d4555',
  upcomingWeekend: '#453a55'
};

const THEMES = {
  default: DEFAULT_THEME,
  warm: { ...DEFAULT_THEME, primary: '#ff6b6b', secondary: '#e8590c', accent: '#ffa8a8', tertiary: '#ffd43b' },
  cool: { ...DEFAULT_THEME, primary: '#4dabf7', secondary: '#38d9a9', accent: '#74c0ed', tertiary: '#63e6be' },
  sunset: { ...DEFAULT_THEME, primary: '#ff922b', secondary: '#f06595', accent: '#fa5252', tertiary: '#ffd43b' },
  ocean: { ...DEFAULT_THEME, primary: '#22b8cf', secondary: '#1971c2', accent: '#4dabf7', tertiary: '#63e6be' },
  forest: { ...DEFAULT_THEME, primary: '#51cf66', secondary: '#2b8a3e', accent: '#94d82d', tertiary: '#66a807' }
};

function isValidHex(value) {
  return typeof value === 'string' && /^[0-9a-fA-F]{6}$/.test(value.replace(/^#/, ''));
}

function normalizeHex(value) {
  return '#' + String(value).replace(/^#/, '').toLowerCase();
}

function hexToRgb(hex) {
  const h = normalizeHex(hex).slice(1);
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function rgbToHex(rgb) {
  return '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// WCAG relative luminance
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(hexA, hexB) {
  const la = luminance(hexA);
  const lb = luminance(hexB);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

// Keep fg if it already passes; otherwise pick white or near-black, whichever contrasts better
function ensureContrast(fg, bg, min = 4.5) {
  if (contrast(fg, bg) >= min) return fg;
  return contrast('#ffffff', bg) >= contrast('#111418', bg) ? '#ffffff' : '#111418';
}

function mix(hexA, hexB, factor) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * factor)).join(', ')})`;
}

function resolveTheme({ colorScheme, primaryColor, secondaryColor, bgStart, bgEnd } = {}) {
  if (colorScheme && !THEMES[colorScheme]) {
    throw new Error('Invalid color scheme');
  }

  const theme = { ...(colorScheme ? THEMES[colorScheme] : DEFAULT_THEME) };

  const custom = { primary: primaryColor, secondary: secondaryColor, bgStart, bgEnd };
  for (const [field, value] of Object.entries(custom)) {
    if (value !== undefined && value !== '') {
      if (!isValidHex(value)) throw new Error('Invalid color hex');
      theme[field] = normalizeHex(value);
    }
  }

  // Accessibility guard: text must stay readable on the resolved background.
  // Card fills are translucent, so the effective card surface is close to the background average.
  const bgAvg = rgbToHex(hexToRgb(theme.bgStart).map((v, i) => Math.round((v + hexToRgb(theme.bgEnd)[i]) / 2)));
  theme._bgAvg = bgAvg;
  theme.text = ensureContrast(theme.text, bgAvg, 4.5);
  theme.textMuted = ensureContrast(theme.textMuted, bgAvg, 3.0);
  const barMid = rgbToHex(hexToRgb(theme.primary).map((v, i) => Math.round((v + hexToRgb(theme.secondary)[i]) / 2)));
  theme.textOnBar = ensureContrast(theme.text, barMid, 4.5);
  const isLightBg = luminance(bgAvg) > 0.35;
  theme.barBg = isLightBg ? '#e2e8f0' : '#2d3748';
  theme.cardFill = isLightBg ? 'rgba(0, 0, 0, 0.07)' : 'rgba(255, 255, 255, 0.1)';

  return theme;
}

module.exports = { THEMES, DEFAULT_THEME, resolveTheme, isValidHex, normalizeHex, luminance, contrast, ensureContrast, mix, hexToRgb, rgbToHex };
