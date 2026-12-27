# Altyazı Doktoru

[English](README.en.md)

Altyazı dosyalarındaki bozuk Türkçe harfleri onarır, zamanlama ve okunurluk sorunlarını bulup düzeltir.

```
Önce : Yaðmur yaðýyor, þemsiyeni aç.
Sonra: Yağmur yağıyor, şemsiyeni aç.
```

SRT ve WebVTT okur. Bağımlılığı yoktur. Dosyan cihazından çıkmaz.

## Neyi onarır

| Sorun | Ne yapar |
| --- | --- |
| `þ ý ð Þ Ý Ð` görünen harfler | Doğru Türkçe harfe çevirir |
| `ÅŸ Ä± ÄŸ` görünen harfler | Çift kodlamayı geri alır |
| Windows-1254 veya UTF-16 dosya | UTF-8 olarak kaydeder |
| Çakışan altyazılar | Bir öncekini kısaltır |
| Okumaya yetişilmeyen altyazı | Arkası boşsa ekranda daha uzun tutar |
| Uzun satırlar | En çok iki dengeli satıra böler |
| Boş veya sırası karışık altyazılar | Boşları atar, sıraya koyar |

Hiçbir kelimeyi değiştirmez. Kendisinin çözemediğini "elle bak" diye listeler. Kaynakta silinmiş harfler (`�`) geri getirilemez; sayısını söyler.

## Tarayıcıda kullan

**<https://bugolab.github.io/altyazi-doktoru/>** adresini aç, dosyanı seç. İnternetsiz kullanmak için `docs/index.html` dosyasını indirip açman yeter.

## Komut satırında kullan

Node.js 20 veya üstü gerekir.

```sh
node bin/altyazi-doktoru.js film.srt                      # film.onarildi.srt yazar, aslına dokunmaz
node bin/altyazi-doktoru.js --check film.srt              # yalnız denetler, sorun varsa çıkış kodu 1
node bin/altyazi-doktoru.js --chars-only film.srt         # yalnız harfleri onarır
node bin/altyazi-doktoru.js --profile shorts --to vtt film.srt
node bin/altyazi-doktoru.js --shift=-1.5 film.srt         # 1,5 saniye öne alır
```

## Sınırlar

| Profil | Karakter/saniye | Satır uzunluğu | Satır sayısı |
| --- | --- | --- | --- |
| `standard` | 17 | 42 | 2 |
| `kids` | 13 | 42 | 2 |
| `shorts` | 17 | 24 | 2 |

`standard` ve `kids` değerleri [Netflix Türkçe altyazı rehberine](https://partnerhelp.netflixstudios.com/hc/en-us/articles/215342858-Turkish-Timed-Text-Style-Guide) dayanır. `shorts` satır uzunluğu bu projenin dikey video için kendi seçimidir.

## Katkı

[CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bak. Onarılamayan bir dosya bulursan sorunlu birkaç satırı issue olarak aç; bütün altyazıyı yükleme, telif hakkı olabilir.

## Lisans

[MIT](LICENSE)
