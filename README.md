# ZoneOfKill

3D, 1v1 arena nişancı oyunu. Bota karşı ya da arkadaşınla **oda koduyla** internetten oyna.

## ⬇️ İndir ve oyna (Windows)

### 👉 [ZoneOfKill.zip'i İNDİR](https://github.com/utku3245/ZoneOfKill/raw/main/indir/ZoneOfKill.zip) 👈
(Linke tıkla, indirme hemen başlar. Yaklaşık 100 MB.)

1. İnen **ZoneOfKill.zip** dosyasına sağ tıkla → **Tümünü ayıkla**.
2. Çıkan klasörde **ZoneOfKill.exe**'yi aç. (Mavi uyarı çıkarsa: **Ek bilgi → Yine de çalıştır**)
3. Oyun her açılışta yeni sürüm var mı diye bakar ve kendini **otomatik günceller**. İlk açılışta internet açık olsun.
4. Oyun kasarsa: **Ayarlar → Grafik kalitesi → Orta** ya da **Patates**.

## Özellikler
- 10 silah (tüfek, tabanca, pompalı, sniper, hafif makineli, çifte, makineli, seri tüfek, altıpatlar, nişancı tüfeği)
- El bombası, can paketleri, kayma ve eğilme
- 2 harita: Beton Arena ve Liman, gerçekçi grafikler (5 grafik modu: Patates → Yüksek Detay)
- 4 oyun modu: Klasik, Silah Oyunu, Sadece Kafa, Tek Vuruş
- Profil: adın, asker renklerin ve istatistiklerin
- Mağaza, genel ve silaha özel görünümler (Dijital, Karbon, Alev, Elmas), seviye sistemi, günlük görevler
- 22 başarım ve rozetler
- Arkadaşla oynarken de 4 mod (modu oda sahibi seçer)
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
