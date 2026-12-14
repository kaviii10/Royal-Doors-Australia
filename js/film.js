/* Royal Doors Australia — scroll-scrubbed film player.
 * Plays pre-rendered Blender (Cycles) frame sequences listed in film/manifest.json on a fixed canvas,
 * driven by scroll, with one quote per beat as DOM text. Real footage in videos/ replaces a beat when present.
 */
(function () {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = matchMedia('(max-width: 860px)').matches;
  const C = window.RDA ? RDA.config : {};

  // Story beats: scroll length (vh) and the line(s) that appear over each.
  // ?film=<dir> previews another frame set (storyboards) without touching film/
  const FILM_DIR = (new URLSearchParams(location.search).get('film') || 'film').replace(/[^\w\-\/]/g, '');
  const BEATS = [
    // Act I — night, rain, a light left on. The hero line ("Every house keeps a door…") sits over the first frames.
    { id: 'approach', vh: mobile ? 300 : 400, quotes: [
      { at: .36, w: .1, text: 'Rain on the path. A light left on. Somebody is expected.' },
      { at: .58, w: .1, text: 'Before the warmth, before the welcome, there is a threshold.' },
      { at: .80, w: .09, text: 'Open locks, whoever knocks!', cite: 'Shakespeare, Macbeth' },
      { at: .95, w: .06, text: 'But every door begins far from any house.' } ] },
    // Act II — where it came from
    { id: 'timber', vh: mobile ? 170 : 210, label: 'The timber', quotes: [
      { at: .3, w: .17, text: 'It began as a tree, patient through a hundred winters,' },
      { at: .7, w: .17, text: 'that you might pass it in a single breath.', cap: 'Merbau · Red Oak · White Oak · Walnut · Knotty Alder · Okume · Eucalyptus' } ] },
    { id: 'making', vh: mobile ? 170 : 210, label: 'The making', quotes: [
      { at: .3, w: .17, text: 'Then came the hands, and the hands were in no hurry.' },
      { at: .7, w: .17, text: 'No hinge is hung but first a hand has measured twice.', cap: 'HPK · 1LG · VW · 4W · 3V · 5V · 6H · 7H · 4BH · 1L · and more, each with its own code' } ] },
    // Act III — the journey and the promise kept
    { id: 'girraween', vh: mobile ? 170 : 210, label: 'Girraween', quotes: [
      { at: .3, w: .17, text: 'Under the yard lights it was wrapped like something precious,' },
      { at: .7, w: .17, text: 'and sent into the night to find its house.', cap: 'Made to order in Girraween · allow ' + (C.leadTime || '8–12 weeks') } ] },
    { id: 'handover', vh: mobile ? 190 : 240, label: 'The handover', quotes: [
      { at: .25, w: .14, text: 'A handshake. A word given, and a word kept.' },
      { at: .55, w: .14, text: 'Here ends the road, and here the home begins.', cap: (window.RDA ? RDA.resellers.map(r => r.address.split(',').pop().trim().replace(/ NSW.*/, '')).join(' · ') : '') },
      { at: .85, w: .12, text: 'Royal Doors Australia. Twenty years of hands, one door at a time.' } ] },
  ];

  const film = document.getElementById('film');
  const story = document.getElementById('story');
  if (!film || !story) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'film-canvas';
  const ctx = canvas.getContext('2d', { alpha: false });
  const veil = document.createElement('div'); veil.className = 'film-veil';
  const bars = document.createElement('div'); bars.className = 'film-bars'; bars.innerHTML = '<i></i><i></i>';
  const vid = document.createElement('video'); vid.className = 'film-video'; vid.muted = true; vid.loop = true; vid.playsInline = true;
  film.append(canvas, vid, veil, bars);

  // Build the scroll blocks + quotes
  story.innerHTML = BEATS.map((b, i) => `
    <div class="beat" data-beat="${b.id}" style="height:${b.vh}vh">
      ${b.label ? `<p class="beat-label">${String(i).padStart(2, '0')} · ${b.label}</p>` : ''}
      ${b.quotes.map((q, j) => `
        <figure class="quote" data-at="${q.at}" data-w="${q.w || ''}" data-beat="${b.id}">
          <blockquote>${q.text.split(/\s+/).map((w, k) => `<span class="qw" style="--i:${k}"><span>${w}</span></span>`).join(' ')}</blockquote>
          ${q.cite ? `<figcaption class="cite">— ${q.cite}</figcaption>` : ''}
          ${q.cap ? `<figcaption class="cap">${q.cap}</figcaption>` : ''}
        </figure>`).join('')}
    </div>`).join('');
  const quoteEls = [...story.querySelectorAll('.quote')];
  const hero = document.getElementById('top');

  // Frame sets. A portrait phone only ever shows the centre ~45% of the 16:9 frame, so there we play film/m/:
  // centre crops (640x720, full source resolution) of every frame, at about the bytes of every other full frame.
  const FULL_W = 1280, CROP_W = 640;
  let manifest = null, ranges = [], target = 0, smooth = 0, lastKey = '', lastExact = false, lastImg = null, needsDraw = false;
  let W = 0, H = 0, DPR = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
  const sets = {};              // 'full' | 'crop' -> { crop, step, seqs: { [beatId]: { meta, blobs[], bmp[], poster } } }
  let active = null;            // the set being played
  const viewW = () => canvas.clientWidth || innerWidth, viewH = () => canvas.clientHeight || innerHeight;
  // the crop covers the canvas only while the visible slice of the 16:9 frame is no wider than the crop
  const cropCovers = () => viewW() / viewH() <= (CROP_W / 720) * .985;

  function resize() {
    W = viewW(); H = viewH();   // canvas is 100lvh tall (story.css): a phone's toolbar sliding in/out changes neither
    DPR = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
    const cw = Math.round(W * DPR), ch = Math.round(H * DPR);
    if (cw !== canvas.width || ch !== canvas.height) { canvas.width = cw; canvas.height = ch; lastKey = ''; }
    // rotated to landscape while playing the portrait crops: switch to the full frames (crops keep drawing, framed, until they arrive)
    if (active && active.crop && !cropCovers()) useSet('full');
    layout(); needsDraw = true;
  }

  // Scroll ranges: approach runs from the very top (hero) to the end of its block; others span their block.
  function layout() {
    const y = el => el.getBoundingClientRect().top + scrollY;
    ranges = BEATS.map((b, i) => {
      const el = story.querySelector(`[data-beat="${b.id}"]`);
      const start = i === 0 ? 0 : y(el) - H * .0;
      const end = y(el) + el.offsetHeight - H;
      return { id: b.id, start, end: Math.max(end, start + 1), beat: b };
    });
  }

  const pad = n => String(n).padStart(4, '0');
  const getBlob = async u => { try { const r = await fetch(u); return r.ok ? await r.blob() : null; } catch (e) { return null; } };
  // decode off the main thread, so drawImage never has to decode mid-scroll
  // (Safari/iOS decodes createImageBitmap on the main thread but img.decode() in the background, so it gets that)
  const webkit = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\/|Chromium|Android/.test(navigator.userAgent);
  const decode = window.createImageBitmap && !webkit
    ? b => createImageBitmap(b).catch(() => null)
    : b => new Promise(res => {
        const im = new Image(), u = URL.createObjectURL(b); im._u = u;
        const fail = () => { URL.revokeObjectURL(u); res(null); };
        if (im.decode) { im.src = u; im.decode().then(() => res(im), fail); }
        else { im.onload = () => res(im); im.onerror = fail; im.src = u; }
      });
  const release = im => { if (!im) return; if (im.close) im.close(); else if (im._u) URL.revokeObjectURL(im._u); };

  function makeSet(kind) {
    const crop = kind === 'crop', set = { kind, crop, step: crop ? 1 : (mobile ? 2 : 1), seqs: {}, token: {} };
    const path = p => crop ? p.replace(/^film\//, 'film/m/') : p;
    for (const b of manifest.beats) set.seqs[b.id] = { meta: b, pattern: path(b.pattern), posterSrc: path(b.poster || b.pattern.replace('%04d', pad(1))),
      blobs: new Array(b.frames).fill(null), bmp: new Array(b.frames).fill(null), pending: new Set(), poster: null, loaded: false };
    return set;
  }

  async function loadSet(set) {
    const live = () => active === set;
    // posters first, then frames beat by beat (current beat first; coarse-to-fine so scrubbing works early)
    await Promise.all(Object.values(set.seqs).map(async s => { const bl = await getBlob(s.posterSrc); s.poster = bl && await decode(bl); needsDraw = true; }));
    if (!live()) return;
    const ids = manifest.beats.map(b => b.id);
    for (;;) {
      const cur = ranges.length ? state.beat : 0;
      const todo = ids.map((id, i) => ({ id, i })).filter(o => !set.seqs[o.id].loaded);
      if (!todo.length || !live()) return;
      todo.sort((a, b) => ((a.i - cur + ids.length) % ids.length) - ((b.i - cur + ids.length) % ids.length));
      const s = set.seqs[todo[0].id], n = s.meta.frames, step = set.step;
      const order = [], seen = new Set();
      for (let stride = 8; stride >= 1; stride = stride >> 1) for (let i = 0; i < n; i += stride * step) if (!seen.has(i)) { seen.add(i); order.push(i); }
      let k = 0;
      const worker = async () => { while (k < order.length && live()) { const i = order[k++]; s.blobs[i] = await getBlob(s.pattern.replace('%04d', pad(i + 1))); pump(); } };
      await Promise.all([worker(), worker(), worker(), worker()]);
      s.loaded = true;
    }
  }

  function useSet(kind) {
    if (active && active.kind === kind) return;
    active = sets[kind] || (sets[kind] = makeSet(kind));
    lastKey = ''; needsDraw = true;
    loadSet(active);
  }

  // Decode window: a few frames behind and more ahead of the playhead (in the direction of travel) are kept as
  // decoded bitmaps; everything else stays compressed. at most ~35 bitmaps: ~130 MB at 1280x720, ~65 MB for the phone crops.
  const AHEAD = 12, BEHIND = 6, KEEP = 4, INFLIGHT = mobile ? 2 : 3;
  let inflight = 0, dir = 1, head = { beat: 0, i: 0 };
  function windowKeys(extra) {
    const out = [], set = active, ids = manifest.beats.map(b => b.id);
    const push = (bi, i) => { if (bi >= 0 && bi < ids.length) { const s = set.seqs[ids[bi]]; if (i >= 0 && i < s.meta.frames) out.push([s, i]); } };
    const s = set.seqs[ids[head.beat]], st = set.step, n = s.meta.frames;
    push(head.beat, head.i);
    for (let k = 1; k <= AHEAD + extra; k++) push(head.beat, head.i + dir * k * st);
    for (let k = 1; k <= BEHIND + extra; k++) push(head.beat, head.i - dir * k * st);
    // neighbouring beats' edge frames, for the cut through black
    for (let k = 0; k < 4; k++) { push(head.beat + 1, k * st); const pn = head.beat > 0 ? set.seqs[ids[head.beat - 1]].meta.frames : 0; push(head.beat - 1, pn - 1 - k * st); }
    return out;
  }
  function pump() {
    if (!active || !manifest) return;
    const want = windowKeys(0);
    for (const [s, i] of want) {
      if (inflight >= INFLIGHT) break;
      if (s.bmp[i] || s.pending.has(i) || !s.blobs[i]) continue;
      s.pending.add(i); inflight++;
      decode(s.blobs[i]).then(bm => {
        inflight--; s.pending.delete(i);
        if (s.bmp[i]) release(s.bmp[i]);
        s.bmp[i] = bm; needsDraw = true; pump();
      });
    }
    // evict outside a slightly larger window (no thrash when scrubbing back and forth)
    const keep = new Set(windowKeys(KEEP).map(([s, i]) => s.meta.id + ':' + i));
    for (const set of Object.values(sets)) for (const s of Object.values(set.seqs)) {
      // a set we switched away from is only kept until the active set can show something for that beat
      const spare = set !== active && !active.seqs[s.meta.id].poster;
      s.bmp.forEach((bm, i) => { if (bm && !spare && !(set === active && keep.has(s.meta.id + ':' + i))) { release(bm); s.bmp[i] = null; } });
      if (set !== active && !spare && s.poster) { release(s.poster); s.poster = null; }
    }
  }

  function nearestReady(s, i) {
    if (s.bmp[i]) return s.bmp[i];
    for (let d = 1; d < s.meta.frames; d++) { if (s.bmp[i - d]) return s.bmp[i - d]; if (s.bmp[i + d]) return s.bmp[i + d]; }
    return null;
  }

  // cover-fit, always framed as the full 16:9 frame: a centre crop lands exactly where its pixels sit in the full frame
  function cover(img, crop) {
    const iw = crop ? FULL_W : (img.naturalWidth || img.width), ih = crop ? 720 : (img.naturalHeight || img.height);
    const cw = canvas.width, ch = canvas.height;
    const s = Math.max(cw / iw, ch / ih), w = iw * s, h = ih * s, x = (cw - w) / 2, y = (ch - h) / 2;
    if (!crop) { ctx.drawImage(img, x, y, w, h); return; }
    const sw = (img.width / FULL_W) * w;
    if (sw < cw) { ctx.fillStyle = '#07050a'; ctx.fillRect(0, 0, cw, ch); }
    ctx.drawImage(img, (cw - sw) / 2, y, sw, h);
  }

  let state = { beat: 0, p: 0 };
  const styleCache = new Map();
  const setStyle = (el, prop, v) => { const k = el === film ? 'f' + prop : el === veil ? 'v' + prop : 'h' + prop; if (styleCache.get(k) === v) return; styleCache.set(k, v); if (prop[0] === '-') el.style.setProperty(prop, v); else el.style[prop] = v; };
  function compute() {
    const sy = scrollY;
    let bi = ranges.findIndex(r => sy < r.end + H * .5);
    if (bi < 0) bi = ranges.length - 1;
    const r = ranges[bi];
    const p = Math.min(1, Math.max(0, (sy - r.start) / (r.end - r.start)));
    state = { beat: bi, p };
    // film visibility: fade out after the last beat
    const last = ranges[ranges.length - 1];
    setStyle(film, 'opacity', sy > last.end + H * .4 ? '0' : '1');
    // dip to black at beat boundaries (cut like film)
    const edge = bi === 0 ? Math.max(0, (p - .94) / .06) : Math.max(Math.max(0, 1 - p / .06), Math.max(0, (p - .94) / .06));
    setStyle(veil, 'opacity', String(Math.round(Math.min(1, edge) * 1000) / 1000));
    film.classList.toggle('letterbox', bi > 0);
    // quotes
    quoteEls.forEach(q => {
      const qb = BEATS.findIndex(b => b.id === q.dataset.beat), at = +q.dataset.at;
      const on = qb === bi && Math.abs(p - at) < (+q.dataset.w || (bi === 0 ? .16 : .3));
      if (on !== q.classList.contains('on')) { q.classList.toggle('on', on); q.classList.toggle('past', !on && (qb < bi || (qb === bi && p > at))); }
    });
    // hero copy fades as the camera starts walking
    if (hero) setStyle(hero, '--hero-fade', String(bi === 0 ? Math.round(Math.max(0, 1 - p * 4) * 1000) / 1000 : 0));
    // real footage for this beat?
    const b = BEATS[bi];
    if (b.videoReady) { if (vid.dataset.src !== b.video) { vid.src = b.video; vid.dataset.src = b.video; vid.play().catch(() => {}); } vid.classList.add('on'); }
    else vid.classList.remove('on');
  }

  // smoothing: exponential approach with a fixed time constant, so it eases the same at 60 Hz, 120 Hz or a slow 30
  const TAU = .07;
  function draw(dt) {
    if (!manifest || !active || !ranges.length) return;
    const r = ranges[state.beat], s = active.seqs[r.id];
    if (!s) return;
    const n = s.meta.frames, st = active.step;
    const prevT = target;
    target = state.p * (n - 1);
    if (target !== prevT) dir = target > prevT ? 1 : -1;
    smooth += (target - smooth) * (reduce ? 1 : 1 - Math.exp(-dt / TAU));
    if (Math.abs(target - smooth) < .01) smooth = target;
    const i = Math.max(0, Math.min(n - 1, Math.round(smooth / st) * st));
    if (head.beat !== state.beat || head.i !== i) { head = { beat: state.beat, i }; pump(); }
    const key = r.id + i;
    if (key === lastKey && lastExact) return;
    let img = s.bmp[i], crop = active.crop, exact = !!img;
    if (!img) img = nearestReady(s, i) || s.poster;
    if (!img) { // nothing of the active set yet (just rotated): keep showing the other set
      for (const o of Object.values(sets)) if (o !== active) { const os = o.seqs[r.id]; const im = os.bmp[i] || nearestReady(os, i) || os.poster; if (im) { img = im; crop = o.crop; break; } }
    }
    if (!img) return;
    if (key === lastKey && img === lastImg) return;
    cover(img, crop); lastKey = key; lastExact = exact; lastImg = img;
  }

  async function boot() {
    const get = async u => { try { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
    manifest = await get(FILM_DIR + '/manifest.json');
    document.documentElement.classList.toggle('has-film', !!manifest);
    if (!manifest) { film.classList.add('no-film'); return; }
    useSet(mobile && FILM_DIR === 'film' && cropCovers() ? 'crop' : 'full');
  }

  let lastBeat = -1, lastY = -1, lastT = 0;
  function tick(t) {
    requestAnimationFrame(tick);
    const dt = lastT ? Math.min(.1, (t - lastT) / 1000) : 1 / 60;
    lastT = t;
    const settled = Math.abs(target - smooth) < .01;
    if (scrollY === lastY && settled && !needsDraw) { lastT = 0; return; }
    needsDraw = false;
    lastY = scrollY;
    compute();
    if (state.beat !== lastBeat && active) { const s = active.seqs[ranges[state.beat].id]; if (s) smooth = target = state.p * (s.meta.frames - 1); lastBeat = state.beat; }
    draw(dt);
  }

  // probe optional footage
  BEATS.forEach(b => { if (!b.video) return; const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => { b.videoReady = true; }; v.onerror = () => {}; v.src = b.video; });

  addEventListener('resize', resize);
  document.addEventListener('DOMContentLoaded', () => { resize(); boot(); requestAnimationFrame(tick); });
  addEventListener('load', () => { layout(); needsDraw = true; if (window.ScrollTrigger) ScrollTrigger.refresh(); });
})();
