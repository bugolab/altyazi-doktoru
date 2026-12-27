import { plain, visibleLength } from './subtitles.js';

// 17 characters a second (13 for children), 42 characters and two lines follow the Netflix
// Turkish Timed Text Style Guide. The "shorts" line length is this project's own choice for
// vertical video, where the picture is narrow.
export const PROFILES = {
  standard: { maxCps: 17, maxChars: 42, maxLines: 2, minMs: 700, maxMs: 7000 },
  kids: { maxCps: 13, maxChars: 42, maxLines: 2, minMs: 700, maxMs: 7000 },
  shorts: { maxCps: 17, maxChars: 24, maxLines: 2, minMs: 500, maxMs: 7000 },
};

export const cueLength = (cue) => cue.lines.reduce((n, l) => n + visibleLength(l), 0);
export const cps = (cue) => (cueLength(cue) * 1000) / Math.max(1, cue.end - cue.start);

/** List the problems in parsed cues as { cue, code, value, limit }; cue is a zero-based index. */
export function check(cues, profile = PROFILES.standard) {
  const problems = [];
  const add = (cue, code, value, limit) => problems.push({ cue, code, value, limit });
  cues.forEach((c, i) => {
    const duration = c.end - c.start;
    const next = cues[i + 1];
    if (c.lines.every((l) => !plain(l))) return add(i, 'empty');
    if (duration <= 0) add(i, 'bad-time', duration);
    else {
      if (duration < profile.minMs) add(i, 'too-short', duration, profile.minMs);
      if (duration > profile.maxMs) add(i, 'too-long', duration, profile.maxMs);
      const speed = Math.round(cps(c) * 10) / 10;
      if (speed > profile.maxCps) add(i, 'too-fast', speed, profile.maxCps);
    }
    if (next && next.start < c.start) add(i, 'out-of-order');
    else if (next && next.start < c.end) add(i, 'overlap', c.end - next.start);
    const longest = Math.max(...c.lines.map(visibleLength));
    if (longest > profile.maxChars) add(i, 'long-line', longest, profile.maxChars);
    if (c.lines.length > profile.maxLines) add(i, 'many-lines', c.lines.length, profile.maxLines);
  });
  return problems;
}
