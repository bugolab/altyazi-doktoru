// Turkish subtitle files break in two ways:
//  1. The file is saved in an old code page (windows-1254) and opened as something else.
//     "ş" becomes "þ", "ı" becomes "ý", "ğ" becomes "ð".
//  2. The file is UTF-8 but was once read as windows-1252/1254 and saved again.
//     "ş" becomes "ÅŸ", "ı" becomes "Ä±".

const LATIN5_AS_LATIN1 = { 'ý': 'ı', 'þ': 'ş', 'ð': 'ğ', 'Ý': 'İ', 'Þ': 'Ş', 'Ð': 'Ğ' };

// Character -> byte, for both windows-1252 and windows-1254. The two tables never give
// one character two different bytes, so a single map covers files that went through either.
const BYTE_OF = new Map();
for (const label of ['windows-1252', 'windows-1254']) {
  const decoder = new TextDecoder(label);
  for (let byte = 0x80; byte <= 0xff; byte++) {
    BYTE_OF.set(decoder.decode(Uint8Array.of(byte)), byte);
  }
}
// Bytes with no character in the code page survive as C1 control characters.
for (let byte = 0x80; byte <= 0x9f; byte++) BYTE_OF.set(String.fromCharCode(byte), byte);

const strictUtf8 = () => new TextDecoder('utf-8', { fatal: true });

/** Decode the bytes of a subtitle file. Returns { text, encoding }. */
export function decode(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] === 0xff && b[1] === 0xfe) return { text: new TextDecoder('utf-16le').decode(b), encoding: 'utf-16le' };
  if (b[0] === 0xfe && b[1] === 0xff) return { text: new TextDecoder('utf-16be').decode(b), encoding: 'utf-16be' };
  try {
    return { text: strictUtf8().decode(b), encoding: 'utf-8' };
  } catch {
    return { text: new TextDecoder('windows-1254').decode(b), encoding: 'windows-1254' };
  }
}

// Length of the UTF-8 sequence a lead byte announces, or 0 if it is not a lead byte.
function sequenceLength(byte) {
  if (byte >= 0xc2 && byte <= 0xdf) return 2;
  if (byte >= 0xe0 && byte <= 0xef) return 3;
  if (byte >= 0xf0 && byte <= 0xf4) return 4;
  return 0;
}

/** Undo UTF-8 that was read as windows-1252/1254. Text that is already correct is untouched. */
export function undoDoubleEncoding(text) {
  const chars = Array.from(text);
  let out = '';
  let count = 0;
  for (let i = 0; i < chars.length; i++) {
    const length = sequenceLength(BYTE_OF.get(chars[i]) ?? 0);
    if (length) {
      const sequence = chars.slice(i, i + length).map((c) => BYTE_OF.get(c));
      if (sequence.length === length && !sequence.includes(undefined)) {
        try {
          out += strictUtf8().decode(Uint8Array.from(sequence));
          count++;
          i += length - 1;
          continue;
        } catch { /* not a UTF-8 sequence, keep the character */ }
      }
    }
    out += chars[i];
  }
  return { text: out, count };
}

// ý, þ and ð are real letters in Icelandic, Czech, Slovak, Vietnamese and others, so look at the
// rest of the text first.
function looksLikeBrokenTurkish(text) {
  if (!/[ýþðÝÞÐ]/.test(text)) return false;
  if (/[æøåěřůňťďčšžľĺŕđăơư\u1ea0-\u1ef9]/i.test(text)) return false;
  const foreign = (text.match(/[áéíóúÁÉÍÓÚ]/g) ?? []).length;
  // Turkish uses ç and ü all the time; the languages above write á, é, í, ó, ú instead.
  if (foreign && !/[çü]/i.test(text)) return false;
  const suspicious = (text.match(/[ýþðÝÞÐ]/g) ?? []).length;
  return suspicious > foreign;
}

/** Repair Turkish letters. Returns { text, count, lost } where lost counts unrecoverable characters. */
export function repairTurkish(text) {
  const first = undoDoubleEncoding(text);
  let { text: out, count } = first;
  if (looksLikeBrokenTurkish(out)) {
    out = out.replace(/[ýþðÝÞÐ]/g, (c) => { count++; return LATIN5_AS_LATIN1[c]; });
  }
  return { text: out, count, lost: (out.match(/\uFFFD/g) ?? []).length };
}
