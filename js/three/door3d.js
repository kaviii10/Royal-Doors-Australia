/* Royal Doors Australia — procedural 3D door builder (shared by every 3D scene).
 *
 *   import { createDoor, OPTIONS, studioEnvironment } from './door3d.js';
 *   const door = createDoor({ code: 'RDA 3V', timber: 'merbau', glass: 'frosted', hardware: 'black', finish: 'satin',
 *                             frame: true, interior: true, contactShadow: true, quality: 'auto' });
 *   scene.add(door);   // metres; origin = bottom of hinge-side jamb; door faces +Z
 *   door.userData.leaf.rotation.y = 1.2;   // POSITIVE swings the leaf away from the viewer (into the house)
 *   door.userData.size → { w, h, t, totalW }      door.userData.dispose()
 *
 * Construction is real joinery: two stiles (vertical grain), top + bottom rails (horizontal grain),
 * a recessed infill with the glazing openings, 6 mm glass, glazing beads both faces, metal came for
 * leadlight, butt hinges with knuckles, lever on rose, deadbolt, latch plate.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const OPTIONS = {
  glass: [
    { id: 'frosted',  label: 'Frosted' },
    { id: 'clear',    label: 'Clear' },
    { id: 'reeded',   label: 'Reeded' },
    { id: 'tinted',   label: 'Grey tint' },
    { id: 'leadlight',label: 'Leadlight' },
  ],
  hardware: [
    { id: 'black',   label: 'Matte Black',     color: 0x161616, metalness: .55, roughness: .5 },
    { id: 'brushed', label: 'Brushed Nickel',  color: 0xbdbdb8, metalness: 1,   roughness: .34 },
    { id: 'brass',   label: 'Satin Brass',     color: 0xc7a160, metalness: 1,   roughness: .3 },
    { id: 'chrome',  label: 'Polished Chrome', color: 0xe4e6e8, metalness: 1,   roughness: .07 },
    { id: 'bronze',  label: 'Dark Bronze',     color: 0x4a3626, metalness: .9,  roughness: .42 },
    { id: 'copper',  label: 'Brushed Copper',  color: 0xb8714a, metalness: 1,   roughness: .32 },
    { id: 'gunmetal',label: 'Gunmetal',        color: 0x3c3f42, metalness: .85, roughness: .38 },
    { id: 'white',   label: 'Satin White',     color: 0xe9e7e2, metalness: .1,  roughness: .45 },
  ],
  finish: [
    { id: 'satin', label: 'Satin',       roughness: .5,  clearcoat: .35, ccRough: .28, paint: .5 },
    { id: 'gloss', label: 'Gloss',       roughness: .38, clearcoat: .9,  ccRough: .1,  paint: .2 },
    { id: 'matte', label: 'Matte',       roughness: .72, clearcoat: 0,   ccRough: .5,  paint: .8 },
    { id: 'oiled', label: 'Natural oil', roughness: .62, clearcoat: .12, ccRough: .45, paint: .62 },
  ],
  handle: [
    { id: 'lever', label: 'Lever' }, { id: 'knob', label: 'Knob' }, { id: 'pull', label: 'Pull handle' },
    { id: 'dpull', label: 'D pull' }, { id: 'flush', label: 'Flush pull' }, { id: 'none', label: 'No handle' },
  ],
  // what secures the door: shown on the leaf, listed in the spec and the CAD title block
  lock: [
    { id: 'deadbolt',   label: 'Deadbolt + latch',      note: 'Separate keyed deadbolt above the handle; thumb-turn inside.' },
    { id: 'mortice',    label: 'Mortice lock',          note: 'Euro-cylinder mortice lock on a backplate: one key throws latch and bolt.' },
    { id: 'multipoint', label: '3-point multipoint',    note: 'Bolts lock at the top, middle and bottom of the door with one turn. Best for tall doors.' },
    { id: 'smart',      label: 'Smart keypad lock',     note: 'Code, fingerprint or phone, with a key override.' },
    { id: 'none',       label: 'Passage (no lock)',     note: 'Latch only, for internal doors.' },
  ],
  security: [
    { id: 'viewer',     label: 'Door viewer',           note: 'Wide-angle peephole, about 1.5 m high.' },
    { id: 'chain',      label: 'Door chain',            note: 'Inside guard so the door opens a hand-width.' },
    { id: 'hingeBolts', label: 'Hinge bolts',           note: 'Steel dogs on the hinge edge stop the door being levered off its hinges.' },
    { id: 'seal',       label: 'Weather + drop seal',   note: 'Perimeter seal and an automatic drop seal at the bottom.' },
    { id: 'screen',     label: 'Security screen door',  note: 'Perforated aluminium screen fitted outside: air and light in, intruders out.' },
  ],
  glassSafety: [
    { id: 'toughened', label: 'Toughened safety glass', note: 'Breaks into small blunt pieces (AS 1288 Grade A).' },
    { id: 'laminated', label: 'Laminated safety glass', note: 'Holds together when broken; harder to force (AS 1288 Grade A).' },
  ],
  paints: [
    { id: 'charcoal', label: 'Charcoal', hex: '#2f3133' }, { id: 'black', label: 'Black', hex: '#141414' },
    { id: 'off-white', label: 'Off white', hex: '#ece8df' }, { id: 'warm-white', label: 'Warm white', hex: '#f1e9da' },
    { id: 'stone', label: 'Stone grey', hex: '#8d8a83' }, { id: 'slate', label: 'Slate blue', hex: '#4d6273' },
    { id: 'navy', label: 'Navy', hex: '#1f2b3d' }, { id: 'federation-green', label: 'Federation green', hex: '#2f4a3a' },
    { id: 'sage', label: 'Sage', hex: '#8f9c86' }, { id: 'heritage-red', label: 'Heritage red', hex: '#6e2320' },
    { id: 'clay', label: 'Clay', hex: '#a5664a' }, { id: 'ochre', label: 'Ochre', hex: '#b88a3c' },
    { id: 'graphite', label: 'Graphite', hex: '#3a3d40' }, { id: 'pewter', label: 'Pewter', hex: '#6f6e6a' },
    { id: 'pale-grey', label: 'Pale grey', hex: '#c9c7c1' }, { id: 'bone', label: 'Bone', hex: '#ddd3c0' },
    { id: 'sandstone', label: 'Sandstone', hex: '#c9b28d' }, { id: 'terracotta', label: 'Terracotta', hex: '#9a4b32' },
    { id: 'olive', label: 'Olive', hex: '#5d6046' }, { id: 'forest', label: 'Forest green', hex: '#24372c' },
    { id: 'teal', label: 'Deep teal', hex: '#1f4c4f' }, { id: 'duck-egg', label: 'Duck egg', hex: '#a9c3bf' },
    { id: 'plum', label: 'Deep plum', hex: '#4a2a36' }, { id: 'mustard', label: 'Mustard', hex: '#c99a2e' },
  ],
  stains: [
    { id: 'honey', label: 'Honey', hex: '#c08a4a' }, { id: 'red-cedar', label: 'Red cedar', hex: '#8a4227' },
    { id: 'walnut', label: 'Walnut', hex: '#5b3a24' }, { id: 'ebony', label: 'Ebony', hex: '#2a1d16' },
    { id: 'grey-wash', label: 'Grey wash', hex: '#8e8a84' }, { id: 'white-wash', label: 'White wash', hex: '#e3dccf' },
    { id: 'jarrah', label: 'Jarrah', hex: '#6b2e1b' }, { id: 'teak', label: 'Teak', hex: '#9a6233' },
    { id: 'smoked-oak', label: 'Smoked oak', hex: '#6e5a45' }, { id: 'black-japan', label: 'Black japan', hex: '#1d1612' },
  ],
};

const RDA = window.RDA || {};
let W = 0.82, H = 2.04, T = 0.04;       // leaf size; set per door from model.defaultSize (RDA doors are 40 mm thick)
let ST = 0.115, TOP = 0.13, BOT = 0.21;   // stile width, top rail, bottom rail
const TEX_M = 0.9;                        // metres of timber per texture tile
const isLowEnd = () => matchMedia('(max-width: 860px), (pointer: coarse)').matches;

/* ── Utilities ─────────────────────────────────────────────────── */
function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hash = str => String(str).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/* ── Timber texture stack: colour, normal (from a separate height field), roughness ── */
const stackCache = new Map();
function timberById(id) { return (RDA.timbers || []).find(x => x.id === id) || { id: 'merbau', base: '#7a3b1f', light: '#a5582f', dark: '#4a2210' }; }
/* A stained board: the timber's grain, recoloured toward the stain (pale timbers take it best). */
function stainedTimber(timberId, hex) {
  const t = timberById(timberId), mix = (a, b, k) => '#' + [0, 1, 2].map(i => Math.round(hexToRgb(a)[i] * (1 - k) + hexToRgb(b)[i] * k).toString(16).padStart(2, '0')).join('');
  const s = mix(t.base, hex, .78);
  return { id: t.id + '~' + hex, base: s, light: mix(s, '#ffffff', .2), dark: mix(s, '#000000', .38) };
}
function timberStack(timberId, low) {
  const t = typeof timberId === 'object' ? timberId : timberById(timberId);
  const key = t.id + (low ? ':lo' : ':hi');
  if (stackCache.has(key)) return stackCache.get(key);
  const S = low ? 1024 : 1536;
  // the veneer scan is already here: paint it straight in (the procedural board below would be
  // painted over by it anyway, and is the costliest thing a new timber does on the main thread)
  const scan = scanFor(t);
  if (scan) {
    const out = { col: canvas(S, S), nrm: canvas(S, S), rgh: canvas(S, S), tex: {} };
    paintScan(out, t, scan);
    stackCache.set(key, out);
    return out;
  }
  const r = rng(hash(t.id));
  const col = canvas(S, S), hgt = canvas(S, S);
  const gc = col.getContext('2d', { willReadFrequently: true }), gh = hgt.getContext('2d', { willReadFrequently: true }); // both are read back below
  const [br, bg, bb] = hexToRgb(t.base), [lr, lg, lb] = hexToRgb(t.light), [dr, dg, db] = hexToRgb(t.dark);

  // long-wavelength colour drift (bands across the board)
  const drift = gc.createLinearGradient(0, 0, S, 0);
  for (let i = 0; i <= 9; i++) {
    const k = r(), m = .35 + r() * .5;
    drift.addColorStop(i / 9, `rgb(${br + (lr - br) * k * m | 0},${bg + (lg - bg) * k * m | 0},${bb + (lb - bb) * k * m | 0})`);
  }
  gc.fillStyle = drift; gc.fillRect(0, 0, S, S);
  const vdrift = gc.createLinearGradient(0, 0, 0, S);
  vdrift.addColorStop(0, `rgba(${dr},${dg},${db},.10)`); vdrift.addColorStop(.5, 'rgba(0,0,0,0)'); vdrift.addColorStop(1, `rgba(${dr},${dg},${db},.08)`);
  gc.fillStyle = vdrift; gc.fillRect(0, 0, S, S);
  gh.fillStyle = '#808080'; gh.fillRect(0, 0, S, S);

  // growth-ring lines (fewer, more deliberate than before)
  const lines = 120;
  for (let i = 0; i < lines; i++) {
    const x0 = r() * S, amp = 1.5 + r() * 9, f = (.6 + r() * 2.2) * Math.PI * 2 / S, ph = r() * 7;
    const late = r() < .65, a = late ? .12 + r() * .26 : .06 + r() * .1, lw = late ? 1 + r() * 3.2 : .8 + r() * 1.6;
    const path = new Path2D();
    for (let y = -12; y <= S + 12; y += 10) {
      const x = x0 + Math.sin(y * f + ph) * amp + Math.sin(y * f * 2.7 + ph * 1.7) * amp * .3;
      y < 0 ? path.moveTo(x, y) : path.lineTo(x, y);
    }
    gc.strokeStyle = late ? `rgba(${dr},${dg},${db},${a})` : `rgba(${lr},${lg},${lb},${a})`; gc.lineWidth = lw; gc.stroke(path);
    gh.strokeStyle = late ? `rgba(70,70,70,${a * 1.6})` : `rgba(160,160,160,${a})`; gh.lineWidth = lw; gh.stroke(path);
  }
  // cathedral figure (crown cut) on a couple of boards
  for (let k = 0; k < 3; k++) {
    const cx = r() * S, w = 40 + r() * 70, top = r() * S;
    for (let j = 0; j < 8; j++) {
      const ww = w * (1 - j / 9), p = new Path2D();
      p.moveTo(cx - ww, top + 520); p.bezierCurveTo(cx - ww * .9, top + 60 + j * 18, cx + ww * .9, top + 60 + j * 18, cx + ww, top + 520);
      gc.strokeStyle = `rgba(${dr},${dg},${db},.13)`; gc.lineWidth = 1.4; gc.stroke(p);
      gh.strokeStyle = 'rgba(90,90,90,.2)'; gh.lineWidth = 1.4; gh.stroke(p);
    }
  }
  // oak ray flecks
  if (/oak/.test(t.id)) for (let k = 0; k < 260; k++) {
    const x = r() * S, y = r() * S, w = 2 + r() * 5, h = 1 + r() * 2;
    gc.fillStyle = `rgba(${lr},${lg},${lb},.25)`; gc.fillRect(x, y, w, h);
  }
  // knots (knotty alder)
  if (t.id === 'knotty-alder') for (let k = 0; k < 6; k++) {
    const kx = r() * S, ky = r() * S, kr = 7 + r() * 13;
    const g = gc.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.3);
    g.addColorStop(0, `rgba(${dr * .55 | 0},${dg * .55 | 0},${db * .55 | 0},.95)`); g.addColorStop(.4, `rgba(${dr},${dg},${db},.65)`); g.addColorStop(1, 'rgba(0,0,0,0)');
    gc.fillStyle = g; gc.beginPath(); gc.ellipse(kx, ky, kr * 1.3, kr * 2.5, 0, 0, Math.PI * 2); gc.fill();
    gh.fillStyle = 'rgba(60,60,60,.6)'; gh.beginPath(); gh.ellipse(kx, ky, kr, kr * 2, 0, 0, Math.PI * 2); gh.fill();
  }
  // pores: short vertical dashes (height field mostly; a hint in colour)
  const pores = low ? 9000 : 18000;
  for (let i = 0; i < pores; i++) {
    const x = r() * S, y = r() * S, l = 1 + r() * (low ? 4 : 6);
    gh.fillStyle = `rgba(40,40,40,${.25 + r() * .35})`; gh.fillRect(x, y, 1, l * (low ? 3 : 4));
    if (i % 3 === 0) { gc.fillStyle = `rgba(${dr},${dg},${db},.18)`; gc.fillRect(x, y, 1, l * 3); }
  }
  // desaturate ~15% + fine noise
  const ci = gc.getImageData(0, 0, S, S), d = ci.data;
  for (let i = 0; i < d.length; i += 4) {
    const L = d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114, n = (r() - .5) * 8;
    d[i] = d[i] * .85 + L * .15 + n; d[i + 1] = d[i + 1] * .85 + L * .15 + n; d[i + 2] = d[i + 2] * .85 + L * .15 + n;
  }
  gc.putImageData(ci, 0, 0);

  // normal map (Sobel) + roughness map from the height field
  const hd = gh.getImageData(0, 0, S, S).data;
  const nc = canvas(S, S), rc = canvas(S, S);
  const ni = nc.getContext('2d').createImageData(S, S), ri = rc.getContext('2d').createImageData(S, S);
  const H_ = (x, y) => hd[(((y + S) % S) * S + ((x + S) % S)) * 4] / 255;
  const strength = 2.2;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (H_(x + 1, y - 1) + 2 * H_(x + 1, y) + H_(x + 1, y + 1)) - (H_(x - 1, y - 1) + 2 * H_(x - 1, y) + H_(x - 1, y + 1));
    const dy = (H_(x - 1, y + 1) + 2 * H_(x, y + 1) + H_(x + 1, y + 1)) - (H_(x - 1, y - 1) + 2 * H_(x, y - 1) + H_(x + 1, y - 1));
    let nx = -dx * strength, ny = dy * strength, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const o = (y * S + x) * 4;
    ni.data[o] = (nx * .5 + .5) * 255; ni.data[o + 1] = (ny * .5 + .5) * 255; ni.data[o + 2] = (nz * .5 + .5) * 255; ni.data[o + 3] = 255;
    const hv = H_(x, y), rough = Math.min(255, 200 + (0.5 - hv) * 140 + (r() - .5) * 10); // pores (low) are rougher
    ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = rough; ri.data[o + 3] = 255;
  }
  nc.getContext('2d').putImageData(ni, 0, 0); rc.getContext('2d').putImageData(ri, 0, 0);

  const out = { col, nrm: nc, rgh: rc, tex: {} };
  stackCache.set(key, out);
  upgradeWithScan(out, t);
  return out;
}

/* Real timber: CC0 veneer scans (Poly Haven) baked to assets/wood/<timber>/{lum,nor,rough}.webp.
   The procedural stack above shows instantly; the scan replaces it in place when it arrives
   (every board shares the same texture source, so all of them update together). The scan's
   luminance is gradient-mapped to the timber's own oiled palette, which is also how stains work. */
const SCAN_TIMBERS = ['merbau', 'red-oak', 'white-oak', 'walnut', 'knotty-alder', 'okume', 'eucalyptus'];
const SCAN_PARTS = ['lum', 'nor', 'rough'];
const scanImg = new Map(), scanDone = new Map();
function loadImg(src) {
  // decoded off the main thread before use, so drawing it later costs no decode
  if (!scanImg.has(src)) scanImg.set(src, new Promise((res, rej) => {
    const i = new Image(); i.decoding = 'async';
    i.onload = () => { const ok = () => { scanDone.set(src, i); res(i); }; i.decode ? i.decode().then(ok, ok) : ok(); };
    i.onerror = rej; i.src = src;
  }));
  return scanImg.get(src);
}
const scanBase = t => String(typeof t === 'object' ? t.id : t).split('~')[0];
const scanDir = id => (RDA.assetBase || '') + 'assets/wood/' + id + '/';
/* the three scan images of a timber, if they have all landed */
function scanFor(t) {
  const id = scanBase(t); if (!SCAN_TIMBERS.includes(id)) return null;
  const imgs = SCAN_PARTS.map(n => scanDone.get(scanDir(id) + n + '.webp'));
  return imgs.every(Boolean) ? imgs : null;
}
function loadScan(t) {
  const id = scanBase(t);
  if (!SCAN_TIMBERS.includes(id)) return Promise.resolve(null);
  return Promise.all(SCAN_PARTS.map(n => loadImg(scanDir(id) + n + '.webp')));
}
/* start fetching timber scans (current timber first); resolves when they have landed or failed */
export function preloadTimberScans(ids = SCAN_TIMBERS) {
  return Promise.all([].concat(ids).filter(Boolean).map(id => loadScan(id).catch(() => null)));
}
/* true once a timber's real scan is in memory (a board made now shows it straight away) */
export function timberScanReady(id) { const b = scanBase(id || 'merbau'); return !SCAN_TIMBERS.includes(b) || !!scanFor(b); }
/* the timber a createDoor(opts) call will use */
export function doorTimberOf(opts = {}) {
  if (opts.timber) return opts.timber;
  const m = typeof opts.code === 'object' ? opts.code : getModel(opts.code || 'RDA 1LG');
  return (m && m.timber) || 'merbau';
}
function paintScan(stack, t, [L, N, Rg]) {
  const S = stack.col.width, g = stack.col.getContext('2d', { willReadFrequently: true });
  g.drawImage(L, 0, 0, S, S);
  const img = g.getImageData(0, 0, S, S), d = img.data;
  const [dk, bs, lt] = [t.dark, t.base, t.light].map(hexToRgb), lut = new Uint8ClampedArray(768);
  for (let i = 0; i < 256; i++) {
    const v = i / 255, k = v < .55 ? v / .55 : (v - .55) / .45, a = v < .55 ? dk : bs, b = v < .55 ? bs : lt, e = k * k * (3 - 2 * k) * .35 + k * .65;
    for (let c = 0; c < 3; c++) lut[i * 3 + c] = a[c] + (b[c] - a[c]) * e;
  }
  for (let i = 0; i < d.length; i += 4) { const l = d[i] * 3; d[i] = lut[l]; d[i + 1] = lut[l + 1]; d[i + 2] = lut[l + 2]; }
  g.putImageData(img, 0, 0);
  stack.nrm.getContext('2d').drawImage(N, 0, 0, S, S);
  stack.rgh.getContext('2d').drawImage(Rg, 0, 0, S, S);
  stack.scanned = true;
}
export const timberEvents = new EventTarget(); // 'scan' fires when a real timber texture lands (re-render on-demand scenes)
function upgradeWithScan(stack, t) {
  loadScan(t).then(imgs => {
    if (!imgs) return;
    paintScan(stack, t, imgs);
    ['map', 'normalMap', 'roughnessMap'].forEach(k => { if (stack.tex[k]) stack.tex[k].needsUpdate = true; });
    timberEvents.dispatchEvent(new Event('scan'));
  }).catch(() => { /* keep the procedural timber */ });
}

function baseTextures(stack) {
  if (stack.tex.map) return stack.tex;
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  stack.tex = { map: mk(stack.col, true), normalMap: mk(stack.nrm), roughnessMap: mk(stack.rgh) };
  return stack.tex;
}

/* One material per board: shared images, own UV offset/rotation, ±4% value / ±2° hue. */
function boardMaterial(o, { w, h, rotate = false, seed = 0, endGrain = false, vary = .12, hueVary = 6 }) {
  const low = o.low;
  const stack = timberStack(o.stain ? stainedTimber(o.timber, o.stain) : o.timber, low);
  const base = baseTextures(stack);
  const r = rng(hash(o.code + o.timber + (o.stain || '')) + seed * 977);
  const f = OPTIONS.finish.find(x => x.id === o.finish) || OPTIONS.finish[0];
  const ox = r(), oy = r();
  const clone = t => {
    const c = t.clone(); c.needsUpdate = false; c.source = t.source;
    c.repeat.set(w / TEX_M, h / TEX_M); c.offset.set(ox, oy);
    if (rotate) { c.center.set(.5, .5); c.rotation = Math.PI / 2; }
    return c;
  };
  const tint = new THREE.Color().setHSL(0, 0, 1);
  const hsl = { h: 0, s: 0, l: 0 };
  const c = new THREE.Color(0xb3a596); c.getHSL(hsl);
  const hue = (r() - .5) * (hueVary / 360), vf = (1 + (r() - .5) * vary) * (endGrain ? .75 : 1);
  c.setHSL(hsl.h + hue, hsl.s, hsl.l * vf);
  if (o.paint) { // solid paint: the grain still telegraphs faintly through the coating
    const P = new THREE.Color(o.paint).multiplyScalar(1 + (vf - 1) * .25);
    return new THREE.MeshPhysicalMaterial({ color: P, normalMap: clone(base.normalMap), normalScale: new THREE.Vector2(.1, .1),
      roughness: Math.min(1, (f.paint ?? .5) + (endGrain ? .1 : 0)), clearcoat: f.id === 'gloss' ? .5 : 0, clearcoatRoughness: .15 });
  }
  const m = new THREE.MeshPhysicalMaterial({
    color: c, map: clone(base.map), normalMap: clone(base.normalMap), normalScale: new THREE.Vector2(.45, .45), envMapIntensity: 1.2,
    roughnessMap: clone(base.roughnessMap), roughness: Math.min(1, (f.roughness + (endGrain ? .2 : 0)) / .78),
    clearcoat: f.clearcoat, clearcoatRoughness: f.ccRough,
  });
  return m;
}

/* ── Glass ─────────────────────────────────────────────────────── */
let reededTex = null;
function reededTexture() {
  if (reededTex) return reededTex;
  const c = canvas(256, 4), g = c.getContext('2d');
  // normal map of 12 mm flutes: encode slope in R
  for (let x = 0; x < 256; x++) { const s = Math.cos(x / 256 * Math.PI * 2 * 8); const v = 128 + s * 110; g.fillStyle = `rgb(${v},128,255)`; g.fillRect(x, 0, 1, 4); }
  reededTex = new THREE.CanvasTexture(c); reededTex.wrapS = reededTex.wrapT = THREE.RepeatWrapping;
  return reededTex;
}
function glassMaterial(kind, o, sz) {
  const low = o.low;
  if (low) { // cheap path: no transmission
    const common = { transparent: true, side: THREE.DoubleSide, metalness: 0, envMapIntensity: 1.4, depthWrite: false };
    if (kind === 'clear')  return new THREE.MeshPhysicalMaterial({ ...common, color: 0xdfeaec, roughness: .04, opacity: .22, clearcoat: 1 });
    if (kind === 'tinted') return new THREE.MeshPhysicalMaterial({ ...common, color: 0x3c4244, roughness: .05, opacity: .62, clearcoat: 1 });
    if (kind === 'reeded') return new THREE.MeshPhysicalMaterial({ ...common, color: 0xe8eff0, roughness: .2, opacity: .7, normalMap: reededTexture(), normalScale: new THREE.Vector2(2.5, 0), emissive: 0x2a2f30 });
    return new THREE.MeshPhysicalMaterial({ ...common, color: 0xf0f4f4, roughness: .55, opacity: .86, emissive: 0x3c4446, emissiveIntensity: o.backlit ? 1.4 : .5 });
  }
  const base = { transmission: 1, thickness: .006, ior: 1.52, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.2, attenuationColor: new THREE.Color(0xd8ece6), attenuationDistance: .5 };
  if (kind === 'clear') return new THREE.MeshPhysicalMaterial({ ...base, roughness: .02, color: 0xf2f8f8 });
  if (kind === 'tinted') return new THREE.MeshPhysicalMaterial({ ...base, roughness: .03, color: 0xb4baba, attenuationColor: new THREE.Color(0x2e3436), attenuationDistance: .012 });
  if (kind === 'reeded') { const t = reededTexture().clone(); t.source = reededTex.source; t.repeat.set((sz?.x || .5) / .1, 1); return new THREE.MeshPhysicalMaterial({ ...base, roughness: .12, color: 0xeef4f4, normalMap: t, normalScale: new THREE.Vector2(2.5, 0) }); }
  return new THREE.MeshPhysicalMaterial({ ...base, roughness: .45, color: 0xf3f6f6, emissive: 0x3a4648, emissiveIntensity: o.backlit ? 1.1 : .55, sheen: .4, sheenRoughness: .6, sheenColor: new THREE.Color(0xdfe6e6) }); // frosted (acid-etched)
}

/* ── Leadlight: glass colour/roughness maps + a separate came mask ─────────── */
const leadCache = new Map();
function leadlightMaps(wm, hm) {
  const key = wm.toFixed(2) + 'x' + hm.toFixed(2);
  if (leadCache.has(key)) return leadCache.get(key);
  const PX = 900; // px per metre → 5 mm came ≈ 4.5 px
  const w = Math.min(1600, Math.max(64, Math.round(wm * PX))), h = Math.min(2048, Math.max(64, Math.round(hm * PX)));
  const col = canvas(w, h), msk = canvas(w, h), rgh = canvas(w, h);
  const gc = col.getContext('2d'), gm = msk.getContext('2d'), gr = rgh.getContext('2d');
  gc.fillStyle = '#e9eeea'; gc.fillRect(0, 0, w, h);          // clear textured glass
  gr.fillStyle = '#7a7a7a'; gr.fillRect(0, 0, w, h);          // textured glass roughness ~.48
  gm.fillStyle = '#000'; gm.fillRect(0, 0, w, h);
  const came = Math.max(3, Math.round(.0055 * PX));
  const strokeAll = (draw) => { [gm].forEach(g => { g.strokeStyle = '#fff'; g.lineWidth = came; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); draw(g); g.stroke(); }); };
  const b = Math.min(w, h) * .12;                              // border band
  const fillPiece = (draw, color, rough) => { gc.fillStyle = color; gc.beginPath(); draw(gc); gc.fill(); gr.fillStyle = rough; gr.beginPath(); draw(gr); gr.fill(); };
  // corner squares: muted amber
  [[0, 0], [w - b, 0], [0, h - b], [w - b, h - b]].forEach(([x, y]) => fillPiece(g => g.rect(x, y, b, b), 'rgba(196,150,88,.85)', '#5a5a5a'));
  // central elongated diamond: clear bevel (low roughness) with a smaller inner diamond
  const cx = w / 2, cy = h / 2, dw = (w - 2 * b) * .46, dh = (h - 2 * b) * .3;
  const diamond = (s) => g => { g.moveTo(cx, cy - dh * s); g.lineTo(cx + dw * s, cy); g.lineTo(cx, cy + dh * s); g.lineTo(cx - dw * s, cy); g.closePath(); };
  fillPiece(diamond(1), '#f4f7f6', '#141414');
  fillPiece(diamond(.45), 'rgba(170,108,96,.7)', '#202020'); // one muted rose accent
  // jewels at diamond tips
  [[cx, cy - dh], [cx, cy + dh]].forEach(([x, y]) => fillPiece(g => g.arc(x, y, b * .28, 0, Math.PI * 2), 'rgba(196,150,88,.9)', '#101010'));
  // came lines
  strokeAll(g => {
    g.rect(came / 2, came / 2, w - came, h - came);
    g.rect(b, b, w - 2 * b, h - 2 * b);
    [[b, 0, b, b], [w - b, 0, w - b, b], [b, h - b, b, h], [w - b, h - b, w - b, h], [0, b, b, b], [0, h - b, b, h - b], [w - b, b, w, b], [w - b, h - b, w, h - b]].forEach(([x1, y1, x2, y2]) => { g.moveTo(x1, y1); g.lineTo(x2, y2); });
    diamond(1)(g); diamond(.45)(g);
    // radiating leads from diamond to the inner border
    [[cx, b, cx, cy - dh], [cx, cy + dh, cx, h - b], [b, cy, cx - dw, cy], [cx + dw, cy, w - b, cy]].forEach(([x1, y1, x2, y2]) => { g.moveTo(x1, y1); g.lineTo(x2, y2); });
    [[cx, cy - dh], [cx, cy + dh]].forEach(([x, y]) => { g.moveTo(x + b * .28, y); g.arc(x, y, b * .28, 0, Math.PI * 2); });
    // transom-style horizontals in the field
    [cy - dh - (cy - dh - b) / 2, cy + dh + (h - b - cy - dh) / 2].forEach(y => { g.moveTo(b, y); g.lineTo(w - b, y); });
  });
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const out = { map: mk(col, true), rough: mk(rgh), mask: mk(msk) };
  leadCache.set(key, out);
  return out;
}

/* ── Opening layouts per pattern (leaf coordinates, metres, origin bottom-left) ── */
function rect(x, y, w, h, kind = 'glass') { return { type: 'rect', x, y, w, h, kind }; }
function layoutFor(model) {
  const p = model.pattern, n = model.lites || 1;
  if (p === 'custom') return customParts(model.spec).ops;
  const iw = W - ST * 2, ix = ST;
  switch (p) {
    case 'full-lite': return [rect(ix + .03, BOT + .03, iw - .06, H - BOT - TOP - .06)];
    case 'full-lite-leadlight': return [rect(ix + .03, BOT + .03, iw - .06, H - BOT - TOP - .06, 'leadlight')];
    case 'narrow-lite': return [rect(W / 2 - .085, BOT + .06, .17, H - BOT - TOP - .12)];
    case 'offset-lite': return [rect(ix + .035, BOT + .06, .15, H - BOT - TOP - .12)];
    case 'vertical-lites': {
      const gap = n >= 5 ? .045 : n === 4 ? .06 : .08, lw = (iw - .06 - gap * (n - 1)) / n, y0 = .36, h = H - y0 - .3;
      return Array.from({ length: n }, (_, i) => rect(ix + .03 + i * (lw + gap), y0, lw, h));
    }
    case 'horizontal-lites': {
      const y0 = BOT + .08, y1 = H - TOP - .08, span = y1 - y0;
      const lh = model.size === 'slot' ? .032 : model.size === 'broad' ? span / n * .72 : span / n * .6;
      const step = (span - lh) / (n - 1);
      return Array.from({ length: n }, (_, i) => rect(ix + .035, y0 + i * step, iw - .07, lh));
    }
    case 'square-lites': {
      const s = .24, gap = .1, total = n * s + (n - 1) * gap, y0 = (H - total) / 2 + .05;
      return Array.from({ length: n }, (_, i) => rect(W / 2 - s / 2, y0 + i * (s + gap), s, s));
    }
    case 'wave-lites': {
      const y0 = BOT + .12, span = H - TOP - .12 - y0, bh = span / n * .55, step = (span - bh) / (n - 1);
      return Array.from({ length: n }, (_, i) => ({ type: 'wave', x: ix + .035, y: y0 + i * step, w: iw - .07, h: bh, amp: .045, kind: 'glass' }));
    }
    case 'vertical-wave': return [{ type: 'vwave', x: W / 2 - .09, y: BOT + .07, w: .18, h: H - BOT - TOP - .14, amp: .06, kind: 'glass' }];
    case 'leadlight-oval': return [{ type: 'oval', cx: W / 2, cy: 1.36, rx: .19, ry: .33, kind: 'leadlight' }, rect(ix + .035, .32, iw - .07, .6, 'panel')];
    case 'raised-panel-toplite': {
      const pw = (iw - .1) / 2;
      return [rect(ix + .03, H - TOP - .37, iw - .06, .34, 'leadlight'),
        rect(ix + .03, 1.0, pw, .48, 'panel'), rect(ix + .07 + pw, 1.0, pw, .48, 'panel'),
        rect(ix + .03, BOT + .05, pw, .66, 'panel'), rect(ix + .07 + pw, BOT + .05, pw, .66, 'panel')];
    }
    case 'four-panel': {
      const pw = (iw - .1) / 2;
      return [rect(ix + .03, 1.08, pw, .74, 'panel'), rect(ix + .07 + pw, 1.08, pw, .74, 'panel'),
        rect(ix + .03, BOT + .05, pw, .71, 'panel'), rect(ix + .07 + pw, BOT + .05, pw, .71, 'panel')];
    }
    case 'leadlight-sidelights': return [rect(ix + .03, BOT + .03, iw - .06, H - BOT - TOP - .06, 'leadlight')];
    case 'grooved-slot': return [rect(W - .27, .16, .07, H - .32)];
    case 'slatted-pull': return model.glassSlot ? [rect(W - .24, .16, .07, H - .32)] : [];
    case 'slanted-lites': {
      const lw = .06, tilt = .16, top = H - TOP - .12, bot = BOT + .12, x0 = ix + .08, gap = (iw - .16 - lw - tilt * .5) / (n - 1);
      return Array.from({ length: n }, (_, i) => {
        const x = x0 + i * gap, y0 = bot + (i % 2) * .12, y1 = top - ((i + 1) % 2) * .12;
        return { type: 'poly', kind: 'glass', pts: [[x, y0], [x + lw, y0], [x + lw + tilt * (y1 - y0) / (top - bot) * .5, y1], [x + tilt * (y1 - y0) / (top - bot) * .5, y1]] };
      });
    }
    default: return [rect(ix + .03, BOT + .03, iw - .06, H - BOT - TOP - .06)];
  }
}
/* ── Custom designs: spec + CAD-style blocks → openings, surface work, hardware ── */
const clampN = (v, a, b, d) => { v = +v; return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d; };
const CELL_KINDS = ['panel', 'flat', 'glass', 'lead', 'solid'];
const FEATURES = ['none', 'slot', 'twin-slot', 'oval', 'circle', 'arch', 'diamond', 'squares', 'slanted', 'waves', 'vlites', 'hlites'];
const FILL = { glass: 'glass', lead: 'leadlight', panel: 'panel', flat: 'flat' };
const GLASSY = ['glass', 'lead'], ALLFILL = ['glass', 'lead', 'panel', 'flat'];

/* The block library. Sizes in mm; x/y of a placed block = its bottom-left corner, measured from the
   bottom-left of the leaf as seen from OUTSIDE (the engine mirrors it for right-hand doors). */
export const BLOCKS = {
  rect:        { cat: 'Openings', label: 'Rectangle',          w: 300, h: 500,  fills: ALLFILL },
  rounded:     { cat: 'Openings', label: 'Rounded rectangle',  w: 300, h: 500,  fills: ALLFILL },
  slot:        { cat: 'Openings', label: 'Slot',               w: 80,  h: 1500, fills: GLASSY },
  circle:      { cat: 'Openings', label: 'Circle',             w: 340, h: 340,  fills: ALLFILL, square: true },
  oval:        { cat: 'Openings', label: 'Oval',               w: 360, h: 620,  fills: ALLFILL },
  arch:        { cat: 'Openings', label: 'Round arch',         w: 420, h: 760,  fills: ALLFILL },
  gothic:      { cat: 'Openings', label: 'Gothic arch',        w: 400, h: 760,  fills: ALLFILL },
  diamond:     { cat: 'Openings', label: 'Diamond',            w: 300, h: 520,  fills: ALLFILL },
  hexagon:     { cat: 'Openings', label: 'Hexagon',            w: 340, h: 300,  fills: ALLFILL },
  octagon:     { cat: 'Openings', label: 'Octagon',            w: 340, h: 340,  fills: ALLFILL, square: true },
  triangle:    { cat: 'Openings', label: 'Triangle',           w: 360, h: 300,  fills: ALLFILL },
  quatrefoil:  { cat: 'Openings', label: 'Quatrefoil',         w: 360, h: 360,  fills: ALLFILL, square: true },
  wave:        { cat: 'Openings', label: 'Wave band',          w: 560, h: 120,  fills: GLASSY },
  'groove-h':  { cat: 'Surface',  label: 'Groove, horizontal', w: 600, h: 4 },
  'groove-v':  { cat: 'Surface',  label: 'Groove, vertical',   w: 4,   h: 1500 },
  routed:      { cat: 'Surface',  label: 'Routed outline',     w: 400, h: 600 },
  'inlay-h':   { cat: 'Surface',  label: 'Metal inlay, horizontal', w: 600, h: 8 },
  'inlay-v':   { cat: 'Surface',  label: 'Metal inlay, vertical',   w: 8,   h: 1500 },
  lever:       { cat: 'Hardware', label: 'Lever handle',       w: 160, h: 60 },
  knob:        { cat: 'Hardware', label: 'Knob',               w: 60,  h: 60 },
  pull:        { cat: 'Hardware', label: 'Pull handle',        w: 40,  h: 1200 },
  knocker:     { cat: 'Hardware', label: 'Door knocker',       w: 120, h: 170 },
  number:      { cat: 'Hardware', label: 'House number',       w: 220, h: 110, text: '12' },
  peephole:    { cat: 'Hardware', label: 'Peephole',           w: 30,  h: 30 },
  letterslot:  { cat: 'Hardware', label: 'Letter slot',        w: 300, h: 75 },
  kickplate:   { cat: 'Hardware', label: 'Kick plate',         w: 760, h: 220 },
  pushplate:   { cat: 'Hardware', label: 'Push plate',         w: 100, h: 350 },
};

export const DEFAULT_SPEC = {
  build: 'frame', stile: 115, topRail: 130, bottomRail: 210,
  grid: { cols: 2, rows: [1, 1.2], cells: ['panel', 'panel', 'panel', 'panel'], mullion: 70 },
  feature: { type: 'none', count: 3, x: 0, size: .6, kind: 'glass' },
  grooves: { dir: 'none', count: 0 },
  slats: { count: 17, gap: 8 },
  blocks: [],
};

export function normaliseSpec(s = {}) {
  const d = DEFAULT_SPEC, g = { ...d.grid, ...(s.grid || {}) }, f = { ...d.feature, ...(s.feature || {}) };
  const build = ['frame', 'flush', 'slats', 'boards'].includes(s.build) ? s.build : d.build;
  const cols = clampN(g.cols, 1, 3, 2) | 0;
  const rows = (Array.isArray(g.rows) && g.rows.length ? g.rows : d.grid.rows).slice(0, 6).map(r => clampN(r, .1, 5, 1));
  const cells = Array.from({ length: cols * rows.length }, (_, i) => CELL_KINDS.includes((g.cells || [])[i]) ? g.cells[i] : 'panel');
  const gd = s.grooves || {};
  return {
    build,
    stile: clampN(s.stile, 80, 160, d.stile), topRail: clampN(s.topRail, 90, 200, d.topRail), bottomRail: clampN(s.bottomRail, 150, 300, d.bottomRail),
    grid: { cols, rows, cells, mullion: clampN(g.mullion, 40, 120, d.grid.mullion) },
    feature: { type: FEATURES.includes(f.type) ? f.type : 'none', count: clampN(f.count, 1, 8, 3) | 0, x: clampN(f.x, -1, 1, 0), size: clampN(f.size, .2, 1, .6), kind: f.kind === 'lead' ? 'lead' : 'glass' },
    grooves: { dir: ['none', 'h', 'v', 'both'].includes(gd.dir) ? gd.dir : (build === 'boards' ? 'v' : 'none'), count: clampN(gd.count, 0, 12, build === 'boards' ? 6 : 0) | 0 },
    slats: { count: clampN(s.slats?.count, 8, 30, 17) | 0, gap: clampN(s.slats?.gap, 6, 20, 8) },
    blocks: (Array.isArray(s.blocks) ? s.blocks : []).filter(b => b && BLOCKS[b.type]).slice(0, 80).map(b => ({ ...b })),
  };
}

/* Starting points for "Design your own". Each is a full createDoor() option set (spec + materials). */
export const PRESETS = [
  { id: 'four-panel', name: 'Classic four panel', opts: { timber: 'merbau', hardware: 'black', spec: { build: 'frame', grid: { cols: 2, rows: [1, 1.2], cells: ['panel', 'panel', 'panel', 'panel'] } } } },
  { id: 'federation', name: 'Federation', opts: { timber: 'merbau', hardware: 'brass', glass: 'leadlight', handle: 'knob', extras: { knocker: true }, spec: { build: 'frame', grid: { cols: 2, rows: [1.1, .8, 1.1], cells: ['lead', 'lead', 'panel', 'panel', 'panel', 'panel'] } } } },
  { id: 'hamptons', name: 'Hamptons', opts: { paint: '#ece8df', finish: 'satin', hardware: 'brass', handle: 'knob', sidelights: 'both', sidelightGlass: 'clear', glass: 'clear', spec: { build: 'frame', stile: 100, grid: { cols: 2, rows: [1.4, 1], cells: ['glass', 'glass', 'flat', 'flat'] } } } },
  { id: 'modern-slot', name: 'Modern slot', opts: { timber: 'merbau', hardware: 'black', handle: 'pull', pullLength: 1200, size: [2340, 1000, 40], spec: { build: 'flush', grooves: { dir: 'h', count: 4 }, feature: { type: 'slot', x: .75, size: .3 } } } },
  { id: 'slatted', name: 'Horizontal slats', opts: { timber: 'merbau', hardware: 'brushed', handle: 'pull', size: [2340, 1000, 40], spec: { build: 'slats', slats: { count: 17, gap: 8 } } } },
  { id: 'coastal', name: 'Coastal boards', opts: { timber: 'white-oak', stain: '#e3dccf', hardware: 'brushed', finish: 'matte', extras: { number: '8' }, spec: { build: 'boards', grooves: { dir: 'v', count: 5 } } } },
  { id: 'charcoal', name: 'Charcoal statement', opts: { paint: '#2f3133', finish: 'matte', hardware: 'brass', handle: 'pull', pullLength: 1500, size: [2400, 1100, 50], spec: { build: 'flush', grooves: { dir: 'v', count: 3 } } } },
  { id: 'porthole', name: 'Porthole', opts: { paint: '#1f2b3d', hardware: 'chrome', extras: { number: '27' }, spec: { build: 'flush', feature: { type: 'circle', size: .55 } } } },
  { id: 'arched', name: 'Arched lite', opts: { timber: 'red-oak', hardware: 'bronze', glass: 'reeded', spec: { build: 'frame', feature: { type: 'arch', size: .7 } } } },
  { id: 'cottage', name: 'Cottage green', opts: { paint: '#2f4a3a', hardware: 'brass', handle: 'knob', extras: { knocker: true, letterSlot: true }, spec: { build: 'frame', grid: { cols: 3, rows: [1, 1.7], cells: ['glass', 'glass', 'glass', 'panel', 'panel', 'panel'] } } } },
];

function shapeOp(t, x, y, w, h, kind) {
  const P = [], cx = x + w / 2, cy = y + h / 2;
  switch (t) {
    case 'rect': case 'slot': return rect(x, y, w, h, kind);
    case 'circle': case 'oval': return { type: 'oval', cx, cy, rx: w / 2, ry: h / 2, kind };
    case 'wave': return { type: 'wave', x, y, w, h, amp: Math.min(.045, h * .4), kind };
    case 'rounded': {
      const r = Math.min(w, h) * .2;
      const arc = (ax, ay, a0) => { for (let k = 0; k <= 6; k++) { const a = a0 + k / 6 * Math.PI / 2; P.push([ax + r * Math.cos(a), ay + r * Math.sin(a)]); } };
      arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + h - r, 0); arc(x + r, y + h - r, Math.PI / 2); arc(x + r, y + r, Math.PI); break;
    }
    case 'arch': {
      const r = w / 2, ys = Math.max(y, y + h - r), k = Math.min(1, h / r);
      P.push([x, y], [x + w, y], [x + w, ys]);
      for (let i = 1; i < 28; i++) { const a = i / 28 * Math.PI; P.push([cx + r * Math.cos(a), ys + r * Math.sin(a) * k]); }
      P.push([x, ys]); break;
    }
    case 'gothic': {
      const ys = Math.max(y, y + h - .866 * w), k = Math.min(1, (h) / (.866 * w));
      P.push([x, y], [x + w, y], [x + w, ys]);
      for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 3; P.push([x + w * Math.cos(a), ys + w * Math.sin(a) * k]); }
      for (let i = 1; i < 12; i++) { const a = 2 * Math.PI / 3 + i / 12 * Math.PI / 3; P.push([x + w + w * Math.cos(a), ys + w * Math.sin(a) * k]); }
      P.push([x, ys]); break;
    }
    case 'diamond': P.push([cx, y], [x + w, cy], [cx, y + h], [x, cy]); break;
    case 'triangle': P.push([x, y], [x + w, y], [cx, y + h]); break;
    case 'hexagon': for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; P.push([cx + w / 2 * Math.cos(a), cy + h / 2 * Math.sin(a)]); } break;
    case 'octagon': { const s = 1 / Math.cos(Math.PI / 8); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i / 8 * Math.PI * 2; P.push([cx + w / 2 * s * Math.cos(a), cy + h / 2 * s * Math.sin(a)]); } break; }
    case 'quatrefoil': for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2, rr = .58 + .42 * Math.abs(Math.cos(2 * a)); P.push([cx + w / 2 * rr * Math.cos(a), cy + h / 2 * rr * Math.sin(a)]); } break;
    default: return rect(x, y, w, h, kind);
  }
  return { type: 'poly', kind, pts: P };
}

function featureOps(f, Z) {
  const zw = Z.x1 - Z.x0, zh = Z.y1 - Z.y0, n = f.count, s = f.size, kind = f.kind === 'lead' ? 'leadlight' : 'glass';
  const place = w => Z.x0 + (zw - w) * (f.x + 1) / 2;
  const out = [];
  switch (f.type) {
    case 'slot': { const w = .05 + .1 * s; out.push(rect(place(w), Z.y0 + .02, w, zh - .04, kind)); break; }
    case 'twin-slot': { const w = .04 + .06 * s, g = .06, x = place(2 * w + g); out.push(rect(x, Z.y0 + .02, w, zh - .04, kind), rect(x + w + g, Z.y0 + .02, w, zh - .04, kind)); break; }
    case 'oval': case 'circle': {
      const rx = Math.min(zw / 2 - .02, .1 + .16 * s), ry = f.type === 'oval' ? Math.min(rx * 1.7, zh * .45) : rx, x = place(rx * 2);
      out.push({ type: 'oval', cx: x + rx, cy: Math.min(Z.y1 - ry - .04, Z.y0 + zh * .66), rx, ry, kind }); break;
    }
    case 'arch': { const w = Math.min(zw - .04, .22 + .4 * s), h = Math.min(zh * .62, w * 1.6 + .25); out.push(shapeOp('arch', place(w), Z.y1 - .04 - h, w, h, kind)); break; }
    case 'diamond': { const w = Math.min(zw - .04, .16 + .3 * s), h = Math.min(zh * .5, w * 1.8); out.push(shapeOp('diamond', place(w), Z.y0 + zh * .62 - h / 2, w, h, kind)); break; }
    case 'squares': {
      let sq = Math.min(zw - .04, .12 + .14 * s), gap = sq * .45; const tot = n * sq + (n - 1) * gap;
      if (tot > zh - .06) { const k = (zh - .06) / tot; sq *= k; gap *= k; }
      const x = place(sq), y0 = Z.y0 + (zh - (n * sq + (n - 1) * gap)) / 2;
      for (let i = 0; i < n; i++) out.push(rect(x, y0 + i * (sq + gap), sq, sq, kind)); break;
    }
    case 'vlites': {
      const gap = .05, lw = Math.max(.03, ((zw - .04) * s - gap * (n - 1)) / n), tw = n * lw + (n - 1) * gap, x = place(Math.min(tw, zw - .04));
      for (let i = 0; i < n; i++) out.push(rect(x + i * (lw + gap), Z.y0 + zh * .12, lw, zh * .76, kind)); break;
    }
    case 'hlites': {
      const span = zh - .06, lh = Math.max(.03, span / n * (.2 + .45 * s)), step = n > 1 ? (span - lh) / (n - 1) : 0, w = Math.max(.1, (zw - .04) * Math.max(.35, s)), x = place(w);
      for (let i = 0; i < n; i++) out.push(rect(x, Z.y0 + .03 + (n > 1 ? i * step : (span - lh) / 2), w, lh, kind)); break;
    }
    case 'waves': {
      const span = zh - .12, bh = span / n * (.3 + .3 * s), step = n > 1 ? (span - bh) / (n - 1) : 0;
      for (let i = 0; i < n; i++) out.push({ type: 'wave', x: Z.x0 + .02, y: Z.y0 + .06 + (n > 1 ? i * step : (span - bh) / 2), w: zw - .04, h: bh, amp: Math.min(.045, bh * .45), kind }); break;
    }
    case 'slanted': {
      const lw = .04 + .04 * s, tilt = .16, top = Z.y1 - .04, bot = Z.y0 + .04, x0 = Z.x0 + .03, room = zw - .06 - lw - tilt * .5, gap = n > 1 ? room / (n - 1) : 0;
      for (let i = 0; i < n; i++) {
        const x = x0 + (n > 1 ? i * gap : room / 2), y0 = bot + (i % 2) * .12, y1 = top - ((i + 1) % 2) * .12, k = (y1 - y0) / (top - bot) * .5 * tilt;
        out.push({ type: 'poly', kind, pts: [[x, y0], [x + lw, y0], [x + lw + k, y1], [x + k, y1]] });
      }
      break;
    }
  }
  return out;
}

function gridOps(g, Z) {
  const mull = g.mullion / 1000, cols = g.cols, rows = g.rows, sum = rows.reduce((a, b) => a + b, 0);
  const cw = (Z.x1 - Z.x0 - mull * (cols - 1)) / cols, usable = (Z.y1 - Z.y0) - mull * (rows.length - 1);
  const out = []; let y = Z.y1;
  rows.forEach((rr, ri) => {
    const h = usable * rr / sum; y -= h;
    for (let c = 0; c < cols; c++) { const cell = g.cells[ri * cols + c]; if (cell !== 'solid') out.push(rect(Z.x0 + c * (cw + mull), y, cw, h, FILL[cell])); }
    y -= mull;
  });
  return out;
}

function mirrorOp(op) {
  if (op.type === 'oval') return { ...op, cx: W - op.cx };
  if (op.type === 'poly') return { ...op, pts: op.pts.map(([x, y]) => [W - x, y]).reverse() };
  return { ...op, x: W - op.x - op.w };
}
function zoneFor(build) {
  return build === 'frame' ? { x0: ST + .02, y0: BOT + .02, x1: W - ST - .02, y1: H - TOP - .02 }
    : build === 'slats' ? { x0: .07, y0: .1, x1: W - .15, y1: H - .1 }
    : { x0: .07, y0: .1, x1: W - .07, y1: H - .1 };
}

/* Everything a custom leaf needs, in leaf coordinates (metres, mirrored for right-hand doors). */
function customParts(sp) {
  const Z = zoneFor(sp.build);
  let ops = sp.feature.type !== 'none' ? featureOps(sp.feature, Z) : sp.build === 'frame' ? gridOps(sp.grid, Z) : [];
  const grooves = [], inlays = [], routed = [], hw = [], warnings = [];
  sp.blocks.forEach((b, i) => {
    const def = BLOCKS[b.type];
    const w = clampN(b.w, 4, 3000, def.w) / 1000, h = clampN(b.h, 4, 3000, def.h) / 1000;
    const x = clampN(b.x, -500, 3000, 0) / 1000, y = clampN(b.y, -500, 3000, 0) / 1000;
    const m = { ...b, x, y, w, h, i };
    if (def.cat === 'Openings') { const fill = def.fills.includes(b.fill) ? b.fill : def.fills[0]; ops.push({ ...shapeOp(b.type, x, y, w, h, FILL[fill]), block: i }); }
    else if (def.cat === 'Surface') (b.type.startsWith('groove') ? grooves : b.type.startsWith('inlay') ? inlays : routed).push(m);
    else hw.push(m);
  });
  // openings must sit inside the face and must not touch each other (clean holes for triangulation)
  const kept = [];
  ops.forEach(op => {
    const b = bounds(op), e = 1e-6;
    const inside = b.x >= Z.x0 - e && b.y >= Z.y0 - e && b.x + b.w <= Z.x1 + e && b.y + b.h <= Z.y1 + e;
    const clash = kept.some(k => { const c = bounds(k); return b.x < c.x + c.w + .02 && c.x < b.x + b.w + .02 && b.y < c.y + c.h + .02 && c.y < b.y + b.h + .02; });
    const fits = sp.build !== 'slats' || op.type === 'rect';
    if (inside && !clash && fits) kept.push(op);
    else warnings.push({ block: op.block ?? null, reason: !inside ? 'outside the door face' : clash ? 'overlaps another opening' : 'slatted doors take rectangular openings only' });
  });
  const flip = HAND === 'right', mb = m => flip ? { ...m, x: W - m.x - m.w } : m;
  return {
    ops: flip ? kept.map(mirrorOp) : kept, grooves: grooves.map(mb), inlays: inlays.map(mb), routed: routed.map(mb), hw: hw.map(mb),
    zone: flip ? { ...Z, x0: W - Z.x1, x1: W - Z.x0 } : Z, warnings,
  };
}

function insetOp(o, d) {
  if (o.type === 'oval') return { ...o, rx: o.rx - d, ry: o.ry - d };
  if (o.type === 'poly') {
    const c = o.pts.reduce((a, p) => [a[0] + p[0] / o.pts.length, a[1] + p[1] / o.pts.length], [0, 0]);
    return { ...o, pts: o.pts.map(([x, y]) => { const dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy); const k = Math.max(0, (l - d * 1.6) / l); return [c[0] + dx * k, c[1] + dy * k]; }) };
  }
  return { ...o, x: o.x + d, y: o.y + d, w: o.w - 2 * d, h: o.h - 2 * d };
}
function openingPath(o, path) {
  if (o.type === 'rect') { path.moveTo(o.x, o.y); path.lineTo(o.x + o.w, o.y); path.lineTo(o.x + o.w, o.y + o.h); path.lineTo(o.x, o.y + o.h); path.closePath(); }
  else if (o.type === 'oval') { path.absellipse(o.cx, o.cy, o.rx, o.ry, 0, Math.PI * 2, false); }
  else if (o.type === 'poly') { o.pts.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); path.closePath(); }
  else if (o.type === 'wave') {
    const steps = 28, ph = x => Math.sin((x - W * .5) / .53 * Math.PI * 2) * o.amp;
    path.moveTo(o.x, o.y + ph(o.x));
    for (let i = 1; i <= steps; i++) { const x = o.x + o.w * i / steps; path.lineTo(x, o.y + ph(x)); }
    for (let i = steps; i >= 0; i--) { const x = o.x + o.w * i / steps; path.lineTo(x, o.y + o.h + ph(x)); }
    path.closePath();
  } else if (o.type === 'vwave') {
    const steps = 48, ph = y => Math.sin((y - BOT) / 1.6 * Math.PI * 3) * o.amp;
    path.moveTo(o.x + ph(o.y), o.y);
    for (let i = 1; i <= steps; i++) { const y = o.y + o.h * i / steps; path.lineTo(o.x + ph(y), y); }
    for (let i = steps; i >= 0; i--) { const y = o.y + o.h * i / steps; path.lineTo(o.x + o.w + ph(y), y); }
    path.closePath();
  }
  return path;
}
function bounds(op) {
  if (op.type === 'poly') { const xs = op.pts.map(p => p[0]), ys = op.pts.map(p => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; }
  if (op.type === 'oval') return { x: op.cx - op.rx, y: op.cy - op.ry, w: op.rx * 2, h: op.ry * 2 };
  const a = op.amp || 0;
  return op.type === 'vwave' ? { x: op.x - a, y: op.y, w: op.w + 2 * a, h: op.h } : { x: op.x, y: op.y - a, w: op.w, h: op.h + 2 * a };
}
function normaliseUV(geo, bx) {
  const uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) - bx.x) / bx.w, (pos.getY(i) - bx.y) / bx.h);
}

/* ── Hardware ──────────────────────────────────────────────────── */
let brushTex = null;
function brushedRoughness() {
  if (brushTex) return brushTex;
  const c = canvas(512, 64), g = c.getContext('2d'), r = rng(42);
  g.fillStyle = '#909090'; g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 900; i++) { const v = 110 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.fillRect(r() * 512, r() * 64, 30 + r() * 200, 1); }
  brushTex = new THREE.CanvasTexture(c); brushTex.wrapS = brushTex.wrapT = THREE.RepeatWrapping;
  return brushTex;
}
function metalMaterial(o) {
  const hw = OPTIONS.hardware.find(x => x.id === o.hardware) || OPTIONS.hardware[0];
  return new THREE.MeshPhysicalMaterial({
    color: hw.color, metalness: hw.metalness, roughness: hw.roughness,
    roughnessMap: ['black', 'chrome'].includes(hw.id) ? null : brushedRoughness(),
    clearcoat: hw.id === 'black' ? 0 : .25, clearcoatRoughness: .3,
  });
}
function lathe(profile, segs = 48) { const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs); g.rotateX(Math.PI / 2); return g; }
const darkMat = () => new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .6 });
const ROSE = [[0, 0], [.026, 0], [.026, .006], [.025, .0075], [.019, .009], [.011, .0095], [0, .0095]];
const DEAD = [[0, 0], [.021, 0], [.021, .006], [.0195, .008], [0, .009]];
const KNOB = [[0, 0], [.028, 0], [.028, .006], [.02, .009], [.009, .013], [.008, .03], [.016, .036], [.026, .048], [.029, .06], [.025, .072], [.014, .079], [0, .081]];
function addMesh(leaf, geos, g, mat, x, y, z, { back = false, shadow = true } = {}) {
  geos.push(g); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); if (back) m.rotation.y = Math.PI; m.castShadow = shadow; leaf.add(m); return m;
}
function addLever(leaf, metal, geos, hx, hy) {
  [1, -1].forEach(side => {
    addMesh(leaf, geos, lathe(ROSE), metal, hx, hy, side * T / 2, { back: side < 0 });
    // lever: neck out from the rose, then the 19 mm handle with a return toward the door
    const pts = [[0, 0, .008], [0, 0, .04], [-.012, 0, .056], [-.06, 0, .06], [-.11, 0, .058], [-.128, 0, .046]]
      .map(([x, y, z]) => new THREE.Vector3(hx + x, hy + y, side * (T / 2 + z)));
    addMesh(leaf, geos, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .25), 64, .0095, 20, false), metal, 0, 0, 0);
    const end = pts[pts.length - 1]; addMesh(leaf, geos, new THREE.SphereGeometry(.0095, 20, 12), metal, end.x, end.y, end.z, { shadow: false });
  });
}
function addKnob(leaf, metal, geos, hx, hy) { [1, -1].forEach(side => addMesh(leaf, geos, lathe(KNOB, 40), metal, hx, hy, side * T / 2, { back: side < 0 })); }
function addDeadbolt(leaf, metal, geos, hx, by) {
  const dark = darkMat();
  [1, -1].forEach(side => {
    const zf = side * T / 2;
    addMesh(leaf, geos, lathe(DEAD), metal, hx, by, zf, { back: side < 0 });
    if (side > 0) { // keyway on the outside face
      addMesh(leaf, geos, new THREE.BoxGeometry(.0028, .013, .002), dark, hx, by - .001, zf + .0095, { shadow: false });
      const kh = new THREE.CylinderGeometry(.0026, .0026, .002, 16); kh.rotateX(Math.PI / 2);
      addMesh(leaf, geos, kh, dark, hx, by + .006, zf + .0095, { shadow: false });
    } else addMesh(leaf, geos, new RoundedBoxGeometry(.008, .03, .012, 2, .003), metal, hx, by, zf - .015); // thumb turn inside
  });
}
function addFaceplates(leaf, metal, geos, ys) { ys.forEach(y => addMesh(leaf, geos, new THREE.BoxGeometry(.0016, .057, .024), metal, W + .0008, y, 0, { shadow: false })); }
function addHinges(leaf, metal, geos) {
  // butt hinges: leaf + five knuckles, 100 mm, on the hinge edge (knuckles on the +Z face edge)
  [.23, H / 2 + .12, H - .23].forEach(y => {
    addMesh(leaf, geos, new THREE.BoxGeometry(.0025, .1, .03), metal, -.0012, y, T / 2 - .017, { shadow: false });
    for (let k = 0; k < 5; k++) addMesh(leaf, geos, new THREE.CylinderGeometry(.0062, .0062, .0188, 20), metal, -.0012, y - .04 + k * .02, T / 2 + .002);
  });
}
/* Long pull handle on stand-offs (+ square lock below when there is room), both faces. */
function addPullHandle(leaf, o, geos, { x = W - .072, len = Math.min(1.2, H * .52), yc, lock = true } = {}) {
  const steel = o.hwGiven ? metalMaterial(o) : new THREE.MeshPhysicalMaterial({ color: 0xc9cac8, metalness: 1, roughness: .28, roughnessMap: brushedRoughness(), clearcoat: .2 });
  yc = yc ?? Math.min(1.05 + len / 2 - .1, H - .1 - len / 2);
  const r = .016, off = .065, ly = yc - len / 2 - .12;
  [1, -1].forEach(side => {
    const z = side * (T / 2 + off);
    addMesh(leaf, geos, new THREE.CylinderGeometry(r, r, len, 32), steel, x, yc, z);
    [len / 2 - Math.min(.12, len * .15), -len / 2 + Math.min(.12, len * .15)].forEach(dy => {
      const so = new THREE.CylinderGeometry(.0095, .0095, off, 20); so.rotateX(Math.PI / 2);
      addMesh(leaf, geos, so, steel, x, yc + dy, side * (T / 2 + off / 2));
    });
    [len / 2, -len / 2].forEach(dy => { const c = addMesh(leaf, geos, new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), steel, x, yc + dy, z, { shadow: false }); if (dy < 0) c.rotation.x = Math.PI; });
    if (lock && ly > .2) {
      addMesh(leaf, geos, new RoundedBoxGeometry(.05, .05, .008, 2, .003), steel, x, ly, side * (T / 2 + .004), { shadow: false });
      if (side > 0) addMesh(leaf, geos, new THREE.BoxGeometry(.003, .014, .002), darkMat(), x, ly, T / 2 + .0085, { shadow: false });
    }
  });
}
function numberPlate(leaf, geos, metal, text, b) {
  const c = canvas(512, 256), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 230; const font = () => `500 ${fs}px "Cormorant Garamond", Georgia, serif`; g.font = font();
  while (g.measureText(text).width > 490 && fs > 40) { fs -= 10; g.font = font(); }
  g.fillText(String(text).slice(0, 6), 256, 140);
  const t = new THREE.CanvasTexture(c); if (HAND === 'right') { t.repeat.x = -1; t.offset.x = 1; }
  const mat = metal.clone(); mat.alphaMap = t; mat.alphaTest = .5;
  addMesh(leaf, geos, new THREE.PlaneGeometry(b.w, b.h), mat, b.x + b.w / 2, b.y + b.h / 2, T / 2 + .004, { shadow: false });
}
/* ── Locks & extra handle styles ── */
function addBackplate(leaf, metal, geos, x, yc, h) {
  [1, -1].forEach(side => addMesh(leaf, geos, new RoundedBoxGeometry(.046, h, .007, 2, .0025), metal, x, yc, side * (T / 2 + .0035), { shadow: false }));
}
function addCylinder(leaf, metal, geos, x, y) { // euro cylinder escutcheon, keyway outside, thumb-turn inside
  const dark = darkMat();
  [1, -1].forEach(side => {
    const zf = side * (T / 2 + (side > 0 ? .007 : .007));
    addMesh(leaf, geos, lathe([[0, 0], [.012, 0], [.012, .003], [.009, .0045], [0, .005]], 32), metal, x, y, zf, { back: side < 0, shadow: false });
    if (side > 0) {
      addMesh(leaf, geos, new THREE.BoxGeometry(.0026, .012, .002), dark, x, y - .0015, zf + .0052, { shadow: false });
      const kh = new THREE.CylinderGeometry(.0024, .0024, .002, 14); kh.rotateX(Math.PI / 2); addMesh(leaf, geos, kh, dark, x, y + .005, zf + .0052, { shadow: false });
    } else addMesh(leaf, geos, new RoundedBoxGeometry(.007, .026, .011, 2, .0025), metal, x, y, zf - .009);
  });
}
let keypadTex = null;
function keypadTexture() {
  if (keypadTex) return keypadTex;
  const c = canvas(128, 512), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 512);
  g.font = '600 30px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  '123456789*0#'.split('').forEach((k, i) => { const x = 28 + (i % 3) * 36, y = 92 + Math.floor(i / 3) * 52; g.fillStyle = 'rgba(150,205,255,.9)'; g.fillText(k, x, y); });
  g.strokeStyle = 'rgba(150,205,255,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(64, 345, 26, 0, Math.PI * 2); g.stroke(); // fingerprint reader ring
  for (let r = 6; r < 22; r += 5) { g.beginPath(); g.arc(64, 345, r, Math.PI * .15, Math.PI * 1.85); g.lineWidth = 1.6; g.stroke(); }
  g.fillStyle = 'rgba(120,255,170,.95)'; g.beginPath(); g.arc(64, 430, 5, 0, Math.PI * 2); g.fill(); // status LED
  keypadTex = new THREE.CanvasTexture(c); keypadTex.colorSpace = THREE.SRGBColorSpace;
  return keypadTex;
}
function addKeypad(leaf, metal, geos, x, y) {
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: .08, metalness: .2, clearcoat: 1, clearcoatRoughness: .04 });
  addMesh(leaf, geos, new RoundedBoxGeometry(.068, .25, .02, 3, .006), glass, x, y, T / 2 + .01);
  const face = new THREE.MeshBasicMaterial({ map: keypadTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  addMesh(leaf, geos, new THREE.PlaneGeometry(.058, .232), face, x, y, T / 2 + .0202, { shadow: false });
  addMesh(leaf, geos, new RoundedBoxGeometry(.07, .22, .03, 3, .006), metal, x, y, -T / 2 - .015); // inside unit (batteries + turn)
  addMesh(leaf, geos, new RoundedBoxGeometry(.012, .04, .014, 2, .003), metal, x, y - .03, -T / 2 - .037);
}
function addEdgePlate(leaf, metal, geos, y0, y1, bolts) { // multipoint: one long faceplate, three hook bolts
  addMesh(leaf, geos, new THREE.BoxGeometry(.0016, y1 - y0, .02), metal, W + .0008, (y0 + y1) / 2, 0, { shadow: false });
  bolts.forEach(y => addMesh(leaf, geos, new RoundedBoxGeometry(.004, .03, .009, 1, .0015), darkMat(), W + .0018, y, 0, { shadow: false }));
}
function addDPull(leaf, metal, geos, x, yc, len = .32) {
  [1, -1].forEach(side => {
    const z0 = side * T / 2, d = .055, r = .028;
    const pts = [[0, -len / 2, 0], [0, -len / 2, d - r], [0, -len / 2 + r * .3, d - r * .3], [0, -len / 2 + r, d], [0, len / 2 - r, d], [0, len / 2 - r * .3, d - r * .3], [0, len / 2, d - r], [0, len / 2, 0]]
      .map(([px, py, pz]) => new THREE.Vector3(x + px, yc + py, z0 + side * pz));
    addMesh(leaf, geos, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1), 80, .0105, 20, false), metal, 0, 0, 0);
    [len / 2, -len / 2].forEach(dy => addMesh(leaf, geos, lathe([[0, 0], [.016, 0], [.016, .004], [0, .005]], 28), metal, x, yc + dy, z0, { back: side < 0, shadow: false }));
  });
}
function addFlushPull(leaf, metal, geos, x, yc) {
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: .55 });
  [1, -1].forEach(side => {
    const z0 = side * T / 2;
    addMesh(leaf, geos, new RoundedBoxGeometry(.05, .22, .003, 2, .0012), metal, x, yc, z0 + side * .0015, { shadow: false });
    addMesh(leaf, geos, new RoundedBoxGeometry(.034, .2, .0014, 2, .0006), dark, x, yc, z0 + side * .0032, { shadow: false });
  });
}
/* The lock for a lever/knob set, at the handle (hx) — or for pull styles, at (lx, ly). */
function addLock(leaf, o, metal, geos, { x, hy, by, handle }) {
  switch (o.lock) {
    case 'none': addFaceplates(leaf, metal, geos, [hy]); break;
    case 'mortice': addBackplate(leaf, metal, geos, x, hy - .045, .25); addCylinder(leaf, metal, geos, x, hy - .085); addFaceplates(leaf, metal, geos, []);
      addMesh(leaf, geos, new THREE.BoxGeometry(.0016, .235, .022), metal, W + .0008, hy - .04, 0, { shadow: false }); break;
    case 'multipoint': addBackplate(leaf, metal, geos, x, hy - .045, .25); addCylinder(leaf, metal, geos, x, hy - .085);
      addEdgePlate(leaf, metal, geos, .22, Math.min(H - .2, 1.95), [.32, hy, Math.min(H - .3, 1.85)]); break;
    case 'smart': addKeypad(leaf, metal, geos, x, by + .03); addFaceplates(leaf, metal, geos, handle === 'none' ? [by] : [hy, by]); break;
    default: addDeadbolt(leaf, metal, geos, x, by); addFaceplates(leaf, metal, geos, handle === 'none' ? [by] : [hy, by]);
  }
}
function addChain(leaf, metal, geos) { // inside face, lock side: slide track on the leaf, chain hanging to the frame keeper
  const x = W - .12, y = 1.52, z = -T / 2 - .004;
  addMesh(leaf, geos, new RoundedBoxGeometry(.11, .022, .006, 2, .002), metal, x, y, z, { shadow: false });
  for (let k = 0; k < 7; k++) { const t = new THREE.TorusGeometry(.0055, .0016, 8, 16); const m = addMesh(leaf, geos, t, metal, x + .04 + k * .0085, y - .012 - Math.sin(k / 6 * Math.PI) * .03, z - .006); m.rotation.y = k % 2 ? Math.PI / 2 : 0; }
}
function addSecurity(leaf, o, metal, geos) {
  const sec = o.security || {};
  if (sec.chain) addChain(leaf, metal, geos);
  if (sec.hingeBolts) [.6, H - .6].forEach(y => { const g = new THREE.CylinderGeometry(.006, .006, .016, 16); g.rotateZ(Math.PI / 2); addMesh(leaf, geos, g, metal, -.008, y, 0, { shadow: false }); });
  if (sec.seal) {
    const alu = new THREE.MeshPhysicalMaterial({ color: 0x8f918f, metalness: 1, roughness: .4, roughnessMap: brushedRoughness() });
    addMesh(leaf, geos, new RoundedBoxGeometry(W - .02, .034, .009, 2, .002), alu, W / 2, .02, -T / 2 - .0045);
    addMesh(leaf, geos, new THREE.BoxGeometry(W - .03, .006, .012), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: .8 }), W / 2, .002, -T / 2 - .004, { shadow: false });
  }
}
/* Perforated aluminium security screen door, hung outside the frame (same hand as the door). */
let perfTex = null;
function perforation() {
  if (perfTex) return perfTex;
  const c = canvas(64, 64), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#000';
  [[16, 16], [48, 16], [0, 48], [32, 48], [64, 48]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 8.5, 0, Math.PI * 2); g.fill(); });
  perfTex = new THREE.CanvasTexture(c); perfTex.wrapS = perfTex.wrapT = THREE.RepeatWrapping; perfTex.anisotropy = 8;
  return perfTex;
}
function buildScreen(o, geos, c) {
  const g = new THREE.Group(); g.name = 'securityScreen';
  const hw = OPTIONS.hardware.find(x => x.id === o.hardware) || OPTIONS.hardware[0];
  const coat = new THREE.MeshPhysicalMaterial({ color: hw.id === 'white' ? 0xd9d7d2 : 0x34373a, metalness: .5, roughness: .48, clearcoat: .25 }); // powder-coat: charcoal, or white
  const fw = .04, z = .062, x0 = c.x0 - .02, w = W + .04, h = H + .02;
  [[x0 + fw / 2, h / 2, fw, h], [x0 + w - fw / 2, h / 2, fw, h], [x0 + w / 2, h - fw / 2, w, fw], [x0 + w / 2, fw / 2 + .01, w, fw + .02], [x0 + w / 2, h * .48, w, .03]].forEach(([x, y, bw, bh]) => {
    const b = new RoundedBoxGeometry(bw, bh, .028, 2, .003); geos.push(b); const m = new THREE.Mesh(b, coat); m.position.set(x, y, z); m.castShadow = true; g.add(m);
  });
  const mt = perforation().clone(); mt.needsUpdate = true; mt.source = perforation().source; mt.repeat.set((w - 2 * fw) / .0042, (h - 2 * fw) / .0042);
  const mesh = new THREE.MeshPhysicalMaterial({ color: coat.color, metalness: .55, roughness: .42, alphaMap: mt, transparent: true, opacity: .96, side: THREE.DoubleSide, depthWrite: false });
  const pg = new THREE.PlaneGeometry(w - 2 * fw, h - 2 * fw); geos.push(pg);
  const pm = new THREE.Mesh(pg, mesh); pm.position.set(x0 + w / 2, h / 2, z); g.add(pm);
  // screen lock + lever on the lock side
  const metal = metalMaterial(o), lx = o.hand === 'right' ? x0 + .045 : x0 + w - .045;
  const sp = new RoundedBoxGeometry(.04, .2, .012, 2, .003); geos.push(sp); const s = new THREE.Mesh(sp, coat); s.position.set(lx, 1.0, z + .02); g.add(s);
  const lv = new RoundedBoxGeometry(.11, .018, .016, 2, .006); geos.push(lv); const l = new THREE.Mesh(lv, metal); l.position.set(lx + (o.hand === 'right' ? .05 : -.05), 1.04, z + .035); g.add(l);
  return g;
}
/* One hardware block (metres, leaf coordinates). Outside face unless it is a through-fitting. */
function addHardwareBlock(leaf, o, geos, metal, b) {
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, zf = T / 2;
  switch (b.type) {
    case 'lever': addLever(leaf, metal, geos, HAND === 'right' ? b.x + .03 : b.x + b.w - .03, cy); break;
    case 'knob': addKnob(leaf, metal, geos, cx, cy); break;
    case 'pull': addPullHandle(leaf, o, geos, { x: cx, yc: cy, len: Math.max(.15, b.h), lock: false }); break;
    case 'knocker': {
      const top = b.y + b.h - .03, R = Math.min(b.w, b.h) * .36;
      addMesh(leaf, geos, lathe([[0, 0], [.024, 0], [.024, .005], [.017, .01], [0, .011]]), metal, cx, top, zf);
      const ring = addMesh(leaf, geos, new THREE.TorusGeometry(R, .0065, 16, 56), metal, cx, top - R, zf + .02); ring.rotation.x = .14;
      break;
    }
    case 'number': numberPlate(leaf, geos, metal, b.text ?? '12', b); break;
    case 'peephole': [1, -1].forEach(side => addMesh(leaf, geos, lathe([[0, 0], [.014, 0], [.014, .004], [.008, .007], [.006, .008], [0, .008]], 32), metal, cx, cy, side * zf, { back: side < 0, shadow: false })); break;
    case 'letterslot':
      addMesh(leaf, geos, new RoundedBoxGeometry(b.w, b.h, .005, 2, .002), metal, cx, cy, zf + .0025);
      addMesh(leaf, geos, new RoundedBoxGeometry(b.w * .88, b.h * .55, .004, 2, .0015), metal, cx, cy - b.h * .05, zf + .0065);
      addMesh(leaf, geos, new RoundedBoxGeometry(b.w * .95, b.h, .004, 2, .0015), metal, cx, cy, -zf - .002, { shadow: false });
      break;
    case 'kickplate': addMesh(leaf, geos, new RoundedBoxGeometry(b.w, b.h, .0016, 1, .0007), metal, cx, cy, zf + .0008, { shadow: false }); break;
    case 'pushplate': addMesh(leaf, geos, new RoundedBoxGeometry(b.w, b.h, .003, 2, .0012), metal, cx, cy, zf + .0015, { shadow: false }); break;
  }
}
/* Handle set + lock + hinges + extras + any hardware blocks. */
function addHardware(leaf, o, geos, blocks = []) {
  const metal = metalMaterial(o);
  const hx = W - .065, hy = 1.0, by = 1.2;
  const own = blocks.some(b => ['lever', 'knob', 'pull'].includes(b.type));
  const h = own ? 'none' : o.handle;
  if (h === 'pull') {
    const len = o.pullLength ? clampN(o.pullLength / 1000, .3, H - .3, 1.2) : Math.min(1.2, H * .52), px = W - .072;
    const yc = Math.min(1.05 + len / 2 - .1, H - .1 - len / 2), ly = yc - len / 2 - .12;
    addPullHandle(leaf, o, geos, { len, x: px, yc, lock: o.lock === 'deadbolt' || o.lock === 'mortice' });
    if (o.lock === 'smart') addKeypad(leaf, metal, geos, px, Math.max(.4, ly - .06));
    if (o.lock === 'multipoint') { addCylinder(leaf, metal, geos, px, Math.max(.35, ly)); addEdgePlate(leaf, metal, geos, .22, Math.min(H - .2, 1.95), [.32, 1.05, Math.min(H - .3, 1.85)]); }
  } else {
    if (h === 'lever') addLever(leaf, metal, geos, hx, hy);
    if (h === 'knob') addKnob(leaf, metal, geos, hx, hy);
    if (h === 'dpull') addDPull(leaf, metal, geos, hx - .005, hy);
    if (h === 'flush') addFlushPull(leaf, metal, geos, hx - .005, hy);
    addLock(leaf, o, metal, geos, { x: hx, hy: h === 'dpull' || h === 'flush' ? hy + .38 : hy, by: h === 'dpull' || h === 'flush' ? 1.36 : by, handle: h });
  }
  addSecurity(leaf, o, metal, geos);
  const e = o.extras || {}, ext = [];
  // extras keep clear of glass and panels: slide down (then up) until they sit on solid timber
  const hit = (t, glassOnly) => (PARTS?.ops || []).some(op => { if (glassOnly && (op.kind === 'panel' || op.kind === 'flat')) return false; const c = bounds(op); return t.x < c.x + c.w + .02 && c.x < t.x + t.w + .02 && t.y < c.y + c.h + .02 && c.y < t.y + t.h + .02; });
  const clear = b => {
    if (b.type === 'kickplate') return b;
    for (const glassOnly of [false, true]) for (let k = 0; k <= 30; k++) { const t = { ...b, y: b.y + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * .04 }; if (t.y > .25 && t.y + t.h < H - .1 && !hit(t, glassOnly)) return t; }
    return b;
  };
  const put = b => ext.push(clear(HAND === 'right' ? { ...b, x: W - b.x - b.w } : b));
  if (e.kickplate) put({ type: 'kickplate', x: .03, y: .03, w: W - .06, h: .22 });
  if (e.letterSlot) put({ type: 'letterslot', x: W / 2 - .15, y: .82, w: .3, h: .075 });
  if (e.knocker) put({ type: 'knocker', x: W / 2 - .06, y: 1.3, w: .12, h: .17 });
  if (e.peephole || o.security?.viewer) put({ type: 'peephole', x: W / 2 - .015, y: 1.5, w: .03, h: .03 });
  if (e.number) put({ type: 'number', text: String(e.number).slice(0, 4), x: W / 2 - .14, y: 1.56, w: .28, h: .14 });
  [...blocks, ...ext].forEach(b => addHardwareBlock(leaf, o, geos, metal, b));
  addHinges(leaf, metal, geos);
}

/* Grooves (split around openings), metal inlays and routed outlines on both faces. */
function segments(a0, a1, blocks) {
  blocks.sort((p, q) => p[0] - q[0]); const out = []; let s = a0;
  blocks.forEach(([b0, b1]) => { if (b1 <= s) return; if (b0 > s) out.push([s, Math.min(b0, a1)]); s = Math.max(s, b1); });
  if (s < a1) out.push([s, a1]); return out.filter(([p, q]) => q - p > .01);
}
function ringGeo(op, w, depth) {
  const ring = openingPath(op, new THREE.Shape()); ring.holes.push(openingPath(insetOp(op, w), new THREE.Path()));
  return new THREE.ExtrudeGeometry(ring, { depth, bevelEnabled: false, curveSegments: 28 });
}
let GW = .004;
function addSurface(leaf, o, geos, parts, ops, zf, lines = []) {
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0705, roughness: .9 });
  const holes = ops.map(bounds), m = .012;
  parts.grooves.forEach(b => lines.push(b.type === 'groove-h' ? { x0: b.x, y0: b.y + b.h / 2, x1: b.x + b.w, y1: b.y + b.h / 2 } : { x0: b.x + b.w / 2, y0: b.y, x1: b.x + b.w / 2, y1: b.y + b.h }));
  lines.forEach(L => {
    const hz = Math.abs(L.y1 - L.y0) < 1e-6;
    const a0 = hz ? Math.min(L.x0, L.x1) : Math.min(L.y0, L.y1), a1 = hz ? Math.max(L.x0, L.x1) : Math.max(L.y0, L.y1);
    const blk = holes.filter(b => hz ? L.y0 > b.y - m && L.y0 < b.y + b.h + m : L.x0 > b.x - m && L.x0 < b.x + b.w + m).map(b => hz ? [b.x - m, b.x + b.w + m] : [b.y - m, b.y + b.h + m]);
    segments(a0, a1, blk).forEach(([s0, s1]) => [1, -1].forEach(side =>
      addMesh(leaf, geos, new THREE.BoxGeometry(hz ? s1 - s0 : GW, hz ? GW : s1 - s0, .003), dark, hz ? (s0 + s1) / 2 : L.x0, hz ? L.y0 : (s0 + s1) / 2, side * (zf + .0002), { shadow: false })));
  });
  if (parts.inlays.length) {
    const metal = metalMaterial(o);
    parts.inlays.forEach(b => [1, -1].forEach(side => addMesh(leaf, geos, new THREE.BoxGeometry(b.w, b.h, .002), metal, b.x + b.w / 2, b.y + b.h / 2, side * (zf + .0006), { shadow: false })));
  }
  const rings = [...parts.routed.map(b => ({ op: rect(b.x, b.y, b.w, b.h), w: .005 })),
    ...(parts.flushPanels || []).flatMap(op => op.kind === 'panel' ? [{ op, w: .005 }, { op: insetOp(op, .04), w: .004 }] : [{ op, w: .006 }])];
  rings.forEach(({ op, w }) => [1, -1].forEach(side => { const mesh = addMesh(leaf, geos, ringGeo(op, w, .0006), dark, 0, 0, side > 0 ? zf : -zf, { shadow: false }); if (side < 0) mesh.scale.z = -1; }));
}

/* 6 mm glass (clear / frosted / reeded / tinted / leadlight) + optional glazing bead ring both faces. */
function addGlass(leaf, op, o, geos, idx, bead) {
  const bx = bounds(op);
  const isLead = op.kind === 'leadlight' || o.glass === 'leadlight';
  const gs = openingPath(insetOp(op, -.004), new THREE.Shape()); // glass runs 4 mm into the rebate
  const gg = new THREE.ExtrudeGeometry(gs, { depth: .006, bevelEnabled: false, curveSegments: 28 });
  gg.translate(0, 0, -.003); normaliseUV(gg, bx); geos.push(gg);
  let gm;
  if (isLead) {
    const L = leadlightMaps(bx.w, bx.h);
    gm = o.low
      ? new THREE.MeshPhysicalMaterial({ map: L.map, roughnessMap: L.rough, roughness: 1, transparent: true, opacity: .9, emissive: 0xffffff, emissiveMap: L.map, emissiveIntensity: o.backlit ? .55 : .18, side: THREE.DoubleSide, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({ map: L.map, roughnessMap: L.rough, roughness: 1, transmission: .9, thickness: .006, ior: 1.52, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: L.map, emissiveIntensity: o.backlit ? .25 : .04 });
    const cameMat = new THREE.MeshStandardMaterial({ color: 0x4b4b4e, metalness: .65, roughness: .55, alphaMap: L.mask, alphaTest: .5, bumpMap: L.mask, bumpScale: 2 });
    [1, -1].forEach(side => {
      const cg = new THREE.ShapeGeometry(openingPath(op, new THREE.Shape()), 28); normaliseUV(cg, bx); geos.push(cg);
      const cm = new THREE.Mesh(cg, cameMat); cm.position.z = side * .0034; if (side < 0) cm.scale.z = -1; leaf.add(cm);
    });
  } else gm = glassMaterial(o.glass, o, { x: bx.w, y: bx.h });
  const glass = new THREE.Mesh(gg, gm); glass.renderOrder = 2; leaf.add(glass);
  if (!bead) return;
  const ring = openingPath(op, new THREE.Shape()); ring.holes.push(openingPath(insetOp(op, bead.w), new THREE.Path()));
  [1, -1].forEach(side => {
    const bg = new THREE.ExtrudeGeometry(ring, { depth: bead.d, bevelEnabled: true, bevelThickness: bead.b, bevelSize: bead.b, bevelSegments: 2, curveSegments: 28 }); geos.push(bg);
    worldUV(bg);
    const bm = new THREE.Mesh(bg, boardMaterial(o, { w: TEX_M, h: TEX_M, seed: 30 + idx + (side > 0 ? 0 : 50) }));
    bm.position.z = side > 0 ? bead.zf : bead.zb; bm.castShadow = true; leaf.add(bm);
  });
}
const worldUV = g => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TEX_M, uv.getY(i) / TEX_M); };

/* Raised-and-fielded ('panel') or flat shaker ('flat') panel in a frame-build opening. */
function addPanel(leaf, op, o, geos, idx, infMat) {
  const flat = op.kind === 'flat';
  const pg = new THREE.ExtrudeGeometry(openingPath(insetOp(op, flat ? .016 : .022), new THREE.Shape()), flat
    ? { depth: .01, bevelEnabled: true, bevelThickness: .002, bevelSize: .003, bevelSegments: 2, curveSegments: 28 }
    : { depth: .012, bevelEnabled: true, bevelThickness: .009, bevelSize: .02, bevelSegments: 4, curveSegments: 28 });
  pg.translate(0, 0, flat ? -.005 : -.006); worldUV(pg); geos.push(pg);
  const pm = new THREE.Mesh(pg, boardMaterial(o, { w: TEX_M, h: TEX_M, seed: 10 + idx })); pm.castShadow = pm.receiveShadow = true; leaf.add(pm);
  const back = new THREE.ShapeGeometry(openingPath(op, new THREE.Shape()), 28); worldUV(back); geos.push(back);
  const bmat = infMat.clone(); bmat.side = THREE.DoubleSide; leaf.add(new THREE.Mesh(back, bmat));
  if (flat) { // small ovolo-style bead holding the flat panel, both faces
    [1, -1].forEach(side => {
      const bg = ringGeo(op, .016, .005); geos.push(bg); worldUV(bg);
      const bm = new THREE.Mesh(bg, boardMaterial(o, { w: TEX_M, h: TEX_M, seed: 60 + idx })); bm.position.z = side > 0 ? .004 : -.009; bm.castShadow = true; leaf.add(bm);
    });
  }
}

/* Flush slab / vertical boards / horizontal slats. */
function buildSpecialLeaf(leaf, model, o, geos, layout, mode, R, sp) {
  const dark = new THREE.MeshStandardMaterial({ color: 0x0c0705, roughness: .9 });
  const glassOps = layout.filter(op => op.kind === 'glass' || op.kind === 'leadlight');
  if (mode === 'flush' || mode === 'boards') {
    const gv = sp ? sp.grooves : { dir: 'h', count: 4 };
    const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.lineTo(W, 0); shape.lineTo(W, H); shape.lineTo(0, H); shape.closePath();
    glassOps.forEach(op => shape.holes.push(openingPath(op, new THREE.Path())));
    const g = new THREE.ExtrudeGeometry(shape, { depth: T - .006, bevelEnabled: true, bevelThickness: .003, bevelSize: .003, bevelSegments: 3, curveSegments: 28 });
    g.translate(0, 0, -(T - .006) / 2); worldUV(g); geos.push(g);
    const m = new THREE.Mesh(g, boardMaterial(o, { w: TEX_M, h: TEX_M, seed: 7, rotate: gv.dir === 'h' })); m.castShadow = m.receiveShadow = true; leaf.add(m);
    const lines = [], n = gv.count;
    if (gv.dir === 'h' || gv.dir === 'both') for (let k = 1; k <= n; k++) { const y = H * k / (n + 1); lines.push({ x0: 0, y0: y, x1: W, y1: y }); }
    if (gv.dir === 'v' || gv.dir === 'both') for (let k = 1; k <= n; k++) { const x = W * k / (n + 1); lines.push({ x0: x, y0: 0, x1: x, y1: H }); }
    PARTS.flushPanels = layout.filter(op => op.kind === 'panel' || op.kind === 'flat');
    GW = mode === 'boards' ? .006 : .005; addSurface(leaf, o, geos, PARTS, layout, T / 2, lines); GW = .004;
    glassOps.forEach((op, i) => addGlass(leaf, op, o, geos, i, { w: .012, d: .006, b: .002, zf: .0035, zb: -.0095 }));
  } else {
    // slats between a narrow and a wide stile, recessed dark backer between slats
    const sl = .05, sr = .13, gap = sp ? sp.slats.gap / 1000 : .007;
    [[sl / 2, sl, 1], [W - sr / 2, sr, 2]].forEach(([x, w, seed]) => {
      const g = new RoundedBoxGeometry(w, H, T, 3, R); geos.push(g);
      const m = new THREE.Mesh(g, boardMaterial(o, { w, h: H, seed })); m.position.set(x, H / 2, 0); m.castShadow = m.receiveShadow = true; leaf.add(m);
    });
    const span = W - sl - sr, count = sp ? sp.slats.count : Math.round(H / .122), sh = (H - gap * (count + 1)) / count;
    const bs = new THREE.Shape(); bs.moveTo(sl, 0); bs.lineTo(W - sr, 0); bs.lineTo(W - sr, H); bs.lineTo(sl, H); bs.closePath();
    glassOps.forEach(op => bs.holes.push(openingPath(op, new THREE.Path())));
    const back = new THREE.ExtrudeGeometry(bs, { depth: T * .5, bevelEnabled: false }); back.translate(0, 0, -T * .25); geos.push(back);
    leaf.add(new THREE.Mesh(back, dark));
    const holes = glassOps.map(bounds);
    for (let i = 0; i < count; i++) {
      const y = gap + sh / 2 + i * (sh + gap), y0 = y - sh / 2, y1 = y + sh / 2;
      const blk = holes.filter(b => b.y < y1 && b.y + b.h > y0).map(b => [b.x - .01, b.x + b.w + .01]);
      segments(sl, W - sr, blk).forEach(([x0, x1], j) => {
        const w = x1 - x0;
        const g = new RoundedBoxGeometry(w, sh, T, 2, .0025); geos.push(g);
        const m = new THREE.Mesh(g, boardMaterial(o, { w, h: sh, rotate: true, seed: 100 + i * 3 + j, vary: .5, hueVary: 16 }));
        m.position.set(x0 + w / 2, y, 0); m.castShadow = m.receiveShadow = true; leaf.add(m);
      });
    }
    glassOps.forEach((op, i) => addGlass(leaf, op, o, geos, i, null));
    addSurface(leaf, o, geos, PARTS, layout, T / 2, []);
  }
  addHardware(leaf, o, geos, PARTS.hw);
}

/* ── Leaf ──────────────────────────────────────────────────────── */
let PARTS = null; // parts of the leaf being built (custom spec, or catalogue layout)
function buildLeaf(model, o, geos) {
  const leaf = new THREE.Group(); leaf.name = 'leaf';
  const sp = model.pattern === 'custom' ? model.spec : null;
  PARTS = sp ? customParts(sp) : { ops: layoutFor(model), grooves: [], inlays: [], routed: [], hw: [], warnings: [] };
  const layout = PARTS.ops;
  const R = .0032; // arris radius
  const mode = sp ? sp.build : model.pattern === 'grooved-slot' ? 'flush' : model.pattern === 'slatted-pull' ? 'slats' : 'frame';
  if (mode !== 'frame') { buildSpecialLeaf(leaf, model, o, geos, layout, mode, R, sp); return leaf; }
  // stiles (vertical grain) and rails (horizontal grain), full thickness, rounded arrises
  [
    { x: ST / 2, y: H / 2, w: ST, h: H, rot: false, seed: 1 },
    { x: W - ST / 2, y: H / 2, w: ST, h: H, rot: false, seed: 2 },
    { x: W / 2, y: H - TOP / 2, w: W - ST * 2 + .002, h: TOP, rot: true, seed: 3 },
    { x: W / 2, y: BOT / 2, w: W - ST * 2 + .002, h: BOT, rot: true, seed: 4 },
  ].forEach(m => {
    const g = new RoundedBoxGeometry(m.w, m.h, T, 3, R); geos.push(g);
    const mesh = new THREE.Mesh(g, boardMaterial(o, { w: m.w, h: m.h, rotate: m.rot, seed: m.seed }));
    mesh.position.set(m.x, m.y, 0); mesh.castShadow = mesh.receiveShadow = true; leaf.add(mesh);
  });
  // infill: recessed 3 mm each face, holds the openings
  const ix = ST, iy = BOT, iw = W - ST * 2, ih = H - BOT - TOP;
  const shape = new THREE.Shape(); shape.moveTo(ix, iy); shape.lineTo(ix + iw, iy); shape.lineTo(ix + iw, iy + ih); shape.lineTo(ix, iy + ih); shape.closePath();
  layout.forEach(op => shape.holes.push(openingPath(op, new THREE.Path())));
  const depth = T - .006;
  const infG = new THREE.ExtrudeGeometry(shape, { depth: depth - .002, bevelEnabled: true, bevelThickness: .001, bevelSize: .001, bevelSegments: 1, curveSegments: 28 });
  infG.translate(0, 0, -(depth - .002) / 2); worldUV(infG); geos.push(infG);
  const infMat = boardMaterial(o, { w: TEX_M, h: TEX_M, seed: 5 }); // world-scaled UVs above
  const inf = new THREE.Mesh(infG, infMat); inf.castShadow = inf.receiveShadow = true; leaf.add(inf);
  layout.forEach((op, idx) => {
    if (op.kind === 'panel' || op.kind === 'flat') addPanel(leaf, op, o, geos, idx, infMat);
    else addGlass(leaf, op, o, geos, idx, { w: .014, d: .007, b: .0025, zf: .0035, zb: -.0105 });
  });
  const gv = sp ? sp.grooves : { dir: 'none', count: 0 }, lines = [], n = gv.count;
  if (gv.dir === 'h' || gv.dir === 'both') for (let k = 1; k <= n; k++) { const y = iy + ih * k / (n + 1); lines.push({ x0: ix, y0: y, x1: ix + iw, y1: y }); }
  if (gv.dir === 'v' || gv.dir === 'both') for (let k = 1; k <= n; k++) { const x = ix + iw * k / (n + 1); lines.push({ x0: x, y0: iy, x1: x, y1: iy + ih }); }
  addSurface(leaf, o, geos, PARTS, layout, T / 2 - .003, lines);
  addHardware(leaf, o, geos, PARTS.hw);
  return leaf;
}

/* ── Frame, stop bead, threshold, strike ─────────────────────────── */
function buildFrame(o, geos, c) {
  const g = new THREE.Group(); g.name = 'frame';
  const totalW = c.totalW, Ht = c.totalH;
  const jw = .066, jd = .13, gap = .0025, z = -.02;
  const parts = [
    { x: -jw / 2 - gap, y: (Ht + jw) / 2, w: jw, h: Ht + jw, rot: false, seed: 60 },
    { x: totalW + jw / 2 + gap, y: (Ht + jw) / 2, w: jw, h: Ht + jw, rot: false, seed: 61 },
    { x: totalW / 2, y: Ht + gap + jw / 2, w: totalW + 2 * gap, h: jw, rot: true, seed: 62 },
  ];
  parts.forEach(p => {
    const bg = new RoundedBoxGeometry(p.w, p.h, jd, 2, .003); geos.push(bg);
    const m = new THREE.Mesh(bg, boardMaterial(o, { w: p.w, h: p.h, rotate: p.rot, seed: p.seed }));
    m.position.set(p.x, p.y, z); m.castShadow = m.receiveShadow = true; g.add(m);
  });
  // 12 mm stop bead behind the leaf (the leaf closes against it)
  [[-gap + .006, Ht / 2, .012, Ht, false], [totalW + gap - .006, Ht / 2, .012, Ht, false], [totalW / 2, Ht + gap - .006 + .006, totalW, .012, true]].forEach(([x, y, w, h, rot], i) => {
    const sg = new RoundedBoxGeometry(w, h, .018, 2, .002); geos.push(sg);
    const m = new THREE.Mesh(sg, boardMaterial(o, { w, h, rotate: rot, seed: 70 + i }));
    m.position.set(x, y, -T / 2 - .009 - .001); m.castShadow = true; g.add(m);
  });
  // aluminium sill / threshold with a weather lip
  const th = new RoundedBoxGeometry(totalW + jw * 2 + .01, .022, jd + .05, 2, .004); geos.push(th);
  const tm = new THREE.Mesh(th, new THREE.MeshPhysicalMaterial({ color: 0x5e5e5a, metalness: 1, roughness: .5, roughnessMap: brushedRoughness() }));
  tm.position.set(totalW / 2, -.011, z + .01); tm.receiveShadow = true; g.add(tm);
  // strike plates on the lock side (jamb, or mullion when there is a sidelight)
  const metal = metalMaterial(o), sx = c.o.hand === 'right' ? c.x0 - gap + .0002 : c.x0 + W + gap - .0002;
  [1.0, 1.2].forEach(y => { const pg = new THREE.BoxGeometry(.0015, .07, .028); geos.push(pg); const p = new THREE.Mesh(pg, metal); p.position.set(sx, y, -.004); g.add(p); });
  return g;
}

/* A fixed glazed light: sidelight (full height) or toplight (rails = [top, bottom] in metres). */
function buildSidelight(o, geos, x, sw, seed, glassKind = 'leadlight', { y = 0, h = H, rails = [TOP, BOT] } = {}) {
  const g = new THREE.Group();
  const [rt, rb] = rails, st = .07;
  [
    { x: st / 2, y: h / 2, w: st, h, rot: false }, { x: sw - st / 2, y: h / 2, w: st, h, rot: false },
    { x: sw / 2, y: h - rt / 2, w: sw - 2 * st + .002, h: rt, rot: true }, { x: sw / 2, y: rb / 2, w: sw - 2 * st + .002, h: rb, rot: true },
  ].forEach((m, i) => {
    const bg = new RoundedBoxGeometry(m.w, m.h, T, 3, .003); geos.push(bg);
    const mesh = new THREE.Mesh(bg, boardMaterial(o, { w: m.w, h: m.h, rotate: m.rot, seed: seed + i }));
    mesh.position.set(m.x, m.y, 0); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
  });
  const op = { x: st, y: rb, w: sw - 2 * st, h: h - rb - rt };
  const gg = new THREE.BoxGeometry(op.w + .008, op.h + .008, .006); geos.push(gg);
  let gm;
  if (glassKind === 'leadlight') {
    const L = leadlightMaps(op.w, op.h);
    gm = o.low
      ? new THREE.MeshPhysicalMaterial({ map: L.map, transparent: true, opacity: .9, emissive: 0xffffff, emissiveMap: L.map, emissiveIntensity: o.backlit ? .55 : .18, depthWrite: false })
      : new THREE.MeshPhysicalMaterial({ map: L.map, roughnessMap: L.rough, roughness: 1, transmission: .9, thickness: .006, emissive: 0xffffff, emissiveMap: L.map, emissiveIntensity: o.backlit ? .25 : .04 });
    const cameMat = new THREE.MeshStandardMaterial({ color: 0x4b4b4e, metalness: .65, roughness: .55, alphaMap: L.mask, alphaTest: .5, bumpMap: L.mask, bumpScale: 2 });
    [1, -1].forEach(side => { const pg = new THREE.PlaneGeometry(op.w, op.h); geos.push(pg); const p = new THREE.Mesh(pg, cameMat); p.position.set(op.x + op.w / 2, op.y + op.h / 2, side * .0034); if (side < 0) p.rotation.y = Math.PI; g.add(p); });
  } else gm = glassMaterial(glassKind, o, { x: op.w, y: op.h });
  const gl = new THREE.Mesh(gg, gm); gl.position.set(op.x + op.w / 2, op.y + op.h / 2, 0); gl.renderOrder = 2; g.add(gl);
  g.position.set(x, y, 0);
  return g;
}

/* ── Optional scene helpers attached to the door ───────────────── */
function interiorCard(totalW, warm = 0xffb070) {
  const c = canvas(512, 1024), g = c.getContext('2d');
  const bgG = g.createLinearGradient(0, 0, 0, 1024); bgG.addColorStop(0, '#3a2414'); bgG.addColorStop(.55, '#7a4a26'); bgG.addColorStop(1, '#2a1a10');
  g.fillStyle = bgG; g.fillRect(0, 0, 512, 1024);
  const lamp = g.createRadialGradient(330, 380, 0, 330, 380, 420); lamp.addColorStop(0, 'rgba(255,226,170,1)'); lamp.addColorStop(.25, 'rgba(255,180,110,.7)'); lamp.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = lamp; g.fillRect(0, 0, 512, 1024);
  g.fillStyle = 'rgba(20,12,8,.55)'; g.fillRect(60, 560, 120, 464); // hint of furniture / hallway table silhouette
  g.filter = 'blur(18px)'; g.drawImage(c, 0, 0); g.filter = 'none';
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(totalW + .5, H + .35), new THREE.MeshBasicMaterial({ map: tex, toneMapped: true, color: new THREE.Color(warm).lerp(new THREE.Color(0xffffff), .55).multiplyScalar(1.5) }));
  m.position.set(totalW / 2, (H + .35) / 2 - .02, -.5); m.name = 'interiorCard';
  return m;
}
function contactShadow(totalW) {
  const c = canvas(256, 64), g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 32, 4, 128, 32, 128); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(.5, 'rgba(0,0,0,.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(totalW + .5, .55), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(totalW / 2, .001, .05); m.name = 'contactShadow'; m.renderOrder = -1;
  return m;
}

/* ── Public API ───────────────────────────────────────────────── */
export function getModel(code) {
  const list = RDA.doors || [];
  return list.find(d => d.code === code || d.code.replace('RDA ', '') === code) || list[0] || { code: 'RDA 1L', pattern: 'full-lite' };
}

let HAND = 'left';
/* Resolve options, set the module sizes (W/H/T, stile/rails, hand) and the surround layout. */
function resolve(opts) {
  const o = { code: 'RDA 1LG', timber: 'merbau', glass: 'frosted', hardware: 'black', finish: 'satin', frame: true,
    interior: false, contactShadow: false, backlit: false, quality: 'auto', ...opts };
  const model = typeof o.code === 'object' ? { ...o.code } : getModel(o.code);
  if (model.pattern === 'custom') { model.spec = normaliseSpec(model.spec || opts.spec); model.code = model.code || 'RDA CUSTOM'; }
  o.code = model.code;
  o.low = o.quality === 'low' || (o.quality === 'auto' && isLowEnd());
  const ds = o.size || model.defaultSize || [2040, 820];
  H = clampN(ds[0], 1800, 2800, 2040) / 1000; W = clampN(ds[1], 600, 1250, 820) / 1000; T = clampN(ds[2] || 40, 35, 55, 40) / 1000;
  const sp = model.spec;
  if (sp && sp.build === 'frame') { ST = sp.stile / 1000; TOP = sp.topRail / 1000; BOT = sp.bottomRail / 1000; } else { ST = .115; TOP = .13; BOT = .21; }
  if (!opts.timber && model.timber) o.timber = model.timber;
  o.hwGiven = !!opts.hardware;
  const slats = model.pattern === 'slatted-pull' || sp?.build === 'slats';
  o.handle = OPTIONS.handle.some(h => h.id === opts.handle) ? opts.handle : slats ? 'pull' : 'lever';
  o.lock = OPTIONS.lock.some(l => l.id === opts.lock) ? opts.lock : 'deadbolt';
  const secIn = Array.isArray(opts.security) ? Object.fromEntries(opts.security.map(k => [k, true])) : (opts.security || {});
  o.security = Object.fromEntries(OPTIONS.security.map(x => [x.id, !!secIn[x.id]]));
  o.glassSafety = OPTIONS.glassSafety.some(g => g.id === opts.glassSafety) ? opts.glassSafety : 'toughened';
  HAND = o.hand = o.hand === 'right' || (!o.hand && model.hand === 'right') ? 'right' : 'left';
  const legacy = model.pattern === 'leadlight-sidelights';
  const sm = o.sidelights || (legacy ? 'both' : 'none');
  const sw = sm === 'none' ? 0 : clampN(o.sidelightWidth, 250, 450, 360) / 1000;
  const L = sm === 'left' || sm === 'both' ? sw : 0, Rw = sm === 'right' || sm === 'both' ? sw : 0, mull = .035;
  const x0 = L ? L + mull : 0, totalW = x0 + W + (Rw ? mull + Rw : 0);
  const topH = o.toplight ? clampN(o.toplight, 250, 500, 350) / 1000 : 0, tb = topH ? .05 : 0;
  const sideGlass = o.sidelightGlass || (legacy ? (o.glass === 'clear' ? 'clear' : 'leadlight') : o.glass);
  return { o, model, L, R: Rw, mull, x0, totalW, topH, tb, totalH: H + tb + topH, sideGlass };
}

export function createDoor(opts = {}) {
  const c = resolve(opts), { o, model } = c;
  const geos = [];
  const root = new THREE.Group(); root.name = 'door:' + model.code;
  const pivot = new THREE.Group(); pivot.name = 'leafPivot';
  pivot.add(buildLeaf(model, o, geos));
  const warnings = PARTS?.warnings || [];
  // right-hand hinging (e.g. RDA HPK: pull on the left, hinges on the right). The pivot sits inside
  // a mirror group, so rotation.y keeps its meaning: positive = swings away from the viewer.
  if (o.hand === 'right') {
    const mirror = new THREE.Group(); mirror.name = 'handMirror';
    mirror.scale.x = -1; mirror.position.x = c.x0 + W; mirror.add(pivot); root.add(mirror);
  } else { pivot.position.x = c.x0; root.add(pivot); }
  if (c.L) root.add(buildSidelight(o, geos, 0, c.L, 80, c.sideGlass));
  if (c.R) root.add(buildSidelight(o, geos, c.x0 + W + c.mull, c.R, 90, c.sideGlass));
  [c.L ? c.L + c.mull / 2 : null, c.R ? c.x0 + W + c.mull / 2 : null].forEach((x, i) => {
    if (x === null) return;
    const b = new RoundedBoxGeometry(c.mull, H, .1, 2, .003); geos.push(b);
    const m = new THREE.Mesh(b, boardMaterial(o, { w: c.mull, h: H, seed: 95 + i })); m.position.set(x, H / 2, -.02); m.castShadow = true; root.add(m);
  });
  if (c.topH) {
    const b = new RoundedBoxGeometry(c.totalW, c.tb, .1, 2, .003); geos.push(b);
    const m = new THREE.Mesh(b, boardMaterial(o, { w: c.totalW, h: c.tb, rotate: true, seed: 97 })); m.position.set(c.totalW / 2, H + c.tb / 2, -.02); m.castShadow = true; root.add(m);
    root.add(buildSidelight(o, geos, 0, c.totalW, 100, c.sideGlass, { y: H + c.tb, h: c.topH, rails: [.07, .07] }));
  }
  if (o.frame) root.add(buildFrame(o.frameColour ? { ...o, paint: o.frameColour } : o, geos, c));
  if (o.security.screen) root.add(buildScreen(o, geos, c));
  if (o.interior) root.add(interiorCard(c.totalW, typeof o.interior === 'number' ? o.interior : undefined));
  if (o.contactShadow) root.add(contactShadow(c.totalW));

  root.userData = {
    leaf: pivot, hand: o.hand, model, options: o, warnings, size: { w: W, h: H, t: T, totalW: c.totalW, totalH: c.totalH },
    dispose() {
      geos.forEach(g => g.dispose());
      root.traverse(m => { if (m.material) { [].concat(m.material).forEach(mt => { ['map', 'normalMap', 'roughnessMap', 'alphaMap'].forEach(k => mt[k]?.dispose?.()); mt.dispose(); }); } });
    },
  };
  return root;
}

/* Flat elevation drawing of a door (outside view, mm, origin = bottom-left of the overall opening).
   Used by cad.js for DXF/SVG export. */
export function doorDrawing(opts = {}) {
  const c = resolve(opts), { o, model } = c;
  const sp = model.pattern === 'custom' ? model.spec : null;
  const parts = sp ? customParts(sp) : { ops: layoutFor(model), grooves: [], inlays: [], routed: [], hw: [], warnings: [] };
  const mode = sp ? sp.build : model.pattern === 'grooved-slot' ? 'flush' : model.pattern === 'slatted-pull' ? 'slats' : 'frame';
  const mm = v => Math.round(v * 10000) / 10;
  const fx = x => c.x0 + (o.hand === 'right' ? W - x : x); // leaf → outside view
  const P = pts => pts.map(([x, y]) => [mm(fx(x)), mm(y)]);
  const outline = op => P(openingPath(op, new THREE.Path()).getPoints(24).map(p => [p.x, p.y]));
  const box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const members = mode === 'frame' ? [box(0, 0, ST, H), box(W - ST, 0, ST, H), box(ST, H - TOP, W - 2 * ST, TOP), box(ST, 0, W - 2 * ST, BOT)].map(P) : [];
  const gv = sp ? sp.grooves : mode === 'flush' ? { dir: 'h', count: 4 } : { dir: 'none', count: 0 }, grooves = [];
  const zx0 = mode === 'frame' ? ST : 0, zx1 = mode === 'frame' ? W - ST : W, zy0 = mode === 'frame' ? BOT : 0, zy1 = mode === 'frame' ? H - TOP : H;
  for (let k = 1; k <= gv.count; k++) {
    if (gv.dir === 'h' || gv.dir === 'both') { const y = zy0 + (zy1 - zy0) * k / (gv.count + 1); grooves.push(P([[zx0, y], [zx1, y]])); }
    if (gv.dir === 'v' || gv.dir === 'both') { const x = zx0 + (zx1 - zx0) * k / (gv.count + 1); grooves.push(P([[x, zy0], [x, zy1]])); }
  }
  parts.grooves.forEach(b => grooves.push(P(b.type === 'groove-h' ? [[b.x, b.y + b.h / 2], [b.x + b.w, b.y + b.h / 2]] : [[b.x + b.w / 2, b.y], [b.x + b.w / 2, b.y + b.h]])));
  const slats = [];
  if (mode === 'slats') {
    const gap = sp ? sp.slats.gap / 1000 : .007, count = sp ? sp.slats.count : Math.round(H / .122), sh = (H - gap * (count + 1)) / count;
    for (let i = 0; i < count; i++) slats.push(P(box(.05, gap + i * (sh + gap), W - .18, sh)));
  }
  const lites = [];
  if (c.L) lites.push(box(0, 0, c.L, H).map(([x, y]) => [mm(x), mm(y)]));
  if (c.R) lites.push(box(c.x0 + W + c.mull, 0, c.R, H).map(([x, y]) => [mm(x), mm(y)]));
  if (c.topH) lites.push(box(0, H + c.tb, c.totalW, c.topH).map(([x, y]) => [mm(x), mm(y)]));
  return {
    units: 'mm', code: model.code, name: model.name || 'Custom design', mode, hand: o.hand,
    overall: { w: mm(c.totalW), h: mm(c.totalH) }, leaf: { x: mm(c.x0), w: mm(W), h: mm(H), t: mm(T) },
    members, slats, grooves,
    openings: parts.ops.map(op => ({ kind: op.kind, pts: outline(op), block: op.block ?? null })),
    surface: [...parts.routed, ...parts.inlays].map(b => ({ type: b.type, pts: P(box(b.x, b.y, b.w, b.h)) })),
    hardware: parts.hw.map(b => ({ type: b.type, text: b.text, pts: P(box(b.x, b.y, b.w, b.h)) })),
    lights: lites, warnings: parts.warnings,
    spec: { timber: o.timber, paint: o.paint || null, stain: o.stain || null, finish: o.finish, glass: o.glass, glassSafety: o.glassSafety, hardware: o.hardware, handle: o.handle, lock: o.lock,
      security: Object.keys(o.security).filter(k => o.security[k]) },
  };
}

/* Light-studio environment: dark room + 3 emissive softboxes, PMREM'd.
   Gives clearcoat, glass and metal believable highlight shapes (strip key, cool rim, soft overhead). */
export async function studioEnvironment(renderer, scene, intensity = 1, { warmth = 1 } = {}) {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 12), new THREE.MeshBasicMaterial({ color: 0x0b0907, side: THREE.BackSide }));
  room.position.y = 2.5; env.add(room);
  const box = (w, h, color, k, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  box(.4, 2.5, warmth ? 0xffd2a0 : 0xffffff, 12, [-2.6, 1.6, 2.6], [0, 1, 0]);   // warm strip key
  box(.6, 2.2, 0x9fc4ff, 4, [2.8, 1.8, -2.2], [0, 1, 0]);                         // cool rim
  box(3.5, 3.5, 0xffffff, 1.5, [0, 5.4, 0], [0, 0, 0]);                           // soft overhead
  box(4, .8, 0x6b4a33, .6, [0, .2, 4], [0, 1, 0]);                                // warm floor bounce
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, .02);
  scene.environment = rt.texture;
  scene.environmentIntensity = intensity;
  pm.dispose();
  env.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); });
  return rt.texture;
}

/* Real photographed environment (Poly Haven CC0 HDRI, assets/env/) for believable reflections and fill.
   Resolves to the PMREM texture; falls back to the procedural studio if the file can't load. */
export async function hdrEnvironment(renderer, scene, url = 'assets/env/studio_small_08_1k.hdr', intensity = 1, { rotation = 0, background = false } = {}) {
  try {
    const { HDRLoader } = await import('three/addons/loaders/HDRLoader.js');
    const hdr = await new HDRLoader().loadAsync((RDA.assetBase || '') + url);
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const pm = new THREE.PMREMGenerator(renderer);
    const rt = pm.fromEquirectangular(hdr);
    pm.dispose(); hdr.dispose();
    scene.environment = rt.texture;
    scene.environmentIntensity = intensity;
    if (scene.environmentRotation) scene.environmentRotation.y = rotation;
    if (background) scene.background = rt.texture;
    return rt.texture;
  } catch (e) {
    return studioEnvironment(renderer, scene, intensity);
  }
}
