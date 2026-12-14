/* Royal Doors Australia — Door A–Z (#atoz): a glossary of door parts, hardware, security, glass and finishes,
 * with colour and finish swatches. Every "Try it" opens the 3D customiser with that feature applied.
 *
 * Customiser link: window.RDA.customiser (js/three/customiser.js)
 *   .apply(partial, {scroll})   catalogue door: timber, glass, hardware, finish, lock, glassSafety, hand, code
 *   .setDesign(design, {scroll}) "Design your own": everything else (handle, paint, stain, extras, security, spec …)
 * If the API is missing, a window 'rda:customise' event is dispatched with the same options and the page scrolls
 * to #customiser.
 */
(function () {
  'use strict';
  const RDA = window.RDA = window.RDA || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  const CATS = [
    { id: 'anatomy',  label: 'Anatomy' },
    { id: 'hardware', label: 'Hardware' },
    { id: 'security', label: 'Locks & security' },
    { id: 'glass',    label: 'Glass' },
    { id: 'timber',   label: 'Timber & finish' },
    { id: 'styles',   label: 'Styles' },
  ];
  const catLabel = id => (CATS.find(c => c.id === id) || {}).label || '';

  /* Colours and finishes: the same lists as OPTIONS in js/three/door3d.js (refreshed from it at runtime). */
  let PAINTS = [
    ['charcoal', 'Charcoal', '#2f3133'], ['black', 'Black', '#141414'], ['off-white', 'Off white', '#ece8df'], ['warm-white', 'Warm white', '#f1e9da'],
    ['stone', 'Stone grey', '#8d8a83'], ['slate', 'Slate blue', '#4d6273'], ['navy', 'Navy', '#1f2b3d'], ['federation-green', 'Federation green', '#2f4a3a'],
    ['sage', 'Sage', '#8f9c86'], ['heritage-red', 'Heritage red', '#6e2320'], ['clay', 'Clay', '#a5664a'], ['ochre', 'Ochre', '#b88a3c'],
    ['graphite', 'Graphite', '#3a3d40'], ['pewter', 'Pewter', '#6f6e6a'], ['pale-grey', 'Pale grey', '#c9c7c1'], ['bone', 'Bone', '#ddd3c0'],
    ['sandstone', 'Sandstone', '#c9b28d'], ['terracotta', 'Terracotta', '#9a4b32'], ['olive', 'Olive', '#5d6046'], ['forest', 'Forest green', '#24372c'],
    ['teal', 'Deep teal', '#1f4c4f'], ['duck-egg', 'Duck egg', '#a9c3bf'], ['plum', 'Deep plum', '#4a2a36'], ['mustard', 'Mustard', '#c99a2e'],
  ].map(([id, label, hex]) => ({ id, label, hex }));
  let STAINS = [
    ['honey', 'Honey', '#c08a4a'], ['red-cedar', 'Red cedar', '#8a4227'], ['walnut', 'Walnut', '#5b3a24'], ['ebony', 'Ebony', '#2a1d16'],
    ['grey-wash', 'Grey wash', '#8e8a84'], ['white-wash', 'White wash', '#e3dccf'], ['jarrah', 'Jarrah', '#6b2e1b'], ['teak', 'Teak', '#9a6233'],
    ['smoked-oak', 'Smoked oak', '#6e5a45'], ['black-japan', 'Black japan', '#1d1612'],
  ].map(([id, label, hex]) => ({ id, label, hex }));
  let HARDWARE = [
    ['black', 'Matte Black'], ['brushed', 'Brushed Nickel'], ['brass', 'Satin Brass'], ['chrome', 'Polished Chrome'],
    ['bronze', 'Dark Bronze'], ['copper', 'Brushed Copper'], ['gunmetal', 'Gunmetal'], ['white', 'Satin White'],
  ].map(([id, label]) => ({ id, label }));
  let GLASS = [['frosted', 'Frosted'], ['clear', 'Clear'], ['reeded', 'Reeded'], ['tinted', 'Grey tint'], ['leadlight', 'Leadlight']].map(([id, label]) => ({ id, label }));
  const GLASS_NOTE = {
    frosted: 'Soft, even privacy', clear: 'The full view', reeded: 'Fine vertical ribs',
    tinted: 'Cuts glare and heat', leadlight: 'Traditional came work',
  };
  const TIMBERS = () => (RDA.timbers || []);
  const timberName = id => (TIMBERS().find(t => t.id === id) || {}).name || id;

  /* ── Line icons: 64 × 64, stroke 1.5. Base lines in cream, the part the term names in copper. ── */
  const R = (x, y, w, h, c = '', rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${rx ? ` rx="${rx}"` : ''}${c ? ` class="${c}"` : ''}/>`;
  const P = (d, c = '') => `<path d="${d}"${c ? ` class="${c}"` : ''}/>`;
  const Ci = (cx, cy, r, c = '') => `<circle cx="${cx}" cy="${cy}" r="${r}"${c ? ` class="${c}"` : ''}/>`;
  const leaf = (c = '') => R(22, 8, 20, 50, c, .5);
  const frame = () => P('M18 58V4h28v54');
  const floor = (y = 58) => P(`M8 ${y}h48`, 'q');
  const panels2 = () => R(27, 13, 10, 16) + R(27, 33, 10, 20);
  const key = (y, c) => Ci(17, y, 6, c) + Ci(17, y, 2, c) + P(`M23 ${y}h27M43 ${y}v4M47 ${y}v3M39 ${y}v2.5`, c);
  const dots = (x0, y0, x1, y1, step, r, c, jitter = 0) => {
    let s = '', i = 0;
    for (let y = y0; y <= y1; y += step) for (let x = x0 + ((i++ % 2) ? step / 2 : 0); x <= x1; x += step) s += Ci(+(x + (jitter ? Math.sin(x * 7.1 + y * 3.3) * jitter : 0)).toFixed(1), +y.toFixed(1), r, c);
    return s;
  };
  const ICONS = {
    architrave: () => P('M13 58V3h38v55M18 58V8h28v50', 'a') + P('M13 3l5 5M51 3l-5 5', 'a') + R(21, 11, 22, 47, '', .5) + Ci(39, 36, 1.2) + floor(),
    arris: () => P('M14 26h26v26H14zM14 26l12-10h26L40 26M52 16v26L40 52') + P('M40 26v26', 'a') + P('M40 26l12-10', 'a'),
    as1288: () => R(16, 6, 32, 52, '', 1) + P('M32 19l10 4v8c0 7-4.5 11-10 13-5.5-2-10-6-10-13v-8z', 'a af') + P('M27.5 32l3.2 3.2 6-6.5', 'a'),
    as2047: () => R(28, 8, 22, 48, '', 1) + R(32, 12, 14, 26) + P('M6 18h13a3.2 3.2 0 1 0-3.2-3.2M6 26h17M6 34h11a3 3 0 1 1-3 3', 'a') + P('M13 44l-2 4.5M19 44l-2 4.5M10 50l-2 4.5M16 50l-2 4.5', 'a'),
    acoustic: () => R(28, 6, 8, 52) + R(36, 6, 2.5, 52, 'a af') + P('M21 24q-4 8 0 16M15 20q-6 12 0 24M9 16q-8 16 0 32', 'a') + P('M45 28q2 4 0 8', 'q'),
    backplate: () => R(26, 8, 12, 48, 'a af', 3) + P('M32 19.5h17a2.5 2.5 0 0 1 0 5H32') + Ci(32, 22, 3) + Ci(32, 41, 2.2) + P('M32 43.2v4'),
    bolection: () => R(8, 38, 18, 14) + R(26, 41, 30, 6) + P('M20 38v-5q0-5 5-5h3q6 0 8 6l2 7H28v-3z', 'a af') + P('M8 52h48', 'q'),
    butt: () => R(13, 12, 17, 40, '', 1) + R(34, 12, 17, 40, '', 1) + R(29.5, 9, 5, 46, 'a af', 2.5) + P('M29.5 24h5M29.5 40h5', 'a') + Ci(21, 19, 1.6) + Ci(21, 32, 1.6) + Ci(21, 45, 1.6) + Ci(43, 19, 1.6) + Ci(43, 32, 1.6) + Ci(43, 45, 1.6),
    clear: () => R(16, 6, 32, 52, '', 1) + P('M21 21l10-10M21 31l17-17M33 52l11-11', 'a'),
    clearcoat: () => R(12, 36, 40, 14) + P('M16 41q8-3 16 0t16 0M16 46q8-2 16 0t16 0', 'q') + R(12, 30, 40, 6, 'a af') + P('M32 10v14M27 19l5 5 5-5', 'a'),
    closer: () => P('M8 14h48') + R(14, 16, 36, 42, '', .5) + R(17, 19, 16, 6, 'a af', 2) + P('M31 22l9-6 9-.5', 'a') + R(46, 14, 8, 3, 'a'),
    dpull: () => P('M18 4v56') + P('M18 15h6a14 14 0 0 1 14 14v6a14 14 0 0 1-14 14h-6', 'a') + P('M18 15h4M18 49h4', 'a'),
    deadbolt: () => R(8, 20, 26, 24, '', 1.5) + Ci(18, 32, 3) + R(44, 10, 10, 44, '', 1) + R(32, 27, 18, 10, 'a af', 1),
    chain: () => R(10, 8, 16, 48, '', .5) + R(46, 8, 6, 48, '', .5) + R(12, 22, 12, 4, 'a af', 2) + Ci(26, 26.5, 1.8, 'a') + Ci(30.5, 29, 1.8, 'a') + Ci(35, 30, 1.8, 'a') + Ci(39.5, 29.5, 1.8, 'a') + Ci(44, 27.5, 1.8, 'a') + R(44, 25, 4, 5, ''),
    stop: () => P('M52 8v44M8 52h48') + R(29, 41, 8, 11, 'a af', 1) + R(27.5, 37, 11, 4, 'a', 2) + P('M14 12v32', 'q d'),
    dropseal: () => R(16, 6, 32, 42, '', .5) + R(18, 48, 28, 4, 'a af', 1) + P('M26 53.5v3M32 53.5v3M38 53.5v3', 'a') + P('M8 58h48'),
    dutch: () => frame() + P('M20 6l15 3v21l-15 2z', 'a af') + R(20, 32, 24, 26, '', .5) + Ci(39, 40, 1.2) + Ci(32, 20, 1.2, 'a'),
    engineered: () => R(10, 22, 44, 20) + P('M10 25h44M10 39h44') + P('M17 25v14M24 25v14M31 25v14M38 25v14M45 25v14', 'a'),
    escutcheon: () => Ci(32, 32, 13, 'a af') + Ci(32, 28, 3.2) + P('M30.4 30.6l-1.4 8h6l-1.4-8'),
    euro: () => P('M32 12a9 9 0 0 1 9 9c0 3.2-1.5 5.3-3 6.8L40 46a3 3 0 0 1-3 3H27a3 3 0 0 1-3-3l2-18.2C24.5 26.3 23 24.2 23 21a9 9 0 0 1 9-9Z', 'a af') + Ci(32, 21, 2.4) + P('M32 23.4v7'),
    fire: () => R(16, 6, 32, 52, '', .5) + P('M32 15c4 7 11 11 11 21a11 11 0 0 1-22 0c0-6 4-9 5-13 2 4 3 6 5 7 1-5-1-10 1-15z', 'a af') + P('M32 34c2 3 4 4 4 7a4 4 0 0 1-8 0c0-2 1-3 2-5', 'a'),
    flush: () => R(20, 6, 24, 52, 'a', .5) + Ci(38, 34, 1.4),
    flushpull: () => R(14, 6, 36, 52, '', .5) + R(34, 18, 9, 28, 'a af', 4.5) + R(36.5, 22, 4, 20, '', 2),
    french: () => P('M8 58V4h48v54') + R(11, 7, 20.5, 51) + R(32.5, 7, 20.5, 51) + R(14, 10, 14.5, 38, 'a af') + R(35.5, 10, 14.5, 38, 'a af') + P('M21.25 10v38M14 23h14.5M14 35.5h14.5M42.75 10v38M35.5 23h14.5M35.5 35.5h14.5') + Ci(29, 52, 1) + Ci(35, 52, 1),
    frosted: () => R(16, 6, 32, 52, 'a af', 1) + dots(19, 9, 45, 55, 4, .55, 'a dot'),
    glazingbead: () => R(18, 40, 28, 16) + R(31, 6, 2, 34) + P('M24 40v-7l7-3v10zM40 40v-7l-7-3v10z', 'a af'),
    gloss: () => R(12, 10, 40, 44, '', 1) + P('M18 44L40 16M24 48L44 22', 'a') + P('M45 13v6M42 16h6', 'a'),
    grain: () => R(12, 6, 40, 52, '', 1) + P('M18 6c5 10-5 20 0 32s-5 14 0 20M27 6c4 9-4 19 0 30s-4 15 0 22M36 6c5 11-3 18 1 30s-5 16-1 22M45 6c4 9-4 20 0 31s-3 14 0 21', 'a'),
    hand: () => P('M6 44h14M44 44h14') + P('M20 44L32 23.2') + Ci(20, 44, 2, 'a af') + P('M44 44A24 24 0 0 0 32 23.2', 'a') + P('M44 44l-3.5-3.5M44 44l3-4', 'a'),
    head: () => R(16, 6, 32, 4, 'a af') + R(16, 10, 4, 48) + R(44, 10, 4, 48) + R(20, 10, 24, 48, 'q') + floor(),
    hinge: () => R(24, 6, 22, 52, '', .5) + R(20.5, 10, 4, 8, 'a af', .8) + R(20.5, 28, 4, 8, 'a af', .8) + R(20.5, 46, 4, 8, 'a af', .8) + Ci(42, 34, 1.2),
    hingebolt: () => R(10, 6, 8, 52) + R(28, 6, 8, 52, '', .5) + R(20, 17, 8, 3.5, 'a af', 1) + R(20, 43, 8, 3.5, 'a af', 1) + Ci(14, 18.75, 2, 'q') + Ci(14, 44.75, 2, 'q') + R(36, 12, 3, 8) + R(36, 30, 3, 8) + R(36, 48, 3, 8),
    igu: () => R(19, 8, 5, 48) + R(40, 8, 5, 48) + R(24, 8, 16, 4, 'a af') + R(24, 52, 16, 4, 'a af') + dots(27, 18, 37, 46, 6, .6, 'q'),
    intumescent: () => R(14, 8, 16, 48) + R(36, 8, 14, 48) + R(30, 8, 2.5, 48, 'a af') + P('M33.5 20q1.6 1.5 0 3M33.5 30q1.6 1.5 0 3M33.5 40q1.6 1.5 0 3', 'a'),
    jamb: () => R(16, 6, 32, 4) + R(16, 10, 4, 48, 'a af') + R(44, 10, 4, 48, 'a af') + R(20, 10, 24, 48, 'q') + floor(),
    keyedalike: () => key(22, 'a') + key(42, 'a'),
    kickplate: () => R(20, 6, 24, 52, '', .5) + R(21.5, 45, 21, 11, 'a af') + Ci(38, 30, 1.4),
    knob: () => Ci(32, 32, 12) + Ci(32, 32, 7, 'a af') + P('M28 29a5 5 0 0 1 4-2.5', 'a'),
    knocker: () => R(28, 12, 8, 8, '', 2) + Ci(32, 33, 13, 'a') + Ci(32, 49, 2.2) + P('M32 20v0'),
    laminated: () => R(21, 8, 7, 48) + R(28, 8, 2.5, 48, 'a af') + R(30.5, 8, 7, 48) + P('M14 20l3 4-2 4 3 5', 'q') + P('M44 30l3 3-2 3 3 4', 'q'),
    latch: () => R(10, 20, 26, 24, '', 1.5) + Ci(20, 32, 3) + P('M36 26h9l5 6-5 6h-9', 'a af'),
    leadlight: () => R(16, 6, 32, 52, '', 1) + P('M16 22L32 6l16 16-16 16zM16 54l16-16 16 16M16 22v32M48 22v32M32 38v20', 'a') + Ci(32, 22, 4, 'a af'),
    letterslot: () => R(20, 6, 24, 52, '', .5) + R(25, 29, 14, 5, 'a af', 1) + P('M26 31.5h12', 'a') + Ci(38, 40, 1.2),
    lever: () => Ci(22, 32, 8) + P('M22 29.5h25a2.5 2.5 0 0 1 0 5H22', 'a af') + Ci(22, 32, 2),
    masterkey: () => key(18, 'a') + Ci(16, 46, 4) + Ci(32, 46, 4) + Ci(48, 46, 4) + P('M16 48v3M32 48v3M48 48v3') + P('M32 23v14M24 26l-6 14M40 26l6 14', 'q d'),
    mortice: () => R(26, 4, 12, 56, '', .5) + R(27.5, 14, 9, 36, 'a af', 1) + R(29.5, 21, 5, 6, 'a') + R(29.5, 35, 5, 7, 'a') + Ci(32, 17, .8, 'a') + Ci(32, 47, .8, 'a'),
    mullion: () => P('M10 58V4h44v54') + R(13, 7, 22, 51, '', .5) + R(35, 7, 4, 51, 'a af') + R(41, 9, 10, 47) + P('M43 20l6-6M43 30l6-6', 'q'),
    multipoint: () => R(24, 4, 10, 56, '', .5) + R(34, 10, 9, 4, 'a af', 1) + R(34, 30, 9, 4, 'a af', 1) + R(34, 50, 9, 4, 'a af', 1) + P('M29 12v40', 'a d') + Ci(29, 32, 2.2, 'a'),
    muntin: () => R(16, 6, 32, 52, '', .5) + R(20, 10, 9, 19) + R(35, 10, 9, 19) + R(20, 33, 9, 21) + R(35, 33, 9, 21) + R(29.5, 10, 5, 19, 'a af') + R(29.5, 33, 5, 21, 'a af'),
    nightlatch: () => R(8, 6, 40, 52, '', .5) + R(26, 22, 20, 16, 'a af', 2) + Ci(36, 30, 3.5, 'a') + R(48, 24, 7, 12, '', 1),
    nominal: () => R(26, 10, 16, 44, '', .5) + P('M16 10v44M13 10h6M13 54h6M26 60h16M26 57v6M42 57v6', 'a') + Ci(38, 33, 1.2),
    oil: () => P('M32 10S20 26 20 37a12 12 0 0 0 24 0C44 26 32 10 32 10Z', 'a af') + P('M26 38a6 6 0 0 0 5 6', 'a') + P('M12 56h40', 'q'),
    panel: () => R(20, 6, 24, 52, '', .5) + R(24, 10, 16, 18, 'a af') + R(28, 14, 8, 10, 'a') + P('M24 10l4 4M40 10l-4 4M24 28l4-4M40 28l-4-4', 'a') + R(24, 32, 16, 22, 'a af') + R(28, 36, 8, 14, 'a') + P('M24 32l4 4M40 32l-4 4M24 54l4-4M40 54l-4-4', 'a'),
    pivotdoor: () => R(14, 6, 36, 50, '', .5) + P('M24 2v60', 'a d') + Ci(24, 6, 1.8, 'a af') + Ci(24, 56, 1.8, 'a af') + P('M17 60.5a7 2.5 0 0 0 14 0', 'a') + Ci(44, 32, 1.2),
    pivothinge: () => R(22, 8, 22, 48, '', .5) + R(19, 4, 10, 4, 'a af', 1) + R(19, 56, 10, 4, 'a af', 1) + Ci(24, 8, 1.5, 'a') + Ci(24, 56, 1.5, 'a') + Ci(40, 32, 1.2),
    pull: () => P('M24 4v56') + P('M24 15h8M24 49h8') + R(32, 8, 5, 48, 'a af', 2.5),
    quad: () => P('M20 6v38h38') + P('M20 44V26a18 18 0 0 1 18 18z', 'a af'),
    quartersawn: () => Ci(32, 32, 22) + Ci(32, 32, 15, 'q') + Ci(32, 32, 8, 'q') + P('M30 11h4v42h-4zM11 30v4h42v-4z', 'a af'),
    rail: () => leaf() + panels2() + R(22, 8, 20, 5, 'a af') + R(22, 29, 20, 4, 'a af') + R(22, 53, 20, 5, 'a af'),
    rebate: () => P('M14 22h22v10h14v16H14z') + P('M36 22v10h14', 'a') + R(38, 12, 12, 19, 'q d'),
    reeded: () => R(16, 6, 32, 52, '', 1) + P('M20 6v52M24 6v52M28 6v52M32 6v52M36 6v52M40 6v52M44 6v52', 'a'),
    reveal: () => R(6, 22, 18, 20, 'q') + R(40, 22, 18, 20, 'q') + R(22, 22, 3, 20, 'a af') + R(39, 22, 3, 20, 'a af') + R(25, 30, 14, 4) + P('M6 42h52', 'q'),
    rose: () => Ci(32, 32, 12, 'a af') + Ci(32, 32, 4) + P('M36 30.5h14a1.5 1.5 0 0 1 0 3H36'),
    satin: () => R(12, 10, 40, 44, '', 1) + P('M16 46L38 16M22 50L44 20M28 52L48 26', 'a soft') + P('M20 50L42 20', 'a d'),
    screen: () => R(14, 4, 36, 56, '', 1) + R(17, 7, 30, 50) + dots(20, 10, 44, 54, 4, .7, 'a dot') + R(40, 30, 3, 6, '', 1),
    sidelight: () => P('M6 58V4h52v54') + R(9, 7, 9, 51, 'a af') + R(46, 7, 9, 51, 'a af') + R(21, 7, 22, 51, '', .5) + P('M11 20l5-5M48 20l5-5', 'a') + Ci(39, 34, 1.2),
    smart: () => R(22, 6, 20, 52, 'a af', 4) + R(26, 11, 12, 4, 'a', 1) + dots(27, 22, 37, 46, 5, 1.3, 'b') + Ci(32, 52, 1.6),
    solidcore: () => R(10, 22, 44, 20, 'a af') + P('M10 25h44M10 39h44') + P('M16 39l12-14M24 39l12-14M32 39l12-14M40 39l12-14', 'a'),
    stile: () => leaf() + panels2() + R(22, 8, 5, 50, 'a af') + R(37, 8, 5, 50, 'a af'),
    stopbead: () => R(12, 32, 38, 14) + R(30, 24, 8, 8, 'a af') + R(38, 12, 12, 19, 'q d'),
    strike: () => R(24, 8, 16, 48, 'a af', 3) + R(28, 24, 8, 16, '', 1) + Ci(32, 14, 1.5) + Ci(32, 50, 1.5) + P('M24 22q-7 3-7 10t7 10'),
    swing: () => P('M6 32h12M46 32h12') + Ci(18, 32, 2, 'a af') + P('M18 32l16-20') + P('M46 32A28 28 0 0 0 34 12', 'a') + P('M46 32A28 28 0 0 1 34 52', 'q d'),
    threshold: () => R(16, 6, 32, 4) + R(16, 10, 4, 46) + R(44, 10, 4, 46) + R(20, 10, 24, 46, 'q') + R(12, 54, 40, 4, 'a af', 1) + P('M6 58h52', 'q'),
    tinted: () => R(16, 6, 32, 52, 'a tf', 1) + P('M21 21l10-10M21 31l17-17'),
    toughened: () => R(16, 6, 32, 52, '', 1) + P('M30 34l-4 6 3 6-5 5M30 34l7 3 4 7 6 2M30 34l-2-8 5-5-1-7M30 34l-9-2-4-6M26 40l-9 1M29 46l7 1 3 7M37 37l3-6 7-2M33 21l7 1M28 26l-7-4', 'a'),
    transom: () => P('M16 58V4h32v54') + R(19, 7, 26, 9, 'a af') + R(16, 16, 32, 3, 'a') + R(19, 19, 26, 39, '', .5) + P('M22 13l4-4M30 13l4-4', 'a') + Ci(41, 40, 1.2),
    undercut: () => R(20, 6, 24, 44, '', .5) + P('M6 56h52') + P('M10 53h40M46 50.5l4 2.5-4 2.5', 'a') + Ci(39, 30, 1.2),
    uv: () => Ci(32, 20, 7, 'a af') + P('M32 6v4M32 30v4M18 20h4M42 20h4M22 10l3 3M42 10l-3 3M22 30l3-3M42 30l-3-3', 'a') + R(12, 42, 40, 12) + P('M16 47q8-3 16 0t16 0', 'q'),
    veneer: () => R(14, 28, 36, 20, 'f') + P('M14 32h36M14 44h36', 'q') + P('M14 26h28q8 0 10-8', 'a') + P('M14 23h26q7 0 9-6', 'a'),
    viewer: () => R(12, 36, 40, 5, 'f') + R(30, 34, 4, 9, 'a af', 1) + P('M32 34L12 16M32 34L52 16', 'a d') + P('M14 18A26 26 0 0 1 50 18', 'a'),
    weatherseal: () => R(12, 32, 32, 14) + R(32, 22, 12, 10) + P('M32 26q-4 1-5 6', 'a') + Ci(29, 24, 2.2, 'a af') + R(14, 12, 12, 18, 'q d'),
    xbrace: () => R(16, 6, 32, 52, '', .5) + P('M24 6v52M32 6v52M40 6v52', 'q') + R(16, 10, 32, 4, 'a af') + R(16, 50, 32, 4, 'a af') + P('M18 14l28 36M46 14L18 50', 'a'),
    xylem: () => Ci(32, 32, 22) + Ci(32, 32, 16, 'a') + Ci(32, 32, 10, 'q') + Ci(32, 32, 4, 'q') + dots(14, 31, 50, 33, 6, .9, 'a dot'),
    zbrace: () => R(16, 6, 32, 52, '', .5) + P('M24 6v52M32 6v52M40 6v52', 'q') + R(16, 10, 32, 4, 'a af') + R(16, 50, 32, 4, 'a af') + P('M18 50L46 14', 'a') + R(13, 12, 3, 6) + R(13, 46, 3, 6),
    zinc: () => P('M12 46l6-16h28l6 16z', 'a af') + P('M18 30l4-6h20l4 6', 'a') + P('M12 52h40', 'q'),
  };
  const svg = id => ICONS[id] ? `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">${ICONS[id]()}</svg>` : '';

  /* Visual for a card: line icon, a timber photo, a stain on oak, or paint chips. */
  function figure(e) {
    if (e.wood) return `<span class="atz-fig atz-fig--img" aria-hidden="true"><img src="assets/wood/${e.wood}/swatch.webp" alt="" loading="lazy" decoding="async" width="64" height="64"></span>`;
    if (e.stain) return `<span class="atz-fig atz-fig--img" aria-hidden="true">${stainLayer(e.stain)}</span>`;
    if (e.warm) return `<span class="atz-fig atz-fig--img atz-fig--warm" aria-hidden="true"><img src="assets/wood/white-oak/swatch.webp" alt="" loading="lazy" decoding="async" width="64" height="64"><i></i></span>`;
    if (e.aged) return `<span class="atz-fig atz-fig--img atz-fig--aged" aria-hidden="true"><img src="assets/wood/white-oak/swatch.webp" alt="" loading="lazy" decoding="async" width="64" height="64"><i></i></span>`;
    if (e.chips) return `<span class="atz-fig atz-fig--chips" aria-hidden="true">${e.chips.map(h => `<i style="--c:${h}"></i>`).join('')}</span>`;
    return `<span class="atz-fig" aria-hidden="true">${svg(e.ico)}</span>`;
  }
  const lum = hex => { const n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => v / 255); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const sat = hex => { const n = parseInt(hex.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255]; return (Math.max(...c) - Math.min(...c)) / 255; };
  /* washes (pale, greyed stains) sit on the oak like a thin opaque coat; coloured stains multiply into the grain */
  const stainMode = hex => (sat(hex) < .12 && lum(hex) > .2) ? 'wash' : 'tint';
  const stainK = hex => Math.min(1, Math.max(.3, 1.15 - lum(hex) * 1.6)).toFixed(2);
  const stainLayer = hex => `<span class="atz-stain atz-stain--${stainMode(hex)}" style="--s:${hex};--k:${stainK(hex)}"><img src="assets/wood/white-oak/swatch.webp" alt="" loading="lazy" decoding="async"></span>`;

  /* ── The glossary ── */
  const E = [
    // A
    { t: 'Acoustic seal', c: 'hardware', ico: 'acoustic', aka: 'sound seal', d: 'A seal fitted around the frame and at the foot of a door to close the gaps that let sound through. It works best on a solid-core door, because a hollow leaf passes sound however well it is sealed.', try: { security: ['seal'] } },
    { t: 'Architrave', c: 'anatomy', ico: 'architrave', aka: 'trim, casing', d: 'The moulding that covers the joint between the door frame and the wall. It hides the fitting gap and frames the opening; in Australian homes it is usually painted timber or MDF.' },
    { t: 'Arris', c: 'anatomy', ico: 'arris', d: 'The sharp edge where two faces of a piece of timber meet. Joiners usually ease or round it slightly so it resists dents and holds paint better.' },
    { t: 'AS 1288', c: 'glass', ico: 'as1288', aka: 'glass in buildings, safety glass standard', d: 'The Australian Standard for selecting and installing glass in buildings. It calls for Grade A safety glass, toughened or laminated, in doors and in many panels beside and near them.' },
    { t: 'AS 2047', c: 'glass', ico: 'as2047', aka: 'windows and external glazed doors standard', d: 'The Australian Standard for windows and external glazed doors. Products are tested and rated for wind load, air leakage and water penetration, and the rating needed depends on where the house is built.' },
    // B
    { t: 'Backplate', c: 'hardware', ico: 'backplate', aka: 'long plate', d: 'A long plate behind a handle that also carries the keyhole or cylinder. It is typical of mortice locks and of traditional and Federation-style doors.', try: { lock: 'mortice' } },
    { t: 'Bolection moulding', c: 'anatomy', ico: 'bolection', d: 'A raised moulding that sits proud of the frame around a panel and covers the joint between them. It gives panelled doors a deeper, more formal look than a moulding set flush.' },
    { t: 'Butt hinge', c: 'hardware', ico: 'butt', d: 'The everyday hinge: two rectangular leaves joined by a pin, set into the edge of the door and the jamb. Heavy external doors usually hang on three, commonly 100 mm long.' },
    // C
    { t: 'Clear glass', c: 'glass', ico: 'clear', aka: 'transparent', d: 'Plain transparent glass for the most light and the clearest view. In a door it must still be safety glass, and you may prefer a textured glass where privacy matters.', try: { glass: 'clear' } },
    { t: 'Clearcoat', c: 'timber', ico: 'clearcoat', aka: 'lacquer, polyurethane, varnish', d: 'A transparent protective film, such as polyurethane or lacquer, applied over bare timber, stain or paint. It takes the wear and weather so the colour beneath lasts longer.' },
    { t: 'Closer', c: 'hardware', ico: 'closer', aka: 'door closer', d: 'A spring or hydraulic arm, usually at the top of the door, that closes it automatically at a controlled speed. Fire doors must have one; it is also handy on doors that should never be left open.' },
    // D
    { t: 'D pull', c: 'hardware', ico: 'dpull', aka: 'D handle', d: 'A fixed handle shaped like a D, fixed to the door face. It is used on push-pull and sliding doors, with a separate lock to secure them.', try: { handle: 'dpull' } },
    { t: 'Deadbolt', c: 'security', ico: 'deadbolt', aka: 'deadlock', d: 'A lock with a solid, square-ended bolt thrown by a key or thumb-turn rather than a spring, so it cannot be slipped back with a card. It is usually fitted above the handle as a second lock.', try: { lock: 'deadbolt' } },
    { t: 'Door chain', c: 'security', ico: 'chain', aka: 'chain guard', d: 'A short chain between the door and the frame that lets you open the door a hand-width to see who is there. It is a convenience rather than a strong barrier.', try: { security: ['chain'] } },
    { t: 'Door stop', c: 'hardware', ico: 'stop', aka: 'floor stop, wall stop', d: 'A small buffer on the floor, the wall or behind the door that stops the handle hitting the wall. Not to be confused with the stop bead built into the frame.' },
    { t: 'Drop seal', c: 'hardware', ico: 'dropseal', aka: 'automatic door bottom', d: 'A seal set into the bottom of the door that drops to the floor as the door closes and lifts as it opens. It blocks draughts, dust and water without dragging on carpet or tiles.', try: { security: ['seal'] } },
    { t: 'Dutch door', c: 'styles', ico: 'dutch', aka: 'stable door', d: 'A door split across the middle so the top half can open while the bottom stays shut. Also called a stable door; popular for kitchens, laundries and homes with pets or small children.' },
    // E
    { t: 'Engineered core', c: 'timber', ico: 'engineered', aka: 'laminated core, LVL', d: 'A core built from bonded layers or strips of timber instead of one solid piece. Because the grain of each strip works against the next, it resists warping and twisting better than solid timber.' },
    { t: 'Escutcheon', c: 'hardware', ico: 'escutcheon', aka: 'key plate', d: 'A small plate around a keyhole or cylinder that neatens the hole and protects the timber around it. Also called a key plate.' },
    { t: 'Eucalyptus', c: 'timber', wood: 'eucalyptus', aka: 'eucalypt, gum', d: 'A hard, strong hardwood with a reddish tone, from the eucalypt family native to Australia. It is dense and hard-wearing, with an interlocked grain.', try: { timber: 'eucalyptus' } },
    { t: 'Euro cylinder', c: 'security', ico: 'euro', aka: 'europrofile, barrel', d: 'A lock cylinder with the familiar profile, a round top above a tapered tail, that slides into a mortice lock and is held by one screw. It can be swapped in minutes to change keys or match other locks.', try: { lock: 'mortice' } },
    // F
    { t: 'Fire-rated door', c: 'security', ico: 'fire', aka: 'FRL, fire door, AS 1530.4, AS 1905.1', d: 'A complete door set, leaf, frame, seals and hardware, tested to AS 1530.4 and given a fire-resistance level (FRL) such as -/60/30: minutes of structural adequacy, integrity and insulation. The rating holds only for the certified set installed as tested, so ask your certifier where one is needed.' },
    { t: 'Flush door', c: 'styles', ico: 'flush', aka: 'flat door, slab', d: 'A door with a plain flat face on both sides, with no raised panels or mouldings. Modern flush doors are often veneered and may be grooved or cut with a slim glass slot.', try: { spec: 'flush' } },
    { t: 'Flush pull', c: 'hardware', ico: 'flushpull', aka: 'recessed pull, finger pull', d: 'A handle recessed into the door face so nothing sticks out. Used on sliding and cavity doors, and on minimalist hinged doors.', try: { handle: 'flush' } },
    { t: 'French doors', c: 'styles', ico: 'french', aka: 'double doors, pair', d: 'A pair of hinged doors, mostly glass, that meet in the centre and open together. A favourite for opening Australian living rooms onto decks and courtyards.' },
    { t: 'Frosted glass', c: 'glass', ico: 'frosted', aka: 'acid-etched, sandblasted, obscure', d: 'Glass made translucent by acid-etching or sandblasting one face. It lets light through but blurs shapes, so it suits entries and bathrooms.', try: { glass: 'frosted' } },
    // G
    { t: 'Glazing bead', c: 'anatomy', ico: 'glazingbead', aka: 'bead', d: 'The thin strip of timber that holds a pane of glass in its rebate. On an external door the removable beads belong on the inside, so the glass cannot be taken out from the street.' },
    { t: 'Gloss', c: 'timber', ico: 'gloss', aka: 'high gloss, sheen', d: 'A high-sheen finish that reflects light sharply. It is easy to wipe clean but shows every dent and brush mark.', try: { finish: 'gloss' } },
    { t: 'Grain', c: 'timber', ico: 'grain', aka: 'figure', d: 'The direction and pattern of the wood fibres: straight, wavy, interlocked or open. It decides how a timber looks, how it machines and how it takes a finish.' },
    // H
    { t: 'Hand', c: 'anatomy', ico: 'hand', aka: 'handing, left hand, right hand, LH, RH', d: 'Which side a door is hinged on. A left-hand door is commonly one with its hinges on the left as you face the side it opens away from, but conventions vary between makers, so confirm with your supplier.', try: { hand: 'toggle' }, tryLabel: 'Swap the hand' },
    { t: 'Head', c: 'anatomy', ico: 'head', aka: 'head jamb', d: 'The top horizontal member of a door frame, joining the two jambs.' },
    { t: 'Hinge', c: 'hardware', ico: 'hinge', d: 'The pivoting fitting a door swings on. Most doors hang on butt hinges; very heavy or wide doors may use pivots or concealed hinges instead.' },
    { t: 'Hinge bolt', c: 'security', ico: 'hingebolt', aka: 'dog bolt, hinge dog', d: 'Fixed steel studs on the hinge edge of the door that drop into holes in the frame when it shuts. They stop the door being levered out even if the hinges are attacked.', try: { security: ['hingeBolts'] } },
    // I
    { t: 'Insulated glass unit', c: 'glass', ico: 'igu', aka: 'IGU, double glazing, double glazed', d: 'Two panes of glass sealed around a spacer with dry air or gas between them, also called double glazing. It cuts heat loss, heat gain and noise compared with a single pane.' },
    { t: 'Intumescent strip', c: 'security', ico: 'intumescent', aka: 'fire seal, smoke seal', d: 'A strip in the edge of a fire door or its frame that swells when heated, sealing the gap against flame and smoke. It is one of the parts that make a fire-rated door set work.' },
    // J
    { t: 'Jamb', c: 'anatomy', ico: 'jamb', aka: 'door jamb, frame', d: 'The vertical sides of the door frame. The hinges are fixed to one jamb, the strike plate to the other.' },
    { t: 'Jarrah stain', c: 'timber', stain: '#6b2e1b', aka: 'jarrah', d: 'A deep red-brown stain named after jarrah, the Western Australian hardwood. It gives paler timbers the rich colour of a classic Australian home.', try: { stain: '#6b2e1b' } },
    // K
    { t: 'Keyed alike', c: 'security', ico: 'keyedalike', aka: 'one key', d: 'Several locks set up to open with the same key, such as the front, back and screen doors. Ask for it when you order, as the cylinders are pinned to match.' },
    { t: 'Kickplate', c: 'hardware', ico: 'kickplate', aka: 'kick plate', d: 'A metal plate across the bottom of the door face that takes knocks from feet, prams and pets. Usually stainless steel or brass.', try: { extras: { kickplate: true } } },
    { t: 'Knob', c: 'hardware', ico: 'knob', aka: 'door knob', d: 'A round handle you turn to work the latch. Classic on period homes, though levers are easier for children, older people and anyone with full hands.', try: { handle: 'knob' } },
    { t: 'Knocker', c: 'hardware', ico: 'knocker', aka: 'door knocker', d: 'A hinged ring or bar on the outside of the door that you strike to announce yourself. Today it is mostly decorative, especially on heritage doors.', try: { extras: { knocker: true } } },
    { t: 'Knotty Alder', c: 'timber', wood: 'knotty-alder', aka: 'alder', d: 'A light, soft hardwood from North America with a uniform texture, a gently wavy grain and tight, sound knots. It gives a warm, relaxed character.', try: { timber: 'knotty-alder' } },
    // L
    { t: 'Laminated glass', c: 'glass', ico: 'laminated', aka: 'safety glass, Grade A', d: 'Two sheets of glass bonded to a plastic interlayer. If it breaks, the pieces stay stuck to the layer, so it holds in the frame and is harder to force; it is Grade A safety glass under AS 1288.', try: { glassSafety: 'laminated' } },
    { t: 'Latch', c: 'hardware', ico: 'latch', aka: 'latch bolt, tongue', d: 'The spring-loaded bolt with an angled face that holds a door shut until you turn the handle. It keeps the door closed but does not lock it on its own.' },
    { t: 'Leadlight', c: 'glass', ico: 'leadlight', aka: 'stained glass, came', d: 'Pieces of glass joined by H-section strips of lead called cames, soldered at the joints. A hallmark of Federation-era entries; in a door it is usually combined with safety glass.', try: { glass: 'leadlight' } },
    { t: 'Letter slot', c: 'hardware', ico: 'letterslot', aka: 'mail slot, letter plate', d: 'A flap-covered opening in the door for post. A good one has an inner flap or brush to stop draughts.', try: { extras: { letterSlot: true } } },
    { t: 'Lever', c: 'hardware', ico: 'lever', aka: 'lever handle', d: 'A handle you press down to work the latch. Easier to use than a knob, which is why it is the usual choice in new Australian homes.', try: { handle: 'lever' } },
    // M
    { t: 'Master key', c: 'security', ico: 'masterkey', aka: 'master keyed', d: 'One key that opens several locks, each of which also has its own key. Common in rentals and businesses, and set up by a locksmith when the cylinders are made.' },
    { t: 'Merbau', c: 'timber', wood: 'merbau', aka: 'kwila', d: 'A dense, durable reddish-brown hardwood from South-East Asia and the Pacific, widely used for Australian entrance doors and decks. It darkens with age, and fresh merbau can bleed tannin when wet, so seal it well.', try: { timber: 'merbau' } },
    { t: 'Mortice lock', c: 'security', ico: 'mortice', aka: 'mortise lock, sashlock', d: 'A lock body set into a pocket, the mortice, cut into the door edge, with the latch and bolt in one case. It is usually worked by a euro cylinder from outside and a turn or key inside.', try: { lock: 'mortice' } },
    { t: 'Mullion', c: 'anatomy', ico: 'mullion', d: 'A vertical member that divides openings within a frame, such as the post between a door and its sidelight.', try: { sidelights: 'right' } },
    { t: 'Multipoint lock', c: 'security', ico: 'multipoint', aka: '3-point lock, three point', d: 'A lock that throws bolts or hooks at several points along the door edge, typically top, middle and bottom, with one turn of the key. It keeps tall doors pulled flat and is much harder to force.', try: { lock: 'multipoint' } },
    { t: 'Muntin', c: 'anatomy', ico: 'muntin', aka: 'glazing bar', d: 'In a panelled door, the vertical member between the rails that separates the panels. The word is also used for the bars that divide glass into smaller panes.', try: { spec: 'frame' } },
    // N
    { t: 'Night latch', c: 'security', ico: 'nightlatch', aka: 'rim lock, rim latch', d: 'A lock mounted on the inside face of the door that latches as the door closes; it opens with a key outside and a knob inside. Many can be deadlocked, but on their own they are less secure than a deadbolt.' },
    { t: 'Nominal size', c: 'anatomy', ico: 'nominal', aka: 'door sizes, 2040, 820', d: 'The standard size a door is sold by: height, width and thickness. Common Australian sizes are 2040 × 820 mm for entries and 2040 × 720 or 770 mm inside; tall entries are often 2340 mm.' },
    // O
    { t: 'Oil', c: 'timber', ico: 'oil', aka: 'natural oil, tung, linseed', d: 'A penetrating finish that soaks into the timber rather than forming a film on top. It gives a natural, low-sheen look and is easy to refresh, but needs recoating more often.', try: { finish: 'oiled' } },
    { t: 'Okume', c: 'timber', wood: 'okume', aka: 'okoume, gaboon', d: 'A light, stable, pinkish-brown hardwood from Central Africa. Its even texture and low weight make it a favourite for veneers and for painted or stained doors.', try: { timber: 'okume' } },
    // P
    { t: 'Paint', c: 'timber', chips: ['#2f4a3a', '#ece8df', '#2f3133'], aka: 'colour, painted', d: 'An opaque coating that hides the grain and gives a solid colour. Use an exterior-grade paint outside, and remember dark colours on sun-facing doors run hot, which makes timber move.', try: { paint: '#2f3133' } },
    { t: 'Panel', c: 'anatomy', ico: 'panel', aka: 'raised panel, flat panel, infill', d: 'The infill held within the frame of stiles and rails. A raised panel has bevelled edges around a thicker centre; a flat panel is plain.', try: { spec: 'frame' } },
    { t: 'Pivot door', c: 'styles', ico: 'pivotdoor', d: 'A door that turns on a pivot set into the floor and the head instead of hanging on side hinges. It allows very wide, heavy doors, often with the pivot set in from the edge.' },
    { t: 'Pivot hinge', c: 'hardware', ico: 'pivothinge', aka: 'floor pivot, top pivot', d: 'A pair of pins at the top and bottom of the door that carry its weight from below. It suits doors too heavy or tall for side hinges.' },
    { t: 'Pull handle', c: 'hardware', ico: 'pull', aka: 'entrance pull, bar handle', d: 'A long fixed bar on stand-offs, used on modern entries in place of a lever. The door is held shut by a separate lock, often a multipoint.', try: { handle: 'pull' } },
    // Q
    { t: 'Quad', c: 'anatomy', ico: 'quad', aka: 'quadrant, quarter round', d: 'A small quarter-round moulding used to cover a gap or neaten a junction, such as where a frame or skirting meets the floor.' },
    { t: 'Quarter-sawn', c: 'timber', ico: 'quartersawn', aka: 'quarter sawn, rift sawn', d: 'Timber cut so the growth rings run roughly at right angles to the face. It is more stable than flat-sawn boards, and in oak it shows a silvery ray fleck.' },
    // R
    { t: 'Rail', c: 'anatomy', ico: 'rail', aka: 'top rail, bottom rail, lock rail', d: 'The horizontal members of a door: top, bottom and often a middle or lock rail. They join the stiles and hold the panels or glass.', try: { spec: 'frame' } },
    { t: 'Rebate', c: 'anatomy', ico: 'rebate', aka: 'rabbet', d: 'A step cut along an edge, such as the recess in a frame that the door closes into, or the ledge a pane of glass sits in.' },
    { t: 'Red Oak', c: 'timber', wood: 'red-oak', aka: 'oak', d: 'A North American oak with a pinkish-red tone and a bold, open grain. Its open pores take stain well but need a well-sealed finish outdoors.', try: { timber: 'red-oak' } },
    { t: 'Reeded glass', c: 'glass', ico: 'reeded', aka: 'fluted, ribbed', d: 'Glass with fine parallel ribs pressed into one face. It blurs the view into soft vertical lines while keeping the hall bright.', try: { glass: 'reeded' } },
    { t: 'Reveal', c: 'anatomy', ico: 'reveal', aka: 'reveal lining', d: 'The side face of the wall opening, between the frame and the outer face of the wall. Deep reveals are typical of double-brick homes and are usually lined with timber.' },
    { t: 'Rose', c: 'hardware', ico: 'rose', aka: 'round rose, square rose', d: 'The plate behind a lever or knob that covers the hole through the door and carries the handle. A square one is called a square rose.', try: { handle: 'lever' } },
    // S
    { t: 'Satin', c: 'timber', ico: 'satin', aka: 'semi gloss, low sheen', d: 'A soft, low-sheen finish between matt and gloss. It hides small marks well and is the most popular choice for timber doors.', try: { finish: 'satin' } },
    { t: 'Security screen door', c: 'security', ico: 'screen', aka: 'AS 5039, screen door', d: 'A strong outer door of steel or aluminium mesh or perforated sheet, fitted outside the main door. It lets in air and light while keeping people out; look for one that meets AS 5039.', try: { security: ['screen'] } },
    { t: 'Sidelight', c: 'anatomy', ico: 'sidelight', aka: 'side light, side panel', d: 'A fixed glass panel beside a door, within the same frame. It brings light into the hall and makes the entry look wider.', try: { sidelights: 'both' } },
    { t: 'Smart lock', c: 'security', ico: 'smart', aka: 'keypad lock, digital lock, electronic lock', d: 'An electronic lock opened by a code, fingerprint, card or phone, usually with a key override. Choose one with a mechanical deadlock and a low-battery warning.', try: { lock: 'smart' } },
    { t: 'Solid core', c: 'timber', ico: 'solidcore', aka: 'solid door', d: 'A door with a dense core, solid timber or compressed composite, between its faces. It is heavier, quieter and more secure than a hollow-core door, and is the standard for external doors.' },
    { t: 'Stain', c: 'timber', stain: '#5b3a24', aka: 'timber stain, wood stain', d: 'A tinted finish that colours timber while letting the grain show through. It needs a clear coat over it, and it looks different on every species, so test it on an offcut.', try: { stain: '#5b3a24' } },
    { t: 'Stile', c: 'anatomy', ico: 'stile', aka: 'hinge stile, lock stile', d: 'The vertical members on each side of a door, running its full height. The hinge stile carries the hinges; the lock stile carries the handle and lock.', try: { spec: 'frame' } },
    { t: 'Stop bead', c: 'anatomy', ico: 'stopbead', aka: 'door stop moulding', d: 'The strip on the frame that the door closes against. It sets where the door stops and carries the weather seal on external doors.' },
    { t: 'Strike plate', c: 'security', ico: 'strike', aka: 'striker, keep', d: 'The metal plate on the jamb where the latch and bolt engage. A heavy-duty strike fixed with long screws into the wall framing makes a door much harder to kick in.' },
    { t: 'Swing', c: 'anatomy', ico: 'swing', aka: 'inward opening, outward opening, in-swing, out-swing', d: 'The direction a door opens. Australian front doors usually open inwards; an outward-opening door needs fixed-pin hinges or hinge bolts so it cannot be lifted out.' },
    // T
    { t: 'Threshold', c: 'anatomy', ico: 'threshold', aka: 'sill, door sill', d: 'The strip across the foot of the doorway that the door closes over, also called the sill. On external doors it sheds water and seals against the drop seal or weather strip.' },
    { t: 'Tinted glass', c: 'glass', ico: 'tinted', aka: 'grey tint, bronze tint', d: 'Glass coloured through its body, usually grey or bronze, to cut glare and heat from the sun. It also gives a little daytime privacy.', try: { glass: 'tinted' } },
    { t: 'Toughened glass', c: 'glass', ico: 'toughened', aka: 'tempered, safety glass, Grade A', d: 'Glass heat-treated to roughly four to five times the strength of ordinary glass. If it breaks it crumbles into small, blunt pieces, and it is Grade A safety glass under AS 1288.', try: { glassSafety: 'toughened' } },
    { t: 'Transom', c: 'anatomy', ico: 'transom', aka: 'toplight, top light, fanlight', d: 'The horizontal bar that separates a door from a glass panel above it. The panel itself is a toplight, or a fanlight when it is arched.', try: { toplight: 350 } },
    // U
    { t: 'Undercut', c: 'anatomy', ico: 'undercut', aka: 'door gap', d: 'A deliberate gap under an internal door so air can move between rooms, which matters with ducted heating and cooling. External doors seal this gap instead.' },
    { t: 'UV protection', c: 'timber', ico: 'uv', aka: 'ultraviolet, UV inhibitor', d: 'Additives in a finish that absorb ultraviolet light, which otherwise greys, bleaches and breaks down timber. Essential on doors facing north or west under the Australian sun.' },
    // V
    { t: 'Veneer', c: 'timber', ico: 'veneer', d: 'A thin slice of timber bonded to a stable core. It gives a door the look of solid timber with more even grain and less movement.' },
    { t: 'Viewer', c: 'security', ico: 'viewer', aka: 'peephole, spyhole, door viewer', d: 'A wide-angle lens fitted through the door so you can see who is outside without opening it. It is usually set about 1.5 m above the floor.', try: { security: ['viewer'] } },
    // W
    { t: 'Walnut', c: 'timber', wood: 'walnut', aka: 'American black walnut', d: 'American black walnut: a rich, chocolate-brown hardwood with a fine, even grain. It is prized for its depth of colour and mellows gently with age.', try: { timber: 'walnut' } },
    { t: 'Weather seal', c: 'hardware', ico: 'weatherseal', aka: 'weatherstrip, perimeter seal', d: 'Flexible strips fitted to the stop bead or door edge that close the gap when the door shuts. They keep out wind-driven rain, draughts and dust.', try: { security: ['seal'] } },
    { t: 'White Oak', c: 'timber', wood: 'white-oak', aka: 'oak', d: 'A pale, honey-coloured North American oak that is hard-wearing and, with its closed pores, more water-resistant than red oak. It takes stain evenly and looks superb quarter-sawn.', try: { timber: 'white-oak' } },
    // X
    { t: 'X-brace', c: 'styles', ico: 'xbrace', aka: 'ledged and braced, barn door', d: 'Two diagonal braces crossing between the ledges of a ledged and braced door. They stop the boards sagging and give the familiar barn-door look.' },
    { t: 'Xylem', c: 'timber', ico: 'xylem', aka: 'wood, growth rings', d: 'The botanical name for wood: the tissue that carries water up the tree. Each year’s growth of it forms the rings and grain you see on a door.' },
    // Y
    { t: 'Yellow undertone', c: 'timber', warm: true, aka: 'warm undertone', d: 'The warm yellow cast in pale timbers such as white oak. It shows through clear and light finishes and can turn a grey stain faintly green, so test first.' },
    { t: 'Yellowing', c: 'timber', aged: true, aka: 'ambering', d: 'The amber tint some clear finishes, especially oil-based polyurethanes, take on as they age in light. Water-based clears stay closer to the original colour on pale timbers.' },
    // Z
    { t: 'Z-brace', c: 'styles', ico: 'zbrace', aka: 'zed brace, ledged and braced', d: 'A ledged door with one diagonal brace between the top and bottom ledges, forming a Z. The brace rises from the hinge side towards the latch side, so it holds the door up.' },
    { t: 'Zinc alloy', c: 'hardware', ico: 'zinc', aka: 'zamak, die-cast', d: 'A die-cast metal used for many handles and fittings because it is affordable and plates well. Near the coast, 316 marine-grade stainless steel or solid brass lasts far longer.' },
  ];
  /* names shown under a definition as "Also called …" (true synonyms only; other keywords only feed the search) */
  const ALSO = {
    'Architrave': 'trim', 'Closer': 'door closer', 'D pull': 'D handle', 'Deadbolt': 'deadlock', 'Door chain': 'chain guard',
    'Drop seal': 'automatic door bottom', 'Euro cylinder': 'europrofile cylinder', 'Flush door': 'slab door', 'Flush pull': 'recessed pull',
    'Frosted glass': 'acid-etched glass', 'Hand': 'handing', 'Head': 'head jamb', 'Hinge bolt': 'dog bolt', 'Insulated glass unit': 'IGU, double glazing',
    'Letter slot': 'letter plate, mail slot', 'Merbau': 'kwila', 'Mortice lock': 'mortise lock', 'Multipoint lock': 'three-point lock',
    'Night latch': 'rim latch', 'Okume': 'okoumé, gaboon', 'Pull handle': 'entrance pull', 'Quad': 'quadrant', 'Rebate': 'rabbet',
    'Reeded glass': 'fluted glass', 'Smart lock': 'keypad lock', 'Strike plate': 'striker, keep', 'Threshold': 'sill',
    'Toughened glass': 'tempered glass', 'Viewer': 'peephole, spyhole', 'Weather seal': 'weatherstrip', 'Z-brace': 'zed brace', 'Zinc alloy': 'zamak',
    'Dutch door': 'stable door', 'Escutcheon': 'key plate', 'Transom': 'transom bar', 'Kickplate': 'kick plate',
  };
  E.forEach((e, i) => {
    e.kw = e.aka || '';
    e.aka = ALSO[e.t] || '';
    e.letter = e.t[0].toUpperCase();
    e.id = 'atz-' + norm(e.t).replace(/ /g, '-');
    e.hay = norm([e.t, e.aka, e.kw, e.d, catLabel(e.c)].join(' '));
    e.i = i;
  });
  E.sort((a, b) => a.t.localeCompare(b.t, 'en', { sensitivity: 'base', numeric: true }));
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  /* ══ Customiser link ══════════════════════════════════════════════════ */
  const SPECS = {
    frame:  { build: 'frame', grid: { cols: 2, rows: [1, 1.2], cells: ['panel', 'panel', 'panel', 'panel'] } },
    flush:  { build: 'flush', grooves: { dir: 'none', count: 0 }, feature: { type: 'none' } },
    glazed: { build: 'frame', grid: { cols: 2, rows: [1.4, 1], cells: ['glass', 'glass', 'flat', 'flat'] } },
    lead:   { build: 'frame', grid: { cols: 2, rows: [1.1, .8, 1.1], cells: ['lead', 'lead', 'panel', 'panel', 'panel', 'panel'] } },
  };
  const LEAD_PATTERNS = ['leadlight-oval', 'leadlight-sidelights', 'full-lite-leadlight', 'raised-panel-toplite'];
  const modelOf = code => (RDA.doors || []).find(d => d.code === code) || {};
  const modelHasGlass = m => !!m.pattern && !(m.pattern === 'four-panel' || (m.pattern === 'slatted-pull' && !m.glassSlot));
  function designHasGlass(c) {
    const sp = c.spec || {}, f = sp.feature || {}, g = sp.grid || {};
    if (f.type && f.type !== 'none' && sp.build !== 'slats' && sp.build !== 'boards') return true;
    if (sp.build === 'frame' && (!f.type || f.type === 'none') && (g.cells || []).some(x => x === 'glass' || x === 'lead')) return true;
    return (sp.blocks || []).some(b => b.fill === 'glass' || b.fill === 'lead');
  }
  const clone = o => JSON.parse(JSON.stringify(o));

  function tryIt(p, what) {
    const api = RDA.customiser;
    if (!api || typeof api.apply !== 'function') {
      window.dispatchEvent(new CustomEvent('rda:customise', { detail: { ...p } }));
      const cz = document.getElementById('customiser');
      if (cz) cz.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      announce(`Opening the 3D customiser with ${what}.`);
      return;
    }
    const st = api.state || {};
    const flip = h => (h === 'right' ? 'left' : 'right');
    const catKeys = ['timber', 'glass', 'hardware', 'finish', 'hand', ...['lock', 'glassSafety'].filter(k => k in st)];
    const keys = Object.keys(p);
    if (st.source !== 'custom' && keys.every(k => catKeys.includes(k))) {
      const q = { ...p };
      if (q.hand === 'toggle') q.hand = flip(st.hand);
      if (q.glass || q.glassSafety) {
        const m = modelOf(st.code);
        if (q.glass === 'leadlight' && !LEAD_PATTERNS.includes(m.pattern)) q.code = 'RDA 1LL';
        else if (!modelHasGlass(m)) q.code = 'RDA 1L';
      }
      api.apply(q, { scroll: true });
    } else if (typeof api.setDesign === 'function') {
      const d = clone(api.design || {}), n = { ...d };
      Object.entries(p).forEach(([k, v]) => {
        if (k === 'spec') return;
        if (k === 'extras') n.extras = { ...(d.extras || {}), ...v };
        else if (k === 'security') {
          if (d.security && !Array.isArray(d.security)) { n.security = { ...d.security }; v.forEach(s => { n.security[s] = true; }); }
          else n.security = [...new Set([...(d.security || []), ...v])];
        } else if (k === 'hand') n.hand = v === 'toggle' ? flip(d.hand) : v;
        else n[k] = v;
      });
      if (p.paint) n.material = 'paint';
      if (p.stain) { n.material = 'stain'; n.timber = 'white-oak'; }
      if (p.timber) n.material = 'timber';
      // make sure the door can show the feature, without replacing a design that already does
      const sp = n.spec || {};
      let spec = null;
      if (p.spec === 'flush') spec = SPECS.flush;
      else if (p.spec === 'frame' && sp.build !== 'frame') spec = SPECS.frame;
      else if ((p.glass || p.glassSafety) && !designHasGlass(n)) spec = p.glass === 'leadlight' ? SPECS.lead : SPECS.glazed;
      if (spec) { n.spec = clone(spec); n.preset = ''; }
      if (p.sidelights && !n.sidelightGlass) n.sidelightGlass = 'clear';
      api.setDesign(n, { scroll: true });
    } else {
      api.apply(p, { scroll: true });
    }
    announce(`${what} applied in the 3D customiser.`);
  }
  let liveEl = null;
  function announce(msg) { if (!liveEl) return; liveEl.textContent = ''; setTimeout(() => { liveEl.textContent = msg; }, 30); }

  /* ══ Markup ═══════════════════════════════════════════════════════════ */
  const ARROW = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8h9.5M8.5 4l4 4-4 4"/></svg>';
  function card(e) {
    const tl = e.tryLabel || 'Try it on a door';
    return `<article class="atz-card${e.try ? ' has-try' : ''}" id="${e.id}" data-cat="${e.c}" data-letter="${e.letter}">
      <div class="atz-card-top">${figure(e)}
        <div class="atz-card-h"><h4 class="atz-term">${esc(e.t)}</h4><p class="atz-cat">${esc(catLabel(e.c))}</p></div>
      </div>
      <div class="atz-body"><p class="atz-def">${esc(e.d)}</p>${e.aka ? `<p class="atz-aka">Also called ${esc(e.aka)}</p>` : ''}</div>
      ${e.try ? `<div class="atz-card-foot"><button type="button" class="atz-try" data-try="${e.i}" aria-label="${esc(tl)}: ${esc(e.t)}">${esc(tl)}${ARROW}</button></div>` : ''}
    </article>`;
  }
  function groupsHTML() {
    return LETTERS.map(L => {
      const list = E.filter(e => e.letter === L);
      return `<div class="atz-group" id="atz-letter-${L}" data-letter="${L}" role="group" aria-labelledby="atz-h-${L}">
        <div class="atz-gl"><h3 class="atz-letter" id="atz-h-${L}" tabindex="-1"><span class="atz-letter-ch">${L}</span><span class="atz-letter-n"><span data-n>${list.length}</span> ${list.length === 1 ? 'term' : 'terms'}</span></h3></div>
        <div class="atz-cards">${list.map(card).join('')}</div>
      </div>`;
    }).join('');
  }

  const hasTimbers = () => TIMBERS().length > 0;
  function swatchBlockHTML() {
    const btn = (cls, label, sub, aria, attrs, inner) =>
      `<button type="button" class="atz-sw ${cls}" ${attrs} aria-label="${esc(aria)}"><span class="atz-sw-vis" aria-hidden="true">${inner}</span><span class="atz-sw-txt"><span class="atz-sw-name">${esc(label)}</span>${sub ? `<span class="atz-sw-sub">${esc(sub)}</span>` : ''}<span class="atz-sw-try" aria-hidden="true">Try it</span></span></button>`;
    const grp = (id, title, note, cls, items) => `<div class="atz-swgroup" id="atz-sw-${id}">
        <div class="atz-swhead"><h3>${title}</h3><p>${note}</p></div>
        <div class="atz-swgrid ${cls}" role="list">${items.map(x => `<div role="listitem">${x}</div>`).join('')}</div>
      </div>`;
    return `
      ${grp('paint', 'Paint colours', `${PAINTS.length} colours, heritage to modern. Paint hides the grain completely.`, 'atz-swgrid--paint',
        PAINTS.map(c => btn('atz-sw--paint', c.label, '', `Try ${c.label} paint on a door`, `data-paint="${c.hex}" data-label="${esc(c.label)} paint"`, `<i style="--c:${c.hex}"></i>`)))}
      ${grp('stain', 'Stains', `Shown on white oak. Stain colours the timber but lets the grain show.`, 'atz-swgrid--stain',
        STAINS.map(c => btn('atz-sw--stain', c.label, '', `Try ${c.label} stain on a door`, `data-stain="${c.hex}" data-label="${esc(c.label)} stain"`, stainLayer(c.hex))))}
      ${hasTimbers() ? grp('timber', 'Timbers', `The ${TIMBERS().length} Royal Doors timbers in a natural finish.`, 'atz-swgrid--timber',
        TIMBERS().map(t => btn('atz-sw--timber', t.name, '', `Try ${t.name} on a door`, `data-timber="${t.id}" data-label="${esc(t.name)}"`, `<img src="assets/wood/${t.id}/swatch.webp" alt="" loading="lazy" decoding="async" width="400" height="960">`))) : ''}
      ${grp('hardware', 'Hardware finishes', 'The finish for handles, hinges, locks and fittings.', 'atz-swgrid--hw',
        HARDWARE.map(h => btn('atz-sw--hw', h.label, '', `Try ${h.label} hardware on a door`, `data-hardware="${h.id}" data-label="${esc(h.label)} hardware"`, `<i class="atz-metal atz-metal--${h.id}"></i>`)))}
      ${grp('glass', 'Glass', 'Each pane in front of the same warm hallway, to show how much it reveals.', 'atz-swgrid--glass',
        GLASS.map(g => btn('atz-sw--glass', g.label, GLASS_NOTE[g.id] || '', `Try ${g.label} glass on a door`, `data-glass="${g.id}" data-label="${esc(g.label)} glass"`, `<span class="atz-gl-scene"></span><span class="atz-gl-pane atz-gl--${g.id}"></span>`)))}
    `;
  }

  function build(root) {
    const total = E.length;
    root.innerHTML = `
      <div class="wrap">
        <div class="section-head atz-head">
          <h2 class="title" id="atzTitle">Door A–Z</h2>
          <p class="lead">Every part, fitting and finish of a door, in plain words. Learn the names, then try any of them on a door in 3D.</p>
        </div>

        <div class="atz-controls" id="atzControls">
          <div class="atz-search">
            <label class="atz-vh" for="atzSearch">Search the A–Z</label>
            <svg class="atz-search-ico" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.75"/><path d="M13 13l4.5 4.5"/></svg>
            <input id="atzSearch" type="search" placeholder="Search, e.g. deadbolt, sill, reeded" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-describedby="atzCount">
            <button type="button" class="atz-clear" id="atzClear" aria-label="Clear search" hidden><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 4l8 8M12 4l-8 8"/></svg></button>
          </div>
          <div class="atz-chips" role="group" aria-label="Filter by category">
            <button type="button" class="atz-chip" data-cat="" aria-pressed="true">All</button>
            ${CATS.map(c => `<button type="button" class="atz-chip" data-cat="${c.id}" aria-pressed="false">${esc(c.label)}</button>`).join('')}
          </div>
          <p class="atz-count" id="atzCount" aria-live="polite"><span>${total}</span> terms</p>
        </div>

        <div class="atz-bar" id="atzBar">
          <div class="atz-rail" id="atzRail" role="toolbar" aria-label="Jump to letter" aria-orientation="horizontal">
            ${LETTERS.map((L, i) => `<button type="button" class="atz-l" data-letter="${L}" tabindex="${i ? -1 : 0}" aria-label="Jump to ${L}">${L}</button>`).join('')}
            <span class="atz-rail-sep" aria-hidden="true"></span>
            <button type="button" class="atz-l atz-l--sw" data-jump="atzColours" tabindex="-1">Colours</button>
          </div>
          <button type="button" class="atz-find" id="atzFind" aria-label="Search the A–Z"><svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="8.5" cy="8.5" r="5.75"/><path d="M13 13l4.5 4.5"/></svg></button>
        </div>

        <div class="atz-groups" id="atzGroups">${groupsHTML()}</div>
        <div class="atz-empty" id="atzEmpty" hidden>
          <p class="atz-empty-t">No terms match <span id="atzEmptyQ"></span>.</p>
          <p>Try a shorter word, or another name for the part. <button type="button" class="atz-link" id="atzReset">Show all terms</button></p>
        </div>

        <section class="atz-colours" id="atzColours" aria-labelledby="atzColoursTitle" tabindex="-1">
          <div class="section-head atz-head">
            <h2 class="title" id="atzColoursTitle">Colours and finishes</h2>
            <p class="lead">Every paint, stain, timber, hardware finish and glass in the customiser. Choose one to see it on a door.</p>
          </div>
          <div id="atzSwatches">${swatchBlockHTML()}</div>
        </section>
        <p class="atz-vh" id="atzLive" role="status" aria-live="polite"></p>
      </div>`;
  }

  /* ══ Behaviour ════════════════════════════════════════════════════════ */
  function init() {
    const root = document.getElementById('atoz');
    if (!root) return;
    build(root);
    liveEl = $('#atzLive', root);
    const input = $('#atzSearch', root), clearBtn = $('#atzClear', root), count = $('#atzCount', root);
    const chips = $$('.atz-chip', root), rail = $('#atzRail', root), bar = $('#atzBar', root);
    const letters = $$('.atz-l[data-letter]', root), railBtns = $$('.atz-l', root);
    const groups = $$('.atz-group', root), cards = $$('.atz-card', root);
    const empty = $('#atzEmpty', root);
    const byId = new Map(cards.map(c => [c.id, c]));
    let cat = '', q = '';

    /* Try it (cards) */
    root.addEventListener('click', ev => {
      const t = ev.target.closest('[data-try]');
      if (t) { const e = E.find(x => x.i === +t.dataset.try); if (e) tryIt(e.try, e.t.toLowerCase().startsWith('as ') ? e.t : e.t.charAt(0).toLowerCase() + e.t.slice(1)); return; }
      const s = ev.target.closest('.atz-sw');
      if (s) {
        const d = s.dataset, p = d.paint ? { paint: d.paint } : d.stain ? { stain: d.stain } : d.timber ? { timber: d.timber } : d.hardware ? { hardware: d.hardware } : d.glass ? { glass: d.glass } : null;
        if (p) tryIt(p, d.label || 'that finish');
      }
    });

    /* Filtering */
    function highlight(e, card) {
      const h = $('.atz-term', card);
      if (!q) { h.textContent = e.t; return; }
      const words = q.split(' ').filter(Boolean).sort((a, b) => b.length - a.length);
      const lower = e.t.toLowerCase();
      const marks = new Array(e.t.length).fill(false);
      words.forEach(w => { let i = lower.indexOf(w); while (i >= 0) { for (let k = i; k < i + w.length; k++) marks[k] = true; i = lower.indexOf(w, i + 1); } });
      let html = '', open = false;
      for (let k = 0; k < e.t.length; k++) {
        if (marks[k] && !open) { html += '<mark>'; open = true; }
        if (!marks[k] && open) { html += '</mark>'; open = false; }
        html += esc(e.t[k]);
      }
      h.innerHTML = html + (open ? '</mark>' : '');
    }
    let revealedAll = false, refreshT = 0;
    function apply({ fromUser = true } = {}) {
      const words = q.split(' ').filter(Boolean);
      const shown = new Set();
      E.forEach(e => { if ((!cat || e.c === cat) && words.every(w => e.hay.includes(w))) shown.add(e.id); });
      const newly = [];
      E.forEach(e => {
        const el = byId.get(e.id), vis = shown.has(e.id);
        if (vis && el.hidden) newly.push(el);
        el.hidden = !vis;
        highlight(e, el);
      });
      const perLetter = {};
      groups.forEach(g => {
        const n = $$('.atz-card:not([hidden])', g).length; perLetter[g.dataset.letter] = n;
        g.hidden = !n;
        const span = $('[data-n]', g); span.textContent = n;
        span.nextSibling.textContent = n === 1 ? ' term' : ' terms';
      });
      letters.forEach(b => { b.disabled = !perLetter[b.dataset.letter]; });
      fixRoving();
      const total = E.length, n = shown.size;
      count.innerHTML = n === total ? `<span>${total}</span> terms` : `<span>${n}</span> of ${total} terms`;
      empty.hidden = n > 0;
      if (!n) $('#atzEmptyQ', root).textContent = q ? `“${input.value.trim()}”` : `in ${catLabel(cat)}`;
      clearBtn.hidden = !input.value;
      if (fromUser) {
        if (!revealedAll) revealAll();
        const firstOn = letters.find(b => !b.disabled);
        if (firstOn && (q || cat)) keepInRail(firstOn);
        if (window.gsap && !reduce && newly.length) gsap.fromTo(newly.slice(0, 18), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .5, ease: 'power2.out', stagger: .03, overwrite: true, clearProps: 'transform' });
        clearTimeout(refreshT); refreshT = setTimeout(() => { if (window.ScrollTrigger) ScrollTrigger.refresh(); onScroll(); }, 180);
      }
    }
    let typeT = 0;
    input.addEventListener('input', () => { clearTimeout(typeT); typeT = setTimeout(() => { q = norm(input.value); apply(); }, 90); });
    input.addEventListener('keydown', e => { if (e.key === 'Escape' && input.value) { e.stopPropagation(); input.value = ''; q = ''; apply(); } });
    clearBtn.addEventListener('click', () => { input.value = ''; q = ''; apply(); input.focus(); });
    chips.forEach(ch => ch.addEventListener('click', () => {
      cat = ch.dataset.cat;
      chips.forEach(c => c.setAttribute('aria-pressed', String(c === ch)));
      apply();
    }));
    $('#atzReset', root).addEventListener('click', () => {
      input.value = ''; q = ''; cat = '';
      chips.forEach(c => c.setAttribute('aria-pressed', String(!c.dataset.cat)));
      apply(); input.focus();
    });

    /* Letter rail: roving focus, jump, current letter */
    const enabled = () => railBtns.filter(b => !b.disabled);
    function fixRoving() {
      const list = enabled();
      if (!list.some(b => b.tabIndex === 0)) { railBtns.forEach(b => { b.tabIndex = -1; }); if (list[0]) list[0].tabIndex = 0; }
      railBtns.forEach(b => { if (b.disabled) b.tabIndex = -1; });
    }
    rail.addEventListener('keydown', e => {
      const list = enabled(), i = list.indexOf(document.activeElement);
      if (i < 0) return;
      let j = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % list.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + list.length) % list.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = list.length - 1;
      if (j === null) return;
      e.preventDefault();
      list.forEach(b => { b.tabIndex = -1; }); list[j].tabIndex = 0; list[j].focus();
      keepInRail(list[j]);
    });
    const navH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 76;
    function scrollToEl(el, focusEl) {
      const y = el.getBoundingClientRect().top + scrollY;
      const down = y > scrollY + 2;
      const off = bar.offsetHeight + 18 + (down ? 0 : navH());
      window.scrollTo({ top: Math.max(0, y - off), behavior: reduce ? 'auto' : 'smooth' });
      if (focusEl) setTimeout(() => focusEl.focus({ preventScroll: true }), reduce ? 0 : 650);
    }
    railBtns.forEach(b => b.addEventListener('click', () => {
      railBtns.forEach(x => { x.tabIndex = -1; }); b.tabIndex = 0;
      if (b.dataset.jump) { const t = document.getElementById(b.dataset.jump); scrollToEl(t, t); return; }
      const g = document.getElementById('atz-letter-' + b.dataset.letter);
      if (g && !g.hidden) scrollToEl(g, $('.atz-letter', g));
    }));
    $('#atzFind', root).addEventListener('click', () => {
      const c = $('#atzControls', root);
      scrollToEl(c, null);
      setTimeout(() => input.focus({ preventScroll: true }), reduce ? 0 : 500);
    });
    function keepInRail(btn) {
      if (rail.scrollWidth <= rail.clientWidth + 2) return;
      const l = btn.offsetLeft - rail.clientWidth / 2 + btn.offsetWidth / 2;
      rail.scrollTo({ left: l, behavior: reduce ? 'auto' : 'smooth' });
    }
    let current = '';
    function onScroll() {
      const line = bar.getBoundingClientRect().bottom + 24;
      let cur = '';
      for (const g of groups) { if (g.hidden) continue; if (g.getBoundingClientRect().top <= line) cur = g.dataset.letter; else break; }
      const col = $('#atzColours', root).getBoundingClientRect().top <= line;
      if (col) cur = '#';
      if (cur === current) return;
      current = cur;
      railBtns.forEach(b => {
        const on = (b.dataset.letter && b.dataset.letter === cur) || (b.dataset.jump && cur === '#');
        b.classList.toggle('is-current', !!on);
        if (on) { b.setAttribute('aria-current', 'true'); keepInRail(b); } else b.removeAttribute('aria-current');
      });
    }
    // Only track the rail while the A–Z is on (or near) the screen: elsewhere on the page the per-frame rect reads
    // would just force layout during other sections' animations. One last pass on leaving settles the highlight.
    let ticking = false, near = !('IntersectionObserver' in window);
    const tick = () => { if (ticking) return; ticking = true; requestAnimationFrame(() => { ticking = false; onScroll(); }); };
    if (!near) new IntersectionObserver(([en]) => { near = en.isIntersecting; tick(); }, { rootMargin: '50% 0px' }).observe(root);
    addEventListener('scroll', () => { if (near) tick(); }, { passive: true });
    addEventListener('resize', onScroll, { passive: true });

    /* keep the sticky rail under the nav while the nav is showing */
    const nav = document.getElementById('nav');
    if (nav) {
      const sync = () => root.classList.toggle('atz-navhidden', nav.classList.contains('hide'));
      new MutationObserver(sync).observe(nav, { attributes: true, attributeFilter: ['class'] });
      sync();
    }
    // shadow on the bar once it is stuck
    if ('IntersectionObserver' in window) {
      const s = document.createElement('div'); s.className = 'atz-sentinel'; s.setAttribute('aria-hidden', 'true');
      bar.before(s);
      new IntersectionObserver(([en]) => bar.classList.toggle('is-stuck', !en.isIntersecting && en.boundingClientRect.top < 0), { rootMargin: `-${navH() + 14}px 0px 0px 0px` }).observe(s);
    }

    /* Motion: cards rise in with a gentle stagger as they arrive */
    function revealAll() {
      revealedAll = true;
      if (!window.gsap) return;
      (RDA._atzTriggers || []).forEach(t => t.kill());
      RDA._atzTriggers = [];
      gsap.set([...cards, ...$$('.atz-letter', root)], { opacity: 1, y: 0, clearProps: 'transform' });
    }
    if (window.gsap && window.ScrollTrigger && !reduce) {
      gsap.registerPlugin(ScrollTrigger);
      gsap.set(cards, { opacity: 0, y: 26 });
      gsap.set($$('.atz-letter', root), { opacity: 0, y: 30 });
      const t1 = ScrollTrigger.batch(cards, { start: 'top 92%', once: true, interval: .08, batchMax: 6,
        onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: .9, ease: 'power3.out', stagger: .08, overwrite: true, clearProps: 'transform' }) });
      const t2 = ScrollTrigger.batch($$('.atz-letter', root), { start: 'top 90%', once: true,
        onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', overwrite: true, clearProps: 'transform' }) });
      const sw = $$('.atz-sw', root);
      gsap.set(sw, { opacity: 0, y: 16 });
      ScrollTrigger.batch(sw, { start: 'top 94%', once: true, interval: .06, batchMax: 12,
        onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: .8, ease: 'power3.out', stagger: .035, overwrite: true, clearProps: 'transform' }) });
      RDA._atzTriggers = [...t1, ...t2];
      gsap.from($('#atzControls', root), { opacity: 0, y: 20, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: '#atzControls', start: 'top 90%', once: true } });
      gsap.from(bar, { opacity: 0, duration: 1.2, ease: 'power2.out', scrollTrigger: { trigger: bar, start: 'top 92%', once: true } });
    }

    apply({ fromUser: false });
    onScroll();

    /* keep the swatches in step with the 3D engine's option lists */
    import('./three/door3d.js').then(m => {
      const O = m && m.OPTIONS; if (!O) return;
      const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
      const np = (O.paints || []).map(({ id, label, hex }) => ({ id, label, hex }));
      const ns = (O.stains || []).map(({ id, label, hex }) => ({ id, label, hex }));
      const nh = (O.hardware || []).map(({ id, label }) => ({ id, label }));
      const ng = (O.glass || []).map(({ id, label }) => ({ id, label }));
      if ((np.length && !same(np, PAINTS)) || (ns.length && !same(ns, STAINS)) || (nh.length && !same(nh, HARDWARE)) || (ng.length && !same(ng, GLASS))) {
        if (np.length) PAINTS = np; if (ns.length) STAINS = ns; if (nh.length) HARDWARE = nh; if (ng.length) GLASS = ng;
        $('#atzSwatches', root).innerHTML = swatchBlockHTML();
        if (window.ScrollTrigger) ScrollTrigger.refresh();
      }
    }).catch(() => { /* the built-in lists stand */ });

    RDA.atoz = { entries: E.map(({ t, c, d, aka, letter, try: tr }) => ({ term: t, category: catLabel(c), definition: d, aka, letter, tryIt: tr || null })), tryIt };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
