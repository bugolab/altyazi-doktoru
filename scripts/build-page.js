// Puts the library into one HTML file, so the page works offline and needs no bundler.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const source = ['encoding', 'subtitles', 'check', 'fix', 'index', 'messages']
  .map((name) => read(`src/${name}.js`)
    .replace(/^import .*;\n/gm, '')
    .replace(/^export \{.*\};\n/gm, '')
    .replace(/^export /gm, ''))
  .join('\n');
mkdirSync(new URL('docs/', root), { recursive: true });
writeFileSync(new URL('docs/index.html', root), read('src/page.html').replace('/*SOURCE*/', () => source));
