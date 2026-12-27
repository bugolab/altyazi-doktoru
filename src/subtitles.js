const TIME = String.raw`(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})[,.](\d{1,3})`;
const TIMING = new RegExp(String.raw`^\s*${TIME}\s*-->\s*${TIME}(.*)$`);

const toMs = (h, m, s, ms) =>
  Number(h ?? 0) * 3600000 + Number(m) * 60000 + Number(s) * 1000 + Number(ms.padEnd(3, '0'));

export function formatTime(ms, separator = ',') {
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  const t = Math.max(0, Math.round(ms));
  return `${pad(Math.floor(t / 3600000))}:${pad(Math.floor(t / 60000) % 60)}:${pad(Math.floor(t / 1000) % 60)}${separator}${pad(t % 1000, 3)}`;
}

/**
 * Parse SRT or WebVTT text into { format, header, cues }.
 * Each cue is { id, start, end, settings, lines } with times in milliseconds.
 * Cues that are not separated by an empty line, a common fault, are still split.
 */
export function parse(input) {
  const rows = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
  const format = /^WEBVTT/.test(rows[0] ?? '') ? 'vtt' : 'srt';
  const starts = [];
  rows.forEach((row, i) => { if (TIMING.test(row)) starts.push(i); });

  // The row above a timing row is the cue's identifier: a number in SRT, any text in VTT.
  const idRow = (i) => {
    const above = rows[i - 1]?.trim();
    if (!above) return null;
    if (/^\d+$/.test(above)) return i - 1;
    return format === 'vtt' && !rows[i - 2]?.trim() && i - 1 > 0 ? i - 1 : null;
  };

  const cues = starts.map((at, n) => {
    const m = rows[at].match(TIMING);
    const next = starts[n + 1];
    const stop = next === undefined ? rows.length : idRow(next) ?? next;
    let lines = rows.slice(at + 1, stop).map((l) => l.trimEnd());
    if (format === 'vtt') {
      // NOTE, STYLE and REGION blocks between cues are not spoken text.
      const block = lines.findIndex((l, i) => (i === 0 || !lines[i - 1]) && /^(NOTE|STYLE|REGION)\b/.test(l));
      if (block !== -1) lines = lines.slice(0, block);
    }
    const id = idRow(at);
    return {
      id: id === null ? '' : rows[id].trim(),
      start: toMs(...m.slice(1, 5)),
      end: toMs(...m.slice(5, 9)),
      settings: m[9].trim(),
      lines: lines.filter((l) => l.trim() !== ''),
    };
  });

  const headerEnd = starts.length ? idRow(starts[0]) ?? starts[0] : rows.length;
  const header = format === 'vtt' ? rows.slice(0, headerEnd).join('\n').trim() : '';
  return { format, header, cues };
}

export function stringify({ format, header, cues }) {
  if (format === 'vtt') {
    const body = cues.map((c) =>
      `${c.id ? `${c.id}\n` : ''}${formatTime(c.start, '.')} --> ${formatTime(c.end, '.')}${c.settings ? ` ${c.settings}` : ''}\n${c.lines.join('\n')}\n`);
    return `${header || 'WEBVTT'}\n\n${body.join('\n')}`;
  }
  return cues
    .map((c, i) => `${i + 1}\n${formatTime(c.start)} --> ${formatTime(c.end)}\n${c.lines.join('\n')}\n`)
    .join('\n');
}

/** Visible text of a line, without <i> style tags and {\an8} style codes. */
export const plain = (line) => line.replace(/<[^>]*>|\{\\[^}]*\}/g, '').trim();
export const visibleLength = (line) => Array.from(plain(line).normalize('NFC')).length;
