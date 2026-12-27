# Altyazı Doktoru (Subtitle Doctor)

[Türkçe](README.md)

Repairs broken Turkish characters in subtitle files, and finds and fixes timing and readability problems.

```
Before: Yaðmur yaðýyor, þemsiyeni aç.
After : Yağmur yağıyor, şemsiyeni aç.
```

Reads SRT and WebVTT. No dependencies. Files never leave the device.

- **Characters:** undoes windows-1254 text read as windows-1252 (`þ ý ð`) and UTF-8 read as either (`ÅŸ Ä± ÄŸ`). Text in Icelandic, Czech, Vietnamese and similar languages, where those letters are real, is left alone.
- **Encoding:** reads UTF-8, UTF-16 and windows-1254; writes UTF-8.
- **Timing and layout:** trims overlaps, keeps fast cues on screen longer when nothing follows, re-breaks long lines, drops empty cues, sorts.
- **Never changes a word.** Whatever it cannot fix is listed for you.

## Use

Open **<https://bugolab.github.io/altyazi-doktoru/>** (or `docs/index.html` offline), or use Node.js 20 or later:

```sh
node bin/altyazi-doktoru.js --lang en film.srt   # writes film.onarildi.srt
node bin/altyazi-doktoru.js --check film.srt     # exit code 1 if there are problems, for CI
```

As a library:

```js
import { treat } from './src/index.js';
const { output, repairedCharacters, after } = treat(bytes, { profile: 'shorts' });
```

Reading speed and line limits follow the [Netflix Turkish Timed Text Style Guide](https://partnerhelp.netflixstudios.com/hc/en-us/articles/215342858-Turkish-Timed-Text-Style-Guide). The shorter line limit of the `shorts` profile is this project's own choice for vertical video.

## License

[MIT](LICENSE)
