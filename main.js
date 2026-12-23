const { app, BrowserWindow, net } = require('electron');
const path = require('path');
const updater = require('./updater');

// Kayıt klasörü eski adıyla kalır, böylece oyunun adı değişse de ilerleme kaybolmaz
app.setName('ZoneOfKill');
app.setPath('userData', path.join(app.getPath('appData'), 'arena-1v1'));

const BUILTIN_VERSION = require('./package.json').version;

async function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    title: 'ZoneOfKill',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    backgroundColor: '#0b0f17',
    webPreferences: { contextIsolation: true, backgroundThrottling: false }
  });
  win.setMenu(null);
  win.maximize();
  win.on('page-title-updated', e => e.preventDefault());

  // 1) Güncelleme ekranı
  await win.loadFile(path.join(__dirname, 'splash.html'));
  const show = (text, p) => {
    if (win.isDestroyed()) return;
    win.webContents.executeJavaScript(`window.setStatus && setStatus(${JSON.stringify(text)}, ${p == null ? 'null' : p})`).catch(() => {});
  };
  const current = updater.gameEntry(app, BUILTIN_VERSION).version;
  show(`Güncellemeler denetleniyor... (v${current})`, null);
  try {
    const r = await updater.checkAndDownload(app, net, current, show);
    if (!r.updated) show(r.reason === 'up-to-date' ? `En güncel sürüm (v${current})` : `Çevrimdışı açılıyor (v${current})`, null);
  } catch (e) {
    show(`Güncelleme atlandı (v${current})`, null);
  }
  await new Promise(r => setTimeout(r, 400));

  // 2) Oyunu aç (indirilen yeni sürüm varsa o, yoksa yerleşik sürüm)
  const entry = updater.gameEntry(app, BUILTIN_VERSION);
  if (!win.isDestroyed()) await win.loadFile(entry.file, { query: { v: entry.version } });
  updater.cleanup(app);
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
