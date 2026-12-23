# ZoneOfKill

3D, 1v1 arena nişancı oyunu. Bota karşı ya da arkadaşınla **oda koduyla** internetten oyna.

## İndir ve oyna (Windows)
1. [Son sürüm](https://github.com/utku3245/ZoneOfKill/releases/latest) sayfasından **ZoneOfKill.zip** dosyasını indir.
2. Zip'e sağ tık → **Tümünü ayıkla**.
3. **ZoneOfKill.exe**'yi aç. (Mavi uyarı çıkarsa: **Ek bilgi → Yine de çalıştır**)

Oyun her açılışta yeni sürüm var mı diye bakar ve kendini **otomatik günceller**.

## Özellikler
- 10 silah (tüfek, tabanca, pompalı, sniper, hafif makineli, çifte, makineli, seri tüfek, altıpatlar, nişancı tüfeği)
- El bombası, can paketleri, kayma ve eğilme
- 2 harita: Beton Arena ve Liman
- Mağaza, silah görünümleri, seviye sistemi, günlük görevler
- Bot ile oyna (3 zorluk) veya arkadaşınla kod ile çevrim içi oyna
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
Yeni sürüm: `package.json` içindeki `version`'ı artır, `./build.sh` çalıştır,
`build/game.asar` ve `build/ZoneOfKill.zip` dosyalarını `vX.Y.Z` etiketli bir GitHub sürümüne yükle.
