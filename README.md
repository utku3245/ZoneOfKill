# ZoneOfKill

3D, 1v1 arena nişancı oyunu. Bota karşı ya da arkadaşınla **oda koduyla** internetten oyna.

## İndir ve oyna (Windows)
1. **ZoneOfKill.zip** dosyasını indir ([Releases](https://github.com/utku3245/ZoneOfKill/releases) sayfasından ya da arkadaşından al).
2. Zip'e sağ tık → **Tümünü ayıkla**.
3. **ZoneOfKill.exe**'yi aç. (Mavi uyarı çıkarsa: **Ek bilgi → Yine de çalıştır**)

Oyun her açılışta yeni sürüm var mı diye bakar ve kendini **otomatik günceller**.

## Özellikler
- 10 silah (tüfek, tabanca, pompalı, sniper, hafif makineli, çifte, makineli, seri tüfek, altıpatlar, nişancı tüfeği)
- El bombası, can paketleri, kayma ve eğilme
- 2 harita: Beton Arena ve Liman
- Mağaza, silah görünümleri, seviye sistemi, günlük görevler
- Bot ile oyna (3 zorluk, 4 bot tipi: Asker, Saldırgan, Nişancı, Kurnaz) veya arkadaşınla kod ile çevrim içi oyna
- Ayarlar: ses, grafik kalitesi, FOV, fare hassasiyeti, nişangah rengi

## Kontroller
| Tuş | İşlev |
|---|---|
| W A S D | Hareket |
| Fare / Sol tık / Sağ tık | Nişan / Ateş / Yakınlaştır |
| Shift | Koş |
| C | Kay (koşarken) / Eğil |
| Boşluk | Zıpla |
| R | Şarjör değiştir |
| G | El bombası |
| 1 … 0, Q, fare tekerleği | Silah değiştir |
| Esc | Duraklat |

## Geliştirme
Electron + Three.js + PeerJS.
```bash
npm install
npx electron .        # çalıştır
./build.sh            # Windows sürümü + güncelleme paketi (build/)
```
Yeni sürüm: `package.json` içindeki `version`'ı artır, `./build.sh` çalıştır ve `updates/` klasörünü commit'leyip push'la.
Oyunlar açılışta `updates/latest.json`'a bakar; daha yeni sürüm varsa `game-X.Y.Z.asar` dosyasını indirir,
SHA-256 ile doğrular ve onunla açılır. (`main.js`/`updater.js` değişirse yeni tam zip gerekir.)
