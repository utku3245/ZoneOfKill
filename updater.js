// ZoneOfKill otomatik güncelleyici
// Oyun açılırken GitHub'daki son sürüme bakar. Daha yeniyse oyun dosyalarını (game.asar)
// indirir ve oyunu o dosyadan açar. İnternet yoksa ya da bir hata olursa yerleşik sürümle açılır.
const fs = require('fs');
const path = require('path');

const REPO = 'utku3245/ZoneOfKill';
const ASSET = 'game.asar';
const MAX_SIZE = 80 * 1024 * 1024;

// "1.2.10" > "1.2.9"
function newer(a, b) {
  const pa = String(a).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b).replace(/^v/, '').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
}

function updatesDir(app) { return path.join(app.getPath('userData'), 'updates'); }

function readState(app) {
  try { return JSON.parse(fs.readFileSync(path.join(updatesDir(app), 'current.json'), 'utf8')); } catch (e) { return null; }
}

// Hangi index.html açılacak: indirilmiş daha yeni bir sürüm varsa o, yoksa yerleşik olan
function gameEntry(app, builtinVersion) {
  const st = readState(app);
  if (st && st.file && newer(st.version, builtinVersion)) {
    const asar = path.join(updatesDir(app), st.file);
    const entry = path.join(asar, 'index.html');
    try { if (fs.existsSync(entry)) return { file: entry, version: st.version }; } catch (e) {}
  }
  return { file: path.join(__dirname, 'index.html'), version: builtinVersion };
}

function withTimeout(p, ms) {
  return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
}

// Yeni sürüm varsa indirir. onStatus(metin, yüzde) ile ekrana bilgi verir.
async function checkAndDownload(app, net, currentVersion, onStatus) {
  const res = await withTimeout(net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { 'User-Agent': 'ZoneOfKill-Updater', 'Accept': 'application/vnd.github+json' },
  }), 5000);
  if (!res.ok) return { updated: false, reason: 'http ' + res.status };
  const rel = await res.json();
  const latest = String(rel.tag_name || '').replace(/^v/, '');
  if (!latest || !newer(latest, currentVersion)) return { updated: false, reason: 'up-to-date', latest };
  const asset = (rel.assets || []).find(a => a.name === ASSET);
  if (!asset || asset.size > MAX_SIZE) return { updated: false, reason: 'no-asset' };

  onStatus && onStatus(`Yeni sürüm bulundu: v${latest}`, 0);
  const dl = await withTimeout(net.fetch(asset.browser_download_url, { headers: { 'User-Agent': 'ZoneOfKill-Updater' } }), 15000);
  if (!dl.ok || !dl.body) return { updated: false, reason: 'download ' + dl.status };
  const total = asset.size || Number(dl.headers.get('content-length')) || 0;
  const reader = dl.body.getReader();
  const chunks = []; let got = 0, lastT = Date.now();
  for (;;) {
    const { done, value } = await withTimeout(reader.read(), 20000);
    if (done) break;
    chunks.push(Buffer.from(value)); got += value.length;
    if (got > MAX_SIZE) throw new Error('too big');
    if (onStatus && Date.now() - lastT > 100) { lastT = Date.now(); onStatus(`Güncelleniyor... v${latest}`, total ? got / total : 0); }
  }
  if (total && got !== total) throw new Error('incomplete');

  const dir = updatesDir(app);
  fs.mkdirSync(dir, { recursive: true });
  const file = `game-${latest}.asar`;
  // Electron .asar dosyalarını klasör gibi gördüğü için yazarken original-fs kullanılır
  const ofs = require('original-fs');
  const tmp = path.join(dir, file + '.part');
  ofs.writeFileSync(tmp, Buffer.concat(chunks));
  try { ofs.unlinkSync(path.join(dir, file)); } catch (e) {}
  ofs.renameSync(tmp, path.join(dir, file));
  fs.writeFileSync(path.join(dir, 'current.json'), JSON.stringify({ version: latest, file }));
  onStatus && onStatus(`v${latest} hazır!`, 1);
  return { updated: true, latest };
}

// Eski indirilmiş sürümleri temizle (kullanımda olanı silmez)
function cleanup(app) {
  const st = readState(app); if (!st) return;
  const ofs = require('original-fs');
  try {
    for (const f of ofs.readdirSync(updatesDir(app))) {
      if (/^game-.*\.asar(\.part)?$/.test(f) && f !== st.file) { try { ofs.unlinkSync(path.join(updatesDir(app), f)); } catch (e) {} }
    }
  } catch (e) {}
}

module.exports = { newer, gameEntry, checkAndDownload, cleanup, REPO };
