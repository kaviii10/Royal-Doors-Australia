/* Royal Doors Australia: door renderer (RDA.renderDoor) + collection section (#collection).
   Owner: doors module. Pure SVG, procedural timber grain seeded per door. */
(function () {
  'use strict';
  var RDA = (window.RDA = window.RDA || {});

  /* ───────────────────────── utilities ───────────────────────── */
  function mulberry(seed) {
    return function () {
      seed = (seed + 0x6d2b79f5) | 0;
      var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function f(n) { return Math.round(n * 10) / 10; }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var uid = 0;

  /* ───────────────────────── timbers ───────────────────────── */
  var FALLBACK = { id: 'merbau', name: 'Merbau', base: '#7a3b1f', light: '#a5582f', dark: '#4a2210' };
  // Illustration-only rendering parameters: grain contrast, pore strength, knots.
  var TPARAM = {
    'merbau': { g: 0.85, p: 0.2, k: 0 },
    'red-oak': { g: 0.95, p: 0.26, k: 0 },
    'white-oak': { g: 0.9, p: 0.18, k: 0 },
    'walnut': { g: 0.9, p: 0.18, k: 0 },
    'knotty-alder': { g: 0.7, p: 0.12, k: 1 },
    'okume': { g: 0.65, p: 0.12, k: 0 },
    'eucalyptus': { g: 0.9, p: 0.2, k: 0 }
  };
  function tparam(id) { return TPARAM[id] || { g: 0.8, p: 0.28, k: 0 }; }

  RDA.timberById = function (id) {
    var list = RDA.timbers || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return list[0] || FALLBACK;
  };
  function doorByCode(code) {
    var list = RDA.doors || [];
    for (var i = 0; i < list.length; i++) if (list[i].code === code) return list[i];
    return null;
  }
  /* CSS custom properties that re-skin every door inside `el` (no re-render needed). */
  function containerVars(id) {
    var t = RDA.timberById(id), p = tparam(t.id);
    return { '--door-tb': t.base, '--door-tl': t.light, '--door-td': t.dark, '--door-tg': p.g, '--door-tp': p.p, '--door-tk': p.k };
  }
  RDA.applyDoorTimber = function (el, id) {
    var v = containerVars(id);
    for (var k in v) el.style.setProperty(k, v[k]);
  };

  /* ───────────────────────── geometry constants ───────────────────────── */
  var DW = 820, DH = 2040;      // leaf, mm-ish units (real entry doors ~2040 x 820)
  var JF = 50, GAP = 4;         // jamb width and leaf gap
  var PAD = 26, FLOOR = 44;     // outer padding, room for floor shadow
  var SLW = 340;                // sidelight width

  /* ───────────────────────── defs ───────────────────────── */
  function defs(p) {
    var sv = function (v, o) { return '<stop offset="' + o + '" style="stop-color:var(' + v + ')"/>'; };
    var st = function (c, o, a) { return '<stop offset="' + o + '" stop-color="' + c + '"' + (a != null ? ' stop-opacity="' + a + '"' : '') + '/>'; };
    return '' +
      '<linearGradient id="' + p + '-bead" x1="0" y1="0" x2="1" y2="1">' + sv('--tl', 0) + sv('--tb', 0.45) + sv('--td', 1) + '</linearGradient>' +
      '<linearGradient id="' + p + '-jamb" x1="0" y1="0" x2="1" y2="0">' + st('#000', 0, 0.45) + st('#000', 0.25, 0.12) + st('#fff', 0.6, 0.05) + st('#000', 1, 0.35) + '</linearGradient>' +
      // Frosted glass: cool satin with a warm interior glow
      '<linearGradient id="' + p + '-gF" x1="0" y1="0" x2="0.25" y2="1">' + st('#e4edf0', 0) + st('#c3d3d8', 0.4) + st('#a9bcc2', 0.75) + st('#8fa3aa', 1) + '</linearGradient>' +
      // Translucent glass: deeper, you sense the room beyond
      '<linearGradient id="' + p + '-gC" x1="0" y1="0" x2="0.2" y2="1">' + st('#a9bcc2', 0) + st('#7e939a', 0.35) + st('#5d7178', 0.7) + st('#3f4f55', 1) + '</linearGradient>' +
      // Leadlight base: textured cathedral glass, slightly warm
      '<linearGradient id="' + p + '-gL" x1="0" y1="0" x2="0.3" y2="1">' + st('#eef0e6', 0) + st('#d3d9cf', 0.45) + st('#b5bfb6', 1) + '</linearGradient>' +
      '<radialGradient id="' + p + '-glow" cx="0.5" cy="0.32" r="0.75">' + st('#ffd9a0', 0, 0.55) + st('#ffcf8a', 0.45, 0.16) + st('#ffcf8a', 1, 0) + '</radialGradient>' +
      '<linearGradient id="' + p + '-refl" x1="0" y1="0" x2="1" y2="0.42">' +
        st('#fff', 0, 0) + st('#fff', 0.2, 0) + st('#fff', 0.27, 0.42) + st('#fff', 0.31, 0.06) + st('#fff', 0.36, 0) +
        st('#fff', 0.5, 0) + st('#fff', 0.54, 0.2) + st('#fff', 0.57, 0) + st('#fff', 1, 0) + '</linearGradient>' +
      '<linearGradient id="' + p + '-sheen" x1="0" y1="0" x2="1" y2="0.6">' + st('#fff', 0, 0.13) + st('#fff', 0.3, 0.04) + st('#fff', 0.48, 0) + st('#000', 0.75, 0.06) + st('#000', 1, 0.2) + '</linearGradient>' +
      '<linearGradient id="' + p + '-top" x1="0" y1="0" x2="0" y2="1">' + st('#fff', 0, 0.08) + st('#fff', 0.3, 0) + st('#000', 0.7, 0) + st('#000', 1, 0.28) + '</linearGradient>' +
      // Hardware finishes
      '<linearGradient id="' + p + '-mB" x1="0" y1="0" x2="0" y2="1">' + st('#5e5e5b', 0) + st('#e9e9e5', 0.22) + st('#b4b4af', 0.5) + st('#d9d9d4', 0.72) + st('#4c4c49', 1) + '</linearGradient>' +
      '<linearGradient id="' + p + '-mBr" x1="0" y1="0" x2="1" y2="1">' + st('#f4f4f0', 0) + st('#c2c2bd', 0.4) + st('#8e8e8a', 0.75) + st('#5a5a57', 1) + '</linearGradient>' +
      '<linearGradient id="' + p + '-mBv" x1="0" y1="0" x2="1" y2="0">' + st('#5e5e5b', 0) + st('#ededea', 0.3) + st('#a9a9a4', 0.65) + st('#4c4c49', 1) + '</linearGradient>' +
      '<linearGradient id="' + p + '-mK" x1="0" y1="0" x2="0" y2="1">' + st('#5a5856', 0) + st('#2a2928', 0.25) + st('#121211', 0.6) + st('#050505', 1) + '</linearGradient>' +
      '<linearGradient id="' + p + '-mKr" x1="0" y1="0" x2="1" y2="1">' + st('#4a4846', 0) + st('#1c1b1a', 0.5) + st('#060606', 1) + '</linearGradient>' +
      '<linearGradient id="' + p + '-mKv" x1="0" y1="0" x2="1" y2="0">' + st('#141413', 0) + st('#4a4846', 0.35) + st('#1a1a19', 0.7) + st('#050505', 1) + '</linearGradient>' +
      '<radialGradient id="' + p + '-floor" cx="0.5" cy="0.5" r="0.5">' + st('#000', 0, 0.75) + st('#000', 0.55, 0.35) + st('#000', 1, 0) + '</radialGradient>' +
      '<radialGradient id="' + p + '-knot" cx="0.5" cy="0.5" r="0.5">' + sv('--td', 0) + sv('--td', 0.5) + '<stop offset="1" style="stop-color:var(--td)" stop-opacity="0"/></radialGradient>' +
      // Filters: timber pores (vertical / horizontal), glass frosting, leadlight ripple, hardware shadow
      '<filter id="' + p + '-pv" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.42 0.006" numOctaves="2" seed="' + (hash(p) % 97) + '"/>' +
        '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 1.25"/></filter>' +
      '<filter id="' + p + '-ph" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.006 0.42" numOctaves="2" seed="' + (hash(p + 'h') % 97) + '"/>' +
        '<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.4 0 0 0 1.25"/></filter>' +
      '<filter id="' + p + '-fr" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="3"/>' +
        '<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.9 -0.3"/></filter>' +
      '<filter id="' + p + '-rp" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.018 0.03" numOctaves="3" seed="7"/>' +
        '<feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1.6 -0.72"/></filter>' +
      '<filter id="' + p + '-bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="22"/></filter>' +
      '<filter id="' + p + '-hs" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>';
  }

  /* ───────────────────────── timber members ───────────────────────── */
  /* Grain generator (in a vertical frame w x h). kind: 'str' straight/quarter-sawn, 'cath' flat-sawn cathedral. */
  function grain(C, w, h, kind) {
    var r = C.r, B = ['', '', '', '', '', ''], i, x, y, d;
    var n = Math.max(4, Math.round(w / (kind === 'cath' ? 13 : 7.5)));
    for (i = 0; i < n; i++) {
      x = r() * w; y = -40;
      var drift = (r() - 0.5) * 0.012;
      d = 'M' + f(x) + ' ' + y;
      while (y < h + 40) {
        var seg = 90 + r() * 170, cx = x + (r() - 0.5) * 5;
        x += (r() - 0.5) * 2.6 + drift * seg; y += seg;
        d += 'Q' + f(cx) + ' ' + f(y - seg / 2) + ' ' + f(x) + ' ' + f(y);
      }
      var b = r();
      B[b < 0.46 ? 0 : b < 0.8 ? 1 : b < 0.9 ? 2 : b < 0.96 ? 3 : 4] += d;
    }
    if (kind === 'cath') {
      var cxx = w * (0.3 + r() * 0.4), peak0 = h * (0.22 + r() * 0.5), m = 6 + ((r() * 6) | 0);
      var step = h * (0.028 + r() * 0.03), spread = w * (0.05 + r() * 0.03);
      for (i = 0; i < m; i++) {
        var dk = (i + 1) * spread + r() * 5, pk = peak0 - i * step - r() * step * 0.5;
        var sh = (r() - 0.5) * dk * 0.35, L = cxx - dk + sh * 0.3, R = cxx + dk + sh * 0.3;
        var leg = pk + (h - pk) * (0.22 + r() * 0.15);
        d = 'M' + f(L + (r() - 0.5) * 8) + ' ' + f(h + 40) + 'C' + f(L) + ' ' + f(leg) + ' ' + f(cxx - dk * 0.18 + sh) + ' ' + f(pk + 6) + ' ' + f(cxx + sh) + ' ' + f(pk) +
          'C' + f(cxx + dk * 0.18 + sh) + ' ' + f(pk + 6) + ' ' + f(R) + ' ' + f(leg) + ' ' + f(R + (r() - 0.5) * 8) + ' ' + f(h + 40);
        B[5] += d;
      }
    }
    // soft tonal bands
    var bands = '';
    var nb = 2 + ((r() * 3) | 0);
    for (i = 0; i < nb; i++) {
      var bx = r() * w, bw = 8 + r() * w * 0.25;
      bands += '<rect x="' + f(bx - bw / 2) + '" y="-40" width="' + f(bw) + '" height="' + f(h + 80) + '" style="fill:var(' + (r() < 0.5 ? '--tl' : '--td') + ')" opacity="' + f(0.06 + r() * 0.1) / 1 + '"/>';
    }
    return bands + '<g fill="none" stroke-linecap="round" style="opacity:var(--tg)">' +
      (B[4] ? '<path d="' + B[4] + '" style="stroke:var(--td)" stroke-width="14" stroke-opacity=".12"/>' : '') +
      (B[3] ? '<path d="' + B[3] + '" style="stroke:var(--tl)" stroke-width="6" stroke-opacity=".28"/>' : '') +
      (B[0] ? '<path d="' + B[0] + '" style="stroke:var(--td)" stroke-width=".9" stroke-opacity=".38"/>' : '') +
      (B[1] ? '<path d="' + B[1] + '" style="stroke:var(--td)" stroke-width="1.7" stroke-opacity=".5"/>' : '') +
      (B[2] ? '<path d="' + B[2] + '" style="stroke:var(--td)" stroke-width="2.8" stroke-opacity=".62"/>' : '') +
      (B[5] ? '<path d="' + B[5] + '" style="stroke:var(--td)" stroke-width="9" stroke-opacity=".09"/><path d="' + B[5] + '" style="stroke:var(--td)" stroke-width="2" stroke-opacity=".66"/>' +
        '<path d="' + B[5] + '" style="stroke:var(--tl)" stroke-width="3" stroke-opacity=".22" transform="translate(5 -6)"/>' : '') +
      '</g>';
  }

  /* A single timber member (stile, rail, stave, panel) with its own grain direction. */
  function member(C, x, y, w, h, dir, kind, extra) {
    var r = C.r, tone = (r() - 0.5) * 0.16;
    var s = '<svg x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" overflow="hidden">' +
      '<rect width="' + f(w) + '" height="' + f(h) + '" style="fill:var(--tb)"/>' +
      '<rect width="' + f(w) + '" height="' + f(h) + '" style="fill:var(' + (tone > 0 ? '--tl' : '--td') + ')" opacity="' + f(Math.abs(tone) * 30) / 10 + '"/>';
    var g = dir === 'v' ? grain(C, w, h, kind) : grain(C, h, w, kind);
    if (dir === 'h') g = '<g transform="translate(' + f(w) + ',0) rotate(90)">' + g + '</g>';
    s += g;
    // knots (only visible for knotty timbers via --tk)
    if (h * w > 120000 && r() < 0.45) {
      var kx = w * (0.3 + r() * 0.4), ky = h * (0.15 + r() * 0.7), kr = Math.min(w, h) * (0.05 + r() * 0.04) + 6;
      var rx = dir === 'v' ? kr : kr * 1.7, ry = dir === 'v' ? kr * 1.7 : kr;
      s += '<g style="opacity:var(--tk)"><ellipse cx="' + f(kx) + '" cy="' + f(ky) + '" rx="' + f(rx * 2.4) + '" ry="' + f(ry * 2.4) + '" fill="none" style="stroke:var(--td)" stroke-opacity=".35" stroke-width="1.5"/>' +
        '<ellipse cx="' + f(kx) + '" cy="' + f(ky) + '" rx="' + f(rx * 1.6) + '" ry="' + f(ry * 1.6) + '" fill="none" style="stroke:var(--td)" stroke-opacity=".45" stroke-width="1.2"/>' +
        '<ellipse cx="' + f(kx) + '" cy="' + f(ky) + '" rx="' + f(rx) + '" ry="' + f(ry) + '" fill="url(#' + C.p + '-knot)"/>' +
        '<ellipse cx="' + f(kx) + '" cy="' + f(ky) + '" rx="' + f(rx * 0.45) + '" ry="' + f(ry * 0.45) + '" fill="#1a0c05" opacity=".7"/></g>';
    }
    s += '<rect width="' + f(w) + '" height="' + f(h) + '" filter="url(#' + C.p + (dir === 'v' ? '-pv' : '-ph') + ')" style="opacity:var(--tp)"/>';
    if (extra) s += extra;
    // arris: hairline highlight on top/left, shadow on bottom/right
    s += '<path d="M.8 ' + f(h) + 'V.8H' + f(w) + '" fill="none" stroke="#fff" stroke-opacity=".09" stroke-width="1.6"/>' +
      '<path d="M0 ' + f(h - 0.8) + 'H' + f(w - 0.8) + 'V0" fill="none" stroke="#000" stroke-opacity=".38" stroke-width="1.6"/>';
    return s + '</svg>';
  }

  /* Field made of glued vertical staves (as in solid-timber contemporary doors). */
  function staves(C, x, y, w, h) {
    var n = Math.max(1, Math.round(w / 200)), sw = w / n, s = '';
    for (var i = 0; i < n; i++) s += member(C, x + i * sw, y, sw, h, 'v', C.r() < 0.7 ? 'cath' : 'str');
    return s;
  }

  /* Raised & fielded panel set into an opening, with sticking mould and bevel lighting. */
  function raisedPanel(C, x, y, w, h, bev) {
    bev = bev || Math.min(56, w * 0.2);
    var s = member(C, x, y, w, h, 'v', 'cath');
    var X2 = x + w, Y2 = y + h, ix = x + bev, iy = y + bev, iX = X2 - bev, iY = Y2 - bev;
    s += '<path d="M' + x + ' ' + y + 'H' + X2 + 'L' + iX + ' ' + iy + 'H' + ix + 'Z" fill="#fff" opacity=".13"/>' +
      '<path d="M' + x + ' ' + y + 'L' + ix + ' ' + iy + 'V' + iY + 'L' + x + ' ' + Y2 + 'Z" fill="#fff" opacity=".05"/>' +
      '<path d="M' + X2 + ' ' + y + 'L' + iX + ' ' + iy + 'V' + iY + 'L' + X2 + ' ' + Y2 + 'Z" fill="#000" opacity=".2"/>' +
      '<path d="M' + x + ' ' + Y2 + 'L' + ix + ' ' + iY + 'H' + iX + 'L' + X2 + ' ' + Y2 + 'Z" fill="#000" opacity=".3"/>' +
      // bevel mitre lines
      '<path d="M' + x + ' ' + y + 'L' + ix + ' ' + iy + 'M' + X2 + ' ' + y + 'L' + iX + ' ' + iy + 'M' + x + ' ' + Y2 + 'L' + ix + ' ' + iY + 'M' + X2 + ' ' + Y2 + 'L' + iX + ' ' + iY + '" stroke="#000" stroke-opacity=".18" stroke-width="1.2"/>' +
      // field shoulder: dark below/right, highlight above/left
      '<rect x="' + ix + '" y="' + iy + '" width="' + (iX - ix) + '" height="' + (iY - iy) + '" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="2.2"/>' +
      '<path d="M' + (ix + 2) + ' ' + (iY - 2) + 'V' + (iy + 2) + 'H' + (iX - 2) + '" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="2"/>' +
      // recess shadow cast by the frame onto the panel (top/left)
      '<path d="M' + x + ' ' + Y2 + 'V' + y + 'H' + X2 + '" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="7"/>';
    return s + moulding(x, y, w, h);
  }

  /* Ovolo sticking around an opening: dark quirk + highlight. */
  function moulding(x, y, w, h) {
    return '<rect x="' + (x - 7) + '" y="' + (y - 7) + '" width="' + (w + 14) + '" height="' + (h + 14) + '" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="5"/>' +
      '<rect x="' + (x - 11) + '" y="' + (y - 11) + '" width="' + (w + 22) + '" height="' + (h + 22) + '" fill="none" stroke="#fff" stroke-opacity=".08" stroke-width="2.5"/>' +
      '<rect x="' + (x - 1.5) + '" y="' + (y - 1.5) + '" width="' + (w + 3) + '" height="' + (h + 3) + '" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="3"/>';
  }

  /* ───────────────────────── glass ───────────────────────── */
  function rectPath(x, y, w, h, rr) {
    if (!rr) return 'M' + f(x) + ' ' + f(y) + 'H' + f(x + w) + 'V' + f(y + h) + 'H' + f(x) + 'Z';
    return 'M' + f(x + rr) + ' ' + f(y) + 'H' + f(x + w - rr) + 'Q' + f(x + w) + ' ' + f(y) + ' ' + f(x + w) + ' ' + f(y + rr) + 'V' + f(y + h - rr) +
      'Q' + f(x + w) + ' ' + f(y + h) + ' ' + f(x + w - rr) + ' ' + f(y + h) + 'H' + f(x + rr) + 'Q' + f(x) + ' ' + f(y + h) + ' ' + f(x) + ' ' + f(y + h - rr) +
      'V' + f(y + rr) + 'Q' + f(x) + ' ' + f(y) + ' ' + f(x + rr) + ' ' + f(y) + 'Z';
  }
  function ellipsePath(cx, cy, rx, ry) {
    return 'M' + f(cx - rx) + ' ' + f(cy) + 'A' + f(rx) + ' ' + f(ry) + ' 0 1 1 ' + f(cx + rx) + ' ' + f(cy) + 'A' + f(rx) + ' ' + f(ry) + ' 0 1 1 ' + f(cx - rx) + ' ' + f(cy) + 'Z';
  }

  /* A glazed opening: timber bead, glass body, frosting, optional leadlight, reflection, inner shadow.
     kind: 'frost' | 'clear' | 'lead'; design: leadlight design name. */
  function lite(C, d, bb, kind, design, beadW) {
    var p = C.p, id = p + '-c' + (C.n++);
    beadW = beadW || 34;
    C.defs.push('<clipPath id="' + id + '"><path d="' + d + '"/></clipPath>');
    var x = f(bb[0] - 2), y = f(bb[1] - 2), w = f(bb[2] + 4), h = f(bb[3] + 4);
    var s = '<path d="' + d + '" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="' + (beadW + 14) + '" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="url(#' + p + '-bead)" stroke-width="' + beadW + '" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="' + (beadW - 6) + '" stroke-linejoin="round"/>' +
      '<path d="' + d + '" fill="none" stroke="#000" stroke-opacity=".32" stroke-width="' + (beadW * 0.62) + '" stroke-linejoin="round"/>' +
      '<g clip-path="url(#' + id + ')">' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#' + p + (kind === 'clear' ? '-gC' : kind === 'lead' ? '-gL' : '-gF') + ')"/>' +
      '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#' + p + '-glow)"/>';
    if (kind === 'clear') {
      // soft, out-of-focus impression of the hallway beyond
      s += '<g filter="url(#' + p + '-bl)" opacity=".5">' +
        '<rect x="' + f(bb[0] + bb[2] * 0.58) + '" y="' + f(bb[1] + bb[3] * 0.22) + '" width="' + f(bb[2] * 0.26) + '" height="' + f(bb[3] * 0.8) + '" fill="#26302f"/>' +
        '<ellipse cx="' + f(bb[0] + bb[2] * 0.3) + '" cy="' + f(bb[1] + bb[3] * 0.3) + '" rx="' + f(bb[2] * 0.22) + '" ry="' + f(bb[3] * 0.12) + '" fill="#ffe2b0" opacity=".7"/>' +
        '<rect x="' + x + '" y="' + f(bb[1] + bb[3] * 0.82) + '" width="' + w + '" height="' + f(bb[3] * 0.2) + '" fill="#2b2420"/></g>';
    }
    if (kind === 'lead') s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" filter="url(#' + p + '-rp)" opacity=".55"/>' + leadlight(C, design, bb);
    else s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" filter="url(#' + p + '-fr)" opacity="' + (kind === 'clear' ? 0.12 : 0.35) + '"/>';
    s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="url(#' + p + '-refl)"/>' +
      '<path d="' + d + '" fill="none" stroke="#000" stroke-opacity=".42" stroke-width="16"/>' +
      '<path d="' + d + '" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="5"/>' +
      '</g>' +
      '<path d="' + d + '" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.2" transform="translate(-.6 -.6)"/>';
    return s;
  }

  /* ───────────────────────── leadlight ───────────────────────── */
  var AMBER = 'rgba(212,138,48,.62)', AMBER2 = 'rgba(176,92,30,.58)', HONEY = 'rgba(232,186,96,.5)', SAGE = 'rgba(150,178,150,.38)', CLEAR = 'rgba(255,255,255,.18)';
  function petals(cx, cy, r, n, rot, fill) {
    var s = '', came = '';
    for (var i = 0; i < n; i++) {
      var a = rot + (i * 360) / n;
      var e = '<ellipse cx="' + f(cx) + '" cy="' + f(cy - r * 0.52) + '" rx="' + f(r * 0.17) + '" ry="' + f(r * 0.42) + '" transform="rotate(' + f(a) + ' ' + f(cx) + ' ' + f(cy) + ')"/>';
      s += e.replace('<ellipse', '<ellipse fill="' + fill + '"'); came += e;
    }
    return { fill: s, came: came };
  }
  function leadlight(C, design, bb) {
    var x = bb[0], y = bb[1], w = bb[2], h = bb[3], cx = x + w / 2, cy = y + h / 2;
    var F = '', K = '', b, fl, t, i;
    function poly(pts, fill) { var e = '<path d="M' + pts.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'Z"/>'; if (fill) F += e.replace('<path', '<path fill="' + fill + '"'); K += e; }
    function rect(rx, ry, rw, rh, fill) { poly([[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]], fill); }
    function line(x1, y1, x2, y2) { K += '<path d="M' + f(x1) + ' ' + f(y1) + 'L' + f(x2) + ' ' + f(y2) + '"/>'; }
    function ell(ex, ey, rx, ry, fill) { var e = '<ellipse cx="' + f(ex) + '" cy="' + f(ey) + '" rx="' + f(rx) + '" ry="' + f(ry) + '"/>'; if (fill) F += e.replace('<ellipse', '<ellipse fill="' + fill + '"'); K += e; }
    function flower(fx, fy, r, n) {
      ell(fx, fy, r * 1.12, r * 1.12, CLEAR);
      var a = petals(fx, fy, r * 1.04, n, 0, AMBER);
      F += a.fill; K += a.came;
      ell(fx, fy, r * 0.3, r * 0.3, AMBER2); ell(fx, fy, r * 0.14, r * 0.14, SAGE);
    }
    if (design === 'grand' || design === 'side') {
      b = design === 'side' ? 26 : 44;
      // border band with jewel corners
      rect(x + b, y + b, w - 2 * b, h - 2 * b);
      [[x, y], [x + w - b, y], [x, y + h - b], [x + w - b, y + h - b]].forEach(function (q) { rect(q[0], q[1], b, b, AMBER); ell(q[0] + b / 2, q[1] + b / 2, b * 0.22, b * 0.22, SAGE); });
      var seg = design === 'side' ? 6 : 8;
      for (i = 1; i < seg; i++) { var yy = y + b + ((h - 2 * b) * i) / seg; line(x, yy, x + b, yy); line(x + w - b, yy, x + w, yy); if (i % 2) { rect(x, yy - 18, b, 36, HONEY); rect(x + w - b, yy - 18, b, 36, HONEY); } }
      for (i = 1; i < 3; i++) { var xx = x + b + ((w - 2 * b) * i) / 3; line(xx, y, xx, y + b); line(xx, y + h - b, xx, y + h); }
      var ix = x + b, iy = y + b, iw = w - 2 * b, ih = h - 2 * b, icx = ix + iw / 2;
      if (design === 'grand') {
        // long lozenge with inner amber lozenge and diagonals
        var m = 46;
        poly([[icx, iy + m], [ix + iw - m, iy + ih / 2], [icx, iy + ih - m], [ix + m, iy + ih / 2]], 'rgba(255,255,255,.08)');
        var s2 = 0.62;
        poly([[icx, iy + ih / 2 - (ih / 2 - m) * s2], [icx + (iw / 2 - m) * s2, iy + ih / 2], [icx, iy + ih / 2 + (ih / 2 - m) * s2], [icx - (iw / 2 - m) * s2, iy + ih / 2]], HONEY);
        line(ix, iy, icx, iy + m); line(ix + iw, iy, icx, iy + m); line(ix, iy + ih, icx, iy + ih - m); line(ix + iw, iy + ih, icx, iy + ih - m);
        line(ix, iy + ih / 2, ix + m, iy + ih / 2); line(ix + iw, iy + ih / 2, ix + iw - m, iy + ih / 2);
        // fans at the lozenge tips
        for (i = 1; i <= 3; i++) {
          var fr = i * 30;
          K += '<path d="M' + f(icx - fr) + ' ' + f(iy) + 'A' + fr + ' ' + fr + ' 0 0 0 ' + f(icx + fr) + ' ' + f(iy) + '"/>';
          K += '<path d="M' + f(icx - fr) + ' ' + f(iy + ih) + 'A' + fr + ' ' + fr + ' 0 0 1 ' + f(icx + fr) + ' ' + f(iy + ih) + '"/>';
        }
        F += '<path d="M' + f(icx - 30) + ' ' + f(iy) + 'A30 30 0 0 0 ' + f(icx + 30) + ' ' + f(iy) + 'Z" fill="' + AMBER + '"/><path d="M' + f(icx - 30) + ' ' + f(iy + ih) + 'A30 30 0 0 1 ' + f(icx + 30) + ' ' + f(iy + ih) + 'Z" fill="' + AMBER + '"/>';
        flower(icx, iy + ih / 2, Math.min(iw * 0.22, 92), 8);
        // small rosettes on the vertical axis
        ell(icx, iy + ih * 0.24, 16, 26, AMBER2); ell(icx, iy + ih * 0.76, 16, 26, AMBER2);
        line(icx, iy + ih * 0.24 - 26, icx, iy + m); line(icx, iy + ih * 0.76 + 26, icx, iy + ih - m);
      } else {
        // sidelight: stacked diamonds on a centre line
        var n = Math.max(3, Math.round(ih / 260)), stp = ih / n;
        line(icx, iy, icx, iy + ih);
        for (i = 0; i < n; i++) {
          var dcy = iy + stp * (i + 0.5), dw = iw * 0.36, dh = stp * 0.36;
          poly([[icx, dcy - dh], [icx + dw, dcy], [icx, dcy + dh], [icx - dw, dcy]], i % 2 ? HONEY : AMBER);
          poly([[icx, dcy - dh * 0.45], [icx + dw * 0.45, dcy], [icx, dcy + dh * 0.45], [icx - dw * 0.45, dcy]], SAGE);
          line(ix, dcy, icx - dw, dcy); line(icx + dw, dcy, ix + iw, dcy);
        }
      }
    } else if (design === 'top') {
      b = 30;
      rect(x + b, y + b, w - 2 * b, h - 2 * b);
      [[x, y], [x + w - b, y], [x, y + h - b], [x + w - b, y + h - b]].forEach(function (q) { rect(q[0], q[1], b, b, AMBER); });
      line(cx, y, cx, y + b); line(cx, y + h - b, cx, y + h); line(x, cy, x + b, cy); line(x + w - b, cy, x + w, cy);
      var erx = w * 0.27, ery = h * 0.3;
      ell(cx, cy, erx, ery, 'rgba(255,255,255,.08)');
      line(x + b, y + b, cx - erx * 0.7, cy - ery * 0.7); line(x + w - b, y + b, cx + erx * 0.7, cy - ery * 0.7);
      line(x + b, y + h - b, cx - erx * 0.7, cy + ery * 0.7); line(x + w - b, y + h - b, cx + erx * 0.7, cy + ery * 0.7);
      line(x + b, cy, cx - erx, cy); line(cx + erx, cy, x + w - b, cy);
      flower(cx, cy, Math.min(ery * 0.85, erx * 0.6), 8);
      // side fans
      [[x + b, 1], [x + w - b, -1]].forEach(function (q) {
        for (var k = 1; k <= 2; k++) { var rr = k * 42; K += '<path d="M' + f(q[0]) + ' ' + f(cy - rr) + 'A' + rr + ' ' + rr + ' 0 0 ' + (q[1] > 0 ? 1 : 0) + ' ' + f(q[0]) + ' ' + f(cy + rr) + '"/>'; }
        F += '<path d="M' + f(q[0]) + ' ' + f(cy - 42) + 'A42 42 0 0 ' + (q[1] > 0 ? 1 : 0) + ' ' + f(q[0]) + ' ' + f(cy + 42) + 'Z" fill="' + HONEY + '"/>';
      });
    } else if (design === 'oval') {
      var rx = w / 2, ry = h / 2;
      ell(cx, cy, rx - 34, ry - 34);
      for (i = 0; i < 16; i++) {
        var a = (i / 16) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
        line(cx + c * (rx - 34), cy + sn * (ry - 34), cx + c * rx * 1.1, cy + sn * ry * 1.1);
      }
      // amber jewels in alternate ring cells
      for (i = 0; i < 16; i += 2) {
        var a1 = (i / 16) * Math.PI * 2, a2 = ((i + 1) / 16) * Math.PI * 2, ro = 1.1, ri = 1;
        poly([[cx + Math.cos(a1) * (rx - 34), cy + Math.sin(a1) * (ry - 34)], [cx + Math.cos(a1) * rx * ro, cy + Math.sin(a1) * ry * ro], [cx + Math.cos(a2) * rx * ro, cy + Math.sin(a2) * ry * ro], [cx + Math.cos(a2) * (rx - 34) * ri, cy + Math.sin(a2) * (ry - 34) * ri]], i % 4 ? HONEY : AMBER);
      }
      ell(cx, cy, (rx - 34) * 0.62, (ry - 34) * 0.62, 'rgba(255,255,255,.06)');
      flower(cx, cy, Math.min(rx, ry) * 0.42, 8);
      line(cx, cy - (ry - 34), cx, cy - (ry - 34) * 0.62); line(cx, cy + (ry - 34), cx, cy + (ry - 34) * 0.62);
      line(cx - (rx - 34), cy, cx - (rx - 34) * 0.62, cy); line(cx + (rx - 34), cy, cx + (rx - 34) * 0.62, cy);
    }
    return '<g>' + F + '</g>' +
      '<g fill="none" stroke="#2a231c" stroke-width="7" stroke-linejoin="round">' + K + '</g>' +
      '<g fill="none" stroke="#b9a582" stroke-opacity=".55" stroke-width="1.6" stroke-linejoin="round" transform="translate(-.8 -.8)">' + K + '</g>';
  }

  /* ───────────────────────── hardware ───────────────────────── */
  function hardware(C, W, finish, deadbolt, hy) {
    var p = C.p, k = finish === 'black';
    var g = '-m' + (k ? 'K' : 'B'), x = W - 64, y = hy || 1010;
    var lever = 'M' + x + ' ' + (y - 13) + 'L' + (x - 128) + ' ' + (y - 11) + 'Q' + (x - 150) + ' ' + (y - 10) + ' ' + (x - 152) + ' ' + (y + 2) + 'Q' + (x - 152) + ' ' + (y + 13) + ' ' + (x - 132) + ' ' + (y + 12) + 'L' + x + ' ' + (y + 13) + 'Z';
    var shapes = function (sh) {
      var s = '';
      if (deadbolt) s += '<circle cx="' + x + '" cy="' + (y - 175) + '" r="27"' + (sh ? '' : ' fill="url(#' + p + g + 'r)"') + '/>';
      s += '<circle cx="' + x + '" cy="' + y + '" r="31"' + (sh ? '' : ' fill="url(#' + p + g + 'r)"') + '/>';
      s += '<path d="' + lever + '"' + (sh ? '' : ' fill="url(#' + p + g + ')"') + '/>';
      return s;
    };
    var s = '<g transform="translate(9 15)" filter="url(#' + p + '-hs)" opacity=".6" fill="#000">' + shapes(true) + '</g>' + shapes(false);
    s += '<circle cx="' + x + '" cy="' + y + '" r="31" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="2"/>' +
      '<circle cx="' + x + '" cy="' + y + '" r="18" fill="url(#' + p + g + ')" stroke="#000" stroke-opacity=".3"/>' +
      '<path d="M' + (x - 126) + ' ' + (y - 8) + 'L' + (x - 4) + ' ' + (y - 9) + '" stroke="#fff" stroke-opacity="' + (k ? 0.18 : 0.55) + '" stroke-width="2" stroke-linecap="round"/>';
    if (deadbolt) {
      var dy = y - 175;
      s += '<circle cx="' + x + '" cy="' + dy + '" r="27" fill="none" stroke="#000" stroke-opacity=".45" stroke-width="2"/>' +
        '<circle cx="' + x + '" cy="' + dy + '" r="14" fill="' + (k ? '#0b0b0b' : '#8d8d89') + '" stroke="#000" stroke-opacity=".5" stroke-width="1.5"/>' +
        '<rect x="' + (x - 2.2) + '" y="' + (dy - 9) + '" width="4.4" height="13" rx="2" fill="#000" opacity=".75"/>' +
        '<circle cx="' + x + '" cy="' + (dy - 9) + '" r="3.6" fill="#000" opacity=".75"/>';
    }
    return s;
  }
  function hinges(C, finish, x) {
    var g = finish === 'black' ? '-mKv' : '-mBv', s = '';
    [230, 1010, 1790].forEach(function (y) {
      s += '<rect x="' + (x - 7) + '" y="' + y + '" width="13" height="104" rx="5" fill="url(#' + C.p + g + ')"/>' +
        '<path d="M' + (x - 7) + ' ' + (y + 35) + 'h13M' + (x - 7) + ' ' + (y + 69) + 'h13" stroke="#000" stroke-opacity=".45" stroke-width="1.4"/>';
    });
    return s;
  }

  /* ───────────────────────── door layouts ───────────────────────── */
  /* Each returns { svg, a: {glass, grain, handle} in leaf coords, glass: 'lead'|'clear'|'frost'|null } */
  function frameRS(C, W, H, s, tr, br, rails) {
    var o = member(C, s, 0, W - 2 * s, tr, 'h', 'str') + member(C, s, H - br, W - 2 * s, br, 'h', C.r() < 0.5 ? 'cath' : 'str');
    (rails || []).forEach(function (q) { o += member(C, q[2] || s, q[0], q[3] || W - 2 * s, q[1], 'h', 'str'); });
    return o + member(C, 0, 0, s, H, 'v', 'str') + member(C, W - s, 0, s, H, 'v', 'str');
  }
  function modern(C, W, H) { // solid contemporary leaf: stiles, rails, stave field
    var s = 125, tr = 125, br = 230;
    return staves(C, s, tr, W - 2 * s, H - tr - br) + frameRS(C, W, H, s, tr, br);
  }
  function rectLites(C, list, kind) {
    var o = '';
    list.forEach(function (q) { o += lite(C, rectPath(q[0], q[1], q[2], q[3], q[4] || 0), q, kind); });
    return o;
  }

  var LAYOUTS = {

    /* RDA 1LG (from the product photo): flush face, four V-grooves, slim frosted slot near the hinge edge (hinges right). */
    'grooved-slot': function (C, m, W, H) {
      // crown-cut veneer laid horizontally, one leaf per band between the grooves (as in the product photo)
      var o = '', i;
      for (i = 0; i < 5; i++) o += member(C, 0, (H * i) / 5, W, H / 5, 'h', C.r() < 0.5 ? 'cath' : 'str');
      var sl = 70, sx = W - 150 - sl, sy = 165, sh = H - 165 - 125;
      for (i = 1; i <= 4; i++) {
        var gy = f((H * i) / 5);
        o += '<path d="M0 ' + gy + 'H' + W + '" stroke="#000" stroke-opacity=".55" stroke-width="5"/>' +
          '<path d="M0 ' + (gy - 3.5) + 'H' + W + '" stroke="#000" stroke-opacity=".22" stroke-width="2"/>' +
          '<path d="M0 ' + (gy + 4) + 'H' + W + '" stroke="#fff" stroke-opacity=".16" stroke-width="2"/>';
      }
      o += lite(C, rectPath(sx, sy, sl, sh, 3), [sx, sy, sl, sh], 'frost', null, 26);
      return { svg: o, a: { glass: [sx + sl / 2, sy + sh * 0.28], grain: [W * 0.3, H * 0.7] }, glass: 'frost', mirror: true, label: ['Slim glass lite', 'Full height, beside V-grooves'] };
    },
    /* RDA HPK (from the product photo): horizontal slats between a narrow left and a wide right stile, long round-bar pull. */
    'slatted-pull': function (C, m, W, H) {
      var ls = 70, rs = 150, n = 17, bh = H / n, o = '', i;
      for (i = 0; i < n; i++) {
        var y = i * bh, tone = C.r();
        o += member(C, ls, y, W - ls - rs, bh, 'h', C.r() < 0.4 ? 'cath' : 'str');
        // board-to-board tone variation, like mixed-colour hardwood slats
        o += '<rect x="' + ls + '" y="' + f(y) + '" width="' + (W - ls - rs) + '" height="' + f(bh) + '" style="fill:var(' + (tone < 0.5 ? '--td' : '--tl') + ')" opacity="' + f(0.08 + Math.abs(tone - 0.5) * 0.5) + '"/>';
        if (i) o += '<path d="M' + ls + ' ' + f(y) + 'H' + (W - rs) + '" stroke="#0a0503" stroke-opacity=".8" stroke-width="7"/>' +
          '<path d="M' + ls + ' ' + f(y + 5) + 'H' + (W - rs) + '" stroke="#000" stroke-opacity=".25" stroke-width="5"/>' +
          '<path d="M' + ls + ' ' + f(y - 4.5) + 'H' + (W - rs) + '" stroke="#fff" stroke-opacity=".1" stroke-width="1.5"/>';
      }
      o += member(C, 0, 0, ls, H, 'v', 'str') + member(C, W - rs, 0, rs, H, 'v', 'str');
      var gs = null;
      if (m.glassSlot) { gs = [190, 150, 80, H - 300]; o += lite(C, rectPath(gs[0], gs[1], gs[2], gs[3], 3), gs, 'frost', null, 24); }
      o += '<path d="M' + ls + ' 0V' + H + 'M' + (W - rs) + ' 0V' + H + '" stroke="#000" stroke-opacity=".45" stroke-width="3"/>';
      // long stainless round-bar pull on stand-offs + small square lock below
      var px = 128, y0 = 690, y1 = 1310, p = C.p;
      var bar = function (sh) {
        var a = sh ? ' fill="#000"' : '';
        return '<rect x="' + (px - 9) + '" y="' + (y0 + 40) + '" width="30" height="16" rx="5"' + (sh ? a : ' fill="url(#' + p + '-mBv)"') + '/>' +
          '<rect x="' + (px - 9) + '" y="' + (y1 - 56) + '" width="30" height="16" rx="5"' + (sh ? a : ' fill="url(#' + p + '-mBv)"') + '/>' +
          '<rect x="' + (px - 14) + '" y="' + y0 + '" width="28" height="' + (y1 - y0) + '" rx="14"' + (sh ? a : ' fill="url(#' + p + '-mBv)"') + '/>';
      };
      o += '<g transform="translate(14 18)" filter="url(#' + p + '-hs)" opacity=".6">' + bar(true) + '</g>' + bar(false) +
        '<path d="M' + (px - 5) + ' ' + (y0 + 14) + 'V' + (y1 - 14) + '" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>' +
        '<g transform="translate(6 9)" filter="url(#' + p + '-hs)" opacity=".5"><rect x="' + (px - 22) + '" y="1440" width="44" height="44" rx="3"/></g>' +
        '<rect x="' + (px - 22) + '" y="1440" width="44" height="44" rx="3" fill="url(#' + p + '-mBr)" stroke="#000" stroke-opacity=".35"/>' +
        '<circle cx="' + px + '" cy="1462" r="10" fill="#8d8d89" stroke="#000" stroke-opacity=".5"/><rect x="' + (px - 1.8) + '" y="1455" width="3.6" height="12" rx="1.5" fill="#000" opacity=".7"/>';
      return { svg: o, a: { glass: gs ? [gs[0] + gs[2] / 2, 480] : [W * 0.55, bh * 5.5], grain: [W - rs / 2, 1700], handle: [px, 860] }, glass: gs ? 'frost' : 'slats', mirror: true, ownHardware: true, handleLabel: 'Pull handle' };
    },
    /* RDA VW (from the product photo): wide door of vertical boards with five slanted, staggered lites. */
    'slanted-lites': function (C, m, W, H) {
      var n = m.lites || 5, bw = 150, nb = Math.max(4, Math.round(W / bw)), sw = W / nb, o = '', i;
      for (i = 0; i < nb; i++) o += member(C, i * sw, 0, sw, H, 'v', C.r() < 0.55 ? 'cath' : 'str');
      for (i = 1; i < nb; i++) o += '<path d="M' + f(i * sw) + ' 0V' + H + '" stroke="#000" stroke-opacity=".38" stroke-width="3"/>' +
        '<path d="M' + f(i * sw + 2.5) + ' 0V' + H + '" stroke="#fff" stroke-opacity=".1" stroke-width="1.5"/>';
      var lw = 62, lh = H * 0.58, dx = Math.tan((7 * Math.PI) / 180) * lh / 2, first;
      var xs = [0.2, 0.35, 0.5, 0.65, 0.8], tops = [0.15, 0.19, 0.24, 0.28, 0.32];
      for (i = 0; i < n; i++) {
        var fx = n === 5 ? xs[i] : 0.2 + (0.6 * i) / Math.max(1, n - 1), ft = n === 5 ? tops[i] : 0.15 + 0.17 * i / Math.max(1, n - 1);
        var cx = W * fx, t = H * ft, b = t + lh;
        var pts = [[cx - lw / 2 - dx, t], [cx + lw / 2 - dx, t], [cx + lw / 2 + dx, b], [cx - lw / 2 + dx, b]];
        var d = 'M' + pts.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'Z';
        if (!first) first = [cx - dx * 0.4, t + lh * 0.3];
        o += lite(C, d, [cx - lw / 2 - dx, t, lw + 2 * dx, lh], 'clear', null, 26);
      }
      return { svg: o, a: { glass: first, grain: [W * 0.92, H * 0.78] }, glass: 'clear', label: ['Slanted lites', 'Five clear lites, staggered'] };
    },
    'full-lite-leadlight': function (C, m, W, H) {
      var s = 135, tr = 135, br = 255, bb = [s, tr, W - 2 * s, H - tr - br];
      return { svg: frameRS(C, W, H, s, tr, br) + lite(C, rectPath(bb[0], bb[1], bb[2], bb[3]), bb, 'lead', 'grand', 38),
        a: { glass: [s + bb[2] * 0.5, tr + bb[3] * 0.3], grain: [s / 2, 1550] }, glass: 'lead' };
    },
    'leadlight-sidelights': function (C, m, W, H) { return LAYOUTS['full-lite-leadlight'](C, m, W, H); },
    'full-lite': function (C, m, W, H) {
      var s = 135, tr = 135, br = 255, bb = [s, tr, W - 2 * s, H - tr - br];
      return { svg: frameRS(C, W, H, s, tr, br) + lite(C, rectPath(bb[0], bb[1], bb[2], bb[3]), bb, 'clear', null, 38),
        a: { glass: [s + bb[2] * 0.62, tr + bb[3] * 0.28], grain: [s / 2, 1550] }, glass: 'clear' };
    },
    'raised-panel-toplite': function (C, m, W, H) {
      var s = 125, tr = 125, br = 230, lt = [s, tr, W - 2 * s, 380], r1 = tr + 380, r1h = 120, lk = 1150, lkh = 130, mw = 100, mx = W / 2 - mw / 2;
      var o = frameRS(C, W, H, s, tr, br, [[r1, r1h], [lk, lkh]]);
      var top = r1 + r1h, pw = mx - s;
      o += member(C, mx, top, mw, lk - top, 'v', 'str') + member(C, mx, lk + lkh, mw, H - br - lk - lkh, 'v', 'str');
      o += raisedPanel(C, s, top, pw, lk - top) + raisedPanel(C, mx + mw, top, pw, lk - top) +
        raisedPanel(C, s, lk + lkh, pw, H - br - lk - lkh) + raisedPanel(C, mx + mw, lk + lkh, pw, H - br - lk - lkh);
      o += lite(C, rectPath(lt[0], lt[1], lt[2], lt[3]), lt, 'lead', 'top', 34);
      return { svg: o, a: { glass: [W / 2 - 40, tr + 150], grain: [s / 2, 1600] }, glass: 'lead' };
    },
    'vertical-wave': function (C, m, W, H) {
      var y0 = 230, y1 = 1810, cx = W / 2 - 10, A = 62, P = 820, bw = 96, L = [], R = [], y;
      for (y = y0; y <= y1; y += 20) { var xx = cx + A * Math.sin(((y - y0) / P) * Math.PI * 2); L.push([xx - bw / 2, y]); R.push([xx + bw / 2, y]); }
      var d = 'M' + L.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'L' + R.reverse().map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'Z';
      return { svg: modern(C, W, H) + lite(C, d, [cx - A - bw / 2, y0, 2 * A + bw, y1 - y0], 'frost'),
        a: { glass: [cx + A * Math.sin(((480 - y0) / P) * Math.PI * 2), 480], grain: [62, 1550] }, glass: 'frost' };
    },
    'leadlight-oval': function (C, m, W, H) {
      var s = 125, tr = 125, br = 230, lk = 1150, lkh = 140, cx = W / 2, cy = 640, rx = 180, ry = 300;
      var o = staves(C, s, tr, W - 2 * s, lk - tr) + frameRS(C, W, H, s, tr, br, [[lk, lkh]]) + raisedPanel(C, s, lk + lkh, W - 2 * s, H - br - lk - lkh, 64);
      o += moulding(s, tr, W - 2 * s, lk - tr);
      // decorative bolection ring around the oval
      o += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (rx + 52) + '" ry="' + (ry + 52) + '" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="4"/>' +
        '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + (rx + 48) + '" ry="' + (ry + 48) + '" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="2"/>';
      o += lite(C, ellipsePath(cx, cy, rx, ry), [cx - rx, cy - ry, 2 * rx, 2 * ry], 'lead', 'oval', 36);
      return { svg: o, a: { glass: [cx + 60, cy - 120], grain: [s / 2, 1600] }, glass: 'lead' };
    },
    'vertical-lites': function (C, m, W, H) {
      var n = m.lites || 3, tot = W - 2 * (125 + 42), lw = tot / (n + (n - 1) * 1.4), g = lw * 1.4, x0 = W / 2 - tot / 2, list = [];
      for (var i = 0; i < n; i++) list.push([x0 + i * (lw + g), 205, lw, 1620, 4]);
      return { svg: modern(C, W, H) + rectLites(C, list, 'frost'), a: { glass: [x0 + lw / 2, 520], grain: [62, 1550] }, glass: 'frost' };
    },
    'horizontal-lites': function (C, m, W, H) {
      var n = m.lites || 6, size = m.size || 'normal';
      var cfg = { broad: [205, 40], normal: [120, 40], slot: [70, 22] }[size];
      var lh = cfg[0], x0 = 125 + cfg[1], lw = W - 2 * x0, span = size === 'broad' ? 1500 : 1560;
      var gap = (span - n * lh) / (n - 1), y0 = 1000 - span / 2 - (size === 'slot' ? 80 : 10), list = []; // keep the lever in a gap
      for (var i = 0; i < n; i++) list.push([x0, y0 + i * (lh + gap), lw, lh, size === 'slot' ? 3 : 4]);
      // the lever arm reaches over the lites: sit it in the middle of the gap nearest normal lock height
      var hy = 1010, best = 1e9;
      for (i = 0; i < n - 1; i++) { var mid = list[i][1] + lh + gap / 2; if (Math.abs(mid - 1010) < best) { best = Math.abs(mid - 1010); hy = Math.round(mid); } }
      return { svg: modern(C, W, H) + rectLites(C, list, size === 'slot' ? 'clear' : 'frost'), a: { glass: [x0 + lw * 0.3, y0 + lh / 2], grain: [62, 1600], handle: [W - 134, hy] }, handleY: hy, glass: 'frost' };
    },
    'wave-lites': function (C, m, W, H) {
      var n = m.lites || 4, x0 = 125 + 30, x1 = W - 125 - 30, t = 190, A = 62, span = 1330, gap = span / (n - 1), o = modern(C, W, H), first;
      for (var i = 0; i < n; i++) {
        var yc = 1020 - span / 2 + i * gap, up = [], dn = [], xx, stp = (x1 - x0) / 40;
        for (xx = x0; xx <= x1 + 0.1; xx += stp) { var yy = yc + A * Math.sin(((xx - x0) / (x1 - x0)) * Math.PI * 1.6 - 0.3); up.push([xx, yy - t / 2]); dn.push([xx, yy + t / 2 - A * 0.25 * Math.sin(((xx - x0) / (x1 - x0)) * Math.PI)]); }
        var d = 'M' + up.map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'L' + dn.reverse().map(function (q) { return f(q[0]) + ' ' + f(q[1]); }).join('L') + 'Z';
        if (!first) first = [x0 + (x1 - x0) * 0.3, yc];
        o += lite(C, d, [x0, yc - A - t / 2, x1 - x0, 2 * A + t], 'frost', null, 30);
      }
      return { svg: o, a: { glass: first, grain: [62, 1600] }, glass: 'frost' };
    },
    'square-lites': function (C, m, W, H) {
      var n = m.lites || 4, sz = 210, gap = 118, tot = n * sz + (n - 1) * gap, y0 = 1000 - tot / 2 - 20, x0 = W / 2 - sz / 2, list = [];
      for (var i = 0; i < n; i++) list.push([x0, y0 + i * (sz + gap), sz, sz, 4]);
      return { svg: modern(C, W, H) + rectLites(C, list, 'frost'), a: { glass: [x0 + sz * 0.65, y0 + sz * 0.35], grain: [62, 1600] }, glass: 'frost' };
    },
    'narrow-lite': function (C, m, W, H) {
      var lw = 150, q = [W / 2 - lw / 2, 240, lw, 1560, 4];
      return { svg: modern(C, W, H) + rectLites(C, [q], 'frost'), a: { glass: [W / 2, 560], grain: [200, 1600] }, glass: 'frost' };
    },
    'offset-lite': function (C, m, W, H) {
      var q = [175 * W / DW, 240, 200 * W / DW, 1560, 4];
      return { svg: modern(C, W, H) + rectLites(C, [q], 'frost'), a: { glass: [q[0] + q[2] / 2, 560], grain: [W - 260, 1600] }, glass: 'frost' };
    },
    'four-panel': function (C, m, W, H) {
      var s = 118, tr = 118, br = 230, lk = 950, lkh = 150, mw = 96, mx = W / 2 - mw / 2, pw = mx - s;
      var o = frameRS(C, W, H, s, tr, br, [[lk, lkh]]);
      o += member(C, mx, tr, mw, lk - tr, 'v', 'str') + member(C, mx, lk + lkh, mw, H - br - lk - lkh, 'v', 'str');
      o += raisedPanel(C, s, tr, pw, lk - tr) + raisedPanel(C, mx + mw, tr, pw, lk - tr) +
        raisedPanel(C, s, lk + lkh, pw, H - br - lk - lkh) + raisedPanel(C, mx + mw, lk + lkh, pw, H - br - lk - lkh);
      return { svg: o, a: { glass: [s + pw * 0.5, tr + 300], grain: [s / 2, 1600] }, glass: null };
    }
  };

  /* Sidelight: narrow leaf with leadlight to match the entry door. */
  function sidelight(C, W, H) {
    var s = 78, tr = 135, br = 255, bb = [s, tr, W - 2 * s, H - tr - br];
    return frameRS(C, W, H, s, tr, br) + lite(C, rectPath(bb[0], bb[1], bb[2], bb[3]), bb, 'lead', 'side', 32);
  }

  /* Leaf finishing: satin sheen, top light, edge. */
  function leafFinish(p, W, H) {
    return '<rect width="' + W + '" height="' + H + '" fill="#ffae5c" opacity=".05"/>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#' + p + '-sheen)"/>' +
      '<rect width="' + W + '" height="' + H + '" fill="url(#' + p + '-top)"/>' +
      '<rect x="1" y="1" width="' + (W - 2) + '" height="' + (H - 2) + '" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="2"/>';
  }

  /* Jamb/frame around one or more leaves. inner: total opening width. mullions: x positions (opening coords). */
  function jamb(C, inner, H, mullions) {
    var p = C.p, o = '', X0 = -GAP - JF, X1 = inner + GAP;
    o += '<rect x="' + (-GAP) + '" y="' + (-GAP) + '" width="' + (inner + 2 * GAP) + '" height="' + (H + GAP) + '" fill="#080504"/>';
    o += member(C, X0, X0, inner + 2 * (GAP + JF), JF, 'h', 'str');
    o += member(C, X0, -GAP, JF, H + GAP, 'v', 'str') + member(C, X1, -GAP, JF, H + GAP, 'v', 'str');
    (mullions || []).forEach(function (mx) { o += member(C, mx, -GAP, JF, H + GAP, 'v', 'str'); });
    // shading: jamb is in shadow relative to the leaf face
    o += '<rect x="' + X0 + '" y="' + X0 + '" width="' + (inner + 2 * (GAP + JF)) + '" height="' + (H + GAP + JF) + '" fill="#000" opacity=".22"/>';
    o += '<rect x="' + X0 + '" y="' + (-GAP) + '" width="' + JF + '" height="' + (H + GAP) + '" fill="url(#' + p + '-jamb)"/>' +
      '<rect x="' + X1 + '" y="' + (-GAP) + '" width="' + JF + '" height="' + (H + GAP) + '" fill="url(#' + p + '-jamb)" transform="matrix(-1 0 0 1 ' + (2 * X1 + JF) + ' 0)"/>';
    o += '<rect x="' + (X0 + 1) + '" y="' + (X0 + 1) + '" width="' + (inner + 2 * (GAP + JF) - 2) + '" height="' + (H + GAP + JF) + '" fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="2"/>';
    return o;
  }

  /* Pick hardware finish per style (illustration only). */
  function finishFor(model) {
    return /leadlight|raised|four-panel|slatted/.test(model.pattern) ? 'brushed' : 'black';
  }

  /* ───────────────────────── public: renderDoor ───────────────────────── */
  function build(model, opts) {
    opts = opts || {};
    if (typeof model === 'string') model = doorByCode(model) || { code: model, pattern: 'four-panel', name: model };
    var timber = RDA.timberById(opts.timber || model.timber || 'merbau'), tp = tparam(timber.id);
    var p = opts.idPrefix || 'rdd' + ++uid + '-' + (hash(model.code) % 1000);
    var C = { p: p, r: mulberry(hash(model.code + '|' + (opts.seed || ''))), defs: [], n: 0 };
    var layout = LAYOUTS[model.pattern] || LAYOUTS['four-panel'];
    var side = model.pattern === 'leadlight-sidelights';
    var finish = opts.hardware || finishFor(model);
    var entrance = model.cat !== 'interior';
    // Real aspect from defaultSize [h, w] mm: leaf height stays 2040 units, width follows the ratio.
    var ds = model.defaultSize, W = DW, H = DH, inner, doorX = 0, mullions = null, body = '';
    if (ds && ds[0] > 0 && ds[1] > 0 && !(model.pattern === 'leadlight-sidelights' && ds[1] > 1300)) W = Math.round((ds[1] * DH) / ds[0]);
    if (side) {
      inner = SLW * 2 + W + 2 * (JF + 2 * GAP);
      doorX = SLW + 2 * GAP + JF;
      mullions = [SLW + GAP, doorX + W + GAP];
    } else inner = W;
    var res = layout(C, model, W, H);
    body += jamb(C, inner, H, mullions);
    if (side) {
      var sl = sidelight(C, SLW, H);
      body += '<g>' + sl + leafFinish(p, SLW, H) + '</g>';
      body += '<g transform="translate(' + (inner - SLW) + ' 0)">' + sidelight(C, SLW, H) + leafFinish(p, SLW, H) + '</g>';
    }
    var hw = hinges(C, finish, 0) + (res.ownHardware ? '' : hardware(C, W, finish, entrance, res.handleY));
    if (res.mirror) hw = '<g transform="matrix(-1 0 0 1 ' + W + ' 0)">' + hw + '</g>';
    body += '<g transform="translate(' + doorX + ' 0)">' + res.svg + leafFinish(p, W, H) + hw + '</g>';
    var VW = inner + 2 * (GAP + JF + PAD), VH = PAD + JF + GAP + H + FLOOR;
    var ox = PAD + JF + GAP, oy = PAD + JF + GAP;
    var floor = '<ellipse cx="' + f(VW / 2) + '" cy="' + f(oy + H + 6) + '" rx="' + f(VW * 0.56) + '" ry="34" fill="url(#' + p + '-floor)"/>';
    var vars = '--tb:var(--door-tb,' + timber.base + ');--tl:var(--door-tl,' + timber.light + ');--td:var(--door-td,' + timber.dark + ');' +
      '--tg:var(--door-tg,' + tp.g + ');--tp:var(--door-tp,' + tp.p + ');--tk:var(--door-tk,' + tp.k + ')';
    var size = opts.width ? ' width="' + opts.width + '" height="' + Math.round((opts.width * VH) / VW) + '"' : '';
    var label = opts.label != null ? opts.label : 'Illustration of the ' + (model.name || model.code) + ' door (' + model.code + ') in ' + timber.name;
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" class="rda-door" viewBox="0 0 ' + VW + ' ' + VH + '"' + size + ' role="img" aria-label="' + esc(label) + '" style="' + vars + '" data-code="' + esc(model.code) + '">' +
      '<defs>' + defs(p) + C.defs.join('') + '</defs>' + floor +
      '<g transform="translate(' + ox + ' ' + oy + ')">' + body + '</g></svg>';
    var X = function (lx) { return (ox + doorX + lx) / VW; }, Y = function (ly) { return (oy + ly) / VH; };
    var anchors = {
      glass: { x: X(res.a.glass[0]), y: Y(res.a.glass[1]) },
      grain: { x: X(res.a.grain[0]), y: Y(res.a.grain[1]) },
      handle: res.a.handle ? { x: X(res.a.handle[0]), y: Y(res.a.handle[1]) } : { x: X(res.mirror ? 64 + 70 : W - 64 - 70), y: Y(1010) }
    };
    return { svg: svg, ratio: VW / VH, anchors: anchors, glass: res.glass, label: res.label, handleLabel: res.handleLabel, viewBox: [VW, VH] };
  }

  RDA.renderDoor = function (model, opts) {
    var b = build(model, opts);
    if (opts && opts.as === 'element') {
      var t = document.createElement('template');
      t.innerHTML = b.svg.trim();
      return t.content.firstChild;
    }
    return b.svg;
  };
  /* Extra info for layout: aspect ratio (w/h) and callout anchor points (0..1 of the SVG box). */
  RDA.doorInfo = function (model) {
    var b = build(model, { idPrefix: 'info' });
    return { ratio: b.ratio, anchors: b.anchors, glass: b.glass, label: b.label, handleLabel: b.handleLabel };
  };

  /* ═════════════════════════ COLLECTION SECTION ═════════════════════════ */
  var INFO_CACHE = {};
  var baseDoorInfo = RDA.doorInfo;
  RDA.doorInfo = function (model) {
    var k = typeof model === 'string' ? model : model.code;
    return INFO_CACHE[k] || (INFO_CACHE[k] = baseDoorInfo(model));
  };

  var WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen',
    'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
  function word(n) { return WORDS[n] || String(n); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function catLabel(id) {
    var c = (RDA.categories || []).filter(function (x) { return x.id === id; })[0];
    return c ? c.label : id;
  }
  function glassText(g) {
    return g === 'lead' ? ['Leadlight glass', 'Amber and clear came work'] :
      g === 'clear' ? ['Translucent glass', 'One full-length pane'] :
      g === 'frost' ? ['Glass lites', 'Set in timber glazing beads'] :
      g === 'slats' ? ['Timber slats', 'Horizontal boards, shadow-grooved'] :
      ['Raised panels', 'Bevelled and fielded timber'];
  }

  function initCollection() {
    var root = document.getElementById('collection');
    if (!root || !RDA.doors || !RDA.doors.length) return;
    var E = esc;
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
    if (hasGsap) gsap.registerPlugin(ScrollTrigger);

    var HERO_CODES = ['RDA HPK', 'RDA 1LG', 'RDA VW', 'RDA 4W', 'RDA 5V', 'RDA 7H'];
    var state = { cat: 'all', timber: null, list: RDA.doors.slice(), active: 0, p: 0, mode: null };
    var current = RDA.doors.filter(function (d) { return !d.concept; }), concepts = RDA.doors.filter(function (d) { return d.concept; });
    var ordered = current.concat(concepts); // concepts always listed after the current range
    var total = current.length, nTimbers = (RDA.timbers || []).length;
    var tag = function (d) { return d.concept ? '<span class="rd-tag">New design</span>' : ''; };

    root.classList.add('rd-collection');

    var cats = [{ id: 'all', label: 'All' }].concat(RDA.categories || []);
    var swatch = function (t, cls) {
      return '<button type="button" class="' + cls + '" data-timber="' + E(t.id) + '" aria-pressed="false" title="' + E(t.name) + '">' +
        '<span class="rd-sw" style="--a:' + t.light + ';--b:' + t.base + ';--c:' + t.dark + ';background-image:url(assets/wood/' + t.id + '/swatch.webp)" aria-hidden="true"></span><span class="rd-sw-name">' + E(t.name) + '</span></button>';
    };

    root.innerHTML =
      '<div class="wrap rd-head">' +
        '<div class="section-head">' +
                    '<h2 class="title" id="rdTitle">' + word(total) + ' designs, each with a code.</h2>' +
          '<p class="lead">Premium entrance, entrance and interior doors, each available in ' + word(nTimbers).toLowerCase() + ' world-renowned timbers. Six signature doors glide past as you scroll; the full range follows. Open any door to look closer.' +
          (concepts.length ? ' Plus ' + word(concepts.length).toLowerCase() + ' concept' + (concepts.length === 1 ? '' : 's') + ' for the new range we are considering.' : '') + '</p>' +
        '</div>' +
        '<div class="rd-controls">' +
          '<div class="rd-filters" role="group" aria-label="Filter by category">' +
            cats.map(function (c) { return '<button type="button" class="rd-chip" data-cat="' + E(c.id) + '" aria-pressed="' + (c.id === 'all') + '">' + E(c.label) + '</button>'; }).join('') +
          '</div>' +
          '<div class="rd-timbers" role="group" aria-label="Timber">' +
            '<span class="rd-timbers-label" aria-hidden="true">Timber</span>' +
            '<button type="button" class="rd-swatch rd-asshown" data-timber="" aria-pressed="true" title="Each door in the timber shown on its product page"><span class="rd-sw rd-sw-mixed" aria-hidden="true"></span><span class="rd-sw-name">As shown</span></button>' +
            (RDA.timbers || []).map(function (t) { return swatch(t, 'rd-swatch'); }).join('') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="rd-show" id="rdShow">' +
        '<div class="rd-stage" id="rdStage">' +
          '<div class="rd-spot" aria-hidden="true"></div>' +
          '<div class="rd-track" id="rdTrack" aria-label="Door showcase"></div>' +
          '<div class="rd-callouts" id="rdCallouts" aria-hidden="true"></div>' +
          '<div class="rd-info" id="rdInfo">' +
            '<p class="rd-count"><span id="rdIdx">01</span><i></i><span id="rdTot">17</span></p>' +
            '<p class="rd-code" id="rdCode" aria-live="polite"></p>' +
            '<h3 class="rd-name" id="rdName"></h3>' +
            '<p class="rd-blurb" id="rdBlurb"></p>' +
            '<p class="rd-meta" id="rdMeta"></p>' +
            '<div class="rd-actions">' +
              '<button type="button" class="btn btn-copper rd-open" id="rdOpen">View details</button>' +
              '<button type="button" class="btn btn-ghost rd-cust" id="rdCust">Customise in 3D</button>' +
            '</div>' +
          '</div>' +
          '<div class="rd-nav">' +
            '<button type="button" class="rd-arrow" id="rdPrev" aria-label="Previous door"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>' +
            '<div class="rd-bar" aria-hidden="true"><i id="rdBar"></i></div>' +
            '<button type="button" class="rd-arrow" id="rdNext" aria-label="Next door"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="wrap rd-gridwrap">' +
        '<div class="rd-gridhead"><h3 class="rd-gridtitle">The full range</h3></div>' +
        '<ul class="rd-grid" id="rdGrid"></ul>' +
        '<div class="rd-concepts" id="rdConceptsWrap" hidden>' +
          '<div class="rd-gridhead rd-gridhead-c"><h3 class="rd-gridtitle">Concepts for a new range</h3></div>' +
          '<p class="rd-concepts-note">Designs Royal Doors is considering for an expanded range. Ask your reseller about availability.</p>' +
          '<ul class="rd-grid" id="rdGridC"></ul>' +
        '</div>' +
      '</div>' +
      '<dialog class="rd-dialog" id="rdDialog" aria-labelledby="rdDlgTitle" aria-describedby="rdDlgBlurb">' +
        '<div class="rd-dlg">' +
          '<button type="button" class="rd-dlg-close" id="rdDlgClose" aria-label="Close door details"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>' +
          '<div class="rd-dlg-stage">' +
            '<div class="rd-dlg-door" id="rdDlgDoor"></div>' +
            '<div class="rd-lens" id="rdLens" aria-hidden="true"><div class="rd-lens-in" id="rdLensIn"></div></div>' +
            '<div class="rd-zoom"><label for="rdZoom">Detail lens</label><input type="range" id="rdZoom" min="1.5" max="4" step="0.1" value="2.6" aria-valuetext="2.6 times"></div>' +
            '<p class="rd-hint" id="rdHint">Move across the door to inspect the grain and glass</p>' +
          '</div>' +
          '<div class="rd-dlg-body">' +
            '<p class="eyebrow" id="rdDlgCat"></p><span class="rd-tag rd-dlg-tag" id="rdDlgTag" hidden>New design</span>' +
            '<h2 class="rd-dlg-code" id="rdDlgTitle"></h2>' +
            '<p class="rd-dlg-name" id="rdDlgName"></p>' +
            '<p class="rd-dlg-blurb" id="rdDlgBlurb"></p>' +
            '<p class="rd-dlg-note" id="rdDlgNote" hidden>Our drawing of this design. Please confirm the exact design with your reseller.</p>' +
            '<div class="rd-dlg-timber"><p class="rd-dlg-label">Timber <span id="rdDlgTimberName"></span></p>' +
              '<div class="rd-dlg-swatches" role="group" aria-label="Choose a timber">' + (RDA.timbers || []).map(function (t) { return swatch(t, 'rd-swatch rd-swatch-sm'); }).join('') + '</div></div>' +
            '<dl class="rd-specs" id="rdSpecs"></dl>' +
            '<div class="rd-dlg-actions">' +
              '<button type="button" class="btn btn-copper" id="rdEnquire">Enquire about this door</button>' +
              '<button type="button" class="btn btn-ghost" id="rdDlgCust">Customise in 3D</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</dialog>';

    var $ = function (id) { return document.getElementById(id); };
    var show = $('rdShow'), stage = $('rdStage'), track = $('rdTrack'), callLayer = $('rdCallouts');
    var elIdx = $('rdIdx'), elTot = $('rdTot'), elCode = $('rdCode'), elName = $('rdName'), elBlurb = $('rdBlurb'), elMeta = $('rdMeta'), elBar = $('rdBar');
    var grid = $('rdGrid'), gridC = $('rdGridC'), conceptsWrap = $('rdConceptsWrap'), dialog = $('rdDialog');
    var items = [], geo = null, st = null, tween = null, lastActive = -1, railRaf = 0;

    function setPressed(sel, attr, val) {
      root.querySelectorAll(sel).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute(attr) === val)); });
    }
    setPressed('.rd-controls .rd-swatch', 'data-timber', '');
    var shownT = function (d) { return state.timber || (d && d.timber) || 'merbau'; };

    /* Doors on the page are painted once into bitmaps. Live SVG timber (feTurbulence grain) is re-run by the
       browser on every repaint, which made scrolling lag; a bitmap scrolls, scales and fades for free. */
    var RAS = { cache: {}, q: [], busy: false, wait: 0 };
    /* painting a door into a bitmap is one solid block of main-thread work, so it only happens while
       nothing scrolls (the page, or the showcase rail on phones) */
    var lastScrollT = 0, idle = window.requestIdleCallback || function (f) { return setTimeout(f, 16); };
    var noteScroll = function () { lastScrollT = performance.now(); };
    window.addEventListener('scroll', noteScroll, { passive: true });
    track.addEventListener('scroll', noteScroll, { passive: true });
    function whenStill(fn) {
      var left = 260 - (performance.now() - lastScrollT);
      if (left > 0) { setTimeout(function () { whenStill(fn); }, left); return; }
      fn();
    }
    function svgURL(str) { return URL.createObjectURL(new Blob([str], { type: 'image/svg+xml' })); }
    function doorImg(d, prefix, H) {
      var t = shownT(d), key = d.code + '|' + t + '|' + H;
      var str = RDA.renderDoor(d, { timber: t, idPrefix: prefix, label: '' });
      var vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(str) || [0, 1, 2];
      var wide = (+vb[1]) >= (+vb[2]) * 0.7 ? ' data-wide="1"' : '';
      var src = RAS.cache[key];
      if (!src) { src = svgURL(str); RAS.q.push({ key: key, str: str, H: H, w: +vb[1], h: +vb[2] }); }
      return '<img class="rda-door rd-ras" alt="" decoding="async" draggable="false" data-k="' + E(key) + '" data-code="' + E(d.code) + '" data-p="' + E(prefix) + '" data-h="' + H + '"' + wide + ' width="' + Math.round(vb[1]) + '" height="' + Math.round(vb[2]) + '" src="' + src + '">';
    }
    function pumpRas() {
      if (RAS.busy || RAS.wait) return;
      if (!RAS.q.length) return;
      if (performance.now() - lastScrollT < 260) { RAS.wait = 1; whenStill(function () { RAS.wait = 0; idle(pumpRas); }); return; }
      var job = RAS.q.shift(); if (!job) return;
      if (RAS.cache[job.key]) { swapRas(job.key); return pumpRas(); }
      RAS.busy = true;
      var done = function (url) {
        if (url) { RAS.cache[job.key] = url; swapRas(job.key); }
        RAS.busy = false;
        idle(pumpRas);
      };
      var im = new Image(), u = svgURL(job.str);
      im.onload = function () { whenStill(paint); };
      var paint = function () {
        try {
          var c = document.createElement('canvas'); c.height = job.H; c.width = Math.max(1, Math.round(job.H * job.w / job.h));
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          URL.revokeObjectURL(u);
          c.toBlob(function (b) { done(b ? URL.createObjectURL(b) : null); }, 'image/webp', 0.92);
        } catch (e) { done(u); } // canvas refused: keep the SVG image, still static
      };
      im.onerror = function () { URL.revokeObjectURL(u); done(null); };
      im.src = u;
    }
    function swapRas(key) {
      root.querySelectorAll('img.rd-ras').forEach(function (im) {
        if (im.getAttribute('data-k') !== key) return;
        var old = im.src; im.src = RAS.cache[key];
        if (old && old !== im.src && /^blob:/.test(old) && !isCached(old)) URL.revokeObjectURL(old);
      });
    }
    function repaintDoors() {
      root.querySelectorAll('img.rd-ras').forEach(function (im) {
        var d = doorByCode(im.getAttribute('data-code')); if (!d) return;
        var t = document.createElement('template'); t.innerHTML = doorImg(d, im.getAttribute('data-p'), +im.getAttribute('data-h'));
        var n = t.content.firstChild; im.setAttribute('data-k', n.getAttribute('data-k')); im.src = n.src;
      });
      pumpRas();
    }
    function isCached(u) { for (var k in RAS.cache) if (RAS.cache[k] === u) return true; return false; }
    function rasH(kind) { var dpr = Math.min(window.devicePixelRatio || 1, 2); return kind === 'show' ? Math.round(Math.min(1500, Math.max(900, innerHeight * 0.8 * dpr))) : Math.round(Math.min(900, Math.max(600, 420 * dpr))); }

    function pickMode() {
      var wide = window.matchMedia('(min-width: 900px)').matches;
      return hasGsap && wide && !reduced.matches ? 'pin' : 'rail';
    }

    /* ── build showcase items + grid for the current filter ── */
    function build() {
      if (st) { st.kill(true); st = null; }
      if (tween) { tween.kill(); tween = null; }
      state.mode = pickMode();
      show.classList.toggle('is-pin', state.mode === 'pin');
      show.classList.toggle('is-rail', state.mode === 'rail');
      // the pinned showcase glides through the current range only; concepts live in their own grid below
      state.all = ordered.filter(function (d) { return state.cat === 'all' || d.cat === state.cat; });
      state.list = state.all.filter(function (d) { return !d.concept; });
      // the full range lives in the grid below; the pinned showcase only glides through the signature doors
      if (state.cat === 'all') {
        var heroes = state.list.filter(function (d) { return HERO_CODES.indexOf(d.code) > -1; });
        if (heroes.length >= 4) state.list = heroes.sort(function (a, b) { return HERO_CODES.indexOf(a.code) - HERO_CODES.indexOf(b.code); });
      }
      if (!state.list.length) state.list = state.all.slice();
      var n = state.list.length;
      track.innerHTML = state.list.map(function (d, i) {
        return '<button type="button" class="rd-item" data-i="' + i + '" aria-label="' + E(d.code + ', ' + d.name) + '. Open details">' +
          '<span class="rd-item-in">' + doorImg(d, 'rds' + i + '-' + d.code.replace(/\W/g, ''), rasH('show')) + '</span></button>';
      }).join('');
      track.querySelectorAll('svg').forEach(function (s) { s.setAttribute('aria-hidden', 'true'); s.removeAttribute('role'); });
      items = Array.prototype.slice.call(track.children);
      elTot.textContent = pad2(n);
      state.active = 0; state.p = 0; lastActive = -1;
      var card = function (d) {
        var i = state.all.indexOf(d);
        return '<li><button type="button" class="rd-card' + (d.concept ? ' is-concept' : '') + '" data-i="' + i + '">' +
          '<span class="rd-card-door">' + doorImg(d, 'rdg' + i + '-' + d.code.replace(/\W/g, ''), rasH('card')) + '</span>' +
          tag(d) + '<span class="rd-card-code">' + E(d.code) + '</span><span class="rd-card-name">' + E(d.name) + '</span>' +
          '<span class="rd-card-cat">' + E(catLabel(d.cat)) + '</span></button></li>';
      };
      var cur = state.all.filter(function (d) { return !d.concept; }), con = state.all.filter(function (d) { return d.concept; });
      grid.innerHTML = cur.map(card).join('');
      gridC.innerHTML = con.map(card).join('');
      conceptsWrap.hidden = !con.length;
      [grid, gridC].forEach(function (g) { g.querySelectorAll('svg').forEach(function (s) { s.setAttribute('aria-hidden', 'true'); s.removeAttribute('role'); }); });
      measure();
      pumpRas();
      if (state.mode === 'pin') setupPin(); else setupRail();
      setActive(0, true);
      render();
      if (hasGsap) ScrollTrigger.refresh();
    }

    /* ── geometry for pin mode ── */
    function measure() {
      var n = state.list.length;
      var W = stage.clientWidth, H = stage.clientHeight;
      if (state.mode === 'pin') {
        var dh = Math.min(H * 0.74, 760), floor = H * 0.9, cx = W * 0.62, maxW = W * 0.3;
        var x = 0, xs = [], ws = [], hs = [];
        state.list.forEach(function (d, i) {
          var info = RDA.doorInfo(d), h = Math.min(dh, maxW / info.ratio), w = h * info.ratio;
          if (i) x += (ws[i - 1] + w) / 2 + dh * 0.16;
          xs.push(x); ws.push(w); hs.push(h);
          var it = items[i];
          it.style.width = w + 'px'; it.style.height = h + 'px';
          it.style.left = (cx - w / 2) + 'px'; it.style.top = (floor - h) + 'px';
        });
        geo = { xs: xs, ws: ws, hs: hs, cx: cx, floor: floor, W: W, H: H, n: n };
      } else {
        items.forEach(function (it, i) {
          var info = RDA.doorInfo(state.list[i]);
          var base = Math.min(window.innerWidth * 0.62, 300);
          it.style.height = it.style.left = it.style.top = '';
          it.style.width = Math.min(base * info.ratio / 0.453, window.innerWidth * 0.86) + 'px';
        });
        geo = null;
      }
    }

    function setupPin() {
      var n = state.list.length;
      state.p = 0;
      st = ScrollTrigger.create({
        trigger: show, start: 'top top', pin: stage, pinSpacing: true, anticipatePin: 1, refreshPriority: -1,
        end: function () { return '+=' + Math.max(1, n - 1) * window.innerHeight * 0.48; },
        snap: n > 1 ? { snapTo: 1 / (n - 1), duration: { min: 0.25, max: 0.7 }, delay: 0.08, ease: 'power2.inOut' } : false,
        onUpdate: function (self) {
          var target = self.progress * (n - 1);
          if (tween) tween.kill();
          tween = gsap.to(state, { p: target, duration: 0.65, ease: 'power3.out', onUpdate: render });
        }
      });
    }

    function setupRail() {
      track.scrollLeft = 0;
    }

    /* ── per-frame render (transform/opacity only) ── */
    function render() {
      var n = state.list.length;
      if (state.mode === 'pin' && geo) {
        var p = clamp(state.p, 0, n - 1), i0 = Math.floor(p), i1 = Math.min(n - 1, i0 + 1), t = p - i0;
        var X = geo.xs[i0] + (geo.xs[i1] - geo.xs[i0]) * t;
        var frac = Math.abs(p - Math.round(p)), cp = clamp(1 - frac / 0.2, 0, 1);
        cp = cp * cp * (3 - 2 * cp);
        var k = 0.92 + 0.42 * cp;
        for (var i = 0; i < n; i++) {
          var d = i - p, ad = Math.abs(d), it = items[i];
          var s = 1 - 0.3 * Math.min(ad, 1) - 0.12 * clamp(ad - 1, 0, 1.5);
          var o = ad <= 1 ? 1 - 0.58 * ad : Math.max(0, 0.42 - 0.24 * (ad - 1));
          o *= ad > 0.5 ? 1 - 0.45 * cp : 1;
          var tx = (geo.xs[i] - X) * k;
          if (o <= 0.01 || Math.abs(tx) > geo.W) { if (it.style.visibility !== 'hidden') { it.style.visibility = 'hidden'; it.style.opacity = '0'; it.style.transform = 'translate3d(' + (d < 0 ? -1 : 1) * geo.W + 'px,0,0) scale(.5)'; } continue; }
          if (it.style.visibility) it.style.visibility = '';
          it.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,0,0) scale(' + s.toFixed(4) + ')';
          it.style.opacity = o.toFixed(3);
          it.style.zIndex = String(100 - Math.round(ad * 10));
        }
        var a = Math.round(p);
        if (a !== state.active) setActive(a);
        // crisp re-raster of the settled door: drop the layer hint once it rests at full size
        for (var j = 0; j < n; j++) {
          var wc = (j === a && cp > 0.985) ? 'auto' : 'transform, opacity';
          if (items[j].style.willChange !== wc) items[j].style.willChange = wc;
        }
        callLayer.style.transform = 'translate3d(' + ((geo.xs[a] - X) * k).toFixed(1) + 'px,0,0)';
        drawCallouts(cp);
        elBar.style.transform = 'scaleX(' + (n > 1 ? (p / (n - 1)) : 1).toFixed(4) + ')';
      }
    }

    /* ── callouts ── */
    var callPaths = [], callLabels = [], callDots = [];
    function buildCallouts() {
      callLayer.innerHTML = '';
      callPaths = []; callLabels = []; callDots = [];
      if (state.mode !== 'pin' || !geo) return;
      var a = state.active, d = state.list[a], info = RDA.doorInfo(d);
      var w = geo.ws[a], h = geo.hs[a];
      callLayer.style.left = (geo.cx - w / 2) + 'px';
      callLayer.style.top = (geo.floor - h) + 'px';
      callLayer.style.width = w + 'px'; callLayer.style.height = h + 'px';
      var timber = RDA.timberById(shownT(d));
      var g = info.label || glassText(info.glass);
      var pts = [
        { k: 'glass', a: info.anchors.glass, t: g[0], s: g[1] },
        { k: 'grain', a: info.anchors.grain, t: 'Timber grain', s: 'Solid ' + timber.name },
        { k: 'handle', a: info.anchors.handle, t: info.handleLabel || 'Lock stile', s: 'Hardware shown for illustration' }
      ].map(function (q) { return { k: q.k, x: q.a.x * w, y: q.a.y * h, t: q.t, s: q.s }; });
      // labels sit on three rows to the right; lines leave the door at an angle, then run level
      var sorted = pts.slice().sort(function (p1, p2) { return p1.y - p2.y; });
      var rows = [0.2, 0.47, 0.74], lx = w + Math.min(84, geo.W * 0.055);
      sorted.forEach(function (q, i) { q.ly = h * rows[i]; });
      var svg = '<svg class="rd-call-svg" width="' + (lx + 10) + '" height="' + h + '" viewBox="0 0 ' + (lx + 10) + ' ' + h + '">';
      pts.forEach(function (q) {
        var ex = w + 22, mx = Math.max(q.x + 16, ex - Math.abs(q.ly - q.y) * 0.55);
        svg += '<path d="M' + f(q.x) + ' ' + f(q.y) + 'L' + f(mx) + ' ' + f(q.y) + 'L' + f(ex) + ' ' + f(q.ly) + 'L' + f(lx) + ' ' + f(q.ly) + '"/>';
      });
      svg += '</svg>';
      var html = svg;
      pts.forEach(function (q) {
        html += '<span class="rd-dot" style="left:' + f(q.x) + 'px;top:' + f(q.y) + 'px"></span>' +
          '<span class="rd-label" style="left:' + f(lx + 14) + 'px;top:' + f(q.ly) + 'px"><b>' + E(q.t) + '</b><span>' + E(q.s) + '</span></span>';
      });
      callLayer.innerHTML = html;
      callPaths = Array.prototype.slice.call(callLayer.querySelectorAll('path')).map(function (pth) {
        var L = pth.getTotalLength(); pth.style.strokeDasharray = L + ' ' + L; return { el: pth, L: L };
      });
      callLabels = Array.prototype.slice.call(callLayer.querySelectorAll('.rd-label'));
      callDots = Array.prototype.slice.call(callLayer.querySelectorAll('.rd-dot'));
      lastCp = -1;
    }
    var lastCp = -1;
    function drawCallouts(cp) {
      if (Math.abs(cp - lastCp) < 0.002) return;
      lastCp = cp;
      callPaths.forEach(function (q, i) {
        var c = clamp(cp * 1.25 - i * 0.12, 0, 1);
        q.el.style.strokeDashoffset = (q.L * (1 - c)).toFixed(1);
        var lab = callLabels[i], dot = callDots[i], lc = clamp((c - 0.6) / 0.4, 0, 1);
        lab.style.opacity = lc.toFixed(3);
        lab.style.transform = 'translate3d(' + ((1 - lc) * 14).toFixed(1) + 'px,-50%,0)';
        dot.style.opacity = c > 0 ? 1 : 0;
        dot.style.transform = 'translate(-50%,-50%) scale(' + (0.3 + 0.7 * clamp(c * 3, 0, 1)).toFixed(3) + ')';
      });
    }

    function metaHtml(d, t) {
      return (d.concept ? '<span class="rd-meta-new">New design</span>' : '') + '<span>' + E(catLabel(d.cat)) + '</span><span class="rd-meta-t">' + E(t.name) + '</span>';
    }
    /* ── active door text ── */
    function setActive(i, instant) {
      var n = state.list.length;
      i = clamp(i, 0, n - 1);
      state.active = i;
      if (i === lastActive) return;
      lastActive = i;
      var d = state.list[i], t = RDA.timberById(shownT(d));
      var apply = function () {
        elIdx.textContent = pad2(i + 1);
        elCode.textContent = d.code;
        elName.textContent = d.name;
        elBlurb.textContent = d.blurb;
        elMeta.innerHTML = metaHtml(d, t);
      };
      items.forEach(function (it, j) { it.classList.toggle('is-active', j === i); it.setAttribute('aria-current', j === i ? 'true' : 'false'); });
      if (instant || !hasGsap || reduced.matches) apply();
      else {
        gsap.killTweensOf([elCode, elName, elBlurb, elMeta]);
        apply();
        gsap.fromTo(elCode, { yPercent: 28, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'expo.out' });
        gsap.fromTo([elName, elBlurb, elMeta], { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', stagger: 0.05, delay: 0.05 });
      }
      if (state.mode === 'pin') buildCallouts();
      if (!instant) {
        $('rdPrev').disabled = i === 0;
        $('rdNext').disabled = i === n - 1;
      } else { $('rdPrev').disabled = i === 0; $('rdNext').disabled = n <= 1; }
    }

    /* ── navigation ── */
    function goTo(i) {
      var n = state.list.length;
      i = clamp(i, 0, n - 1);
      if (state.mode === 'pin' && st) {
        var y = st.start + (n > 1 ? (st.end - st.start) * (i / (n - 1)) : 0);
        window.scrollTo({ top: Math.round(y), behavior: reduced.matches ? 'auto' : 'smooth' });
      } else {
        var it = items[i];
        if (!it) return;
        var left = it.offsetLeft + it.offsetWidth / 2 - track.clientWidth / 2;
        track.scrollTo({ left: left, behavior: reduced.matches ? 'auto' : 'smooth' });
      }
    }
    $('rdPrev').addEventListener('click', function () { goTo(state.active - 1); });
    $('rdNext').addEventListener('click', function () { goTo(state.active + 1); });
    $('rdOpen').addEventListener('click', function (e) { openDialog(state.list[state.active], e.currentTarget); });
    $('rdCust').addEventListener('click', function () { customise(state.list[state.active].code, state.timber); });
    track.addEventListener('click', function (e) {
      var it = e.target.closest('.rd-item'); if (!it) return;
      var i = +it.getAttribute('data-i');
      if (i === state.active) openDialog(state.list[i], it); else goTo(i);
    });
    track.addEventListener('focusin', function (e) {
      var it = e.target.closest('.rd-item'); if (!it) return;
      var i = +it.getAttribute('data-i');
      if (i !== state.active) goTo(i);
    });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var i = clamp(state.active + (e.key === 'ArrowRight' ? 1 : -1), 0, state.list.length - 1);
        goTo(i);
        if (items[i]) items[i].focus({ preventScroll: true });
      }
    });
    [grid, gridC].forEach(function (g) {
      g.addEventListener('click', function (e) {
        var c = e.target.closest('.rd-card'); if (!c) return;
        openDialog(state.all[+c.getAttribute('data-i')], c);
      });
    });

    /* rail mode: active = nearest to centre; depth by distance (transform/opacity on inner only) */
    track.addEventListener('scroll', function () {
      if (state.mode !== 'rail' || railRaf) return;
      railRaf = requestAnimationFrame(railUpdate);
    }, { passive: true });
    function railUpdate() {
      railRaf = 0;
      if (state.mode !== 'rail') return;
      var mid = track.scrollLeft + track.clientWidth / 2, best = 0, bd = Infinity;
      // read every position first, then write: interleaving them recalculated styles once per door
      var ads = items.map(function (it) { return Math.abs((it.offsetLeft + it.offsetWidth / 2 - mid) / it.offsetWidth); });
      items.forEach(function (it, i) {
        var ad = ads[i];
        if (ad < bd) { bd = ad; best = i; }
        var inner = it.firstChild;
        if (!reduced.matches) {
          inner.style.transform = 'scale(' + (1 - 0.16 * Math.min(ad, 1)).toFixed(4) + ')';
          inner.style.opacity = (1 - 0.5 * Math.min(ad, 1)).toFixed(3);
        }
      });
      if (best !== state.active || lastActive === -1) setActive(best);
      var n = state.list.length;
      elBar.style.transform = 'scaleX(' + (n > 1 ? best / (n - 1) : 1) + ')';
    }

    /* ── filters + timber ── */
    root.querySelector('.rd-filters').addEventListener('click', function (e) {
      var b = e.target.closest('.rd-chip'); if (!b) return;
      var c = b.getAttribute('data-cat');
      if (c === state.cat) return;
      state.cat = c;
      setPressed('.rd-chip', 'data-cat', c);
      var go = function () {
        build();
        if (state.mode === 'rail') requestAnimationFrame(railUpdate);
        if (hasGsap && !reduced.matches) {
          // read each door's resting opacity before the tween zeroes it, or the doors stay invisible
          var ops = items.map(function (it) { return it.style.opacity || 1; });
          gsap.fromTo(track.children, { opacity: 0, y: 30 }, { opacity: function (i) { return ops[i]; }, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.03, clearProps: 'y' });
          gsap.fromTo([].slice.call(grid.children).concat([].slice.call(gridC.children)), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.02, clearProps: 'all' });
        }
      };
      go();
      // keep the showcase in view after the filter changes length
      var top = show.getBoundingClientRect().top;
      if (top < -10) show.scrollIntoView({ block: 'start' });
    });
    root.querySelector('.rd-controls .rd-timbers').addEventListener('click', function (e) {
      var b = e.target.closest('.rd-swatch'); if (!b) return;
      setTimber(b.getAttribute('data-timber') || null);
    });
    function setTimber(id) {
      state.timber = id;
      setPressed('.rd-controls .rd-swatch', 'data-timber', id || '');
      repaintDoors();
      if (id) RDA.applyDoorTimber(root, id);
      else ['--door-tb', '--door-tl', '--door-td', '--door-tg', '--door-tp', '--door-tk'].forEach(function (k) { root.style.removeProperty(k); });
      var d = state.list[state.active], t = RDA.timberById(shownT(d));
      if (d) elMeta.innerHTML = metaHtml(d, t);
      if (state.mode === 'pin') buildCallouts(), drawCallouts(1 - Math.min(1, Math.abs(state.p - Math.round(state.p)) / 0.2));
      if (hasGsap && !reduced.matches) {
        gsap.fromTo([track, grid, gridC], { opacity: 0.55 }, { opacity: 1, duration: 0.6, ease: 'power2.out' });
      }
    }

    /* ═══ detail dialog ═══ */
    var dlg = { model: null, timber: 'merbau', opener: null, zoom: 2.6, svg: null, lensSvg: null, raf: 0, pt: null };
    var dlgDoor = $('rdDlgDoor'), lens = $('rdLens'), lensIn = $('rdLensIn'), zoom = $('rdZoom');
    var dlgSw = dialog.querySelectorAll('.rd-dlg-swatches .rd-swatch');

    function renderDialogDoor() {
      var m = dlg.model;
      dlgDoor.innerHTML = RDA.renderDoor(m, { timber: dlg.timber, idPrefix: 'rdx-' + m.code.replace(/\W/g, '') });
      lensIn.innerHTML = RDA.renderDoor(m, { timber: dlg.timber, idPrefix: 'rdl-' + m.code.replace(/\W/g, ''), label: '' });
      dlg.svg = dlgDoor.firstChild; dlg.lensSvg = lensIn.firstChild;
      dlg.lensSvg.setAttribute('aria-hidden', 'true');
    }
    function setDialogTimber(id) {
      dlg.timber = id;
      RDA.applyDoorTimber(dialog, id);
      dlgSw.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-timber') === id)); });
      var t = RDA.timberById(id);
      $('rdDlgTimberName').textContent = t.name;
      if (dlg.svg) dlg.svg.setAttribute('aria-label', 'Illustration of the ' + dlg.model.name + ' door (' + dlg.model.code + ') in ' + t.name);
    }
    function openDialog(model, opener) {
      dlg.model = model; dlg.opener = opener || document.activeElement;
      $('rdDlgCat').textContent = catLabel(model.cat);
      $('rdDlgTag').hidden = !model.concept;
      $('rdDlgNote').hidden = !model.designTBC;
      $('rdDlgTitle').textContent = model.code;
      $('rdDlgName').textContent = model.name;
      $('rdDlgBlurb').textContent = model.blurb;
      var cfg = RDA.config || {};
      var specs = [
        ['Category', catLabel(model.cat)],
        ['Timber options', (RDA.timbers || []).map(function (t) { return t.name; }).join(', ')],
        ['Warranty', cfg.warrantyYears != null ? cfg.warrantyYears + ' year' + (cfg.warrantyYears === 1 ? '' : 's') : 'Ask your reseller'],
        ['Lead time', cfg.leadTime || 'Ask your reseller'],
        ['Sizes', model.sizes && model.sizes.length ? model.sizes.map(function (z) { return String(z).replace(/\s*mm\s*$/i, '').replace(/\s*[x×]\s*/gi, ' × ') + ' mm'; }) : 'Ask your reseller']
      ];
      $('rdSpecs').innerHTML = specs.map(function (s) {
        var v = Array.isArray(s[1]) ? s[1].map(function (x) { return '<span class="rd-size">' + E(x) + '</span>'; }).join('') : E(s[1]);
        return '<div><dt>' + E(s[0]) + '</dt><dd>' + v + '</dd></div>';
      }).join('');
      setDialogTimber(shownT(model));
      renderDialogDoor();
      lens.classList.remove('is-on');
      document.documentElement.classList.add('rd-lock');
      if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
      dialog.classList.add('is-open');
      $('rdDlgClose').focus();
      if (hasGsap && !reduced.matches) {
        gsap.fromTo(dialog, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: 'power2.out' });
        gsap.fromTo(dlgDoor, { x: -90, opacity: 0, rotationY: 0 }, { x: 0, opacity: 1, duration: 1.1, ease: 'expo.out', delay: 0.05 });
        gsap.fromTo(dialog.querySelectorAll('.rd-dlg-body > *'), { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.05, ease: 'power3.out', delay: 0.12 });
      }
    }
    function closeDialog(cb) {
      if (!dialog.open) { if (cb) cb(); return; }
      var done = function () {
        dialog.classList.remove('is-open');
        dialog.close();
        document.documentElement.classList.remove('rd-lock');
        if (cb) cb();
        else if (dlg.opener && document.contains(dlg.opener)) dlg.opener.focus({ preventScroll: true });
      };
      if (hasGsap && !reduced.matches) gsap.to(dialog, { opacity: 0, duration: 0.25, ease: 'power2.in', onComplete: done });
      else done();
    }
    $('rdDlgClose').addEventListener('click', function () { closeDialog(); });
    dialog.addEventListener('cancel', function (e) { e.preventDefault(); closeDialog(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) closeDialog(); });
    dialog.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeDialog(); return; }
      if (e.key !== 'Tab') return;
      var f = Array.prototype.filter.call(dialog.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'), function (x) { return !x.disabled && x.getClientRects().length > 0; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    dialog.querySelector('.rd-dlg-swatches').addEventListener('click', function (e) {
      var b = e.target.closest('.rd-swatch'); if (b) setDialogTimber(b.getAttribute('data-timber'));
    });

    /* lens */
    function lensAt(px, py) { // px,py in px relative to the door svg box
      if (!dlg.svg) return;
      var r = dlg.svg.getBoundingClientRect(), host = dlgDoor.getBoundingClientRect(), z = dlg.zoom, L = lens.offsetWidth || 180;
      dlg.lensSvg.style.width = (r.width * z) + 'px';
      dlg.lensSvg.style.height = (r.height * z) + 'px';
      var ox = r.left - host.left, oy = r.top - host.top;
      lens.style.transform = 'translate3d(' + (ox + px - L / 2).toFixed(1) + 'px,' + (oy + py - L / 2).toFixed(1) + 'px,0)';
      lensIn.style.transform = 'translate3d(' + (L / 2 - px * z).toFixed(1) + 'px,' + (L / 2 - py * z).toFixed(1) + 'px,0)';
    }
    function onMove(e) {
      if (!dlg.svg) return;
      var r = dlg.svg.getBoundingClientRect();
      dlg.pt = [clamp(e.clientX - r.left, 0, r.width), clamp(e.clientY - r.top, 0, r.height)];
      if (!dlg.raf) dlg.raf = requestAnimationFrame(function () { dlg.raf = 0; if (dlg.pt) lensAt(dlg.pt[0], dlg.pt[1]); });
      lens.classList.add('is-on');
    }
    dlgDoor.addEventListener('pointermove', onMove);
    dlgDoor.addEventListener('pointerdown', function (e) { onMove(e); if (e.pointerType !== 'mouse') dlgDoor.setPointerCapture(e.pointerId); });
    dlgDoor.addEventListener('pointerleave', function () { lens.classList.remove('is-on'); });
    dlgDoor.addEventListener('pointerup', function (e) { if (e.pointerType !== 'mouse') lens.classList.remove('is-on'); });
    zoom.addEventListener('input', function () {
      dlg.zoom = +zoom.value;
      zoom.setAttribute('aria-valuetext', dlg.zoom.toFixed(1) + ' times');
      var r = dlg.svg.getBoundingClientRect(), info = RDA.doorInfo(dlg.model);
      var pt = dlg.pt || [info.anchors.glass.x * r.width, info.anchors.glass.y * r.height];
      lensAt(pt[0], pt[1]); lens.classList.add('is-on');
    });
    zoom.addEventListener('blur', function () { lens.classList.remove('is-on'); });

    /* enquire + customise */
    $('rdEnquire').addEventListener('click', function () {
      var t = RDA.timberById(dlg.timber), m = dlg.model;
      closeDialog(function () {
        var mf = document.getElementById('modelField'), tp = document.getElementById('topic');
        if (mf) { mf.value = m.code + ' in ' + t.name; mf.dispatchEvent(new Event('input', { bubbles: true })); }
        if (tp) { tp.value = 'A door for my home'; tp.dispatchEvent(new Event('change', { bubbles: true })); }
        var c = document.getElementById('contact');
        if (c) c.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
        if (mf) setTimeout(function () { mf.focus({ preventScroll: true }); }, reduced.matches ? 0 : 900);
      });
    });
    function customise(code, timber) {
      window.dispatchEvent(new CustomEvent('rda:customise', { detail: { code: code, timber: timber } }));
    }
    $('rdDlgCust').addEventListener('click', function () {
      var code = dlg.model.code, t = dlg.timber;
      closeDialog(function () { customise(code, t); });
    });

    /* ── resize / mode changes ── */
    var rt = 0, lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        var w = window.innerWidth, m = pickMode();
        if (m !== state.mode) { build(); return; }
        if (w === lastW && state.mode === 'rail') return; // mobile URL-bar resizes
        lastW = w;
        measure();
        if (state.mode === 'pin') { buildCallouts(); lastCp = -1; render(); }
      }, 160);
    });
    if (reduced.addEventListener) reduced.addEventListener('change', build);

    build();
    if (state.mode === 'rail') requestAnimationFrame(railUpdate);
    window.addEventListener('load', function () { if (hasGsap) ScrollTrigger.refresh(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCollection);
  else initCollection();
})();
