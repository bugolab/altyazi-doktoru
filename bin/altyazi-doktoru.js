#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { treat, PROFILES } from '../src/index.js';
import { describe } from '../src/messages.js';

const HELP = `Altyazı Doktoru

Kullanım: altyazi-doktoru [seçenekler] dosya.srt [dosya2.vtt ...]

  Onarılan dosya yanına "dosya.onarildi.srt" adıyla yazılır; aslına dokunulmaz.

  --check             yalnız denetle, dosya yazma; sorun varsa çıkış kodu 1
  --chars-only        yalnız bozuk harfleri onar, zamanlara ve satırlara dokunma
  --profile <ad>      ${Object.keys(PROFILES).join(', ')} (varsayılan: standard)
  --to <srt|vtt>      biçimi değiştir
  --shift <saniye>    bütün altyazıları kaydır, örnek: --shift=-1.5
  --lang <tr|en>      çıktı dili
  --force             önceki onarılmış dosyanın üzerine yaz
  --help              bu yardım`;

function fail(message) {
  console.error(message);
  process.exit(2);
}

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      check: { type: 'boolean' }, 'chars-only': { type: 'boolean' }, force: { type: 'boolean' },
      profile: { type: 'string', default: 'standard' }, to: { type: 'string' },
      shift: { type: 'string', default: '0' }, lang: { type: 'string', default: 'tr' },
      help: { type: 'boolean', short: 'h' },
    },
  });
} catch (error) { fail(error.message); }

const { values: o, positionals: files } = args;
if (o.help || !files.length) { console.log(HELP); process.exit(o.help ? 0 : 2); }
const shiftMs = Number(o.shift) * 1000;
if (!Number.isFinite(shiftMs)) fail(`--shift: ${o.shift}?`);
if (!PROFILES[o.profile]) fail(`--profile: ${Object.keys(PROFILES).join(', ')}`);
if (o.to && !['srt', 'vtt'].includes(o.to)) fail('--to: srt, vtt');
const t = (tr, en) => (o.lang === 'en' ? en : tr);

let status = 0;
for (const file of files) {
  try {
    const r = treat(readFileSync(file), {
      profile: o.profile, format: o.to, shiftMs, repairOnly: o['chars-only'],
    });
    const problems = o.check ? r.before : r.after;
    console.log(`${file}: ${r.original.length} ${t('altyazı', 'cues')}, ${r.encoding}`);
    if (r.repairedCharacters) {
      console.log(`  ${r.repairedCharacters} ${o.check ? t('bozuk harf', 'broken characters') : t('bozuk harf onarıldı', 'broken characters repaired')}`);
    }
    if (r.lostCharacters) console.log(`  ${r.lostCharacters} ${t('harf kaynakta silinmiş, geri getirilemez', 'characters are lost in the source and cannot be restored')}`);
    if (!o.check) console.log(`  ${r.before.length} -> ${r.after.length} ${t('zaman ve okunurluk sorunu', 'timing and readability problems')}`);
    for (const p of problems) console.log(`  #${p.cue + 1} ${describe(p, o.lang)}`);
    if (o.check) {
      if (problems.length || r.repairedCharacters || r.lostCharacters) status = Math.max(status, 1);
      continue;
    }
    const out = join(dirname(file), `${basename(file, extname(file))}.onarildi.${r.format}`);
    if (existsSync(out) && !o.force) throw new Error(t(`${out} zaten var (üzerine yazmak için --force)`, `${out} exists (use --force to overwrite)`));
    writeFileSync(out, r.output);
    console.log(`  ${t('yazıldı', 'wrote')}: ${out}`);
  } catch (error) {
    console.error(`${file}: ${error.message}`);
    status = 2;
  }
}
process.exitCode = status;
