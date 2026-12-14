/* Royal Doors Australia — shell behaviour (lead) */
(function () {
  'use strict';
  const C = RDA.config;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  // Once a reveal has finished, its end values (no offset, blur(0px)) are the element's natural look, so drop them:
  // a leftover filter or will-change keeps a compositor layer and a filter pass alive on every scrolled frame.
  const SETTLED = 'transform,filter,willChange';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function init() {
    if (window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);
      // Phones: the address bar showing/hiding resizes the viewport mid-swipe. Don't re-measure every trigger for that
      // (a refresh there is a long frame and can nudge pinned scenes). Native touch scrolling is left alone: no normalizeScroll.
      ScrollTrigger.config({ ignoreMobileResize: true });
    }
    $('#year').textContent = new Date().getFullYear();
    buildTimbers();
    buildFacts();
    buildResellers();
    buildContact();
    initNav();
    initForm();
    if (window.gsap && !reduce) animate();
    else document.querySelectorAll('.reveal').forEach(el => el.classList.remove('reveal'));
  }

  /* ── Timbers ───────────────────────────────── */
  function grainSVG(t, i) {
    const id = `tg${i}`;
    return `<svg viewBox="0 0 100 240" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <filter id="${id}" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.22 0.009" numOctaves="4" seed="${i * 7 + 3}"/>
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.9 0 0 0 -0.62"/>
        </filter>
        <filter id="${id}b" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="turbulence" baseFrequency="0.05 0.004" numOctaves="2" seed="${i * 3 + 11}"/>
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 .9  0 0 0 0 .78  1.2 0 0 0 -0.45"/>
        </filter>
        <linearGradient id="${id}s" x1="0" x2="1">
          <stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".35" stop-color="#fff" stop-opacity=".10"/>
          <stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/>
        </linearGradient>
      </defs>
      <rect width="100" height="240" fill="${t.base}"/>
      <rect width="100" height="240" fill="${t.light}" filter="url(#${id}b)" opacity=".5"/>
      <rect width="100" height="240" fill="${t.dark}" filter="url(#${id})"/>
      <rect width="100" height="240" fill="url(#${id}s)"/>
    </svg>`;
  }
  function buildTimbers() {
    $('#timberRail').innerHTML = RDA.timbers.map((t, i) => `
      <article class="timber reveal" tabindex="0" aria-label="${esc(t.name)}: ${esc(t.note)}">
        <img class="timber-scan" src="assets/wood/${t.id}/swatch.webp" alt="" loading="lazy" decoding="async" width="400" height="960" onerror="this.remove()">
        ${grainSVG(t, i)}
        <span class="timber-idx">${String(i + 1).padStart(2, '0')}</span>
        <div class="timber-info"><h3>${esc(t.name)}</h3><p>${esc(t.note)}</p></div>
      </article>`).join('');
  }

  /* ── Warranty & lead time: only facts from RDA's own terms ── */
  function buildFacts() {
    const yrs = C.yearsExperience; // shown only once RDA confirms it
    const rows = [
      ['Warranty', `${C.warrantyYears} year from the date of purchase, against defects in manufacture or material. Australia only, for the original purchaser.`],
      ['Lead time', `${esc(C.leadTime)} from the date of your purchase order.`],
      ['Timbers', RDA.timbers.map(t => t.name).join(', ') + '.'],
      ['Not covered', 'Natural variation in grain and colour, and damage from improper fitting, misuse or harsh chemicals.'],
      ['Buying', 'Through our four Sydney resellers, listed below.'],
    ];
    if (yrs) rows.unshift(['Experience', /^\d+\+?$/.test(String(yrs)) ? `${esc(yrs)} years in timber doors.` : `${esc(yrs)} in timber doors.`]);
    $('#facts').innerHTML = rows.map(([k, v]) => `<div class="fact reveal"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  }

  /* ── Resellers ─────────────────────────────── */
  function buildResellers() {
    $('#resellerGrid').innerHTML = RDA.resellers.map((r, i) => {
      const tel = r.phone.split('·')[0].replace(/[^\d+]/g, '');
      const map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(r.name + ' ' + r.address);
      return `<article class="reseller reveal">
        <h3>${esc(r.name)}</h3>
        <p>${esc(r.address)}</p>
        <p>${esc(r.phone)}</p>
        <div class="r-links"><a href="tel:${tel}">Call</a><a href="${map}" target="_blank" rel="noopener">Directions</a></div>
      </article>`;
    }).join('');
  }

  /* ── Contact ───────────────────────────────── */
  function buildContact() {
    $('#contactList').innerHTML = `
      <div><dt>Head office</dt><dd>${esc(C.address[0])}<br>${esc(C.address[1])}</dd></div>
      <div><dt>Speak to</dt><dd>${esc(C.contactName)}</dd></div>
      <div><dt>Phone</dt><dd><a href="${C.phoneHref}">${esc(C.phone)}</a></dd></div>
      <div><dt>Email</dt><dd><a href="mailto:${esc(C.email)}">${esc(C.email)}</a></dd></div>`;
    document.querySelectorAll('[data-enquiry]').forEach(a => a.addEventListener('click', () => {
      const sel = $('#topic'); if (sel) sel.value = a.dataset.enquiry;
    }));
  }

  function initForm() {
    const f = $('#enquiry'), note = $('#formNote');
    f.addEventListener('submit', e => {
      e.preventDefault();
      let ok = true;
      ['name', 'email'].forEach(n => {
        const el = f.elements[n];
        const bad = !el.value.trim() || (n === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
        el.classList.toggle('invalid', bad); el.setAttribute('aria-invalid', bad); if (bad) ok = false;
      });
      if (!ok) { note.textContent = 'Please add your name and a valid email.'; return; }
      const v = n => f.elements[n].value.trim();
      const body = `Name: ${v('name')}\nPhone: ${v('phone')}\nEmail: ${v('email')}\nEnquiry: ${v('topic')}\nModel: ${v('model')}\n\n${v('message')}`;
      window.location.href = `mailto:${C.email}?subject=${encodeURIComponent('Website enquiry: ' + v('topic'))}&body=${encodeURIComponent(body)}`;
      note.textContent = 'Opening your email app… If nothing happens, call us on ' + C.phone + '.';
    });
  }

  /* ── Nav ───────────────────────────────────── */
  function initNav() {
    const nav = $('#nav'), toggle = $('#navToggle'), links = $('#navLinks');
    let last = 0;
    addEventListener('scroll', () => {
      const y = scrollY;
      nav.classList.toggle('scrolled', y > 40);
      nav.classList.toggle('hide', y > last && y > 600 && !links.classList.contains('open'));
      last = y;
    }, { passive: true });
    const setOpen = open => {
      links.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', open);
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      document.body.style.overflow = open ? 'hidden' : '';
    };
    toggle.addEventListener('click', () => setOpen(!links.classList.contains('open')));
    links.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setOpen(false)));
    addEventListener('keydown', e => { if (e.key === 'Escape') setOpen(false); });
  }

  function initVideo(sel, src) {
    const v = $(sel); if (!v) return;
    v.addEventListener('loadeddata', () => { v.classList.add('ready'); v.play().catch(() => {}); }, { once: true });
    v.addEventListener('error', () => v.remove(), { once: true });
    v.src = src;
  }

  /* ── Motion ────────────────────────────────── */
  function animate() {
    const mm = gsap.matchMedia();

    // Hero intro (after loader): each word rises out of its mask, blur to sharp, then the line under it settles
    const heroWords = splitWords($('#heroQuote'));
    const intro = gsap.timeline({ paused: true });
    intro.fromTo(heroWords, { yPercent: 118, rotate: 3, opacity: 0, filter: 'blur(14px)', willChange: 'transform, filter' },
                 { yPercent: 0, rotate: 0, opacity: 1, filter: 'blur(0px)', duration: 1.7, stagger: .085, ease: 'expo.out', clearProps: SETTLED })
         .fromTo('.hero-fact', { opacity: 0, letterSpacing: '.7em', filter: 'blur(6px)' }, { opacity: 1, letterSpacing: '.28em', filter: 'blur(0px)', duration: 2, ease: 'power3.out', clearProps: 'filter' }, '-=1.1')
         .fromTo('.scroll-cue', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 1.2, ease: 'power2.out' }, '-=1.2');
    window.__rdaIntro = intro;

    kinetic(document);
    // sections that render later (collection, customiser) get the same treatment
    let pend = 0;
    new MutationObserver(() => { clearTimeout(pend); pend = setTimeout(() => { if (kinetic(document)) ScrollTrigger.refresh(); }, 120); })
      .observe(document.body, { childList: true, subtree: true });

    // Generic reveals
    ScrollTrigger.batch('.reveal', {
      start: 'top 88%', once: true,
      onEnter: els => gsap.to(els, { opacity: 1, y: 0, duration: .9, ease: 'power2.out', stagger: .05, overwrite: true }),
    });

    ScrollTrigger.sort();
  }

  /* ── Kinetic type ──────────────────────────── */
  function splitWords(el) {
    if (!el || el.dataset.kt) return [];
    el.dataset.kt = '1';
    if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    const words = [];
    const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(t => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(' ')); return; }
          const w = document.createElement('span'), i = document.createElement('span');
          w.className = 'kw'; w.setAttribute('aria-hidden', 'true'); i.className = 'kwi'; i.textContent = t;
          w.appendChild(i); frag.appendChild(w); words.push(i);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR' && !n.classList.contains('kw')) walk(n);
    });
    walk(el);
    return words;
  }
  const HEADINGS = 'main section h2, main section h3.rd-gridtitle, .cz-head h2, .rd-head h2';
  const LEADS = 'main section .lead, main section .section-lead, .rd-head p, .cz-lead';
  const LABELS = '.beat-label, .rd-tag-row, .facts dt';
  function kinetic(root) {
    let n = 0;
    root.querySelectorAll(HEADINGS).forEach(h => {
      if (h.dataset.kt || h.closest('.quote, .hero-copy, dialog')) return;
      const words = splitWords(h); if (!words.length) return; n++;
      gsap.set(words, { yPercent: 118, opacity: 0, filter: 'blur(10px)' });
      ScrollTrigger.create({ trigger: h, start: 'top 86%', once: true,
        onEnter: () => { gsap.set(words, { willChange: 'transform, filter' });
          gsap.to(words, { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1.35, stagger: .055, ease: 'expo.out', clearProps: SETTLED }); } });
    });
    root.querySelectorAll(LEADS).forEach(p => {
      if (p.dataset.kt || p.closest('.reveal, dialog')) return; p.dataset.kt = '1'; n++;
      gsap.set(p, { opacity: 0, y: 22, filter: 'blur(8px)' });
      ScrollTrigger.create({ trigger: p, start: 'top 90%', once: true,
        onEnter: () => gsap.to(p, { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.4, delay: .25, ease: 'power3.out', clearProps: SETTLED }) });
    });
    root.querySelectorAll(LABELS).forEach(l => {
      if (l.dataset.kt) return; l.dataset.kt = '1'; n++;
      const ls = getComputedStyle(l).letterSpacing, to = ls === 'normal' ? '0px' : ls;
      gsap.set(l, { opacity: 0, letterSpacing: '.6em' });
      ScrollTrigger.create({ trigger: l, start: 'top 92%', once: true,
        onEnter: () => gsap.to(l, { opacity: 1, letterSpacing: to, duration: 1.6, ease: 'power3.out', clearProps: 'letterSpacing' }) });
    });
    return n;
  }

  /* ── Boot ──────────────────────────────────── */
  function finishLoading() {
    const l = $('#loader');
    if (!l || l.classList.contains('done')) return;
    l.classList.add('done');
    if (window.__rdaIntro) window.__rdaIntro.play();
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  }
  // Web fonts (display=swap) that land after the loader has gone reflow the text; re-measure once then, so reveals and
  // pinned scenes fire where the words now are instead of jumping later.
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => {
    const l = $('#loader');
    if (l && l.classList.contains('done') && window.ScrollTrigger) ScrollTrigger.refresh();
  });
  document.addEventListener('DOMContentLoaded', init);
  addEventListener('load', () => setTimeout(finishLoading, 500));
  setTimeout(finishLoading, 3500);
})();
