// ZoneOfKill — gerçekçi yüzey dokuları (kodla üretilir, internetten bir şey indirmez)
// Her yüzey için üç doku: renk (map), girinti-çıkıntı (normalMap) ve pürüzlülük/metallik (G=pürüzlülük, B=metallik)
import * as THREE from 'three';

let ANISO = 8;
export function setAnisotropy(a) { ANISO = a; }

// ---- Gürültü (kenarları birbirine uyan, döşenebilir) ----
function hash(x, y, s) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, px, py, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fx, fy: yatay/dikey tekrar sayısı (tam sayı olmalı ki doku döşenebilsin)
function field(W, H, fx, fy, oct, seed, gain = 0.5) {
  const f = new Float32Array(W * H);
  let norm = 0, amp = 1;
  for (let o = 0; o < oct; o++) { norm += amp; amp *= gain; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = 0, a = 1, ffx = fx, ffy = fy;
    for (let o = 0; o < oct; o++) {
      sum += vnoise(x / W * ffx, y / H * ffy, ffx, ffy, seed * 31 + o) * a;
      a *= gain; ffx *= 2; ffy *= 2;
    }
    f[y * W + x] = sum / norm;
  }
  return f;
}
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (() => { let s = 1234567; return () => { s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((s >>> 0) % 100000) / 100000; }; })();

function dataTex(W, H, data, srgb) {
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
// Yükseklikten normal haritası (döşenebilir)
function normalFromHeight(h, W, H, strength) {
  const out = new Uint8Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const xl = (x + W - 1) % W, xr = (x + 1) % W, yd = (y + H - 1) % H, yu = (y + 1) % H;
    const dx = (h[y * W + xr] - h[y * W + xl]) * strength;
    const dy = (h[yu * W + x] - h[yd * W + x]) * strength;
    let nx = -dx, ny = -dy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * W + x) * 4;
    out[i] = (nx * 0.5 + 0.5) * 255; out[i + 1] = (ny * 0.5 + 0.5) * 255; out[i + 2] = (nz * 0.5 + 0.5) * 255; out[i + 3] = 255;
  }
  const t = dataTex(W, H, out, false);
  return t;
}
// Piksel piksel yüzey üretici: fn(x, y, i) -> {r,g,b (0..1, sRGB), h, rough, metal}
function surface(W, H, fn, normalStrength) {
  const col = new Uint8Array(W * H * 4), orm = new Uint8Array(W * H * 4), hgt = new Float32Array(W * H);
  const o = { r: 0, g: 0, b: 0, h: 0, rough: 0.8, metal: 0 };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    o.metal = 0; fn(x, y, i, o);
    col[i * 4] = clamp01(o.r) * 255; col[i * 4 + 1] = clamp01(o.g) * 255; col[i * 4 + 2] = clamp01(o.b) * 255; col[i * 4 + 3] = 255;
    orm[i * 4] = 255; orm[i * 4 + 1] = clamp01(o.rough) * 255; orm[i * 4 + 2] = clamp01(o.metal) * 255; orm[i * 4 + 3] = 255;
    hgt[i] = o.h;
  }
  return { map: dataTex(W, H, col, true), normalMap: normalFromHeight(hgt, W, H, normalStrength), ormMap: dataTex(W, H, orm, false) };
}

// ---------------- BETON DUVAR (2.5 m'de bir tekrar) ----------------
export function concrete() {
  const N = 512;
  const big = field(N, N, 3, 3, 5, 11), mid = field(N, N, 12, 12, 4, 12), fine = field(N, N, 64, 64, 2, 13);
  const streak = field(N, N, 24, 2, 3, 14);
  const pores = new Float32Array(N * N);
  for (let k = 0; k < 900; k++) { const cx = rand() * N | 0, cy = rand() * N | 0, r = 1 + rand() * 2.2; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const d = Math.hypot(dx, dy); if (d < r) { const j = ((cy + dy + N) % N) * N + (cx + dx + N) % N; pores[j] = Math.max(pores[j], 1 - d / r); } } }
  const ties = [[N / 4, N * 0.25], [N * 3 / 4, N * 0.25], [N / 4, N * 0.75], [N * 3 / 4, N * 0.75]];
  return surface(N, N, (x, y, i, o) => {
    // kalıp panelleri: her 1.25 m'de yatay, 2.5 m'de dikey derz
    const seamY = Math.min(Math.abs(y - N / 2), y, N - y), seamX = Math.min(x, N - x);
    const seam = Math.max(smooth(3, 0.5, seamY), smooth(3, 0.5, seamX));
    let tie = 0; for (const [tx, ty] of ties) { const d = Math.hypot(x - tx, y - ty); if (d < 7) tie = Math.max(tie, smooth(7, 4, d)); }
    // akıntı izleri: derzlerden aşağı
    const fromTop = ((N - y) % (N / 2)) / (N / 2);
    const st = smooth(0.55, 0.85, streak[i]) * (1 - fromTop) * 0.5;
    let v = 0.66 + (big[i] - 0.5) * 0.28 + (mid[i] - 0.5) * 0.14 + (fine[i] - 0.5) * 0.08 - pores[i] * 0.18 - st * 0.22 - seam * 0.2 - tie * 0.35;
    o.r = v * 1.0; o.g = v * 0.985; o.b = v * 0.96;
    o.h = mid[i] * 0.5 + fine[i] * 0.5 - pores[i] * 0.9 - seam * 1.2 - tie * 1.5;
    o.rough = 0.84 + (fine[i] - 0.5) * 0.12 - st * 0.12;
  }, 3.2);
}

// ---------------- ZEMİN (8 m'de bir tekrar) ----------------
// type: 'concrete' (beton plakalar) veya 'asphalt' (liman asfaltı)
export function floor(type) {
  const N = 1024, asphalt = type === 'asphalt';
  const big = field(N, N, 2, 2, 5, asphalt ? 21 : 31), mid = field(N, N, 16, 16, 4, asphalt ? 22 : 32);
  const fine = field(N, N, 128, 128, 2, asphalt ? 23 : 33), wet = field(N, N, 3, 3, 4, asphalt ? 24 : 34);
  const oil = field(N, N, 5, 5, 3, asphalt ? 25 : 35);
  // çatlaklar
  const crack = new Float32Array(N * N);
  for (let c = 0; c < (asphalt ? 10 : 7); c++) {
    let x = rand() * N, y = rand() * N, a = rand() * 6.28;
    for (let k = 0; k < 140; k++) {
      a += (rand() - 0.5) * 0.8; x += Math.cos(a) * 2.5; y += Math.sin(a) * 2.5;
      const xi = ((x | 0) % N + N) % N, yi = ((y | 0) % N + N) % N;
      crack[yi * N + xi] = 1; crack[yi * N + (xi + 1) % N] = Math.max(crack[yi * N + (xi + 1) % N], 0.5);
    }
  }
  // asfalt: iri taneler
  const stones = new Float32Array(N * N);
  if (asphalt) for (let k = 0; k < 26000; k++) { const cx = rand() * N | 0, cy = rand() * N | 0, r = 0.8 + rand() * 1.8, b = rand(); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const d = Math.hypot(dx, dy); if (d < r) stones[((cy + dy + N) % N) * N + (cx + dx + N) % N] = 0.4 + b * 0.6; } }
  return surface(N, N, (x, y, i, o) => {
    const jx = Math.min(x % (N / 2), N / 2 - x % (N / 2)), jy = Math.min(y % (N / 2), N / 2 - y % (N / 2));
    const joint = asphalt ? 0 : Math.max(smooth(3, 0.5, jx), smooth(3, 0.5, jy));
    const puddle = smooth(0.775, 0.8, wet[i]);
    const damp = smooth(0.7, 0.8, wet[i]);
    const stain = smooth(0.7, 0.82, oil[i]);
    let v;
    if (asphalt) v = 0.3 + (big[i] - 0.5) * 0.1 + (mid[i] - 0.5) * 0.08 + stones[i] * 0.12 + (fine[i] - 0.5) * 0.05;
    else v = 0.5 + (big[i] - 0.5) * 0.22 + (mid[i] - 0.5) * 0.12 + (fine[i] - 0.5) * 0.07;
    v *= 1 - stain * 0.3; v *= 1 - damp * 0.18; v -= crack[i] * 0.15 + joint * 0.2;
    o.r = v; o.g = v * 0.99; o.b = v * (asphalt ? 0.985 : 0.97);
    o.h = (asphalt ? stones[i] * 0.8 : mid[i] * 0.4) + fine[i] * 0.4 - crack[i] * 1.2 - joint * 1.6 - puddle * 0.3;
    o.rough = (asphalt ? 0.86 : 0.8) + (fine[i] - 0.5) * 0.12;
    o.rough = o.rough * (1 - damp * 0.25) * (1 - puddle * 0.5) * (1 - stain * 0.25);
  }, asphalt ? 4 : 3);
}

// ---------------- AHŞAP SANDIK (her yüz tek sandık yüzü) ----------------
export function crate() {
  const N = 512;
  const grain = field(N, N, 2, 40, 4, 41), knotF = field(N, N, 6, 6, 3, 42), dirt = field(N, N, 4, 4, 4, 43);
  const plankTone = Array.from({ length: 8 }, () => (rand() - 0.5) * 0.12);
  const fr = 44, planks = 5, ph = N / planks;
  const nails = [];
  for (const cx of [fr / 2, N - fr / 2]) for (const cy of [fr / 2, N - fr / 2, N / 2]) nails.push([cx, cy]);
  for (const cy of [fr / 2, N - fr / 2]) nails.push([N / 2, cy]);
  return surface(N, N, (x, y, i, o) => {
    const inFrame = x < fr || x > N - fr || y < fr || y > N - fr;
    // çapraz destek
    const diag = Math.abs((x - y)) / Math.SQRT2 < fr / 2 && !inFrame;
    const board = inFrame || diag;
    const p = Math.floor(y / ph);
    const gy = board ? (diag ? (x + y) * 0.5 : (x < fr || x > N - fr ? x : y)) : y;
    const ring = Math.sin((gy * 0.9 + grain[i] * 60) * 0.35) * 0.5 + 0.5;
    let tone = 0.6 + (board ? -0.05 : plankTone[p % 8]) + (grain[i] - 0.5) * 0.18 + ring * 0.07;
    const knot = smooth(0.78, 0.86, knotF[i]);
    tone -= knot * 0.25;
    // tahta arası boşluklar
    const gap = board ? 0 : smooth(2.5, 0.5, Math.min(y % ph, ph - y % ph));
    const edge = board ? Math.max(smooth(3, 0.5, Math.abs(x - fr)), smooth(3, 0.5, Math.abs(x - (N - fr))), smooth(3, 0.5, Math.abs(y - fr)), smooth(3, 0.5, Math.abs(y - (N - fr)))) : 0;
    const grime = smooth(0.4, 1, y / N) * 0.25 + smooth(0.6, 0.8, dirt[i]) * 0.15;
    tone *= 1 - grime; tone -= gap * 0.35 + edge * 0.25;
    o.r = tone * 1.0; o.g = tone * 0.7; o.b = tone * 0.42;
    o.h = (board ? 0.8 : 0) + ring * 0.12 + grain[i] * 0.2 - gap * 1.2 - knot * 0.2;
    o.rough = 0.78 + (grain[i] - 0.5) * 0.15;
    let nd = 99; for (const [cx, cy] of nails) nd = Math.min(nd, Math.hypot(x - cx, y - cy));
    if (nd < 5.5) { const k = smooth(5.5, 3.5, nd); o.r = o.r * (1 - k) + 0.32 * k; o.g = o.g * (1 - k) + 0.3 * k; o.b = o.b * (1 - k) + 0.28 * k; o.metal = k * 0.8; o.rough = o.rough * (1 - k) + 0.45 * k; o.h += k * 0.6; }
  }, 4);
}

// ---------------- KONTEYNER (oluklu çelik; 2.4 m x 2.6 m) ----------------
const hexRGB = h => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
let contFields = null;
export function container(colorHex) {
  const N = 512;
  contFields = contFields || { chip: field(N, N, 10, 10, 4, 51), rust: field(N, N, 30, 3, 4, 52), dirt: field(N, N, 4, 4, 4, 53), fine: field(N, N, 64, 64, 2, 54) };
  const F = contFields; let [cr, cg, cb] = hexRGB(colorHex);
  { const l = cr * 0.3 + cg * 0.55 + cb * 0.15; cr = (cr * 0.72 + l * 0.28) * 0.82; cg = (cg * 0.72 + l * 0.28) * 0.82; cb = (cb * 0.72 + l * 0.28) * 0.82; }
  const ribs = 8;
  return surface(N, N, (x, y, i, o) => {
    // yamuk oluk profili
    const t = (x / N * ribs) % 1;
    const prof = t < 0.2 ? t / 0.2 : t < 0.5 ? 1 : t < 0.7 ? 1 - (t - 0.5) / 0.2 : 0;
    const rail = y > N - 22 || y < 22;
    const chip = smooth(0.775, 0.8, F.chip[i] + (rail ? 0.05 : 0));
    const top = smooth(0.25, 1, y / N);
    const rustSt = smooth(0.6, 0.85, F.rust[i]) * top * 0.55;
    const grime = smooth(0.5, 0, y / N) * 0.35 + (F.dirt[i] - 0.5) * 0.12;
    const shade = 1 - grime + (F.fine[i] - 0.5) * 0.06;
    let r = cr * shade, g = cg * shade, b = cb * shade;
    // pas lekeleri ve dökülmüş boya
    const rk = Math.max(chip, rustSt);
    r = r * (1 - rk) + 0.36 * rk; g = g * (1 - rk) + 0.19 * rk; b = b * (1 - rk) + 0.1 * rk;
    o.r = r; o.g = g; o.b = b;
    o.h = (rail ? 1.4 : prof) * 1.0 - chip * 0.08 + F.fine[i] * 0.05;
    o.rough = 0.5 + (F.dirt[i] - 0.5) * 0.15 + rk * 0.35 + grime * 0.2;
    o.metal = chip * 0.5;
  }, 6);
}

// ---------------- VARİL (boyalı metal; u çevresi, v yüksekliği) ----------------
export function barrel(colorHex) {
  const W = 512, H = 256;
  const chip = field(W, H, 12, 6, 4, 61), dent = field(W, H, 8, 4, 3, 62), rust = field(W, H, 24, 2, 4, 63), fine = field(W, H, 64, 32, 2, 64);
  let [cr, cg, cb] = hexRGB(colorHex);
  { const l = cr * 0.3 + cg * 0.55 + cb * 0.15; cr = (cr * 0.65 + l * 0.35) * 0.78; cg = (cg * 0.65 + l * 0.35) * 0.78; cb = (cb * 0.65 + l * 0.35) * 0.78; }
  return surface(W, H, (x, y, i, o) => {
    const v = y / H;
    const hoop = Math.max(smooth(0.035, 0, Math.abs(v - 0.3)), smooth(0.035, 0, Math.abs(v - 0.7)));
    const ch = smooth(0.76, 0.79, chip[i] + hoop * 0.08 + smooth(0.85, 1, v) * 0.08);
    const rs = smooth(0.55, 0.8, rust[i]) * smooth(0.2, 1, v) * 0.6;
    const rk = Math.max(ch, rs), shade = 0.92 + (fine[i] - 0.5) * 0.08 - smooth(0.25, 0, v) * 0.25;
    o.r = cr * shade * (1 - rk) + 0.34 * rk; o.g = cg * shade * (1 - rk) + 0.18 * rk; o.b = cb * shade * (1 - rk) + 0.1 * rk;
    o.h = hoop * 1.2 + (dent[i] - 0.5) * 0.6 - ch * 0.1;
    o.rough = 0.42 + rk * 0.4 + (fine[i] - 0.5) * 0.1;
    o.metal = ch * 0.6;
  }, 4);
}

// ---------------- ÇUVAL BEZİ (kum torbası) ----------------
export function burlap() {
  const N = 256;
  const big = field(N, N, 4, 4, 4, 71), fine = field(N, N, 32, 32, 2, 72);
  return surface(N, N, (x, y, i, o) => {
    const k = 32; // iplik sayısı
    const wx = Math.sin(x / N * k * Math.PI * 2), wy = Math.sin(y / N * k * Math.PI * 2);
    const over = ((Math.floor(x / N * k) + Math.floor(y / N * k)) & 1) ? wx : wy;
    const v = 0.56 + (big[i] - 0.5) * 0.2 + over * 0.05 + (fine[i] - 0.5) * 0.06;
    o.r = v * 1.0; o.g = v * 0.88; o.b = v * 0.64;
    o.h = Math.abs(over) * 0.5 + big[i] * 0.4;
    o.rough = 0.95;
  }, 5);
}

// ---------------- KAMUFLAJ KUMAŞ (gri; malzeme rengiyle boyanır) ----------------
export function camoCloth() {
  const N = 512;
  const a = field(N, N, 4, 4, 4, 81), b = field(N, N, 5, 5, 4, 82), c = field(N, N, 7, 7, 3, 83), wr = field(N, N, 3, 6, 4, 84);
  return surface(N, N, (x, y, i, o) => {
    let v = 0.78;
    if (a[i] > 0.56) v = 0.55;
    if (b[i] > 0.6) v = 0.38;
    if (c[i] > 0.64) v = 0.95;
    const weave = ((x + y) & 1) * 0.03 + (((x >> 1) + (y >> 1)) & 1) * 0.02;
    v = v * (0.94 + (wr[i] - 0.5) * 0.12) + weave;
    o.r = o.g = o.b = v;
    o.h = wr[i] * 1.0 + weave * 3;
    o.rough = 0.9;
  }, 4);
}

// ---------------- DOKUMA (yelek, kask kılıfı: cordura) ----------------
export function cordura() {
  const N = 256;
  const big = field(N, N, 4, 4, 4, 91);
  return surface(N, N, (x, y, i, o) => {
    const k = 64, wx = Math.sin(x / N * k * Math.PI * 2), wy = Math.sin(y / N * k * Math.PI * 2);
    const over = ((Math.floor(x / N * k) + Math.floor(y / N * k)) & 1) ? wx : wy;
    const v = 0.8 + (big[i] - 0.5) * 0.12 + over * 0.04;
    o.r = o.g = o.b = v; o.h = Math.abs(over) * 0.5 + big[i] * 0.3; o.rough = 0.85;
  }, 4);
}

// ---------------- SİLAH YÜZEYİ (ince pürüzlülük; renk malzemeden) ----------------
export function gunFinish() {
  const N = 256;
  const f1 = field(N, N, 16, 16, 3, 101), f2 = field(N, N, 96, 96, 2, 102), sc = field(N, N, 2, 48, 3, 103);
  return surface(N, N, (x, y, i, o) => {
    const scratch = smooth(0.78, 0.82, sc[i]);
    o.r = o.g = o.b = 1 - scratch * 0.0;
    o.h = f2[i] * 0.4 + f1[i] * 0.3;
    o.rough = 0.62 + (f1[i] - 0.5) * 0.25 - scratch * 0.35 + (f2[i] - 0.5) * 0.1;
    o.metal = 1;
  }, 1.5);
}
// Polimer / lastik kabza: tırtıklı doku
export function polymer() {
  const N = 256;
  const f = field(N, N, 32, 32, 3, 111);
  return surface(N, N, (x, y, i, o) => {
    const stip = hash(x >> 1, y >> 1, 7);
    o.r = o.g = o.b = 1;
    o.h = stip * 0.6 + f[i] * 0.4;
    o.rough = 0.72 + (stip - 0.5) * 0.15;
  }, 3);
}
