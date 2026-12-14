const QUOTES = [
  { text: 'It is not that we have a short time to live, but that we waste a lot of it.', author: 'Seneca' },
  { text: 'The best time to plant a tree was 20 years ago. The second best time is now.', author: 'Chinese Proverb' },
  { text: 'Simplicity is the ultimate sophistication.', author: 'Leonardo da Vinci' },
  { text: 'You miss 100% of the shots you do not take.', author: 'Wayne Gretzky' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'What gets measured gets managed.', author: 'Peter Drucker' },
  { text: 'Well done is better than well said.', author: 'Benjamin Franklin' },
  { text: 'A journey of a thousand miles begins with a single step.', author: 'Lao Tzu' },
  { text: 'We are what we repeatedly do. Excellence, therefore, is not an act but a habit.', author: 'Will Durant' },
  { text: 'How much time he gains who does not look to see what his neighbour says or does or thinks.', author: 'Marcus Aurelius' },
  { text: 'No man is free who is not master of himself.', author: 'Epictetus' },
  { text: 'Nowadays people know the price of everything and the value of nothing.', author: 'Oscar Wilde' }
];

const MAX_QUOTE_LENGTH = 200;
const VALID_POSITIONS = ['top', 'bottom', 'center'];

function dayOfYear(timezone = 'UTC', date = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(date)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)])
  );
  const start = Date.UTC(parts.year, 0, 1);
  const today = Date.UTC(parts.year, parts.month - 1, parts.day);
  return Math.floor((today - start) / 86400000);
}

// By default the quote is chosen deterministically from the current day in the
// timezone, so the same day always yields the same wallpaper (cache-friendly
// stable URLs). Pass random=true for a random quote per request.
function selectQuote(timezone = 'UTC', random = false, date = new Date()) {
  const index = random ? Math.floor(Math.random() * QUOTES.length) : dayOfYear(timezone, date) % QUOTES.length;
  return QUOTES[index];
}

function resolveQuote({ customQuote, customAuthor, position = 'bottom', timezone = 'UTC', random = false, date } = {}) {
  if (!VALID_POSITIONS.includes(position)) throw new Error('Invalid quote position');
  const base = selectQuote(timezone, random, date);
  const text = customQuote && customQuote.trim() ? customQuote.trim() : base.text;
  const author = customAuthor && customAuthor.trim() ? customAuthor.trim() : base.author;
  if (text.length > MAX_QUOTE_LENGTH) throw new Error(`Invalid quote (max ${MAX_QUOTE_LENGTH} characters)`);
  return { text, author, position };
}

module.exports = { QUOTES, MAX_QUOTE_LENGTH, VALID_POSITIONS, dayOfYear, selectQuote, resolveQuote };
