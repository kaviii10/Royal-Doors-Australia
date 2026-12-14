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

  let manifest = null, seqs = {}, ranges = [], current = -1, target = 0, smooth = 0, lastDrawn = '';
  let W = 0, H = 0, DPR = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);

  function resize() {
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    lastDrawn = ''; layout(); draw(true);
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

  function load(src) {
    return new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  }
  const pad = n => String(n).padStart(4, '0');

  async function boot() {
    // all five beats are rendered; the storyboard fallback has been removed
    const get = async u => { try { const r = await fetch(u, { cache: 'no-cache' }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
    manifest = await get(FILM_DIR + '/manifest.json');
    document.documentElement.classList.toggle('has-film', !!manifest);
    if (!manifest) { film.classList.add('no-film'); return; }
    const step = mobile ? 2 : 1;
    for (const b of manifest.beats) seqs[b.id] = { meta: b, frames: new Array(b.frames).fill(null), step };
    // posters first, then frames beat by beat (coarse-to-fine so scrubbing works early)
    await Promise.all(manifest.beats.map(async b => { seqs[b.id].poster = await load(b.poster || b.pattern.replace('%04d', pad(1))); }));
    draw(true);
    for (const b of manifest.beats) {
      const s = seqs[b.id], n = b.frames;
      const order = [];
      for (let stride = 8; stride >= 1; stride = stride >> 1) for (let i = 0; i < n; i += stride * step) if (!order.includes(i)) order.push(i);
      let k = 0;
      const worker = async () => { while (k < order.length) { const i = order[k++]; s.frames[i] = await load(b.pattern.replace('%04d', pad(i + 1))); if (i === Math.round(smooth)) draw(true); } };
      await Promise.all([worker(), worker(), worker(), worker()]);
    }
  }

  function nearest(s, i) {
    if (s.frames[i]) return s.frames[i];
    for (let d = 1; d < s.frames.length; d++) { if (s.frames[i - d]) return s.frames[i - d]; if (s.frames[i + d]) return s.frames[i + d]; }
    return s.poster;
  }

  function cover(img) {
    const iw = img.naturalWidth, ih = img.naturalHeight, cw = canvas.width, ch = canvas.height;
    const s = Math.max(cw / iw, ch / ih), w = iw * s, h = ih * s;
    ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  }

  let state = { beat: 0, p: 0 };
  function compute() {
    const sy = scrollY;
    let bi = ranges.findIndex(r => sy < r.end + H * .5);
    if (bi < 0) bi = ranges.length - 1;
    const r = ranges[bi];
    const p = Math.min(1, Math.max(0, (sy - r.start) / (r.end - r.start)));
    state = { beat: bi, p };
    // film visibility: fade out after the last beat
    const last = ranges[ranges.length - 1];
    film.style.opacity = sy > last.end + H * .4 ? 0 : 1;
    // dip to black at beat boundaries (cut like film)
    const edge = bi === 0 ? Math.max(0, (p - .94) / .06) : Math.max(Math.max(0, 1 - p / .06), Math.max(0, (p - .94) / .06));
    veil.style.opacity = Math.min(1, edge);
    film.classList.toggle('letterbox', bi > 0);
    // quotes
    quoteEls.forEach(q => {
      const qb = BEATS.findIndex(b => b.id === q.dataset.beat), at = +q.dataset.at;
      const on = qb === bi && Math.abs(p - at) < (+q.dataset.w || (bi === 0 ? .16 : .3));
      if (on !== q.classList.contains('on')) { q.classList.toggle('on', on); q.classList.toggle('past', !on && (qb < bi || (qb === bi && p > at))); }
    });
    // hero copy fades as the camera starts walking
    if (hero) hero.style.setProperty('--hero-fade', bi === 0 ? Math.max(0, 1 - p * 4) : 0);
    // real footage for this beat?
    const b = BEATS[bi];
    if (b.videoReady) { if (vid.dataset.src !== b.video) { vid.src = b.video; vid.dataset.src = b.video; vid.play().catch(() => {}); } vid.classList.add('on'); }
    else vid.classList.remove('on');
  }

  function draw(force) {
    if (!manifest || !ranges.length) return;
    const r = ranges[state.beat], s = seqs[r.id];
    if (!s) return;
    const n = s.meta.frames;
    target = state.p * (n - 1);
    smooth += (target - smooth) * (reduce ? 1 : .18);
    if (Math.abs(target - smooth) < .01) smooth = target;
    const i = Math.max(0, Math.min(n - 1, Math.round(smooth / s.step) * s.step));
    const key = r.id + i;
    if (!force && key === lastDrawn) return;
    const img = nearest(s, i);
    if (img) { cover(img); lastDrawn = key; }
  }

  let lastBeat = -1;
  let lastY = -1, lastW = -1;
  function tick() {
    requestAnimationFrame(tick);
    const settled = Math.abs(target - smooth) < .01;
    if (scrollY === lastY && innerWidth === lastW && settled) return;
    lastY = scrollY; lastW = innerWidth;
    compute();
    if (state.beat !== lastBeat) { const r = ranges[state.beat]; const s = seqs[r.id]; if (s) smooth = state.p * (s.meta.frames - 1); lastBeat = state.beat; }
    draw(false);
  }

  // probe optional footage
  BEATS.forEach(b => { if (!b.video) return; const v = document.createElement('video'); v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = () => { b.videoReady = true; }; v.onerror = () => {}; v.src = b.video; });

  addEventListener('resize', () => { DPR = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2); resize(); });
  document.addEventListener('DOMContentLoaded', () => { resize(); boot(); requestAnimationFrame(tick); });
  addEventListener('load', () => { layout(); if (window.ScrollTrigger) ScrollTrigger.refresh(); });
})();
