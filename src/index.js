import { decode, repairTurkish } from './encoding.js';
import { parse, stringify } from './subtitles.js';
import { check, PROFILES } from './check.js';
import { fix, shift } from './fix.js';

export { decode, repairTurkish, parse, stringify, check, fix, shift, PROFILES };

/**
 * Treat one subtitle file. `input` is bytes or a string.
 * Options: profile ("standard", "kids", "shorts"), format ("srt", "vtt"), shiftMs, repairOnly.
 */
export function treat(input, { profile = 'standard', format, shiftMs = 0, repairOnly = false } = {}) {
  const limits = PROFILES[profile];
  if (!limits) throw new Error(`Unknown profile: ${profile}`);
  const { text, encoding } = typeof input === 'string' ? { text: input, encoding: 'text' } : decode(input);
  const repaired = repairTurkish(text);
  const doc = parse(repaired.text);
  if (!doc.cues.length) throw new Error('No subtitles found: this does not look like an SRT or WebVTT file.');
  const before = check(doc.cues, limits);
  let cues = repairOnly ? doc.cues : fix(doc.cues, limits);
  if (shiftMs) cues = shift(cues, shiftMs);
  const outFormat = format ?? doc.format;
  // SRT numbers are positions, not names, so they are not carried into WebVTT.
  if (doc.format === 'srt') cues = cues.map((c) => ({ ...c, id: '' }));
  return {
    encoding,
    repairedCharacters: repaired.count,
    lostCharacters: repaired.lost,
    original: doc.cues,
    cues,
    before,
    after: check(cues, limits),
    output: stringify({ format: outFormat, header: doc.format === outFormat ? doc.header : '', cues }),
    format: outFormat,
  };
}
