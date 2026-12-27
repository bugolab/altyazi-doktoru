import { cueLength, PROFILES } from './check.js';
import { plain, visibleLength } from './subtitles.js';

const GAP_MS = 80; // about two frames between neighbouring cues

/** Re-break the text into the fewest lines that fit, as even as possible. Null if it can't fit. */
export function rebreak(lines, { maxChars, maxLines }) {
  // Two speakers ("- Hi" / "- Hello") and tags with spaces inside must keep their own lines.
  if (lines.filter((l) => /^[-–—]/.test(plain(l))).length > 1) return null;
  const text = lines.join(' ');
  if (/<[^>]*\s[^>]*>/.test(text)) return null;
  const words = text.split(/\s+/);
  let best = null;
  const place = (from, left, done) => {
    if (left === 1) {
      const all = [...done, words.slice(from).join(' ')];
      const lengths = all.map(visibleLength);
      const widest = Math.max(...lengths);
      if (widest <= maxChars && (!best || widest < best.widest)) best = { widest, all };
      return;
    }
    for (let to = from + 1; to <= words.length - left + 1; to++) {
      const line = words.slice(from, to).join(' ');
      if (visibleLength(line) > maxChars) break;
      place(to, left - 1, [...done, line]);
    }
  };
  for (let n = 1; n <= Math.min(maxLines, words.length) && !best; n++) place(0, n, []);
  return best?.all ?? null;
}

/**
 * Fix what can be fixed without changing a word: order, empty cues, small overlaps,
 * line breaks, and cues that can stay on screen longer because nothing follows them yet.
 */
export function fix(input, profile = PROFILES.standard) {
  const cues = input
    .filter((c) => c.lines.some((l) => plain(l)))
    .map((c) => ({ ...c, lines: [...c.lines] }))
    .sort((a, b) => a.start - b.start);

  cues.forEach((c, i) => {
    if (c.lines.length > profile.maxLines || c.lines.some((l) => visibleLength(l) > profile.maxChars)) {
      c.lines = rebreak(c.lines, profile) ?? c.lines;
    }
    const limit = i + 1 < cues.length ? cues[i + 1].start - GAP_MS : Infinity;
    if (c.end > limit + GAP_MS && limit - c.start >= profile.minMs) c.end = limit;
    const wanted = Math.max(profile.minMs, Math.ceil((cueLength(c) * 1000) / profile.maxCps));
    if (c.end - c.start < wanted) {
      c.end = Math.max(c.end, Math.min(c.start + Math.min(wanted, profile.maxMs), limit));
    }
  });
  return cues;
}

/** Move every cue by the same number of milliseconds. */
export const shift = (cues, ms) =>
  cues.map((c) => ({ ...c, start: Math.max(0, c.start + ms), end: Math.max(0, c.end + ms) }));
