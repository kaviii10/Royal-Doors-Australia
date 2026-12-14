/* Royal Doors Australia — trade range: doors, jambs, mouldings and hardware.
 * Sizes are in millimetres. Profile drawings are generated to scale from the sizes below.
 * Prices are deliberately not shown; every item asks for a quote through the enquiry form. */
(() => {
  const root = document.getElementById('range');
  if (!root) return;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- profile shapes (mm, x across, y down, base at y = t) ---------- */
  const P = {
    rect: (w, t) => `M0 0H${w}V${t}H0Z`,
    quad: (w, t) => `M0 ${t}V0A${w} ${t} 0 0 1 ${w} ${t}Z`,
    bevel: (w, t) => `M0 ${t}V${t * .3}L${w * .32} 0H${w}V${t}Z`,
    splay: (w, t) => `M0 ${t}V${t * .45}L${w * .78} 0H${w}V${t}Z`,
    pencil: (w, t) => { const r = Math.min(3, t / 4); return `M0 ${t}V${r}Q0 0 ${r} 0H${w - r}Q${w} 0 ${w} ${r}V${t}Z`; },
    bull: (w, t) => `M0 ${t}V${t * .55}Q0 0 ${t * 1.1} 0H${w}V${t}Z`,
    colonial: (w, t) => `M0 ${t}V${t * .62}C${w * .05} ${t * .3} ${w * .12} ${t * .55} ${w * .18} ${t * .36}S${w * .26} ${t * .05} ${w * .34} ${t * .18}C${w * .38} ${t * .25} ${w * .4} ${t * .02} ${w * .45} 0H${w}V${t}Z`,
    shadow: (w, t) => { const g = 6, x = w * .7; return `M0 0H${x}V${t * .45}H${x + g}V0H${w}V${t}H0Z`; },
    weather: (w, t) => `M0 0H${w}V${t * .3}H${w - 6}V${t * .7}H${w}V${t}H0Z`,
    chair: () => `M0 0H54V6H66V18H54V12H0Z`,
    lining: (w, t) => { const m = w / 2; return `M0 ${t * .25}H8V0H${m - 3}L${m} ${t * .35}L${m + 3} 0H${w}V${t}H8V${t * .75}H0Z`; },
    elephant: (w, t) => `M0 ${t}V${t * .3}Q0 0 ${w * .32} 0Q${w * .62} 0 ${w * .62} ${t * .42}Q${w * .66} ${t * .3} ${w * .8} ${t * .38}Q${w} ${t * .45} ${w * .9} ${t * .62}H${w}V${t}Z`,
    snail: (w, t) => `M0 ${t}C0 ${t * .2} ${w * .25} 0 ${w * .4} ${t * .25}C${w * .48} ${t * .4} ${w * .55} ${t * .1} ${w * .72} ${t * .2}C${w * .9} ${t * .3} ${w} ${t * .6} ${w} ${t}Z`,
    hippo: (w, t) => `M0 ${t}V${t * .65}C${w * .06} ${t * .1} ${w * .3} 0 ${w * .4} ${t * .3}C${w * .45} ${t * .45} ${w * .55} ${t * .3} ${w * .62} ${t * .45}C${w * .7} ${t * .6} ${w * .78} ${t * .4} ${w * .86} ${t * .62}C${w * .92} ${t * .75} ${w} ${t * .8} ${w} ${t}Z`,
    // double rebate jamb: 44 rebate at left, 25 at right, both `d` deep
    dr: (w, t, d = 12) => `M0 ${t}V${d}H44V0H${w - 25}V${d}H${w}V${t}Z`,
    sr: (w, t, d = 12) => `M0 ${t}V${d}H38V0H${w}V${t}Z`,
    sill: (w, t) => `M0 ${t}V${t * .35}L${w * .55} 0H${w}V${t}H${w * .82}V${t - 6}H${w * .76}V${t}H${w * .5}V${t - 6}H${w * .44}V${t}Z`,
  };

  /* ---------- the range ---------- */
  const len = m => `${m} m lengths`;
  const pk = n => `Packs of ${n}`;
  const R = [
    { id: 'doors', name: 'Internal doors', blurb: 'Primed and ready for paint, in standard and high heights. Hollow core for everyday rooms, semi-solid and solid blockboard where you want weight and quiet.', groups: [
      { name: 'Hollow core, 2040 high', note: 'Scratch-resistant white primed face, 4 mm skin, 30 mm side rails, 600 mm double lock blocks and a 50 mm bottom rail you can trim. Hinges and locks fit either side. Packs of 32.', kind: 'door', items: [
        { d: 'plain', n: 'Plain smooth', s: '620 / 720 / 770 / 820 wide', p: 'Also 870 / 920 wide' },
        { d: 'v4', n: '4 vertical line', s: '620 / 720 / 770 / 820 wide', p: 'Also 870 / 920 wide' },
        { d: 'hampton', n: 'Hampton', s: '620 / 720 / 770 / 820 wide', p: 'Also 870 / 920 wide' },
        { d: 'h4', n: 'H4', s: '620 / 720 / 770 / 820 wide', p: 'Also 870 / 920 wide' },
      ] },
      { name: 'Hollow core, 2340 high', note: '50 mm top and bottom rails. We suggest three hinges on a 2340 door. Standard widths in packs of 16 or 32, wide in packs of 32.', kind: 'door', items: [
        { d: 'plain', n: 'Plain smooth high', s: '620 / 720 / 770 / 820 wide', p: 'Also 870 / 920 wide, 1030 on request' },
        { d: 'v4', n: '4 vertical line high', s: '620 / 720 / 770 / 820 wide', p: 'Also 870 / 920 wide' },
        { d: 'hampton', n: 'Hampton high', s: '620 / 720 / 770 / 820 wide', p: 'Also 870 / 920 wide' },
        { d: 'h4', n: 'H4 high', s: '620 / 720 / 770 / 820 wide', p: 'Also 870 / 920 wide' },
      ] },
      { name: 'Semi-solid, 6 mm skin', note: 'Heavier and quieter than hollow core, same primed face. Packs of 32.', kind: 'door', items: [
        { d: 'plain', n: 'Plain smooth', s: '2040 high', p: '620 to 820 wide, also 870 / 920' },
        { d: 'plain', n: 'Plain smooth high', s: '2340 high', p: '620 to 820 wide, also 870 / 920' },
      ] },
      { name: 'Solid blockboard', note: 'Kiln-dried double-layer blockboard core of light finger-jointed falcata, a 5 mm moisture-resistant MDF face, baked-on anti-scratch primer and sealed edges. Suits pivot hanging.', kind: 'door', items: [
        { d: 'plain', n: 'Plain smooth', s: '2040 × 820 × 35', p: 'About 29 kg, packs of 28' },
        { d: 'plain', n: 'Plain smooth high', s: '2340 × 920 × 35 or 40', p: 'About 36 kg / 38 kg' },
        { d: 'plain', n: 'Plain smooth high, wide', s: '2340 × 1200 × 35 or 40', p: 'Packs of 28' },
        { d: 'plain', n: 'Plain smooth, 2700', s: '2700 × 1200 × 35 or 40', p: 'Packs of 10' },
        { d: 'half', n: 'Laundry half glass', s: '2340 high × 40', p: '720 / 820 / 870 / 920 wide, packs of 28' },
      ] },
      { name: 'Maple skin, solid core', note: 'Blockboard core with 5 mm moisture-resistant MDF and a maple veneer, 50 mm stiles with a 100 mm stile on the hinge side. All 2340 high, packs of 28.', kind: 'door', items: [
        { d: 'glass1', n: '1 glass high', s: '920 / 1020 / 1120 / 1200 wide', p: '40 thick' },
        { d: 'glass', n: 'Full glass high', s: '820 / 920 wide', p: '35 or 40 thick' },
        { d: 'blank', n: 'Maple skin blank', s: '920 / 1200 wide', p: '35 or 40 thick, horizontal grain, cut your own pattern' },
      ] },
      { name: 'Fast-fit door kits', note: 'Door hung in a 110 × 30 single-rebate frame with satin stainless hinges, 54 mm handle and 25 mm latch holes, striker and latch holes in the jamb. Fully assembled, left or right hand. Packs of 5 kits.', kind: 'door', items: [
        { d: 'plain', n: 'Plain smooth kit', s: '2040 × 720 / 820', p: '2 hinges' },
        { d: 'plain', n: 'Plain smooth kit, high', s: '2340 × 720 / 820', p: '3 hinges' },
        { d: 'v4g', n: 'V4 grooved kit', s: '2040 × 720 / 820', p: '6 mm grooves, 2 hinges' },
        { d: 'v4g', n: 'V4 grooved kit, high', s: '2340 × 720 / 820', p: '6 mm grooves, 3 hinges' },
      ] },
    ] },
    { id: 'jambs', name: 'Door jambs', blurb: 'Pre-cut sets that drop into the opening, laminated meranti for front entrances, and the plant-ons and sills that finish them.', groups: [
      { name: 'Jamb sets, primed pine', note: 'Finger-jointed plantation radiata, water-resistant primer, packed in sets with adjustable width. No chiselling.', kind: 'prof', items: [
        ...[[90, 36], [110, 24], [116, 24], [118, 24], [138, 20]].map(([w, n]) => ({ p: 'sr', w, t: 30, n: `${w} × 30 set`, s: 'Suits 2040 doors', x: pk(n) })),
        { p: 'rect', w: 110, t: 18, n: '110 × 18 loose-stop set', s: 'Suits 2040 doors', x: `${pk(30)}, 2.4 m` },
        ...[[90, 36], [110, 24], [116, 24], [118, 24], [125, 20], [138, 20], [163, 16]].map(([w, n]) => ({ p: 'sr', w, t: 30, n: `${w} × 30 set`, s: 'Suits 2340 doors', x: pk(n) })),
      ] },
      { name: 'Front entrance jambs, white meranti', note: 'Double-rebated jambs are laminated for straightness. Heads come in 1.28 m lengths, legs in 2.44 m and 2.73 m. Also available as a pre-fitted system: legs 2135, 2400 or 2700 long in 138, 163 and 185 widths, with 1280 heads sold separately, plus jamb and mullion assemblies in 138 and 185 wide.', kind: 'prof', items: [
        { p: 'sr', w: 119, t: 30, n: '119 × 30 single rebate', s: 'Notched head', x: `${pk(40)}, 2.44 m` },
        { p: 'sr', w: 138, t: 30, n: '138 × 30 single rebate', s: 'Notched head', x: `${pk(36)}, 2.44 m` },
        { p: 'dr', w: 138, t: 30, n: '138 × 30 double rebate', s: 'Notched head', x: 'Packs of 60 at 1.28 m, 48 at 2.44 m' },
        { p: 'dr', w: 138, t: 40, n: '138 × 40 double rebate', s: 'Notched both ends, 3-piece laminated', x: 'Packs of 60 at 1.28 m, 45 at 2.44 m' },
        { p: 'dr', w: 163, t: 30, n: '163 × 30 double rebate', s: 'Notched both ends, 3-piece laminated', x: 'Packs of 60 at 1.28 m and 2.44 m' },
        { p: 'dr', w: 138, t: 40, n: '138 × 40 double rebate', s: 'Un-notched, 3-piece laminated', x: `${pk(35)}, 2.73 m` },
        { p: 'dr', w: 185, t: 40, n: '185 × 40 double rebate', s: 'Un-notched, 4-piece laminated', x: 'Packs of 60 at 1.28 m, 24 at 2.44 m and 2.73 m' },
        { p: 'rect', w: 69, t: 12, n: '69 × 12 plant-on', s: 'Pairs with a jamb to make a mullion', x: `${pk(50)}, 2.44 m` },
        { p: 'rect', w: 116, t: 12, n: '116 × 12 plant-on', s: 'Pairs with a jamb to make a mullion', x: `${pk(50)}, 2.44 m` },
        { p: 'sill', w: 160, t: 30, n: '160 × 30 hardwood sill', s: 'For front entrances', x: `${pk(60)}, 2.44 m` },
      ] },
    ] },
    { id: 'arch', name: 'Architraves and skirtings', blurb: 'Finger-jointed radiata, white primed all round, in the standard profiles. More profiles on request.', groups: [
      { name: 'Architraves', note: 'For inside the house. 5.4 m lengths.', kind: 'prof', items: [
        { p: 'bevel', w: 42, t: 18, n: '42 × 18 edge bevel', s: 'Profile AS 3.4', x: pk(272) },
        { p: 'pencil', w: 42, t: 18, n: '42 × 18 pencil round', s: 'Profile AS 7.4', x: pk(272) },
        { p: 'colonial', w: 66, t: 18, n: '66 × 18 colonial', s: 'Profile AS 2.3', x: pk(176) },
        { p: 'bull', w: 66, t: 18, n: '66 × 18 bullnose', s: 'Profile AS 3.3', x: pk(176) },
        { p: 'shadow', w: 66, t: 18, n: '66 × 18 shadow line', s: 'Single groove', x: pk(176) },
        { p: 'splay', w: 66, t: 18, n: '66 × 18 half splay', s: 'Profile AS 5.3, also exterior grade', x: pk(176) },
        { p: 'pencil', w: 66, t: 18, n: '66 × 18 pencil round', s: 'Profile AS 7.3, also exterior grade', x: pk(176) },
        { p: 'bevel', w: 66, t: 18, n: '66 × 18 edge bevel', s: 'Profile AS 3.2, also exterior grade', x: pk(176) },
      ] },
      { name: 'Skirtings', note: 'For inside the house. 5.4 m lengths.', kind: 'prof', items: [
        { p: 'colonial', w: 90, t: 18, n: '90 × 18 colonial', s: 'Profile AS 2.2', x: pk(128) },
        { p: 'splay', w: 90, t: 18, n: '90 × 18 half splay', s: 'Profile AS 5.2', x: pk(128) },
        { p: 'bull', w: 90, t: 18, n: '90 × 18 bullnose', s: 'Profile AS 1.2', x: pk(128) },
        { p: 'pencil', w: 90, t: 18, n: '90 × 18 pencil round', s: 'Profile AS 7.2', x: pk(128) },
        { p: 'bevel', w: 90, t: 18, n: '90 × 18 edge bevel', s: 'Profile AS 3.2', x: pk(128) },
        { p: 'shadow', w: 90, t: 18, n: '90 × 18 shadow line', s: 'Single groove', x: pk(128) },
        { p: 'colonial', w: 138, t: 18, n: '138 × 18 colonial', s: 'Profile AS 2.1', x: pk(80) },
        { p: 'splay', w: 138, t: 18, n: '138 × 18 half splay', s: 'Profile AS 5.1', x: pk(80) },
        { p: 'pencil', w: 138, t: 18, n: '138 × 18 pencil round', s: 'Profile AS 7.1', x: pk(80) },
        { p: 'shadow', w: 138, t: 18, n: '138 × 18 shadow line', s: 'Single groove', x: pk(80) },
      ] },
    ] },
    { id: 'wains', name: 'Wainscoting', blurb: 'Panel moulds, rails and lining boards to build a wainscot wall in the classic, Hampton or traditional panelled style. Finger-jointed pine, white primed, for inside.', groups: [
      { name: 'Mouldings and boards', kind: 'prof', fit: true, items: [
        { p: 'elephant', w: 30, t: 30, n: '30 × 30 dado mould', s: 'Caps the top of the panelling', x: `${pk(25)}, 2.7 m` },
        { p: 'snail', w: 24, t: 15, n: '24 × 15 bolection mould', s: 'Frames each panel', x: `${pk(25)}, 2.7 m` },
        { p: 'hippo', w: 35, t: 15, n: '35 × 15 wainscot mould', s: 'Panel mould', x: `${pk(25)}, 2.7 m` },
        { p: 'rect', w: 66, t: 11, n: '66 × 11 dressed board', s: 'For rails and frames', x: `${pk(286)}, 5.4 m` },
        { p: 'rect', w: 90, t: 11, n: '90 × 11 dressed board', s: 'For rails and frames', x: `${pk(208)}, 5.4 m` },
        { p: 'chair', w: 66, t: 18, n: '66 × 18 chair and shelf rail', s: 'With a 12 mm lip', x: `${pk(32)}, 5.4 m` },
        { p: 'lining', w: 140, t: 9, n: '140 × 9 lining board', s: '6 mm groove between 63.5 mm faces', x: `${pk(120)}, 5.4 m` },
      ] },
      { name: 'Meranti beads', note: 'For glazing and door panels. 2.44 m lengths.', kind: 'prof', items: [
        { p: 'snail', w: 24, t: 15, nodim: true, n: 'Bolection mould', s: 'Meranti, sizes on request', x: pk(50) },
        { p: 'rect', w: 8, t: 10, n: '8 × 10 door bead', s: 'Meranti', x: pk(100) },
        { p: 'quad', w: 11, t: 11, n: '11 × 11 door bead', s: 'Meranti', x: pk(100) },
        { p: 'bevel', w: 14, t: 10, n: '14 × 10 glazing bead', s: 'Meranti', x: pk(100) },
      ] },
    ] },
    { id: 'ext', name: 'Exterior pine', blurb: 'H3 LOSP-treated radiata for eaves, fascias, trims and jambs outside. Finger-jointed, kiln dried, grey waterproof primer, and both faces usable. 5.4 m lengths unless noted.', groups: [
      { name: 'Eaves and trims', kind: 'prof', items: [
        { p: 'quad', w: 18, t: 18, n: '18 × 18 quad', s: 'Eaves', x: pk(480) },
        { p: 'rect', w: 18, t: 18, n: '18 × 18 dressed', s: 'Eaves', x: pk(480) },
        { p: 'rect', w: 31, t: 18, n: '31 × 18 dressed', s: 'Eaves', x: pk(368) },
        { p: 'splay', w: 66, t: 18, n: '66 × 18 half splay', s: 'Profile AS 5.3', x: pk(176) },
        { p: 'pencil', w: 66, t: 18, n: '66 × 18 pencil round', s: 'Profile AS 7.3', x: pk(176) },
        { p: 'bevel', w: 66, t: 18, n: '66 × 18 edge bevel', s: 'Profile AS 3.2', x: pk(176) },
        { p: 'weather', w: 42, t: 18, n: '42 × 18 weather strip', s: 'Dressed', x: `${pk(272)}, 3.0 m` },
        { p: 'rect', w: 69, t: 12, n: '69 × 12 door plant-on', s: 'Pairs with a jamb for a mullion', x: pk(50) },
      ] },
      { name: 'Dressed and pencil-edged boards', kind: 'prof', items: [
        { p: 'rect', w: 138, t: 18, n: '138 × 18 dressed', s: 'Dressed all round', x: pk(80) },
        { p: 'rect', w: 185, t: 18, n: '185 × 18 dressed', s: 'Dressed all round', x: pk(64) },
        { p: 'rect', w: 235, t: 18, n: '235 × 18 dressed', s: 'Dressed all round', x: pk(32) },
        { p: 'rect', w: 285, t: 18, n: '285 × 18 dressed', s: 'Dressed all round', x: pk(32) },
        { p: 'pencil', w: 42, t: 18, n: '42 × 18 pencil edge', s: 'Pencil-edged', x: pk(272) },
        { p: 'pencil', w: 66, t: 18, n: '66 × 18 pencil edge', s: 'Pencil-edged', x: pk(176) },
        { p: 'pencil', w: 90, t: 18, n: '90 × 18 pencil edge', s: 'Pencil-edged', x: pk(128) },
        { p: 'pencil', w: 110, t: 18, n: '110 × 18 pencil edge', s: 'Pencil-edged', x: pk(96) },
        { p: 'pencil', w: 116, t: 18, n: '116 × 18 pencil edge', s: 'Pencil-edged', x: pk(128) },
        { p: 'pencil', w: 185, t: 40, n: '185 × 40 pencil edge', s: '2.7 m or 3.0 m', x: pk(28) },
        { p: 'pencil', w: 235, t: 40, n: '235 × 40 pencil edge', s: '2.4 m or 3.0 m', x: pk(28) },
        { p: 'pencil', w: 285, t: 40, n: '285 × 40 pencil edge', s: '2.4 m or 3.0 m', x: pk(28) },
      ] },
      { name: 'Exterior door jambs', kind: 'prof', items: [
        { p: 'dr', w: 138, t: 40, n: '138 × 40 double rebate', s: 'Notched head, 2.4 m', x: 'Add the 69 × 12 plant-on for a mullion' },
        { p: 'dr', w: 163, t: 30, n: '163 × 30 double rebate set', s: 'Notched head', x: '2.4 m legs with 960 heads' },
        { p: 'dr', w: 185, t: 40, n: '185 × 40 double rebate', s: 'Un-notched', x: `${pk(28)}, 2.4 m` },
      ] },
    ] },
    { id: 'hinges', name: 'Hinges', blurb: 'Stainless steel, supplied with screws, in left and right hand. Lift-off hinges are made for bathroom doors; order the side to match the swing of the door.', groups: [
      { name: 'Hinges', kind: 'hinge', items: [
        { h: 'butt', w: 85, t: 65, n: '85 × 65 hinge', s: 'For hollow core and semi-solid doors', x: 'Satin, chrome, black or gun grey' },
        { h: 'lift', w: 85, t: 65, n: '85 × 65 lift-off hinge', s: 'For bathrooms', x: 'Satin, chrome, black or gun grey' },
        { h: 'butt', w: 100, t: 75, n: '100 × 75 hinge', s: 'For solid and maple doors, 304 stainless', x: 'Satin, black, gold or gun grey' },
        { h: 'lift', w: 100, t: 75, n: '100 × 75 lift-off hinge', s: 'For bathrooms on solid doors', x: 'Satin, black, gold or gun grey' },
      ] },
    ] },
  ];

  /* ---------- drawings ---------- */
  const DIM = 'class="rg-dim"';
  function profileSVG(it, scale) {
    const w = it.w, t = it.t, pad = 14, padL = 30, vw = w * scale, vh = t * scale;
    const d = (P[it.p] || P.rect)(w, t);
    const dims = it.nodim ? '' : `<line ${DIM} x1="0" y1="${vh + 9}" x2="${vw}" y2="${vh + 9}"/><text class="rg-num" x="${vw / 2}" y="${vh + 20}">${w}</text>
      <line ${DIM} x1="-8" y1="0" x2="-8" y2="${vh}"/><text class="rg-num rg-num-t" x="-11" y="${vh / 2 + 3}">${t}</text>`;
    return `<svg viewBox="${-padL} ${-pad} ${vw + pad + padL} ${vh + pad * 2 + 10}" width="${vw + pad + padL}" height="${vh + pad * 2 + 10}" role="img" aria-label="${esc(it.n)} profile">
      <g transform="scale(${scale})"><path class="rg-shape" d="${d}" vector-effect="non-scaling-stroke"/></g>
      ${dims}
    </svg>`;
  }
  function doorSVG(kind) {
    const W = 46, H = 108, x = 4, y = 4;
    let inner = '';
    if (kind === 'v4' || kind === 'v4g') inner = [1, 2, 3, 4].map(i => `<line x1="${x + i * W / 5}" y1="${y + 6}" x2="${x + i * W / 5}" y2="${y + H - 6}"/>`).join('');
    if (kind === 'h4') inner = [1, 2, 3, 4].map(i => `<line x1="${x + 6}" y1="${y + i * H / 5}" x2="${x + W - 6}" y2="${y + i * H / 5}"/>`).join('');
    if (kind === 'hampton') inner = `<rect x="${x + 7}" y="${y + 7}" width="${W - 14}" height="${H - 14}"/><rect x="${x + 10}" y="${y + 10}" width="${W - 20}" height="${H - 20}"/>`;
    if (kind === 'glass') inner = `<rect class="rg-glass" x="${x + 9}" y="${y + 10}" width="${W - 18}" height="${H - 20}"/>`;
    if (kind === 'glass1') inner = `<rect class="rg-glass" x="${x + W - 15}" y="${y + 10}" width="6" height="${H - 20}"/>` + [1, 2, 3, 4].map(i => `<line x1="${x + 5}" y1="${y + i * H / 5}" x2="${x + W - 18}" y2="${y + i * H / 5}"/>`).join('');
    if (kind === 'half') inner = `<rect class="rg-glass" x="${x + 9}" y="${y + 9}" width="${W - 18}" height="${H * .36}"/>`;
    if (kind === 'blank') inner = [1, 2, 3, 4, 5, 6, 7, 8].map(i => `<line class="rg-grain" x1="${x + 3}" y1="${y + i * H / 9}" x2="${x + W - 3}" y2="${y + i * H / 9 + 1.5}"/>`).join('');
    const knob = kind === 'blank' ? '' : `<circle class="rg-knob" cx="${x + W - 6}" cy="${y + H * .52}" r="1.8"/>`;
    return `<svg viewBox="0 0 ${W + 8} ${H + 8}" width="${(W + 8) * 1.2}" height="${(H + 8) * 1.2}" aria-hidden="true"><g class="rg-door"><rect x="${x}" y="${y}" width="${W}" height="${H}"/>${inner}</g>${knob}</svg>`;
  }
  function hingeSVG(it) {
    const s = 1.15, w = it.w * s, t = it.t * s, k = 7;
    const leaf = (y0) => `<rect x="0" y="${y0}" width="${w}" height="${t / 2 - k / 2}" rx="2"/>` +
      [w * .12, w * .5, w * .88].map((cx, i) => `<circle class="rg-hole" cx="${cx}" cy="${y0 + (t / 2 - k / 2) / 2 + (i === 1 ? -3 : 3) * (y0 ? -1 : 1)}" r="3.4"/>`).join('');
    const knuckles = it.h === 'lift'
      ? `<rect x="0" y="${t / 2 - k / 2}" width="${w / 2 - 1}" height="${k}"/><rect x="${w / 2 + 1}" y="${t / 2 - k / 2}" width="${w / 2 - 1}" height="${k}"/>`
      : [0, 1, 2, 3, 4].map(i => `<rect x="${i * w / 5 + .6}" y="${t / 2 - k / 2}" width="${w / 5 - 1.2}" height="${k}"/>`).join('');
    return `<svg viewBox="-10 -6 ${w + 20} ${t + 24}" width="${w + 20}" height="${t + 24}" aria-hidden="true"><g class="rg-hinge">${leaf(0)}${leaf(t / 2 + k / 2)}${knuckles}</g>
      <line ${DIM} x1="0" y1="${t + 8}" x2="${w}" y2="${t + 8}"/><text class="rg-num" x="${w / 2}" y="${t + 17}">${it.w}</text></svg>`;
  }

  /* ---------- render ---------- */
  const card = (it, g, scale) => {
    const art = g.kind === 'door' ? doorSVG(it.d) : g.kind === 'hinge' ? hingeSVG(it) : profileSVG(it, scale);
    const size = g.kind === 'door' ? it.s : it.s;
    const extra = g.kind === 'door' ? it.p : it.x;
    const ask = `${it.n}${g.kind === 'door' ? ' (' + g.name + ')' : ''}`;
    return `<article class="rg-item reveal">
      <div class="rg-art rg-art-${g.kind}">${art}</div>
      <div class="rg-copy">
        <h4>${esc(it.n)}</h4>
        <p class="rg-size">${esc(size)}</p>
        ${extra ? `<p class="rg-pack">${esc(extra)}</p>` : ''}
      </div>
      <a href="#contact" class="rg-ask" data-range-item="${esc(ask)}">Ask for a quote <span aria-hidden="true">→</span></a>
    </article>`;
  };
  // one drawing scale per group, so profiles in a group compare honestly
  const itemScale = it => Math.min(200 / it.w, 64 / it.t, 4);
  const groupScale = g => { if (g.kind !== 'prof') return 1; const mw = Math.max(...g.items.map(i => i.w)), mt = Math.max(...g.items.map(i => i.t)); return Math.min(220 / mw, 70 / mt, 4); };

  root.innerHTML = `
    <div class="wrap">
      <div class="section-head rg-head">
        <p class="eyebrow">Trade range</p>
        <h2 class="title">Everything around <em>the door</em></h2>
        <p class="lead">Internal doors, jambs, mouldings and hinges to finish the job, in stock sizes. Profile drawings are indicative and follow the listed sizes, which are in millimetres.</p>
      </div>
      <div class="rg-tabs" role="tablist" aria-label="Trade range categories">
        ${R.map((c, i) => `<button class="rg-tab" role="tab" id="rgt-${c.id}" aria-controls="rgp-${c.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${esc(c.name)}</button>`).join('')}
      </div>
      ${R.map((c, i) => `
      <div class="rg-panel" role="tabpanel" id="rgp-${c.id}" aria-labelledby="rgt-${c.id}" ${i ? 'hidden' : ''}>
        <p class="rg-blurb">${esc(c.blurb)}</p>
        ${c.groups.map(g => { const sc = groupScale(g); return `
        <div class="rg-group">
          <div class="rg-group-head"><h3>${esc(g.name)}</h3>${g.note ? `<p>${esc(g.note)}</p>` : ''}</div>
          <div class="rg-grid rg-grid-${g.kind}">${g.items.map(it => card(it, g, g.fit ? itemScale(it) : sc)).join('')}</div>
        </div>`; }).join('')}
      </div>`).join('')}
      <div class="rg-foot">
        <p>Trade pricing is by quote. Tell us what you need and how many, and we'll come back with prices and availability, or point you to your nearest reseller.</p>
        <a href="#contact" class="btn btn-copper" data-range-item="">Request a quote</a>
      </div>
    </div>`;

  /* tabs */
  const tabs = [...root.querySelectorAll('.rg-tab')];
  const show = t => {
    tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
    if (window.ScrollTrigger) requestAnimationFrame(() => ScrollTrigger.refresh());
    root.querySelectorAll('.rg-panel:not([hidden]) .reveal').forEach(el => { el.style.opacity = 1; el.style.transform = 'none'; });
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(t));
    t.addEventListener('keydown', e => {
      const k = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (k) { const n = tabs[(i + k + tabs.length) % tabs.length]; n.focus(); show(n); }
    });
  });

  /* quote links fill the enquiry form */
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-range-item]');
    if (!a) return;
    const sel = document.getElementById('topic'), model = document.getElementById('modelField');
    if (sel) sel.value = 'Trade range quote';
    if (model && a.dataset.rangeItem) model.value = a.dataset.rangeItem;
  });
})();
