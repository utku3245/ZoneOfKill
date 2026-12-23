import * as THREE from 'three';
import { EffectComposer } from './vendor/postprocessing/EffectComposer.js';
import { RenderPass } from './vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './vendor/postprocessing/OutputPass.js';

// ---------------- AYARLAR ----------------
const DIFFS = [
  { acc: 0.22, dmg: 8,  react: 0.85, rate: 0.2,  speed: 4.3 }, // Kolay
  { acc: 0.34, dmg: 10, react: 0.5,  rate: 0.15, speed: 5.0 }, // Normal
  { acc: 0.48, dmg: 12, react: 0.28, rate: 0.12, speed: 5.8 }, // Zor
];
// ---------------- OYUN MODLARI ----------------
const MODES = {
  classic: { name: 'KLASİK',      win: 3, desc: '3 raunt kazanan maçı alır. Kendi silahlarınla oyna.' },
  gun:     { name: 'SİLAH OYUNU', win: 6, desc: 'Her öldürmede silahın değişir. 6 silahın hepsiyle öldüren kazanır.' },
  head:    { name: 'SADECE KAFA', win: 3, desc: 'Sadece kafaya gelen vuruşlar hasar verir. El bombası yok.' },
  one:     { name: 'TEK VURUŞ',   win: 5, desc: 'Her isabet öldürür! 5 raunt kazanan alır. El bombası yok.' },
};
const GUN_LADDER = ['rifle', 'smg', 'shotgun', 'revolver', 'sniper', 'pistol'];
let mode = 'classic';
const curMode = () => (online && online.open) ? 'classic' : mode;
const winScore = () => MODES[curMode()].win;
const ARENA = 28;
const PLAYER_R = 0.4, EYE = 1.6, BOT_R = 0.45;
// falloff: [hasarın düşmeye başladığı mesafe, en düşük olduğu mesafe, en düşük çarpan]
// move: hareket hızı çarpanı · adsFov: nişan alırken görüş · burst: tek tıkta kaç mermi
const WEAPONS = {
  rifle:    { name: 'TÜFEK',          mag: 30, rate: 0.1,   dmg: 20, head: 2,   reload: 1.8, spread: 0.012, pellets: 1,  auto: true,  kick: 0.012, falloff: [25, 50, 0.75], move: 1,    sound: 'rifle',   range: 'Orta',    desc: 'Her işe yarar, dengeli' },
  pistol:   { name: 'TABANCA',        mag: 20, rate: 0.12,  dmg: 23, head: 2,   reload: 1.4, spread: 0.014, pellets: 1,  auto: true,  kick: 0.016, falloff: [20, 40, 0.7],  move: 1.05, sound: 'rifle',   range: 'Orta',    desc: 'Hızlı şarjör, hafif' },
  shotgun:  { name: 'POMPALI',        mag: 6,  rate: 0.85,  dmg: 14, head: 1.5, reload: 2.4, spread: 0.065, pellets: 9,  auto: false, kick: 0.05,  falloff: [7, 32, 0.3],   move: 0.97, sound: 'shotgun', range: 'Kısa',    desc: 'Yakında tek atış, uzakta zayıf' },
  sniper:   { name: 'SNIPER',         mag: 5,  rate: 1.1,   dmg: 80, head: 2.5, reload: 2.6, spread: 0.06,  adsSpread: 0.0008, pellets: 1, auto: false, kick: 0.07, move: 0.9, sound: 'sniper', range: 'Çok uzun', desc: 'Kafaya tek atış, dürbünsüz isabetsiz' },
  smg:      { name: 'HAFİF MAKİNELİ', mag: 35, rate: 0.065, dmg: 15, head: 1.6, reload: 1.6, spread: 0.02,  pellets: 1,  auto: true,  kick: 0.009, falloff: [12, 30, 0.55], move: 1.08, sound: 'rifle',   range: 'Kısa',    desc: 'Çok hızlı ateş, uzakta zayıf' },
  double:   { name: 'ÇİFTE',          mag: 2,  rate: 0.25,  dmg: 13, head: 1.5, reload: 2.2, spread: 0.08,  pellets: 10, auto: false, kick: 0.07,  falloff: [5, 22, 0.25],  move: 1,    sound: 'shotgun', range: 'Çok kısa', desc: 'İki hızlı patlama, uzun şarjör' },
  lmg:      { name: 'MAKİNELİ',       mag: 75, rate: 0.09,  dmg: 18, head: 1.8, reload: 4.2, spread: 0.022, adsSpread: 0.009, pellets: 1, auto: true, kick: 0.01, falloff: [25, 50, 0.75], move: 0.82, sound: 'rifle', range: 'Orta', desc: 'Dev şarjör ama ağır ve yavaş' },
  burst:    { name: 'SERİ TÜFEK',     mag: 24, rate: 0.38,  dmg: 25, head: 2,   reload: 2.0, spread: 0.008, pellets: 1,  auto: false, kick: 0.01,  burst: 3, burstGap: 0.07, move: 1, sound: 'rifle', range: 'Uzun', desc: 'Tıkta 3 mermi, çok isabetli' },
  revolver: { name: 'ALTIPATLAR',     mag: 6,  rate: 0.45,  dmg: 48, head: 2,   reload: 2.0, spread: 0.007, pellets: 1,  auto: false, kick: 0.04,  falloff: [30, 60, 0.8],  move: 1.05, sound: 'sniper',  range: 'Uzun',    desc: 'Az mermi, çok sert vurur' },
  dmr:      { name: 'NİŞANCI TÜFEĞİ', mag: 12, rate: 0.28,  dmg: 40, head: 2,   reload: 2.3, spread: 0.03,  adsSpread: 0.002, pellets: 1, auto: false, kick: 0.035, adsFov: 35, move: 0.95, sound: 'sniper', range: 'Uzun', desc: 'Tek tek atış, hafif dürbün' },
};
const WEAPON_ORDER = ['rifle', 'shotgun', 'pistol', 'sniper', 'smg', 'double', 'lmg', 'burst', 'revolver', 'dmr'];

let diff = 1;

// ---------------- PARA & MAĞAZA ----------------
const SHOP = [
  { id: 'rifle',    price: 0,   color: '#38bdf8' },
  { id: 'pistol',   price: 150, color: '#a78bfa' },
  { id: 'smg',      price: 250, color: '#facc15' },
  { id: 'shotgun',  price: 300, color: '#fb923c' },
  { id: 'revolver', price: 300, color: '#f472b6' },
  { id: 'double',   price: 350, color: '#f97316' },
  { id: 'burst',    price: 400, color: '#60a5fa' },
  { id: 'lmg',      price: 450, color: '#a3a3a3' },
  { id: 'dmr',      price: 450, color: '#4ade80' },
  { id: 'sniper',   price: 500, color: '#34d399' },
];
const REWARD_MULT = [0.7, 1, 1.5];
const SAVE_KEY = 'arena1v1_save';
let save = { money: 0, owned: ['rifle'], level: 1, xp: 0, skins: ['default'], skin: 'default' };
try {
  const d = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (d && Array.isArray(d.owned)) save = {
    money: d.money | 0, owned: d.owned, level: Math.max(1, d.level | 0), xp: d.xp | 0,
    skins: Array.isArray(d.skins) ? d.skins : ['default'], skin: d.skin || 'default', quests: d.quests || null,
    profile: d.profile || null, stats: d.stats || null,
  };
} catch (e) {}
if (!save.skins.includes('default')) save.skins.push('default');
// ---------------- PROFİL ----------------
const LOOK_DEFAULT = { shirt: '#3b82f6', pants: '#1f2937', hair: '#4a2a1a', skin: '#f2c79b' };
if (!save.profile || typeof save.profile !== 'object') save.profile = { name: 'Oyuncu' + (1000 + Math.random() * 9000 | 0), ...LOOK_DEFAULT };
for (const k in LOOK_DEFAULT) if (!/^#[0-9a-f]{6}$/i.test(save.profile[k] || '')) save.profile[k] = LOOK_DEFAULT[k];
save.stats = Object.assign({ matches: 0, wins: 0, losses: 0, kills: 0, deaths: 0, heads: 0, shots: 0, hits: 0, streak: 0, bestStreak: 0, earned: 0, time: 0, wk: {} }, save.stats || {});
const cleanName = n => String(n || '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);

// ---------------- SEVİYE ----------------
const xpNeed = lvl => 100 + (lvl - 1) * 50;
function addXP(amount) {
  const ups = [];
  save.xp += amount;
  while (save.xp >= xpNeed(save.level)) {
    save.xp -= xpNeed(save.level); save.level++;
    const bonus = 50 * save.level; save.money += bonus; save.stats.earned += bonus; ups.push({ level: save.level, bonus });
  }
  return ups;
}

// ---------------- GÖRÜNÜMLER ----------------
const SKINS = [
  { id: 'default', name: 'STANDART', price: 0,   level: 1, body: 0x4a525e, grip: 0x3a2f25, accent: 0x38bdf8, glow: 0x0b4a6e },
  { id: 'camo',    name: 'KAMUFLAJ', price: 150, level: 2, body: 0x5b6b3a, grip: 0x3f3a24, accent: 0x84a33a, glow: 0x1a2a05, camo: true },
  { id: 'crimson', name: 'KIZIL',    price: 200, level: 3, body: 0x7f1d1d, grip: 0x1c1917, accent: 0xef4444, glow: 0x7f1d1d },
  { id: 'arctic',  name: 'BUZ',      price: 250, level: 4, body: 0xdbe4ee, grip: 0x8796ab, accent: 0x67e8f9, glow: 0x0e7490 },
  { id: 'neon',    name: 'NEON',     price: 350, level: 5, body: 0x161625, grip: 0x161625, accent: 0xff2bd6, glow: 0xff2bd6, bodyGlow: 0x1b0b3a },
  { id: 'gold',    name: 'ALTIN',    price: 600, level: 8, body: 0xd4a017, grip: 0x1c1917, accent: 0xfff1a8, glow: 0x8a6a00, metal: 0.55, bodyGlow: 0x3a2a00 },
];
const hex = n => '#' + n.toString(16).padStart(6, '0');
if (!save.owned.includes('rifle')) save.owned.push('rifle');
function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
const owns = w => save.owned.includes(w);
let sensMult = 1.6;
try { const v = parseFloat(localStorage.getItem('arena1v1_sens')); if (v > 0) sensMult = v; } catch (e) {}
function setSens(v) {
  sensMult = Math.round(v * 10) / 10;
  try { localStorage.setItem('arena1v1_sens', sensMult); } catch (e) {}
  document.querySelectorAll('.sensSlider').forEach(el => el.value = sensMult);
  document.querySelectorAll('.sensVal').forEach(el => el.textContent = sensMult.toFixed(1));
}
document.querySelectorAll('.sensSlider').forEach(el => el.addEventListener('input', () => setSens(+el.value)));
setSens(sensMult);

// ---------------- SAHNE ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fb3d9);
scene.fog = new THREE.Fog(0x8fb3d9, 45, 110);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 300);
camera.rotation.order = 'YXZ';
scene.add(camera);

scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x3b3a36, 1.1));
const sun = new THREE.DirectionalLight(0xfff1dd, 2.2);
sun.position.set(18, 30, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, near: 1, far: 90 });
sun.shadow.bias = -0.0005;
scene.add(sun);

// Parlama (bloom): sadece Yüksek grafik kalitesinde
let composer = null, bloomPass = null;
function setupComposer() {
  if (composer) return;
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.45, 0.5, 1.25);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}
addEventListener('resize', () => {
  if (composer) { composer.setSize(innerWidth, innerHeight); }
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------- HARİTALAR ----------------
function makeFloorTexture(base, tint, line) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1400; i++) {
    const v = Math.random() * 40 | 0;
    g.fillStyle = `rgba(${tint[0] + v},${tint[1] + v},${tint[2] + v},.22)`;
    g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  g.strokeStyle = line; g.lineWidth = 4; g.strokeRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2; g.strokeRect(6, 6, 244, 244);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ARENA, ARENA);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function makeContainerTex(color) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 64);
  for (let x = 0; x < 128; x += 8) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, 0, 3, 64); g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 4, 0, 2, 64); }
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, 128, 4); g.fillRect(0, 60, 128, 4);
  for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(90,50,20,.18)'; g.fillRect(Math.random() * 128, Math.random() * 64, 3 + Math.random() * 6, 2 + Math.random() * 5); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---- Dokular (kodla çizilir) ----
const rnd = (a, b) => a + Math.random() * (b - a);
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// Ahşap sandık: yatay tahtalar, çerçeve ve çapraz destek
function makeCrateTex() {
  return canvasTex(256, 256, (g, W, H) => {
    const planks = 5, ph = H / planks;
    for (let i = 0; i < planks; i++) {
      const base = [176 + rnd(-14, 14), 116 + rnd(-10, 10), 62 + rnd(-8, 8)];
      g.fillStyle = `rgb(${base[0] | 0},${base[1] | 0},${base[2] | 0})`; g.fillRect(0, i * ph, W, ph);
      for (let k = 0; k < 26; k++) {   // damarlar
        g.strokeStyle = `rgba(90,52,22,${rnd(0.08, 0.22)})`; g.lineWidth = rnd(0.6, 1.8);
        const y = i * ph + rnd(2, ph - 2); g.beginPath(); g.moveTo(0, y);
        for (let x = 0; x <= W; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + k) * rnd(0.5, 2));
        g.stroke();
      }
      g.fillStyle = 'rgba(40,22,8,.55)'; g.fillRect(0, i * ph, W, 2);   // tahta arası
      if (Math.random() < 0.6) { g.fillStyle = 'rgba(70,40,15,.5)'; g.beginPath(); g.ellipse(rnd(30, W - 30), i * ph + ph / 2, rnd(3, 6), rnd(2, 4), 0, 0, 7); g.fill(); } // budak
    }
    const fr = 22; g.fillStyle = '#8a5a2b';
    g.fillRect(0, 0, W, fr); g.fillRect(0, H - fr, W, fr); g.fillRect(0, 0, fr, H); g.fillRect(W - fr, 0, fr, H);
    g.save(); g.translate(W / 2, H / 2); g.rotate(Math.atan2(H, W)); g.fillRect(-W * 0.72, -fr / 2, W * 1.44, fr); g.restore();
    g.strokeStyle = 'rgba(30,15,5,.6)'; g.lineWidth = 3; g.strokeRect(fr, fr, W - fr * 2, H - fr * 2); g.strokeRect(1.5, 1.5, W - 3, H - 3);
    g.fillStyle = '#3b3b3b'; for (const [x, y] of [[11, 11], [W - 11, 11], [11, H - 11], [W - 11, H - 11]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } // çiviler
    const grd = g.createLinearGradient(0, H, 0, H * 0.6); grd.addColorStop(0, 'rgba(40,25,10,.35)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, W, H);
  }, false);
}
// Beton: paneller, kalıp delikleri, lekeler, altta kir
function makeConcreteTex(hex) {
  const c = new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.12), r = c.r * 255, gg = c.g * 255, b = c.b * 255;
  return canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const v = rnd(-22, 22); g.fillStyle = `rgba(${r + v | 0},${gg + v | 0},${b + v | 0},.5)`; g.fillRect(rnd(0, W), rnd(0, H), rnd(1, 3), rnd(1, 3)); }
    for (let i = 0; i < 7; i++) { const x = rnd(0, W), y = rnd(0, H), rr = rnd(15, 45); const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(30,30,35,.16)'); gr.addColorStop(1, 'rgba(30,30,35,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 4; i++) { const x = rnd(0, W); const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(20,20,25,.18)'); gr.addColorStop(1, 'rgba(20,20,25,0)'); g.fillStyle = gr; g.fillRect(x, 0, rnd(3, 10), rnd(60, 180)); } // akıntı izleri
    g.strokeStyle = 'rgba(15,18,24,.5)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2); g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, H / 2 + 2); g.lineTo(W, H / 2 + 2); g.stroke();
    g.fillStyle = 'rgba(10,12,16,.45)'; for (const x of [W / 4, W * 3 / 4]) for (const y of [H / 4, H * 3 / 4]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
    // kılcal çatlaklar
    g.strokeStyle = 'rgba(20,20,25,.3)'; g.lineWidth = 1;
    for (let i = 0; i < 3; i++) { let x = rnd(0, W), y = rnd(0, H); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rnd(-14, 14); y += rnd(4, 14); g.lineTo(x, y); } g.stroke(); }
  });
}
// Kum torbaları
function makeSandbagTex() {
  return canvasTex(256, 128, (g, W, H) => {
    g.fillStyle = '#5c5442'; g.fillRect(0, 0, W, H);
    const rows = 4, rh = H / rows, bw = 64;
    for (let r = 0; r < rows; r++) for (let i = -1; i < 5; i++) {
      const x = i * bw + (r % 2) * bw / 2 + 2, y = r * rh + 2, w = bw - 4, h = rh - 4;
      const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#b4aa8c'); gr.addColorStop(0.55, '#9c9174'); gr.addColorStop(1, '#6e6550');
      g.fillStyle = gr; g.beginPath(); g.roundRect(x, y, w, h, 9); g.fill();
      g.strokeStyle = 'rgba(50,44,32,.7)'; g.lineWidth = 1.5; g.stroke();
      for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(60,52,38,${rnd(0.05, 0.18)})`; g.fillRect(x + rnd(2, w - 4), y + rnd(2, h - 4), 2, 1); } // kumaş dokusu
      g.strokeStyle = 'rgba(70,60,42,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + w - 10, y + 3); g.lineTo(x + w - 10, y + h - 3); g.stroke(); // dikiş
    }
  });
}
const crateTex = makeCrateTex();
const concreteTexCache = {};
function concreteMat(hex, w, h, d) {
  concreteTexCache[hex] = concreteTexCache[hex] || makeConcreteTex(hex);
  const t = concreteTexCache[hex].clone(); t.needsUpdate = true;
  t.repeat.set(Math.max(1, Math.round(Math.max(w, d) / 3)), Math.max(1, Math.round(h / 2.6)));
  return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.035, roughness: 0.9, metalness: 0 });
}
const sandTex = makeSandbagTex();

const solidMeshes = [];   // mermilerin çarpacağı şeyler
const colliders = [];     // çarpışma kutuları {minX,maxX,minZ,maxZ,h}
const mapGroup = new THREE.Group(); scene.add(mapGroup);
const hemi = scene.children.find(o => o.isHemisphereLight);
const edgeMat = new THREE.LineBasicMaterial({ color: 0x111111, transparent: true, opacity: 0.35 });
const texCache = {};

function addBlock(x, z, w, d, h, color, collide = true, kind = 'box') {
  let m;
  if (kind === 'barrel') {
    m = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, h, 16), new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2 }));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.02, w / 2 + 0.02, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x222222 }));
    ring.position.y = h * 0.2; m.add(ring); const r2 = ring.clone(); r2.position.y = -h * 0.2; m.add(r2);
  } else {
    const geo = new THREE.BoxGeometry(w, h, d);
    let mat;
    if (kind === 'container') {
      const key = 'c' + color;
      texCache[key] = texCache[key] || makeContainerTex('#' + color.toString(16).padStart(6, '0'));
      const t = texCache[key].clone(); t.needsUpdate = true; t.repeat.set(Math.max(w, d) / 3, 1);
      mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, metalness: 0.15 });
    } else if (kind === 'sand') {
      const t = sandTex.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, Math.max(w, d) / 2), 1);
      mat = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 0.06, roughness: 1 });
    } else if (color === CRATE) {
      mat = new THREE.MeshStandardMaterial({ map: crateTex, bumpMap: crateTex, bumpScale: 0.05, roughness: 0.82 });
    } else mat = concreteMat(color, w, h, d);
    m = new THREE.Mesh(geo, mat);
    if (kind !== 'sand' && color !== CRATE) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
  }
  m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true;
  mapGroup.add(m); solidMeshes.push(m);
  if (collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, h });
  return m;
}

const CRATE = 0xc2874a, WALLC = 0x6b7a90, PILLAR = 0x8a95a8;
const MAPS = [
  {
    name: 'BETON ARENA',
    sky: 0x9cbfe3, hemi: [0xd8e8ff, 0x4a4036, 0.85], sun: [0xffe0b5, 2.9, 26, 19, 14], fog: [38, 105],
    floor: ['#5b6472', [80, 86, 96], 'rgba(20,25,35,.55)'], wall: 0x55607a,
    packs: [[11, 0], [-11, 0]],
    blocks: [
      [0, 0, 3, 3, 3.5, PILLAR],
      [-8, -6, 2, 2, 1.3, CRATE], [8, 6, 2, 2, 1.3, CRATE],
      [8, -6, 2, 2, 1.3, CRATE], [-8, 6, 2, 2, 1.3, CRATE],
      [0, -11, 6, 1, 2.6, WALLC], [0, 11, 6, 1, 2.6, WALLC],
      [-14, 0, 1, 7, 2.6, WALLC], [14, 0, 1, 7, 2.6, WALLC],
      [-17, -16, 3, 3, 3, PILLAR], [17, 16, 3, 3, 3, PILLAR],
      [17, -16, 3, 3, 3, PILLAR], [-17, 16, 3, 3, 3, PILLAR],
      [-6, -19, 2, 2, 1.3, CRATE], [6, 19, 2, 2, 1.3, CRATE],
      [6, -19, 2, 2, 1.3, CRATE], [-6, 19, 2, 2, 1.3, CRATE],
      [-22, -5, 2, 4, 1.3, CRATE], [22, 5, 2, 4, 1.3, CRATE],
      [22, -5, 2, 4, 1.3, CRATE], [-22, 5, 2, 4, 1.3, CRATE],
      [-4, 4, 1.5, 1.5, 1, CRATE], [4, -4, 1.5, 1.5, 1, CRATE],
    ],
  },
  {
    name: 'LİMAN',
    sky: 0xf0a868, hemi: [0xffd2a6, 0x2a2238, 0.8], sun: [0xffa860, 3.0, -26, 12, -10], fog: [30, 95],
    floor: ['#7a746a', [110, 100, 88], 'rgba(40,32,24,.5)'], wall: 0x7a6a58,
    packs: [[11, 0], [-11, 0]],
    // [x, z, en, derinlik, yükseklik, renk, tür] — her biri haritanın karşı tarafına da aynalanır
    half: [
      [-10, -8, 2.4, 6, 2.6, 0xb4372f, 'container'],
      [10, -13, 6, 2.4, 2.6, 0x2f6db4, 'container'],
      [-18, -14, 2.4, 6, 5.2, 0x3f8a45, 'container'],
      [4, -18, 6, 2.4, 2.6, 0xd98a29, 'container'],
      [-4, -9, 1.2, 1.2, 1.2, 0x2563eb, 'barrel'],
      [-6, -3, 1.2, 1.2, 1.2, 0xdc2626, 'barrel'],
      [16, -22, 1.2, 1.2, 1.2, 0x2563eb, 'barrel'],
      [18, -4, 1.2, 4, 1.0, 0x9c8a5c, 'sand'],
      [-22, -22, 4, 1.2, 1.0, 0x9c8a5c, 'sand'],
      [-24, -6, 1.2, 1.2, 1.2, 0xdc2626, 'barrel'],
    ],
    center: [[0, 0, 6, 2.4, 2.6, 0x8a8f96, 'container']],
  },
];
let mapIdx = -1;
function loadMap(i) {
  if (i === mapIdx) return;
  mapIdx = i;
  const M = MAPS[i];
  for (const c of [...mapGroup.children]) {
    mapGroup.remove(c);
    c.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== edgeMat) { if (o.material.map && o.material.map !== crateTex) o.material.map.dispose(); o.material.dispose(); } });
  }
  solidMeshes.length = 0; colliders.length = 0;
  scene.background = new THREE.Color(M.sky); scene.fog.color.setHex(M.sky);
  if (M.fog) { scene.fog.near = M.fog[0]; scene.fog.far = settings.quality === 'low' ? Math.min(80, M.fog[1]) : M.fog[1]; }
  if (hemi) { hemi.color.setHex(M.hemi[0]); hemi.groundColor.setHex(M.hemi[1]); hemi.intensity = M.hemi[2]; }
  sun.color.setHex(M.sun[0]); sun.intensity = M.sun[1]; sun.position.set(M.sun[2], M.sun[3], M.sun[4]);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ARENA * 2, ARENA * 2), new THREE.MeshStandardMaterial({ map: makeFloorTexture(...M.floor), roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  mapGroup.add(floor); solidMeshes.push(floor);

  const W = ARENA;
  addBlock(0, -W - 0.5, W * 2 + 2, 1, 5, M.wall, false);
  addBlock(0, W + 0.5, W * 2 + 2, 1, 5, M.wall, false);
  addBlock(-W - 0.5, 0, 1, W * 2, 5, M.wall, false);
  addBlock(W + 0.5, 0, 1, W * 2, 5, M.wall, false);

  if (M.blocks) for (const [x, z, w, d, h, c] of M.blocks) addBlock(x, z, w, d, h, c);
  if (M.half) for (const [x, z, w, d, h, c, k] of M.half) { addBlock(x, z, w, d, h, c, true, k); addBlock(-x, -z, w, d, h, c, true, k); }
  if (M.center) for (const [x, z, w, d, h, c, k] of M.center) addBlock(x, z, w, d, h, c, true, k);

  for (const [z, col] of [[24, 0x38bdf8], [-24, 0xf87171]]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.02, z); mapGroup.add(ring);
  }
  buildPacks(M.packs || []);
  mapGroup.updateMatrixWorld(true);
}

// ---------------- ÇARPIŞMA ----------------
function circleBox(x, z, r, c) {
  const cx = Math.max(c.minX, Math.min(x, c.maxX)), cz = Math.max(c.minZ, Math.min(z, c.maxZ));
  const dx = x - cx, dz = z - cz;
  return { hit: dx * dx + dz * dz < r * r, dx, dz, cx, cz };
}
function groundAt(x, z, r, y) {
  let g = 0;
  for (const c of colliders) if (y >= c.h - 0.45 && circleBox(x, z, r, c).hit) g = Math.max(g, c.h);
  return g;
}
function pushOut(p, r) {
  for (const c of colliders) {
    if (p.y >= c.h - 0.45) continue;
    const t = circleBox(p.x, p.z, r, c);
    if (!t.hit) continue;
    const d = Math.hypot(t.dx, t.dz);
    if (d > 1e-5) { p.x = t.cx + t.dx / d * r; p.z = t.cz + t.dz / d * r; }
    else {
      const pen = [p.x - c.minX + r, c.maxX - p.x + r, p.z - c.minZ + r, c.maxZ - p.z + r];
      const i = pen.indexOf(Math.min(...pen));
      if (i === 0) p.x = c.minX - r; else if (i === 1) p.x = c.maxX + r; else if (i === 2) p.z = c.minZ - r; else p.z = c.maxZ + r;
    }
  }
  const lim = ARENA - r;
  p.x = Math.max(-lim, Math.min(lim, p.x)); p.z = Math.max(-lim, Math.min(lim, p.z));
}
function lowObstacleAhead(x, z, dir) {
  if (dir.lengthSq() === 0) return false;
  const ax = x + dir.x * 0.9, az = z + dir.y * 0.9;
  let low = false;
  for (const c of colliders) {
    if (!circleBox(ax, az, BOT_R, c).hit) continue;
    if (c.h > 1.35) return false;     // yüksek engel: zıplanmaz, etrafından dolaşılır
    if (bot.pos.y < c.h - 0.45) low = true;
  }
  return low;
}
// Bot için engel: üstüne zıplanabilecek alçak sandıklar engel sayılmaz
function blockedForBot(x, z) {
  if (Math.abs(x) > ARENA - BOT_R || Math.abs(z) > ARENA - BOT_R) return true;
  for (const c of colliders) {
    if (bot.pos.y >= c.h - 0.45 || c.h <= 1.35) continue;
    if (circleBox(x, z, BOT_R, c).hit) return true;
  }
  return false;
}
function blocked(x, z, r) {
  if (Math.abs(x) > ARENA - r || Math.abs(z) > ARENA - r) return true;
  for (const c of colliders) if (circleBox(x, z, r, c).hit) return true;
  return false;
}
const ray = new THREE.Raycaster();
function lineOfSight(a, b) {
  const dir = b.clone().sub(a); const dist = dir.length(); dir.normalize();
  ray.set(a, dir); ray.far = dist;
  return ray.intersectObjects(solidMeshes, false).length === 0;
}

// ---------------- SES ----------------
let actx = null, noiseBuf = null, masterGain = null;

// ---------------- AYARLAR ----------------
const SETTINGS_KEY = 'arena1v1_settings';
const DEFAULT_SETTINGS = { volume: 80, quality: 'high', fov: 75, invertY: false, showFps: false, crosshair: '#ffffff' };
let settings = { ...DEFAULT_SETTINGS };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}); } catch (e) {}
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} }
function applyVolume() { if (masterGain) masterGain.gain.value = (settings.volume / 100) ** 1.5; }
function applyGraphics() {
  const q = settings.quality;
  renderer.setPixelRatio(q === 'low' ? 0.7 : q === 'medium' ? 1 : Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight);
  const shadows = q !== 'low', size = q === 'high' ? 2048 : 1024;
  if (renderer.shadowMap.enabled !== shadows || sun.shadow.mapSize.x !== size) {
    renderer.shadowMap.enabled = shadows;
    sun.shadow.mapSize.set(size, size);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); });
  }
  scene.fog.far = q === 'low' ? 80 : 105;
  if (q === 'high') { setupComposer(); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); }
}
function applySettings() {
  applyVolume(); applyGraphics();
  document.documentElement.style.setProperty('--ch', settings.crosshair);
  document.getElementById('fps').classList.toggle('hidden', !settings.showFps);
}
// ---------------- SES MOTORU ----------------
// Bütün sesler kod ile üretilir (dosya yok). Katmanlar: çatırtı + gövde + bas vuruş + yankı.
// Dünyadaki sesler (bot atışı, ayak sesi, patlama) 3D'dir: kulaklıkla yönü duyulur.
let reverbIn = null, comp = null;
function makeImpulse(sec, decay) {
  const len = actx.sampleRate * sec, buf = actx.createBuffer(2, len, actx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 40 ? i / 40 : 1);
  }
  return buf;
}
function initAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  actx = new AudioContext();
  comp = actx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
  masterGain = actx.createGain(); masterGain.connect(comp).connect(actx.destination); applyVolume();
  const conv = actx.createConvolver(); conv.buffer = makeImpulse(2.2, 3.2);
  reverbIn = actx.createGain(); reverbIn.gain.value = 0.55;
  reverbIn.connect(conv).connect(masterGain);
  noiseBuf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (actx.listener.positionX) actx.listener.positionY.value = 1.6;
}
// Bir sesin çıkış noktası: konum verilirse 3D (yön + mesafeye göre boğuklaşma), yoksa doğrudan
function outNode(pos, vol = 1, wet = 0.15) {
  const g = actx.createGain(); g.gain.value = vol;
  if (pos) {
    const pan = actx.createPanner();
    pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 3; pan.rolloffFactor = 0.9; pan.maxDistance = 200;
    if (pan.positionX) { pan.positionX.value = pos.x; pan.positionY.value = pos.y; pan.positionZ.value = pos.z; } else pan.setPosition(pos.x, pos.y, pos.z);
    const dist = camera.position.distanceTo(pos);
    const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(1200, 16000 - dist * 380);
    g.connect(lp).connect(pan).connect(masterGain);
    const send = actx.createGain(); send.gain.value = wet + Math.min(0.5, dist / 60); g.connect(send).connect(reverbIn);
  } else {
    g.connect(masterGain);
    const send = actx.createGain(); send.gain.value = wet; g.connect(send).connect(reverbIn);
  }
  return g;
}
function nz(dest, t, dur, type, f0, f1, gain, q = 1, attack = 0.002, off = Math.random()) {
  const src = actx.createBufferSource(); src.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = actx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(dest); src.start(t, off * 1.4, dur + 0.05); src.stop(t + dur + 0.05);
}
function tn(dest, t, dur, type, f0, f1, gain, attack = 0.002) {
  const o = actx.createOscillator(), g = actx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
// Silah ses profilleri: crack [frekans, süre, şiddet] · body [f0, f1, süre, şiddet] · thump [f0, f1, süre, şiddet] · wet yankı · mech mekanik ses
const GUN_SFX = {
  rifle:    { crack: [3800, 0.05, 0.8], body: [1500, 380, 0.17, 0.75], thump: [150, 45, 0.15, 0.9], wet: 0.22 },
  pistol:   { crack: [4500, 0.035, 0.7], body: [2000, 520, 0.11, 0.6], thump: [190, 60, 0.1, 0.6], wet: 0.18 },
  smg:      { crack: [5200, 0.03, 0.55], body: [2400, 800, 0.085, 0.5], thump: [220, 75, 0.07, 0.45], wet: 0.14 },
  lmg:      { crack: [3200, 0.055, 0.85], body: [1150, 300, 0.2, 0.85], thump: [120, 38, 0.19, 1.0], wet: 0.26 },
  burst:    { crack: [4200, 0.045, 0.75], body: [1700, 420, 0.14, 0.7], thump: [160, 50, 0.13, 0.8], wet: 0.2 },
  shotgun:  { crack: [2600, 0.05, 0.9], body: [950, 180, 0.38, 1.0], thump: [95, 32, 0.32, 1.2], wet: 0.35, mech: 'pump' },
  double:   { crack: [2400, 0.06, 1.0], body: [850, 160, 0.42, 1.1], thump: [85, 30, 0.36, 1.3], wet: 0.38 },
  sniper:   { crack: [6500, 0.03, 1.1], body: [1700, 260, 0.32, 0.95], thump: [110, 32, 0.32, 1.2], wet: 0.55, mech: 'bolt' },
  revolver: { crack: [4800, 0.04, 0.95], body: [1600, 340, 0.24, 0.9], thump: [140, 42, 0.22, 1.0], wet: 0.4 },
  dmr:      { crack: [5600, 0.035, 0.95], body: [1800, 360, 0.22, 0.85], thump: [130, 40, 0.2, 0.95], wet: 0.4 },
};
function playGun(id, opts = {}) {
  if (!actx) return;
  const P = GUN_SFX[id] || GUN_SFX.rifle, t = actx.currentTime, v = (opts.vol ?? 1) * (0.92 + Math.random() * 0.16);
  const d = outNode(opts.pos, 0.95 * v, P.wet);
  const j = 0.94 + Math.random() * 0.12;   // her atış biraz farklı
  nz(d, t, P.crack[1], 'highpass', P.crack[0] * j, P.crack[0] * j, P.crack[2], 1, 0.001);
  nz(d, t, P.body[2], 'bandpass', P.body[0] * j, P.body[1], P.body[3], 0.9, 0.002);
  nz(d, t, P.body[2] * 1.8, 'lowpass', 2200 * j, 300, P.body[3] * 0.35, 0.7, 0.004);
  tn(d, t, P.thump[2], 'sine', P.thump[0] * j, P.thump[1], P.thump[3], 0.002);
  tn(d, t, 0.012, 'square', 900 * j, 300, 0.12, 0.001);
  if (!opts.pos) {
    if (P.mech === 'pump') { mech('pump', t + 0.38); }
    if (P.mech === 'bolt') { mech('bolt', t + 0.45); }
    if (id !== 'shotgun' && id !== 'double' && id !== 'revolver') casing(t + 0.28 + Math.random() * 0.1, id === 'lmg' || id === 'sniper' || id === 'dmr');
  }
}
function casing(t, heavy) {   // yere düşen mermi kovanı
  const d = outNode(null, 0.12, 0.05);
  for (let i = 0; i < 3; i++) {
    const tt = t + i * (0.06 + Math.random() * 0.05), f = (heavy ? 3200 : 4300) * (0.9 + Math.random() * 0.25);
    tn(d, tt, 0.07, 'sine', f, f * 0.98, 0.6 / (i + 1)); tn(d, tt, 0.05, 'sine', f * 1.51, f * 1.5, 0.3 / (i + 1));
  }
}
function mech(kind, t, pos) {   // silahın mekanik sesleri
  if (!actx) return;
  if (t == null) t = actx.currentTime;
  const d = outNode(pos, 0.5, 0.06);
  const clk = (tt, f, g, dur = 0.02) => { nz(d, tt, dur, 'bandpass', f, f * 0.8, g, 3, 0.001); tn(d, tt, dur * 0.8, 'square', f / 4, f / 6, g * 0.15); };
  switch (kind) {
    case 'pump': clk(t, 1800, 0.5, 0.05); nz(d, t + 0.02, 0.09, 'bandpass', 900, 500, 0.25, 2); clk(t + 0.17, 2400, 0.6, 0.04); break;
    case 'bolt': clk(t, 2600, 0.4); nz(d, t + 0.03, 0.12, 'bandpass', 1500, 900, 0.18, 3); clk(t + 0.2, 1900, 0.5); clk(t + 0.32, 2900, 0.55); break;
    case 'magOut': clk(t, 1500, 0.45, 0.03); nz(d, t + 0.02, 0.08, 'bandpass', 700, 400, 0.15, 2); break;
    case 'magIn': clk(t, 1100, 0.65, 0.035); clk(t + 0.04, 2100, 0.35, 0.02); break;
    case 'rack': clk(t, 2300, 0.45); nz(d, t + 0.01, 0.07, 'bandpass', 1300, 2000, 0.18, 3); clk(t + 0.1, 3000, 0.55); break;
    case 'shell': clk(t, 1300, 0.45, 0.03); nz(d, t + 0.015, 0.05, 'bandpass', 600, 400, 0.2, 2); break;
    case 'empty': clk(t, 3200, 0.35, 0.015); break;
    case 'switch': nz(d, t, 0.12, 'bandpass', 900, 600, 0.12, 1.2, 0.02); clk(t + 0.1, 2200, 0.35); break;
    case 'pin': clk(t, 4200, 0.3, 0.015); tn(d, t + 0.02, 0.15, 'sine', 3600, 3500, 0.12); break;
    case 'clink': { const f = 2400 + Math.random() * 900; tn(d, t, 0.09, 'sine', f, f, 0.45); tn(d, t, 0.06, 'sine', f * 1.6, f * 1.6, 0.2); clk(t, 1500, 0.25); break; }
  }
}
// Şarjör değiştirme sesleri (süreye göre dağıtılır)
let reloadTimers = [];
function reloadSfx(id, T) {
  if (!actx) return;
  stopReloadSfx();
  const at = (f, k) => reloadTimers.push(setTimeout(() => mech(k), f * T * 1000));
  if (id === 'shotgun') { for (let i = 0; i < 4; i++) at(0.15 + i * 0.17, 'shell'); at(0.88, 'pump'); }
  else if (id === 'double') { at(0.1, 'rack'); at(0.45, 'shell'); at(0.6, 'shell'); at(0.85, 'rack'); }
  else if (id === 'revolver') { at(0.12, 'magOut'); for (let i = 0; i < 3; i++) at(0.4 + i * 0.12, 'shell'); at(0.88, 'rack'); }
  else if (id === 'sniper') { at(0.15, 'magOut'); at(0.55, 'magIn'); at(0.82, 'bolt'); }
  else { at(0.12, 'magOut'); at(0.55, 'magIn'); at(0.83, 'rack'); }
}
function stopReloadSfx() { reloadTimers.forEach(clearTimeout); reloadTimers = []; }
function footstep(pos, loud = 1, surfaceSoft = false) {
  if (!actx) return;
  const t = actx.currentTime, d = outNode(pos, 0.6 * loud, 0.04);
  nz(d, t, 0.07, 'lowpass', surfaceSoft ? 500 : 900, 200, 0.7, 1, 0.003);
  nz(d, t, 0.025, 'bandpass', 2800 + Math.random() * 800, 2000, surfaceSoft ? 0.05 : 0.18, 2, 0.001);
  tn(d, t, 0.06, 'sine', 90, 55, 0.35);
}
function landSfx(pos, k) {
  if (!actx) return;
  const t = actx.currentTime, d = outNode(pos, 0.45 * k, 0.05);
  nz(d, t, 0.12, 'lowpass', 700, 150, 0.8, 1, 0.003); tn(d, t, 0.12, 'sine', 80, 40, 0.6);
}
function jumpSfx() { if (!actx) return; const t = actx.currentTime, d = outNode(null, 0.2, 0.02); nz(d, t, 0.12, 'bandpass', 500, 1100, 0.3, 1.2, 0.02); }
function explosionSfx(pos) {
  if (!actx) return;
  const t = actx.currentTime, d = outNode(pos, 1.7, 0.6);
  nz(d, t, 0.05, 'highpass', 2500, 2500, 0.9, 1, 0.001);
  nz(d, t, 1.6, 'lowpass', 1800, 70, 1.2, 0.8, 0.004);
  nz(d, t + 0.05, 0.9, 'bandpass', 500, 120, 0.6, 0.7, 0.01);
  tn(d, t, 0.9, 'sine', 70, 22, 1.4, 0.003);
  for (let i = 0; i < 7; i++) nz(d, t + 0.15 + Math.random() * 0.7, 0.03, 'bandpass', 2000 + Math.random() * 3000, 1500, 0.15, 3, 0.001);  // dağılan parçalar
}
function hitSfx(head, kill) {
  if (!actx) return;
  const t = actx.currentTime, d = outNode(null, 0.35, 0.03);
  if (head) { tn(d, t, 0.28, 'sine', 1900, 1880, 0.5); tn(d, t, 0.2, 'sine', 2850, 2840, 0.25); nz(d, t, 0.03, 'highpass', 5000, 5000, 0.3); }
  else { nz(d, t, 0.05, 'bandpass', 1400, 700, 0.6, 1.5); tn(d, t, 0.05, 'sine', 220, 120, 0.4); }
  if (kill) { tn(d, t + 0.06, 0.35, 'triangle', 660, 660, 0.25); tn(d, t + 0.14, 0.4, 'triangle', 990, 990, 0.22); }
}
function hurtSfx(big) {
  if (!actx) return;
  const t = actx.currentTime, d = outNode(null, 0.45, 0.02);
  tn(d, t, 0.18, 'sine', 120, 55, big ? 0.9 : 0.6); nz(d, t, 0.12, 'lowpass', 600, 150, 0.4, 1, 0.003);
}
function whizSfx(pos) {   // yanından geçen mermi
  if (!actx) return;
  const t = actx.currentTime, d = outNode(pos, 0.35, 0.02);
  nz(d, t, 0.1, 'bandpass', 4500, 1800, 0.5, 4, 0.01);
}
function ricochetSfx(pos) {
  if (!actx) return;
  const t = actx.currentTime, d = outNode(pos, 0.3, 0.1);
  nz(d, t, 0.03, 'highpass', 3000, 3000, 0.5); const f = 2200 + Math.random() * 1500; tn(d, t + 0.01, 0.25, 'sine', f, f * 0.55, 0.15);
}
function heartbeat() { if (!actx) return; const t = actx.currentTime, d = outNode(null, 0.5, 0); tn(d, t, 0.12, 'sine', 55, 40, 0.8); tn(d, t + 0.2, 0.12, 'sine', 50, 38, 0.6); }
function pickupSfx() { if (!actx) return; const t = actx.currentTime, d = outNode(null, 0.25, 0.25); [660, 880, 1320].forEach((f, i) => tn(d, t + i * 0.07, 0.25, 'triangle', f, f, 0.5)); }
function uiTick() { if (!actx) return; const t = actx.currentTime; tn(masterGain, t, 0.03, 'sine', 1300, 1100, 0.05); }
function stingSfx(win) {
  if (!actx) return;
  const t = actx.currentTime, d = outNode(null, 0.3, 0.3);
  (win ? [523, 659, 784, 1046] : [392, 330, 262]).forEach((f, i) => tn(d, t + i * 0.11, 0.35, 'triangle', f, f, 0.45));
}
function updateListener() {
  if (!actx) return;
  const L = actx.listener, p = camera.position;
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  if (L.positionX) {
    const t = actx.currentTime;
    L.positionX.setValueAtTime(p.x, t); L.positionY.setValueAtTime(p.y, t); L.positionZ.setValueAtTime(p.z, t);
    L.forwardX.setValueAtTime(f.x, t); L.forwardY.setValueAtTime(f.y, t); L.forwardZ.setValueAtTime(f.z, t);
    L.upX.setValueAtTime(u.x, t); L.upY.setValueAtTime(u.y, t); L.upZ.setValueAtTime(u.z, t);
  } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
}
// Eski arayüz (uyumluluk için)
function playShot(kind, vol = 1) { if (kind === 'boom') return explosionSfx(null); playGun(kind, { vol }); }
function beep(freq, len = 0.06, vol = 0.15, type = 'square') {
  if (!actx) return;
  const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
  o.type = type === 'square' ? 'triangle' : type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol * 0.8, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(masterGain); o.start(t); o.stop(t + len);
}

// ---------------- SİLAH MODELLERİ ----------------
const gunMat = new THREE.MeshStandardMaterial({ color: 0x4a525e, roughness: 0.5, metalness: 0.25 });
const gunMat2 = new THREE.MeshStandardMaterial({ color: 0x3a2f25, roughness: 0.8 });
const accentMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0b4a6e, roughness: 0.4 });
let camoTex = null;
function makeCamo() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#5b6b3a'; g.fillRect(0, 0, 128, 128);
  const cols = ['#3f4a26', '#7d7a4a', '#2c2a1c', '#6b8040'];
  for (let i = 0; i < 40; i++) {
    g.fillStyle = cols[i % 4]; g.beginPath();
    g.ellipse(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 16, 4 + Math.random() * 10, Math.random() * 3, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function applySkin(id) {
  const sk = SKINS.find(x => x.id === id) || SKINS[0];
  if (sk.camo && !camoTex) camoTex = makeCamo();
  gunMat.color.setHex(sk.camo ? 0xffffff : sk.body); gunMat.map = sk.camo ? camoTex : null;
  gunMat.metalness = sk.metal ?? 0.25; gunMat.roughness = sk.metal ? 0.3 : 0.5;
  gunMat.emissive.setHex(sk.bodyGlow || 0x000000); gunMat.needsUpdate = true;
  gunMat2.color.setHex(sk.grip);
  accentMat.color.setHex(sk.accent); accentMat.emissive.setHex(sk.glow);
  accentMat.emissiveIntensity = sk.id === 'neon' ? 1.6 : 1;
}
function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; }
function cyl(r, l, mat, x, y, z) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 12), mat); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); return m; }

function makeRifle() {
  const g = new THREE.Group();
  g.add(box(0.08, 0.1, 0.5, gunMat, 0, 0, 0));
  g.add(cyl(0.018, 0.35, gunMat, 0, 0.015, -0.42));
  g.add(box(0.06, 0.16, 0.07, gunMat, 0, -0.12, -0.05));
  g.add(box(0.06, 0.12, 0.06, gunMat2, 0, -0.09, 0.14));
  g.add(box(0.07, 0.09, 0.22, gunMat2, 0, -0.02, 0.33));
  g.add(box(0.05, 0.05, 0.14, gunMat, 0, 0.08, -0.02));
  g.add(box(0.085, 0.02, 0.3, accentMat, 0, 0.05, -0.05));
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.015, -0.62); g.add(muzzle);
  g.userData.muzzle = muzzle;
  return g;
}
function makeShotgun() {
  const g = new THREE.Group();
  g.add(box(0.09, 0.11, 0.4, gunMat, 0, 0, 0));
  g.add(cyl(0.028, 0.55, gunMat, 0, 0.02, -0.45));
  g.add(cyl(0.022, 0.42, gunMat, 0, -0.04, -0.4));
  g.add(box(0.075, 0.07, 0.18, gunMat2, 0, -0.04, -0.38));
  g.add(box(0.07, 0.14, 0.26, gunMat2, 0, -0.05, 0.3));
  g.add(box(0.095, 0.02, 0.2, accentMat, 0, 0.06, 0));
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, -0.74); g.add(muzzle);
  g.userData.muzzle = muzzle;
  return g;
}
function makePistol() {
  const g = new THREE.Group();
  g.add(box(0.07, 0.09, 0.32, gunMat, 0, 0, -0.05));          // kızak
  g.add(cyl(0.016, 0.06, gunMat, 0, 0.005, -0.23));            // namlu ucu
  g.add(box(0.065, 0.2, 0.09, gunMat2, 0, -0.13, 0.06));       // kabza
  g.add(box(0.06, 0.03, 0.12, gunMat, 0, -0.06, -0.06));       // tetik korkuluğu
  g.add(box(0.075, 0.015, 0.22, accentMat, 0, 0.05, -0.05));   // mavi şerit
  g.add(box(0.015, 0.025, 0.02, gunMat, 0, 0.055, -0.19));     // arpacık
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.005, -0.27); g.add(muzzle);
  g.userData.muzzle = muzzle;
  return g;
}
function makeSniper() {
  const g = new THREE.Group();
  g.add(box(0.07, 0.1, 0.6, gunMat, 0, 0, 0.02));               // gövde
  g.add(cyl(0.017, 0.6, gunMat, 0, 0.02, -0.58));               // uzun namlu
  g.add(cyl(0.028, 0.08, gunMat, 0, 0.02, -0.9));               // susturucu ucu
  g.add(cyl(0.024, 0.26, gunMat, 0, 0.095, -0.02));             // dürbün
  g.add(cyl(0.03, 0.025, accentMat, 0, 0.095, -0.16));          // dürbün halkası ön
  g.add(cyl(0.03, 0.025, accentMat, 0, 0.095, 0.12));           // dürbün halkası arka
  g.add(box(0.02, 0.03, 0.03, gunMat, 0, 0.065, -0.08));         // dürbün ayağı
  g.add(box(0.02, 0.03, 0.03, gunMat, 0, 0.065, 0.06));
  g.add(box(0.06, 0.15, 0.06, gunMat, 0, -0.11, -0.02));        // şarjör
  g.add(box(0.07, 0.12, 0.28, gunMat2, 0, -0.03, 0.42));        // dipçik
  g.add(box(0.06, 0.12, 0.06, gunMat2, 0, -0.1, 0.18));         // kabza
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0.02, -0.95); g.add(muzzle);
  g.userData.muzzle = muzzle;
  g.userData.scaleMul = 0.8;
  return g;
}
function finish(g, mz) { const m = new THREE.Object3D(); m.position.set(0, mz[0], mz[1]); g.add(m); g.userData.muzzle = m; return g; }
function makeSMG() {
  const g = new THREE.Group();
  g.add(box(0.075, 0.1, 0.36, gunMat, 0, 0, -0.02));
  g.add(cyl(0.02, 0.16, gunMat, 0, 0.01, -0.28));
  g.add(box(0.05, 0.22, 0.05, gunMat, 0, -0.15, -0.1));          // uzun şarjör
  g.add(box(0.06, 0.13, 0.06, gunMat2, 0, -0.1, 0.08));           // kabza
  g.add(box(0.03, 0.03, 0.22, gunMat, 0, 0.0, 0.26));              // tel dipçik
  g.add(box(0.03, 0.1, 0.03, gunMat, 0, -0.04, 0.37));
  g.add(box(0.08, 0.015, 0.25, accentMat, 0, 0.055, -0.03));
  return finish(g, [0.01, -0.37]);
}
function makeDouble() {
  const g = new THREE.Group();
  g.add(cyl(0.024, 0.55, gunMat, -0.026, 0.02, -0.42));
  g.add(cyl(0.024, 0.55, gunMat, 0.026, 0.02, -0.42));
  g.add(box(0.11, 0.09, 0.22, gunMat, 0, 0, -0.06));
  g.add(box(0.1, 0.06, 0.3, gunMat2, 0, -0.04, -0.33));           // ahşap el kundağı
  g.add(box(0.08, 0.15, 0.34, gunMat2, 0, -0.07, 0.22));          // ahşap dipçik
  g.add(box(0.115, 0.015, 0.12, accentMat, 0, 0.05, -0.06));
  return finish(g, [0.02, -0.7]);
}
function makeLMG() {
  const g = new THREE.Group();
  g.add(box(0.11, 0.13, 0.55, gunMat, 0, 0, 0));
  g.add(cyl(0.024, 0.5, gunMat, 0, 0.02, -0.5));
  g.add(cyl(0.04, 0.2, gunMat2, 0, 0.02, -0.38));                 // namlu kılıfı
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.09, 16), gunMat2); // tambur şarjör
  drum.position.set(-0.09, -0.12, -0.05); drum.rotation.z = Math.PI / 2; g.add(drum);
  g.add(box(0.07, 0.12, 0.07, gunMat2, 0, -0.12, 0.14));
  g.add(box(0.08, 0.12, 0.26, gunMat, 0, -0.02, 0.38));
  g.add(box(0.015, 0.2, 0.015, gunMat, -0.04, -0.12, -0.62)); g.add(box(0.015, 0.2, 0.015, gunMat, 0.04, -0.12, -0.62)); // ayaklar
  g.add(box(0.115, 0.02, 0.4, accentMat, 0, 0.075, -0.02));
  g.userData.scaleMul = 0.9;
  return finish(g, [0.02, -0.76]);
}
function makeBurst() {
  const g = new THREE.Group();
  g.add(box(0.08, 0.11, 0.5, gunMat, 0, 0, 0));
  g.add(cyl(0.019, 0.3, gunMat, 0, 0.015, -0.38));
  g.add(box(0.06, 0.15, 0.06, gunMat, 0, -0.12, -0.08));
  g.add(box(0.06, 0.12, 0.06, gunMat2, 0, -0.09, 0.12));
  g.add(box(0.07, 0.1, 0.2, gunMat, 0, -0.01, 0.34));
  g.add(box(0.05, 0.06, 0.12, gunMat, 0, 0.09, -0.02));            // kırmızı nokta nişangah gövdesi
  g.add(box(0.06, 0.02, 0.02, accentMat, 0, 0.12, -0.02));
  g.add(box(0.085, 0.02, 0.2, accentMat, 0, 0.055, -0.18));
  return finish(g, [0.015, -0.55]);
}
function makeRevolver() {
  const g = new THREE.Group();
  g.add(cyl(0.022, 0.24, gunMat, 0, 0.02, -0.2));                // namlu
  g.add(box(0.035, 0.03, 0.24, gunMat, 0, 0.045, -0.2));           // namlu üstü
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 6), gunMat); drum.rotation.x = Math.PI / 2; drum.position.set(0, 0.0, -0.04); g.add(drum);
  g.add(box(0.06, 0.08, 0.1, gunMat, 0, 0.0, 0.05));
  g.add(box(0.06, 0.18, 0.08, gunMat2, 0, -0.11, 0.1));
  g.add(box(0.07, 0.015, 0.12, accentMat, 0, 0.065, -0.2));
  return finish(g, [0.02, -0.33]);
}
function makeDMR() {
  const g = new THREE.Group();
  g.add(box(0.08, 0.11, 0.58, gunMat, 0, 0, 0));
  g.add(cyl(0.018, 0.42, gunMat, 0, 0.02, -0.5));
  g.add(cyl(0.022, 0.18, gunMat, 0, 0.1, -0.02));                // kısa dürbün
  g.add(box(0.02, 0.03, 0.03, gunMat, 0, 0.07, -0.02));
  g.add(box(0.06, 0.14, 0.06, gunMat, 0, -0.11, -0.06));
  g.add(box(0.06, 0.12, 0.06, gunMat2, 0, -0.09, 0.14));
  g.add(box(0.075, 0.12, 0.24, gunMat2, 0, -0.02, 0.4));
  g.add(cyl(0.028, 0.02, accentMat, 0, 0.1, -0.11));
  return finish(g, [0.02, -0.72]);
}
const viewModels = { rifle: makeRifle(), pistol: makePistol(), shotgun: makeShotgun(), sniper: makeSniper(), smg: makeSMG(), double: makeDouble(), lmg: makeLMG(), burst: makeBurst(), revolver: makeRevolver(), dmr: makeDMR() };
const HIP = new THREE.Vector3(0.15, -0.13, -0.3), ADS = new THREE.Vector3(0, -0.075, -0.26);
for (const k in viewModels) { viewModels[k].scale.setScalar(0.45 * (viewModels[k].userData.scaleMul || 1)); viewModels[k].position.copy(HIP); camera.add(viewModels[k]); }

// Namlu alevi: yıldız şeklinde, çapraz iki düzlem, her atışta farklı açı ve boy
const flashTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.18, 'rgba(255,220,120,.95)'); gr.addColorStop(0.45, 'rgba(255,140,40,.45)'); gr.addColorStop(1, 'rgba(255,90,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    g.save(); g.translate(64, 64); g.rotate(i * Math.PI / 3 + Math.random() * 0.3);
    const sg = g.createLinearGradient(0, 0, 60, 0); sg.addColorStop(0, 'rgba(255,240,180,.9)'); sg.addColorStop(1, 'rgba(255,150,40,0)');
    g.fillStyle = sg; g.beginPath(); g.moveTo(0, -5); g.lineTo(60, 0); g.lineTo(0, 5); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const flashMat = new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
function makeFlash() {
  const g = new THREE.Group();
  const a = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.35), flashMat);            // önden bakış
  const b = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), flashMat); b.rotation.y = Math.PI / 2; b.position.z = -0.12; // yandan uzun alev
  const c2 = b.clone(); c2.rotation.x = Math.PI / 2;
  g.add(a, b, c2); g.visible = false; return g;
}
const flash = makeFlash();
const botFlash = makeFlash(); botFlash.scale.setScalar(2.2);
let botFlashT = 0;
const flashLight = new THREE.PointLight(0xffb347, 0, 8);
scene.add(flashLight);

// ---------------- EFEKTLER ----------------
const effects = [];
function tracer(from, to, color) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9, toneMapped: false }));
  scene.add(line); effects.push({ obj: line, life: 0.08, max: 0.08 });
}
function spark(pos, color = 0xffe08a) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({ color, transparent: true }));
  m.position.copy(pos); scene.add(m); effects.push({ obj: m, life: 0.18, max: 0.18, grow: true });
}
// Kurşun deliği dokusu
const holeTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  gr.addColorStop(0, 'rgba(5,5,5,1)'); gr.addColorStop(0.22, 'rgba(15,12,10,.95)'); gr.addColorStop(0.4, 'rgba(40,35,30,.55)'); gr.addColorStop(1, 'rgba(40,35,30,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(20,18,15,.6)'; g.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) { const a = Math.random() * 7, l = 10 + Math.random() * 14; g.beginPath(); g.moveTo(32 + Math.cos(a) * 6, 32 + Math.sin(a) * 6); g.lineTo(32 + Math.cos(a) * l, 32 + Math.sin(a) * l); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
const holeGeo = new THREE.PlaneGeometry(1, 1);
const decals = [];
const DECAL_LIFE = 12;
function bulletHole(hit) {
  if (!hit.face) return;
  const max = settings.quality === 'low' ? 15 : 50;
  const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
  const m = new THREE.Mesh(holeGeo, holeMat.clone());
  m.position.copy(hit.point).addScaledVector(n, 0.012);
  m.lookAt(hit.point.clone().add(n)); m.rotateZ(Math.random() * 7);
  m.scale.setScalar(0.14 + Math.random() * 0.06);
  scene.add(m); decals.push({ m, t: DECAL_LIFE });
  while (decals.length > max) { const d = decals.shift(); scene.remove(d.m); d.m.material.dispose(); }
}
function clearDecals() { for (const d of decals) { scene.remove(d.m); d.m.material.dispose(); } decals.length = 0; }
// Parçacıklar: kıvılcım (parlak, yerçekimli) ve toz (büyüyen, sönen)
const particles = [];
const sparkGeo = new THREE.BoxGeometry(0.02, 0.02, 0.09);
const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false });
const dustTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
function impactFx(hit, onBody) {
  const q = settings.quality;
  const n = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize() : new THREE.Vector3(0, 1, 0);
  if (onBody) {
    // vücuda isabet: kısa kırmızı çarpma bulutu
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0xd23c3c, transparent: true, depthWrite: false }));
    sp.position.copy(hit.point); sp.scale.setScalar(0.25); scene.add(sp);
    particles.push({ o: sp, v: n.clone().multiplyScalar(0.6), life: 0.25, max: 0.25, grow: 2.2, dust: true });
    return;
  }
  bulletHole(hit);
  const nSpark = q === 'low' ? 2 : q === 'medium' ? 4 : 6;
  for (let i = 0; i < nSpark; i++) {
    const m = new THREE.Mesh(sparkGeo, sparkMat);
    m.position.copy(hit.point);
    const v = n.clone().multiplyScalar(rnd(2, 5)).add(new THREE.Vector3(rnd(-2.5, 2.5), rnd(0, 3), rnd(-2.5, 2.5)));
    m.lookAt(m.position.clone().add(v)); scene.add(m);
    particles.push({ o: m, v, life: rnd(0.15, 0.35), max: 0.35, g: 12 });
  }
  if (q !== 'low') {
    const col = hit.object.material && hit.object.material.map === crateTex ? 0xb08a5a : 0xb9b4aa;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: col, transparent: true, opacity: 0.55, depthWrite: false }));
    sp.position.copy(hit.point).addScaledVector(n, 0.08); sp.scale.setScalar(0.2); scene.add(sp);
    particles.push({ o: sp, v: n.clone().multiplyScalar(0.8).add(new THREE.Vector3(0, 0.3, 0)), life: 0.6, max: 0.6, grow: 3.5, dust: true });
  }
}
function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life -= dt;
    if (p.g) p.v.y -= p.g * dt;
    p.o.position.addScaledVector(p.v, dt);
    if (p.dust) { const k = 1 - p.life / p.max; p.o.scale.setScalar((p.o.userData.s0 ??= p.o.scale.x) * (1 + k * p.grow)); p.o.material.opacity = Math.max(0, p.life / p.max) * (p.o.userData.op0 ??= p.o.material.opacity); }
    else p.o.lookAt(p.o.position.clone().add(p.v));
    if (p.life <= 0) { scene.remove(p.o); if (p.dust) p.o.material.dispose(); particles.splice(i, 1); }
  }
  for (let i = decals.length - 1; i >= 0; i--) {
    const d = decals[i]; d.t -= dt;
    if (d.t < 2) d.m.material.opacity = Math.max(0, d.t / 2);
    if (d.t <= 0) { scene.remove(d.m); d.m.material.dispose(); decals.splice(i, 1); }
  }
  if (botFlashT > 0) { botFlashT -= dt; if (botFlashT <= 0) botFlash.visible = false; }
}
function updateEffects(dt) {
  updateParticles(dt);
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i]; e.life -= dt;
    e.obj.material.opacity = Math.max(0, e.life / e.max);
    if (e.grow) e.obj.scale.setScalar(1 + (1 - e.life / e.max) * (e.big || 1.5));
    if (e.life <= 0) { scene.remove(e.obj); e.obj.geometry.dispose(); e.obj.material.dispose(); effects.splice(i, 1); }
  }
}

// ---------------- BOT MODELİ ----------------
const botGroup = new THREE.Group();
const redMat = new THREE.MeshStandardMaterial({ color: 0xdc3b3b, roughness: 0.6 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a2d35, roughness: 0.7 });
const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2a2d35, roughness: 0.75 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xe0b08a, roughness: 0.8 });
const visorMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2a2a, emissiveIntensity: 0.6 });
const bootMat = new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.8 });
// İskelet: botGroup (konum + yön) → rig (düşme) → body (zıplama/sallanma) → kalçalar/üst gövde
const rig = new THREE.Group(); botGroup.add(rig);
const body = new THREE.Group(); rig.add(body);
// Roblox tarzı kısa ve tıknaz vücut (R6 oranları): bacak 2 birim, gövde 2x2, kafa ~1.4
function makeLeg(x) {
  const hip = new THREE.Group(); hip.position.set(x, 0.56, 0);
  const thigh = box(0.27, 0.29, 0.27, pantsMat, 0, -0.14, 0);
  const knee = new THREE.Group(); knee.position.y = -0.28;
  const shin = box(0.27, 0.24, 0.27, pantsMat, 0, -0.12, 0);
  const boot = box(0.28, 0.06, 0.31, bootMat, 0, -0.25, -0.015);
  knee.add(shin, boot); hip.add(thigh, knee); body.add(hip);
  thigh.userData.part = shin.userData.part = 'leg';
  return { hip, knee, thigh, shin, boot };
}
const LL = makeLeg(-0.14), LR = makeLeg(0.14);
const upper = new THREE.Group(); upper.position.y = 0.56; body.add(upper);   // bel ekseni
const torso = box(0.56, 0.56, 0.3, redMat, 0, 0.28, 0);
const vest = box(0.565, 0.06, 0.31, darkMat, 0, 0.03, 0);          // kemer
const neck = new THREE.Group(); neck.position.y = 0.56;
// Roblox kafası: kenarları yuvarlatılmış silindir, önünde gülen yüz
const faceCanvas = document.createElement('canvas'); faceCanvas.width = 512; faceCanvas.height = 256;
let faceTex = null;
function drawFace(skin) {
  const g = faceCanvas.getContext('2d');
  g.fillStyle = skin; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#1a1a1a';
  for (const x of [226, 286]) { g.beginPath(); g.ellipse(x, 112, 9, 15, 0, 0, 7); g.fill(); }
  g.strokeStyle = '#1a1a1a'; g.lineWidth = 7; g.lineCap = 'round';
  g.beginPath(); g.arc(256, 140, 34, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();
  if (faceTex) faceTex.needsUpdate = true;
}
drawFace('#f2c79b');
faceTex = new THREE.CanvasTexture(faceCanvas); faceTex.colorSpace = THREE.SRGBColorSpace;
const headProfile = [[0, -0.165], [0.15, -0.165], [0.175, -0.15], [0.185, -0.12], [0.185, 0.12], [0.175, 0.15], [0.15, 0.165], [0, 0.165]].map(([x, y]) => new THREE.Vector2(x, y));
const headGeo = new THREE.LatheGeometry(headProfile, 28);
const head = new THREE.Mesh(headGeo, new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.7 }));
head.position.set(0, 0.175, 0);   // dokunun ortası (yüz) zaten öne (-z) bakar
// Saç: blok blok, hafif dağınık
const hairMat = new THREE.MeshStandardMaterial({ color: 0x4a2a1a, roughness: 0.9 });
const hair = new THREE.Group();
hair.add(box(0.39, 0.09, 0.39, hairMat, 0, 0.165, 0));
for (const [x, z, h] of [[-0.12, 0.08, 0.1], [0.08, 0.1, 0.13], [-0.02, -0.06, 0.12], [0.13, -0.08, 0.09], [-0.13, -0.1, 0.08]]) hair.add(box(0.13, h, 0.13, hairMat, x, 0.2 + h / 2, z));
hair.add(box(0.39, 0.14, 0.06, hairMat, 0, 0.1, 0.17));    // arka saç
head.add(hair);
neck.add(head);
// Kollar omuzdan döner, silahı tutar
function makeArm(x) {
  const sh = new THREE.Group(); sh.position.set(x, 0.5, 0);
  const arm = box(0.27, 0.5, 0.27, redMat, 0, -0.22, 0);
  const hand = box(0.2, 0.08, 0.2, skinMat, 0, -0.5, 0);
  sh.add(arm, hand); upper.add(sh); arm.userData.part = 'body';
  return { sh, arm };
}
const AL = makeArm(-0.415), AR = makeArm(0.415);
AL.sh.rotation.set(-1.25, 0, 0.4); AR.sh.rotation.set(-1.3, 0, -0.08);
const gunPivot = new THREE.Group(); gunPivot.position.set(0.1, 0.34, -0.25); upper.add(gunPivot);
const botGun = box(0.08, 0.1, 0.65, new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5 }), 0, 0, -0.3);
botGun.add(box(0.06, 0.14, 0.07, darkMat, 0, -0.1, 0.05));
const botMuzzle = new THREE.Object3D(); botMuzzle.position.set(0, 0, -0.35); botGun.add(botMuzzle);
botMuzzle.add(botFlash);
gunPivot.add(botGun);
upper.add(torso, vest, neck);
botGroup.traverse(o => { if (o.isMesh) o.castShadow = true; });
scene.add(botGroup);
torso.userData.part = vest.userData.part = 'body';
head.userData.part = 'head';
const botHitMeshes = [torso, vest, head, LL.thigh, LL.shin, LR.thigh, LR.shin, AL.arm, AR.arm];

function resetBotPose() {
  rig.rotation.set(0, 0, 0); rig.position.set(0, 0, 0); body.position.set(0, 0, 0);
  upper.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0); gunPivot.rotation.set(0, 0, 0); gunPivot.position.z = -0.25;
  for (const L of [LL, LR]) { L.hip.rotation.set(0, 0, 0); L.knee.rotation.set(0, 0, 0); }
  AL.sh.rotation.set(-1.25, 0, 0.4); AR.sh.rotation.set(-1.3, 0, -0.08);
}
const lerp = (a, b, t) => a + (b - a) * Math.min(1, t);
function animateBot(dt, info) {
  const { fwd, side, speed, aimPitch } = info;
  const amt = Math.min(1, speed / 5);
  const t = performance.now() / 1000;
  if (bot.ground) bot.walk += dt * (4 + speed * 1.6);
  if (bot.ground && speed > 0.5) {
    bot.stepAcc = (bot.stepAcc || 0) + speed * dt;
    if (bot.stepAcc >= 1.9) { bot.stepAcc = 0; footstep(new THREE.Vector3(bot.pos.x, bot.pos.y + 0.1, bot.pos.z), Math.min(1.3, speed / 4) * (bot.crouch > 0.5 ? 0.3 : 1)); }
  }
  if (bot.land > 0.55 && !bot.landPlayed) { bot.landPlayed = true; landSfx(new THREE.Vector3(bot.pos.x, bot.pos.y, bot.pos.z), bot.land); }
  if (bot.land < 0.3) bot.landPlayed = false;
  const ph = bot.walk;
  if (!bot.ground) {
    // Havada: bacaklar toplanır
    for (const [L, k] of [[LL, 1], [LR, -1]]) {
      L.hip.rotation.x = lerp(L.hip.rotation.x, 0.55 + k * 0.15, dt * 12);
      L.knee.rotation.x = lerp(L.knee.rotation.x, -1.1, dt * 12);
      L.hip.rotation.z = lerp(L.hip.rotation.z, 0, dt * 10);
    }
  } else {
    for (const [L, o] of [[LL, 0], [LR, Math.PI]]) {
      const sw = Math.sin(ph + o);
      L.hip.rotation.x = lerp(L.hip.rotation.x, sw * 0.65 * amt * Math.sign(fwd || 1) * Math.min(1, Math.abs(fwd) + 0.35), dt * 14);
      L.hip.rotation.z = lerp(L.hip.rotation.z, sw * 0.28 * amt * side * (o ? -1 : 1), dt * 14);
      const bend = Math.max(0, Math.sin(ph + o - 1.3)) * 1.1 * amt + bot.land * 0.6;
      L.knee.rotation.x = lerp(L.knee.rotation.x, -bend, dt * 16);
    }
  }
  // Gövde: zıplama yaylanması, yürürken iniş-çıkış, nefes
  const bob = bot.ground ? Math.abs(Math.sin(ph)) * 0.05 * amt : 0;
  body.position.y = bob - bot.land * 0.16 + Math.sin(t * 2.2) * 0.008 - (bot.crouch || 0) * 0.25;
  if (bot.crouch > 0.05 && bot.ground) for (const L of [LL, LR]) { L.hip.rotation.x += 0.9 * bot.crouch; L.knee.rotation.x -= 1.5 * bot.crouch; }
  // Bel: hareket yönüne eğilme + nişan + geri tepme + vurulma sarsıntısı
  upper.rotation.x = lerp(upper.rotation.x, -0.12 * fwd * amt + aimPitch * 0.5 + bot.kick * 0.12 + bot.flinch * 0.35, dt * 14);
  upper.rotation.z = lerp(upper.rotation.z, -0.1 * side * amt + Math.sin(ph) * 0.03 * amt + bot.flinch * 0.12 * bot.flinchDir, dt * 12);
  upper.rotation.y = lerp(upper.rotation.y, Math.sin(ph) * 0.06 * amt, dt * 10);
  neck.rotation.x = lerp(neck.rotation.x, aimPitch * 0.5, dt * 10);
  gunPivot.position.z = -0.25 + bot.kick * 0.07;
  gunPivot.rotation.x = bot.kick * 0.15 + (bot.reloadT > 0 ? -0.6 : 0);
  AL.sh.rotation.x = lerp(AL.sh.rotation.x, bot.reloadT > 0 ? -0.6 + Math.sin(t * 12) * 0.2 : -1.25, dt * 10);
  bot.kick = Math.max(0, bot.kick - dt * 10);
  bot.flinch = Math.max(0, bot.flinch - dt * 5);
  bot.land = Math.max(0, bot.land - dt * 5);
}
function animateBotDeath(dt) {
  bot.deathT += dt;
  const k = Math.min(1, bot.deathT / 0.7), e = k * k;
  // Önce dizlerin üstüne çöker, sonra yana-arkaya devrilir
  for (const L of [LL, LR]) { L.knee.rotation.x = lerp(L.knee.rotation.x, -1.6, dt * 10); L.hip.rotation.x = lerp(L.hip.rotation.x, 1.1, dt * 8); }
  body.position.y = lerp(body.position.y, -0.28, dt * 8);
  upper.rotation.x = lerp(upper.rotation.x, 0.5, dt * 6);
  rig.rotation.x = 1.35 * e; rig.rotation.z = 0.35 * e * bot.flinchDir;
  rig.position.y = -0.1 * e;
  gunPivot.rotation.x = lerp(gunPivot.rotation.x, 1.2, dt * 6);
  AR.sh.rotation.x = lerp(AR.sh.rotation.x, -0.2, dt * 6); AL.sh.rotation.x = lerp(AL.sh.rotation.x, 0.2, dt * 6);
}

// ---------------- DURUM ----------------
const player = { pos: new THREE.Vector3(), vy: 0, ground: true, slideT: 0, slideCD: 0, slideDir: new THREE.Vector2(), eye: EYE, yaw: 0, pitch: 0, hp: 100, weapon: 'rifle', ammo: {}, fireT: 0, reloadT: 0, moving: false, bob: 0 };
const bot = { pos: new THREE.Vector3(), yaw: 0, hp: 100, ammo: 30, fireT: 0, reloadT: 0, seen: 0, strafe: 1, strafeT: 0, avoid: 1, avoidT: 0, walk: 0, dead: false, vy: 0, ground: true, land: 0, kick: 0, flinch: 0, flinchDir: 1, deathT: 0, jumpCD: 0 };
let score = { you: 0, bot: 0 };
let matchHeads = 0;
let state = 'menu'; // menu | countdown | playing | roundEnd | over
let stateT = 0, paused = false;
const keys = {};
let mouseDown = false, aiming = false, recoil = 0;

const $ = id => document.getElementById(id);
const hud = $('hud');

function resetRound() {
  stopReloadSfx(); clearDecals();
  const M = curMode();
  if (M === 'gun') player.weapon = GUN_LADDER[Math.min(score.you, GUN_LADDER.length - 1)];
  else if (!owns(player.weapon)) player.weapon = 'rifle';
  const side = online && !online.host ? -1 : 1;
  player.pos.set(0, 0, 24 * side); player.vy = 0; player.yaw = side === 1 ? 0 : Math.PI; player.pitch = 0; player.hp = 100; player.lastHow = '';
  player.ammo = Object.fromEntries(Object.keys(WEAPONS).map(k => [k, WEAPONS[k].mag])); player.burstLeft = 0; player.nades = 2; player.nadeCD = 0; player.reloadT = 0; player.fireT = 0; player.slideT = 0; player.slideCD = 0; player.eye = EYE;
  bot.pos.set(0, 0, -24 * side); bot.yaw = side === 1 ? Math.PI : 0; bot.hp = 100; bot.crouch = 0;
  net.target = null; bot.ammo = (bot.T || BOT_TYPES.soldier).mag; bot.reloadT = 0; bot.fireT = 0; bot.seen = 0; bot.dead = false; bot.nades = (bot.T || BOT_TYPES.soldier).nades; bot.lostT = 0; bot.aimT = 0; bot.mode = null; bot.engageT = 0;
  clearGrenades(); resetPacks();
  if (M === 'head' || M === 'one') { player.nades = 0; bot.nades = 0; }
  bot.vy = 0; bot.ground = true; bot.land = 0; bot.kick = 0; bot.flinch = 0; bot.deathT = 0; bot.jumpCD = 0;
  resetBotPose(); botGroup.rotation.set(0, bot.yaw, 0); botGroup.position.copy(bot.pos);
  state = 'countdown'; stateT = 3;
  updateHUD();
}
function startMatch(mapI) {
  applyBotType(online && online.open ? 'soldier' : pickBotType());
  loadMap(mapI ?? (Math.random() < 0.5 ? 0 : 1));
  setOppLabels();
  score = { you: 0, bot: 0 }; matchHeads = 0; questsDoneThisMatch = []; applySkin(save.skin);
  $('feed').innerHTML = '';
  resetRound();
}

function feed(text, color) {
  const d = document.createElement('div'); d.textContent = text; d.style.color = color;
  $('feed').prepend(d); setTimeout(() => d.remove(), 4000);
}
function setCenter(big, small = '') { $('center').innerHTML = big ? `${big}${small ? `<small>${small}</small>` : ''}` : ''; }

function endRound(winner, how) {
  if (state !== 'playing') return;
  if (winner === 'you') { questEvent('round'); if (how) questEvent('kill_' + how); save.stats.kills++; if (how && WEAPONS[how]) save.stats.wk[how] = (save.stats.wk[how] || 0) + 1; score.you++; feed(isOnline() ? 'Rakibi vurdun!' : 'Botu yendin!', '#38bdf8'); bot.dead = true; hitSfx(false, true); setTimeout(() => stingSfx(true), 500); }
  else { score.bot++; save.stats.deaths++; feed(isOnline() ? (net.remote?.name || 'Rakip') + ' seni vurdu' : (bot.T ? bot.T.name.charAt(0) + bot.T.name.slice(1).toLocaleLowerCase('tr') : 'Bot') + ' seni vurdu', '#f87171'); hurtSfx(true); setTimeout(() => stingSfx(false), 400); }
  if (score.you >= winScore() || score.bot >= winScore()) {
    state = 'over'; stateT = 2;
    setCenter(winner === 'you' ? 'MAÇI KAZANDIN!' : 'MAÇI KAYBETTİN');
  } else {
    state = 'roundEnd'; stateT = 2.5;
    setCenter(winner === 'you' ? 'RAUNT SENİN' : 'RAUNT BOTUN', curMode() === 'gun' && winner === 'you' ? `Sıradaki silah: ${WEAPONS[GUN_LADDER[score.you]].name}` : `${score.you} - ${score.bot}`);
  }
  updateHUD();
}

// ---------------- GİRİŞ ----------------
const canvas = renderer.domElement;
function lock() { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  if (!locked && (state === 'countdown' || state === 'playing' || state === 'roundEnd')) {
    paused = !isOnline(); $('pause').classList.remove('hidden'); mouseDown = false; aiming = false;
  }
});
document.addEventListener('mousemove', e => {
  if (document.pointerLockElement !== canvas) return;
  const sens = (aiming ? (player.weapon === 'sniper' ? 0.0005 : 0.0012 * ((WEAPONS[player.weapon].adsFov || 50) / 50)) : 0.0022) * sensMult;
  player.yaw -= e.movementX * sens;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch - e.movementY * sens * (settings.invertY ? -1 : 1)));
});
document.addEventListener('mousedown', e => {
  if (document.pointerLockElement !== canvas) return;
  if (e.button === 0) { mouseDown = true; tryFire(true); }
  if (e.button === 2) aiming = true;
});
document.addEventListener('mouseup', e => { if (e.button === 0) mouseDown = false; if (e.button === 2) aiming = false; });
document.addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyC' && !e.repeat) startSlide();
  const dg = /^Digit(\d)$/.exec(e.code);
  if (dg) { const i = dg[1] === '0' ? 9 : +dg[1] - 1; switchWeapon(WEAPON_ORDER[i]); }
  if (e.code === 'KeyG' && !e.repeat) throwGrenade();
  if (e.code === 'KeyQ') cycleWeapon(1);
});
document.addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false; });

document.querySelectorAll('.diff').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('.diff').forEach(x => x.classList.remove('sel'));
  b.classList.add('sel'); diff = +b.dataset.d;
}));
$('playBtn').onclick = () => { initAudio(); $('menu').classList.add('hidden'); $('modePanel').classList.remove('hidden'); };
$('modeBack').onclick = () => { $('modePanel').classList.add('hidden'); $('menu').classList.remove('hidden'); };
document.querySelectorAll('.modeCard').forEach(b => b.addEventListener('click', () => {
  mode = b.dataset.m; $('modePanel').classList.add('hidden'); hud.classList.remove('hidden'); paused = false; startMatch(); lock();
}));
$('resumeBtn').onclick = () => { $('pause').classList.add('hidden'); paused = false; lock(); };
$('quitBtn').onclick = () => { $('pause').classList.add('hidden'); paused = false; if (online) leaveOnline(); toMenu(); };
$('againBtn').onclick = () => {
  if (isOnline()) { if (online.host) hostStart(); else { send({ t: 'again' }); $('againBtn').textContent = 'Oda sahibi bekleniyor...'; } return; }
  $('end').classList.add('hidden'); hud.classList.remove('hidden'); startMatch(); lock();
};
$('menuBtn').onclick = () => { $('end').classList.add('hidden'); if (online) leaveOnline(); toMenu(); };
$('shopBtn').onclick = () => { renderShop(); $('menu').classList.add('hidden'); $('shop').classList.remove('hidden'); };
$('shopBack').onclick = () => { $('shop').classList.add('hidden'); $('menu').classList.remove('hidden'); };
$('questBtn').onclick = () => { renderQuests(); $('menu').classList.add('hidden'); $('questsPanel').classList.remove('hidden'); };
$('questBack').onclick = () => { $('questsPanel').classList.add('hidden'); $('menu').classList.remove('hidden'); updateQuestBadge(); };
$('onlineBtn').onclick = () => { $('menu').classList.add('hidden'); $('onlinePanel').classList.remove('hidden'); $('roomBox').classList.add('hidden'); onlineStatus(''); };
$('onlineBack').onclick = () => { closePeer(); $('onlinePanel').classList.add('hidden'); $('menu').classList.remove('hidden'); };
$('createBtn').onclick = createRoom;
$('joinBtn').onclick = joinRoom;
$('joinCode').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') joinRoom(); });
$('joinCode').addEventListener('keyup', e => e.stopPropagation());
let settingsFrom = 'menu';
function openSettings(from) {
  settingsFrom = from; renderSettings();
  $(from).classList.add('hidden'); $('settingsPanel').classList.remove('hidden');
}
$('settingsBtn').onclick = () => openSettings('menu');
$('pauseSettingsBtn').onclick = () => openSettings('pause');
$('settingsBack').onclick = () => { $('settingsPanel').classList.add('hidden'); $(settingsFrom).classList.remove('hidden'); };
function renderSettings() {
  $('setVol').value = settings.volume; $('setVolVal').textContent = settings.volume;
  $('setFov').value = settings.fov; $('setFovVal').textContent = settings.fov;
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('sel', b.dataset.q === settings.quality));
  document.querySelectorAll('[data-ch]').forEach(b => b.classList.toggle('sel', b.dataset.ch === settings.crosshair));
  $('setInvert').classList.toggle('on', settings.invertY); $('setInvert').textContent = settings.invertY ? 'AÇIK' : 'KAPALI';
  $('setFps').classList.toggle('on', settings.showFps); $('setFps').textContent = settings.showFps ? 'AÇIK' : 'KAPALI';
  $('setFull').classList.toggle('on', !!document.fullscreenElement); $('setFull').textContent = document.fullscreenElement ? 'AÇIK' : 'KAPALI';
}
const changed = () => { saveSettings(); applySettings(); renderSettings(); };
$('setVol').addEventListener('input', e => { settings.volume = +e.target.value; changed(); });
$('setVol').addEventListener('change', () => { initAudio(); beep(880, 0.08, 0.2, 'triangle'); });
$('setFov').addEventListener('input', e => { settings.fov = +e.target.value; changed(); });
document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { settings.quality = b.dataset.q; changed(); });
document.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { settings.crosshair = b.dataset.ch; changed(); });
$('setInvert').onclick = () => { settings.invertY = !settings.invertY; changed(); };
$('setFps').onclick = () => { settings.showFps = !settings.showFps; changed(); };
$('setFull').onclick = async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch (e) {}
  setTimeout(renderSettings, 200);
};
$('setReset').onclick = () => { settings = { ...DEFAULT_SETTINGS }; setSens(1.6); changed(); toast('Ayarlar varsayılana döndü'); };
document.addEventListener('keydown', e => {
  if (e.code === 'F11') { e.preventDefault(); $('setFull').onclick(); }
});
document.addEventListener('click', e => { if (e.target.closest('.btn, .seg button, .tog')) { initAudio(); uiTick(); } });
let profileOpen = false;
function avatarIcon(canvas, L) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height;
  g.clearRect(0, 0, W, H);
  g.fillStyle = L.shirt; g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, 7); g.fill();
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, H * 0.78, W, H);
  const hx = W * 0.27, hy = H * 0.26, hw = W * 0.46, hh = H * 0.44;
  g.fillStyle = L.skin; g.beginPath(); g.roundRect(hx, hy, hw, hh, W * 0.08); g.fill();
  g.fillStyle = L.hair; g.beginPath(); g.roundRect(hx - W * 0.02, hy - H * 0.06, hw + W * 0.04, H * 0.16, W * 0.04); g.fill();
  g.fillStyle = '#1a1a1a'; g.beginPath(); g.ellipse(W * 0.42, H * 0.47, W * 0.03, H * 0.05, 0, 0, 7); g.ellipse(W * 0.58, H * 0.47, W * 0.03, H * 0.05, 0, 0, 7); g.fill();
  g.strokeStyle = '#1a1a1a'; g.lineWidth = W * 0.025; g.lineCap = 'round'; g.beginPath(); g.arc(W / 2, H * 0.55, W * 0.09, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
}
function updateProfileCard() {
  $('profName').textContent = save.profile.name;
  avatarIcon($('profAvatar'), save.profile);
}
const SWATCHES = {
  shirt: ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f8fafc', '#111827', '#84cc16'],
  pants: ['#1f2937', '#1e3a8a', '#3f3f46', '#78350f', '#14532d', '#f8fafc'],
  hair:  ['#4a2a1a', '#111111', '#e3c16f', '#b5462f', '#e5e7eb', '#2563eb'],
  skin:  ['#f2c79b', '#e0ac7e', '#b07a52', '#6f4a33', '#f5d6b8', '#fde047'],
};
function fmtTime(sec) { const m = Math.floor(sec / 60), h = Math.floor(m / 60); return h ? `${h} sa ${m % 60} dk` : `${m} dk`; }
function renderProfile() {
  const P = save.profile, S = save.stats;
  $('profNameInput').value = P.name;
  for (const k in SWATCHES) {
    $('sw_' + k).innerHTML = SWATCHES[k].map(c => `<button class="swatch ${P[k].toLowerCase() === c ? 'sel' : ''}" data-k="${k}" data-c="${c}" style="--c:${c}"></button>`).join('');
  }
  document.querySelectorAll('.swatch').forEach(b => b.onclick = () => {
    save.profile[b.dataset.k] = b.dataset.c; writeSave(); applyLook(save.profile); updateProfileCard(); renderProfile();
  });
  const fav = Object.entries(S.wk).sort((a, b) => b[1] - a[1])[0];
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '-';
  const rows = [
    ['Seviye', save.level], ['Maç', S.matches], ['Galibiyet', S.wins], ['Mağlubiyet', S.losses],
    ['Kazanma oranı', pct(S.wins, S.matches)], ['Öldürme', S.kills], ['Ölüm', S.deaths], ['Ö/Ö oranı', S.deaths ? (S.kills / S.deaths).toFixed(2) : S.kills],
    ['Kafa vuruşu', S.heads], ['İsabet oranı', pct(S.hits, S.shots)], ['En uzun seri', S.bestStreak], ['Şu anki seri', S.streak],
    ['Favori silah', fav ? WEAPONS[fav[0]]?.name || '-' : '-'], ['Kazanılan para', S.earned], ['Oyun süresi', fmtTime(S.time)], ['Silah sayısı', `${save.owned.length} / ${Object.keys(WEAPONS).length}`],
  ];
  $('profStats').innerHTML = rows.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
  const need = xpNeed(save.level);
  $('profLvl').textContent = save.level; $('profXp').textContent = `${save.xp} / ${need} XP`; $('profXpFill').style.width = (save.xp / need * 100) + '%';
}
$('profileCard').onclick = () => {
  initAudio(); profileOpen = true; applyLook(save.profile); renderProfile();
  $('menu').classList.add('hidden'); $('profilePanel').classList.remove('hidden');
};
$('profileBack').onclick = () => { profileOpen = false; $('profilePanel').classList.add('hidden'); $('menu').classList.remove('hidden'); updateProfileCard(); };
$('profNameInput').addEventListener('keydown', e => e.stopPropagation());
$('profNameInput').addEventListener('keyup', e => e.stopPropagation());
$('profNameInput').addEventListener('input', e => {
  const n = cleanName(e.target.value); if (n.length >= 2) { save.profile.name = n; writeSave(); updateProfileCard(); }
});
$('profNameInput').addEventListener('blur', e => { e.target.value = save.profile.name; });
$('controlsBtn').onclick = () => { $('menu').classList.add('hidden'); $('controlsPanel').classList.remove('hidden'); };
$('controlsBack').onclick = () => { $('controlsPanel').classList.add('hidden'); $('menu').classList.remove('hidden'); };

let toastTimer = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.style.opacity = 1; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.style.opacity = 0, 1800); }
function updateMoney() {
  $('moneyMenu').textContent = save.money; $('moneyShop').textContent = save.money; $('moneyQuest').textContent = save.money;
  const need = xpNeed(save.level);
  $('lvlNum').textContent = save.level;
  $('xpText').textContent = `${save.xp} / ${need} XP`;
  $('xpFill').style.width = (save.xp / need * 100) + '%';
}
let shopTab = 'guns';
document.querySelectorAll('.tab').forEach(t => t.onclick = () => { shopTab = t.dataset.tab; renderShop(); });
function gunIcon(id, color) {
  const shapes = {
    rifle: '<rect x="10" y="26" width="120" height="14" rx="3"/><rect x="130" y="30" width="40" height="5"/><rect x="50" y="40" width="12" height="22" rx="2"/><rect x="0" y="28" width="22" height="22" rx="3"/>',
    pistol: '<rect x="50" y="22" width="80" height="16" rx="3"/><rect x="60" y="38" width="20" height="34" rx="4" transform="rotate(-10 70 38)"/>',
    shotgun: '<rect x="20" y="28" width="150" height="10" rx="3"/><rect x="60" y="38" width="60" height="9" rx="3"/><rect x="0" y="26" width="40" height="22" rx="4"/>',
    smg: '<rect x="40" y="26" width="80" height="14" rx="3"/><rect x="120" y="30" width="30" height="6"/><rect x="62" y="40" width="10" height="30" rx="2"/><rect x="88" y="40" width="12" height="18" rx="2"/><rect x="8" y="30" width="34" height="5"/><rect x="8" y="30" width="5" height="16"/>',
    double: '<rect x="30" y="26" width="140" height="6" rx="3"/><rect x="30" y="34" width="140" height="6" rx="3"/><rect x="60" y="40" width="50" height="8" rx="3"/><rect x="0" y="28" width="40" height="24" rx="5"/>',
    lmg: '<rect x="30" y="24" width="100" height="18" rx="3"/><rect x="130" y="30" width="45" height="6"/><circle cx="70" cy="54" r="14"/><rect x="0" y="28" width="32" height="18" rx="3"/><rect x="150" y="36" width="3" height="26"/><rect x="160" y="36" width="3" height="26"/>',
    burst: '<rect x="25" y="28" width="100" height="13" rx="3"/><rect x="125" y="31" width="45" height="5"/><rect x="60" y="20" width="22" height="8" rx="2"/><rect x="55" y="41" width="11" height="20" rx="2"/><rect x="0" y="30" width="28" height="18" rx="3"/>',
    revolver: '<rect x="70" y="26" width="90" height="9" rx="3"/><rect x="50" y="22" width="30" height="20" rx="6"/><rect x="40" y="26" width="16" height="12" rx="2"/><rect x="36" y="36" width="18" height="34" rx="5" transform="rotate(-12 45 36)"/>',
    dmr: '<rect x="20" y="30" width="95" height="12" rx="3"/><rect x="115" y="33" width="60" height="5"/><rect x="50" y="20" width="36" height="8" rx="4"/><rect x="0" y="30" width="26" height="20" rx="3"/><rect x="62" y="42" width="9" height="16" rx="2"/>',
    sniper: '<rect x="20" y="30" width="80" height="11" rx="3"/><rect x="100" y="33" width="78" height="5"/><rect x="40" y="18" width="50" height="9" rx="4"/><rect x="0" y="30" width="26" height="20" rx="3"/><rect x="58" y="41" width="9" height="16" rx="2"/>',
  };
  return `<svg width="180" height="70" viewBox="0 0 180 75" fill="${color}">${shapes[id]}</svg>`;
}
function skinIcon(sk) {
  const body = sk.camo ? 'url(#camo)' : hex(sk.body);
  return `<svg width="180" height="70" viewBox="0 0 180 75">
    <defs><pattern id="camo" width="24" height="24" patternUnits="userSpaceOnUse"><rect width="24" height="24" fill="#5b6b3a"/><ellipse cx="6" cy="7" rx="7" ry="4" fill="#3f4a26"/><ellipse cx="18" cy="17" rx="6" ry="4" fill="#2c2a1c"/><ellipse cx="17" cy="5" rx="4" ry="3" fill="#7d7a4a"/></pattern></defs>
    <rect x="10" y="26" width="120" height="14" rx="3" fill="${body}" stroke="rgba(0,0,0,.4)"/>
    <rect x="130" y="30" width="40" height="5" fill="${body}"/>
    <rect x="50" y="40" width="12" height="22" rx="2" fill="${hex(sk.grip)}"/>
    <rect x="0" y="28" width="22" height="22" rx="3" fill="${hex(sk.grip)}"/>
    <rect x="25" y="22" width="80" height="4" rx="2" fill="${hex(sk.accent)}" style="filter:drop-shadow(0 0 ${sk.id === 'neon' ? 6 : 2}px ${hex(sk.accent)})"/>
  </svg>`;
}
function renderSkins() {
  $('shopGrid').innerHTML = SKINS.map(sk => {
    const have = save.skins.includes(sk.id), eq = save.skin === sk.id, locked = save.level < sk.level;
    let btn;
    if (eq) btn = `<button class="btn have">✓ KULLANILIYOR</button>`;
    else if (have) btn = `<button class="btn" data-equip="${sk.id}">KULLAN</button>`;
    else if (locked) btn = `<button class="btn cant">🔒 SEVİYE ${sk.level} GEREKLİ</button>`;
    else btn = `<button class="btn buy ${save.money >= sk.price ? '' : 'cant'}" data-skin="${sk.id}">SATIN AL · ${sk.price}</button>`;
    return `<div class="card small ${eq ? 'owned' : ''} ${locked && !have ? 'locked' : ''}">
      <h3 style="color:${hex(sk.accent)}">${sk.name}</h3>
      <div class="icon">${skinIcon(sk)}</div>
      <div class="req">${sk.price ? `Seviye ${sk.level}+ · ${sk.price} para` : 'Ücretsiz'}</div>${btn}</div>`;
  }).join('');
  document.querySelectorAll('[data-equip]').forEach(b => b.onclick = () => {
    save.skin = b.dataset.equip; writeSave(); applySkin(save.skin); toast('Görünüm değiştirildi'); renderShop();
  });
  document.querySelectorAll('[data-skin]').forEach(b => b.onclick = () => {
    const sk = SKINS.find(x => x.id === b.dataset.skin);
    if (save.money < sk.price) { toast(`Yeterli paran yok (${sk.price - save.money} daha lazım)`); return; }
    save.money -= sk.price; save.skins.push(sk.id); save.skin = sk.id; writeSave(); applySkin(sk.id);
    toast(`${sk.name} görünümü alındı ve takıldı!`); beepSafe(); renderShop();
  });
}
function renderShop() {
  updateMoney();
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('sel', t.dataset.tab === shopTab));
  $('shopGrid').classList.toggle('wrap', shopTab === 'skins');
  if (shopTab === 'skins') return renderSkins();
  $('shopGrid').innerHTML = SHOP.map(it => {
    const W = WEAPONS[it.id], have = owns(it.id), afford = save.money >= it.price;
    const btn = have ? `<button class="btn have">✓ SENDE VAR</button>`
      : `<button class="btn buy ${afford ? '' : 'cant'}" data-buy="${it.id}">SATIN AL · ${it.price}</button>`;
    return `<div class="card ${have ? 'owned' : ''}">
      <h3 style="color:${it.color}">${W.name}</h3>
      <div class="icon">${gunIcon(it.id, it.color)}</div>
      <div class="stats">
        <div><span>Hasar</span><span>${W.dmg}${W.pellets > 1 ? ' x' + W.pellets : ''}${W.burst ? ' x' + W.burst : ''}</span></div>
        <div><span>Şarjör</span><span>${W.mag}</span></div>
        <div><span>Atış hızı</span><span>${W.burst ? (W.burst / (W.rate + W.burstGap * (W.burst - 1))).toFixed(1) : (1 / W.rate).toFixed(1)}/sn</span></div>
        <div><span>Menzil</span><span>${W.range}</span></div>
        <div><span>Hareket</span><span>${W.move > 1 ? 'Hızlı' : W.move < 0.93 ? 'Yavaş' : 'Normal'}</span></div>
        <div><span>Şarjör değiştirme</span><span>${W.reload} sn</span></div>
      </div><div class="wdesc">${W.desc}</div><div class="wkey">Tuş: ${(WEAPON_ORDER.indexOf(it.id) + 1) % 10}</div><div class="stats" style="display:none">
      </div>${btn}</div>`;
  }).join('');
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const it = SHOP.find(x => x.id === b.dataset.buy);
    if (save.money < it.price) { toast(`Yeterli paran yok (${it.price - save.money} daha lazım)`); return; }
    save.money -= it.price; save.owned.push(it.id); writeSave();
    toast(`${WEAPONS[it.id].name} satın alındı!`); beepSafe(); renderShop();
  });
}
function beepSafe() { initAudio(); beep(880, 0.1, 0.15, 'triangle'); setTimeout(() => beep(1320, 0.12, 0.15, 'triangle'), 90); }
updateMoney(); applySkin(save.skin);
function toMenu() { if (document.pointerLockElement) document.exitPointerLock(); updateMoney(); updateQuestBadge(); state = 'menu'; hud.classList.add('hidden'); $('menu').classList.remove('hidden'); setCenter(''); }

// ---------------- OYUNCU SİLAHI ----------------
function cycleWeapon(d) {
  if (curMode() === 'gun') return;
  const order = WEAPON_ORDER.filter(owns); if (order.length < 2) return;
  switchWeapon(order[(order.indexOf(player.weapon) + d + order.length) % order.length]);
}
document.addEventListener('wheel', e => { if (document.pointerLockElement === canvas && state !== 'menu') cycleWeapon(e.deltaY > 0 ? 1 : -1); }, { passive: true });
function switchWeapon(w) {
  if (!w) return;
  if (player.weapon === w || state === 'menu') return;
  if (curMode() === 'gun') { toast('Silah Oyunu\'nda silah değiştirilemez'); return; }
  if (!owns(w)) { toast(`${WEAPONS[w].name} sende yok — mağazadan satın al`); return; }
  player.weapon = w; player.reloadT = 0; player.fireT = 0.3; player.burstLeft = 0;
  stopReloadSfx(); mech('switch'); updateHUD();
}
function startReload() {
  const W = WEAPONS[player.weapon];
  if (player.reloadT > 0 || player.ammo[player.weapon] === W.mag) return;
  player.reloadT = W.reload; reloadSfx(player.weapon, W.reload);
}
let lastAuto = false;
function tryFire(click) {
  if (state !== 'playing' || paused) return;
  const W = WEAPONS[player.weapon];
  if (!click && !W.auto) return;
  if (W.burst && click === true) {           // seri atış: tıklayınca 3 mermilik seri başlar
    if (player.burstLeft > 0 || player.fireT > 0 || player.reloadT > 0) return;
    if (player.ammo[player.weapon] <= 0) { mech('empty'); startReload(); return; }
    player.burstLeft = W.burst; player.burstT = 0; return;
  }
  if (click !== 'burst' && (player.fireT > 0 || player.reloadT > 0)) return;
  if (player.reloadT > 0) return;
  if (player.ammo[player.weapon] <= 0) { mech('empty'); player.burstLeft = 0; startReload(); return; }
  player.ammo[player.weapon]--; player.fireT = W.burst ? 0.05 : W.rate; save.stats.shots++;
  playGun(player.weapon);
  recoil = 1;
  player.pitch = Math.min(1.5, player.pitch + W.kick * (aiming ? 0.6 : 1));
  player.yaw += (Math.random() - 0.5) * W.kick * 0.5;

  botGroup.position.copy(bot.pos); botGroup.updateMatrixWorld(); camera.updateMatrixWorld();
  const vm = viewModels[player.weapon];
  const muzzle = vm.userData.muzzle.getWorldPosition(new THREE.Vector3());
  vm.userData.muzzle.add(flash); flash.visible = true; flashTimer = 0.05;
  flash.rotation.z = Math.random() * Math.PI; flash.scale.setScalar((W.pellets > 1 || W.sound === 'sniper' ? 1.5 : 1) * (0.8 + Math.random() * 0.4));
  flashLight.position.copy(muzzle); flashLight.intensity = W.pellets > 1 ? 14 : 9;

  const moving = player.moving ? 1 : 0, air = player.ground ? 0 : 1;
  const spread = (aiming ? (W.adsSpread ?? W.spread * 0.35) : W.spread) * (1 + moving * 1.2 + air * 2.5);
  const origin = camera.getWorldPosition(new THREE.Vector3());
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  let totalDmg = 0, headHit = false;
  for (let i = 0; i < W.pellets; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
    const dir = fwd.clone().addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
    ray.set(origin, dir); ray.far = 150;
    const targets = bot.dead ? solidMeshes : solidMeshes.concat(botHitMeshes);
    const hit = ray.intersectObjects(targets, false)[0];
    const end = hit ? hit.point : origin.clone().addScaledVector(dir, 150);
    if (i < 3) tracer(muzzle, end, 0xfff3b0);
    if (i === 0) send({ t: 'shot', a: [muzzle.x, muzzle.y, muzzle.z], b: [end.x, end.y, end.z], w: player.weapon });
    if (hit) {
      const part = hit.object.userData.part;
      if (part) {
        let dmg = W.dmg * (part === 'head' ? W.head : part === 'leg' ? 0.75 : 1);
        if (W.falloff) { const [a, b, mn] = W.falloff; dmg *= hit.distance <= a ? 1 : Math.max(mn, 1 - (1 - mn) * (hit.distance - a) / (b - a)); }
        if (curMode() === 'head' && part !== 'head') dmg = 0;
        if (curMode() === 'one') dmg = 999;
        totalDmg += dmg; if (part === 'head') headHit = true;
        impactFx(hit, true);
      } else impactFx(hit, false);
    }
  }
  if (totalDmg > 0) {
    save.stats.hits++;
    bot.hp -= totalDmg; bot.seen = Math.max(bot.seen, 10); bot.flinch = headHit ? 1.3 : 1; bot.flinchDir = Math.random() < 0.5 ? -1 : 1; // vurulunca bot hemen tepki verir
    showHitmarker(headHit); if (headHit) { matchHeads++; questEvent('head'); save.stats.heads++; }
    hitSfx(headHit, false);
    if (isOnline()) { send({ t: 'hit', dmg: totalDmg, w: player.weapon }); bot.hp = Math.max(0, bot.hp); }
    else if (bot.hp <= 0) { bot.hp = 0; endRound('you', player.weapon); }
    updateHUD();
  }
  updateHUD();
}
let flashTimer = 0, hitTimer = 0;
function showHitmarker(head) { const h = $('hitmarker'); h.classList.toggle('head', head); h.style.opacity = 1; hitTimer = 0.15; }

// ---------------- EL BOMBASI ----------------
const grenades = [];
const nadeGeo = new THREE.SphereGeometry(0.11, 10, 8);
const nadeMat = new THREE.MeshStandardMaterial({ color: 0x3f5a2a, roughness: 0.6 });
const nadeMatBot = new THREE.MeshStandardMaterial({ color: 0x8a2a2a, roughness: 0.6, emissive: 0x330000 });
const NADE_R = 6.5, NADE_FUSE = 1.8, G = 20;
function spawnGrenade(origin, vel, owner) {
  const m = new THREE.Mesh(nadeGeo, owner === 'you' ? nadeMat : nadeMatBot);
  m.castShadow = true; m.position.copy(origin); scene.add(m);
  grenades.push({ mesh: m, pos: origin.clone(), vel, t: NADE_FUSE, owner });
  if (owner === 'you') { mech('pin'); jumpSfx(); } else mech('pin', null, origin);
}
function throwGrenade() {
  if (state !== 'playing' || paused || player.nades <= 0 || player.nadeCD > 0) return;
  player.nades--; player.nadeCD = 0.8;
  camera.updateMatrixWorld();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const origin = camera.getWorldPosition(new THREE.Vector3()).addScaledVector(fwd, 0.6);
  const vel = fwd.multiplyScalar(17).add(new THREE.Vector3(0, 3.5, 0));
  spawnGrenade(origin, vel, 'you');
  send({ t: 'nade', o: [origin.x, origin.y, origin.z], v: [vel.x, vel.y, vel.z] });
  updateHUD();
}
function botThrow(target) {
  const origin = new THREE.Vector3(bot.pos.x, 1.4, bot.pos.z);
  const T = 1.05;
  const aim = target.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3));
  const vel = new THREE.Vector3((aim.x - origin.x) / T, (aim.y + 0.1 - origin.y) / T + 0.5 * G * T, (aim.z - origin.z) / T);
  spawnGrenade(origin, vel, 'bot');
}
function clearGrenades() { for (const g of grenades) scene.remove(g.mesh); grenades.length = 0; }
function updateGrenades(dt) {
  let warn = false;
  for (let i = grenades.length - 1; i >= 0; i--) {
    const g = grenades[i];
    const steps = 3, h = dt / steps;
    for (let k = 0; k < steps; k++) {
      g.vel.y -= G * h;
      const nx = g.pos.x + g.vel.x * h, nz = g.pos.z + g.vel.z * h;
      // duvar/siper çarpması (yandan)
      let hitX = false, hitZ = false;
      for (const c of colliders) {
        if (g.pos.y > c.h) continue;
        if (nx > c.minX - 0.1 && nx < c.maxX + 0.1 && g.pos.z > c.minZ - 0.1 && g.pos.z < c.maxZ + 0.1) hitX = true;
        if (g.pos.x > c.minX - 0.1 && g.pos.x < c.maxX + 0.1 && nz > c.minZ - 0.1 && nz < c.maxZ + 0.1) hitZ = true;
      }
      if (Math.abs(nx) > ARENA - 0.1) hitX = true;
      if (Math.abs(nz) > ARENA - 0.1) hitZ = true;
      if (hitX) g.vel.x *= -0.45; else g.pos.x = nx;
      if (hitZ) g.vel.z *= -0.45; else g.pos.z = nz;
      g.pos.y += g.vel.y * h;
      const floorY = groundAt(g.pos.x, g.pos.z, 0.1, g.pos.y + 0.2) + 0.11;
      if (g.pos.y < floorY) {
        g.pos.y = floorY;
        if (g.vel.y < -2) mech('clink', null, g.pos);
        g.vel.y = Math.abs(g.vel.y) * 0.32; g.vel.x *= 0.62; g.vel.z *= 0.62;
        if (g.vel.y < 0.6) g.vel.y = 0;
      }
    }
    g.mesh.position.copy(g.pos); g.mesh.rotation.x += dt * 8;
    g.t -= dt;
    if (g.owner === 'bot' && g.pos.distanceTo(player.pos) < 9) warn = true;
    if (g.t <= 0) { explode(g.pos.clone(), g.owner); scene.remove(g.mesh); grenades.splice(i, 1); }
  }
  $('nadeWarn').classList.toggle('on', warn && state === 'playing');
}
let shake = 0;
function explode(pos, owner) {
  explosionSfx(pos);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true }));
  fl.position.copy(pos); scene.add(fl); effects.push({ obj: fl, life: 0.35, max: 0.35, grow: true, big: 3.2 });
  const sm = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 10), new THREE.MeshBasicMaterial({ color: 0x444444, transparent: true, opacity: 0.6 }));
  sm.position.copy(pos).add(new THREE.Vector3(0, 0.6, 0)); scene.add(sm); effects.push({ obj: sm, life: 0.9, max: 0.9, grow: true, big: 2.2 });
  flashLight.position.copy(pos).add(new THREE.Vector3(0, 1, 0)); flashLight.intensity = 40; flashLight.distance = 18; flashTimer = 0.12;
  const src = pos.clone().add(new THREE.Vector3(0, 0.4, 0));
  const dmgAt = (target) => {
    const d = src.distanceTo(target);
    if (d > NADE_R) return 0;
    let dmg = 105 * Math.pow(1 - d / NADE_R, 0.7);
    if (!lineOfSight(src, target)) dmg *= 0.25;
    return dmg;
  };
  const pd = player.pos.distanceTo(pos);
  shake = Math.max(shake, Math.max(0, 1 - pd / 18) * 0.6);
  if (state !== 'playing') return;
  if (!bot.dead && !isOnline()) {
    const bd = dmgAt(new THREE.Vector3(bot.pos.x, 0.8, bot.pos.z));
    if (bd > 0) {
      bot.hp -= bd; bot.seen = 10; bot.flinch = 1.5; bot.flinchDir = Math.random() < 0.5 ? -1 : 1;
      if (owner === 'you') { showHitmarker(false); hitSfx(false, false); }
      if (bot.hp <= 0) { bot.hp = 0; if (owner === 'you') endRound('you', 'grenade'); else endRound('you', 'self'); }
    }
  }
  const pdmg = dmgAt(new THREE.Vector3(player.pos.x, player.pos.y + 1.0, player.pos.z)) * (owner === 'you' ? 0.6 : 1);
  if (pdmg > 0 && state === 'playing') damagePlayer(pdmg, owner === 'you' ? 'self' : 'grenade');
  updateHUD();
}

// ---------------- CAN PAKETLERİ ----------------
const packs = [];
const PACK_HEAL = 50, PACK_RESPAWN = 15;
function buildPacks(points) {
  packs.length = 0;
  for (const [x, z] of points) {
    const g = new THREE.Group();
    const boxM = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.6), new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.5 }));
    const red = new THREE.MeshStandardMaterial({ color: 0xe11d48, emissive: 0x9f1239, emissiveIntensity: 0.6 });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.36), red), c2 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.36, 0.12), red);
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.62), red), c4 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.36, 0.62), red);
    const inner = new THREE.Group(); inner.add(boxM, c1, c2, c3, c4); inner.position.y = 0.7; boxM.castShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.9, 32), new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.7 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    g.add(inner, ring); g.position.set(x, 0, z); mapGroup.add(g);
    packs.push({ x, z, group: g, inner, ring, active: true, t: 0 });
  }
}
function resetPacks() { for (const p of packs) { p.active = true; p.t = 0; p.inner.visible = true; p.ring.material.opacity = 0.7; } }
function updatePacks(dt) {
  const now = performance.now() / 1000;
  for (const p of packs) {
    if (!p.active) {
      p.t -= dt;
      if (p.t <= 0) { p.active = true; p.inner.visible = true; p.ring.material.opacity = 0.7; }
      continue;
    }
    p.inner.rotation.y += dt * 1.5; p.inner.position.y = 0.7 + Math.sin(now * 3 + p.x) * 0.08;
    if (state !== 'playing') continue;
    if (player.hp < 100 && Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 1.3 && player.pos.y < 1) {
      player.hp = Math.min(100, player.hp + PACK_HEAL); takePack(p); questEvent('pack'); send({ t: 'pack', i: packs.indexOf(p) });
      pickupSfx();
      feed('+50 can', '#4ade80'); updateHUD();
    } else if (!isOnline() && !bot.dead && bot.hp < 100 && Math.hypot(bot.pos.x - p.x, bot.pos.z - p.z) < 1.3) {
      bot.hp = Math.min(100, bot.hp + PACK_HEAL); takePack(p); feed('Bot can paketi aldı', '#f87171'); updateHUD();
    }
  }
}
function takePack(p) { p.active = false; p.t = PACK_RESPAWN; p.inner.visible = false; p.ring.material.opacity = 0.15; }
function nearestPack(x, z) {
  let best = null, bd = 1e9;
  for (const p of packs) if (p.active) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } }
  return best;
}

// ---------------- GÖREVLER ----------------
const QUEST_POOL = [
  { id: 'win2',     text: '2 maç kazan',                     goal: 2,  ev: 'win',          money: 80,  xp: 60 },
  { id: 'play3',    text: '3 maç oyna',                      goal: 3,  ev: 'play',         money: 50,  xp: 50 },
  { id: 'head10',   text: '10 kafa vuruşu yap',              goal: 10, ev: 'head',         money: 70,  xp: 60 },
  { id: 'nade1',    text: 'Botu el bombasıyla öldür',        goal: 1,  ev: 'kill_grenade', money: 100, xp: 80 },
  { id: 'pack3',    text: '3 can paketi topla',              goal: 3,  ev: 'pack',         money: 50,  xp: 40 },
  { id: 'hard1',    text: 'Zor modda 1 maç kazan',           goal: 1,  ev: 'win_hard',     money: 150, xp: 120 },
  { id: 'rounds8',  text: '8 raunt kazan',                   goal: 8,  ev: 'round',        money: 70,  xp: 60 },
  { id: 'rifle4',   text: 'Tüfekle 4 raunt kazan',           goal: 4,  ev: 'kill_rifle',   money: 60,  xp: 50 },
  { id: 'pistol3',  text: 'Tabancayla 3 raunt kazan',        goal: 3,  ev: 'kill_pistol',  money: 80,  xp: 60, need: 'pistol' },
  { id: 'shotgun3', text: 'Pompalıyla 3 raunt kazan',        goal: 3,  ev: 'kill_shotgun', money: 80,  xp: 60, need: 'shotgun' },
  { id: 'sniper2',  text: 'Sniper ile 2 raunt kazan', goal: 2,  ev: 'kill_sniper',  money: 100, xp: 80, need: 'sniper' },
  { id: 'smg3',     text: 'Hafif makineliyle 3 raunt kazan', goal: 3, ev: 'kill_smg', money: 80, xp: 60, need: 'smg' },
  { id: 'double2',  text: 'Çifteyle 2 raunt kazan', goal: 2, ev: 'kill_double', money: 90, xp: 70, need: 'double' },
  { id: 'lmg3',     text: 'Makineliyle 3 raunt kazan', goal: 3, ev: 'kill_lmg', money: 80, xp: 60, need: 'lmg' },
  { id: 'burst3',   text: 'Seri tüfekle 3 raunt kazan', goal: 3, ev: 'kill_burst', money: 80, xp: 60, need: 'burst' },
  { id: 'revolver2', text: 'Altıpatlarla 2 raunt kazan', goal: 2, ev: 'kill_revolver', money: 90, xp: 70, need: 'revolver' },
  { id: 'dmr2',     text: 'Nişancı tüfeğiyle 2 raunt kazan', goal: 2, ev: 'kill_dmr', money: 90, xp: 70, need: 'dmr' },
];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
let questsDoneThisMatch = [];
function ensureQuests() {
  if (save.quests && save.quests.day === today() && Array.isArray(save.quests.list)) return;
  const pool = QUEST_POOL.filter(q => !q.need || owns(q.need)).sort(() => Math.random() - 0.5);
  save.quests = { day: today(), list: pool.slice(0, 3).map(q => ({ id: q.id, prog: 0, claimed: false })) };
  writeSave();
}
const qdef = id => QUEST_POOL.find(q => q.id === id);
function questEvent(ev, n = 1) {
  ensureQuests();
  let changed = false;
  for (const q of save.quests.list) {
    const d = qdef(q.id); if (!d || d.ev !== ev || q.claimed || q.prog >= d.goal) continue;
    q.prog = Math.min(d.goal, q.prog + n); changed = true;
    if (q.prog >= d.goal) { toast(`Görev tamamlandı: ${d.text}!`); questsDoneThisMatch.push(d.text); beep(1200, 0.1, 0.12, 'triangle'); }
  }
  if (changed) writeSave();
}
function claimable() { ensureQuests(); return save.quests.list.filter(q => !q.claimed && q.prog >= (qdef(q.id)?.goal ?? 1e9)).length; }
function renderQuests() {
  ensureQuests(); updateMoney();
  const now = new Date(), mid = new Date(now); mid.setHours(24, 0, 0, 0);
  const hrs = Math.floor((mid - now) / 3600000), mins = Math.floor((mid - now) / 60000) % 60;
  $('questTimer').textContent = `Yeni görevlere: ${hrs} sa ${mins} dk`;
  $('questList').innerHTML = save.quests.list.map((q, i) => {
    const d = qdef(q.id); if (!d) return '';
    const done = q.prog >= d.goal;
    const btn = q.claimed ? `<button class="btn have">✓ ALINDI</button>`
      : done ? `<button class="btn buy" data-claim="${i}">ÖDÜLÜ AL</button>`
      : `<button class="btn cant">${q.prog} / ${d.goal}</button>`;
    return `<div class="quest ${q.claimed ? 'claimed' : done ? 'done' : ''}">
      <div class="qmain"><div class="qtext">${d.text}</div>
        <div class="qbar"><div style="width:${q.prog / d.goal * 100}%"></div></div>
        <div class="qrew"><span class="coin">●</span> ${d.money} &nbsp; <span class="xpc">${d.xp} XP</span></div></div>
      ${btn}</div>`;
  }).join('');
  document.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => {
    const q = save.quests.list[+b.dataset.claim], d = qdef(q.id);
    if (q.claimed || q.prog < d.goal) return;
    q.claimed = true; save.money += d.money; save.stats.earned += d.money;
    const ups = addXP(d.xp); writeSave(); beepSafe();
    toast(ups.length ? `Ödül alındı! Seviye ${save.level} oldun!` : `+${d.money} para, +${d.xp} XP`);
    renderQuests(); updateQuestBadge();
  });
}
function updateQuestBadge() { const n = claimable(); const b = $('questBadge'); b.textContent = n; b.classList.toggle('hidden', n === 0); }

// ---------------- ÇEVRİM İÇİ (KOD İLE) ----------------
let online = null;               // { peer, conn, host, code, open }
const net = { target: null, yaw: 0, pitch: 0, ground: true, eye: EYE, sendT: 0 };
const PEER_PREFIX = 'arena1v1-tr-';
const isOnline = () => !!(online && online.open);
function send(msg) { if (online && online.open) { try { online.conn.send(msg); } catch (e) {} } }
function peerOptions() {
  const q = new URLSearchParams(location.search).get('peerhost');   // sadece test için
  if (q) { const [host, port] = q.split(':'); return { host, port: +port || 9000, path: '/', secure: false, debug: 0 }; }
  return { debug: 0 };
}
function makeCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let c = ''; for (let i = 0; i < 5; i++) c += A[Math.random() * A.length | 0]; return c; }
function onlineStatus(t, err) { const el = $('onStatus'); el.textContent = t; el.classList.toggle('err', !!err); }
function peerError(e) {
  const map = {
    'peer-unavailable': 'Bu kodla bir oda bulunamadı. Kodu kontrol et.',
    'network': 'Sunucuya bağlanılamadı. İnternet bağlantını kontrol et.',
    'server-error': 'Sunucuya bağlanılamadı. Biraz sonra tekrar dene.',
    'socket-error': 'Bağlantı hatası. Biraz sonra tekrar dene.',
    'browser-incompatible': 'Bu bilgisayar çevrim içi oyunu desteklemiyor.',
  };
  return map[e.type] || ('Bağlantı hatası: ' + (e.type || e.message || e));
}
function createRoom() {
  closePeer();
  initAudio();
  const code = makeCode();
  onlineStatus('Oda kuruluyor...');
  const peer = new Peer(PEER_PREFIX + code, peerOptions());
  online = { peer, conn: null, host: true, code, open: false };
  peer.on('open', () => {
    $('roomCode').textContent = code; $('roomBox').classList.remove('hidden');
    onlineStatus('Arkadaşının bu kodu girmesi bekleniyor...');
  });
  peer.on('connection', conn => {
    if (online.conn) { conn.close(); return; }       // oda dolu
    online.conn = conn;
    conn.on('open', () => { online.open = true; net.lastRecv = performance.now(); setupConn(conn); sendHello(); onlineStatus('Arkadaşın bağlandı!'); hostStart(); });
  });
  peer.on('error', e => { if (e.type === 'unavailable-id') return createRoom(); onlineStatus(peerError(e), true); });
}
function joinRoom() {
  const code = $('joinCode').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 5) { onlineStatus('Kod 5 karakter olmalı.', true); return; }
  closePeer();
  initAudio();
  onlineStatus('Bağlanılıyor...');
  const peer = new Peer(undefined, peerOptions());
  online = { peer, conn: null, host: false, code, open: false };
  peer.on('open', () => {
    const conn = peer.connect(PEER_PREFIX + code, { reliable: true });
    online.conn = conn;
    conn.on('open', () => { online.open = true; net.lastRecv = performance.now(); setupConn(conn); sendHello(); onlineStatus('Bağlandın! Oda sahibi maçı başlatıyor...'); });
    setTimeout(() => { if (online && !online.open && online.peer === peer) onlineStatus('Bağlanılamadı. Kodu kontrol et ya da tekrar dene.', true); }, 12000);
  });
  peer.on('error', e => onlineStatus(peerError(e), true));
}
function closePeer() {
  net.remote = null;
  if (!online) return;
  try { if (online.conn) online.conn.close(); } catch (e) {}
  try { online.peer.destroy(); } catch (e) {}
  online = null;
}
function leaveOnline(msg) {
  if (!online) return;
  send({ t: 'bye' });
  closePeer();
  if (msg) {
    ['pause', 'end', 'onlinePanel'].forEach(id => $(id).classList.add('hidden'));
    if (document.pointerLockElement) document.exitPointerLock();
    toMenu(); toast(msg);
  }
  setOppLabels();
}
function setupConn(conn) {
  conn.on('data', onNet);
  conn.on('close', () => { if (online && online.conn === conn) leaveOnline('Rakip oyundan ayrıldı'); });
  conn.on('error', () => { if (online && online.conn === conn) leaveOnline('Bağlantı koptu'); });
}
function sendHello() { const P = save.profile; send({ t: 'hello', name: P.name, look: { shirt: P.shirt, pants: P.pants, hair: P.hair, skin: P.skin } }); }
function hostStart() {
  const m = Math.random() < 0.5 ? 0 : 1;
  send({ t: 'start', map: m });
  beginOnlineMatch(m);
}
function beginOnlineMatch(m) {
  ['menu', 'onlinePanel', 'end', 'pause', 'profilePanel'].forEach(id => $(id).classList.add('hidden'));
  hud.classList.remove('hidden'); paused = false; profileOpen = false;
  startMatch(m);
  if (net.remote) applyLook(net.remote.look);
  lock();
}
function setOppLabels() {
  const on = !!(online && online.open);
  $('oppScoreLabel').textContent = on ? 'RAKİP' : 'BOT';
  $('oppBarLabel').textContent = on ? (net.remote?.name || 'ARKADAŞIN') : 'BOT · ' + (bot.T ? bot.T.name : 'ASKER');
}
const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
function onNet(m) {
  if (!m || !m.t) return;
  net.lastRecv = performance.now();
  switch (m.t) {
    case 'st':
      net.target = net.target || new THREE.Vector3();
      net.target.set(m.p[0], m.p[1], m.p[2]); net.yaw = m.y; net.pitch = m.pi; net.ground = m.g; net.eye = m.e;
      if (!bot.dead) bot.hp = m.hp;
      if (!net.inited) { bot.pos.copy(net.target); net.inited = true; }
      break;
    case 'shot': {
      const a = v3(m.a), b = v3(m.b);
      tracer(a, b, 0xff7a7a); bot.kick = 1; botFlash.visible = true; botFlashT = 0.05; botFlash.rotation.z = Math.random() * 3;
      playGun(m.w, { pos: a }); if (m.w === 'shotgun' || m.w === 'sniper') setTimeout(() => mech(m.w === 'shotgun' ? 'pump' : 'bolt', null, a), 380);
      break;
    }
    case 'hit':
      if (state === 'playing') damagePlayer(m.dmg, m.w);
      break;
    case 'died':
      bot.hp = 0; bot.flinchDir = Math.random() < 0.5 ? -1 : 1;
      if (state === 'playing') endRound('you', m.how === 'self' ? 'self' : m.how);
      break;
    case 'nade': spawnGrenade(v3(m.o), v3(m.v), 'bot'); break;
    case 'pack': if (packs[m.i] && packs[m.i].active) takePack(packs[m.i]); break;
    case 'start': beginOnlineMatch(m.map); break;
    case 'hello':
      net.remote = { name: cleanName(m.name) || 'Arkadaşın', look: m.look || {} };
      if (state !== 'menu') applyLook(net.remote.look);
      setOppLabels();
      break;
    case 'again': if (online && online.host && state === 'menu') hostStart(); break;
    case 'bye': leaveOnline('Rakip oyundan ayrıldı'); break;
  }
}
// Ağ döngüsü oyun çiziminden bağımsız çalışır (pencere arka plandayken de bağlantı canlı kalır)
setInterval(netTick, 50);
function netTick() {
  if (!isOnline()) return;
  if (net.lastRecv && performance.now() - net.lastRecv > 8000) { leaveOnline('Rakiple bağlantı koptu'); return; }
  send({ t: 'st', p: [+player.pos.x.toFixed(3), +player.pos.y.toFixed(3), +player.pos.z.toFixed(3)], y: +player.yaw.toFixed(3), pi: +player.pitch.toFixed(3),
         g: player.ground, e: +player.eye.toFixed(2), hp: Math.max(0, Math.round(player.hp)) });
}
function updateOpponent(dt) {
  botGroup.position.copy(bot.pos);
  if (bot.dead) { animateBotDeath(dt); return; }
  if (!net.target) return;
  const px = bot.pos.x, pz = bot.pos.z, wasG = bot.ground;
  const k = Math.min(1, dt * 14);
  if (bot.pos.distanceTo(net.target) > 6) bot.pos.copy(net.target); else bot.pos.lerp(net.target, k);
  let dy = net.yaw - bot.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); bot.yaw += dy * k;
  botGroup.rotation.y = bot.yaw; botGroup.position.copy(bot.pos);
  bot.ground = net.ground;
  if (!wasG && bot.ground) bot.land = 0.6;
  bot.crouch = lerp(bot.crouch || 0, net.eye < 1.3 ? 1 : 0, dt * 12);
  const vx = (bot.pos.x - px) / dt, vz = (bot.pos.z - pz) / dt, spd = Math.hypot(vx, vz);
  const fx = -Math.sin(bot.yaw), fz = -Math.cos(bot.yaw);
  const fwdC = spd > 0.1 ? (vx * fx + vz * fz) / spd : 0, sideC = spd > 0.1 ? (vx * -fz + vz * fx) / spd : 0;
  animateBot(dt, { fwd: fwdC, side: sideC, speed: spd, aimPitch: net.pitch });
  updateHUD();
}
canvas_click_setup: {
  const cv = renderer.domElement;
  cv.addEventListener('click', () => { if (state !== 'menu' && document.pointerLockElement !== cv && $('pause').classList.contains('hidden')) lock(); });
}

// ---------------- BOT TİPLERİ ----------------
// Her maçta rastgele biri gelir (çevrim içinde rakip gerçek oyuncu olduğu için kullanılmaz)
const BOT_TYPES = {
  soldier:   { name: 'ASKER', ui: '#f87171',     desc: 'Tüfekle dengeli savaşır',                       color: 0xdc3b3b, visor: 0xff2a2a, gun: 'rifle',   sound: 'rifle',   mag: 30, reload: 2.0, nades: 1 },
  rusher:    { name: 'SALDIRGAN', ui: '#fb923c', desc: 'Pompalıyla üstüne koşar, uzak dur!',            color: 0xf97316, visor: 0xffb020, gun: 'shotgun', sound: 'shotgun', mag: 6,  reload: 2.4, nades: 0 },
  sniper:    { name: 'NİŞANCI', ui: '#a3e635',   desc: 'Uzaktan vurur, dürbün parıltısına dikkat et!', color: 0x4d7c0f, visor: 0x7cff4d, gun: 'sniper',  sound: 'sniper',  mag: 5,  reload: 2.6, nades: 0 },
  trickster: { name: 'KURNAZ', ui: '#c084fc',    desc: 'Vurup kaçar, yandan dolaşır, bomba sever',      color: 0x7c3aed, visor: 0xd946ef, gun: 'smg',     sound: 'smg',     mag: 35, reload: 1.6, nades: 2 },
};
let lastBotType = null;
function pickBotType() {
  const ids = Object.keys(BOT_TYPES).filter(t => t !== lastBotType);
  lastBotType = ids[Math.random() * ids.length | 0];
  return lastBotType;
}
// Botun görünüşünü tipine göre değiştir (renk, vizör, silah)
const botGunGeos = {
  rifle:   new THREE.BoxGeometry(0.08, 0.1, 0.65).translate(0, 0, 0),
  shotgun: new THREE.BoxGeometry(0.1, 0.11, 0.8).translate(0, 0, -0.07),
  sniper:  new THREE.BoxGeometry(0.07, 0.09, 1.05).translate(0, 0, -0.2),
  smg:     new THREE.BoxGeometry(0.08, 0.1, 0.42).translate(0, 0, 0.1),
};
const botScope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.28, 10), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.4 }));
botScope.rotation.x = Math.PI / 2; botScope.position.set(0, 0.09, -0.05);
// Nişancının dürbün parıltısı: nişan alırken uzaktan görünür (oyuncuya uyarı)
const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, color: 0xd6f5ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
glint.position.set(0, 0, -0.16); glint.scale.setScalar(0.01); botScope.add(glint);
// Karakterin renklerini değiştir (profil, arkadaşının karakteri)
function applyLook(L) {
  const ok = c => /^#[0-9a-f]{6}$/i.test(c || '');
  redMat.color.set(ok(L.shirt) ? L.shirt : LOOK_DEFAULT.shirt);
  pantsMat.color.set(ok(L.pants) ? L.pants : LOOK_DEFAULT.pants);
  hairMat.color.set(ok(L.hair) ? L.hair : LOOK_DEFAULT.hair);
  const sk = ok(L.skin) ? L.skin : LOOK_DEFAULT.skin;
  skinMat.color.set(sk); drawFace(sk);
}
function applyBotType(id) {
  pantsMat.color.setHex(0x2a2d35); hairMat.color.setHex(0x4a2a1a); skinMat.color.setHex(0xe0b08a); drawFace('#f2c79b');
  const T = BOT_TYPES[id] || BOT_TYPES.soldier;
  bot.type = id; bot.T = T;
  redMat.color.setHex(T.color); visorMat.emissive.setHex(T.visor);
  botGun.geometry = botGunGeos[T.gun];
  botMuzzle.position.z = id === 'sniper' ? -0.75 : id === 'rusher' ? -0.47 : id === 'trickster' ? -0.11 : -0.35;
  if (id === 'sniper') botGun.add(botScope); else botGun.remove(botScope);
  glint.scale.setScalar(0.01);
}

// ---------------- BOT YAPAY ZEKÂSI ----------------
const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function updateBot(dt) {
  const D = DIFFS[diff];
  botGroup.position.copy(bot.pos);
  if (bot.dead) { animateBotDeath(dt); return; }
  if (state !== 'playing') return;

  const botEye = tmpA.set(bot.pos.x, bot.pos.y + 1.32, bot.pos.z);
  const pEye = tmpB.set(player.pos.x, player.pos.y + player.eye - 0.1, player.pos.z);
  const canSee = lineOfSight(botEye, pEye);
  const toP = new THREE.Vector2(player.pos.x - bot.pos.x, player.pos.z - bot.pos.z);
  const dist = toP.length(); toP.normalize();

  // Oyuncuya dön
  const targetYaw = Math.atan2(-toP.x, -toP.y);
  let dy = targetYaw - bot.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  bot.yaw += dy * Math.min(1, dt * (canSee ? 8 : 4));
  botGroup.rotation.y = bot.yaw;

  // Hareket yönü
  let dir = new THREE.Vector2();
  const type = bot.type || 'soldier';
  const sideV = new THREE.Vector2(-toP.y, toP.x);
  if (canSee) {
    bot.seen += dt;
    bot.strafeT -= dt;
    if (bot.strafeT <= 0) { bot.strafe = Math.random() < 0.5 ? -1 : 1; bot.strafeT = (type === 'sniper' ? 1.6 : type === 'trickster' ? 0.4 : 0.6) + Math.random() * 1.2; }
    const side = sideV.clone().multiplyScalar(bot.strafe);
    if (type === 'rusher') {            // üstüne koşar, hafif zikzak
      dir.copy(toP).multiplyScalar(dist > 3.5 ? 1 : 0.1).addScaledVector(side, 0.45);
    } else if (type === 'sniper') {     // mesafe korur, nişan alırken durur
      const fwd = dist > 32 ? 0.6 : dist < 17 ? -1 : 0;
      if (bot.aimT > 0.2 && fwd === 0) dir.set(0, 0);
      else dir.copy(side).multiplyScalar(0.5).addScaledVector(toP, fwd);
    } else if (type === 'trickster') {  // kısa çatışır, sonra geri çekilir
      bot.engageT = (bot.engageT || 0) + dt;
      if (bot.engageT > 1.6 + Math.random() * 1.2) { bot.mode = 'retreat'; bot.modeT = 1.3; bot.engageT = 0; bot.flankSide = Math.random() < 0.5 ? -1 : 1; }
      const fwd = dist > 14 ? 0.7 : dist < 6 ? -0.6 : 0;
      dir.copy(side).addScaledVector(toP, fwd);
    } else {
      const fwd = dist > 16 ? 0.8 : dist < 7 ? -0.7 : 0;
      dir.copy(side).addScaledVector(toP, fwd);
    }
  } else {
    bot.seen = Math.max(0, bot.seen - dt * 3);
    dir.copy(toP);
    if (type === 'trickster') {         // görünmüyorken yandan dolaşır
      const flank = new THREE.Vector2(player.pos.x, player.pos.z).addScaledVector(sideV, 9 * (bot.flankSide || 1));
      if (dist > 8) dir.set(flank.x - bot.pos.x, flank.y - bot.pos.z);
    }
  }
  if (type === 'trickster' && bot.mode === 'retreat') {   // geri çekil + yana kaç
    bot.modeT -= dt;
    dir.copy(toP).multiplyScalar(-1).addScaledVector(sideV, 1.2 * (bot.flankSide || 1));
    if (bot.modeT <= 0) bot.mode = null;
  }
  // Canı azsa can paketine git
  const pk = bot.hp < 50 ? nearestPack(bot.pos.x, bot.pos.z) : null;
  if (pk && (!canSee || bot.hp < 35)) dir.set(pk.x - bot.pos.x, pk.z - bot.pos.z);
  // Oyuncuyu uzun süre göremezse bomba at
  bot.lostT = canSee ? 0 : bot.lostT + dt;
  if (bot.nades > 0 && bot.lostT > (type === 'trickster' ? 1.5 : 2.5) && dist < 24 && dist > 6 && Math.random() < dt * (type === 'trickster' ? 1 : 0.6)) {
    bot.nades--; bot.lostT = 0; botThrow(new THREE.Vector3(player.pos.x, 0, player.pos.z));
  }
  if (dir.lengthSq() > 0) dir.normalize();

  // Engel kaçınma
  bot.avoidT -= dt;
  const probe = 1.1;
  if (dir.lengthSq() > 0 && blockedForBot(bot.pos.x + dir.x * probe, bot.pos.z + dir.y * probe)) {
    if (canSee) { bot.strafe *= -1; bot.strafeT = 1; }
    if (bot.avoidT <= 0) { bot.avoid = Math.random() < 0.5 ? 1 : -1; bot.avoidT = 1.5; }
    let found = false;
    for (const a of [0.6, 1.2, 1.8, 2.4]) {
      const ang = a * bot.avoid, c = Math.cos(ang), s = Math.sin(ang);
      const nd = new THREE.Vector2(dir.x * c - dir.y * s, dir.x * s + dir.y * c);
      if (!blockedForBot(bot.pos.x + nd.x * probe, bot.pos.z + nd.y * probe)) { dir = nd; found = true; break; }
    }
    if (!found) bot.avoid *= -1;
  }
  const speed = D.speed * (canSee ? 0.85 : 1) * (type === 'rusher' ? 1.22 : type === 'sniper' ? 0.9 : type === 'trickster' ? 1.1 : 1);
  const px = bot.pos.x, pz = bot.pos.z;
  bot.pos.x += dir.x * speed * dt; bot.pos.z += dir.y * speed * dt;
  // Zıplama: önünde alçak engel varsa üstüne çık, dövüşte ara sıra zıplayarak kaç
  bot.jumpCD -= dt;
  if (bot.ground && bot.jumpCD <= 0) {
    const ahead = lowObstacleAhead(bot.pos.x, bot.pos.z, dir);
    const combatHop = canSee && type !== 'sniper' && Math.random() < dt * (0.25 + diff * 0.2) * (type === 'trickster' ? 2 : type === 'rusher' ? 1.4 : 1);
    if (ahead || combatHop) { bot.vy = 7; bot.ground = false; bot.jumpCD = ahead ? 0.4 : 1.2; }
  }
  bot.vy -= 20 * dt; bot.pos.y += bot.vy * dt;
  pushOut(bot.pos, BOT_R);
  const gy = groundAt(bot.pos.x, bot.pos.z, BOT_R, bot.pos.y);
  if (bot.pos.y <= gy) {
    if (!bot.ground && bot.vy < -4) bot.land = Math.min(1, -bot.vy / 9);
    bot.pos.y = gy; bot.vy = 0; bot.ground = true;
  } else bot.ground = false;
  // Yerel hız → ileri/yan bileşen (animasyon için)
  const vx = (bot.pos.x - px) / dt, vz = (bot.pos.z - pz) / dt, spd = Math.hypot(vx, vz);
  const fx = -Math.sin(bot.yaw), fz = -Math.cos(bot.yaw);
  const fwdC = spd > 0.1 ? (vx * fx + vz * fz) / spd : 0, sideC = spd > 0.1 ? (vx * -fz + vz * fx) / spd : 0;
  const aimPitch = Math.atan2((player.pos.y + player.eye) - (bot.pos.y + 1.3), Math.max(1, dist));
  animateBot(dt, { fwd: fwdC, side: sideC, speed: spd, aimPitch });

  // Ateş
  const T = bot.T || BOT_TYPES.soldier;
  bot.fireT -= dt;
  if (bot.reloadT > 0) { bot.reloadT -= dt; if (bot.reloadT <= 0) bot.ammo = T.mag; bot.aimT = 0; glint.scale.setScalar(0.01); return; }
  // Nişancı: ateş etmeden önce nişan alır, bu sırada dürbünü parlar
  if (type === 'sniper') {
    if (canSee && Math.abs(dy) < 0.25 && bot.fireT <= 0) bot.aimT = (bot.aimT || 0) + dt; else bot.aimT = Math.max(0, (bot.aimT || 0) - dt * 2);
    const need = 1.25 - diff * 0.2;
    glint.scale.setScalar(bot.aimT > 0 ? 0.35 + Math.min(1, bot.aimT / need) * 0.9 + Math.sin(performance.now() / 60) * 0.08 : 0.01);
    if (bot.aimT < need) return;
  }
  const maxRange = type === 'rusher' ? 20 : 999;
  if (canSee && dist < maxRange && bot.seen > D.react + (type === 'sniper' ? 0.2 : 0) && bot.fireT <= 0 && Math.abs(dy) < 0.3) {
    const rate = type === 'rusher' ? 0.95 : type === 'sniper' ? 1.8 : type === 'trickster' ? D.rate * 0.6 : D.rate;
    bot.fireT = rate * (0.8 + Math.random() * 0.5);
    bot.aimT = 0; glint.scale.setScalar(0.01);
    bot.ammo--; if (bot.ammo <= 0) bot.reloadT = T.reload;
    bot.kick = type === 'sniper' || type === 'rusher' ? 1.6 : 1;
    botGroup.updateMatrixWorld();
    const muzzle = botMuzzle.getWorldPosition(new THREE.Vector3());
    playGun(T.sound, { pos: muzzle });
    if (type === 'rusher') setTimeout(() => mech('pump', null, muzzle), 380);
    if (type === 'sniper') setTimeout(() => mech('bolt', null, muzzle), 450);
    botFlash.visible = true; botFlashT = 0.05; botFlash.rotation.z = Math.random() * 3;
    // isabet şansı: tipine göre mesafeyle değişir
    let chance;
    if (type === 'rusher') chance = D.acc * (dist < 8 ? 2.2 : dist < 14 ? 1.3 : 0.5);
    else if (type === 'sniper') chance = D.acc * (dist < 8 ? 0.9 : 1.7);
    else if (type === 'trickster') chance = D.acc * 1.05 * Math.max(0.3, Math.min(1.25, 1.3 - dist / 30));
    else chance = D.acc * Math.max(0.35, Math.min(1.25, 1.35 - dist / 35));
    if (player.slideT > 0) chance *= 0.45;
    else if (player.moving) chance *= player.sprinting ? 0.6 : 0.75;
    if (!player.ground) chance *= 0.6;
    if (!bot.ground) chance *= 0.6;
    let dmg = D.dmg;
    if (type === 'rusher') dmg = D.dmg * 5.5 * Math.max(0.25, Math.min(1, 1 - (dist - 5) / 15));
    else if (type === 'sniper') dmg = Math.random() < 0.12 + diff * 0.08 ? 100 : D.dmg * 6;
    else if (type === 'trickster') dmg = D.dmg * 0.9;
    const tracerCol = type === 'sniper' ? 0xbfefff : 0xff7a7a;
    const pellets = type === 'rusher' ? 5 : 1;
    const M = curMode();
    if (M === 'head') { chance *= 0.4; dmg = type === 'sniper' ? 100 : Math.max(50, dmg * 2); }
    else if (M === 'one') { chance *= type === 'rusher' ? 0.35 : 0.45; dmg = 999; }
    const hitP = Math.random() < chance;
    for (let k = 0; k < pellets; k++) {
      if (hitP && k === 0) {
        tracer(muzzle, pEye.clone().add(new THREE.Vector3(0, -0.4, 0)), tracerCol);
        continue;
      }
      const spreadM = type === 'rusher' ? 1.2 : 2.5;
      const miss = pEye.clone().add(new THREE.Vector3((Math.random() - 0.5) * spreadM, (Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * spreadM));
      const d = miss.sub(muzzle).normalize();
      ray.set(muzzle, d); ray.far = 150;
      const hit = ray.intersectObjects(solidMeshes, false)[0];
      const end = hit ? hit.point : muzzle.clone().addScaledVector(d, 150);
      tracer(muzzle, end, tracerCol); if (hit) { impactFx(hit, false); if (hit.point.distanceTo(player.pos) < 6 && Math.random() < 0.5) ricochetSfx(hit.point); }
      if (!hitP && k === 0 && Math.random() < 0.6) whizSfx(pEye.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0, (Math.random() - 0.5) * 2)));
    }
    if (hitP) damagePlayer(dmg, 'bot');
  }
}
function damagePlayer(n, how) {
  player.hp -= n; if (how) player.lastHow = how; hurtSfx(n > 30);
  const dmg = $('damage'); dmg.style.opacity = 1; setTimeout(() => dmg.style.opacity = 0, 120);
  if (player.hp <= 0 && state === 'playing') { player.hp = 0; send({ t: 'died', how: player.lastHow }); endRound('bot'); }
  updateHUD();
}

// ---------------- OYUNCU ----------------
const SLIDE_TIME = 0.8, SLIDE_SPEED = 14;
function moveInput() {
  let fx = 0, fz = 0;
  if (keys.KeyW) fz -= 1; if (keys.KeyS) fz += 1; if (keys.KeyA) fx -= 1; if (keys.KeyD) fx += 1;
  return { fx, fz };
}
function startSlide() {
  if (state !== 'playing' || paused || !player.ground || player.slideT > 0 || player.slideCD > 0) return;
  let { fx, fz } = moveInput();
  const len = Math.hypot(fx, fz);
  if (!len) return; // yerinde durunca kayılmaz, sadece eğilinir
  fx /= len; fz /= len;
  const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
  player.slideDir.set(fx * c + fz * s, -fx * s + fz * c);
  player.slideT = SLIDE_TIME; player.slideCD = SLIDE_TIME + 0.5;
  playSlide();
}
function playSlide() {
  if (!actx) return;
  const t = actx.currentTime, src = actx.createBufferSource(); src.buffer = noiseBuf;
  const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(250, t + 0.5);
  const g = actx.createGain(); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  src.connect(f).connect(g).connect(masterGain); src.start(t); src.stop(t + 0.5);
}
function updatePlayer(dt) {
  const canMove = state === 'playing' || state === 'roundEnd';
  const W = WEAPONS[player.weapon];
  if (player.fireT > 0) player.fireT -= dt;
  if (player.nadeCD > 0) player.nadeCD -= dt;
  if (player.reloadT > 0) {
    player.reloadT -= dt;
    if (player.reloadT <= 0) { player.ammo[player.weapon] = W.mag; updateHUD(); }
  }
  if (player.burstLeft > 0) {
    player.burstT -= dt;
    if (player.burstT <= 0) { player.burstLeft--; tryFire('burst'); player.burstT = W.burstGap; if (player.burstLeft <= 0) player.fireT = W.rate; }
  }
  if (mouseDown && W.auto) tryFire(false);

  let { fx, fz } = canMove ? moveInput() : { fx: 0, fz: 0 };
  const len = Math.hypot(fx, fz);
  if (player.slideCD > 0) player.slideCD -= dt;
  const sliding = player.slideT > 0;
  const crouch = keys.KeyC && !sliding && canMove;
  player.moving = len > 0 || sliding;
  const shift = keys.ShiftLeft || keys.ShiftRight;
  const sprint = shift && !aiming && !crouch && fz < 0 && player.reloadT <= 0;
  player.sprinting = sprint && len > 0;
  if (sliding) {
    player.slideT -= dt;
    const k = Math.max(0, player.slideT / SLIDE_TIME);
    const sp = 4 + (SLIDE_SPEED - 4) * k * k;
    player.pos.x += player.slideDir.x * sp * dt;
    player.pos.z += player.slideDir.y * sp * dt;
  } else if (len) {
    const speed = (aiming ? 3.2 : crouch ? 3 : sprint ? 10 : 6) * (W.move || 1);
    fx /= len; fz /= len;
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    player.pos.x += (fx * c + fz * s) * speed * dt;
    player.pos.z += (-fx * s + fz * c) * speed * dt;
  }
  if (canMove && keys.Space && player.ground) {
    player.vy = 6.5; player.ground = false; jumpSfx();
    if (sliding) { player.slideT = 0; player.vy = 7; } // kayarken zıplama
  }
  const eyeTarget = sliding ? 0.85 : crouch ? 1.05 : EYE;
  player.eye += (eyeTarget - player.eye) * Math.min(1, dt * 14);
  player.vy -= 20 * dt;
  player.pos.y += player.vy * dt;
  pushOut(player.pos, PLAYER_R);
  const g = groundAt(player.pos.x, player.pos.z, PLAYER_R, player.pos.y);
  if (player.pos.y <= g) { if (!player.ground && player.vy < -5) landSfx(null, Math.min(1, -player.vy / 12)); player.pos.y = g; player.vy = 0; player.ground = true; } else player.ground = false;

  const walking = len > 0 && !sliding && player.ground;
  if (walking) {
    player.stepAcc = (player.stepAcc || 0) + dt * (sprint ? 10 : crouch ? 3 : 6) * (W.move || 1);
    const stride = sprint ? 2.3 : 1.9;
    if (player.stepAcc >= stride) { player.stepAcc = 0; if (!crouch) footstep(null, sprint ? 0.9 : 0.6); }
  }
  // Canın azsa kalp atışı
  player.hbT = (player.hbT || 0) - dt;
  if (state === 'playing' && player.hp > 0 && player.hp < 35 && player.hbT <= 0) { heartbeat(); player.hbT = player.hp < 20 ? 0.7 : 1.0; }
  player.bob += walking ? dt * (sprint ? 15 : 10) : 0;
  const bobY = walking ? Math.sin(player.bob) * (sprint ? 0.06 : 0.04) : 0;
  camera.position.set(player.pos.x, player.pos.y + player.eye + bobY, player.pos.z);
  camera.rotation.set(player.pitch, player.yaw, sliding ? -0.08 : 0);
  if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake = Math.max(0, shake - dt * 2); }

  // Silah görünümü
  const scoped = aiming && player.weapon === 'sniper' && player.reloadT <= 0;
  const F = settings.fov;
  const targetFov = scoped ? 18 : aiming ? (W.adsFov || 50) * F / 75 : sliding ? F + 13 : player.sprinting ? F + 9 : F;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 12); camera.updateProjectionMatrix();
  recoil = Math.max(0, recoil - dt * 10);
  for (const k in viewModels) {
    const vm = viewModels[k]; vm.visible = k === player.weapon && !(scoped && camera.fov < 30);
    const base = aiming ? ADS : HIP;
    const reloadDip = player.reloadT > 0 ? Math.sin(Math.min(1, player.reloadT / W.reload) * Math.PI) * 0.25 : 0;
    vm.position.lerp(new THREE.Vector3(base.x + Math.cos(player.bob * 0.5) * (aiming ? 0.002 : 0.012), base.y + bobY * 0.4 - reloadDip, base.z + recoil * 0.06), Math.min(1, dt * 18));
    vm.rotation.x = recoil * 0.12 + reloadDip * 1.2 - (player.sprinting ? 0.35 : 0);
    vm.rotation.z = player.sprinting ? 0.3 : 0;
  }
  $('crosshair').style.opacity = scoped ? 0 : aiming ? 0.25 : 1;
  $('scope').classList.toggle('on', scoped && camera.fov < 30);
}

function updateHUD() {
  const W = WEAPONS[player.weapon];
  $('hpText').textContent = Math.ceil(player.hp);
  $('hpFill').style.width = player.hp + '%';
  $('hpFill').style.background = player.hp > 50 ? '' : player.hp > 25 ? 'linear-gradient(90deg,#eab308,#facc15)' : 'linear-gradient(90deg,#dc2626,#ef4444)';
  $('botFill').style.width = Math.max(0, bot.hp) + '%';
  $('weaponName').textContent = W.name;
  $('nadeCount').textContent = player.nades ?? 2;
  $('ammoText').innerHTML = `${player.ammo[player.weapon] ?? W.mag} <span>/ ${W.mag}</span>`;
  $('reloadText').textContent = player.reloadT > 0 ? 'ŞARJÖR DEĞİŞİYOR...' : (player.ammo[player.weapon] === 0 ? 'R TUŞUNA BAS' : '');
  $('scoreYou').textContent = score.you; $('scoreBot').textContent = score.bot;
}

// ---------------- DÖNGÜ ----------------
const clock = new THREE.Clock();
let fpsN = 0, fpsT = 0, fpsLast = 0;
let lastCount = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, clock.getDelta());
  if (state !== 'menu' && !paused) {
    if (state === 'countdown') {
      stateT -= dt;
      const n = Math.ceil(stateT);
      if (n !== lastCount && n > 0) { lastCount = n; beep(660, 0.12, 0.12, 'sine'); }
      setCenter(n > 0 ? String(n) : '', (curMode() !== 'classic' ? `<span style="color:#fbbf24">${MODES[curMode()].name}</span> · ` : '') + (curMode() === 'gun' ? `Silah ${Math.min(score.you + 1, GUN_LADDER.length)}/${GUN_LADDER.length} · ${WEAPONS[player.weapon].name}` : `Raunt ${score.you + score.bot + 1}`) + ` · ${MAPS[mapIdx].name}` + (!isOnline() && bot.T ? `<br><span style="color:${bot.T.ui}">Rakip: ${bot.T.name}</span> — ${bot.T.desc}` : ''));
      if (stateT <= 0) { state = 'playing'; lastCount = 0; setCenter('SAVAŞ!'); beep(1320, 0.35, 0.14, 'sine'); beep(660, 0.35, 0.1, 'triangle'); setTimeout(() => { if (state === 'playing') setCenter(''); }, 700); }
    } else if (state === 'roundEnd') {
      stateT -= dt; if (stateT <= 0) { setCenter(''); resetRound(); }
    } else if (state === 'over') {
      stateT -= dt;
      if (stateT <= 0) {
        state = 'menu';
        document.exitPointerLock();
        hud.classList.add('hidden'); setCenter('');
        const won = score.you > score.bot;
        questEvent('play'); if (won) { questEvent('win'); if (diff === 2 && !isOnline()) questEvent('win_hard'); }
        const mult = isOnline() ? 1.2 : REWARD_MULT[diff];
        const reward = Math.round(((won ? 100 : 20) + score.you * 10) * mult);
        const xp = Math.round(((won ? 100 : 40) + score.you * 20 + Math.min(10, matchHeads) * 5) * mult);
        save.money += reward;
        const st = save.stats; st.matches++; st.earned += reward;
        if (won) { st.wins++; st.streak++; st.bestStreak = Math.max(st.bestStreak, st.streak); } else { st.losses++; st.streak = 0; }
        const ups = addXP(xp);
        writeSave(); updateMoney();
        let html = `<span class="coin">●</span> +${reward} para &nbsp;·&nbsp; <span class="xpc">+${xp} XP</span>`;
        for (const u of ups) html += `<div class="lvlup">SEVİYE ATLADIN! Seviye ${u.level} <span class="coin">●</span> +${u.bonus}</div>`;
        const unlocked = SKINS.filter(sk => ups.some(u => u.level === sk.level));
        if (unlocked.length) html += `<div class="unlock">Yeni görünüm açıldı: ${unlocked.map(x => x.name).join(', ')}</div>`;
        if (questsDoneThisMatch.length) html += `<div class="unlock">✓ Görev tamamlandı: ${questsDoneThisMatch.join(', ')} — ödülü Görevler'den al</div>`;
        $('endReward').innerHTML = html;
        if (ups.length) { beepSafe(); }
        $('endTitle').textContent = won ? 'KAZANDIN!' : 'KAYBETTİN';
        $('endScore').textContent = `${save.profile.name} ${score.you} - ${score.bot} ${isOnline() ? (net.remote?.name || 'Rakip') : 'Bot'}`;
        $('againBtn').textContent = 'TEKRAR OYNA';
        $('end').classList.remove('hidden');
      }
    }
    updatePlayer(dt);
    if (state === 'playing') save.stats.time += dt;
    if (isOnline()) updateOpponent(dt); else updateBot(dt);
    updateGrenades(dt);
    updatePacks(dt);
    if (state === 'playing' && player.reloadT > 0) updateHUD();
  } else if (state === 'menu') {
    // Menüde kamera arenayı yavaşça dolaşır
    if (profileOpen) {
      // Karakterini ekranın solunda dönerek göster
      const bp = bot.pos;
      botGroup.rotation.set(0, botGroup.rotation.y + dt * 0.6, 0);
      camera.fov = 40; camera.updateProjectionMatrix();
      const off = Math.tan(THREE.MathUtils.degToRad(20)) * camera.aspect * 4.4 * 0.48;   // karakter ekranın sol çeyreğinde
      camera.position.set(bp.x + off, 1.05, bp.z + 4.4); camera.lookAt(bp.x + off, 0.78, bp.z);
      for (let i = 0; i < 2; i++) animateBot(dt / 2, { fwd: 0, side: 0, speed: 0, aimPitch: 0 });
    } else {
      if (camera.fov !== 75) { camera.fov = 75; camera.updateProjectionMatrix(); }
      const t = performance.now() / 9000;
      camera.position.set(Math.sin(t) * 30, 14, Math.cos(t) * 30);
      camera.lookAt(0, 0, 0);
    }
    for (const k in viewModels) viewModels[k].visible = false;
    botGroup.position.copy(bot.pos);
    updatePacks(dt);
    $('scope').classList.remove('on');
  }
  if (flashTimer > 0) { flashTimer -= dt; if (flashTimer <= 0) { flash.visible = false; flashLight.intensity = 0; flashLight.distance = 8; } }
  $('clickHint').classList.toggle('on', isOnline() && state !== 'menu' && document.pointerLockElement !== canvas && $('pause').classList.contains('hidden'));
  if (hitTimer > 0) { hitTimer -= dt; if (hitTimer <= 0) $('hitmarker').style.opacity = 0; }
  updateEffects(dt);
  updateListener();
  if (composer && settings.quality === 'high') composer.render(); else renderer.render(scene, camera);
  if (settings.showFps) { fpsN++; fpsT += clock.elapsedTime - (fpsLast || 0); fpsLast = clock.elapsedTime; if (fpsT >= 0.5) { $('fps').textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsN = 0; fpsT = 0; } }
}
bot.pos.set(0, 0, -24); botGroup.rotation.y = Math.PI;
loadMap(0); ensureQuests(); updateQuestBadge(); applySettings(); updateProfileCard(); writeSave();
{ const v = new URLSearchParams(location.search).get('v'); if (v) $('verTag').textContent = 'v' + v; }
loop();
