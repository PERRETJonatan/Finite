const MAX_LABEL_LENGTH = 20;

// events=YYYY-MM-DD:Label,YYYY-MM-DD:Label
function parseEvents(raw) {
  if (!raw) return [];
  return raw.split(',').map((entry) => {
    const trimmed = entry.trim();
    if (!trimmed) throw new Error('Invalid event (empty entry)');
    const sep = trimmed.indexOf(':');
    const dateStr = (sep === -1 ? trimmed : trimmed.slice(0, sep)).trim();
    const label = sep === -1 ? '' : trimmed.slice(sep + 1).trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error('Invalid event date. Use YYYY-MM-DD');
    if (!label) throw new Error('Invalid event label. Use YYYY-MM-DD:Label');
    if (label.length > MAX_LABEL_LENGTH) throw new Error(`Invalid event label (max ${MAX_LABEL_LENGTH} characters)`);
    return { date: new Date(`${dateStr}T00:00:00Z`), label };
  });
}

module.exports = { parseEvents, MAX_LABEL_LENGTH };
