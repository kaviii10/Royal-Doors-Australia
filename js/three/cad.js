/* Royal Doors Australia: CAD export of a door elevation (outside view, millimetres).
 *
 *   import { doorDrawing } from './door3d.js';
 *   import { toDXF, toSVG, download } from './cad.js';
 *   const d = doorDrawing(sameOptionsAsCreateDoor);
 *   download('RDA-custom-door.dxf', toDXF(d), 'application/dxf');
 *
 * DXF is plain AutoCAD R12 ASCII (LINE / POLYLINE / CIRCLE / TEXT on named layers), which opens in
 * AutoCAD, BricsCAD, DraftSight, LibreCAD, SketchUp and Revit's DWG/DXF import.
 */

const LAYERS = {
  OUTLINE: 7, MEMBERS: 8, OPENINGS: 5, LEADLIGHT: 6, PANELS: 3, SLATS: 8, GROOVES: 9,
  SURFACE: 30, HARDWARE: 1, LIGHTS: 4, DIMS: 2, TEXT: 7,
};

function dxfWriter() {
  const out = [];
  const pair = (code, v) => out.push(String(code), typeof v === 'number' ? (Math.round(v * 1000) / 1000).toString() : String(v));
  return {
    out,
    line(layer, [x1, y1], [x2, y2]) { pair(0, 'LINE'); pair(8, layer); pair(62, LAYERS[layer] ?? 7); pair(10, x1); pair(20, y1); pair(30, 0); pair(11, x2); pair(21, y2); pair(31, 0); },
    poly(layer, pts, closed = true) {
      if (!pts || pts.length < 2) return;
      pair(0, 'POLYLINE'); pair(8, layer); pair(62, LAYERS[layer] ?? 7); pair(66, 1); pair(10, 0); pair(20, 0); pair(30, 0); pair(70, closed ? 1 : 0);
      pts.forEach(([x, y]) => { pair(0, 'VERTEX'); pair(8, layer); pair(10, x); pair(20, y); pair(30, 0); });
      pair(0, 'SEQEND'); pair(8, layer);
    },
    text(layer, [x, y], h, str, align = 0) {
      pair(0, 'TEXT'); pair(8, layer); pair(62, LAYERS[layer] ?? 7); pair(10, x); pair(20, y); pair(30, 0); pair(40, h); pair(1, String(str).replace(/[\r\n]+/g, ' '));
      if (align) { pair(72, align); pair(11, x); pair(21, y); pair(31, 0); }
    },
  };
}

/* Horizontal or vertical dimension: extension lines, dimension line with ticks, centred value. */
function dim(w, a, b, off, vertical) {
  const L = 'DIMS', t = 12, txt = Math.round(vertical ? Math.abs(b[1] - a[1]) : Math.abs(b[0] - a[0])) + '';
  if (!vertical) {
    const y = off;
    w.line(L, [a[0], a[1]], [a[0], y]); w.line(L, [b[0], b[1]], [b[0], y]);
    w.line(L, [a[0], y], [b[0], y]);
    [a[0], b[0]].forEach(x => w.line(L, [x - t, y - t], [x + t, y + t]));
    w.text(L, [(a[0] + b[0]) / 2, y + 18], 40, txt, 1);
  } else {
    const x = off;
    w.line(L, [a[0], a[1]], [x, a[1]]); w.line(L, [b[0], b[1]], [x, b[1]]);
    w.line(L, [x, a[1]], [x, b[1]]);
    [a[1], b[1]].forEach(y => w.line(L, [x - t, y - t], [x + t, y + t]));
    w.text(L, [x - 25, (a[1] + b[1]) / 2], 40, txt, 2);
  }
}

export function toDXF(d) {
  const w = dxfWriter();
  w.out.push('0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4',
    '9', '$EXTMIN', '10', '-400', '20', '-500', '9', '$EXTMAX', '10', String(d.overall.w + 400), '20', String(d.overall.h + 300), '0', 'ENDSEC');
  w.out.push('0', 'SECTION', '2', 'ENTITIES');
  const L = d.leaf, rect = (x, y, ww, hh) => [[x, y], [x + ww, y], [x + ww, y + hh], [x, y + hh]];
  w.poly('OUTLINE', rect(0, 0, d.overall.w, d.overall.h));
  w.poly('OUTLINE', rect(L.x, 0, L.w, L.h));
  d.members.forEach(p => w.poly('MEMBERS', p));
  d.slats.forEach(p => w.poly('SLATS', p));
  d.grooves.forEach(p => w.poly('GROOVES', p, false));
  d.openings.forEach(o => w.poly(o.kind === 'leadlight' ? 'LEADLIGHT' : o.kind === 'panel' || o.kind === 'flat' ? 'PANELS' : 'OPENINGS', o.pts));
  d.surface.forEach(s => w.poly('SURFACE', s.pts));
  d.hardware.forEach(h => { w.poly('HARDWARE', h.pts); const c = centre(h.pts); w.text('HARDWARE', [c[0], c[1]], 22, h.type === 'number' ? h.text || '' : h.type, 0); });
  d.lights.forEach(p => w.poly('LIGHTS', p));
  // hinge side marker (swing triangle, dashed convention drawn solid on its own layer)
  const hx = d.hand === 'right' ? L.x + L.w : L.x, lx = d.hand === 'right' ? L.x : L.x + L.w;
  w.line('HARDWARE', [hx, 0], [lx, L.h / 2]); w.line('HARDWARE', [lx, L.h / 2], [hx, L.h]);
  // dimensions
  dim(w, [0, d.overall.h], [d.overall.w, d.overall.h], d.overall.h + 120, false);
  if (d.overall.w !== L.w) dim(w, [L.x, L.h], [L.x + L.w, L.h], d.overall.h + 60, false);
  dim(w, [0, 0], [0, d.overall.h], -140, true);
  if (d.overall.h !== L.h) dim(w, [L.x, 0], [L.x, L.h], -70, true);
  // title block
  const ty = -180;
  w.text('TEXT', [0, ty], 45, `ROYAL DOORS AUSTRALIA  ${d.code}  ${d.name || ''}`.trim());
  w.text('TEXT', [0, ty - 70], 28, `Leaf ${L.w} x ${L.h} x ${L.t} mm  |  Overall ${d.overall.w} x ${d.overall.h} mm  |  Hinged ${d.hand}  |  Outside view`);
  const s = d.spec || {};
  w.text('TEXT', [0, ty - 115], 28, [s.paint ? 'Paint ' + s.paint : s.stain ? `${s.timber} stained ${s.stain}` : s.timber, s.finish, 'glass ' + s.glass, s.handle + ' ' + s.hardware].filter(Boolean).join('  |  '));
  w.text('TEXT', [0, ty - 155], 28, [s.lock && 'lock ' + s.lock, s.glassSafety && s.glassSafety + ' safety glass', s.security?.length && 'security: ' + s.security.join(', ')].filter(Boolean).join('  |  '));
  w.text('TEXT', [0, ty - 200], 22, 'Concept drawing for discussion. Confirm all sizes and details with your Royal Doors reseller.');
  w.out.push('0', 'ENDSEC', '0', 'EOF');
  return w.out.join('\r\n') + '\r\n';
}

function centre(pts) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }

/* Clean line drawing for print or preview (y flipped for screen). */
export function toSVG(d, { stroke = '#1a1a1a', bg = '#ffffff' } = {}) {
  const pad = 260, W = d.overall.w + pad * 2, H = d.overall.h + pad * 2, fs = Math.min(38, (W - pad) / 30);
  const P = pts => pts.map(([x, y]) => `${(x + pad).toFixed(1)},${(H - pad - y).toFixed(1)}`).join(' ');
  const poly = (pts, cls, closed = true) => `<${closed ? 'polygon' : 'polyline'} class="${cls}" points="${P(pts)}"/>`;
  const L = d.leaf, rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const parts = [
    poly(rect(0, 0, d.overall.w, d.overall.h), 'o'), poly(rect(L.x, 0, L.w, L.h), 'o'),
    ...d.members.map(p => poly(p, 'm')), ...d.slats.map(p => poly(p, 'm')), ...d.grooves.map(p => poly(p, 'g', false)),
    ...d.openings.map(o => poly(o.pts, o.kind === 'panel' || o.kind === 'flat' ? 'p' : 'q')),
    ...d.surface.map(s => poly(s.pts, 'g')), ...d.hardware.map(h => poly(h.pts, 'h')), ...d.lights.map(p => poly(p, 'q')),
  ];
  const t = (x, y, s, size = 46, anchor = 'start') => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}">${String(s).replace(/[<&]/g, c => c === '<' ? '&lt;' : '&amp;')}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${Math.round(W / 4)}" height="${Math.round(H / 4)}">
<style>polygon,polyline{fill:none;stroke:${stroke};stroke-width:3;stroke-linejoin:round}.o{stroke-width:6}.m{stroke-width:2.5}.g{stroke-width:2;stroke-dasharray:14 8}.q{fill:rgba(120,160,180,.18)}.p{fill:rgba(0,0,0,.04)}.h{stroke:#8a5a2b}text{font-family:Inter,Arial,sans-serif;fill:${stroke}}</style>
<rect width="100%" height="100%" fill="${bg}"/>${parts.join('')}
${t(pad + d.overall.w / 2, pad - 70, d.overall.w + ' mm', 46, 'middle')}
<g transform="translate(${pad - 90} ${H / 2}) rotate(-90)">${t(0, 0, d.overall.h + ' mm', 46, 'middle')}</g>
${t(pad, H - pad + 100, `${d.code} ${d.name || ''}`.trim(), fs * 1.15)}
${t(pad, H - pad + 100 + fs * 1.5, `Leaf ${L.w} × ${L.h} × ${L.t} mm · hinged ${d.hand} · outside view`, fs)}
${t(pad, H - pad + 100 + fs * 2.8, 'Concept drawing. Confirm sizes with your Royal Doors reseller.', fs * .8)}
</svg>`;
}

export function download(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* ── FreeCAD: a macro that builds the door as real solids (mm), grouped like a joiner's cut list.
 *    Open FreeCAD → Macro → Macros… → pick the .FCMacro → Execute. Works headless too (freecadcmd file.FCMacro).
 *    Solids: stiles/rails + recessed infill (frame doors) or a leaf blank (flush/slatted), openings cut through,
 *    6 mm glass, 18 mm panels, V-grooves, frame (jambs, head, sill), sidelights/toplight, hardware placeholders.
 *    The Parameters spreadsheet lists every choice; the leaf blank of flush doors is driven by it. */
export function toFreeCAD(d) {
  const L = d.leaf, T = L.t, n = v => +(+v).toFixed(2);
  const py = s => JSON.stringify(String(s ?? '')); // JSON strings are valid Python literals
  const clean = pts => { const o = []; pts.forEach(p => { const q = o[o.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > .05) o.push(p); }); if (o.length > 2 && Math.hypot(o[0][0] - o.at(-1)[0], o[0][1] - o.at(-1)[1]) < .05) o.pop(); return o; };
  const pl = pts => '[' + clean(pts).map(([x, y]) => `(${n(x)},${n(y)})`).join(',') + ']';
  const bb = pts => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
  const sp = d.spec || {}, glassy = k => !['panel', 'flat'].includes(k);
  const rows = [['Code', d.code], ['Design', d.name], ['Width', L.w], ['Height', L.h], ['Thickness', T], ['Hinged', d.hand === 'right' ? 'Right (seen from outside)' : 'Left (seen from outside)'],
    ['Timber', sp.timber], ['Paint', sp.paint || '-'], ['Stain', sp.stain || '-'], ['Finish', sp.finish], ['Glass', sp.glass], ['Glass safety', sp.glassSafety || 'toughened'],
    ['Hardware', sp.hardware], ['Handle', sp.handle], ['Lock', sp.lock || 'deadbolt'], ['Security', (sp.security || []).join(', ') || '-'],
    ['Overall width', d.overall.w], ['Overall height', d.overall.h]];
  const lockX = d.hand === 'right' ? L.x + 65 : L.x + L.w - 65;
  const o = [];
  o.push(`# Royal Doors Australia: ${String(d.name).replace(/\n/g, ' ')} (${d.code})
# Generated by the Royal Doors door designer. Concept model: confirm sizes with your Royal Doors reseller.
# Units: mm. X = across the door (seen from outside), Y = depth (outside face at Y=0), Z = up.
import FreeCAD as App, Part
from FreeCAD import Vector as V
T = ${n(T)}
doc = App.newDocument(${py('RDA_' + String(d.code).replace(/\W+/g, '_'))})

def grp(name, label=None):
    g = doc.addObject('App::DocumentObjectGroup', name)
    if label: g.Label = label
    return g
def prism(pts, y0, depth):
    w = Part.makePolygon([V(x, y0, z) for x, z in pts] + [V(pts[0][0], y0, pts[0][1])])
    return Part.Face(w).extrude(V(0, depth, 0))
def box(x, y, z, lx, ly, lz):
    return Part.makeBox(lx, ly, lz, V(x, y, z))
def add(name, shape, group, color=(0.62, 0.36, 0.18), transp=0):
    ob = doc.addObject('Part::Feature', name); ob.Shape = shape; group.addObject(ob)
    if App.GuiUp:
        ob.ViewObject.ShapeColor = color; ob.ViewObject.Transparency = transp
    return ob
def fuse(shapes):
    s = shapes[0]
    for t in shapes[1:]: s = s.fuse(t)
    return s

TIMBER = ${sp.paint ? `tuple(int(${py(sp.paint)}[i:i+2], 16) / 255 for i in (1, 3, 5))` : '(0.62, 0.36, 0.18)'}
GLASS = (0.75, 0.85, 0.88)
METAL = (0.25, 0.25, 0.25)

# --- Parameters (every choice made on the website)
sheet = doc.addObject('Spreadsheet::Sheet', 'Parameters')
ROWS = [${rows.map(([k, v]) => `(${py(k)}, ${py(v)})`).join(', ')}]
for i, (k, v) in enumerate(ROWS, start=1):
    sheet.set('A%d' % i, k); sheet.set('B%d' % i, v)
for alias, row in (('Width', 3), ('Height', 4), ('Thickness', 5)):
    sheet.setAlias('B%d' % row, alias)
doc.recompute()

leafG = grp('LeafParts', 'Door leaf')
glassG = grp('Glazing', 'Glazing (6 mm safety glass)')
panelG = grp('Panels')
frameG = grp('Frame', 'Door frame')
hwG = grp('Hardware', 'Hardware (placement guides)')
`);
  // cutting tools: openings through the leaf + grooves both faces
  o.push(`openings = [${d.openings.map(op => pl(op.pts)).join(', ')}]`);
  o.push(`cutters = [prism(p, -1, T + 2) for p in openings]`);
  d.grooves.forEach(g => {
    const [[x0, y0], [x1, y1]] = g, hz = Math.abs(y1 - y0) < .01;
    const ax = Math.min(x0, x1), ay = Math.min(y0, y1), len = hz ? Math.abs(x1 - x0) : Math.abs(y1 - y0);
    o.push(hz ? `cutters += [box(${n(ax)}, -1, ${n(ay - 2)}, ${n(len)}, 4, 4), box(${n(ax)}, T - 3, ${n(ay - 2)}, ${n(len)}, 4, 4)]`
              : `cutters += [box(${n(ax - 2)}, -1, ${n(ay)}, 4, 4, ${n(len)}), box(${n(ax - 2)}, T - 3, ${n(ay)}, 4, 4, ${n(len)})]`);
  });
  if (d.slats.length) { // shadow gaps between slats, 10 mm deep each face
    const s = d.slats.map(bb).sort((a, b) => a.y - b.y);
    for (let i = 0; i < s.length - 1; i++) { const g0 = s[i].y + s[i].h, g = s[i + 1].y - g0; if (g > .5) o.push(`cutters += [box(${n(s[i].x)}, -1, ${n(g0)}, ${n(s[i].w)}, 11, ${n(g)}), box(${n(s[i].x)}, T - 10, ${n(g0)}, ${n(s[i].w)}, 11, ${n(g)})]`); }
  }
  if (d.mode === 'frame' && d.members.length) {
    const names = ['Stile_hinge_side', 'Stile_lock_side', 'Top_rail', 'Bottom_rail'];
    o.push(`members = [${d.members.map(m => pl(m)).join(', ')}]`);
    o.push(`NAMES = ${JSON.stringify(names)}`);
    o.push(`for i, m in enumerate(members):
    add(NAMES[i] if i < 4 else 'Member_%d' % i, prism(m, 0, T), leafG, TIMBER)
blank = box(${n(L.x)}, 3, 0, ${n(L.w)}, T - 6, ${n(L.h)}).cut(fuse([prism(m, -1, T + 2) for m in members]))
infill = blank.cut(fuse(cutters)) if cutters else blank
add('Infill', infill, leafG, TIMBER)`);
  } else {
    o.push(`blankF = doc.addObject('Part::Box', 'Leaf_blank')
blankF.setExpression('Length', 'Parameters.Width'); blankF.setExpression('Width', 'Parameters.Thickness'); blankF.setExpression('Height', 'Parameters.Height')
blankF.Placement.Base = V(${n(L.x)}, 0, 0)
doc.recompute()
leaf = blankF.Shape.cut(fuse(cutters)) if cutters else blankF.Shape
add('Leaf', leaf, leafG, TIMBER)
blankF.Visibility = False
leafG.addObject(blankF)`);
  }
  // glass and panels in the openings
  d.openings.forEach((op, i) => o.push(glassy(op.kind)
    ? `add('Glass_${i + 1}', prism(openings[${i}], T / 2 - 3, 6), glassG, GLASS, 60)`
    : `add('Panel_${i + 1}', prism(openings[${i}], T / 2 - 9, 18), panelG, TIMBER)`));
  // frame: jambs 66 x 130, head, sill; sidelights / toplight glass + mullions
  const W0 = d.overall.w, H0 = d.overall.h;
  o.push(`add('Jamb_left', box(-68.5, -45, 0, 66, 130, ${n(H0 + 68.5)}), frameG, TIMBER)
add('Jamb_right', box(${n(W0 + 2.5)}, -45, 0, 66, 130, ${n(H0 + 68.5)}), frameG, TIMBER)
add('Head', box(-2.5, -45, ${n(H0 + 2.5)}, ${n(W0 + 5)}, 130, 66), frameG, TIMBER)
add('Sill', box(-73.5, -70, -22, ${n(W0 + 147)}, 180, 22), frameG, (0.37, 0.37, 0.35))`);
  d.lights.forEach((lt, i) => {
    const b = bb(lt);
    o.push(`add('Light_glass_${i + 1}', box(${n(b.x + 30)}, T / 2 - 3, ${n(b.y + 30)}, ${n(b.w - 60)}, 6, ${n(b.h - 60)}), glassG, GLASS, 60)`);
    o.push(`add('Light_frame_${i + 1}', box(${n(b.x)}, 0, ${n(b.y)}, ${n(b.w)}, T, ${n(b.h)}).cut(box(${n(b.x + 30)}, -1, ${n(b.y + 30)}, ${n(b.w - 60)}, T + 2, ${n(b.h - 60)})), frameG, TIMBER)`);
    if (b.x + b.w <= L.x + .5) o.push(`add('Mullion_${i + 1}', box(${n(b.x + b.w)}, -20, 0, ${n(L.x - b.x - b.w)}, 100, ${n(L.h)}), frameG, TIMBER)`);
    else if (b.x >= L.x + L.w - .5) o.push(`add('Mullion_${i + 1}', box(${n(L.x + L.w)}, -20, 0, ${n(b.x - L.x - L.w)}, 100, ${n(L.h)}), frameG, TIMBER)`);
    else if (b.y >= L.h - .5) o.push(`add('Transom', box(${n(b.x)}, -20, ${n(L.h)}, ${n(b.w)}, 100, ${n(b.y - L.h)}), frameG, TIMBER)`);
  });
  // hardware placement guides (simplified solids: where the fittings go, not the fittings themselves)
  if (sp.handle === 'pull') o.push(`add('Pull_handle', Part.makeCylinder(16, 1200, V(${n(lockX)}, -65, 450)), hwG, METAL)`);
  else if (sp.handle && sp.handle !== 'none') o.push(`add('Handle_${sp.handle}', Part.makeCylinder(10, 120, V(${n(lockX)}, -60, 1000), V(${d.hand === 'right' ? 1 : -1}, 0, 0)), hwG, METAL)
add('Handle_rose', Part.makeCylinder(26, 10, V(${n(lockX)}, 0, 1000), V(0, -1, 0)), hwG, METAL)`);
  if ((sp.lock || 'deadbolt') !== 'none') o.push(`add('Lock_${sp.lock || 'deadbolt'}', ${sp.lock === 'smart' ? `box(${n(lockX - 34)}, -20, 1105, 68, 20, 250)` : `Part.makeCylinder(21, 9, V(${n(lockX)}, 0, 1200), V(0, -1, 0))`}, hwG, METAL)`);
  if (sp.lock === 'multipoint') o.push(`add('Multipoint_faceplate', box(${n(d.hand === 'right' ? L.x - 2 : L.x + L.w)}, ${n(T / 2 - 10)}, 220, 2, 20, ${n(Math.min(L.h - 200, 1950) - 220)}), hwG, METAL)`);
  (d.hardware || []).forEach((h, i) => { const b = bb(h.pts); o.push(`add(${py('Fitting_' + (i + 1) + '_' + h.type)}, box(${n(b.x)}, -8, ${n(b.y)}, ${n(b.w)}, 8, ${n(b.h)}), hwG, METAL)`); });
  o.push(`
doc.recompute()
if App.GuiUp:
    import FreeCADGui as Gui
    Gui.activeDocument().activeView().viewIsometric()
    Gui.SendMsgToActiveView('ViewFit')
print('Royal Doors: built %s with %d objects' % (${py(d.code)}, len(doc.Objects)))
`);
  // pure ASCII: FreeCAD on some systems reads macros with a non-UTF-8 codec
  return o.join('\n').replace(/[^\x00-\x7f]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'));
}

/* GLB (binary glTF) of a door built by createDoor(): opens in Blender, SketchUp, FreeCAD 1.0+, Windows 3D Viewer, model-viewer. */
export async function exportGLB(object3D) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const clone = object3D.clone(true);
  const seen = new Set();
  clone.traverse(m => {
    if (m.name === 'interiorCard' || m.name === 'contactShadow') m.visible = false;
    [].concat(m.material || []).forEach(mt => ['map', 'normalMap', 'roughnessMap', 'alphaMap'].forEach(k => {
      const t = mt[k]; if (!t || seen.has(t)) return; seen.add(t); t.userData = { ...t.userData, mimeType: 'image/jpeg' }; // JPEG keeps the file light
    }));
  });
  return new Promise((res, rej) => new GLTFExporter().parse(clone, buf => res(new Blob([buf], { type: 'model/gltf-binary' })), rej, { binary: true, onlyVisible: true, maxTextureSize: 1024 }));
}
export function downloadBlob(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
