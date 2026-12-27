import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decode, repairTurkish, parse, stringify, check, fix, treat, PROFILES } from '../src/index.js';
import { rebreak } from '../src/fix.js';

const TEXT = 'Şu ığdır ağacının gölgesinde İpek çöreği üşüdü. ĞÜŞİÖÇ ğüşıöç';
const cue = (start, end, ...lines) => ({ id: '', start, end, settings: '', lines });

function toWindows1254(text) {
  const table = new Map();
  for (let b = 0; b < 256; b++) table.set(new TextDecoder('windows-1254').decode(Uint8Array.of(b)), b);
  return Uint8Array.from(Array.from(text), (c) => table.get(c));
}
const misread = (bytes, label) => new TextDecoder(label).decode(bytes);

test('reads windows-1254, UTF-8 and UTF-16 files', () => {
  assert.deepEqual(decode(toWindows1254(TEXT)), { text: TEXT, encoding: 'windows-1254' });
  assert.equal(decode(new TextEncoder().encode(TEXT)).encoding, 'utf-8');
  const utf16 = Buffer.from('\uFEFF' + TEXT, 'utf16le');
  assert.deepEqual(decode(utf16), { text: TEXT, encoding: 'utf-16le' });
});

test('repairs windows-1254 text that was read as windows-1252', () => {
  assert.equal(repairTurkish(misread(toWindows1254(TEXT), 'windows-1252')).text, TEXT);
});

for (const label of ['windows-1252', 'windows-1254']) {
  test(`repairs UTF-8 text that was read as ${label}`, () => {
    const source = `${TEXT} “tamam” … 🎬`;
    assert.equal(repairTurkish(misread(new TextEncoder().encode(source), label)).text, source);
  });
}

test('leaves correct text alone', () => {
  for (const text of [
    TEXT,
    'Það er gott að þú komst í dag, ég þakka þér fyrir.',
    'Dobrý den, jak se máte? Příliš žluťoučký kůň.',
    'Ý kiến của bạn là gì?',
    'Café à la carte, señor. ÇA VA',
  ]) assert.deepEqual(repairTurkish(text), { text, count: 0, lost: 0 });
});

test('counts characters that are lost for good', () => {
  assert.equal(repairTurkish('Ya\uFFFDmur').lost, 1);
});

test('parses SRT with CRLF, a BOM, missing blank lines and numeric dialogue', () => {
  const { cues } = parse('\uFEFF1\r\n00:00:01,000 --> 00:00:02,500\r\nBir\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\n1984\r\n\r\n3\r\n00:00:05,000 --> 00:00:06,000\r\nÜç\r\n');
  assert.deepEqual(cues.map((c) => c.lines), [['Bir'], ['1984'], ['Üç']]);
  assert.deepEqual([cues[0].start, cues[0].end], [1000, 2500]);
});

test('keeps WebVTT header, ids and settings, and ignores notes', () => {
  const source = 'WEBVTT Deneme\n\ngiris\n00:01.000 --> 00:02.000 align:start\nMerhaba\n\nNOTE gizli not\n\n00:03.000 --> 00:04.000\nSon\n';
  const doc = parse(source);
  assert.equal(doc.header, 'WEBVTT Deneme');
  assert.deepEqual(doc.cues.map((c) => c.lines), [['Merhaba'], ['Son']]);
  const again = stringify(doc);
  assert.match(again, /giris\n00:00:01\.000 --> 00:00:02\.000 align:start\nMerhaba/);
  assert.deepEqual(parse(again).cues, doc.cues);
});

test('finds each kind of problem', () => {
  const long = 'a'.repeat(50);
  const codes = check([
    cue(0, 3000, 'iyi'), cue(2000, 1000, 'ters'), cue(4000, 4100, 'kısa ve hızlı'),
    cue(5000, 15000, 'uzun süre'), cue(14000, 20000, long), cue(21000, 24000, 'a', 'b', 'c'), cue(25000, 26000, ' '),
  ]).map((p) => p.code);
  for (const code of ['overlap', 'bad-time', 'too-short', 'too-fast', 'too-long', 'long-line', 'many-lines', 'empty']) {
    assert.ok(codes.includes(code), code);
  }
});

test('fixes without changing a word', () => {
  const cues = [
    cue(5000, 5200, 'Sonraki'),
    cue(500, 5400, 'Bu cümle tek satıra sığmayacak kadar uzun olduğu için ikiye bölünmeli'),
    cue(9000, 9500, ''),
  ];
  const fixed = fix(cues);
  assert.equal(fixed.length, 2);
  assert.equal(fixed[0].lines.join(' '), cues[1].lines[0]);
  assert.equal(fixed[0].lines.length, 2);
  assert.equal(fixed[0].end, 4920);
  assert.deepEqual(check(fixed), []);
  assert.deepEqual(cues[0], cue(5000, 5200, 'Sonraki'), 'input is not modified');
});

test('fixing twice gives the same result as fixing once', () => {
  const cues = [cue(0, 900, 'Bir iki üç dört beş altı yedi sekiz dokuz on on bir on iki'), cue(950, 1000, 'kısa'), cue(1100, 1200, 'x')];
  assert.deepEqual(fix(fix(cues)), fix(cues));
});

test('never makes a cue shorter than the minimum to remove an overlap', () => {
  const [first] = fix([cue(0, 3000, 'bir'), cue(200, 3000, 'iki')]);
  assert.equal(first.end, 3000);
});

test('keeps two speakers and unsplittable text as they are', () => {
  assert.equal(rebreak(['- Nasılsın?', '- İyiyim.'], PROFILES.standard), null);
  assert.equal(rebreak(['a'.repeat(60)], PROFILES.standard), null);
});

test('style tags do not count towards the line length', () => {
  assert.deepEqual(check([cue(0, 3000, `<i>${'a'.repeat(40)}</i>`)]), []);
});

test('treat converts, shifts and refuses files that are not subtitles', () => {
  const r = treat('1\n00:00:01,000 --> 00:00:03,000\nYaðmur yaðýyor\n', { format: 'vtt', shiftMs: 500 });
  assert.equal(r.output, 'WEBVTT\n\n00:00:01.500 --> 00:00:03.500\nYağmur yağıyor\n');
  assert.equal(r.repairedCharacters, 3);
  assert.throws(() => treat('merhaba'), /No subtitles/);
});

test('command line: writes a new file, keeps the original, reports with exit codes', () => {
  const cli = fileURLToPath(new URL('../bin/altyazi-doktoru.js', import.meta.url));
  const file = join(mkdtempSync(join(tmpdir(), 'altyazi-')), 'film.srt');
  const bytes = toWindows1254('1\n00:00:01,000 --> 00:00:03,000\nYağmur yağıyor\n');
  writeFileSync(file, bytes);
  const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
  assert.equal(run('--check', file).status, 0);
  assert.ok(!existsSync(file.replace('.srt', '.onarildi.srt')));
  assert.equal(run(file).status, 0);
  assert.match(readFileSync(file.replace('.srt', '.onarildi.srt'), 'utf8'), /Yağmur yağıyor/);
  assert.deepEqual(new Uint8Array(readFileSync(file)), bytes);
  assert.equal(run(file).status, 2, 'does not overwrite');
  assert.equal(run('--force', '--shift=-0.5', file).status, 0);
  writeFileSync(file, '1\n00:00:01,000 --> 00:00:01,100\nçok uzun bir cümle\n');
  assert.equal(run('--check', file).status, 1);
  assert.equal(run('--profile', 'x', file).status, 2);
});
