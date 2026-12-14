/* Royal Doors Australia — 3D door customiser (#customiser).
 *
 * Studio  : the door installed in a display wall inside a neutral photo studio (softbox key, fill, rim).
 * House   : the door camera-matched into a photoreal porch plate (film/plates/, rendered in Blender), open it to see
 *           the hallway. Shown only when the plate is on the server.
 * Photo   : the door rendered with a transparent background and fitted onto the visitor's own photo with a
 *           4-corner homography (CSS matrix3d on screen, triangle-subdivision warp for the PNG export).
 *
 * API     : window.RDA.customiser = { apply(partial, {scroll}), get state(), summary(), hashString(), get design(),
 *           setDesign(design, {mode, scroll}), specText() }
 * Events  : listens for window 'rda:customise' {detail: {code, timber, ...}} → applies it and scrolls here.
 *           dispatches window 'rda:customiser-change' {detail: {...state, design?, summary}} after every change.
 * URL     : #customiser?code=RDA%203V&size=2040x820x40&hand=left&timber=merbau&glass=frosted&hardware=black&finish=satin
 *           &lock=smart&glassSafety=laminated&view=studio|house|photo   ·   #design=<base64url JSON> for "Design your own"
 * Plate   : film/plates/porch_night_nodoor.webp (+ optional plate.json, porch_night_shadow.webp, porch_night_door.webp
 *           for the ?czdebug A/B). Without it the house view and the photo sample are hidden.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as D3 from './door3d.js';
const { createDoor, OPTIONS, getModel, studioEnvironment } = D3;
const HAS_CUSTOM = typeof D3.normaliseSpec === 'function';

const RDA = window.RDA || {};
const DOORS = RDA.doors || [], TIMBERS = RDA.timbers || [], CATS = RDA.categories || [];
const GLASS = OPTIONS.glass, HW = OPTIONS.hardware, FIN = OPTIONS.finish;
const LOCKS = OPTIONS.lock || [], SECURITY = OPTIONS.security || [], GSAFE = OPTIONS.glassSafety || [];
const MODES = [{ id: 'studio', label: 'Studio' }, { id: 'house', label: 'On a house' }, { id: 'photo', label: 'On your photo' }];
/* what the mode bar shows: the studio splits into the catalogue and the design tool */
const VIEWS = [{ id: 'designs', label: 'Our designs' }, ...(HAS_CUSTOM ? [{ id: 'custom', label: 'Design your own' }] : []), { id: 'house', label: 'On a house' }, { id: 'photo', label: 'On your photo' }];
const SIDES = [{ id: 'outside', label: 'Outside' }, { id: 'inside', label: 'Inside' }];
const LIGHTS = [{ id: 'day', label: 'Day' }, { id: 'dusk', label: 'Night' }];
const LEAF_W = .82, LEAF_H = 2.04, LEAF_T = .045, JAMB = .066, GAP = .0025;
const OPEN_MAX = 1.35; // rad, positive = into the house

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isMobile = () => matchMedia('(max-width: 860px), (pointer: coarse)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dprCap = () => Math.min(window.devicePixelRatio || 1, isMobile() ? 1.25 : 1.5);
// while the page scrolls, the 3D view holds its last frame so the scroll stays smooth
let pageScrollT = 0; addEventListener('scroll', () => { pageScrollT = performance.now(); }, { passive: true });
const ric = window.requestIdleCallback ? (f, o) => requestIdleCallback(f, o) : f => setTimeout(f, 40);
const scrolling = (quiet = 220) => performance.now() - pageScrollT < quiet;
/* resolves at an idle moment once the page has stopped scrolling: heavy one-off work (engine boot,
   shader compiles, thumbnail renders) waits for it, so it never lands in the middle of a swipe */
function calm(quiet = 220) {
  return new Promise(res => {
    const check = () => {
      const left = quiet - (performance.now() - pageScrollT);
      if (left > 0) { setTimeout(check, Math.max(40, left)); return; }
      ric(() => scrolling(quiet) ? check() : res(), { timeout: 700 });
    };
    check();
  });
}
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
const nextPaint = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const labelOf = (list, id) => (list.find(x => x.id === id) || list[0]).label;
const timberOf = id => TIMBERS.find(t => t.id === id) || TIMBERS[0];
const LEAD_PATTERNS = ['leadlight-oval', 'leadlight-sidelights', 'full-lite-leadlight', 'raised-panel-toplite'];
const modelHasGlass = m => !(m.pattern === 'four-panel' || (m.pattern === 'slatted-pull' && !m.glassSlot));
const modelHasLeadlight = m => LEAD_PATTERNS.includes(m.pattern);
const modelHasPull = m => m.pattern === 'slatted-pull';
/* "2040 x 920 x 40 mm" → { id: '2040x920x40', label: '2040 × 920 × 40 mm', mm: [2040, 920, 40] } */
function sizesOf(m) {
  return (m.sizes || []).map(str => { const n = String(str).match(/\d+/g).map(Number); const mm = [n[0], n[1], n[2] || 40]; return { id: mm.join('x'), label: `${mm[0]} × ${mm[1]} × ${mm[2]} mm`, mm }; });
}
function defaultSizeId(m) {
  const list = sizesOf(m), ds = m.defaultSize || [2040, 820];
  const hit = list.find(x => x.mm[0] === ds[0] && x.mm[1] === ds[1]) || list[0];
  return hit ? hit.id : `${ds[0]}x${ds[1]}x40`;
}
const sizeMM = id => String(id).split('x').map(Number);
const sizeLabel = id => { const [h, w, t] = sizeMM(id); return `${h} × ${w} × ${t} mm`; };

/* ══════════════════════════════════════════════════════════════════
   State, summary, URL hash
   ══════════════════════════════════════════════════════════════════ */
const state = { source: 'catalogue', code: 'RDA HPK', size: '2340x1000x40', hand: 'right', timber: 'merbau', glass: 'frosted', hardware: 'black', finish: 'satin', lock: 'deadbolt', glassSafety: 'toughened', mode: 'studio', side: 'outside', light: 'dusk', open: 0 };
let timberPicked = false;

function normalise(p = {}) {
  const out = {};
  if (p.code) { const m = DOORS.find(d => d.code === p.code || d.code.replace('RDA ', '') === String(p.code).replace('RDA ', '')); if (m) out.code = m.code; }
  if (p.timber && TIMBERS.some(t => t.id === p.timber)) out.timber = p.timber;
  if (p.glass && GLASS.some(g => g.id === p.glass)) out.glass = p.glass;
  if (p.hardware && HW.some(h => h.id === p.hardware)) out.hardware = p.hardware;
  if (p.finish && FIN.some(f => f.id === p.finish)) out.finish = p.finish;
  if (p.lock && LOCKS.some(l => l.id === p.lock)) out.lock = p.lock;
  if (p.glassSafety && GSAFE.some(g => g.id === p.glassSafety)) out.glassSafety = p.glassSafety;
  let mode = p.mode || p.view;
  if (mode === 'designs') { out.source = 'catalogue'; mode = 'studio'; }
  if (mode === 'custom' && HAS_CUSTOM) { out.source = 'custom'; mode = 'studio'; }
  if (mode === 'house' && PL.done && !PL.ok) mode = 'studio'; // no plate on the server: no house view
  if (mode && MODES.some(m => m.id === mode)) out.mode = mode;
  if (p.side && SIDES.some(s => s.id === p.side)) out.side = p.side;
  if (p.light && LIGHTS.some(s => s.id === p.light)) out.light = p.light;
  if (p.hand === 'left' || p.hand === 'right') out.hand = p.hand;
  if (p.size && /^\d{4}x\d{3,4}x\d{2}$/.test(p.size)) out.size = p.size;
  if (((p.source === 'custom' && HAS_CUSTOM) || p.source === 'catalogue') && !out.source) out.source = p.source;
  return out;
}
/* keep size / glass valid for the chosen model */
function fixState() {
  const m = getModel(state.code), list = sizesOf(m);
  if (list.length ? !list.some(x => x.id === state.size) : state.size !== defaultSizeId(m)) state.size = defaultSizeId(m);
  if (state.glass === 'leadlight' && !modelHasLeadlight(m)) state.glass = 'frosted';
}
function summary(s = state) {
  if (s.source === 'custom') return customSummary();
  const m = getModel(s.code), parts = [s.code, sizeLabel(s.size), timberOf(s.timber).name];
  if (modelHasGlass(m)) parts.push(labelOf(GLASS, s.glass) + (s.glass === 'leadlight' || s.glass === 'reeded' ? '' : ' glass'));
  parts.push(modelHasPull(m) ? 'Stainless pull handle' : labelOf(HW, s.hardware));
  if (LOCKS.length) parts.push(labelOf(LOCKS, s.lock));
  if (modelHasGlass(m) && GSAFE.length) parts.push(labelOf(GSAFE, s.glassSafety));
  parts.push(labelOf(FIN, s.finish));
  parts.push(s.hand === 'right' ? 'Hinged right' : 'Hinged left');
  return parts.join(' · ');
}
function hashString() {
  if (state.source === 'custom') return designHash();
  const q = new URLSearchParams({ code: state.code, size: state.size, hand: state.hand, timber: state.timber, glass: state.glass, hardware: state.hardware, finish: state.finish, view: state.mode });
  if (state.lock !== 'deadbolt') q.set('lock', state.lock);
  if (state.glassSafety !== 'toughened') q.set('glassSafety', state.glassSafety);
  if (state.mode === 'house' && PL.day && state.light !== 'dusk') q.set('light', state.light);
  if (state.mode === 'studio' && state.side !== 'outside') q.set('side', state.side);
  return '#customiser?' + q.toString().replace(/\+/g, '%20');
}
function readHash() {
  const h = location.hash || '';
  if (h.startsWith('#design=')) return readDesignHash(h);
  if (!h.startsWith('#customiser')) return null;
  const i = h.indexOf('?');
  if (i < 0) return {};
  const q = new URLSearchParams(h.slice(i + 1));
  return normalise(Object.fromEntries(q.entries()));
}
let hashWritable = false;
const viewId = () => state.mode === 'studio' ? (state.source === 'custom' ? 'custom' : 'designs') : state.mode;
function writeHash() { if (hashWritable) history.replaceState(null, '', hashString()); }

/* ══════════════════════════════════════════════════════════════════
   DOM
   ══════════════════════════════════════════════════════════════════ */
const root = document.getElementById('customiser');
const UI = {};

function segmented(name, items, current, label) {
  return `<div class="cz-seg" role="radiogroup" aria-label="${esc(label)}" data-group="${name}">${items.map(it =>
    `<button type="button" role="radio" class="cz-seg-btn" data-value="${it.id}" aria-checked="${it.id === current}" tabindex="${it.id === current ? 0 : -1}">${esc(it.label)}</button>`).join('')}</div>`;
}

function chip(group, id, label, sub, cls = '') {
  return `<button type="button" role="radio" class="cz-chip ${cls}" data-group="${group}" data-value="${esc(id)}" aria-checked="false" tabindex="-1">
    <span class="cz-thumb" aria-hidden="true"><img alt="" decoding="async">${cls.includes('is-concept') ? '<span class="cz-tag">New design</span>' : ''}</span>
    <span class="cz-chip-text"><span class="cz-chip-label">${esc(label)}</span>${sub ? `<span class="cz-chip-sub">${esc(sub)}</span>` : ''}</span></button>`;
}

const noteOpt = (group, list) => list.map(x => `<button type="button" role="radio" class="cz-size cz-noteopt" data-group="${group}" data-value="${x.id}" aria-checked="false" tabindex="-1" title="${esc(x.note || '')}"><span class="cz-no-l">${esc(x.label)}</span>${x.note ? `<span class="cz-no-n">${esc(x.note)}</span>` : ''}</button>`).join('');
function buildDOM() {
  const vizNote = '<p class="cz-note">Visualisation only: confirm availability with your reseller.</p>';
  const groupHTML = (label, list) => !list.length ? '' : `<div class="cz-cat" role="group" aria-label="${esc(label)}"><p class="cz-cat-label">${esc(label)}</p><div class="cz-chips cz-chips--design">${list.map(d => chip('code', d.code, d.code.replace('RDA ', ''), d.name, 'cz-chip--design' + (d.concept ? ' is-concept' : ''))).join('')}</div></div>`;
  const designGroups = CATS.map(c => groupHTML(c.label, DOORS.filter(d => d.cat === c.id && !d.concept))).join('') + groupHTML('New designs', DOORS.filter(d => d.concept));
  const resellers = (RDA.resellers || []).map(r => {
    const tel = String(r.phone).split('·')[0].replace(/[^\d+]/g, '');
    const suburb = (String(r.address).match(/([A-Za-z ]+) NSW/) || [, ''])[1].split(',').pop().trim().replace(/^\d+\s*/, '');
    return `<li><span class="cz-rs-name">${esc(r.name)}</span><span class="cz-rs-sub">${esc(suburb)}</span><a href="tel:${tel}">${esc(String(r.phone).split('·')[0].trim())}</a></li>`;
  }).join('');

  root.innerHTML = `
  <div class="cz">
    <header class="cz-head">
      <div class="cz-head-l"><h2 class="title">Design your door</h2></div>
      <p class="lead cz-lead">Start from one of our designs or draw your own: shape, size, timber or paint, glass, handle and surround. Turn it around, open it, and see it on a house or on a photo of your own front door.</p>
    </header>
    <div class="cz-app">
      <div class="cz-stagewrap">
        <div class="cz-modebar">
          ${segmented('mode', VIEWS, viewId(), 'View').replace('data-value="house"', 'data-value="house" hidden')}
          <div class="cz-modebar-r">
            <span class="cz-sidewrap">${segmented('side', SIDES, state.side, 'Side of the door')}</span>
            <span class="cz-lightwrap">${segmented('light', LIGHTS, state.light, 'Time of day')}</span>
          </div>
        </div>
        <div class="cz-split">
        <div class="cz-stage is-loading" id="czStage">
          <div class="cz-plate" id="czPlate" hidden aria-hidden="true"><img class="cz-plate-img" id="czPlateImg" alt="" decoding="async"><img class="cz-plate-shadow" id="czPlateShadow" alt="" decoding="async" hidden><img class="cz-plate-ref" id="czPlateRef" alt="" decoding="async" hidden></div>
          <canvas class="cz-platedbg" id="czPlateDbg" hidden aria-hidden="true"></canvas>
          <p class="cz-platenote" id="czPlateNote" hidden></p>
          <div class="cz-view" id="czView" aria-label="3D view of your door. Drag to turn it, drag the door to open it." role="img"></div>
          <canvas class="cz-xfade" id="czXfade" aria-hidden="true"></canvas>
          <div class="cz-photo" id="czPhoto" hidden>
            <div class="cz-pframe" id="czPframe">
              <canvas class="cz-pbg" id="czPbg" aria-label="Your photo" role="img"></canvas>
              <div class="cz-pdoorwrap" id="czPdoorwrap"><canvas class="cz-pdoor" id="czPdoor" aria-hidden="true"></canvas></div>
              <svg class="cz-pquad" id="czPquad" aria-hidden="true"><polygon points=""/></svg>
              <div class="cz-pdivider" id="czPdivider" aria-hidden="true"><span>Before</span><span>After</span></div>
              ${['top left', 'top right', 'bottom right', 'bottom left'].map((n, i) => `<button type="button" class="cz-handle" data-i="${i}" aria-label="Move the ${n} corner of the door. Use the arrow keys."></button>`).join('')}
            </div>
            <canvas class="cz-loupe" id="czLoupe" width="240" height="240" aria-hidden="true"></canvas>
            <div class="cz-drop" id="czDrop" aria-hidden="true">Drop your photo here</div>
            <div class="cz-pempty" id="czPempty"><p>Upload a photo of your front door, taken straight on in daylight. Then drag the four corners onto the door opening.</p><label class="btn btn-ghost cz-small cz-upload"><input type="file" accept="image/*" class="cz-file2"> Upload a photo</label></div>
          </div>
          <div class="cz-shimmer" aria-hidden="true"><span>Building your door</span></div>
          <div class="cz-caption" aria-hidden="true"><span class="cz-cap-code" id="czCapCode"></span><span class="cz-cap-name" id="czCapName"></span></div>
          <div class="cz-viewtools" id="czViewtools">
            <button type="button" class="cz-iconbtn" id="czReset" aria-label="Reset the view"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
            <button type="button" class="cz-iconbtn cz-eye" id="czScreenEye" aria-pressed="true" hidden title="Show or hide the security screen door"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="cz-eye-o" d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle class="cz-eye-o" cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path class="cz-eye-x" d="M4 4l16 16" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span class="cz-eye-l">Screen</span></button>
            <label class="cz-open"><span>Open</span><input type="range" id="czOpen" min="0" max="100" value="0" aria-valuetext="Closed"></label>
            <span class="cz-hint" id="czHint">Drag to turn · Drag the door to open it</span>
          </div>
        </div>
        <div class="cz-editor" id="czEditor" hidden>
          <div class="cz-editor-head"><p class="cz-flabel">Front view, seen from outside · mm</p><p class="cz-editor-tip">Alt: move freely</p></div>
          <svg class="cz-elev" id="czElev" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Drawing of the door front. Parts can be selected, moved with the arrow keys and deleted." preserveAspectRatio="xMidYMid meet"><defs><pattern id="czLead" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="60" height="60" fill="#cfdde3"/><path d="M0 0H60M0 0V60" stroke="#3a3a3a" stroke-width="5"/></pattern></defs><g id="czElevRoot"></g></svg>
        </div>
        </div>
        <div class="cz-phototools" id="czPhotoTools" hidden>
          <div class="cz-pt-row">
            <label class="btn btn-ghost cz-small cz-upload"><input type="file" accept="image/*" id="czFile"> Upload a photo</label>
            <button type="button" class="cz-textbtn" id="czSample" hidden>Use the sample house</button>
            <button type="button" class="cz-textbtn" id="czCorners">Reset corners</button>
          </div>
          <div class="cz-pt-row cz-pt-sliders">
            <label class="cz-range"><span>Brightness</span><input type="range" id="czBright" min="40" max="160" value="100"></label>
            <label class="cz-range"><span>Warmth</span><input type="range" id="czWarm" min="-100" max="100" value="0"></label>
            <label class="cz-range"><span>Before / after</span><input type="range" id="czCompare" min="0" max="100" value="0"></label>
          </div>
          <p class="cz-privacy"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9.5h-13z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>Your photo stays on this device. It is processed in your browser and never uploaded. Drag the four corners onto the edges of your door opening.</p>
          <p class="cz-perror" id="czPerror" role="alert"></p>
        </div>
      </div>

      <div class="cz-panel">
        <div class="cz-custom" id="czCustom" hidden>${HAS_CUSTOM ? customPanelHTML() : ''}</div>
        <div class="cz-catalogue" id="czCatalogue">
        <div class="cz-tabs" role="tablist" aria-label="Door options">
          ${[['design', 'Design'], ['timber', 'Timber'], ['glass', 'Glass'], ['hardware', 'Handle'], ['finish', 'Finish']].map(([id, l], i) =>
            `<button type="button" role="tab" class="cz-tab" id="czTab-${id}" data-tab="${id}" aria-controls="czPanel-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span class="cz-tab-n">0${i + 1}</span><span class="cz-tab-l">${l}</span><span class="cz-tab-v" data-tabval="${id}"></span></button>`).join('')}
        </div>
        <div class="cz-panels">
          <section class="cz-tp" role="tabpanel" id="czPanel-design" aria-labelledby="czTab-design">
            <div class="cz-radios" role="radiogroup" aria-label="Design" data-radios="code">${designGroups}</div>
            <div class="cz-sizes" id="czSizes"><p class="cz-cat-label" id="czSizeLabel">Size (height × width × thickness)</p><div class="cz-radios cz-sizelist" role="radiogroup" aria-labelledby="czSizeLabel" data-radios="size"></div></div>
            <div class="cz-sizes"><p class="cz-cat-label" id="czHandLabel">Hinge side (seen from outside)</p><div class="cz-radios cz-sizelist" role="radiogroup" aria-labelledby="czHandLabel" data-radios="hand"><button type="button" role="radio" class="cz-size" data-group="hand" data-value="left" aria-checked="false" tabindex="-1">Left</button><button type="button" role="radio" class="cz-size" data-group="hand" data-value="right" aria-checked="false" tabindex="-1">Right</button></div></div>
            <div class="cz-detail"><h3 id="czDName"></h3><p id="czDBlurb"></p><p class="cz-note" id="czDNote"></p></div>
          </section>
          <section class="cz-tp" role="tabpanel" id="czPanel-timber" aria-labelledby="czTab-timber" hidden>
            <div class="cz-radios" role="radiogroup" aria-label="Timber" data-radios="timber"><div class="cz-chips cz-chips--swatch">${TIMBERS.map(t => chip('timber', t.id, t.name, '', 'cz-chip--swatch')).join('')}</div></div>
            <div class="cz-detail"><h3 id="czTName"></h3><p id="czTNote"></p><p class="cz-note">Timber colour on screen is a guide. Natural timber varies from board to board.</p></div>
          </section>
          <section class="cz-tp" role="tabpanel" id="czPanel-glass" aria-labelledby="czTab-glass" hidden>
            <div class="cz-radios" role="radiogroup" aria-label="Glass" data-radios="glass"><div class="cz-chips cz-chips--swatch">${GLASS.map(g => chip('glass', g.id, g.label, '', 'cz-chip--swatch')).join('')}</div></div>
            ${GSAFE.length ? `<div class="cz-sizes" id="czGsafe"><p class="cz-cat-label" id="czGsafeLabel">Safety glass</p><div class="cz-radios cz-notelist" role="radiogroup" aria-labelledby="czGsafeLabel" data-radios="glassSafety">${noteOpt('glassSafety', GSAFE)}</div></div>` : ''}
            <div class="cz-detail"><p class="cz-noglass" id="czNoGlass" hidden>This design has no glass.</p>${vizNote}</div>
          </section>
          <section class="cz-tp" role="tabpanel" id="czPanel-hardware" aria-labelledby="czTab-hardware" hidden>
            <div class="cz-radios" role="radiogroup" aria-label="Handle" data-radios="hardware"><div class="cz-chips cz-chips--swatch">${HW.map(h => chip('hardware', h.id, h.label, '', 'cz-chip--swatch')).join('')}</div></div>
            ${LOCKS.length ? `<div class="cz-sizes"><p class="cz-cat-label" id="czLockLabel">Lock</p><div class="cz-radios cz-notelist" role="radiogroup" aria-labelledby="czLockLabel" data-radios="lock">${noteOpt('lock', LOCKS)}</div></div>` : ''}
            <div class="cz-detail"><p class="cz-noglass" id="czPullNote" hidden>This design comes with a long stainless pull handle.</p>${vizNote}</div>
          </section>
          <section class="cz-tp" role="tabpanel" id="czPanel-finish" aria-labelledby="czTab-finish" hidden>
            <div class="cz-radios" role="radiogroup" aria-label="Finish" data-radios="finish"><div class="cz-chips cz-chips--swatch">${FIN.map(f => chip('finish', f.id, f.label, '', 'cz-chip--swatch')).join('')}</div></div>
            <div class="cz-detail">${vizNote}</div>
          </section>
        </div>
        </div>
        <div class="cz-foot">
          <p class="cz-summary"><span class="cz-sum-label">Your door</span><span id="czSummary" aria-live="polite"></span></p>
          <div class="cz-actions">
            <button type="button" class="btn btn-copper" id="czEnquire">Enquire about this design</button>
            <button type="button" class="btn btn-ghost" id="czSave">Save image</button>
          </div>
          <div class="cz-actions2">
            <button type="button" class="cz-textbtn" id="czShare">Copy link</button>
            <span class="cz-status" id="czStatus" role="status"></span>
          </div>
          <details class="cz-files" id="czFiles" name="czfoot" hidden><summary>Drawings &amp; 3D files</summary>
            <div class="cz-files-b">
              <div class="cz-file"><button type="button" class="cz-filebtn" id="czDxf" data-file="dxf">CAD drawing (DXF)</button><span class="cz-file-n">Millimetres, most CAD programs</span></div>
              <div class="cz-file"><button type="button" class="cz-filebtn" id="czSvg" data-file="svg">Drawing (SVG)</button><span class="cz-file-n">Scalable drawing</span></div>
              <div class="cz-file" data-needs="toFreeCAD"><button type="button" class="cz-filebtn" id="czFcad" data-file="fcmacro">FreeCAD model (.FCMacro)</button><span class="cz-file-n">Real solids, in millimetres</span></div>
              <div class="cz-file" data-needs="exportGLB"><button type="button" class="cz-filebtn" id="czGlb" data-file="glb">3D model (.glb)</button><span class="cz-file-n">About 10 MB</span></div>
            </div>
            <p class="cz-file-help" data-needs="toFreeCAD">FreeCAD: open FreeCAD → Macro → Macros… → choose the file → Execute. Sizes and choices are listed in the Parameters sheet; a flush door's leaf resizes from it.</p>
            <p class="cz-file-help" data-needs="exportGLB">3D model: opens in Blender, SketchUp, FreeCAD 1.0+, Windows 3D Viewer.</p>
          </details>
          <details class="cz-where" name="czfoot"><summary>Where to buy · ${(RDA.resellers || []).length} Sydney resellers</summary><ul>${resellers}</ul></details>
        </div>
      </div>
    </div>
  </div>`;

  Object.assign(UI, {
    stage: $('#czStage'), view: $('#czView'), xfade: $('#czXfade'), photo: $('#czPhoto'), pframe: $('#czPframe'),
    pbg: $('#czPbg'), pdoor: $('#czPdoor'), pdoorwrap: $('#czPdoorwrap'), pquad: $('#czPquad'), pdivider: $('#czPdivider'),
    loupe: $('#czLoupe'), drop: $('#czDrop'), photoTools: $('#czPhotoTools'), capCode: $('#czCapCode'), capName: $('#czCapName'),
    viewtools: $('#czViewtools'), summary: $('#czSummary'), open: $('#czOpen'), status: $('#czStatus'), perror: $('#czPerror'),
    sidewrap: $('.cz-sidewrap', root), lightwrap: $('.cz-lightwrap', root),
    plate: $('#czPlate'), plateImg: $('#czPlateImg'), plateShadow: $('#czPlateShadow'), plateRef: $('#czPlateRef'), plateDbg: /[?&]platedbg/.test(location.search) ? $('#czPlateDbg') : null,
    custom: HAS_CUSTOM ? $('#czCustom') : null, editor: $('#czEditor'), elev: $('#czElev'), elevRoot: $('#czElevRoot'), catalogue: $('#czCatalogue'), enquire: $('#czEnquire'), save: $('#czSave'),
  });
}

/* ══════════════════════════════════════════════════════════════════
   Procedural textures (canvas)
   ══════════════════════════════════════════════════════════════════ */
function texFrom(c, { srgb = true, repeat = [1, 1] } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 8;
  return t;
}
const rgb = (r, g, b) => `rgb(${clamp(r | 0, 0, 255)},${clamp(g | 0, 0, 255)},${clamp(b | 0, 0, 255)})`;
function blotches(g, w, h, n, r, colors, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, rad = rmin + r() * (rmax - rmin);
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const col = colors[(r() * colors.length) | 0];
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.save(); g.translate(dx, dy); g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.restore(); }
  }
}
function speckle(g, w, h, n, r, colors, smax = 2) {
  for (let i = 0; i < n; i++) { g.fillStyle = colors[(r() * colors.length) | 0]; const s = .6 + r() * smax; g.fillRect(r() * w, r() * h, s, s); }
}
/* soft blur that works everywhere: draw small then scale up with smoothing */
function softBlur(c, f = 8) {
  const s = mkCanvas(Math.max(2, c.width / f | 0), Math.max(2, c.height / f | 0)), sg = s.getContext('2d');
  sg.imageSmoothingQuality = 'high'; sg.drawImage(c, 0, 0, s.width, s.height);
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height);
  return c;
}

const TX = {};
function plasterTex() {
  if (TX.plaster) return TX.plaster;
  const S = 512, c = mkCanvas(S, S), g = c.getContext('2d'), r = rng(13);
  g.fillStyle = '#e4e0d9'; g.fillRect(0, 0, S, S);
  blotches(g, S, S, 50, r, ['rgba(120,112,100,.025)', 'rgba(255,255,255,.035)'], 40, 160);
  speckle(g, S, S, 9000, r, ['rgba(90,84,74,.05)', 'rgba(255,255,255,.08)'], 1);
  const b = mkCanvas(S, S), gb = b.getContext('2d'); gb.fillStyle = '#808080'; gb.fillRect(0, 0, S, S);
  speckle(gb, S, S, 16000, r, ['rgba(60,60,60,.18)', 'rgba(210,210,210,.18)'], 1.2);
  return (TX.plaster = { map: texFrom(c), bump: texFrom(b, { srgb: false }), tile: [2.4, 2.4] });
}
function studioFloorTex() {
  if (TX.sfloor) return TX.sfloor;
  const S = 512, c = mkCanvas(S, S), g = c.getContext('2d'), r = rng(73);
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  blotches(g, S, S, 60, r, ['rgba(0,0,0,.05)', 'rgba(255,255,255,.05)'], 30, 140);
  speckle(g, S, S, 14000, r, ['rgba(0,0,0,.08)', 'rgba(255,255,255,.08)'], 1.2);
  return (TX.sfloor = { map: texFrom(c, { repeat: [10, 10] }) });
}
/* Interior "card" seen through glass: a soft, out-of-focus hallway or garden. */
function cardTex(kind, sharp = false) {
  const key = 'card' + kind + (sharp ? 's' : '');
  if (TX[key]) return TX[key];
  const W = 512, H = 640, c = mkCanvas(W, H), g = c.getContext('2d');
  if (kind === 'warm') {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#5a4636'); bg.addColorStop(.6, '#9a7a5c'); bg.addColorStop(.62, '#6a4c34'); bg.addColorStop(1, '#3e2a1c');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const lamp = g.createRadialGradient(350, 300, 0, 350, 300, 300); lamp.addColorStop(0, 'rgba(255,236,200,1)'); lamp.addColorStop(.18, 'rgba(255,214,160,.75)'); lamp.addColorStop(1, 'rgba(255,190,120,0)');
    g.fillStyle = lamp; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(46,32,22,.85)'; g.fillRect(70, 360, 190, 20); g.fillRect(84, 380, 10, 150); g.fillRect(236, 380, 10, 150); // hall table
    g.fillStyle = 'rgba(255,230,190,.9)'; g.beginPath(); g.moveTo(150, 290); g.lineTo(190, 290); g.lineTo(200, 330); g.lineTo(140, 330); g.closePath(); g.fill(); // lamp shade
    g.fillStyle = 'rgba(60,44,30,.6)'; g.fillRect(300, 120, 140, 110); g.fillStyle = 'rgba(190,160,120,.5)'; g.fillRect(310, 130, 120, 90); // artwork
  } else {
    const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#cfe0ee'); bg.addColorStop(.45, '#e6eef2'); bg.addColorStop(.5, '#7d9064'); bg.addColorStop(.75, '#5d7448'); bg.addColorStop(1, '#b8b2a6');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const r = rng(5); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${60 + r() * 40},${90 + r() * 40},${50 + r() * 30},.55)`; g.beginPath(); g.arc(r() * W, 230 + r() * 120, 30 + r() * 60, 0, 7); g.fill(); }
  }
  if (!sharp) softBlur(c, 10);
  const t = texFrom(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return (TX[key] = t);
}

/* World-mapped box: UVs in metres so brick bond / tiles line up across separate boxes. */
function worldBox(w, h, d, cx, cy, cz, mat, tile = [1, 1], { cast = true, receive = true } = {}) {
  const geo = new THREE.BoxGeometry(w, h, d); geo.translate(cx, cy, cz);
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i));
    if (ax > .5) uv.setXY(i, z / tile[0], y / tile[1]);
    else if (ay > .5) uv.setXY(i, x / tile[0], z / tile[1]);
    else uv.setXY(i, x / tile[0], y / tile[1]);
  }
  const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive;
  return m;
}

/* ══════════════════════════════════════════════════════════════════
   Engine: renderer, composer, camera, controls
   ══════════════════════════════════════════════════════════════════ */
const G = {
  ready: false, running: false, visible: false, near: false, door: null, doorKey: '', angle: 0,
  last: performance.now(), fly: null, shot: 'full', lastInteract: performance.now(), idleT: 0, look: 0, lookTarget: 0,
};

const FinishShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: .22 }, uGrain: { value: .025 }, uGrade: { value: 0 }, uSat: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  // uGrade: the plates' noir split (teal shadows, amber highlights), on premultiplied colour; grain scales with coverage
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uGrade, uSat; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + uTime) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 q = vUv - .5; float v = 1. - uVig * smoothstep(.2, .85, length(q * vec2(1.1, 1.))); c.rgb *= v;
      if (uGrade > 0. && c.a > .001) { vec3 s = c.rgb / c.a; float l = dot(s, vec3(.2126, .7152, .0722)); s = max(mix(vec3(l), s, mix(1., uSat, smoothstep(.12, .55, l))), 0.); // AgX in three desaturates warm highlights more than Blender's look
        vec3 tint = mix(vec3(.93, 1., 1.05), vec3(1.05, 1., .92), smoothstep(.06, .5, l)); c.rgb = mix(s, s * tint, uGrade) * c.a; }
      c.rgb += (h(vUv * 913.) - .5) * uGrain * c.a; gl_FragColor = c; }`,
};

/* photographed studio environment when the engine has it (falls back to the procedural one) */
async function studioEnv(r, scene, intensity) {
  if (typeof D3.hdrEnvironment === 'function') {
    try { const t = await D3.hdrEnvironment(r, scene, 'assets/env/brown_photostudio_02_1k.hdr', intensity); G.hdr = true; return t; }
    catch (e) { console.warn('[customiser] HDR environment failed, using the studio one', e); }
  }
  return studioEnvironment(r, scene, 1, { warmth: 0 });
}
/* a real timber scan landed: redraw, and redo thumbnails that were made with the procedural grain */
let scanTimer = 0;
function onTimberScan() {
  if (G.ready && !G.running && state.mode !== 'photo') renderNow();
  clearTimeout(scanTimer);
  scanTimer = setTimeout(() => {
    if (T.stale || !D3.timberScanReady) { T.stale = false; T.cache.clear(); T.fresh = true; $$('img[data-key]', root).forEach(i => { i.dataset.key = ''; }); refreshThumbs(); }
    if (state.mode === 'photo') renderPhotoDoor();
  }, 700);
}
async function initEngine() {
  RectAreaLightUniformsLib.init();
  const r = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  r.setClearColor(0x000000, 0); // transparent where nothing is drawn: the porch plate shows through in the house view
  r.setPixelRatio(dprCap());
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  UI.view.appendChild(r.domElement);
  r.domElement.setAttribute('aria-hidden', 'true');
  r.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); clearTimeout(G.lostT); G.lostT = setTimeout(() => { if (r.getContext().isContextLost()) { stop(); showStill(); } }, 2500); });
  r.domElement.addEventListener('webglcontextrestored', () => clearTimeout(G.lostT));
  G.renderer = r;

  G.camera = new THREE.PerspectiveCamera(30, 1, .1, 30);
  G.controls = new OrbitControls(G.camera, r.domElement);
  Object.assign(G.controls, { enableDamping: true, dampingFactor: .075, enablePan: false, rotateSpeed: .55, zoomSpeed: .6 });
  G.controls.addEventListener('start', () => { G.lastInteract = performance.now(); G.fly = null; G.idleT = 0; G.orbiting = true; });
  G.controls.addEventListener('end', () => { G.orbiting = false; });

  G.studio = buildStudio();
  G.plate = buildPlate();
  G.envStudio = await studioEnv(r, G.studio.scene, .6);
  G.studio.scene.environmentIntensity = G.hdr ? .85 : .6;
  if (D3.timberEvents) D3.timberEvents.addEventListener('scan', onTimberScan);

  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: isMobile() ? 2 : 4 });
  G.composer = new EffectComposer(r, rt);
  G.renderPass = new RenderPass(G.studio.scene, G.camera);
  G.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .45, .9);
  G.finish = new ShaderPass(FinishShader);
  G.composer.addPass(G.renderPass);
  if (!isMobile()) {
    // ground-truth ambient occlusion: the joinery, reveals and hardware sit in their own soft shadow
    G.ao = new GTAOPass(G.studio.scene, G.camera, 256, 256);
    G.ao.blendIntensity = 1;
    G.ao.updateGtaoMaterial({ radius: .18, distanceExponent: 1.2, thickness: 1.2, scale: 1, samples: 16, distanceFallOff: 1 });
    G.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16 });
    G.composer.addPass(G.ao);
  }
  G.composer.addPass(G.bloom); G.composer.addPass(new OutputPass()); G.composer.addPass(G.finish);

  resize();
  new ResizeObserver(() => { resize(); if (state.mode === 'photo') layoutPhoto(); }).observe(UI.view);
  initDoorDrag();
  G.ready = true;
}

function resize() {
  if (!G.renderer) return;
  const box = layoutPlate(plateMode());
  const w = Math.max(2, box ? box.w : UI.view.clientWidth), h = Math.max(2, box ? box.h : UI.view.clientHeight);
  G.renderer.setPixelRatio(dprCap());
  G.renderer.setSize(w, h, false);
  G.composer.setPixelRatio(dprCap()); G.composer.setSize(w, h);
  G.camera.aspect = box ? PL.aspect : w / h; G.camera.updateProjectionMatrix();
  UI.xfade.width = G.renderer.domElement.width; UI.xfade.height = G.renderer.domElement.height;
  if (box) plateCam();
  else if (G.door && G.shot === 'full' && !G.fly) applyLimits(rigFor(), false);
  if (!G.running && G.ready && state.mode !== 'photo') renderNow();
}

function activeScene() { return plateMode() ? G.plate : G.studio; }

function syncControls() { if (G.fly) G.camera.lookAt(G.controls.target); else G.controls.update(); }
function setPassScene() {
  const sc = activeScene().scene;
  G.renderPass.scene = sc; if (G.ao) G.ao.scene = sc;
}
function renderNow() {
  if (!G.ready || !G.booted) return; // the first frame waits for the boot's precompile
  setPassScene();
  syncControls();
  G.composer.render();
}

function frame() {
  if (!G.running) return;
  requestAnimationFrame(frame);
  const now = performance.now(), dt = Math.min((now - G.last) / 1000, .1); G.last = now;
  if (now - pageScrollT < 180 && !G.fly) return;
  updateFly(now);
  updateIdle(dt, now);
  updateOpen(dt);
  G.finish.uniforms.uTime.value = (G.finish.uniforms.uTime.value + dt) % 100;
  setPassScene();
  syncControls();
  G.composer.render();
  if (UI.plateDbg && plateMode() && now - (G.dbgT || 0) > 500) { G.dbgT = now; drawPlateDbg(); }
  if (UI.stage.classList.contains('is-loading') && G.door && !G.building) UI.stage.classList.remove('is-loading');
}
function start() {
  if (!G.booted || G.running || !G.visible || document.hidden || state.mode === 'photo') return;
  G.running = true; G.last = performance.now(); requestAnimationFrame(frame);
}
function stop() { G.running = false; }

/* ══════════════════════════════════════════════════════════════════
   Studio: neutral cyclorama, display wall, softbox key, fill, rim
   ══════════════════════════════════════════════════════════════════ */
function cycGeometry() {
  const prof = [], R = 3, F = 6, top = 10, seg = 14;
  // symmetric "tunnel" cyc: back cove at -z and front cove at +z so the inside view works too
  prof.push([F + R, top]);
  for (let i = 0; i <= seg; i++) { const a = Math.PI / 2 - i / seg * Math.PI / 2; prof.push([F + Math.sin(a) * R, R - Math.cos(a) * R]); }
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI / 2; prof.push([-F - Math.sin(a) * R, R - Math.cos(a) * R]); }
  prof.push([-F - R, top]);
  const W = 34, pos = [], idx = [];
  prof.forEach(([z, y]) => { pos.push(-W / 2, y, z, W / 2, y, z); });
  for (let i = 0; i < prof.length - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const uv = []; prof.forEach(([z]) => uv.push(-W / 2 / 4, z / 4, W / 2 / 4, z / 4)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

function buildStudio() {
  const scene = new THREE.Scene();
  const bgc = mkCanvas(4, 256), bgg = bgc.getContext('2d'), bgr = bgg.createLinearGradient(0, 0, 0, 256);
  bgr.addColorStop(0, '#1a1512'); bgr.addColorStop(1, '#0c0a09'); bgg.fillStyle = bgr; bgg.fillRect(0, 0, 4, 256);
  scene.background = texFrom(bgc);
  const cyc = new THREE.Mesh(cycGeometry(), new THREE.MeshStandardMaterial({ color: 0xb3afa9, roughness: .66, metalness: 0, map: studioFloorTex().map, envMapIntensity: .6 }));
  cyc.material.map.repeat.set(1, 1);
  cyc.receiveShadow = true; scene.add(cyc);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xdcd8d1, roughness: .9, map: plasterTex().map, bumpMap: plasterTex().bump, bumpScale: .25 });
  const wall = new THREE.Group(); scene.add(wall);

  // Rig: rotated 180° for the inside view so the key always lights the face we look at.
  const rig = new THREE.Group(); scene.add(rig);
  // softbox (soft gradient on the wall) + a 5200 K directional key, 35° up and 40° to the side, that casts the shadows
  const key = new THREE.RectAreaLight(0xfff4e8, 5, 1.6, 2.4); key.position.set(-2.4, 2.2, 2.6); key.lookAt(0, 1.1, 0); rig.add(key);
  const el = THREE.MathUtils.degToRad(35), az = THREE.MathUtils.degToRad(40);
  const keyShadow = new THREE.DirectionalLight(0xffe9d6, 2.5); keyShadow.position.set(-Math.sin(az) * Math.cos(el) * 6, Math.sin(el) * 6 + .9, Math.cos(az) * Math.cos(el) * 6);
  const sm = isMobile() ? 2048 : 4096;
  keyShadow.castShadow = true; keyShadow.shadow.mapSize.set(sm, sm);
  Object.assign(keyShadow.shadow.camera, { left: -2.8, right: 2.8, top: 3.6, bottom: -.8, near: .5, far: 14 });
  keyShadow.shadow.radius = 4; keyShadow.shadow.blurSamples = 16; keyShadow.shadow.bias = -.0002; keyShadow.shadow.normalBias = .02;
  keyShadow.target.position.set(0, .9, 0); rig.add(keyShadow, keyShadow.target);
  const fill = new THREE.RectAreaLight(0xeef2ff, 1.6, 2.4, 2.4); fill.position.set(3.2, 1.6, 3.4); fill.lookAt(0, 1.1, 0); rig.add(fill);
  // 7000 K rim from the side, grazing the stile and frame edge
  const rim = new THREE.RectAreaLight(0xdfe8ff, 6, .9, 2.6); rim.position.set(2.7, 1.6, .55); rim.lookAt(0, 1.2, -.2); rig.add(rim);
  const top = new THREE.RectAreaLight(0xffffff, 1.2, 3, 1.5); top.position.set(0, 4.2, 1.6); top.lookAt(0, 0, 1.4); rig.add(top);
  // warm interior card + spill through the opening when the door opens
  const card = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.9), new THREE.MeshBasicMaterial({ map: cardTex('warm'), color: new THREE.Color(1.9, 1.9, 1.9) }));
  card.position.set(0, 1.4, -1.25); rig.add(card);
  const spill = new THREE.SpotLight(0xffc890, 0, 6, .62, .8, 1.4); spill.position.set(0, 2.0, -.25); spill.target.position.set(0, 0, 1.8); rig.add(spill, spill.target);
  scene.add(new THREE.HemisphereLight(0xf2f0ec, 0x3a3836, .18));
  return { scene, wall, wallMat, rig, card, spill, key, fill, rim };
}

/* display wall with an opening sized from the door (single or sidelight models) */
function fitStudioWall(sz) {
  const S = G.studio, totalW = sz.totalW; S.wall.clear();
  const x0 = -totalW / 2 - JAMB - GAP - .003, x1 = totalW / 2 + JAMB + GAP + .003, yTop = fullH(sz) + GAP + JAMB + .003;
  // outside face stands 90 mm proud of the frame (a plaster reveal); inside face is flush with the frame and trimmed with architraves
  const WW = Math.max(6.4, totalW + 4), WH = Math.max(3.1, yTop + .5), z0 = -.085, z1 = .045 + .09, d = z1 - z0, cz = (z0 + z1) / 2, tile = plasterTex().tile;
  S.wall.add(worldBox(x0 + WW / 2, WH, d, (-WW / 2 + x0) / 2, WH / 2, cz, S.wallMat, tile));
  S.wall.add(worldBox(WW / 2 - x1, WH, d, (x1 + WW / 2) / 2, WH / 2, cz, S.wallMat, tile));
  S.wall.add(worldBox(x1 - x0, WH - yTop, d, 0, (yTop + WH) / 2, cz, S.wallMat, tile));
  // a skirting on both faces keeps it reading as a real wall
  const sk = new THREE.MeshStandardMaterial({ color: 0xefece6, roughness: .6 });
  [[-WW / 2, x0 - .066], [x1 + .066, WW / 2]].forEach(([a, b]) => S.wall.add(worldBox(b - a, .09, .018, (a + b) / 2, .045, z0 - .009, sk)));
  [[-WW / 2, x0], [x1, WW / 2]].forEach(([a, b]) => S.wall.add(worldBox(b - a, .09, .018, (a + b) / 2, .045, z1 + .009, sk)));
  const AW = .066, AT = .018, az = z0 - AT / 2;
  S.wall.add(worldBox(AW, yTop + AW, AT, x0 - AW / 2, (yTop + AW) / 2, az, sk), worldBox(AW, yTop + AW, AT, x1 + AW / 2, (yTop + AW) / 2, az, sk));
  S.wall.add(worldBox(x1 - x0 + 2 * AW, AW, AT, 0, yTop + AW / 2, az, sk));
  S.card.scale.x = Math.max(1, (totalW + 1.6) / 3.4); S.card.scale.y = Math.max(1, (yTop + .6) / 2.9); S.card.position.y = 1.4 * S.card.scale.y;
}

/* ══════════════════════════════════════════════════════════════════
   House: a photoreal porch plate (rendered in Blender with only the door
   leaf removed: the frame, stops, sill and lit hallway are in the plate)
   with the live leaf camera-matched into the opening.
   The plate is an <img> laid out with object-fit: cover maths; the WebGL
   canvas is sized and placed to exactly the same 16:9 box, transparent, so
   the two can never drift. Lights, camera and opening come from plate.json.
   No plate on the server → no house view at all (the studio is shown):
   a bad fallback is worse than none.
   ══════════════════════════════════════════════════════════════════ */
const PLATE_DIR = 'film/plates/';
const PL = {
  ok: false, done: false, probe: null, loaded: null, aspect: 16 / 9, natW: 1920, natH: 1080,
  img: 'porch_night_nodoor.webp', ref: 'porch_night_door.webp', shadow: 'porch_night_shadow.webp', hasShadow: false, day: null,
  // defaults = the brief; plate.json replaces them. three.js metres: three(x, y, z) = blender(x, z, -y)
  cam: { pos: [0, 1.5, 7.3], target: [0, 1.35, 0], vfov: 22.8952 },
  leaf: { x0: -.5, x1: .5, y0: .19, y1: 2.53, face: 0, t: .04, hinge: 'right' },
  stops: { x0: -.491, x1: .491, y0: .186, y1: 2.521, front: .0555 }, // the plate's exterior stops: everything is seen through them
  leafPx: null, lights: [],
  exposure: Math.pow(2, .85), // Blender: AgX, exposure 0.85 EV
  lightScale: 1, fill: .35, grade: 1, sat: 1, env: 0, grain: .02, // grain .02 = ±1 %
};
const plateMode = () => state.mode === 'house' && PL.ok;
const b2t = v => [v[0], v[2], -v[1]]; // Blender (Z up, +Y into the house) → three.js
function readPlateJSON(j) {
  if (!j || typeof j !== 'object') return;
  const num = v => typeof v === 'number' && isFinite(v);
  const vec = v => Array.isArray(v) && v.length >= 3 && v.slice(0, 3).every(num) ? v.slice(0, 3) : null;
  const im = j.image || {};
  if (num(im.width) && num(im.height)) { PL.natW = im.width; PL.natH = im.height; }
  const c = j.camera || {}, D = THREE.MathUtils, aspect = PL.natW / PL.natH;
  if (vec(c.position)) PL.cam.pos = b2t(c.position);
  if (vec(c.target)) PL.cam.target = b2t(c.target);
  if (num(c.vertical_fov_deg)) PL.cam.vfov = c.vertical_fov_deg;
  else if (num(c.lens_mm)) { const half = Math.atan((c.sensor_width_mm || 36) / 2 / c.lens_mm); PL.cam.vfov = D.radToDeg(2 * Math.atan(Math.tan(half) / aspect)); }
  const l = j.door_leaf || {};
  if (num(l.left_x) && num(l.right_x)) { PL.leaf.x0 = l.left_x; PL.leaf.x1 = l.right_x; }
  if (num(l.bottom_z) && num(l.top_z)) { PL.leaf.y0 = l.bottom_z; PL.leaf.y1 = l.top_z; }
  if (num(l.exterior_face_y)) PL.leaf.face = -l.exterior_face_y;
  if (num(l.thickness)) PL.leaf.t = l.thickness;
  if (typeof l.hinge_side === 'string') PL.leaf.hinge = /left/i.test(l.hinge_side.split(' ')[0]) ? 'left' : 'right';
  const s = (j.opening || {}).visible_inside_exterior_stops || {}, o = (j.opening || {}).between_jambs || {};
  if (num(s.left_x)) Object.assign(PL.stops, { x0: s.left_x, x1: s.right_x, y1: s.top_z, front: -(s.stop_front_face_y ?? -.0555) });
  if (num(o.bottom_z_sill_top)) PL.stops.y0 = o.bottom_z_sill_top;
  const r = j.door_leaf_rect_px; if (r && num(r.left)) PL.leafPx = r;
  const L = j.lights && typeof j.lights === 'object' ? Object.values(j.lights) : [];
  PL.lights = L.filter(x => x && vec(x.position) && num(x.watts_blender)).map(x => ({
    name: String(x.name || ''), type: String(x.type || 'POINT').toUpperCase(), pos: b2t(x.position), dir: vec(x.direction) ? b2t(x.direction) : [0, -1, 0],
    rgb: vec(x.color_linear_rgb) || [1, 1, 1], watts: x.watts_blender, angle: num(x.spot_angle_deg) ? x.spot_angle_deg : 45, blend: num(x.spot_blend) ? x.spot_blend : .2,
    size: Array.isArray(x.size_m) ? x.size_m : [.3, .3],
  }));
}
const headOK = url => fetch(url, { method: 'HEAD', cache: 'no-cache' }).then(r => r.ok && !/text\/html/.test(r.headers.get('content-type') || '')).catch(() => false);
function probePlate() {
  if (PL.probe) return PL.probe;
  PL.probe = (async () => {
    PL.ok = await headOK(PLATE_DIR + PL.img);
    if (PL.ok) {
      try { const r = await fetch(PLATE_DIR + 'plate.json', { cache: 'no-cache' }); if (r.ok) readPlateJSON(await r.json()); }
      catch (e) { console.warn('[customiser] plate.json could not be read; using the default camera', e); }
      PL.hasShadow = await headOK(PLATE_DIR + PL.shadow);
    }
    PL.done = true; PL.aspect = PL.natW / PL.natH;
    onPlateProbed();
    return PL.ok;
  })();
  return PL.probe;
}
/* house view and the photo sample only appear once the plate is known to be there */
function onPlateProbed() {
  $$('[data-group="mode"] [data-value="house"]', root).forEach(b => { b.hidden = !PL.ok; });
  if (!PL.ok && state.mode === 'house') apply({ mode: 'studio' }, { fromUser: false });
  if (state.mode === 'photo' && !P.natW) setMode('photo');
  syncUI();
}
function loadPlateImage() {
  const want = PLATE_DIR + PL.img;
  if (PL.loaded && PL.loaded.src === want) return PL.loaded.p;
  const img = UI.plateImg;
  const p = new Promise(res => {
    img.onload = () => res(img.naturalWidth > 0); img.onerror = () => res(false);
    img.src = want;
    if (img.complete && img.naturalWidth) res(true);
  }).then(ok => {
    if (!ok) return false;
    PL.natW = img.naturalWidth; PL.natH = img.naturalHeight; PL.aspect = PL.natW / PL.natH;
    const t = G.plate.tex; t.image = img; t.needsUpdate = true;
    return true;
  });
  PL.loaded = { src: want, p };
  if (PL.hasShadow) { UI.plateShadow.src = PLATE_DIR + PL.shadow; UI.plateShadow.hidden = false; } else UI.plateShadow.hidden = true;
  return p;
}
function buildPlate() {
  const scene = new THREE.Scene(); scene.background = null;
  // the hallway seen through the opening, projected from the camera onto a card: drawn only into
  // three.js's transmission buffer, so glass in the leaf refracts the real hallway behind it
  const tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(6, 5), new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, uInv: { value: 1 } },
    vertexShader: 'varying vec4 vClip; void main(){ vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = vClip; }',
    fragmentShader: 'uniform sampler2D map; uniform float uInv; varying vec4 vClip; void main(){ vec2 uv = vClip.xy / vClip.w * .5 + .5; gl_FragColor = vec4(texture2D(map, uv).rgb * uInv, 1.); }',
  }));
  card.onBeforeRender = r => {
    const rt = r.getRenderTarget(), inTransmission = !!rt && rt !== G.composer.readBuffer && rt !== G.composer.writeBuffer;
    card.material.colorWrite = card.material.depthWrite = inTransmission;
  };
  scene.add(card);
  // holdout: an invisible wall on the front face of the plate's stops, with a hole the size of what the
  // stops let you see. It writes depth only, so the leaf edges tuck behind the real stops and the leaf
  // disappears behind the real jamb as it swings in.
  const holdout = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false }));
  holdout.renderOrder = -10; scene.add(holdout);
  const rig = new THREE.Group(); scene.add(rig);
  // soft bounce from the brick, sill and soffit (Cycles has it; we fake it)
  const hemi = new THREE.HemisphereLight(0xffb27a, 0x3a2416, 1); scene.add(hemi);
  return { scene, card, tex, holdout, rig, hemi, built: '' };
}
/* every plate.json light becomes the matching three.js light. Blender watts → W/(4π) (radiometric, as
   Cycles uses), times one overall scale matched by eye against porch_night_door.webp */
function fitPlateRig() {
  const S = G.plate, sig = JSON.stringify([PL.lights, PL.lightScale]);
  S.hemi.intensity = PL.fill;
  S.card.position.set((PL.leaf.x0 + PL.leaf.x1) / 2, 2, PL.leaf.face - 1.6);
  const st = PL.stops, shape = new THREE.Shape([[-8, -3], [8, -3], [8, 8], [-8, 8]].map(([x, y]) => new THREE.Vector2(x, y)));
  shape.holes.push(new THREE.Path([[st.x0, st.y0], [st.x0, st.y1], [st.x1, st.y1], [st.x1, st.y0]].map(([x, y]) => new THREE.Vector2(x, y))));
  S.holdout.geometry.dispose(); S.holdout.geometry = new THREE.ShapeGeometry(shape); S.holdout.position.z = st.front;
  if (S.built === sig) return;
  S.built = sig;
  S.rig.children.slice().forEach(l => { S.rig.remove(l); l.shadow?.map?.dispose(); l.dispose?.(); });
  const k = PL.lightScale / (4 * Math.PI), centre = new THREE.Vector3((PL.leaf.x0 + PL.leaf.x1) / 2, (PL.leaf.y0 + PL.leaf.y1) / 2, PL.leaf.face);
  PL.lights.forEach(L => {
    const col = new THREE.Color().setRGB(L.rgb[0], L.rgb[1], L.rgb[2], THREE.LinearSRGBColorSpace);
    const p = new THREE.Vector3(...L.pos), d = new THREE.Vector3(...L.dir).normalize();
    let light;
    if (L.type === 'SPOT') {
      light = new THREE.SpotLight(col, L.watts * k, 0, THREE.MathUtils.degToRad(L.angle / 2), L.blend, 2);
      light.position.copy(p); light.target.position.copy(p.clone().add(d)); S.rig.add(light.target);
      // the lights that reach the door face cast shadows (pull handle stand-offs, panel mouldings)
      if (p.distanceTo(centre) < 2.5) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -.0003; light.shadow.normalBias = .015; light.shadow.radius = 3; light.shadow.camera.near = .05; light.shadow.camera.far = 6; }
    } else if (L.type === 'AREA') {
      light = new THREE.RectAreaLight(col, L.watts * PL.lightScale / (Math.PI * L.size[0] * L.size[1]), L.size[0], L.size[1]);
      light.position.copy(p); light.lookAt(p.clone().add(d));
    } else {
      light = new THREE.PointLight(col, L.watts * k, 0, 2); light.position.copy(p);
    }
    light.name = L.name; S.rig.add(light);
  });
}
/* the leaf in the house view is always built at the porch's own opening, hinged where the plate's
   hinges are, without sidelights: so it is exactly where the rendered leaf was */
function plateDoorOpts(o) {
  const lf = PL.leaf, size = [Math.round((lf.y1 - lf.y0) * 1000), Math.round((lf.x1 - lf.x0) * 1000), Math.round(lf.t * 1000)];
  const out = { ...o, size, hand: lf.hinge, frame: false, contactShadow: false, interior: false };
  if (state.source === 'custom') Object.assign(out, { sidelights: 'none', toplight: 0 });
  return out;
}
function plateNote() {
  const lf = PL.leaf, H = Math.round((lf.y1 - lf.y0) * 1000), W = Math.round((lf.x1 - lf.x0) * 1000), bits = [];
  const o = currentDoorOpts(), sz = o.size || [H, W];
  if (sz[0] !== H || sz[1] !== W) bits.push(`at the porch's ${H} × ${W} opening`);
  if ((o.hand || 'left') !== lf.hinge) bits.push(`hinged ${lf.hinge}`);
  if (state.source === 'custom' && (C.sidelights !== 'none' || C.toplight)) bits.push('without sidelights or toplight');
  else if (state.source !== 'custom' && /sidelights/.test(getModel(state.code).pattern || '')) bits.push('without its sidelights');
  return bits.length ? 'Shown ' + bits.join(', ') : '';
}
function fitPlateDoor(d) {
  const lf = PL.leaf, sz = d.userData.size, w = lf.x1 - lf.x0, h = lf.y1 - lf.y0;
  // a catalogue door with fixed sidelights is wider than the opening: shown scaled to fit
  const s = Math.min(1, w / sz.totalW, h / fullH(sz));
  d.scale.setScalar(s);
  d.position.set((lf.x0 + lf.x1) / 2 - sz.totalW * s / 2, lf.y0, lf.face - sz.t / 2 * s);
  const n = $('#czPlateNote'); if (n) { n.textContent = plateNote(); n.hidden = !n.textContent; }
}
function plateCam() {
  const c = PL.cam;
  G.fly = null; G.shot = 'full';
  G.camera.position.set(...c.pos); G.controls.target.set(...c.target);
  G.camera.fov = c.vfov; G.camera.aspect = PL.aspect; G.camera.lookAt(...c.target); G.camera.updateProjectionMatrix();
}
/* the 16:9 box that covers the stage (object-fit: cover), in stage pixels */
function plateBox() {
  const W = UI.stage.clientWidth || 1, H = UI.stage.clientHeight || 1, k = Math.max(W / PL.aspect, H);
  const w = k * PL.aspect, h = k;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}
function layoutPlate(on) {
  const els = [UI.view, UI.xfade, UI.plateImg, UI.plateShadow, UI.plateRef, UI.plateDbg];
  if (!on) { els.forEach(el => { if (el) el.style.cssText = ''; }); UI.plate.hidden = true; return null; }
  const b = plateBox();
  els.forEach(el => { if (el) Object.assign(el.style, { left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', right: 'auto', bottom: 'auto' }); });
  UI.plate.hidden = false;
  return b;
}
/* the shadow pass darkens the reveals and sill around a closed leaf; it fades out as the door opens */
function syncPlateShadow() { if (UI.plateShadow && !UI.plateShadow.hidden) UI.plateShadow.style.opacity = String(clamp(1 - G.angle / (OPEN_MAX * .35), 0, 1)); }
async function enterPlate() {
  UI.stage.classList.add('is-loading');
  const ok = await loadPlateImage();
  if (state.mode !== 'house') return;
  if (!ok) { PL.ok = false; onPlateProbed(); return; }
  fitPlateRig();
  G.plate.scene.environment = PL.env ? G.envStudio || null : null; G.plate.scene.environmentIntensity = PL.env; // the porch has no studio to reflect
  G.controls.enabled = false;
  if (G.ao) G.ao.enabled = false;
  G.bloom.enabled = false;
  G.finish.uniforms.uVig.value = 0; G.finish.uniforms.uGrain.value = PL.grain; G.finish.uniforms.uGrade.value = PL.grade; G.finish.uniforms.uSat.value = PL.sat;
  G.renderer.toneMapping = THREE.AgXToneMapping; G.renderer.toneMappingExposure = PL.exposure;
  await rebuildDoor({ transition: false });
  placeDoor(); resize(); plateCam(); syncPlateShadow();
  UI.stage.classList.remove('is-loading');
  renderNow(); fadeXfade(); start();
}
function leavePlate() {
  layoutPlate(false);
  G.controls.enabled = true;
  if (G.ao) G.ao.enabled = true;
  G.bloom.enabled = true;
  G.finish.uniforms.uGrain.value = .025; G.finish.uniforms.uGrade.value = 0; G.finish.uniforms.uSat.value = 1;
  G.renderer.toneMapping = THREE.NeutralToneMapping;
  const n = $('#czPlateNote'); if (n) n.hidden = true;
}
/* photo mode's sample: the same plate, with the corners already on the opening */
function plateQuad() {
  const st = PL.stops, cam = new THREE.PerspectiveCamera(PL.cam.vfov, PL.aspect, .1, 30);
  cam.position.set(...PL.cam.pos); cam.lookAt(...PL.cam.target); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const proj = (x, y) => { const v = new THREE.Vector3(x, y, PL.leaf.face).project(cam); return [(v.x + 1) / 2 * PL.natW, (1 - v.y) / 2 * PL.natH]; };
  // the photo door is drawn with its frame: put that frame over the plate's jambs and head
  const x0 = st.x0 - JAMB, x1 = st.x1 + JAMB, y0 = st.y0, y1 = st.y1 + JAMB;
  return [proj(x0, y1), proj(x1, y1), proj(x1, y0), proj(x0, y0)];
}
/* ?czdebug: A/B against the Blender reference render (same camera, real door), exposure and light nudges.
   ?platedbg: draws plate.json's leaf rectangle and the live leaf's projected outline, with the error in px. */
function initPlateDebug() {
  window.__cz = Object.assign(window.__cz || {}, { G, T, state, THREE, PL, plateCam, fitPlateRig, renderNow,
    composite: () => plateComposite().toDataURL('image/png'), leafErrorPx,
    tune: (o = {}) => { Object.assign(PL, o); if (plateMode()) { G.plate.built = ''; fitPlateRig(); G.renderer.toneMappingExposure = PL.exposure; G.finish.uniforms.uGrade.value = PL.grade; G.finish.uniforms.uSat.value = PL.sat; G.finish.uniforms.uGrain.value = PL.grain; G.plate.scene.environment = PL.env ? G.envStudio : null; G.plate.scene.environmentIntensity = PL.env; renderNow(); } } });
  const tools = $('#czViewtools'); if (!tools || $('#czPlateAB')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'cz-iconbtn cz-eye'; b.id = 'czPlateAB'; b.setAttribute('aria-pressed', 'false');
  b.innerHTML = '<span class="cz-eye-l">A/B reference</span>';
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on);
    UI.plateRef.src = PLATE_DIR + PL.ref; UI.plateRef.hidden = !on; UI.view.style.opacity = on ? '0' : '';
  });
  tools.prepend(b);
  const sync = () => { b.hidden = !plateMode(); }; sync();
  window.addEventListener('rda:customiser-change', sync);
}
/* the whole plate at its own resolution with the door rendered to match laid over it (download, A/B checks) */
function plateComposite() {
  const W = PL.natW, H = PL.natH;
  G.renderer.setPixelRatio(1); G.renderer.setSize(W, H, false); G.composer.setPixelRatio(1); G.composer.setSize(W, H);
  renderNow();
  const c = mkCanvas(W, H), g = c.getContext('2d');
  g.drawImage(UI.plateImg, 0, 0, W, H);
  if (!UI.plateShadow.hidden && UI.plateShadow.naturalWidth) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = +(UI.plateShadow.style.opacity || 1); g.drawImage(UI.plateShadow, 0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  g.drawImage(G.renderer.domElement, 0, 0, W, H);
  resize();
  return c;
}
function leafErrorPx() {
  if (!plateMode() || !G.door || !PL.leafPx) return null;
  const leaf = G.door.userData.leaf, box = new THREE.Box3();
  leaf.updateWorldMatrix(true, true);
  leaf.traverse(m => { if (m.isMesh && m.geometry && m.visible && !(m.material && m.material.metalness > .5)) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld); if (b.max.z > PL.leaf.face - .01) box.union(b); } });
  const p = (x, y) => { const v = new THREE.Vector3(x, y, PL.leaf.face).project(G.camera); return [(v.x + 1) / 2 * PL.natW, (1 - v.y) / 2 * PL.natH]; };
  const a = p(box.min.x, box.max.y), c = p(box.max.x, box.min.y), r = PL.leafPx;
  const live = { left: a[0], top: a[1], right: c[0], bottom: c[1] };
  return { live, ref: r, err: Math.max(...['left', 'top', 'right', 'bottom'].map(k => Math.abs(live[k] - r[k]))) };
}
function drawPlateDbg() {
  const cv = UI.plateDbg; if (!cv) return;
  const e = leafErrorPx(); cv.hidden = !e; if (!e) return;
  const b = plateBox(), k = b.w / PL.natW;
  cv.width = Math.round(b.w); cv.height = Math.round(b.h);
  const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height); g.lineWidth = 1;
  const R = (r, col) => { g.strokeStyle = col; g.strokeRect(r.left * k, r.top * k, (r.right - r.left) * k, (r.bottom - r.top) * k); };
  R(e.ref, '#00e5ff'); R(e.live, '#ff3d7f');
  g.fillStyle = '#fff'; g.font = '13px system-ui'; g.fillText(`leaf rect error ${e.err.toFixed(2)} px at ${PL.natW} wide · ${(e.err * k).toFixed(2)} px on screen`, e.ref.left * k, e.ref.top * k - 8);
  console.info('[customiser] plate alignment', JSON.stringify({ err: +e.err.toFixed(3), live: e.live, ref: e.ref }));
}

/* ══════════════════════════════════════════════════════════════════
   Door: build, install, transition, open
   ══════════════════════════════════════════════════════════════════ */
/* options for createDoor: a catalogue door, or the design from "Design your own" */
function currentDoorOpts() {
  if (state.source === 'custom') return customOpts();
  const o = { code: state.code, size: sizeMM(state.size), hand: state.hand, timber: state.timber, glass: state.glass, hardware: state.hardware, finish: state.finish, lock: state.lock, glassSafety: state.glassSafety };
  if (modelHasPull(getModel(state.code))) delete o.hardware; // the real door has a stainless pull
  return o;
}
/* what createDoor gets: in the studio the door with its frame; on the porch only the leaf, at the opening */
function buildOpts() { const o = currentDoorOpts(); return plateMode() ? plateDoorOpts(o) : { ...o, frame: true, contactShadow: true, interior: true }; }
const doorKey = () => JSON.stringify(buildOpts());
const isPullNow = () => state.source === 'custom' ? C.handle === 'pull' || C.spec.blocks.some(b => b.type === 'pull') : modelHasPull(getModel(state.code));
const seenTimbers = new Set();

async function rebuildDoor({ transition = true } = {}) {
  if (!G.ready) return;
  if (G.building) { G.rebuildQueued = true; return; }
  const key = doorKey();
  if (key === G.doorKey && G.door) return;
  G.building = true;
  if (transition && G.door && state.mode !== 'photo') captureXfade();
  const opts = buildOpts(), tKey = opts.timber + (opts.stain || '');
  const slow = !seenTimbers.has(tKey);
  if (slow) { UI.stage.classList.add('is-loading'); await nextPaint(); }
  // a timber whose scan is still on its way: wait for it briefly, so the door is built once, with the scan
  const tb = D3.doorTimberOf ? D3.doorTimberOf(opts) : null;
  if (tb && !D3.timberScanReady(tb)) {
    UI.stage.classList.add('is-loading');
    await within(D3.preloadTimberScans(tb), 2500);
  }
  let door;
  try { door = createDoor(opts); tameInterior(door); }
  catch (e) { console.warn('[customiser] door build failed', e); G.building = false; UI.stage.classList.remove('is-loading'); fadeXfade(); return; }
  seenTimbers.add(tKey);
  installDoor(door);
  if (state.source === 'custom') onDoorWarnings(door.userData.warnings || []);
  G.doorKey = key;
  G.building = false;
  if (!G.running) renderNow();
  UI.stage.classList.remove('is-loading');
  if (transition) fadeXfade();
  if (state.mode === 'photo') renderPhotoDoor();
  if (G.rebuildQueued) { G.rebuildQueued = false; rebuildDoor(); }
}

/* the engine's warm card behind the glass is replaced with a dim, neutral, blurred hallway tone,
   so frosted glass reads as glass (not a lit salmon disc) on dark paints too */
function tameInterior(door) {
  const card = door.getObjectByName('interiorCard'); if (!card) return;
  const c = mkCanvas(64, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#4a4038'); gr.addColorStop(.45, '#433a33'); gr.addColorStop(1, '#2a2622');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const lamp = g.createRadialGradient(40, 70, 0, 40, 70, 90); lamp.addColorStop(0, 'rgba(120,104,88,.35)'); lamp.addColorStop(1, 'rgba(120,104,88,0)');
  g.fillStyle = lamp; g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  card.material.map?.dispose(); card.material.map = t; card.material.color.setScalar(1); card.material.needsUpdate = true;
}
function installDoor(door) {
  const old = G.door;
  const prev = old ? old.userData.size : null;
  if (old) { old.parent && old.parent.remove(old); old.userData.dispose(); }
  G.door = door;
  door.traverse(m => { if (m.isMesh) { m.castShadow = m.castShadow || false; } });
  door.userData.leaf.rotation.y = G.angle;
  syncScreenEye();
  const sz = door.userData.size;
  const f = G.studioFit; // the studio wall is cut for the last studio door
  if (!plateMode() && (!f || Math.abs(sz.totalW - f.totalW) > 1e-4 || Math.abs(fullH(sz) - fullH(f)) > 1e-4)) { fitStudioWall(sz); G.studioFit = sz; }
  placeDoor();
}
/* security screen door: an eye button in the stage shows or hides it (it is still part of the design) */
let screenShown = true;
function syncScreenEye() {
  const scr = G.door && G.door.getObjectByName('securityScreen'), btn = $('#czScreenEye');
  if (scr) scr.visible = screenShown;
  if (!btn) return;
  btn.hidden = !scr;
  btn.setAttribute('aria-pressed', screenShown);
  btn.setAttribute('aria-label', screenShown ? 'Hide the security screen door' : 'Show the security screen door');
}
function placeDoor() {
  const d = G.door; if (!d) return;
  const totalW = d.userData.size.totalW, card = d.getObjectByName('interiorCard');
  if (card) card.visible = !plateMode();
  if (plateMode()) { G.plate.scene.add(d); fitPlateDoor(d); }
  else { G.studio.scene.add(d); d.position.set(-totalW / 2, -.002, 0); }
}

function captureXfade() {
  if (reduceMotion || !G.ready || !G.booted) return;
  renderNow();
  const c = UI.xfade, g = c.getContext('2d');
  if (c.width !== G.renderer.domElement.width) { c.width = G.renderer.domElement.width; c.height = G.renderer.domElement.height; }
  g.drawImage(G.renderer.domElement, 0, 0, c.width, c.height);
  c.style.transition = 'none'; c.style.opacity = '1';
}
function fadeXfade() {
  if (reduceMotion) return;
  requestAnimationFrame(() => requestAnimationFrame(() => { UI.xfade.style.transition = 'opacity .7s cubic-bezier(.22,.8,.2,1)'; UI.xfade.style.opacity = '0'; }));
}

function updateOpen(dt) {
  if (!G.door) return;
  const target = state.open * OPEN_MAX;
  G.angle += (target - G.angle) * (1 - Math.exp(-dt * 6));
  if (Math.abs(target - G.angle) < 1e-4) G.angle = target;
  G.door.userData.leaf.rotation.y = G.angle;
  if (plateMode()) syncPlateShadow();
  const k = G.angle / OPEN_MAX;
  G.studio.spill.intensity = 9 * k;
}

function setOpen(v, fromSlider = false) {
  state.open = clamp(v, 0, 1);
  if (!fromSlider) UI.open.value = Math.round(state.open * 100);
  UI.open.setAttribute('aria-valuetext', state.open < .02 ? 'Closed' : state.open > .98 ? 'Fully open' : Math.round(state.open * 100) + '% open');
  if (state.mode === 'photo') schedulePhotoRender();
}

/* drag on the door leaf to swing it */
function initDoorDrag() {
  const el = G.renderer.domElement, ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let drag = null, lastHover = 0;
  const hit = e => {
    if (!G.door) return false;
    const r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, G.camera);
    return ray.intersectObject(G.door.userData.leaf, true).length > 0;
  };
  el.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !hit(e)) return;
    drag = { x: e.clientX, open: state.open, id: e.pointerId }; G.dragging = true;
    G.controls.enabled = false; el.setPointerCapture(e.pointerId); el.style.cursor = 'grabbing';
    G.lastInteract = performance.now(); G.fly = null;
  });
  el.addEventListener('pointermove', e => {
    if (drag) {
      const w = el.clientWidth || 1, dir = (state.side === 'inside' ? -1 : 1) * (G.door.userData.hand === 'right' ? -1 : 1);
      // dragging toward the hinge side (left from outside) pushes the door open
      setOpen(drag.open + dir * (drag.x - e.clientX) / (w * .45));
      G.lastInteract = performance.now();
      return;
    }
    const now = performance.now();
    if (e.pointerType === 'mouse' && now - lastHover > 90) { lastHover = now; el.style.cursor = hit(e) ? 'grab' : ''; }
  });
  const end = e => { if (!drag) return; drag = null; G.dragging = false; G.controls.enabled = !plateMode(); try { el.releasePointerCapture(e.pointerId); } catch (_) { } el.style.cursor = ''; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}

/* ══════════════════════════════════════════════════════════════════
   Camera rigs, shots and flights
   ══════════════════════════════════════════════════════════════════ */
function dsize() { return G.door ? G.door.userData.size : { w: LEAF_W, h: LEAF_H, t: LEAF_T, totalW: LEAF_W, totalH: LEAF_H }; }
const fullH = sz => sz.totalH || sz.h;
/* centre of the handle on the face we are looking at (lever, or the long pull on HPK) */
function handleCentre(sideSign) {
  const leaf = G.door.userData.leaf, sz = dsize(), box = new THREE.Box3(), tmp = new THREE.Box3(), v = new THREE.Vector3();
  leaf.updateWorldMatrix(true, true);
  leaf.traverse(m => {
    if (!m.isMesh || !m.material || !(m.material.metalness >= .5)) return;
    m.geometry.computeBoundingBox(); tmp.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
    tmp.getCenter(v); const lv = leaf.worldToLocal(v.clone());
    if (lv.x < sz.w * .55 || lv.z * sideSign < sz.t / 2 + .005 || lv.y < .5 || lv.y > 2) return;
    box.union(tmp);
  });
  return box.isEmpty() ? leafPoint(sz.w - .1, 1.05, sideSign * (sz.t / 2 + .04)) : box.getCenter(new THREE.Vector3());
}
function fitDistance(fov, aspect, h, w) {
  const t = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
  return Math.max(h / 2 / t, w / 2 / (t * aspect));
}
function sphericalPos(target, d, polar, az) {
  return new THREE.Vector3(target.x + d * Math.sin(polar) * Math.sin(az), target.y + d * Math.cos(polar), target.z + d * Math.sin(polar) * Math.cos(az));
}
function rigFor() {
  const sz = dsize(), totalW = sz.totalW, aspect = G.camera.aspect || 1.4, inside = state.side === 'inside';
  const target = new THREE.Vector3(0, fullH(sz) / 2 + .04, 0), fov = 30;
  const d = fitDistance(fov, aspect, fullH(sz) + .55, totalW + 1.25);
  return { target, fov, d, polar: 1.49, az: inside ? Math.PI - .34 : .34, minD: d * .4, maxD: d * 1.2, minP: .98, maxP: 1.66, azR: 1.05 };
}
function applyLimits(rig, detail = false) {
  const c = G.controls, mid = state.side === 'inside' ? Math.PI : 0;
  c.minDistance = detail ? .25 : rig.minD; c.maxDistance = rig.maxD;
  c.minPolarAngle = detail ? .7 : rig.minP; c.maxPolarAngle = rig.maxP;
  const a0 = mid - rig.azR, a1 = mid + rig.azR;
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  c.minAzimuthAngle = wrap(a0); c.maxAzimuthAngle = wrap(a1);
}
function flyTo(pos, target, fov, dur = 1.25, then) {
  if (reduceMotion) dur = 0.01;
  G.fly = { p0: G.camera.position.clone(), t0v: G.controls.target.clone(), f0: G.camera.fov, p1: pos, t1: target, f1: fov, start: performance.now(), dur: dur * 1000, then };
}
function updateFly(now) {
  const f = G.fly; if (!f) return;
  const t = clamp((now - f.start) / f.dur, 0, 1), e = easeIO(t);
  // arc slightly outward so close-ups feel like a camera move, not a zoom
  const p = f.p0.clone().lerp(f.p1, e), tg = f.t0v.clone().lerp(f.t1, e);
  const lift = Math.sin(e * Math.PI) * .08 * f.p0.distanceTo(f.p1);
  p.add(p.clone().sub(tg).normalize().multiplyScalar(lift));
  G.camera.position.copy(p); G.controls.target.copy(tg);
  G.camera.fov = lerp(f.f0, f.f1, e); G.camera.updateProjectionMatrix();
  if (t >= 1) { G.fly = null; f.then && f.then(); }
}
function goFull(dur = 1.3) {
  if (!G.ready) return;
  if (plateMode()) { plateCam(); return; } // the plate camera never moves
  const rig = rigFor(); G.shot = 'full';
  flyTo(sphericalPos(rig.target, rig.d, rig.polar, rig.az), rig.target, rig.fov, dur, () => applyLimits(rig, false));
}
function snapFull() {
  if (plateMode()) { plateCam(); return; }
  const rig = rigFor(); G.shot = 'full'; G.fly = null;
  applyLimits(rig, false);
  G.controls.target.copy(rig.target); G.camera.position.copy(sphericalPos(rig.target, rig.d, rig.polar, rig.az));
  G.camera.fov = rig.fov; G.camera.updateProjectionMatrix(); G.controls.update();
}
function leafPoint(x, y, z) {
  const leaf = G.door.userData.leaf; leaf.updateWorldMatrix(true, true);
  return leaf.localToWorld(new THREE.Vector3(x, y, z));
}
function glassCentre() {
  let best = null, area = 0;
  G.door.userData.leaf.traverse(m => {
    if (!m.isMesh || !m.material || !(m.material.transmission > 0 || (m.material.transparent && m.material.opacity < .95 && m.material.roughness !== undefined && m.material.metalness === 0))) return;
    const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), a = s.x * s.y;
    if (a > area && a < 2) { area = a; best = b.getCenter(new THREE.Vector3()); }
  });
  return best;
}
/* the camera flies to whatever was just changed */
function shotFor(kind) {
  if (!G.ready || !G.door || state.mode !== 'studio' || reduceMotion) return;
  const inside = state.side === 'inside', s = inside ? -1 : 1, base = inside ? Math.PI : 0;
  const rig = rigFor();
  G.lastInteract = performance.now(); G.idleT = 0;
  if (kind === 'hardware') {
    const t = handleCentre(s), pull = isPullNow();
    G.shot = 'detail';
    flyTo(sphericalPos(t, pull ? 1.5 : .62, pull ? 1.42 : 1.32, base + .62), t, 17, 1.4, () => applyLimits(rig, true));
  } else if (kind === 'glass') {
    const c = glassCentre(); if (!c) { goFull(); return; }
    G.shot = 'detail';
    flyTo(sphericalPos(c, 1.45, 1.45, base + .32), c, 24, 1.3, () => applyLimits(rig, true));
  } else if (kind === 'timber' || kind === 'finish') {
    const sz = dsize(), t = leafPoint(sz.w * .5, kind === 'finish' ? .62 : .3, s * sz.t / 2);
    G.shot = 'detail';
    const az = kind === 'finish' ? base + .85 : base + .18;
    flyTo(sphericalPos(t, kind === 'finish' ? 1.0 : 1.05, 1.4, az), t, 22, 1.2, () => applyLimits(rig, true) || setTimeout(() => { if (G.shot === 'detail' && !G.fly && performance.now() - G.lastInteract > 1200) goFull(1.6); }, 1400));
  } else goFull();
}

function updateIdle(dt, now) {
  if (state.mode !== 'studio' || G.shot !== 'full' || G.fly || reduceMotion || !G.controls.enabled) return;
  if (now - G.lastInteract < 6000) return;
  G.idleT += dt;
  const rig = rigFor(), c = G.controls, off = G.camera.position.clone().sub(c.target);
  const sph = new THREE.Spherical().setFromVector3(off);
  const goal = rig.az + Math.sin(G.idleT * .16) * .42;
  sph.theta += (goal - sph.theta) * Math.min(1, dt * .6);
  sph.phi += (rig.polar - sph.phi) * Math.min(1, dt * .3);
  G.camera.position.copy(c.target).add(new THREE.Vector3().setFromSpherical(sph));
}

/* ══════════════════════════════════════════════════════════════════
   Offscreen renderer: chip thumbnails, swatches, photo-mode door
   ══════════════════════════════════════════════════════════════════ */
const T = { r: null, scene: null, cache: new Map(), queue: [], busy: false, ready: null };
function initThumbs() {
  if (T.ready) return T.ready;
  T.ready = (async () => {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
    r.setClearColor(0x000000, 0);
    T.r = r; T.scene = new THREE.Scene();
    await studioEnv(r, T.scene, 1.1);
    RectAreaLightUniformsLib.init();
    T.key = new THREE.RectAreaLight(0xfff4e8, 6, 1.6, 2.2); T.key.position.set(-2, 2.4, 2.8); T.key.lookAt(0, 1, 0); T.scene.add(T.key);
    T.fill = new THREE.RectAreaLight(0xeef2ff, 1.4, 2, 2); T.fill.position.set(2.6, 1.4, 2.6); T.fill.lookAt(0, 1, 0); T.scene.add(T.fill);
    T.scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, .25));
    T.card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: cardTex('warm'), color: new THREE.Color(1.7, 1.7, 1.7) }));
    T.scene.add(T.card);
    T.cam = new THREE.PerspectiveCamera(24, 1, .01, 50);
    T.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 20);
  })();
  return T.ready;
}
const THUMB_STORE = 'czthumb:v5:'; // v5: always drawn with the timber scans
let thumbStoreOK = true;
function storedThumb(key) { try { return sessionStorage.getItem(THUMB_STORE + key); } catch (_) { return null; } }
function storeThumb(key, url) { if (!thumbStoreOK) return; try { sessionStorage.setItem(THUMB_STORE + key, url); } catch (_) { thumbStoreOK = false; } }
function queueThumb(key, spec, cb) {
  if (!T.cache.has(key) && !T.fresh) { const st = storedThumb(key); if (st) T.cache.set(key, st); }
  if (T.cache.has(key)) { cb(T.cache.get(key)); return; }
  const ex = T.queue.find(j => j.key === key);
  if (ex) { ex.cbs.push(cb); ex.prio = Math.max(ex.prio, spec.prio || 0); return; }
  T.queue.push({ key, spec, cbs: [cb], prio: spec.prio || 0 });
  pumpThumbs();
}
function pumpThumbs() {
  if (T.busy || !G.near) return;
  T.busy = true;
  initThumbs().then(() => setTimeout(nextThumb, 30), e => { console.warn('[customiser] thumbnails need WebGL', e); T.queue.length = 0; T.failed = true; stillThumbs(); });
}
/* each thumbnail is one solid block of main-thread work (build a door, render, encode), so they run one
   per idle slot and hold off while the page scrolls, the camera flies or someone turns or opens the door */
const thumbsWait = () => scrolling(260) || !!G.fly || G.orbiting || G.dragging || G.building;
function nextThumb() {
  if (!T.queue.length || !G.near) { T.busy = false; return; }
  if (thumbsWait()) { setTimeout(nextThumb, 180); return; }
  ric(stepThumb, { timeout: 300 });
}
async function stepThumb() {
  if (!T.queue.length || !G.near) { T.busy = false; return; }
  if (thumbsWait()) { setTimeout(nextThumb, 180); return; }
  T.queue.sort((a, b) => b.prio - a.prio);
  const job = T.queue[0], timber = D3.doorTimberOf ? D3.doorTimberOf(job.spec.opts) : null;
  // render with the real timber scan, not the stand-in grain that it would replace a moment later
  if (timber && D3.timberScanReady && !D3.timberScanReady(timber) && !job.waited) {
    job.waited = true; await within(D3.preloadTimberScans(timber), 4000);
    setTimeout(nextThumb, 0); return;
  }
  T.queue.shift();
  let url = '';
  try { url = renderThumb(job.spec); } catch (e) { console.warn('[customiser] thumbnail failed', e); }
  if (url && timber && D3.timberScanReady && !D3.timberScanReady(timber)) T.stale = true; // drawn with the stand-in grain
  if (url) { T.cache.set(job.key, url); storeThumb(job.key, url); job.cbs.forEach(cb => cb(url)); }
  setTimeout(nextThumb, 16);
}
function renderThumb(spec) {
  const { opts, shot, w, h } = spec;
  const door = createDoor({ frame: shot === 'design', contactShadow: false, quality: 'high', ...opts });
  const sz = door.userData.size, totalW = sz.totalW, Hh = fullH(sz);
  door.position.x = -totalW / 2; T.scene.add(door);
  const leaf = door.userData.leaf; door.updateMatrixWorld(true);
  const lp = (x, y, z) => leaf.localToWorld(new THREE.Vector3(x, y, z));
  T.r.setSize(w, h, false);
  const cam = T.cam; cam.aspect = w / h;
  // card exactly fills the opening, inside the frame depth, so it never shows round the edges
  T.card.scale.set(totalW + .02, Hh + .02, 1); T.card.position.set(0, Hh / 2, -.07); T.card.visible = true;
  T.key.intensity = 6;
  if (shot === 'design') {
    cam.fov = 22; const target = new THREE.Vector3(0, Hh / 2 + .02, 0);
    const d = fitDistance(22, w / h, Hh + .26, totalW + .24);
    cam.position.copy(sphericalPos(target, d, 1.52, .2)); cam.lookAt(target);
  } else if (shot === 'hardware') {
    const t = lp(sz.w - .065 - .055, 1.03, .04); cam.fov = 20;
    cam.position.copy(sphericalPos(t, .5, 1.3, .62)); cam.lookAt(t);
  } else if (shot === 'timber') {
    const t = lp(sz.w * .5, .36, sz.t / 2); cam.fov = 20;
    cam.position.copy(sphericalPos(t, 1.0, 1.52, .12)); cam.lookAt(t);
  } else if (shot === 'finish') {
    const t = lp(sz.w * .5, .3, sz.t / 2); cam.fov = 20;
    cam.position.copy(sphericalPos(t, .95, 1.36, .9)); cam.lookAt(t);
    T.key.intensity = 10;
  } else if (shot === 'glass') {
    T.card.material.map = cardTex('warm', true);
    const t = lp(sz.w * .42, 1.45, 0); cam.fov = 22;
    cam.position.copy(sphericalPos(t, .95, 1.5, .25)); cam.lookAt(t);
  }
  cam.updateProjectionMatrix();
  T.r.render(T.scene, cam);
  let url = T.r.domElement.toDataURL('image/webp', .9);
  if (!url.startsWith('data:image/webp')) url = T.r.domElement.toDataURL('image/png');
  T.card.material.map = cardTex('warm');
  T.scene.remove(door); door.userData.dispose();
  return url;
}

/* ══════════════════════════════════════════════════════════════════
   Photo mode
   ══════════════════════════════════════════════════════════════════ */
const P = { photo: null, natW: 0, natH: 0, quad: null, sampleQuad: null, isSample: true, bright: 1, warm: 0, compare: 0, raw: mkCanvas(2, 2), frameRect: null, scale: 1, renderTimer: 0 };

function solve8(A, b) {
  const n = 8, M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / d; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [X, Y] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -X * x, -X * y]); b.push(X);
    A.push([0, 0, 0, x, y, 1, -Y * x, -Y * y]); b.push(Y);
  }
  return [...solve8(A, b), 1];
}
const applyH = (h, x, y) => { const w = h[6] * x + h[7] * y + h[8]; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
const cssMatrix = h => `matrix3d(${h[0]},${h[3]},0,${h[6]},${h[1]},${h[4]},0,${h[7]},0,0,1,0,${h[2]},${h[5]},0,${h[8]})`;

/* projective warp onto a 2D canvas by subdividing into small affine triangles */
function warpDraw(ctx, img, h, nx = 14, ny = 28) {
  const W = img.width, Hh = img.height;
  const pts = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx * W, v = j / ny * Hh; pts.push([u, v, ...applyH(h, u, v)]); }
  const P2 = (i, j) => pts[j * (nx + 1) + i];
  const tri = (a, b, c) => {
    const [x0, y0, u0, v0] = a, [x1, y1, u1, v1] = b, [x2, y2, u2, v2] = c;
    const den = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (!den) return;
    const A = ((u1 - u0) * (y2 - y0) - (u2 - u0) * (y1 - y0)) / den, C = ((u2 - u0) * (x1 - x0) - (u1 - u0) * (x2 - x0)) / den;
    const B = ((v1 - v0) * (y2 - y0) - (v2 - v0) * (y1 - y0)) / den, D = ((v2 - v0) * (x1 - x0) - (v1 - v0) * (x2 - x0)) / den;
    const E = u0 - A * x0 - C * y0, F = v0 - B * x0 - D * y0;
    const cx = (u0 + u1 + u2) / 3, cy = (v0 + v1 + v2) / 3, grow = (u, v) => { const dx = u - cx, dy = v - cy, l = Math.hypot(dx, dy) || 1; return [u + dx / l * .7, v + dy / l * .7]; };
    ctx.save(); ctx.beginPath(); ctx.moveTo(...grow(u0, v0)); ctx.lineTo(...grow(u1, v1)); ctx.lineTo(...grow(u2, v2)); ctx.closePath(); ctx.clip();
    ctx.setTransform(A, B, C, D, E, F);
    const sx = Math.max(0, Math.min(x0, x1, x2) - 2), sy = Math.max(0, Math.min(y0, y1, y2) - 2), ex = Math.min(W, Math.max(x0, x1, x2) + 2), ey = Math.min(Hh, Math.max(y0, y1, y2) + 2);
    ctx.drawImage(img, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
    ctx.restore();
  };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = P2(i, j), b = P2(i + 1, j), c = P2(i + 1, j + 1), d = P2(i, j + 1); tri(a, b, c); tri(a, c, d); }
}

/* "Use the sample house": the porch plate, with the corners already on its opening */
function useSample() {
  if (!PL.ok) return;
  loadPlateImage().then(ok => {
    if (!ok || state.mode !== 'photo') return;
    const img = UI.plateImg, c = mkCanvas(img.naturalWidth, img.naturalHeight);
    c.getContext('2d').drawImage(img, 0, 0);
    setPhoto(c, plateQuad(), true);
  });
}
function setPhoto(src, quad, isSample) {
  const maxSide = 2000, s = Math.min(1, maxSide / Math.max(src.width, src.height));
  const w = Math.round(src.width * s), h = Math.round(src.height * s);
  UI.pbg.width = w; UI.pbg.height = h;
  UI.pbg.getContext('2d').drawImage(src, 0, 0, w, h);
  P.natW = w; P.natH = h; P.isSample = isSample;
  UI.photo.classList.remove('is-empty'); root.dataset.photoEmpty = '';
  P.quad = quad ? quad.map(([x, y]) => [x * s, y * s]) : defaultQuad(w, h);
  P.initialQuad = P.quad.map(p => [...p]);
  autoTint();
  layoutPhoto();
  renderPhotoDoor();
}
/* overall size of the current door (from the built door when there is one) */
function doorDims() {
  if (G.door && G.doorKey === doorKey() && !plateMode()) { const s = G.door.userData.size; return { totalW: s.totalW, totalH: fullH(s) }; }
  if (state.source === 'custom') { const o = customOpts(); const sl = o.sidelights === 'both' ? 2 : o.sidelights === 'none' ? 0 : 1; return { totalW: o.size[1] / 1000 + sl * (o.sidelightWidth / 1000 + .035), totalH: o.size[0] / 1000 + (o.toplight ? o.toplight / 1000 + .05 : 0) }; }
  const [mh, mw] = sizeMM(state.size);
  return { totalW: mw / 1000 + (getModel(state.code).pattern === 'leadlight-sidelights' ? .79 : 0), totalH: mh / 1000 };
}
function defaultQuad(w, h) {
  const { totalW, totalH } = doorDims();
  const fw = totalW + 2 * (JAMB + GAP), fh = totalH + JAMB + GAP;
  const qh = h * .5, qw = qh * fw / fh, cx = w / 2, by = h * .82;
  return [[cx - qw / 2, by - qh], [cx + qw / 2, by - qh], [cx + qw / 2, by], [cx - qw / 2, by]];
}
/* match the door to the photo: sample luminance and colour around the opening */
function autoTint() {
  const g = UI.pbg.getContext('2d', { willReadFrequently: true }), q = P.quad;
  const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  const x0 = clamp(Math.min(...xs) - w * .6, 0, P.natW - 2), y0 = clamp(Math.min(...ys) - h * .2, 0, P.natH - 2);
  const x1 = clamp(Math.max(...xs) + w * .6, x0 + 1, P.natW), y1 = clamp(Math.max(...ys) + h * .1, y0 + 1, P.natH);
  const d = g.getImageData(x0 | 0, y0 | 0, Math.max(1, (x1 - x0) | 0), Math.max(1, (y1 - y0) | 0)).data;
  let R = 0, Gs = 0, B = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { R += d[i]; Gs += d[i + 1]; B += d[i + 2]; n++; }
  R /= n; Gs /= n; B /= n;
  const lum = (.2126 * R + .7152 * Gs + .0722 * B) / 255;
  P.bright = clamp(.42 + lum * 1.05, .45, 1.25); // night photos get a darker door
  P.warm = clamp((R - B) / 255 * 2.2, -.6, .6);
  $('#czBright').value = Math.round(P.bright * 100); $('#czWarm').value = Math.round(P.warm * 100);
}
function layoutPhoto() {
  if (!P.natW || state.mode !== 'photo') return;
  const vw = UI.photo.clientWidth, vh = UI.photo.clientHeight, pad = 14;
  const s = Math.min((vw - pad * 2) / P.natW, (vh - pad * 2) / P.natH);
  P.scale = s;
  const w = P.natW * s, h = P.natH * s;
  Object.assign(UI.pframe.style, { width: w + 'px', height: h + 'px', left: (vw - w) / 2 + 'px', top: (vh - h) / 2 + 'px' });
  UI.pquad.setAttribute('viewBox', `0 0 ${w} ${h}`);
  updateQuadUI();
}
function updateQuadUI() {
  if (!P.quad || !P.frameRect) { placeHandles(); return; }
  const s = P.scale, q = P.quad.map(([x, y]) => [x * s, y * s]);
  const fr = P.frameRect, src = [[fr.x0, fr.y0], [fr.x1, fr.y0], [fr.x1, fr.y1], [fr.x0, fr.y1]];
  const h = homography(src, q);
  UI.pdoor.style.width = UI.pdoor.width + 'px'; UI.pdoor.style.height = UI.pdoor.height + 'px';
  UI.pdoor.style.transform = cssMatrix(h);
  placeHandles();
}
function placeHandles() {
  if (!P.quad) return;
  const s = P.scale;
  $$('.cz-handle', UI.pframe).forEach((b, i) => { const [x, y] = P.quad[i]; b.style.transform = `translate(${x * s}px, ${y * s}px)`; });
  UI.pquad.querySelector('polygon').setAttribute('points', P.quad.map(([x, y]) => `${x * s},${y * s}`).join(' '));
  UI.pdoorwrap.style.clipPath = P.compare > 0 ? `inset(0 0 0 ${P.compare}%)` : 'none';
  UI.pdivider.style.left = P.compare + '%'; UI.pdivider.hidden = P.compare <= 0 || P.compare >= 100;
}
function schedulePhotoRender() { clearTimeout(P.renderTimer); P.renderTimer = setTimeout(renderPhotoDoor, 60); }

/* the door alone, front-on, transparent background, with a soft contact shadow drawn under it */
async function renderPhotoDoor() {
  if (state.mode !== 'photo' || !P.natW) return;
  await initThumbs();
  const door = createDoor({ ...currentDoorOpts(), frame: true, contactShadow: false, interior: true, quality: 'high' }); tameInterior(door); { const scr = door.getObjectByName('securityScreen'); if (scr) scr.visible = screenShown; }
  const sz = door.userData.size, totalW = sz.totalW, LH = fullH(sz);
  door.userData.leaf.rotation.y = state.open * OPEN_MAX;
  T.scene.add(door);
  const fx0 = -JAMB - GAP - .002, fx1 = totalW + JAMB + GAP + .002, fy0 = -.022, fy1 = LH + GAP + JAMB + .002;
  const fw = fx1 - fx0, fh = fy1 - fy0, px = fw * .14, pb = fh * .07, pt = fh * .012;
  const H = 1100, Wd = Math.round(H * (fw + 2 * px) / (fh + pb + pt));
  const cam = T.ortho; Object.assign(cam, { left: fx0 - px, right: fx1 + px, top: fy1 + pt, bottom: fy0 - pb });
  cam.position.set(0, 0, 5); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  T.card.scale.set(totalW + .02, LH + .02, 1); T.card.position.set(totalW / 2, LH / 2, -.3); T.card.visible = true;
  T.key.intensity = 9; T.fill.intensity = 2.4;
  T.r.setSize(Wd, H, false); T.r.render(T.scene, cam);
  const c = P.raw; c.width = Wd; c.height = H;
  const g = c.getContext('2d'), k = H / (fh + pb + pt);
  const X = x => (x - (fx0 - px)) * k, Y = y => (fy1 + pt - y) * k;
  // contact shadow on the ground just in front of the threshold
  const sx = X(fx0 + fw / 2), sy = Y(fy0) + 2, rx = fw * .62 * k, ry = pb * .55 * k;
  g.save(); g.translate(sx, sy); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(.55, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(-rx, -rx, rx * 2, rx * 2); g.restore();
  g.drawImage(T.r.domElement, 0, 0);
  P.frameRect = { x0: X(fx0), x1: X(fx1), y0: Y(fy1), y1: Y(fy0) };
  T.fill.intensity = 1.4;
  T.scene.remove(door); door.userData.dispose();
  applyPhotoAdjust();
  updateQuadUI();
}
function applyPhotoAdjust() {
  const src = P.raw, dst = UI.pdoor;
  if (dst.width !== src.width || dst.height !== src.height) { dst.width = src.width; dst.height = src.height; }
  const g = dst.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, dst.width, dst.height); g.drawImage(src, 0, 0);
  const img = g.getImageData(0, 0, dst.width, dst.height), d = img.data;
  const b = P.bright, w = P.warm, kr = b * (1 + .14 * w), kg = b * (1 + .03 * w), kb = b * (1 - .18 * w);
  for (let i = 0; i < d.length; i += 4) { if (!d[i + 3]) continue; d[i] = Math.min(255, d[i] * kr); d[i + 1] = Math.min(255, d[i + 1] * kg); d[i + 2] = Math.min(255, d[i + 2] * kb); }
  g.putImageData(img, 0, 0);
}
function initPhotoUI() {
  const handles = $$('.cz-handle', UI.pframe), loupe = UI.loupe, lg = loupe.getContext('2d');
  let active = -1;
  const toNat = e => { const r = UI.pframe.getBoundingClientRect(); return [clamp((e.clientX - r.left) / P.scale, -P.natW * .1, P.natW * 1.1), clamp((e.clientY - r.top) / P.scale, -P.natH * .1, P.natH * 1.1)]; };
  const drawLoupe = i => {
    const [x, y] = P.quad[i], s = P.scale, Z = 3, R = loupe.width / 2;
    lg.clearRect(0, 0, loupe.width, loupe.height);
    lg.save(); lg.beginPath(); lg.arc(R, R, R - 2, 0, 7); lg.clip();
    lg.fillStyle = '#111'; lg.fillRect(0, 0, loupe.width, loupe.height);
    const src = R / (Z * s); // natural px shown either side
    lg.imageSmoothingQuality = 'high';
    lg.drawImage(UI.pbg, x - src, y - src, src * 2, src * 2, 0, 0, loupe.width, loupe.height);
    // neighbouring edges of the quad
    lg.strokeStyle = 'rgba(224,154,95,.9)'; lg.lineWidth = 2;
    const toL = ([qx, qy]) => [R + (qx - x) / src * R, R + (qy - y) / src * R];
    lg.beginPath(); lg.moveTo(...toL(P.quad[(i + 3) % 4])); lg.lineTo(...toL(P.quad[i])); lg.lineTo(...toL(P.quad[(i + 1) % 4])); lg.stroke();
    lg.strokeStyle = '#fff'; lg.lineWidth = 1.5; lg.beginPath(); lg.moveTo(R - 14, R); lg.lineTo(R + 14, R); lg.moveTo(R, R - 14); lg.lineTo(R, R + 14); lg.stroke();
    lg.restore();
    lg.strokeStyle = 'rgba(243,235,224,.9)'; lg.lineWidth = 3; lg.beginPath(); lg.arc(R, R, R - 2, 0, 7); lg.stroke();
    const fr = UI.pframe.getBoundingClientRect(), pr = UI.photo.getBoundingClientRect();
    const lx = fr.left - pr.left + x * s, ly = fr.top - pr.top + y * s, size = loupe.offsetWidth || 120;
    let top = ly - size - 34; if (top < 4) top = ly + 34;
    loupe.style.transform = `translate(${clamp(lx - size / 2, 4, pr.width - size - 4)}px, ${top}px)`;
  };
  handles.forEach((h, i) => {
    h.addEventListener('pointerdown', e => { e.preventDefault(); active = i; h.setPointerCapture(e.pointerId); h.classList.add('is-active'); loupe.classList.add('is-on'); drawLoupe(i); });
    h.addEventListener('pointermove', e => { if (active !== i) return; P.quad[i] = toNat(e); updateQuadUI(); drawLoupe(i); });
    const end = e => { if (active !== i) return; active = -1; h.classList.remove('is-active'); loupe.classList.remove('is-on'); try { h.releasePointerCapture(e.pointerId); } catch (_) { } };
    h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    h.addEventListener('keydown', e => {
      const step = (e.shiftKey ? 10 : 2) / P.scale, m = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!m) return; e.preventDefault(); P.quad[i] = [P.quad[i][0] + m[0], P.quad[i][1] + m[1]]; updateQuadUI();
    });
  });
  $$('#czFile, .cz-file2', root).forEach(inp => inp.addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) loadFile(f); e.target.value = ''; }));
  $('#czSample').addEventListener('click', useSample);
  $('#czCorners').addEventListener('click', () => { if (P.initialQuad) { P.quad = P.initialQuad.map(p => [...p]); updateQuadUI(); } });
  $('#czBright').addEventListener('input', e => { P.bright = e.target.value / 100; applyPhotoAdjust(); });
  $('#czWarm').addEventListener('input', e => { P.warm = e.target.value / 100; applyPhotoAdjust(); });
  $('#czCompare').addEventListener('input', e => { P.compare = +e.target.value; placeHandles(); });
  // drag and drop
  ['dragenter', 'dragover'].forEach(t => UI.photo.addEventListener(t, e => { e.preventDefault(); UI.drop.classList.add('is-on'); }));
  ['dragleave', 'drop'].forEach(t => UI.photo.addEventListener(t, e => { e.preventDefault(); UI.drop.classList.remove('is-on'); }));
  UI.photo.addEventListener('drop', e => { const f = e.dataTransfer && e.dataTransfer.files[0]; if (f) loadFile(f); });
}
function loadFile(f) {
  UI.perror.textContent = '';
  if (!/^image\//.test(f.type)) { UI.perror.textContent = 'That file is not an image. Try a JPG or PNG photo.'; return; }
  const fr = new FileReader();
  fr.onload = () => {
    const img = new Image();
    img.onload = () => setPhoto(img, null, false);
    img.onerror = () => { UI.perror.textContent = 'That photo could not be opened in your browser. Try a JPG or PNG.'; };
    img.src = fr.result;
  };
  fr.onerror = () => { UI.perror.textContent = 'That photo could not be read. Try another file.'; };
  fr.readAsDataURL(f);
}
function exportComposite() {
  const c = mkCanvas(P.natW, P.natH), g = c.getContext('2d');
  g.drawImage(UI.pbg, 0, 0);
  const fr = P.frameRect, h = homography([[fr.x0, fr.y0], [fr.x1, fr.y0], [fr.x1, fr.y1], [fr.x0, fr.y1]], P.quad);
  warpDraw(g, UI.pdoor, h, 16, 32);
  return c;
}

/* ══════════════════════════════════════════════════════════════════
   UI wiring
   ══════════════════════════════════════════════════════════════════ */
function setRadio(group, value, container = root) {
  $$(`[role=radio][data-group="${group}"], [data-group="${group}"] [role=radio]`, container).forEach(b => {
    const on = b.dataset.value === value; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1;
  });
}
function radioKeys(groupEl, onPick) {
  groupEl.addEventListener('keydown', e => {
    const items = $$('[role=radio]', groupEl).filter(b => !b.disabled && b.offsetParent !== null);
    const i = items.indexOf(document.activeElement); if (i < 0) return;
    let j = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % items.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + items.length) % items.length;
    else if (e.key === 'Home') j = 0; else if (e.key === 'End') j = items.length - 1;
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); onPick(items[i].dataset.value, items[i]); return; }
    if (j === null) return;
    e.preventDefault(); items[j].focus(); onPick(items[j].dataset.value, items[j]);
  });
  groupEl.addEventListener('click', e => { const b = e.target.closest('[role=radio]'); if (b && groupEl.contains(b)) onPick(b.dataset.value, b); });
}

let applyTimer = 0;
function apply(partial, { fly = true, scroll = false, fromUser = true } = {}) {
  const p = normalise(partial);
  if (p.timber && fromUser) timberPicked = true;
  const before = { ...state };
  Object.assign(state, p);
  if (p.code && p.code !== before.code) {
    const m = getModel(p.code);
    if (m.timber && !timberPicked && !p.timber) state.timber = m.timber;
    if (!p.size) state.size = defaultSizeId(m);
    if (!p.hand) state.hand = m.hand || 'left';
  }
  fixState();
  const changed = Object.keys(state).filter(k => state[k] !== before[k]);
  if (fromUser) hashWritable = true;
  syncUI();
  if (scroll) root.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  if (!changed.length && !(customFresh && state.source === 'custom')) return;
  const custom = state.source === 'custom';
  const doorChanged = changed.includes('source') || (custom ? customFresh : changed.some(k => ['code', 'size', 'hand', 'timber', 'glass', 'hardware', 'finish', 'lock'].includes(k)));
  if (custom && customFresh) { customFresh = false; commitHistory(); syncCustomUI(); }
  if (changed.includes('mode')) setMode(state.mode, { fromUser });
  if (changed.includes('side') && !changed.includes('mode')) setSide();
  if (changed.includes('light') && plateMode() && G.ready && PL.day) { captureXfade(); loadPlateImage().then(() => { fitPlateRig(); renderNow(); fadeXfade(); }); }
  if (doorChanged) {
    clearTimeout(applyTimer);
    applyTimer = setTimeout(async () => {
      await rebuildDoor();
      if (!fly) return;
      if (changed.includes('source') || custom || changed.includes('code') || changed.includes('size') || changed.includes('hand')) goFull();
      else if (changed.includes('hardware') || changed.includes('lock')) shotFor('hardware');
      else if (changed.includes('glass')) shotFor('glass');
      else if (changed.includes('timber')) shotFor('timber');
      else if (changed.includes('finish')) shotFor('finish');
    }, 90);
    if (!custom || changed.includes('source')) refreshThumbs(changed);
  }
  writeHash();
  window.dispatchEvent(new CustomEvent('rda:customiser-change', { detail: { ...state, summary: summary() } }));
}

function syncCaption() {
  if (state.source === 'custom') { UI.capCode.textContent = 'Your design'; UI.capName.textContent = `${C.size[0]} × ${C.size[1]} mm · ${labelOf(BUILDS, C.spec.build)}`; }
  else { const m = getModel(state.code); UI.capCode.textContent = state.code; UI.capName.textContent = m.name || ''; }
  UI.capName.parentElement.title = `${UI.capCode.textContent} · ${UI.capName.textContent}`;
}
function syncUI() {
  const custom = state.source === 'custom';
  if (G.still) stillDoor();
  if (G.still || T.failed) stillThumbs();
  if (UI.custom) UI.custom.hidden = !custom;
  UI.catalogue.hidden = custom;
  UI.enquire.textContent = custom ? 'Send this design to Royal Doors' : 'Enquire about this design';
  UI.save.textContent = 'Download image';
  $('#czFiles').hidden = typeof D3.doorDrawing !== 'function';
  $('.cz-sum-label', root).textContent = custom ? 'Your design' : 'Your door';
  root.dataset.source = state.source;
  if (custom) syncCustomUI();
  if (typeof setEditorOpen === 'function') setEditorOpen(custom && UI.custom.dataset.open === 'blocks');
  renderSizes();
  ['code', 'size', 'hand', 'timber', 'glass', 'hardware', 'finish', 'lock', 'glassSafety'].forEach(g => setRadio(g, state[g]));
  setRadio('mode', viewId()); setRadio('side', state.side); setRadio('light', state.light);
  const m = getModel(state.code), t = timberOf(state.timber);
  UI.summary.textContent = summary();
  syncCaption();
  $('#czDName').textContent = `${m.name} · ${m.code}`; $('#czDBlurb').textContent = m.blurb || '';
  $('#czDNote').textContent = m.concept ? 'A new design proposed for the Royal Doors range. Ask your reseller about availability.' : m.designTBC ? 'This drawing is our best interpretation of the design. Your reseller can show you the real door.' : '';
  const pull = modelHasPull(m);
  $('#czPullNote').hidden = !pull;
  $$('[data-group="hardware"]', root).forEach(b => b.setAttribute('aria-disabled', pull));
  $$('[data-group="glass"][data-value="leadlight"]', root).forEach(b => { b.hidden = !modelHasLeadlight(m); });
  $('#czTName').textContent = t.name; $('#czTNote').textContent = t.note || '';
  const tv = { design: state.code.replace('RDA ', ''), timber: t.name, glass: labelOf(GLASS, state.glass), hardware: pull ? 'Pull' : labelOf(HW, state.hardware), finish: labelOf(FIN, state.finish) };
  $$('[data-tabval]', root).forEach(s => { s.textContent = tv[s.dataset.tabval]; });
  const noGlass = !modelHasGlass(m);
  $('#czNoGlass').hidden = !noGlass;
  const gs = $('#czGsafe'); if (gs) gs.hidden = noGlass;
  $$('[data-group="glass"]', root).forEach(b => { b.setAttribute('aria-disabled', noGlass); });
  UI.lightwrap.hidden = !(state.mode === 'house' && PL.day);
  UI.sidewrap.hidden = state.mode !== 'studio';
  $('#czSample').hidden = !PL.ok;
  UI.viewtools.hidden = state.mode === 'photo';
  const house = state.mode === 'house';
  $('#czReset').hidden = house;
  $('#czHint').textContent = house ? 'Drag the door to open it' : 'Drag to turn · Drag the door to open it';
  UI.photoTools.hidden = state.mode !== 'photo';
  UI.photo.hidden = state.mode !== 'photo';
  root.dataset.mode = state.mode;
}

let sizesFor = '';
function renderSizes() {
  const m = getModel(state.code), list = sizesOf(m), wrap = $('#czSizes'), host = $('[data-radios="size"]', root);
  wrap.hidden = !list.length;
  if (sizesFor === m.code) return;
  sizesFor = m.code;
  host.innerHTML = list.map(x => `<button type="button" role="radio" class="cz-size" data-group="size" data-value="${x.id}" aria-checked="false" tabindex="-1">${x.mm[0]} × ${x.mm[1]}<small> × ${x.mm[2]}</small></button>`).join('');
}
function setMode(mode, { fromUser = true, boot = false } = {}) {
  if (mode === 'photo') {
    stop();
    UI.view.style.visibility = 'hidden';
    UI.photo.classList.toggle('is-empty', !P.natW && !PL.ok); root.dataset.photoEmpty = UI.photo.classList.contains('is-empty') ? '1' : '';
    if (!P.natW) useSample(); else { layoutPhoto(); renderPhotoDoor(); }
    return;
  }
  UI.view.style.visibility = '';
  if (!G.ready) return;
  if (G.door && !boot) captureXfade(); // nothing on screen to cross-fade from while booting
  if (mode === 'house') {
    if (!PL.done) { probePlate().then(() => { if (state.mode === 'house') setMode('house', { fromUser }); }); return; }
    if (PL.ok) { enterPlate(); return; }
    mode = state.mode = 'studio'; syncUI();
  }
  leavePlate();
  sideRig();
  placeDoor();
  resize();
  rebuildDoor({ transition: false }); // back to the door with its frame (no-op if it is already that one)
  G.renderer.toneMappingExposure = 1.15;
  G.bloom.strength = .12; G.bloom.radius = .4; G.bloom.threshold = 3; // HDR-lit: only specular glints bloom
  G.finish.uniforms.uVig.value = .22;
  snapFull();
  renderNow();
  fadeXfade();
  start();
}
function sideRig() {
  G.studio.rig.rotation.y = state.side === 'inside' ? Math.PI : 0;
  G.studio.card.material.map = cardTex(state.side === 'inside' ? 'day' : 'warm');
  G.studio.card.material.color.setScalar(state.side === 'inside' ? 1.25 : 1.9);
}
function setSide() {
  if (!G.ready) return;
  sideRig();
  if (state.mode !== 'studio') return;
  if (reduceMotion) { captureXfade(); snapFull(); renderNow(); fadeXfade(); }
  else goFull(1.6); // in the studio, orbit round the wall
}

/* thumbnails for chips (lazy, cached, rerendered when timber/glass change) */
function thumbSpecs() {
  const base = { timber: state.timber, glass: state.glass, hardware: state.hardware, finish: state.finish };
  const tab = state.source === 'custom' ? ({ material: 'timber', glass: 'glass', hardware: 'hardware', finish: 'finish' }[UI.custom.dataset.open] || 'none') : ($('.cz-tab[aria-selected=true]', root)?.dataset.tab || 'design');
  const list = [];
  DOORS.forEach(d => list.push({ group: 'code', value: d.code, key: `d|${d.code}|${state.timber}|${state.glass}`, spec: { shot: 'design', w: 150, h: 260, prio: tab === 'design' ? 3 : 1, opts: { ...base, code: d.code, hardware: modelHasPull(d) ? undefined : 'black', finish: 'satin' } } }));
  TIMBERS.forEach(t => list.push({ group: 'timber', value: t.id, key: `t|${t.id}`, spec: { shot: 'timber', w: 128, h: 128, prio: tab === 'timber' ? 4 : 0, opts: { code: 'RDA 4P', timber: t.id, finish: 'satin' } } }));
  GLASS.forEach(g => list.push({ group: 'glass', value: g.id, key: `g|${g.id}|${state.timber}`, spec: { shot: 'glass', w: 128, h: 128, prio: tab === 'glass' ? 4 : 0, opts: { code: 'RDA 1L', timber: state.timber, glass: g.id } } }));
  HW.forEach(h => list.push({ group: 'hardware', value: h.id, key: `h|${h.id}|${state.timber}`, spec: { shot: 'hardware', w: 128, h: 128, prio: tab === 'hardware' ? 4 : 0, opts: { code: 'RDA 3V', timber: state.timber, hardware: h.id } } }));
  FIN.forEach(f => list.push({ group: 'finish', value: f.id, key: `f|${f.id}|${state.timber}`, spec: { shot: 'finish', w: 128, h: 128, prio: tab === 'finish' ? 4 : 0, opts: { code: 'RDA 4P', timber: state.timber, finish: f.id } } }));
  return list;
}
function refreshThumbs() {
  const job = (btns, key, spec) => btns.forEach(btn => {
    const img = $('img', btn); if (!img || img.dataset.key === key) return;
    btn.classList.add('is-pending'); img.dataset.want = key;
    queueThumb(key, spec, url => { if (img.dataset.want !== key) return; img.src = url; img.dataset.key = key; btn.classList.remove('is-pending'); btn.classList.add('has-thumb'); });
  });
  thumbSpecs().forEach(({ group, value, key, spec }) => {
    const v = CSS.escape(value);
    job($$(`.cz-chip[data-group="${group}"][data-value="${v}"], .cz-chip[data-tg="${group}"][data-tv="${v}"]`, root), key, spec);
  });
  // presets render from boot (sequentially, cached), first in the queue once the design tool is open
  if (HAS_CUSTOM) customThumbSpecs().forEach(({ sel, key, spec }) => job($$(sel, root), key, { ...spec, prio: state.source === 'custom' ? 6 : 1 }));
}

function initUI() {
  // option groups
  $$('[data-radios]', root).forEach(el => radioKeys(el, value => {
    const group = el.dataset.radios;
    if (group === 'glass' && !modelHasGlass(getModel(state.code))) return;
    if (group === 'hardware' && modelHasPull(getModel(state.code))) return;
    apply({ [group]: value });
  }));
  $$('.cz-seg', root).forEach(el => radioKeys(el, value => apply({ [el.dataset.group]: value })));
  // tabs
  const tabs = $$('.cz-tab', root);
  const selectTab = (t, focus) => {
    tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#czPanel-' + x.dataset.tab).hidden = !on; });
    if (focus) t.focus();
    T.queue.forEach(j => { j.prio = j.key.startsWith({ design: 'd|', timber: 't|', glass: 'g|', hardware: 'h|', finish: 'f|' }[t.dataset.tab]) ? 5 : j.prio; });
    t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', e => {
      const j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (j === undefined) return; e.preventDefault(); selectTab(tabs[(j + tabs.length) % tabs.length], true);
    });
  });
  UI.open.addEventListener('input', () => { setOpen(UI.open.value / 100, true); G.lastInteract = performance.now(); });
  $('#czReset').addEventListener('click', () => { G.lastInteract = performance.now(); goFull(); });
  $('#czEnquire').addEventListener('click', () => {
    const mf = $('#modelField'), tp = $('#topic'), custom = state.source === 'custom';
    if (mf) mf.value = custom ? `Custom design (RDA CUSTOM) · ${C.size[0]} × ${C.size[1]} × ${C.size[2]} mm` : summary();
    if (custom) {
      const ta = $('#contact textarea[name="message"]') || $('textarea[name="message"]');
      if (ta) {
        const text = customSpecText(), prev = ta.value.trim();
        // replace an earlier design we put there, keep anything the person typed
        ta.value = !prev || ta.dataset.czFilled === prev ? text : prev.split('\n\nCustom door design (RDA CUSTOM)')[0] + '\n\n' + text;
        ta.dataset.czFilled = ta.value.trim();
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
    if (tp) { tp.value = 'A door for my home'; tp.dispatchEvent(new Event('change', { bubbles: true })); }
    mf && mf.dispatchEvent(new Event('input', { bubbles: true }));
    const c = $('#contact');
    if (c) c.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    $('.cz-where', root).open = true;
    status(custom ? 'Your design is in the enquiry form, with a link back to it.' : 'Added to the enquiry form.');
  });
  // drawings and 3D files: cad.js loads on first use; FreeCAD/GLB buttons only show once cad.js has them
  let cadMod = null;
  const loadCad = async () => cadMod || (cadMod = await import('./cad.js'));
  const fileSlug = () => state.source === 'custom' ? `RDA-custom-${C.size[0]}x${C.size[1]}` : `${state.code.replace(/\s+/g, '-')}-${sizeMM(state.size).slice(0, 2).join('x')}`;
  const cad = async (kind, btn) => {
    if (btn.getAttribute('aria-busy') === 'true') return;
    const label = btn.textContent;
    try {
      const m = await loadCad(), opts = currentDoorOpts(), name = fileSlug();
      if (kind === 'glb') {
        btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Preparing…'; await nextPaint();
        const door = createDoor({ ...opts, frame: true, contactShadow: false, interior: false });
        try { m.downloadBlob(name + '.glb', await m.exportGLB(door)); } finally { door.userData.dispose?.(); }
        status('3D model saved (GLB).');
        return;
      }
      const d = D3.doorDrawing(opts);
      if (kind === 'dxf') m.download(name + '.dxf', m.toDXF(d), 'application/dxf');
      else if (kind === 'svg') m.download(name + '.svg', m.toSVG(d), 'image/svg+xml');
      else m.download(name + '.FCMacro', m.toFreeCAD(d), 'text/x-python');
      status({ dxf: 'CAD drawing saved (DXF, millimetres).', svg: 'Drawing saved (SVG).', fcmacro: 'FreeCAD model saved. Run it from Macro → Macros….' }[kind]);
    } catch (e) { console.warn('[customiser] export failed', e); status('The file could not be made. Please try again.'); }
    finally { btn.removeAttribute('aria-busy'); btn.textContent = label; }
  };
  $('#czScreenEye').addEventListener('click', () => { screenShown = !screenShown; syncScreenEye(); renderNow(); });
  $$('.cz-filebtn', root).forEach(b => b.addEventListener('click', () => cad(b.dataset.file, b)));
  // hide the FreeCAD / GLB rows until cad.js provides them (checked when the group is first opened)
  $$('#czFiles [data-needs]', root).forEach(el => { el.hidden = true; });
  const checkCad = async () => { try { const m = await loadCad(); $$('#czFiles [data-needs]', root).forEach(el => { el.hidden = typeof m[el.dataset.needs] !== 'function'; }); } catch (_) {} };
  $('#czFiles').addEventListener('toggle', e => { if (e.target.open) checkCad(); });
  (window.requestIdleCallback || setTimeout)(checkCad, { timeout: 8000 });
  if (HAS_CUSTOM) { initCustomUI(); initBlocksUI(); }
  $('#czSave').addEventListener('click', saveImage);
  $('#czShare').addEventListener('click', async () => {
    hashWritable = true; writeHash();
    const url = location.href.split('#')[0] + hashString();
    try { await navigator.clipboard.writeText(url); status('Link copied.'); }
    catch (_) { status('Copy this link: ' + url); }
  });
  initPhotoUI();
}
let statusTimer = 0;
function status(msg) { UI.status.textContent = msg; clearTimeout(statusTimer); statusTimer = setTimeout(() => { UI.status.textContent = ''; }, 4000); }

function download(canvas, name) {
  canvas.toBlob(b => {
    if (!b) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
}
function saveImage() {
  const slug = state.source === 'custom' ? `royal-doors-my-design-${C.size[0]}x${C.size[1]}` : `royal-doors-${state.code.replace(/\s+/g, '-')}-${state.timber}`.toLowerCase();
  if (state.mode === 'photo') {
    if (!P.natW || !P.frameRect) return;
    download(exportComposite(), slug + '-on-my-house.png'); status('Image saved.'); return;
  }
  if (!G.ready) return;
  let src;
  if (plateMode()) src = plateComposite();
  else {
    // render once at twice the screen size for the download, then put the screen size back
    const w = UI.view.clientWidth, h = UI.view.clientHeight;
    G.renderer.setPixelRatio(2); G.renderer.setSize(w, h, false); G.composer.setPixelRatio(2); G.composer.setSize(w, h);
    renderNow();
    src = mkCanvas(G.renderer.domElement.width, G.renderer.domElement.height); src.getContext('2d').drawImage(G.renderer.domElement, 0, 0);
  }
  resize();
  const strip = Math.round(src.height * .085);
  const c = mkCanvas(src.width, src.height + strip), g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.fillStyle = '#0e0a08'; g.fillRect(0, src.height, c.width, strip);
  g.fillStyle = '#f3ebe0'; g.font = `500 ${Math.round(strip * .36)}px "Cormorant Garamond", Georgia, serif`; g.textBaseline = 'middle';
  g.fillText('Royal Doors Australia', strip * .45, src.height + strip / 2);
  g.fillStyle = '#c8b8a6'; g.font = `400 ${Math.round(strip * .24)}px "Inter", system-ui, sans-serif`; g.textAlign = 'right';
  let line = summary();
  while (g.measureText(line).width > c.width * .62 && line.includes(' · ')) line = line.slice(0, line.lastIndexOf(' · '));
  g.fillText(line, c.width - strip * .45, src.height + strip / 2);
  download(c, slug + '.png'); status('Image saved.');
}

/* ══════════════════════════════════════════════════════════════════
   Design your own: state, options, summary, share link, history
   ══════════════════════════════════════════════════════════════════ */
const BLOCKS = D3.BLOCKS || {};
const PRESETS = HAS_CUSTOM ? (D3.PRESETS || []) : [];
const PAINTS = OPTIONS.paints || [{ id: 'charcoal', label: 'Charcoal', hex: '#2f3133' }, { id: 'off-white', label: 'Off white', hex: '#ece8df' }];
const STAINS = OPTIONS.stains || [{ id: 'walnut', label: 'Walnut', hex: '#5b3a24' }];
const HANDLES = OPTIONS.handle || [{ id: 'lever', label: 'Lever' }, { id: 'pull', label: 'Pull handle' }, { id: 'knob', label: 'Knob' }, { id: 'none', label: 'No handle' }];
const STD_H = [2040, 2100, 2340], STD_W = [820, 920, 1000, 1200];
const BUILDS = [{ id: 'frame', label: 'Frame and panel' }, { id: 'flush', label: 'Flush' }, { id: 'slats', label: 'Slats' }, { id: 'boards', label: 'Boards' }];
const FEATURES = [['none', 'None'], ['slot', 'Slot'], ['twin-slot', 'Twin slots'], ['oval', 'Oval'], ['circle', 'Circle'], ['arch', 'Arch'], ['diamond', 'Diamond'], ['squares', 'Squares'], ['slanted', 'Slanted lites'], ['waves', 'Waves'], ['vlites', 'Vertical lites'], ['hlites', 'Horizontal lites']].map(([id, label]) => ({ id, label }));
const COUNTED = ['squares', 'vlites', 'hlites', 'slanted', 'waves'];
const CELL_CYCLE = ['panel', 'flat', 'glass', 'lead', 'solid'];
const CELL_LABEL = { panel: 'Raised panel', flat: 'Flat panel', glass: 'Glass', lead: 'Leadlight', solid: 'Solid timber' };
const normSpec = sp => HAS_CUSTOM ? D3.normaliseSpec(sp || {}) : (sp || {});
const cloneJ = o => JSON.parse(JSON.stringify(o));
const isHex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const hexName = (hex, list) => (list.find(x => x.hex.toLowerCase() === String(hex).toLowerCase()) || {}).label || String(hex).toUpperCase();

function defaultCustom() {
  return {
    preset: 'four-panel', spec: normSpec(cloneJ(D3.DEFAULT_SPEC || {})), size: [2040, 920, 40],
    material: 'timber', timber: 'merbau', paint: '#2f3133', stain: '#5b3a24',
    finish: 'satin', glass: 'frosted', hardware: 'black', handle: 'lever', pullLength: 1200, hand: 'left',
    sidelights: 'none', sidelightWidth: 360, sidelightGlass: '', toplight: 0,
    extras: { kickplate: false, number: '', knocker: false, peephole: false, letterSlot: false }, frameColour: '',
    lock: 'deadbolt', security: Object.fromEntries(SECURITY.map(x => [x.id, false])), glassSafety: 'toughened',
  };
}
let C = defaultCustom();
let customFresh = false; // C was replaced from outside (hash, preset) and the door must be rebuilt

/* accept a design from a share link, a preset or randomise; anything unknown falls back to defaults */
function mergeCustom(src = {}) {
  const o = defaultCustom(), ids = list => v => list.some(x => x.id === v);
  const pick = (k, ok) => { if (src[k] !== undefined && ok(src[k])) o[k] = src[k]; };
  o.spec = normSpec(src.spec || {});
  if (Array.isArray(src.size)) o.size = [clamp(Math.round(+src.size[0] || 2040), 1980, 2700), clamp(Math.round(+src.size[1] || 920), 620, 1200), [35, 40, 45, 50].includes(+src.size[2]) ? +src.size[2] : 40];
  pick('timber', v => TIMBERS.some(t => t.id === v));
  pick('paint', isHex); pick('stain', isHex);
  o.material = ['timber', 'paint', 'stain'].includes(src.material) ? src.material : isHex(src.paint) ? 'paint' : isHex(src.stain) ? 'stain' : 'timber';
  pick('finish', ids(FIN)); pick('glass', ids(GLASS)); pick('hardware', ids(HW)); pick('handle', ids(HANDLES));
  if (src.pullLength) o.pullLength = clamp(Math.round(+src.pullLength) || 1200, 300, 1800);
  pick('hand', v => v === 'left' || v === 'right');
  pick('sidelights', v => ['none', 'left', 'right', 'both'].includes(v));
  if (src.sidelightWidth) o.sidelightWidth = clamp(Math.round(+src.sidelightWidth) || 360, 250, 450);
  pick('sidelightGlass', v => v === '' || ids(GLASS)(v));
  if (src.toplight !== undefined) o.toplight = +src.toplight ? clamp(Math.round(+src.toplight), 250, 500) : 0;
  const e = src.extras || {};
  o.extras = { kickplate: !!e.kickplate, knocker: !!e.knocker, peephole: !!e.peephole, letterSlot: !!e.letterSlot, number: String(e.number || '').replace(/[<>]/g, '').slice(0, 4) };
  pick('frameColour', v => v === '' || isHex(v));
  pick('lock', ids(LOCKS)); pick('glassSafety', ids(GSAFE));
  const sec = Array.isArray(src.security) ? Object.fromEntries(src.security.map(k => [k, true])) : (src.security || {});
  SECURITY.forEach(x => { o.security[x.id] = !!sec[x.id]; });
  // the old "peephole" extra is the door viewer now
  if (e.peephole && 'viewer' in o.security) { o.security.viewer = true; o.extras.peephole = false; }
  o.preset = typeof src.preset === 'string' ? src.preset : '';
  if (o.spec.build === 'slats' && src.handle === undefined) o.handle = 'pull';
  return o;
}
function customOpts(c = C) {
  return {
    code: { code: 'RDA CUSTOM', name: 'Your design', pattern: 'custom', spec: c.spec }, size: [...c.size], timber: c.timber,
    paint: c.material === 'paint' ? c.paint : null, stain: c.material === 'stain' ? c.stain : null,
    finish: c.finish, glass: c.glass, hardware: c.hardware, handle: c.handle, pullLength: c.pullLength, hand: c.hand,
    sidelights: c.sidelights, sidelightWidth: c.sidelightWidth, sidelightGlass: c.sidelightGlass || c.glass, toplight: c.toplight,
    extras: { ...c.extras }, frameColour: c.frameColour || null,
    lock: c.lock, security: { ...c.security }, glassSafety: c.glassSafety,
  };
}
function presetCustom(p) { const { spec, ...rest } = p.opts || {}; return mergeCustom({ ...rest, spec, preset: p.id }); }

/* the closest custom spec to a catalogue door ("Copy the catalogue door") */
function specFromModel(m) {
  const n = m.lites || 3, S = { build: 'flush', grooves: { dir: 'none', count: 0 } };
  switch (m.pattern) {
    case 'four-panel': return { build: 'frame', grid: { cols: 2, rows: [1, 1.2], cells: ['panel', 'panel', 'panel', 'panel'] } };
    case 'full-lite': return { build: 'frame', grid: { cols: 1, rows: [1], cells: ['glass'] } };
    case 'full-lite-leadlight': return { build: 'frame', grid: { cols: 1, rows: [1], cells: ['lead'] } };
    case 'raised-panel-toplite': return { build: 'frame', grid: { cols: 2, rows: [1, .55, .55], cells: ['lead', 'lead', 'panel', 'panel', 'panel', 'panel'] } };
    case 'leadlight-oval': case 'leadlight-sidelights': return { build: 'frame', feature: { type: 'oval', size: .75, kind: 'lead' } };
    case 'grooved-slot': return { build: 'flush', grooves: { dir: 'h', count: 4 }, feature: { type: 'slot', x: .75, size: .3 } };
    case 'horizontal-lites': return { ...S, feature: { type: 'hlites', count: n, size: m.size === 'broad' ? .9 : m.size === 'slot' ? .35 : .6 } };
    case 'vertical-lites': return { ...S, feature: { type: 'vlites', count: n, size: .6 } };
    case 'slanted-lites': return { ...S, feature: { type: 'slanted', count: n, size: .6 } };
    case 'wave-lites': return { ...S, feature: { type: 'waves', count: n, size: .6 } };
    case 'vertical-wave': return { ...S, feature: { type: 'waves', count: 1, size: .5 } };
    case 'square-lites': return { ...S, feature: { type: 'squares', count: n, size: .6 } };
    case 'narrow-lite': return { ...S, feature: { type: 'slot', x: 0, size: .4 } };
    case 'offset-lite': return { ...S, feature: { type: 'slot', x: .55, size: 1 } };
    case 'slatted-pull': return { build: 'slats', slats: { count: 17, gap: 8 } };
    default: return { build: 'frame' };
  }
}
function customFromCatalogue() {
  const m = getModel(state.code), [h, w, t] = sizeMM(state.size);
  return mergeCustom({
    spec: specFromModel(m), size: [h, w, t], timber: state.timber, glass: state.glass === 'leadlight' ? 'leadlight' : state.glass,
    hardware: state.hardware, finish: state.finish, hand: state.hand, handle: modelHasPull(m) ? 'pull' : 'lever',
    sidelights: m.pattern === 'leadlight-sidelights' ? 'both' : 'none', sidelightGlass: m.pattern === 'leadlight-sidelights' ? 'leadlight' : '', preset: '',
  });
}

/* tasteful random: a coherent build, a real size, a material from the palettes, matching metal */
function randomCustom() {
  const r = Math.random, any = a => a[Math.floor(r() * a.length)];
  const build = any(['frame', 'frame', 'flush', 'flush', 'slats', 'boards']);
  const spec = { build };
  if (build === 'frame') {
    if (r() < .3) spec.feature = { type: any(['oval', 'arch', 'circle', 'diamond']), size: .5 + r() * .35, kind: r() < .3 ? 'lead' : 'glass' };
    else spec.grid = any([
      { cols: 2, rows: [1, 1.2], cells: ['panel', 'panel', 'panel', 'panel'] },
      { cols: 2, rows: [1.3, 1], cells: ['glass', 'glass', 'flat', 'flat'] },
      { cols: 1, rows: [1, 1, 1], cells: ['flat', 'flat', 'flat'] },
      { cols: 3, rows: [1, 1.7], cells: ['glass', 'glass', 'glass', 'panel', 'panel', 'panel'] },
      { cols: 1, rows: [1.6, 1], cells: ['glass', 'panel'] },
      { cols: 2, rows: [1.1, .8, 1.1], cells: ['lead', 'lead', 'panel', 'panel', 'panel', 'panel'] },
    ]);
  } else if (build === 'flush') {
    const t = any(['slot', 'twin-slot', 'circle', 'vlites', 'hlites', 'squares', 'none']);
    spec.feature = { type: t, count: t === 'squares' ? 3 + Math.floor(r() * 3) : 3 + Math.floor(r() * 3), x: t.includes('slot') ? any([-.75, .75, 0]) : 0, size: .35 + r() * .4 };
    if (r() < .5) spec.grooves = { dir: any(['h', 'v']), count: 2 + Math.floor(r() * 4) };
  } else if (build === 'boards') spec.grooves = { dir: 'v', count: 4 + Math.floor(r() * 4) };
  else spec.slats = { count: 14 + Math.floor(r() * 8), gap: 6 + Math.floor(r() * 6) };
  const m = r(), material = m < .55 ? 'timber' : m < .85 ? 'paint' : 'stain';
  const paint = any(PAINTS).hex, dark = isHex(paint) && parseInt(paint.slice(1, 3), 16) < 90;
  const tall = build === 'flush' || build === 'slats' ? r() < .6 : r() < .2;
  return mergeCustom({
    spec, material, paint, stain: any(STAINS).hex, timber: any(TIMBERS).id,
    size: tall ? any([[2340, 1000, 40], [2340, 1200, 45], [2400, 1100, 50]]) : any([[2040, 820, 40], [2040, 920, 40], [2100, 920, 40]]),
    finish: material === 'paint' ? any(['satin', 'matte', 'gloss']) : any(['satin', 'oiled', 'matte']),
    glass: any(['frosted', 'frosted', 'clear', 'reeded', 'tinted']),
    hardware: build === 'slats' ? 'brushed' : material === 'paint' && dark ? any(['brass', 'brushed', 'black']) : any(['black', 'black', 'brushed', 'brass', 'bronze']),
    handle: build === 'slats' || (build === 'flush' && r() < .7) ? 'pull' : any(['lever', 'lever', 'knob']), pullLength: any([900, 1200, 1500]),
    hand: r() < .5 ? 'left' : 'right', sidelights: r() < .18 ? any(['left', 'right', 'both']) : 'none', toplight: r() < .1 ? 350 : 0,
    extras: { number: r() < .25 ? String(1 + Math.floor(r() * 98)) : '' }, preset: '',
  });
}

/* ── words ── */
const glassyCells = () => C.spec.build === 'frame' && C.spec.feature.type === 'none' ? C.spec.grid.cells.some(c => c === 'glass' || c === 'lead') : false;
function customHasGlass(c = C) {
  const sp = c.spec;
  if (sp.feature.type !== 'none' && sp.build !== 'slats' && sp.build !== 'boards') return true;
  if (sp.build === 'frame' && sp.feature.type === 'none' && sp.grid.cells.some(x => x === 'glass' || x === 'lead')) return true;
  if (sp.blocks.some(b => BLOCKS[b.type]?.cat === 'Openings' && ['glass', 'lead'].includes(b.fill || (BLOCKS[b.type].fills || [])[0]))) return true;
  return false;
}
function designLabel(c = C) {
  const sp = c.spec, f = sp.feature;
  if (sp.build === 'slats') return `${sp.slats.count} slats`;
  if (f.type !== 'none' && sp.build !== 'boards') return (FEATURES.find(x => x.id === f.type) || {}).label + (COUNTED.includes(f.type) ? ` × ${f.count}` : '');
  if (sp.build === 'frame') return `${sp.grid.cols} × ${sp.grid.rows.length} grid`;
  if (sp.grooves.dir !== 'none' && sp.grooves.count) return `${sp.grooves.count} grooves`;
  return 'Plain';
}
function materialLabel(c = C) {
  const t = timberOf(c.timber).name;
  if (c.material === 'paint') return `Painted ${hexName(c.paint, PAINTS)}`;
  if (c.material === 'stain') return `${t}, ${hexName(c.stain, STAINS)} stain`;
  return t;
}
const handleLabel = (c = C) => c.handle === 'none' ? 'No handle' : `${labelOf(HANDLES, c.handle)}, ${labelOf(HW, c.hardware)}`;
function surroundLabel(c = C) {
  const out = [];
  if (c.sidelights !== 'none') out.push(c.sidelights === 'both' ? 'Sidelights both sides' : `Sidelight ${c.sidelights}`);
  if (c.toplight) out.push(`Toplight ${c.toplight} mm`);
  return out.join(', ');
}
function extrasList(c = C) {
  const e = c.extras, out = [];
  if (e.number) out.push(`House number ${e.number}`); if (e.knocker) out.push('Knocker'); if (e.letterSlot) out.push('Letter slot'); if (e.peephole) out.push('Door viewer'); if (e.kickplate) out.push('Kick plate');
  return out;
}
const lockLabel = (c = C) => labelOf(LOCKS, c.lock);
const securityList = (c = C) => SECURITY.filter(x => c.security && c.security[x.id]).map(x => x.label);
function customSummary(c = C) {
  const parts = ['Your design', `${c.size[0]} × ${c.size[1]} × ${c.size[2]} mm`, `${labelOf(BUILDS, c.spec.build)}, ${designLabel(c).toLowerCase()}`, materialLabel(c)];
  if (customHasGlass(c) || c.sidelights !== 'none' || c.toplight) parts.push(labelOf(GLASS, c.glass) + (c.glass === 'leadlight' || c.glass === 'reeded' ? '' : ' glass'));
  parts.push(handleLabel(c));
  if (LOCKS.length) parts.push(lockLabel(c));
  if (GSAFE.length && (customHasGlass(c) || c.sidelights !== 'none' || c.toplight)) parts.push(labelOf(GSAFE, c.glassSafety));
  parts.push(labelOf(FIN, c.finish), c.hand === 'right' ? 'Hinged right' : 'Hinged left');
  const s = surroundLabel(c); if (s) parts.push(s);
  securityList(c).forEach(x => parts.push(x));
  if (c.spec.blocks.length) parts.push(`${c.spec.blocks.length} added part${c.spec.blocks.length > 1 ? 's' : ''}`);
  return parts.join(' · ');
}
/* the plain-text spec that goes into the enquiry message */
function customSpecText() {
  const c = C, sp = c.spec, L = [];
  L.push('Custom door design (RDA CUSTOM), made with the Royal Doors 3D designer');
  L.push(`Size: ${c.size[0]} high × ${c.size[1]} wide × ${c.size[2]} mm thick`);
  L.push(`Hinged: ${c.hand} (seen from outside)`);
  if (sp.build === 'frame') L.push(`Build: frame and panel (stiles ${Math.round(sp.stile)} mm, top rail ${Math.round(sp.topRail)} mm, bottom rail ${Math.round(sp.bottomRail)} mm)`);
  else L.push(`Build: ${labelOf(BUILDS, sp.build).toLowerCase()}`);
  if (sp.build === 'frame' && sp.feature.type === 'none') {
    const rows = [];
    for (let r = 0; r < sp.grid.rows.length; r++) rows.push(sp.grid.cells.slice(r * sp.grid.cols, (r + 1) * sp.grid.cols).map(x => CELL_LABEL[x].toLowerCase()).join(', '));
    L.push(`Layout: ${sp.grid.cols} × ${sp.grid.rows.length} grid, top to bottom: ${rows.join(' / ')}`);
  }
  if (sp.feature.type !== 'none' && sp.build !== 'slats' && sp.build !== 'boards') L.push(`Feature: ${designLabel(c).toLowerCase()}, ${sp.feature.kind === 'lead' ? 'leadlight' : 'glass'}`);
  if (sp.build === 'slats') L.push(`Slats: ${sp.slats.count}, ${Math.round(sp.slats.gap)} mm gaps`);
  if (sp.grooves.dir !== 'none' && sp.grooves.count) L.push(`Grooves: ${sp.grooves.count} ${({ h: 'horizontal', v: 'vertical', both: 'horizontal and vertical' })[sp.grooves.dir]}`);
  sp.blocks.forEach((b, i) => {
    const d = BLOCKS[b.type] || {};
    L.push(`Part ${i + 1}: ${d.label || b.type}${b.text ? ` "${b.text}"` : ''}${b.fill ? ` (${b.fill === 'lead' ? 'leadlight' : b.fill})` : ''}, ${Math.round(b.w)} × ${Math.round(b.h)} mm at ${Math.round(b.x)} mm from the left, ${Math.round(b.y)} mm up`);
  });
  L.push(`Material: ${materialLabel(c)}${c.material === 'paint' ? ` (${c.paint})` : c.material === 'stain' ? ` (${c.stain})` : ''}`);
  L.push(`Finish: ${labelOf(FIN, c.finish)}`);
  if (customHasGlass(c) || c.sidelights !== 'none' || c.toplight) L.push(`Glass: ${labelOf(GLASS, c.glass)}${GSAFE.length ? `, ${labelOf(GSAFE, c.glassSafety).toLowerCase()}` : ''}`);
  L.push(`Handle: ${handleLabel(c)}${c.handle === 'pull' ? ` (${c.pullLength} mm)` : ''}`);
  if (LOCKS.length) L.push(`Lock: ${lockLabel(c)}`);
  const sl = securityList(c); if (sl.length) L.push(`Security: ${sl.join(', ')}`);
  const s = surroundLabel(c); if (s) L.push(`Surround: ${s}${c.sidelights !== 'none' ? `, ${c.sidelightWidth} mm wide` : ''}${c.sidelightGlass ? `, ${labelOf(GLASS, c.sidelightGlass).toLowerCase()} glass` : ''}`);
  if (c.frameColour) L.push(`Frame colour: ${hexName(c.frameColour, PAINTS)} (${c.frameColour})`);
  const ex = extrasList(c); if (ex.length) L.push(`Extras: ${ex.join(', ')}`);
  L.push(`Design link: ${location.href.split('#')[0]}${designHash()}`);
  return L.join('\n');
}

/* ── share link: #design=<base64url JSON> ── */
const b64e = str => btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = str => decodeURIComponent(escape(atob(str.replace(/-/g, '+').replace(/_/g, '/'))));
function designHash() {
  const { preset, ...c } = C, v = { v: 1, c };
  if (state.mode !== 'studio') v.m = state.mode;
  if (state.mode === 'house' && PL.day) v.l = state.light;
  if (state.side !== 'outside') v.s = state.side;
  return '#design=' + b64e(JSON.stringify(v));
}
function readDesignHash(h) {
  if (!HAS_CUSTOM) return null;
  try {
    const v = JSON.parse(b64d(h.slice(8)));
    C = mergeCustom(v.c || {}); customFresh = true;
    return { ...normalise({ mode: v.m || 'studio', light: v.l, side: v.s }), source: 'custom' };
  } catch (e) { console.warn('[customiser] could not read the design link'); return null; }
}

/* ── undo ── */
const HIST = { stack: [], last: '' };
function commitHistory() {
  const j = JSON.stringify(C); if (j === HIST.last) return;
  if (HIST.last) HIST.stack.push(HIST.last);
  if (HIST.stack.length > 80) HIST.stack.shift();
  HIST.last = j; syncUndo();
}
function undo() {
  if (!HIST.stack.length) return;
  HIST.last = HIST.stack.pop(); C = JSON.parse(HIST.last); BE.sel = Math.min(BE.sel, C.spec.blocks.length - 1);
  customChanged('undo', { commit: false }); syncUndo(); status('Undone.');
}
function syncUndo() { const b = $('#czUndo'); if (b) b.disabled = !HIST.stack.length; }

/* ── path helpers for the generic controls ── */
const getK = path => path.split('.').reduce((o, k) => (o == null ? o : o[k]), C);
function setK(path, v) { const ks = path.split('.'); let o = C; ks.slice(0, -1).forEach(k => { o = o[k]; }); o[ks[ks.length - 1]] = v; }
function kindOf(k) {
  if (k === 'spec.build' || k === 'hand') return 'build';
  if (k.startsWith('size')) return 'size';
  if (k.startsWith('spec.') || k.startsWith('@rows')) return 'design';
  if (k === 'glass') return 'glass';
  if (['material', 'timber', 'paint', 'stain'].includes(k)) return 'material';
  if (k === 'finish') return 'finish';
  if (['hardware', 'handle', 'pullLength'].includes(k)) return 'hardware';
  if (k.startsWith('extras')) return 'extras';
  if (k === 'lock') return 'hardware';
  if (k === 'security.screen') return 'screen';
  if (k.startsWith('security')) return 'security';
  if (k === 'glassSafety') return 'spec';
  return 'surround';
}

/* one change from the design tool: keep the spec valid, rebuild (debounced), move the camera */
let customTimer = 0;
function setCustom(k, v, opt = {}) {
  const sp = C.spec;
  if (k === '@rows') {
    const n = clamp(v | 0, 1, 6), rows = sp.grid.rows, cols = sp.grid.cols, cells = sp.grid.cells;
    sp.grid.rows = Array.from({ length: n }, (_, i) => rows[i] ?? 1);
    sp.grid.cells = Array.from({ length: n * cols }, (_, i) => cells[i] ?? cells[(i % cols) + (Math.min(Math.floor(i / cols), rows.length - 1)) * cols] ?? 'panel');
  } else if (k === '@rowmode') {
    const n = sp.grid.rows.length;
    sp.grid.rows = sp.grid.rows.map((_, i) => v === 'top' ? (i === 0 ? 1.7 : 1) : v === 'bottom' ? (i === n - 1 ? 1.7 : 1) : v === 'middle' ? (i === Math.floor(n / 2) ? 1.7 : 1) : 1);
  } else if (k === 'spec.grid.cols') {
    const oc = sp.grid.cols, nc = v | 0, old = sp.grid.cells;
    sp.grid.cells = sp.grid.rows.flatMap((_, r) => Array.from({ length: nc }, (_, c) => old[r * oc + Math.min(c, oc - 1)] || 'panel'));
    sp.grid.cols = nc;
  } else if (k === '@toplight') C.toplight = v ? (C.toplight || 350) : 0;
  else if (k === 'spec.build') {
    sp.build = v;
    if (v === 'boards' && (sp.grooves.dir === 'none' || !sp.grooves.count)) sp.grooves = { dir: 'v', count: 5 };
    if (v === 'slats' && C.handle === 'lever') C.handle = 'pull';
    if (v === 'slats' && C.hardware === 'black') C.hardware = 'brushed';
  } else setK(k, v);
  if (k !== '@toplight' && k !== 'toplight') C.preset = k === 'preset' ? v : '';
  customChanged(kindOf(k), opt);
}
function customChanged(kind = '', { commit = true, live = false } = {}) {
  C.spec = normSpec(C.spec);
  if (commit) commitHistory();
  syncCustomUI();
  if (typeof drawElevation === 'function') drawElevation();
  if (state.source !== 'custom') return;
  UI.summary.textContent = summary(); syncCaption();
  hashWritable = true; writeHash();
  clearTimeout(customTimer);
  customTimer = setTimeout(async () => {
    const big = ['preset', 'random', 'undo', 'copy', 'start', 'build'].includes(kind);
    await rebuildDoor({ transition: big && !live });
    if (live || !commit || state.mode === 'photo') return;
    if (['size', 'build', 'surround', 'preset', 'random', 'copy', 'start', 'extras'].includes(kind)) goFull();
    else if (kind === 'hardware') shotFor('hardware');
    else if (kind === 'screen' || kind === 'spec') { if (G.shot === 'detail') goFull(); }
    else if (kind === 'glass') shotFor('glass');
    else if (kind === 'material') shotFor('timber');
    else if (kind === 'finish') shotFor('finish');
    else if (G.shot === 'detail') goFull();
  }, live ? 150 : 110);
  window.dispatchEvent(new CustomEvent('rda:customiser-change', { detail: { ...state, design: cloneJ(C), summary: summary() } }));
}
function replaceCustom(next, kind) { C = next; BE.sel = -1; customChanged(kind); refreshPresetMarks(); }

/* ── Design your own: panel ── */
const copt = (v, label, extra = '') => `<button type="button" role="radio" class="cz-opt" data-v="${esc(v)}" aria-checked="false" tabindex="-1"${extra}>${label}</button>`;
const cseg = (k, items, label, { num = false, cls = '' } = {}) =>
  `<div class="cz-cseg ${cls}" role="radiogroup" aria-label="${esc(label)}" data-k="${k}"${num ? ' data-num' : ''}>${items.map(it => copt(it.id, esc(it.label))).join('')}</div>`;
const cfield = (label, inner, when = '') => `<div class="cz-field"${when ? ` data-when="${when}"` : ''}><p class="cz-flabel">${label}</p>${inner}</div>`;
const crange = (k, label, min, max, step, { unit = 'mm', when = '', snaps = '' } = {}) =>
  `<label class="cz-crange"${when ? ` data-when="${when}"` : ''}><span class="cz-crange-top"><span>${label}</span><span class="cz-crange-val"><output data-out="${k}"></output><em class="cz-std" data-std="${k}" hidden>Standard</em></span></span><input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" data-unit="${unit}"${snaps ? ` data-snaps="${snaps}"` : ''}></label>`;
const ccheck = (k, label) => `<label class="cz-check"><input type="checkbox" data-k="${k}"><span>${label}</span></label>`;
const cchip = (tg, id, label, k) => `<button type="button" role="radio" class="cz-chip cz-chip--swatch" data-v="${esc(id)}" data-tg="${tg}" data-tv="${esc(id)}" aria-checked="false" tabindex="-1"><span class="cz-thumb" aria-hidden="true"><img alt="" decoding="async"></span><span class="cz-chip-text"><span class="cz-chip-label">${esc(label)}</span></span></button>`;
const cchips = (k, tg, list, label) => `<div class="cz-chips cz-chips--swatch" role="radiogroup" aria-label="${esc(label)}" data-k="${k}">${list.map(x => cchip(tg, x.id, x.label || x.name, k)).join('')}</div>`;
const cswatches = (k, list, label, { match = false } = {}) =>
  `<div class="cz-swatches" role="radiogroup" aria-label="${esc(label)}" data-k="${k}">${match ? `<button type="button" role="radio" class="cz-sw cz-sw--match" data-v="" aria-checked="false" tabindex="-1" title="Match the door"><span>Match</span></button>` : ''}${list.map(x => `<button type="button" role="radio" class="cz-sw" data-v="${x.hex}" aria-checked="false" tabindex="-1" title="${esc(x.label)}" aria-label="${esc(x.label)}" style="--c:${x.hex}"></button>`).join('')}<label class="cz-sw cz-sw--pick" title="Any colour"><input type="color" data-k="${k}" aria-label="Pick any colour for ${esc(label.toLowerCase())}"></label></div><p class="cz-swname" data-swname="${k}"></p>`;

const cnoteseg = (k, list, label) => `<div class="cz-cseg cz-cseg--notes" role="radiogroup" aria-label="${esc(label)}" data-k="${k}">${list.map(x => copt(x.id, `<span class="cz-no-l">${esc(x.label)}</span>${x.note ? `<span class="cz-no-n">${esc(x.note)}</span>` : ''}`, x.note ? ` title="${esc(x.note)}"` : '')).join('')}</div>`;
const cnotecheck = (k, label, note) => `<label class="cz-check cz-check--note"${note ? ` title="${esc(note)}"` : ''}><input type="checkbox" data-k="${k}"><span><span class="cz-no-l">${esc(label)}</span>${note ? `<span class="cz-no-n">${esc(note)}</span>` : ''}</span></label>`;
function customPanelHTML() {
  const vizNote = '<p class="cz-note">Visualisation only: confirm availability with your reseller.</p>';
  const steps = [
    ['start', 'Start from', `
      <div class="cz-presets" role="list">${PRESETS.map(p => `<button type="button" class="cz-chip cz-chip--design cz-preset" role="listitem" data-preset="${esc(p.id)}" aria-pressed="false"><span class="cz-thumb" aria-hidden="true"><img alt="" decoding="async"></span><span class="cz-chip-text"><span class="cz-chip-label">${esc(p.name)}</span></span></button>`).join('')}</div>
      <div class="cz-startrow"><button type="button" class="cz-textbtn" id="czCopyCat">Copy the catalogue door <span id="czCopyCode"></span></button></div>`],
    ['build', 'Build', `
      ${cseg('spec.build', BUILDS, 'Build', { cls: 'cz-cseg--2' })}
      <p class="cz-hint2" data-buildnote></p>
      ${crange('spec.stile', 'Stile width', 80, 160, 5, { when: 'build=frame' })}
      ${crange('spec.topRail', 'Top rail', 90, 200, 5, { when: 'build=frame' })}
      ${crange('spec.bottomRail', 'Bottom rail', 150, 300, 5, { when: 'build=frame' })}`],
    ['size', 'Size', `
      ${crange('size.0', 'Height', 1980, 2700, 10, { snaps: STD_H.join(',') })}
      ${crange('size.1', 'Width', 620, 1200, 10, { snaps: STD_W.join(',') })}
      ${cfield('Thickness', cseg('size.2', [35, 40, 45, 50].map(t => ({ id: t, label: t + ' mm' })), 'Thickness', { num: true }))}
      <p class="cz-note">Standard sizes are ${STD_H.join(', ')} high and ${STD_W.join(', ')} wide. Other sizes are made to order.</p>`],
    ['design', 'Design', `
      ${cfield('Feature', cseg('spec.feature.type', FEATURES, 'Feature', { cls: 'cz-cseg--3' }), 'build=frame|flush')}
      <p class="cz-hint2" data-when="build=frame&feature!=none">A feature takes the place of the panel grid.</p>
      ${crange('spec.feature.count', 'How many', 1, 8, 1, { unit: '', when: 'count=on&build=frame|flush' })}
      ${crange('spec.feature.x', 'Position', -1, 1, .05, { unit: 'pos', when: 'feature!=none&build=frame|flush' })}
      ${crange('spec.feature.size', 'Size', .2, 1, .05, { unit: '%', when: 'feature!=none&build=frame|flush' })}
      ${cfield('Glazing', cseg('spec.feature.kind', [{ id: 'glass', label: 'Glass' }, { id: 'lead', label: 'Leadlight' }], 'Feature glazing'), 'feature!=none&build=frame|flush')}
      <div data-when="grid=on">
        ${cfield('Columns', cseg('spec.grid.cols', [1, 2, 3].map(n => ({ id: n, label: String(n) })), 'Columns', { num: true }))}
        ${cfield('Rows', cseg('@rows', [1, 2, 3, 4, 5, 6].map(n => ({ id: n, label: String(n) })), 'Rows', { num: true }))}
        ${cfield('Row heights', cseg('@rowmode', [{ id: 'even', label: 'Even' }, { id: 'top', label: 'Tall top' }, { id: 'middle', label: 'Tall middle' }, { id: 'bottom', label: 'Tall bottom' }], 'Row heights', { cls: 'cz-cseg--2' }))}
        ${cfield('Panels <span class="cz-flabel-sub">Tap a panel to change it</span>', '<div class="cz-gridmap" id="czGridmap" role="group" aria-label="Panel layout"></div><p class="cz-gridkey">Raised panel · Flat panel · Glass · Leadlight · Solid</p>')}
        ${crange('spec.grid.mullion', 'Muntin width', 40, 120, 5)}
      </div>
      <div data-when="build=flush|boards|frame">
        ${cfield('Grooves', cseg('spec.grooves.dir', [{ id: 'none', label: 'None' }, { id: 'h', label: 'Across' }, { id: 'v', label: 'Down' }, { id: 'both', label: 'Both' }], 'Grooves'))}
        ${crange('spec.grooves.count', 'Number of grooves', 0, 12, 1, { unit: '', when: 'grooves=on' })}
      </div>
      <div data-when="build=slats">
        ${crange('spec.slats.count', 'Slats', 8, 30, 1, { unit: '' })}
        ${crange('spec.slats.gap', 'Gap between slats', 6, 20, 1)}
      </div>`],
    ['blocks', 'Parts', `<div id="czBlocksStep"></div>`],
    ['glass', 'Glass', `${cchips('glass', 'glass', GLASS, 'Glass')}<p class="cz-hint2" data-when="glass=none">This design has no glass yet. Add a feature, a glass panel or sidelights.</p>
      ${GSAFE.length ? cfield('Safety glass', cnoteseg('glassSafety', GSAFE, 'Safety glass')) : ''}${vizNote}`],
    ['material', 'Material', `
      ${cseg('material', [{ id: 'timber', label: 'Natural timber' }, { id: 'paint', label: 'Paint' }, { id: 'stain', label: 'Stain' }], 'Material')}
      <div data-when="material=timber|stain">${cfield('Timber', cchips('timber', 'timber', TIMBERS, 'Timber'))}</div>
      <div data-when="material=paint">${cfield('Paint colour', cswatches('paint', PAINTS, 'Paint colour'))}</div>
      <div data-when="material=stain">${cfield('Stain colour', cswatches('stain', STAINS, 'Stain colour'))}</div>
      <p class="cz-note">Colours on screen are a guide. Natural timber varies from board to board.</p>`],
    ['finish', 'Finish', `${cchips('finish', 'finish', FIN, 'Finish')}${vizNote}`],
    ['hardware', 'Handle', `
      ${cfield('Handle', cseg('handle', HANDLES, 'Handle', { cls: 'cz-cseg--2' }))}
      ${crange('pullLength', 'Pull length', 300, 1800, 50, { when: 'handle=pull' })}
      ${cfield('Metal', cchips('hardware', 'hardware', HW, 'Metal finish'))}
      ${cfield('Hinge side (seen from outside)', cseg('hand', [{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }], 'Hinge side'))}
      ${vizNote}`],
    ...(LOCKS.length || SECURITY.length ? [['security', 'Security', `
      ${LOCKS.length ? cfield('Lock', cnoteseg('lock', LOCKS, 'Lock')) : ''}
      ${SECURITY.length ? cfield('Security extras', `<div class="cz-checks cz-checks--notes">${SECURITY.map(x => cnotecheck('security.' + x.id, x.label, x.note)).join('')}</div>`) : ''}
      ${vizNote}`]] : []),
    ['surround', 'Surround', `
      ${cfield('Sidelights', cseg('sidelights', [{ id: 'none', label: 'None' }, { id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }, { id: 'both', label: 'Both' }], 'Sidelights'))}
      ${crange('sidelightWidth', 'Sidelight width', 250, 450, 10, { when: 'sidelights!=none' })}
      <div class="cz-field">${ccheck('@toplight', 'Toplight above the door')}</div>
      ${crange('toplight', 'Toplight height', 250, 500, 10, { when: 'toplight=on' })}
      ${cfield('Sidelight and toplight glass', cseg('sidelightGlass', [{ id: '', label: 'Same as door' }, ...GLASS], 'Sidelight glass', { cls: 'cz-cseg--3' }), 'lights=on')}
      ${cfield('Frame colour', cswatches('frameColour', PAINTS, 'Frame colour', { match: true }))}`],
    ['extras', 'Extras', `
      <div class="cz-checks">${ccheck('extras.knocker', 'Door knocker')}${ccheck('extras.letterSlot', 'Letter slot')}${'viewer' in (C.security || {}) ? '' : ccheck('extras.peephole', 'Peephole')}${ccheck('extras.kickplate', 'Kick plate')}</div>
      <label class="cz-text"><span class="cz-flabel">House number on the door</span><input type="text" data-k="extras.number" maxlength="4" inputmode="text" autocomplete="off" placeholder="e.g. 14"></label>
      ${vizNote}`],
  ];
  return `
    <div class="cz-ctools">
      <button type="button" class="cz-tool" id="czUndo" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7 4 12l5 5M4.5 12H15a5 5 0 0 1 0 10h-2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Undo</button>
      <button type="button" class="cz-tool" id="czRandom"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.5c4 0 6 10 10 10H21M3 17h3.5c1.6 0 2.8-1.6 3.9-3.6M13.6 9.6C14.7 8.1 15.6 7 17 7h4M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Surprise me</button>
      <button type="button" class="cz-tool" id="czStartAgain"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Start again</button>
    </div>
    <div class="cz-steps">${steps.map(([id, label, body], i) => `
      <section class="cz-step" data-step="${id}">
        <h3 class="cz-step-hd"><button type="button" class="cz-step-h" id="czStepH-${id}" aria-expanded="${i === 0}" aria-controls="czStep-${id}"><span class="cz-tab-n">${String(i + 1).padStart(2, '0')}</span><span class="cz-step-l">${label}</span><span class="cz-step-v" data-stepval="${id}"></span></button></h3>
        <div class="cz-step-b" id="czStep-${id}" role="region" aria-labelledby="czStepH-${id}"${i === 0 ? '' : ' hidden'}>${body}</div>
      </section>`).join('')}
    </div>`;
}

/* ── keep every control in step with C ── */
function whenCtx() {
  const sp = C.spec, ft = sp.feature.type;
  return {
    build: sp.build, feature: sp.build === 'slats' || sp.build === 'boards' ? 'none' : ft, handle: C.handle, sidelights: C.sidelights,
    toplight: C.toplight ? 'on' : 'off', material: C.material, grid: sp.build === 'frame' && ft === 'none' ? 'on' : 'off',
    count: COUNTED.includes(ft) ? 'on' : 'off', grooves: sp.grooves.dir !== 'none' ? 'on' : 'off',
    lights: C.sidelights !== 'none' || C.toplight ? 'on' : 'off', glass: customHasGlass() || C.sidelights !== 'none' || C.toplight ? 'some' : 'none',
  };
}
function whenOK(expr, c) {
  return expr.split('&').every(t => { const m = t.match(/^(\w+)(!?=)(.+)$/); if (!m) return true; const hit = m[3].split('|').includes(String(c[m[1]])); return m[2] === '=' ? hit : !hit; });
}
function fmtRange(k, v, unit) {
  if (unit === 'pos') return Math.abs(v) < .05 ? 'Centre' : `${Math.round(Math.abs(v) * 100)}% ${v < 0 ? 'left' : 'right'}`;
  if (unit === '%') return Math.round(v * 100) + '%';
  return unit ? `${Math.round(v)} ${unit}` : String(Math.round(v));
}
function rowMode() {
  const r = C.spec.grid.rows, n = r.length, mx = Math.max(...r);
  if (r.every(x => Math.abs(x - r[0]) < 1e-3)) return 'even';
  const i = r.indexOf(mx);
  return i === 0 ? 'top' : i === n - 1 ? 'bottom' : i === Math.floor(n / 2) ? 'middle' : '';
}
function syncCustomUI() {
  const P = UI.custom; if (!P) return;
  const ctx = whenCtx();
  $$('[data-when]', P).forEach(el => { el.hidden = !whenOK(el.dataset.when, ctx); });
  $$('[role=radiogroup][data-k]', P).forEach(g => {
    const k = g.dataset.k;
    const val = k === '@rows' ? C.spec.grid.rows.length : k === '@rowmode' ? rowMode() : getK(k);
    $$('[role=radio]', g).forEach(b => { const on = String(b.dataset.v).toLowerCase() === String(val ?? '').toLowerCase(); b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    if (!$$('[role=radio][aria-checked=true]', g).length) { const f = $('[role=radio]', g); if (f) f.tabIndex = 0; }
  });
  $$('input[type=range][data-k]', P).forEach(inp => {
    const k = inp.dataset.k, v = getK(k);
    if (document.activeElement !== inp || inp.dataset.dragging !== '1') inp.value = v;
    const out = $(`[data-out="${k}"]`, P); if (out) out.textContent = fmtRange(k, v, inp.dataset.unit);
    const std = $(`[data-std="${k}"]`, P); if (std) std.hidden = !(inp.dataset.snaps || '').split(',').map(Number).includes(Math.round(v));
  });
  $$('input[type=checkbox][data-k]', P).forEach(inp => { inp.checked = inp.dataset.k === '@toplight' ? !!C.toplight : !!getK(inp.dataset.k); });
  $$('input[type=text][data-k]', P).forEach(inp => { if (document.activeElement !== inp) inp.value = getK(inp.dataset.k) || ''; });
  $$('input[type=color][data-k]', P).forEach(inp => { const v = getK(inp.dataset.k); if (isHex(v)) inp.value = v; });
  $$('[data-swname]', P).forEach(el => { const k = el.dataset.swname, v = getK(k); el.textContent = !v ? 'Matches the door' : hexName(v, k === 'stain' ? STAINS : PAINTS); });
  // glass chips are there but say so when the design has no glass
  $$('[data-k="glass"] [role=radio]', P).forEach(b => b.setAttribute('aria-disabled', ctx.glass === 'none'));
  const note = $('[data-buildnote]', P);
  if (note) note.textContent = { frame: 'Stiles and rails around panels or glass, the traditional way to build a door.', flush: 'A smooth slab. Add grooves, a feature or parts of your own.', slats: 'Horizontal slats over a solid core.', boards: 'Vertical boards with V-grooves, a cottage or coastal look.' }[C.spec.build];
  renderGridmap();
  const sv = {
    start: (PRESETS.find(p => p.id === C.preset) || {}).name || 'Your own',
    build: labelOf(BUILDS, C.spec.build), size: `${C.size[0]} × ${C.size[1]} × ${C.size[2]}`, design: designLabel(),
    blocks: C.spec.blocks.length ? `${C.spec.blocks.length} added` : 'None', glass: ctx.glass === 'none' ? 'No glass' : labelOf(GLASS, C.glass),
    material: materialLabel(), finish: labelOf(FIN, C.finish), hardware: handleLabel(), surround: surroundLabel() || 'Door only',
    extras: extrasList().length ? extrasList().length + ' added' : 'None',
    security: [LOCKS.length ? labelOf(LOCKS, C.lock).replace(/ \(.*\)$/, '') : '', securityList().length ? `+${securityList().length}` : ''].filter(Boolean).join(' '),
  };
  $$('[data-stepval]', P).forEach(s => { s.textContent = sv[s.dataset.stepval] || ''; });
  const cc = $('#czCopyCode'); if (cc) cc.textContent = `(${state.code})`;
  refreshPresetMarks();
  if (typeof syncBlocksUI === 'function') syncBlocksUI();
}
function refreshPresetMarks() { $$('.cz-preset', UI.custom || root).forEach(b => b.setAttribute('aria-pressed', b.dataset.preset === C.preset)); }

let gridSig = '';
function renderGridmap() {
  const el = $('#czGridmap'); if (!el) return;
  const g = C.spec.grid, sig = JSON.stringify([g.cols, g.rows, g.cells]);
  if (sig === gridSig) return; gridSig = sig;
  el.style.gridTemplateColumns = `repeat(${g.cols}, 1fr)`;
  el.style.gridTemplateRows = g.rows.map(r => r + 'fr').join(' ');
  el.innerHTML = g.cells.map((c, i) => `<button type="button" class="cz-cell cz-cell--${c}" data-cell="${i}" aria-label="Row ${Math.floor(i / g.cols) + 1}, column ${i % g.cols + 1}: ${CELL_LABEL[c]}. Press to change."><span>${CELL_LABEL[c]}</span></button>`).join('');
}

function initCustomUI() {
  const P = UI.custom; if (!P) return;
  // radio groups (generic): numbers where data-num
  $$('[role=radiogroup][data-k]', P).forEach(g => radioKeys(g, (_, btn) => {
    const k = g.dataset.k, value = btn.dataset.v;
    if (k === 'glass' && whenCtx().glass === 'none') { status('Add some glass first: a feature, a glass panel or sidelights.'); return; }
    setCustom(k, g.hasAttribute('data-num') ? Number(value) : value);
  }));
  P.addEventListener('input', e => {
    const inp = e.target, k = inp.dataset && inp.dataset.k; if (!k) return;
    if (inp.type === 'range') {
      let v = Number(inp.value);
      const snaps = (inp.dataset.snaps || '').split(',').filter(Boolean).map(Number);
      const near = snaps.find(s => Math.abs(s - v) <= 25); if (near !== undefined) { v = near; inp.value = v; }
      inp.dataset.dragging = '1';
      setCustom(k, v, { live: true, commit: false });
    } else if (inp.type === 'text') setCustom(k, inp.value.replace(/[<>]/g, '').slice(0, 4), { live: true, commit: false });
    else if (inp.type === 'color') setCustom(k, inp.value, { live: true, commit: false });
  });
  P.addEventListener('change', e => {
    const inp = e.target, k = inp.dataset && inp.dataset.k; if (!k) return;
    if (inp.type === 'checkbox') { setCustom(k, inp.checked); return; }
    inp.dataset.dragging = '';
    customChanged(kindOf(k), { commit: true });
  });
  // accordion: one step open at a time
  $$('.cz-step-h', P).forEach(h => h.addEventListener('click', () => openStep(h.closest('.cz-step').dataset.step, h.getAttribute('aria-expanded') !== 'true')));
  // grid map cells cycle through the infill kinds
  $('#czGridmap', P)?.addEventListener('click', e => {
    const b = e.target.closest('[data-cell]'); if (!b) return;
    const i = +b.dataset.cell, cells = C.spec.grid.cells, next = CELL_CYCLE[(CELL_CYCLE.indexOf(cells[i]) + 1) % CELL_CYCLE.length];
    cells[i] = next; C.preset = '';
    customChanged(next === 'glass' || next === 'lead' ? 'glass' : 'design');
    requestAnimationFrame(() => $(`[data-cell="${i}"]`, P)?.focus());
  });
  $$('.cz-preset', P).forEach(b => b.addEventListener('click', () => { const p = PRESETS.find(x => x.id === b.dataset.preset); if (p) { replaceCustom(presetCustom(p), 'preset'); status(`${p.name}: change anything you like.`); } }));
  $('#czCopyCat', P)?.addEventListener('click', () => { replaceCustom(customFromCatalogue(), 'copy'); status(`Started from ${state.code}.`); });
  $('#czRandom', P).addEventListener('click', () => replaceCustom(randomCustom(), 'random'));
  $('#czStartAgain', P).addEventListener('click', () => { replaceCustom(defaultCustom(), 'start'); status('Back to the start.'); });
  $('#czUndo', P).addEventListener('click', undo);
  P.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { e.preventDefault(); undo(); } });
}
function openStep(id, open = true) {
  $$('.cz-step', UI.custom).forEach(s => {
    const on = open && s.dataset.step === id;
    $('.cz-step-h', s).setAttribute('aria-expanded', on); $('.cz-step-b', s).hidden = !on;
  });
  UI.custom.dataset.open = open ? id : '';
  if (typeof setEditorOpen === 'function') setEditorOpen(open && id === 'blocks');
  const s = $(`.cz-step[data-step="${id}"]`, UI.custom);
  if (open && s && isMobile()) requestAnimationFrame(() => s.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' }));
  refreshThumbs();
}

/* thumbnails for the design-tool chips and presets */
function customThumbSpecs() {
  const c = C, list = [];
  PRESETS.forEach(p => list.push({ sel: `.cz-preset[data-preset="${CSS.escape(p.id)}"]`, key: `p|${p.id}`, spec: { shot: 'design', w: 150, h: 260, prio: 2, opts: customOpts(presetCustom(p)) } }));
  return list;
}

/* ══════════════════════════════════════════════════════════════════
   Parts editor: a 2D front elevation (outside view, millimetres) with a
   block library. Parts are spec.blocks = [{ type, x, y, w, h, fill?, text? }],
   x/y = bottom-left from the leaf's bottom-left as seen from outside.
   ══════════════════════════════════════════════════════════════════ */
const BE = { sel: -1, warnings: [], open: false, drag: null, guides: [], cat: 'Openings', q: '', d: null, W: 820, H: 2040, pxmm: .2 };
const BCATS = ['Openings', 'Surface', 'Hardware'];
const SVGNS = 'http://www.w3.org/2000/svg';
const THIN = { 'groove-h': 'h', 'groove-v': 'w', 'inlay-h': 'h', 'inlay-v': 'w' };
const blockLabel = b => (BLOCKS[b.type] || {}).label || b.type;

function onDoorWarnings(w) {
  BE.warnings = w || [];
  if (BE.open) drawElevation();
  if (UI.custom) syncBlocksUI();
}
const warnFor = i => BE.warnings.find(w => w.block === i);

/* shape of a block as SVG markup, in a y-up box (x, y, w, h); Y() flips to SVG space */
function blockShape(type, x, y, w, h, Y, cls = '') {
  const cx = x + w / 2, cy = y + h / 2, poly = pts => `<polygon class="${cls}" points="${pts.map(([px, py]) => `${px.toFixed(1)},${Y(py).toFixed(1)}`).join(' ')}"/>`;
  const rect = (rx = 0, xx = x, yy = y, ww = w, hh = h, c = cls) => `<rect class="${c}" x="${xx.toFixed(1)}" y="${Y(yy + hh).toFixed(1)}" width="${Math.max(.5, ww).toFixed(1)}" height="${Math.max(.5, hh).toFixed(1)}" rx="${rx}"/>`;
  const ell = (ex, ey, rx, ry, c = cls) => `<ellipse class="${c}" cx="${ex.toFixed(1)}" cy="${Y(ey).toFixed(1)}" rx="${Math.max(.5, rx).toFixed(1)}" ry="${Math.max(.5, ry).toFixed(1)}"/>`;
  const P = [];
  switch (type) {
    case 'rect': case 'slot': case 'routed': case 'kickplate': case 'pushplate': case 'letterslot': return rect(type === 'slot' ? Math.min(w, h) * .1 : type === 'pushplate' || type === 'letterslot' ? Math.min(w, h) * .15 : 0);
    case 'rounded': return rect(Math.min(w, h) * .2);
    case 'circle': case 'oval': return ell(cx, cy, w / 2, h / 2);
    case 'arch': { const r = w / 2, ys = Math.max(y, y + h - r), k = Math.min(1, h / r); P.push([x, y], [x + w, y], [x + w, ys]); for (let i = 1; i < 24; i++) { const a = i / 24 * Math.PI; P.push([cx + r * Math.cos(a), ys + r * Math.sin(a) * k]); } P.push([x, ys]); return poly(P); }
    case 'gothic': { const ys = Math.max(y, y + h - .866 * w), k = Math.min(1, h / (.866 * w)); P.push([x, y], [x + w, y], [x + w, ys]); for (let i = 1; i <= 10; i++) { const a = i / 10 * Math.PI / 3; P.push([x + w * Math.cos(a), ys + w * Math.sin(a) * k]); } for (let i = 1; i < 10; i++) { const a = 2 * Math.PI / 3 + i / 10 * Math.PI / 3; P.push([x + w + w * Math.cos(a), ys + w * Math.sin(a) * k]); } P.push([x, ys]); return poly(P); }
    case 'diamond': return poly([[cx, y], [x + w, cy], [cx, y + h], [x, cy]]);
    case 'triangle': return poly([[x, y], [x + w, y], [cx, y + h]]);
    case 'hexagon': for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; P.push([cx + w / 2 * Math.cos(a), cy + h / 2 * Math.sin(a)]); } return poly(P);
    case 'octagon': { const s = 1 / Math.cos(Math.PI / 8); for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i / 8 * Math.PI * 2; P.push([cx + w / 2 * s * Math.cos(a) * .92, cy + h / 2 * s * Math.sin(a) * .92]); } return poly(P); }
    case 'quatrefoil': for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, rr = .58 + .42 * Math.abs(Math.cos(2 * a)); P.push([cx + w / 2 * rr * Math.cos(a), cy + h / 2 * rr * Math.sin(a)]); } return poly(P);
    case 'wave': { const amp = Math.min(h * .4, 45); for (let i = 0; i <= 20; i++) P.push([x + w * i / 20, y + h - amp + Math.sin(i / 20 * Math.PI * 2) * amp * .6]); for (let i = 20; i >= 0; i--) P.push([x + w * i / 20, y + amp + Math.sin(i / 20 * Math.PI * 2) * amp * .6]); return poly(P); }
    case 'groove-h': return `<line class="${cls}" x1="${x}" y1="${Y(cy)}" x2="${x + w}" y2="${Y(cy)}"/>`;
    case 'groove-v': return `<line class="${cls}" x1="${cx}" y1="${Y(y)}" x2="${cx}" y2="${Y(y + h)}"/>`;
    case 'inlay-h': case 'inlay-v': return rect(0);
    case 'lever': { const r = Math.min(h, w) * .42; return ell(x + w - r, cy, r, r) + rect(r * .5, x, cy - r * .35, w - r, r * .7); }
    case 'knob': case 'peephole': return ell(cx, cy, w / 2, h / 2);
    case 'pull': return rect(Math.min(w, h) / 2);
    case 'knocker': { const R = Math.min(w, h) * .36; return ell(cx, y + h - Math.min(w, h) * .12, Math.min(w, h) * .14, Math.min(w, h) * .14) + `<ellipse class="${cls} cz-ring" cx="${cx.toFixed(1)}" cy="${Y(y + h - R - Math.min(w, h) * .12).toFixed(1)}" rx="${R.toFixed(1)}" ry="${R.toFixed(1)}"/>`; }
    case 'number': return rect(Math.min(w, h) * .08) + `<text class="cz-num" x="${cx}" y="${Y(cy)}" font-size="${(h * .62).toFixed(0)}" text-anchor="middle" dominant-baseline="central">${esc((BE.textFor && BE.textFor()) || '12')}</text>`;
    default: return rect(0);
  }
}
/* library icon: the block's shape fitted into a 40 × 40 box */
function blockIcon(type) {
  const d = BLOCKS[type] || { w: 100, h: 100 }, k = 30 / Math.max(d.w, d.h), w = Math.max(d.w * k, THIN[type] === 'w' ? 2 : 6), h = Math.max(d.h * k, THIN[type] === 'h' ? 2 : 6);
  const x = 20 - w / 2, y = 20 - h / 2;
  BE.textFor = () => d.text || '12';
  const inner = blockShape(type, x, y, w, h, v => 40 - v, 'cz-ico');
  BE.textFor = null;
  return `<svg viewBox="0 0 40 40" aria-hidden="true">${inner}</svg>`;
}

/* ── panel step: library, selected part, list of parts ── */
function blocksStepHTML() {
  const types = Object.keys(BLOCKS);
  return `
    <p class="cz-hint2">Drag a part onto the drawing, or tap it to add it in the middle. Drag parts to move them, pull the corners to resize. Arrow keys move 1 mm (Shift: 10 mm).</p>
    <div class="cz-lib">
      <input type="search" class="cz-lib-search" id="czLibSearch" placeholder="Search parts" aria-label="Search parts" autocomplete="off">
      <div class="cz-cseg cz-lib-cats" role="tablist" aria-label="Part types">${BCATS.map((c, i) => `<button type="button" role="tab" class="cz-opt" data-cat="${c}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${c}</button>`).join('')}</div>
      <div class="cz-lib-grid" id="czLibGrid">${types.map(t => `<button type="button" class="cz-lib-item" data-type="${t}" data-cat="${BLOCKS[t].cat}" title="${esc(BLOCKS[t].label)}">${blockIcon(t)}<span>${esc(BLOCKS[t].label)}</span></button>`).join('')}</div>
    </div>
    <div class="cz-bp" id="czBp" hidden>
      <div class="cz-bp-head"><p class="cz-bp-title" id="czBpTitle"></p><button type="button" class="cz-textbtn cz-bp-done" id="czBpDone">Done</button></div>
      <p class="cz-bp-warn" id="czBpWarn" role="alert" hidden></p>
      <div class="cz-field" id="czBpFillWrap"><p class="cz-flabel">Fill</p><div class="cz-cseg" role="radiogroup" aria-label="Fill" id="czBpFill"></div></div>
      <label class="cz-text" id="czBpTextWrap"><span class="cz-flabel">Number</span><input type="text" id="czBpText" maxlength="4" autocomplete="off"></label>
      <div class="cz-bp-nums">${['x', 'y', 'w', 'h'].map(k => `<label><span>${{ x: 'From left', y: 'From bottom', w: 'Width', h: 'Height' }[k]}</span><input type="number" step="1" data-bk="${k}" inputmode="numeric"><em>mm</em></label>`).join('')}</div>
      <div class="cz-bp-acts"><button type="button" class="cz-opt" id="czBpDup">Duplicate</button><button type="button" class="cz-opt" id="czBpMirror">Mirror copy</button><button type="button" class="cz-opt cz-opt--danger" id="czBpDel">Delete</button></div>
    </div>
    <div class="cz-field"><p class="cz-flabel">Parts on this door</p><ol class="cz-layers" id="czLayers"></ol><p class="cz-hint2" id="czLayersEmpty">No parts yet.</p><p class="cz-bp-warn" id="czGenWarn" hidden></p></div>`;
}

function syncBlocksUI() {
  const L = $('#czLayers'); if (!L) return;
  const bl = C.spec.blocks;
  if (BE.sel >= bl.length) BE.sel = -1;
  L.innerHTML = bl.map((b, i) => { const w = warnFor(i); return `<li><button type="button" class="cz-layer${i === BE.sel ? ' is-sel' : ''}" data-i="${i}" aria-pressed="${i === BE.sel}"><span class="cz-layer-ico">${blockIcon(b.type)}</span><span class="cz-layer-l">${esc(blockLabel(b))}${b.text ? ` “${esc(b.text)}”` : ''}</span><span class="cz-layer-d">${Math.round(b.w)} × ${Math.round(b.h)}</span>${w ? `<span class="cz-badge" title="${esc(w.reason)}">!</span>` : ''}</button><button type="button" class="cz-layer-x" data-del="${i}" aria-label="Delete ${esc(blockLabel(b))}">×</button></li>`; }).join('');
  $('#czLayersEmpty').hidden = bl.length > 0;
  const gen = BE.warnings.filter(w => w.block === null);
  $('#czGenWarn').hidden = !gen.length; $('#czGenWarn').textContent = gen.length ? `Part of the design could not be cut: ${gen[0].reason}.` : '';
  const bp = $('#czBp'), b = bl[BE.sel];
  bp.hidden = !b;
  bp.classList.toggle('is-sheet', !!b && isMobile());
  if (!b) return;
  const def = BLOCKS[b.type] || {};
  $('#czBpTitle').textContent = `${BE.sel + 1}. ${def.label}`;
  const w = warnFor(BE.sel); $('#czBpWarn').hidden = !w; $('#czBpWarn').textContent = w ? `This part is not on the door yet: ${w.reason}. Move it or make it smaller.` : '';
  const fills = def.fills || [];
  $('#czBpFillWrap').hidden = !fills.length;
  const cur = fills.includes(b.fill) ? b.fill : fills[0];
  $('#czBpFill').innerHTML = fills.map(f => `<button type="button" role="radio" class="cz-opt" data-v="${f}" aria-checked="${f === cur}" tabindex="${f === cur ? 0 : -1}">${{ glass: 'Glass', lead: 'Leadlight', panel: 'Raised panel', flat: 'Flat panel' }[f] || f}</button>`).join('');
  $('#czBpTextWrap').hidden = b.type !== 'number';
  if (document.activeElement !== $('#czBpText')) $('#czBpText').value = b.text || '';
  $$('[data-bk]', bp).forEach(inp => { if (document.activeElement !== inp) inp.value = Math.round(b[inp.dataset.bk]); inp.disabled = (THIN[b.type] === inp.dataset.bk); });
}

/* ── adding, moving, sizing ── */
function zoneMM() {
  const sp = C.spec, W = C.size[1], H = C.size[0];
  return sp.build === 'frame' ? { x0: sp.stile + 20, y0: sp.bottomRail + 20, x1: W - sp.stile - 20, y1: H - sp.topRail - 20 }
    : sp.build === 'slats' ? { x0: 70, y0: 100, x1: W - 150, y1: H - 100 } : { x0: 70, y0: 100, x1: W - 70, y1: H - 100 };
}
function newBlock(type, at) {
  const def = BLOCKS[type]; if (!def) return null;
  const W = C.size[1], H = C.size[0], Z = zoneMM(), right = C.hand === 'right';
  let w = Math.min(def.w, W - 40), h = Math.min(def.h, H - 200);
  if (def.cat === 'Openings') { w = Math.min(w, Z.x1 - Z.x0 - 20); h = Math.min(h, Z.y1 - Z.y0 - 20); if (def.square) w = h = Math.min(w, h); }
  if (type === 'kickplate') w = W - 60;
  const b = { type, w: Math.round(w), h: Math.round(h) };
  // sensible homes for hardware; everything else in the middle of the face
  const home = { lever: [W - 70 - w, 1000 - h / 2], knob: [W - 65 - w / 2, 1000 - h / 2], pull: [W - 90 - w / 2, Math.min(1050 - h / 2, H - 150 - h)], knocker: [(W - w) / 2, 1300], number: [(W - w) / 2, 1560], peephole: [(W - w) / 2, 1500], letterslot: [(W - w) / 2, 800], kickplate: [30, 30], pushplate: [W - 80 - w, 1050 - h / 2] }[type];
  if (at) { b.x = at[0] - w / 2; b.y = at[1] - h / 2; }
  else if (home) { b.x = right ? W - home[0] - w : home[0]; b.y = home[1]; }
  else { b.x = (W - w) / 2; b.y = clamp(H * .55 - h / 2, Z.y0, Z.y1 - h); }
  b.x = Math.round(clamp(b.x, -100, W + 100 - w)); b.y = Math.round(clamp(b.y, -100, H + 100 - h));
  if (def.fills) b.fill = def.fills[0];
  if (type === 'number') b.text = C.extras.number || def.text || '12';
  return b;
}
function addBlock(type, at) {
  const b = newBlock(type, at); if (!b) return;
  C.spec.blocks.push(b); BE.sel = C.spec.blocks.length - 1; C.preset = '';
  customChanged(BLOCKS[type].cat === 'Openings' ? 'blocks' : 'blocks');
  status(`${BLOCKS[type].label} added.`);
  requestAnimationFrame(() => focusBlock(BE.sel));
}
function focusBlock(i) { const g = $(`#czElevRoot [data-i="${i}"]`); if (g && BE.open) g.focus({ preventScroll: true }); }
function deleteBlock(i) { if (i < 0) return; const b = C.spec.blocks.splice(i, 1)[0]; BE.sel = -1; customChanged('blocks'); status(`${blockLabel(b)} removed.`); }
function duplicateBlock(i, mirror = false) {
  const b = C.spec.blocks[i]; if (!b) return;
  const n = { ...b };
  if (mirror) n.x = Math.round(C.size[1] - b.x - b.w); else { n.x = b.x + 30; n.y = b.y - 30; }
  if (mirror && Math.abs(n.x - b.x) < 2) { status('This part is already on the centre line.'); return; }
  C.spec.blocks.push(n); BE.sel = C.spec.blocks.length - 1; customChanged('blocks');
  requestAnimationFrame(() => focusBlock(BE.sel));
}

/* snapping: grid 10 mm, the leaf centreline, the face edges and other parts' edges and centres */
function snapTargets(axis, skip) {
  const W = C.size[1], H = C.size[0], Z = zoneMM(), t = [];
  if (axis === 'x') t.push(W / 2, 0, W, Z.x0 - 20, Z.x1 + 20); else t.push(0, H, Z.y0 - 20, Z.y1 + 20, H / 2);
  C.spec.blocks.forEach((o, i) => { if (i === skip) return; const a = axis === 'x' ? o.x : o.y, s = axis === 'x' ? o.w : o.h; t.push(a, a + s / 2, a + s); });
  return t;
}
function snapMove(pos, size, axis, skip, free) {
  if (free) return { v: Math.round(pos) };
  const th = 8 / BE.pxmm, T = snapTargets(axis, skip);
  let best = null;
  [0, .5, 1].forEach(f => T.forEach(t => { const d = t - (pos + size * f); if (Math.abs(d) <= th && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t }; }));
  if (best) return { v: Math.round(pos + best.d), guide: best.t };
  return { v: Math.round(pos / 10) * 10 };
}
function snapEdge(v, axis, skip, free) {
  if (free) return { v: Math.round(v) };
  const th = 8 / BE.pxmm; let best = null;
  snapTargets(axis, skip).forEach(t => { const d = t - v; if (Math.abs(d) <= th && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t }; });
  return best ? { v: Math.round(best.t), guide: best.t } : { v: Math.round(v / 10) * 10 };
}

/* ── drawing ── */
function elevColours() {
  const t = timberOf(C.timber) || {};
  const base = C.material === 'paint' ? C.paint : C.material === 'stain' ? C.stain : (t.base || '#7a3b1f');
  return { base };
}
function drawElevation() {
  if (!BE.open || !UI.elev) return;
  let d;
  try { d = D3.doorDrawing(customOpts()); } catch (e) { console.warn('[customiser] drawing failed', e); return; }
  BE.d = d;
  const lx = d.leaf.x, W = d.leaf.w, H = d.leaf.h; BE.W = W; BE.H = H;
  const pad = Math.max(W, H) * .07, vb = [-pad, -pad * .6, W + pad * 2, H + pad * 1.9];
  UI.elev.setAttribute('viewBox', vb.join(' '));
  const r = UI.elev.getBoundingClientRect(); BE.pxmm = r.width ? Math.min(r.width / vb[2], r.height / vb[3]) : .2;
  const Y = y => H - y, X = x => x - lx;
  const pts = p => p.map(([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join(' ');
  const inLeaf = p => p.some(([x]) => x >= lx - 1 && x <= lx + W + 1);
  const { base } = elevColours();
  let s = `<rect class="cz-e-leaf" x="0" y="0" width="${W}" height="${H}" style="fill:${base}"/>`;
  s += d.members.map(m => `<polygon class="cz-e-member" points="${pts(m)}"/>`).join('');
  s += d.slats.map(m => `<polygon class="cz-e-slat" points="${pts(m)}"/>`).join('');
  s += d.openings.filter(o => inLeaf(o.pts)).map(o => `<polygon class="cz-e-op cz-e-${o.kind}" points="${pts(o.pts)}"/>`).join('');
  s += d.grooves.map(g => `<polyline class="cz-e-groove" points="${pts(g)}"/>`).join('');
  s += d.surface.map(g => `<polygon class="cz-e-surf" points="${pts(g.pts)}"/>`).join('');
  // hinges on the hinge side (seen from outside) and the centre line
  const hx = C.hand === 'right' ? W - 6 : -6;
  [.12, .5, .88].forEach(f => { s += `<rect class="cz-e-hinge" x="${hx}" y="${Y(H * f + 50)}" width="12" height="100"/>`; });
  s += `<line class="cz-e-centre" x1="${W / 2}" y1="${-pad * .3}" x2="${W / 2}" y2="${H + pad * .3}"/>`;
  // dimensions
  const fs = Math.max(W, H) * .022;
  s += `<g class="cz-e-dim"><line x1="0" y1="${H + pad * .55}" x2="${W}" y2="${H + pad * .55}"/><line x1="0" y1="${H + pad * .4}" x2="0" y2="${H + pad * .7}"/><line x1="${W}" y1="${H + pad * .4}" x2="${W}" y2="${H + pad * .7}"/><text x="${W / 2}" y="${H + pad * .55 - fs * .5}" font-size="${fs}" text-anchor="middle">${Math.round(W)}</text>`;
  s += `<line x1="${W + pad * .55}" y1="0" x2="${W + pad * .55}" y2="${H}"/><line x1="${W + pad * .4}" y1="0" x2="${W + pad * .7}" y2="0"/><line x1="${W + pad * .4}" y1="${H}" x2="${W + pad * .7}" y2="${H}"/><text x="${W + pad * .55 + fs * .4}" y="${H / 2}" font-size="${fs}" transform="rotate(-90 ${W + pad * .55 + fs * .4} ${H / 2})" text-anchor="middle" dominant-baseline="hanging">${Math.round(H)}</text></g>`;
  // the parts themselves (selectable)
  C.spec.blocks.forEach((b, i) => {
    const sel = i === BE.sel, warn = warnFor(i), def = BLOCKS[b.type] || {};
    BE.textFor = () => b.text || '12';
    const hit = `<rect class="cz-e-hit" x="${b.x - 6}" y="${Y(b.y + b.h) - 6}" width="${Math.max(b.w, 4) + 12}" height="${Math.max(b.h, 4) + 12}"/>`;
    s += `<g class="cz-blk cz-blk--${def.cat ? def.cat.toLowerCase() : 'x'}${sel ? ' is-sel' : ''}${warn ? ' is-warn' : ''}${b.fill ? ' cz-fill-' + b.fill : ''}" data-i="${i}" tabindex="${sel || (BE.sel < 0 && i === 0) ? 0 : -1}" role="button" aria-label="${esc(blockLabel(b))}, ${Math.round(b.w)} by ${Math.round(b.h)} millimetres, ${Math.round(b.x)} from the left, ${Math.round(b.y)} up${warn ? '. Not on the door: ' + esc(warn.reason) : ''}" aria-pressed="${sel}">${hit}${blockShape(b.type, b.x, b.y, b.w, b.h, Y, 'cz-e-shape')}`;
    if (warn) s += `<g class="cz-e-badge"><circle cx="${b.x + b.w}" cy="${Y(b.y + b.h)}" r="${fs * .7}"/><text x="${b.x + b.w}" y="${Y(b.y + b.h)}" font-size="${fs}" text-anchor="middle" dominant-baseline="central">!</text></g>`;
    if (sel) {
      const hs = 9 / BE.pxmm;
      s += `<rect class="cz-e-selbox" x="${b.x}" y="${Y(b.y + b.h)}" width="${Math.max(b.w, 1)}" height="${Math.max(b.h, 1)}"/>`;
      [['nw', b.x, b.y + b.h], ['ne', b.x + b.w, b.y + b.h], ['sw', b.x, b.y], ['se', b.x + b.w, b.y]].forEach(([k, x, y]) => { s += `<rect class="cz-e-handle" data-h="${k}" x="${x - hs / 2}" y="${Y(y) - hs / 2}" width="${hs}" height="${hs}"/>`; });
    }
    s += '</g>';
  });
  BE.textFor = null;
  BE.guides.forEach(([axis, v]) => { s += axis === 'x' ? `<line class="cz-e-guide" x1="${v}" y1="${-pad}" x2="${v}" y2="${H + pad}"/>` : `<line class="cz-e-guide" x1="${-pad}" y1="${Y(v)}" x2="${W + pad}" y2="${Y(v)}"/>`; });
  UI.elevRoot.innerHTML = s;
}
/* pointer → millimetres in leaf space (y up) */
function toMM(ev) {
  const pt = UI.elev.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
  const m = UI.elev.getScreenCTM(); if (!m) return [0, 0];
  const p = pt.matrixTransform(m.inverse());
  return [p.x, BE.H - p.y];
}

let blkTimer = 0;
function blocksLive() {
  drawElevation(); syncBlocksUI();
  clearTimeout(blkTimer);
  blkTimer = setTimeout(() => { if (state.source === 'custom') rebuildDoor({ transition: false }); }, 150);
}
function setEditorOpen(open) {
  BE.open = !!open && HAS_CUSTOM && state.source === 'custom';
  const wrap = $('.cz-stagewrap', root);
  if (!wrap || !UI.editor) return;
  UI.editor.hidden = !BE.open; wrap.classList.toggle('has-editor', BE.open);
  if (BE.open) requestAnimationFrame(() => { drawElevation(); });
}

function initBlocksUI() {
  const host = $('#czBlocksStep'); if (!host || !UI.elev) return;
  host.innerHTML = blocksStepHTML();
  // library: search + categories
  const filterLib = () => {
    const q = BE.q.trim().toLowerCase();
    $$('.cz-lib-item', host).forEach(b => { const def = BLOCKS[b.dataset.type]; b.hidden = q ? !(def.label.toLowerCase().includes(q) || def.cat.toLowerCase().includes(q)) : def.cat !== BE.cat; });
  };
  $('#czLibSearch').addEventListener('input', e => { BE.q = e.target.value; filterLib(); });
  const cats = $$('[data-cat]', $('.cz-lib-cats', host));
  const pickCat = (b, focus) => { BE.cat = b.dataset.cat; cats.forEach(x => { const on = x === b; x.setAttribute('aria-selected', on); x.setAttribute('aria-checked', on); x.tabIndex = on ? 0 : -1; }); if (focus) b.focus(); BE.q = ''; $('#czLibSearch').value = ''; filterLib(); };
  cats.forEach((b, i) => { b.addEventListener('click', () => pickCat(b)); b.addEventListener('keydown', e => { const j = { ArrowRight: i + 1, ArrowLeft: i - 1 }[e.key]; if (j !== undefined) { e.preventDefault(); pickCat(cats[(j + cats.length) % cats.length], true); } }); });
  pickCat(cats[0]);
  // library: tap to add, or drag onto the drawing
  $$('.cz-lib-item', host).forEach(item => {
    item.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const start = [e.clientX, e.clientY], type = item.dataset.type; let ghost = null;
      item.setPointerCapture(e.pointerId);
      const move = ev => {
        if (!ghost && Math.hypot(ev.clientX - start[0], ev.clientY - start[1]) > 6) { ghost = document.createElement('div'); ghost.className = 'cz-ghost'; ghost.innerHTML = blockIcon(type); document.body.appendChild(ghost); }
        if (ghost) { ghost.style.transform = `translate(${ev.clientX - 24}px, ${ev.clientY - 24}px)`; const r = UI.elev.getBoundingClientRect(); UI.editor.classList.toggle('is-drop', BE.open && ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom); }
      };
      const up = ev => {
        item.removeEventListener('pointermove', move); item.removeEventListener('pointerup', up); item.removeEventListener('pointercancel', up);
        UI.editor.classList.remove('is-drop');
        if (ghost) {
          ghost.remove(); const r = UI.elev.getBoundingClientRect();
          item.dataset.dragged = '1'; setTimeout(() => { item.dataset.dragged = ''; }, 60);
          if (BE.open && ev.type === 'pointerup' && ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom) addBlock(type, toMM(ev));
        }
      };
      item.addEventListener('pointermove', move); item.addEventListener('pointerup', up); item.addEventListener('pointercancel', up);
    });
    // a tap, a click, Enter/Space or a screen reader all arrive as click; a drag sets the flag and is not a click
    item.addEventListener('click', e => { e.preventDefault(); if (item.dataset.dragged) { item.dataset.dragged = ''; return; } addBlock(item.dataset.type); });
  });
  // list of parts
  $('#czLayers').addEventListener('click', e => {
    const del = e.target.closest('[data-del]'); if (del) { deleteBlock(+del.dataset.del); return; }
    const b = e.target.closest('[data-i]'); if (!b) return;
    BE.sel = +b.dataset.i; drawElevation(); syncBlocksUI(); focusBlock(BE.sel);
  });
  // selected part properties
  radioKeys($('#czBpFill'), (_, btn) => { const v = btn.dataset.v, b = C.spec.blocks[BE.sel]; if (b) { b.fill = v; customChanged('glass'); } });
  $('#czBpText').addEventListener('input', e => { const b = C.spec.blocks[BE.sel]; if (b) { b.text = e.target.value.replace(/[<>]/g, '').slice(0, 4); blocksLive(); } });
  $('#czBpText').addEventListener('change', () => customChanged('blocks'));
  $$('[data-bk]', host).forEach(inp => inp.addEventListener('change', () => {
    const b = C.spec.blocks[BE.sel]; if (!b) return;
    const k = inp.dataset.bk, v = Math.round(+inp.value);
    if (!Number.isFinite(v)) return;
    b[k] = k === 'w' || k === 'h' ? clamp(v, 4, 3000) : clamp(v, -500, 3000);
    if (BLOCKS[b.type].square && (k === 'w' || k === 'h')) b.w = b.h = b[k];
    customChanged('blocks');
  }));
  $('#czBpDup').addEventListener('click', () => duplicateBlock(BE.sel));
  $('#czBpMirror').addEventListener('click', () => duplicateBlock(BE.sel, true));
  $('#czBpDel').addEventListener('click', () => deleteBlock(BE.sel));
  $('#czBpDone').addEventListener('click', () => { BE.sel = -1; drawElevation(); syncBlocksUI(); });

  // the drawing: select, move, resize
  const svg = UI.elev;
  svg.addEventListener('pointerdown', e => {
    const g = e.target.closest('.cz-blk'), h = e.target.closest('.cz-e-handle');
    if (!g) { if (BE.sel >= 0) { BE.sel = -1; drawElevation(); syncBlocksUI(); } return; }
    e.preventDefault();
    const i = +g.dataset.i, b = C.spec.blocks[i];
    if (BE.sel !== i) { BE.sel = i; drawElevation(); syncBlocksUI(); }
    svg.setPointerCapture(e.pointerId);
    BE.drag = { i, mode: h ? h.dataset.h : 'move', p0: toMM(e), b0: { ...b }, moved: false };
    G.lastInteract = performance.now();
  });
  svg.addEventListener('pointermove', e => {
    const D = BE.drag; if (!D) return;
    const b = C.spec.blocks[D.i]; if (!b) return;
    const [mx, my] = toMM(e), dx = mx - D.p0[0], dy = my - D.p0[1], free = e.altKey, def = BLOCKS[b.type] || {};
    if (!D.moved && Math.hypot(dx, dy) * BE.pxmm < 2) return;
    D.moved = true; BE.guides = [];
    if (D.mode === 'move') {
      const sx = snapMove(D.b0.x + dx, b.w, 'x', D.i, free), sy = snapMove(D.b0.y + dy, b.h, 'y', D.i, free);
      b.x = sx.v; b.y = sy.v;
      if (sx.guide !== undefined) BE.guides.push(['x', sx.guide]); if (sy.guide !== undefined) BE.guides.push(['y', sy.guide]);
    } else {
      const o = D.b0, west = D.mode.includes('w'), north = D.mode.includes('n');
      let x0 = o.x, x1 = o.x + o.w, y0 = o.y, y1 = o.y + o.h;
      if (THIN[b.type] !== 'w') { if (west) x0 = Math.min(x1 - 10, o.x + dx); else x1 = Math.max(x0 + 10, o.x + o.w + dx); }
      if (THIN[b.type] !== 'h') { if (north) y1 = Math.max(y0 + 10, o.y + o.h + dy); else y0 = Math.min(y1 - 10, o.y + dy); }
      if (THIN[b.type] !== 'w') { const sxe = snapEdge(west ? x0 : x1, 'x', D.i, free); if (west) x0 = Math.min(sxe.v, x1 - 10); else x1 = Math.max(sxe.v, x0 + 10); if (sxe.guide !== undefined) BE.guides.push(['x', sxe.guide]); }
      if (THIN[b.type] !== 'h') { const sye = snapEdge(north ? y1 : y0, 'y', D.i, free); if (north) y1 = Math.max(sye.v, y0 + 10); else y0 = Math.min(sye.v, y1 - 10); if (sye.guide !== undefined) BE.guides.push(['y', sye.guide]); }
      let w = x1 - x0, hh = y1 - y0;
      if (def.square || (e.shiftKey && !THIN[b.type])) {
        const k = def.square ? Math.max(w, hh) : Math.max(w / o.w, hh / o.h);
        if (def.square) { w = hh = k; } else { w = Math.round(o.w * k); hh = Math.round(o.h * k); }
        if (west) x0 = x1 - w; else x1 = x0 + w;
        if (north) y1 = y0 + hh; else y0 = y1 - hh;
      }
      Object.assign(b, { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) });
    }
    C.preset = '';
    blocksLive();
  });
  const end = () => {
    const D = BE.drag; if (!D) return; BE.drag = null; BE.guides = [];
    if (D.moved) customChanged('blocks'); else drawElevation();
    focusBlock(D.i);
  };
  svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  svg.addEventListener('keydown', e => {
    const g = e.target.closest('.cz-blk'); if (!g) return;
    const i = +g.dataset.i, b = C.spec.blocks[i]; if (!b) return;
    const step = e.shiftKey ? 10 : 1, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (mv) { e.preventDefault(); BE.sel = i; b.x += mv[0]; b.y += mv[1]; blocksLive(); clearTimeout(BE.kt); BE.kt = setTimeout(() => customChanged('blocks'), 400); requestAnimationFrame(() => focusBlock(i)); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteBlock(i); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateBlock(i); return; }
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); BE.sel = i; drawElevation(); syncBlocksUI(); focusBlock(i); return; }
    if (e.key === 'Escape') { BE.sel = -1; drawElevation(); syncBlocksUI(); }
    if (e.key === 'Tab' && !e.shiftKey && i < C.spec.blocks.length - 1) { e.preventDefault(); BE.sel = i + 1; drawElevation(); syncBlocksUI(); focusBlock(i + 1); }
  });
  new ResizeObserver(() => { if (BE.open) drawElevation(); }).observe(UI.elev);
}

/* ══════════════════════════════════════════════════════════════════
   Boot
   ══════════════════════════════════════════════════════════════════ */
/* compile the studio's shaders ahead of the first frame (off the main thread where the browser can),
   for the render target the composer draws into, so the first frame in view does not stall */
async function precompile() {
  const r = G.renderer;
  if (!r.compileAsync) return;
  await calm();
  const prev = r.getRenderTarget();
  try {
    r.setRenderTarget(G.composer.readBuffer);
    const p = r.compileAsync(G.studio.scene, G.camera);
    r.setRenderTarget(prev);
    await within(p, 5000);
  } catch (e) { r.setRenderTarget(prev); }
  await calm();
}
let engineStarted = false;
async function bootEngine() {
  if (engineStarted) return; engineStarted = true;
  try {
    // the boot is a few big blocks of work; each waits for a still moment so a swipe past never stutters
    const scans = D3.preloadTimberScans ? D3.preloadTimberScans(D3.doorTimberOf(currentDoorOpts())) : null;
    await calm();
    await initEngine();
    if (scans) await within(scans, 3000); // build the first door straight from the real timber scan
    await calm();
    await rebuildDoor({ transition: false });
    sideRig();
    if (state.mode !== 'photo') {
      placeDoor();
      await precompile();
      G.booted = true;
      setMode(state.mode, { fromUser: false, boot: true });
    }
    else { G.booted = true; setMode('photo'); }
    snapFull();
    refreshThumbs();
    start();
    // the other timbers' scans, so a swatch tap builds its door at once (the chips need them anyway)
    if (D3.preloadTimberScans && !(navigator.connection && navigator.connection.saveData)) calm(400).then(() => D3.preloadTimberScans(TIMBERS.map(t => t.id)));
  } catch (e) {
    console.error('[customiser] 3D failed to start', e);
    UI.stage.classList.remove('is-loading');
    UI.stage.classList.add('is-failed');
    showStill();
  }
}
/* no WebGL (or it was lost): show a still drawing of the chosen door instead of an empty stage */
function showStill() {
  G.still = true;
  UI.stage.classList.remove('is-loading');
  UI.stage.classList.add('is-failed');
  UI.view.innerHTML = '<div class="cz-still" aria-hidden="true"></div><p class="cz-fail-note">A still picture of your door. The 3D view does not run on this device.</p>';
  stillDoor();
  stillThumbs();
}
function stillDoor() {
  if (!G.still) return;
  const box = UI.view.querySelector('.cz-still'), m = DOORS.find(d => d.code === state.code);
  if (!box || !m || typeof RDA.renderDoor !== 'function') return;
  try { box.innerHTML = RDA.renderDoor(m, { timber: state.timber, idPrefix: 'czstill' }); } catch (e) { console.warn('[customiser] still door failed', e); }
}
/* chip pictures without WebGL: drawn doors for designs and timbers */
function stillThumbs() {
  if (typeof RDA.renderDoor !== 'function') return;
  const cur = DOORS.find(d => d.code === state.code) || DOORS[0];
  const put = (btn, m, timber) => {
    const img = $('img', btn); if (!img || !m) return;
    try { img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(RDA.renderDoor(m, { timber, idPrefix: 'czt' + (btn.dataset.value || '').replace(/\W/g, '') })); btn.classList.add('has-thumb'); } catch (_) { }
  };
  $$('.cz-chip[data-group="code"]', root).forEach(b => put(b, DOORS.find(d => d.code === b.dataset.value), state.timber));
  $$('.cz-chip[data-group="timber"]', root).forEach(b => put(b, cur, b.dataset.value));
  $$('.cz-chip.is-pending', root).forEach(b => b.classList.remove('is-pending'));
}

function entrance() {
  const gsap = window.gsap, ST = window.ScrollTrigger;
  if (!gsap || !ST || reduceMotion) return;
  gsap.registerPlugin(ST);
  gsap.from($$('.cz-head > *', root), { y: 36, opacity: 0, duration: 1.1, ease: 'power3.out', stagger: .12, scrollTrigger: { trigger: root, start: 'top 78%', once: true } });
  gsap.from($('.cz-stagewrap', root), { y: 50, opacity: 0, duration: 1.3, ease: 'power3.out', scrollTrigger: { trigger: $('.cz-app', root), start: 'top 85%', once: true } });
  gsap.from($('.cz-panel', root), { y: 50, opacity: 0, duration: 1.3, delay: .12, ease: 'power3.out', scrollTrigger: { trigger: $('.cz-app', root), start: 'top 85%', once: true } });
}

function init() {
  if (!root) return;
  const fromHash = readHash();
  if (fromHash) {
    Object.assign(state, fromHash); hashWritable = Object.keys(fromHash).length > 0;
    if (fromHash.code && !fromHash.size) state.size = defaultSizeId(getModel(state.code));
    if (fromHash.code && !fromHash.hand) state.hand = getModel(state.code).hand || 'left';
    if (fromHash.timber) timberPicked = true;
  }
  fixState();
  customFresh = false; HIST.last = JSON.stringify(C);
  buildDOM();
  syncUI();
  initUI();
  entrance();
  probePlate();

  // lazy start: build the 3D engine as the section approaches; render only while it is on screen
  new IntersectionObserver(es => es.forEach(e => {
    G.near = e.isIntersecting;
    if (e.isIntersecting) { bootEngine(); pumpThumbs(); }
  }), { rootMargin: '900px 0px' }).observe(root);
  new IntersectionObserver(es => es.forEach(e => { G.visible = e.isIntersecting; G.visible ? start() : stop(); }), { rootMargin: '80px 0px' }).observe(UI.stage);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());

  if (fromHash) {
    G.near = true; bootEngine();
    setTimeout(() => root.scrollIntoView({ behavior: 'auto', block: 'start' }), 60);
  }
  window.addEventListener('hashchange', () => {
    const h = readHash();
    if (h && Object.keys(h).length) apply(h, { scroll: true });
  });
  window.addEventListener('rda:customise', e => {
    const d = (e && e.detail) || {};
    G.near = true; bootEngine();
    apply({ ...d, ...(d.code ? { source: 'catalogue' } : {}), mode: d.mode || (state.mode === 'photo' ? 'photo' : state.mode) }, { scroll: true });
  });

  if (/[?&](czdebug|platedbg)/.test(location.search)) initPlateDebug();
  RDA.customiser = {
    apply: (p, o = {}) => apply(p, { scroll: !!o.scroll }), get state() { return { ...state }; }, summary: () => summary(), hashString,
    get design() { return cloneJ(C); },
    setDesign: (d, o = {}) => { C = mergeCustom(d); customFresh = true; apply({ source: 'custom', ...(o.mode ? { mode: o.mode } : {}) }, { scroll: !!o.scroll }); },
    specText: () => customSpecText(),
  };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
