const s = (ms) => (ms / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const n = (x) => x.toLocaleString('tr-TR');

const TR = {
  empty: () => 'boş altyazı',
  'bad-time': () => 'bitiş zamanı başlangıçtan önce',
  'too-short': (p) => `çok kısa görünüyor (${s(p.value)} sn)`,
  'too-long': (p) => `ekranda çok uzun kalıyor (${s(p.value)} sn)`,
  'too-fast': (p) => `okumaya yetişilmez (saniyede ${n(p.value)} karakter, sınır ${p.limit})`,
  'out-of-order': () => 'sıra karışık',
  overlap: (p) => `sonrakiyle ${s(p.value)} sn çakışıyor`,
  'long-line': (p) => `satır uzun (${p.value} karakter, sınır ${p.limit})`,
  'many-lines': (p) => `${p.value} satır var, sınır ${p.limit}`,
};
const EN = {
  empty: () => 'empty cue',
  'bad-time': () => 'ends before it starts',
  'too-short': (p) => `on screen for only ${p.value} ms`,
  'too-long': (p) => `on screen for ${p.value} ms`,
  'too-fast': (p) => `${p.value} characters a second, limit ${p.limit}`,
  'out-of-order': () => 'starts after the next cue',
  overlap: (p) => `overlaps the next cue by ${p.value} ms`,
  'long-line': (p) => `line has ${p.value} characters, limit ${p.limit}`,
  'many-lines': (p) => `${p.value} lines, limit ${p.limit}`,
};
export const describe = (problem, lang = 'tr') => (lang === 'en' ? EN : TR)[problem.code](problem);
