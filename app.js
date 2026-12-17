'use strict';
/* Atelier de découpe — editor. Everything stays in this browser: no account, no network calls besides the page's own files. */
const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const FONTS = {
 archivo:{file:'ArchivoBlack-Regular.ttf', nom:'Archivo Black (gras)'},
 varela:{file:'VarelaRound-Regular.ttf', nom:'Varela Round (arrondie)'},
 bebas:{file:'BebasNeue-Regular.ttf', nom:'Bebas Neue (haute)'},
 bangers:{file:'Bangers-Regular.ttf', nom:'Bangers (bande dessinée)'},
 chewy:{file:'Chewy-Regular.ttf', nom:'Chewy (amusante)'},
 sniglet:{file:'Sniglet-ExtraBold.ttf', nom:'Sniglet (ronde)'},
 passion:{file:'PassionOne-Bold.ttf', nom:'Passion One (affiche)'},
 lobster:{file:'Lobster-Regular.ttf', nom:'Lobster (attachée)', cursive:true},
 pacifico:{file:'Pacifico-Regular.ttf', nom:'Pacifico (attachée)', cursive:true},
 kalam:{file:'Kalam-Bold.ttf', nom:'Kalam (écriture)', cursive:true},
 stardos:{file:'StardosStencil-Bold.ttf', nom:'Stardos (pochoir)', stencil:true},
 allerta:{file:'AllertaStencil-Regular.ttf', nom:'Allerta (pochoir)', stencil:true}
};
const PALETTE = [['#1d1d1b','noir'],['#ffffff','blanc'],['#d62828','rouge'],['#f77f00','orange'],['#fcbf49','jaune'],['#38b000','vert'],['#2a9d8f','sarcelle'],['#277da1','bleu'],['#5e60ce','violet'],['#ff70a6','rose'],['#8d5524','brun'],['#adb5bd','gris'],['#c9a227','or'],['#cfd8dc','argent']];
const KEY = 'decoupe.projet.v1';
const PX = 72; // export: 72 user units per inch, and width/height in inches (both readings give the true size)

let state = blank(), selected = null, history = [], future = [], saveTimer = null;
const fonts = new Map(), images = new Map();

function blank() { return {version:1, name:'', mat:'standard', units:'cm', objects:[]}; }
const uid = () => crypto.randomUUID();
const snap = () => JSON.stringify(state);
const mat = () => Geo.MATS[state.mat] || Geo.MATS.standard;
const obj = () => state.objects.find(o => o.id === selected) || null;
const toUnit = v => Math.round(v * (state.units === 'cm' ? 2.54 : 1) * 100) / 100;
const fromUnit = v => Number(v) / (state.units === 'cm' ? 2.54 : 1);
const status = (text, bad = false) => { const s = $('status'); s.textContent = text; s.classList.toggle('bad', bad); clearTimeout(status.t); if(text) status.t = setTimeout(() => { s.textContent = ''; }, 6000); };

function commit(before) {
 if(before === snap()) return;
 history.push(before); if(history.length > 80) history.shift(); future = [];
 changed();
}
function changed() { render(); clearTimeout(saveTimer); saveTimer = setTimeout(store, 400); }
function store() {
 try { localStorage.setItem(KEY, snap()); }
 catch { status('Espace du navigateur plein : utilise Enregistrer pour garder ton projet.', true); }
}

// ------------------------------------------------------------------ sanitizing (imported SVG and opened projects)
const TAGS = new Set(['svg','g','path','rect','circle','ellipse','polygon','polyline','line']);
const ATTRS = new Set(['d','points','x','y','width','height','cx','cy','r','rx','ry','x1','y1','x2','y2','transform','fill-rule','clip-rule','stroke-width','stroke-linecap','stroke-linejoin','opacity']);
const SAFE_COLOR = /^(#[0-9a-f]{3,8}|[a-z]{3,20}|rgba?\([\d\s.,%]+\)|none)$/i;
const SAFE_VALUE = /^[\w\s.,\-+#%()]*$/;
function styleOf(el) { const out = {}; for(const part of (el.getAttribute('style') || '').split(';')) { const [k, v] = part.split(':').map(s => s && s.trim()); if(k && v) out[k.toLowerCase()] = v; } return out; }
/** Keeps only drawing elements and plain geometry attributes. Returns {colors, mono, dropped}. */
function sanitizeSvg(text) {
 if(text.length > 3e6) throw Error('Fichier SVG trop grand (3 Mo au plus).');
 const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
 if(doc.querySelector('parsererror') || doc.documentElement.nodeName.toLowerCase() !== 'svg') throw Error('Ce fichier SVG est illisible.');
 let dropped = 0, count = 0;
 const walk = (src, keepColors) => {
  let out = '';
  for(const el of src.children) {
   const tag = el.localName.toLowerCase();
   if(!TAGS.has(tag)) { if(['text','image','use','foreignobject'].includes(tag)) dropped++; continue; }
   if(++count > 5000) throw Error('Ce dessin contient trop d’éléments.');
   const st = styleOf(el), attrs = [];
   for(const a of el.attributes) { const n = a.name.toLowerCase(); if(ATTRS.has(n) && SAFE_VALUE.test(a.value) && a.value.length < 2e5) attrs.push(`${n}="${a.value}"`); }
   if(el.hasAttribute('d') && !/^[MmLlHhVvCcSsQqTtAaZz\d\s.,eE+\-]*$/.test(el.getAttribute('d'))) continue;
   const fill = (st.fill || el.getAttribute('fill') || '').trim(), stroke = (st.stroke || el.getAttribute('stroke') || '').trim();
   if(keepColors) {
    if(fill && SAFE_COLOR.test(fill)) attrs.push(`fill="${fill}"`);
    if(stroke && SAFE_COLOR.test(stroke)) attrs.push(`stroke="${stroke}"`);
   } else if(fill === 'none') attrs.push('fill="none" stroke="currentColor"');
   const name = tag === 'svg' ? 'g' : tag, inner = tag === 'g' || tag === 'svg' ? walk(el, keepColors) : '';
   out += `<${name} ${attrs.join(' ')}>${inner}</${name}>`;
  }
  return out;
 };
 const colors = walk(doc.documentElement, true), mono = walk(doc.documentElement, false);
 if(!count) throw Error('Ce SVG ne contient aucune forme à découper.');
 const root = doc.documentElement, unit = {in:1, cm:1 / 2.54, mm:1 / 25.4, pt:1 / 72};
 const m = /^\s*([\d.]+)\s*(in|cm|mm|pt)\s*$/.exec(root.getAttribute('width') || ''), vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
 const scale = m && vb.length === 4 && vb[2] > 0 ? Number(m[1]) * unit[m[2]] / vb[2] : null;
 return {colors, mono, dropped, scale:scale > 0 && scale < 10 ? scale : null};
}
function measure(markup) {
 const probe = document.createElementNS(NS, 'svg'); probe.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;visibility:hidden');
 const g = document.createElementNS(NS, 'g'); g.innerHTML = markup; probe.append(g); document.body.append(probe);
 try { const b = g.getBBox(); return b.width > 0 && b.height > 0 ? {x:b.x, y:b.y, w:b.width, h:b.height} : null; }
 finally { probe.remove(); }
}
const num = (v, lo, hi, d) => Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d;
/** Opened projects are re-checked piece by piece. */
function cleanState(raw) {
 if(!raw || raw.version !== 1 || !Array.isArray(raw.objects)) throw Error('Ce fichier n’est pas un projet de l’atelier.');
 const s = {version:1, name:String(raw.name || '').slice(0, 60), mat:Geo.MATS[raw.mat] ? raw.mat : 'standard', units:raw.units === 'in' ? 'in' : 'cm', objects:[]};
 for(const o of raw.objects.slice(0, 300)) {
  if(!o || !['text','shape','svg','trace','path'].includes(o.kind)) continue;
  const c = {id:uid(), kind:o.kind, x:num(o.x, -50, 50, 1), y:num(o.y, -50, 50, 1), w:num(o.w, 0.05, 60, 1), h:num(o.h, 0.05, 60, 1), rot:num(o.rot, -3600, 3600, 0), flip:!!o.flip, color:SAFE_COLOR.test(o.color || '') && o.color !== 'none' ? o.color : '#1d1d1b'};
  if(o.kind === 'text') Object.assign(c, {text:String(o.text || 'Texte').slice(0, 300), font:FONTS[o.font] ? o.font : 'archivo', spacing:num(o.spacing, -0.2, 1, 0), line:num(o.line, 0.6, 3, 1.1), align:['left','center','right'].includes(o.align) ? o.align : 'center', weld:!!o.weld});
  if(o.kind === 'shape') { if(!Geo.SHAPES[o.shape]) continue; c.shape = o.shape; }
  if(o.kind === 'svg') { try { Object.assign(c, sanitizeSvg(`<svg xmlns="${NS}">${String(o.colors || '')}</svg>`)); c.keep = !!o.keep; delete c.dropped; delete c.scale; } catch { continue; } }
  if(o.kind === 'path') { if(typeof o.d !== 'string' || !o.d || o.d.length > 2e6 || !/^[MLZ\d\s.eE+\-]*$/.test(o.d)) continue; c.d = o.d; }
  if(o.kind === 'trace') { if(!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(o.src || '') || o.src.length > 4e6) continue; Object.assign(c, {src:o.src, threshold:num(o.threshold, 10, 245, 128), detail:num(o.detail, 0, 30, 20), invert:!!o.invert}); }
  s.objects.push(c);
 }
 return s;
}

// ------------------------------------------------------------------ geometry of each object (path data + its box)
async function font(id) {
 if(!fonts.has(id)) fonts.set(id, fetch('fonts/' + FONTS[id].file).then(r => { if(!r.ok) throw Error(); return r.arrayBuffer(); }).then(b => opentype.parse(b)));
 return fonts.get(id);
}
async function textGeometry(o) {
 const f = await font(o.font), size = 100, lines = (o.text.trim() ? o.text : 'Texte').split('\n');
 const widths = lines.map(l => f.getAdvanceWidth(l, size, {letterSpacing:o.spacing})), max = Math.max(...widths);
 let d = '', x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
 lines.forEach((l, k) => {
  const x = o.align === 'left' ? 0 : o.align === 'right' ? max - widths[k] : (max - widths[k]) / 2;
  const p = f.getPath(l, x, k * size * o.line, size, {letterSpacing:o.spacing, kerning:true}), b = p.getBoundingBox();
  if(b.x2 > b.x1) { x0 = Math.min(x0, b.x1); y0 = Math.min(y0, b.y1); x1 = Math.max(x1, b.x2); y1 = Math.max(y1, b.y2); }
  d += p.toPathData(2);
 });
 const missing = [...new Set([...o.text].filter(ch => ch.trim() && f.charToGlyphIndex(ch) === 0))].join(' ');
 let evenodd = false;
 if(o.weld && d) { try { const region = Geo.nonzero(Geo.flatten(d, 0.3)); d = Geo.regionPath(region, 0, 0, 1, 2); evenodd = true; } catch { /* keep the letters as they are */ } }
 return {d, box:x1 > x0 ? {x:x0, y:y0, w:x1 - x0, h:y1 - y0} : {x:0, y:0, w:1, h:1}, missing, evenodd};
}
const shapeBoxes = new Map();
function shapeGeometry(o) {
 const s = Geo.SHAPES[o.shape];
 if(!shapeBoxes.has(o.shape)) shapeBoxes.set(o.shape, measure(`<path d="${s.d}"/>`) || {x:0, y:0, w:100, h:100});
 return {d:s.d, box:shapeBoxes.get(o.shape), evenodd:!!s.evenodd};
}
async function imageData(o) {
 if(!images.has(o.src)) images.set(o.src, new Promise((ok, fail) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); ok(x.getImageData(0, 0, c.width, c.height)); }; im.onerror = fail; im.src = o.src; }));
 return images.get(o.src);
}
async function traceGeometry(o) {
 const r = Geo.trace(await imageData(o), {threshold:o.threshold, invert:o.invert, tolerance:(30 - o.detail) / 10, minArea:4 + (30 - o.detail)});
 return {d:r.d, box:r.box || {x:0, y:0, w:1, h:1}, evenodd:true, empty:!r.count};
}
const geometry = new Map(); // id → {key, d, box, evenodd}
const geoKey = o => o.kind === 'text' ? [o.text, o.font, o.spacing, o.line, o.align, o.weld ? 's' : ''].join('|') : o.kind === 'path' ? 'p' + o.d.length + o.d.slice(0, 60) + o.d.slice(-60) : o.kind === 'trace' ? [o.src.length, o.src.slice(-40), o.threshold, o.detail, o.invert].join('|') : o.kind === 'shape' ? o.shape : (o.keep ? 'c' : 'm') + o.mono.length;
/** Builds (or rebuilds) the outline; keepScale keeps the letter size when the text changes. */
async function prepare(o, keepScale = false) {
 const key = geoKey(o), old = geometry.get(o.id);
 if(old && old.key === key) return old;
 let g;
 if(o.kind === 'text') g = await textGeometry(o);
 else if(o.kind === 'shape') g = shapeGeometry(o);
 else if(o.kind === 'trace') g = await traceGeometry(o);
 else if(o.kind === 'path') g = {d:o.d, box:measure(`<path d="${o.d}"/>`) || {x:0, y:0, w:1, h:1}, evenodd:true};
 else g = {markup:o.keep ? o.colors : o.mono, box:measure(o.colors) || {x:0, y:0, w:1, h:1}};
 g.key = key;
 if(keepScale && old) { const k = o.w / old.box.w; const cx = o.x, cy = o.y; o.w = g.box.w * k; o.h = g.box.h * k; o.x = cx; o.y = cy; }
 geometry.set(o.id, g);
 return g;
}
async function prepareAll() { await Promise.all(state.objects.map(o => prepare(o).catch(() => null))); render(); }

// ------------------------------------------------------------------ drawing
const svg = $('canvas');
const centre = o => [o.x + o.w / 2, o.y + o.h / 2];
function inner(o, g) { return `translate(${-o.w / 2} ${-o.h / 2}) scale(${o.w / g.box.w} ${o.h / g.box.h}) translate(${-g.box.x} ${-g.box.y})`; }
function outer(o) { const [cx, cy] = centre(o); return `translate(${cx} ${cy}) rotate(${o.rot})${o.flip ? ' scale(-1 1)' : ''}`; }
function shapeMarkup(o, g, screen) {
 if(g.markup !== undefined) return `<g fill="${o.keep ? 'black' : o.color}" color="${o.color}">${g.markup}</g>`;
 return `<path d="${g.d}" fill="${o.color}"${g.evenodd ? ' fill-rule="evenodd"' : ''}${screen ? ' stroke="#0005" stroke-width="1" vector-effect="non-scaling-stroke"' : ''}/>`;
}
function corners(o) {
 const [cx, cy] = centre(o), a = o.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx, sy]) => [cx + sx * o.w / 2 * c - sy * o.h / 2 * s, cy + sx * o.w / 2 * s + sy * o.h / 2 * c]);
}
function outside(o) { const z = mat().zone; return corners(o).some(([x, y]) => x < z.x - 1e-3 || y < z.y - 1e-3 || x > z.x + z.w + 1e-3 || y > z.y + z.h + 1e-3); }
function render() {
 const m = mat(), pad = 0.7;
 svg.setAttribute('viewBox', `${-pad} ${-pad} ${m.w + 2 * pad} ${m.h + 2 * pad}`);
 const ppu = svg.clientWidth / (m.w + 2 * pad) || 40, hs = 9 / ppu;
 let grid = '';
 const step = state.units === 'cm' ? 1 / 2.54 : 1;
 for(let x = step, k = 1; x < m.w - 1e-6; x += step, k++) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${m.h}" class="${k % (state.units === 'cm' ? 5 : 1) ? 'minor' : 'major'}"/>`;
 for(let y = step, k = 1; y < m.h - 1e-6; y += step, k++) grid += `<line x1="0" y1="${y}" x2="${m.w}" y2="${y}" class="${k % (state.units === 'cm' ? 5 : 1) ? 'minor' : 'major'}"/>`;
 let labels = '';
 const lab = state.units === 'cm' ? 5 : 1;
 for(let v = lab; v * (state.units === 'cm' ? 1 / 2.54 : 1) < m.w - 0.01; v += lab) labels += `<text x="${v * step}" y="-0.2" class="ruler">${v}</text>`;
 for(let v = lab; v * (state.units === 'cm' ? 1 / 2.54 : 1) < m.h - 0.01; v += lab) labels += `<text x="-0.2" y="${v * step + 0.1}" class="ruler end">${v}</text>`;
 let body = `<rect x="0" y="0" width="${m.w}" height="${m.h}" rx="0.15" class="mat"/><g class="grid">${grid}</g>${labels}<rect x="${m.zone.x}" y="${m.zone.y}" width="${m.zone.w}" height="${m.zone.h}" class="zone"/>`;
 for(const o of state.objects) {
  const g = geometry.get(o.id); if(!g) continue;
  body += `<g class="obj${outside(o) ? ' out' : ''}" data-id="${o.id}" transform="${outer(o)}"><g transform="${inner(o, g)}">${shapeMarkup(o, g, true)}</g><rect class="hit" x="${-o.w / 2}" y="${-o.h / 2}" width="${o.w}" height="${o.h}"/></g>`;
 }
 const s = obj();
 if(s && geometry.get(s.id)) {
  const hw = s.w / 2, hh = s.h / 2;
  let handles = `<rect class="sel" x="${-hw}" y="${-hh}" width="${s.w}" height="${s.h}"/><line class="sel" x1="0" y1="${-hh}" x2="0" y2="${-hh - 4 * hs}"/><circle class="rot" data-h="rot" cx="0" cy="${-hh - 4 * hs}" r="${hs * 1.1}"/>`;
  for(const [sx, sy] of [[-1,-1],[1,-1],[1,1],[-1,1],[0,-1],[1,0],[0,1],[-1,0]]) handles += `<rect class="${sx && sy ? 'handle' : 'handle side'}" data-h="${sx},${sy}" x="${sx * hw - hs}" y="${sy * hh - hs}" width="${2 * hs}" height="${2 * hs}" rx="${hs * 0.3}"/>`;
  body += `<g transform="${outer(s)}">${handles}</g>`;
 }
 svg.innerHTML = body;
 renderPanel(); renderColors();
 $('mat-info').textContent = `Zone de coupe : ${toUnit(m.zone.w)} × ${toUnit(m.zone.h)} ${state.units === 'cm' ? 'cm' : 'po'}`;
 $('undo').disabled = !history.length; $('redo').disabled = !future.length;
}
function renderColors() {
 const used = [...new Set(state.objects.flatMap(o => o.kind === 'svg' && o.keep ? [...o.colors.matchAll(/fill="([^"]+)"/g)].map(m => m[1].toLowerCase()).filter(c => c !== 'none') : [o.color.toLowerCase()]))];
 const box = $('colors'); box.replaceChildren();
 if(!state.objects.length) return;
 const t = document.createElement('span'); t.textContent = used.length === 1 ? '1 couleur = 1 tapis dans Design Space' : `${used.length} couleurs = ${used.length} tapis dans Design Space`; box.append(t);
 for(const c of used) { const chip = document.createElement('i'); chip.style.background = c; chip.title = (PALETTE.find(p => p[0] === c) || [, c])[1]; box.append(chip); }
 const out = state.objects.filter(outside).length;
 if(out) { const w = document.createElement('b'); w.textContent = out === 1 ? ' · 1 objet dépasse la zone de coupe' : ` · ${out} objets dépassent la zone de coupe`; box.append(w); }
}

// ------------------------------------------------------------------ panel
const fieldIds = ['f-x','f-y','f-w','f-h','f-rot'];
function renderPanel() {
 const o = obj();
 $('panel-empty').hidden = !!o; $('panel-object').hidden = !o;
 if(!o) return;
 $('object-title').textContent = {text:'Texte', shape:Geo.SHAPES[o.shape]?.nom || 'Forme', svg:'Dessin importé', trace:'Image tracée', path:'Forme soudée'}[o.kind];
 $('text-fields').hidden = o.kind !== 'text'; $('trace-fields').hidden = o.kind !== 'trace'; $('svg-fields').hidden = o.kind !== 'svg';
 const set = (id, v) => { const f = $(id); if(document.activeElement !== f) f.value = v; };
 set('f-x', toUnit(o.x)); set('f-y', toUnit(o.y)); set('f-w', toUnit(o.w)); set('f-h', toUnit(o.h)); set('f-rot', Math.round(((o.rot % 360) + 360) % 360));
 if(o.kind === 'text') {
  set('f-text', o.text); $('f-font').value = o.font; set('f-spacing', o.spacing); set('f-line', o.line); $('f-weld').checked = !!o.weld;
  document.querySelectorAll('[data-align]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.align === o.align)));
  const g = geometry.get(o.id), f = FONTS[o.font];
  $('font-hint').textContent = (g?.missing ? `Ces caractères n’existent pas dans cette police : ${g.missing}. ` : '') + (f.cursive ? (o.weld ? 'Police attachée : les lettres sont soudées, le mot sortira en une seule pièce.' : 'Police attachée : coche « Lettres soudées » pour que le mot sorte en une seule pièce.') : f.stencil ? 'Police pochoir : les ponts gardent l’intérieur des lettres.' : '');
 }
 if(o.kind === 'trace') { set('f-threshold', o.threshold); set('f-detail', o.detail); $('f-invert').checked = o.invert; }
 if(o.kind === 'svg') $('f-keep').checked = o.keep;
 document.querySelectorAll('#swatches button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.color === o.color.toLowerCase())));
 $('swatches').classList.toggle('off', o.kind === 'svg' && o.keep);
 const custom = $('f-color'); if(custom && document.activeElement !== custom && /^#[0-9a-f]{6}$/i.test(o.color)) custom.value = o.color;
}
function edit(mutate, rebuild = false) {
 const o = obj(); if(!o) return;
 const before = snap(); mutate(o);
 if(rebuild) prepare(o, o.kind === 'text').then(() => commit(before)).catch(() => { status('Impossible de préparer ce tracé.', true); commit(before); });
 else commit(before);
}
function bindPanel() {
 const geom = (id, apply) => $(id).addEventListener('change', e => { const v = Number(e.target.value); if(!Number.isFinite(v)) return render(); edit(o => apply(o, v)); });
 geom('f-x', (o, v) => { o.x = fromUnit(v); });
 geom('f-y', (o, v) => { o.y = fromUnit(v); });
 geom('f-w', (o, v) => { const w = Math.max(0.05, fromUnit(v)), cx = o.x + o.w / 2, cy = o.y + o.h / 2; if($('f-ratio').checked) o.h = o.h * w / o.w; o.w = w; o.x = cx - o.w / 2; o.y = cy - o.h / 2; });
 geom('f-h', (o, v) => { const h = Math.max(0.05, fromUnit(v)), cx = o.x + o.w / 2, cy = o.y + o.h / 2; if($('f-ratio').checked) o.w = o.w * h / o.h; o.h = h; o.x = cx - o.w / 2; o.y = cy - o.h / 2; });
 geom('f-rot', (o, v) => { o.rot = v; });
 let typing = null;
 $('f-text').addEventListener('input', e => { clearTimeout(typing); typing = setTimeout(() => edit(o => { o.text = e.target.value.slice(0, 300); }, true), 250); });
 $('f-font').addEventListener('change', e => edit(o => { o.font = e.target.value; if(FONTS[o.font].cursive) o.weld = true; }, true));
 $('f-weld').addEventListener('change', e => edit(o => { o.weld = e.target.checked; }, true));
 $('weld').onclick = () => later(weld);
 $('hollow').onclick = () => later(hollow);
 $('f-spacing').addEventListener('change', e => edit(o => { o.spacing = num(e.target.value, -0.2, 1, 0); }, true));
 $('f-line').addEventListener('change', e => edit(o => { o.line = num(e.target.value, 0.6, 3, 1.1); }, true));
 document.querySelectorAll('[data-align]').forEach(b => b.addEventListener('click', () => edit(o => { o.align = b.dataset.align; }, true)));
 const retrace = (id, apply) => $(id).addEventListener('change', e => edit(o => apply(o, e.target), true));
 retrace('f-threshold', (o, f) => { o.threshold = Number(f.value); });
 retrace('f-detail', (o, f) => { o.detail = Number(f.value); });
 retrace('f-invert', (o, f) => { o.invert = f.checked; });
 $('f-keep').addEventListener('change', e => edit(o => { o.keep = e.target.checked; }, true));
 for(const [c, name] of PALETTE) { const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.dataset.color = c; b.title = name; b.setAttribute('aria-label', 'Couleur ' + name); b.onclick = () => edit(o => { o.color = c; }); $('swatches').append(b); }
 const pick = document.createElement('input'); pick.type = 'color'; pick.id = 'f-color'; pick.title = 'Autre couleur'; pick.setAttribute('aria-label', 'Autre couleur'); pick.addEventListener('change', () => edit(o => { o.color = pick.value.toLowerCase(); })); $('swatches').append(pick);
 $('mirror').onclick = () => edit(o => { o.flip = !o.flip; });
 $('duplicate').onclick = duplicate;
 $('delete').onclick = remove;
 $('forward').onclick = () => { const before = snap(), i = state.objects.findIndex(o => o.id === selected); if(i < state.objects.length - 1) { state.objects.splice(i + 1, 0, ...state.objects.splice(i, 1)); commit(before); } };
 $('backward').onclick = () => { const before = snap(), i = state.objects.findIndex(o => o.id === selected); if(i > 0) { state.objects.splice(i - 1, 0, ...state.objects.splice(i, 1)); commit(before); } };
}
function duplicate() { const o = obj(); if(!o) return; const before = snap(), c = {...JSON.parse(JSON.stringify(o)), id:uid(), x:o.x + 0.3, y:o.y + 0.3}; state.objects.push(c); selected = c.id; prepare(c).then(() => commit(before)); }
function remove() { const o = obj(); if(!o) return; const before = snap(); state.objects = state.objects.filter(x => x !== o); geometry.delete(o.id); selected = null; commit(before); }

// ------------------------------------------------------------------ adding things
function freeSpot(w, h) {
 const z = mat().zone, n = state.objects.length % 6;
 return {x:Math.max(z.x, z.x + Math.min(z.w - w, 0.5 + n * 0.4)), y:Math.max(z.y, z.y + Math.min(z.h - h, 0.5 + n * 0.4))};
}
async function add(o, height = 1.2, maxWidth = 6, scale = null) {
 const before = snap();
 o.id = uid(); o.rot = 0; o.flip = false; o.color = o.color || '#1d1d1b';
 o.w = 1; o.h = 1; o.x = 0; o.y = 0;
 const g = await prepare(o);
 const z = mat().zone; let h = Math.min(height, z.h * 0.9), w = h * g.box.w / g.box.h;
 const limit = Math.min(maxWidth, z.w * 0.9); if(w > limit) { w = limit; h = w * g.box.h / g.box.w; }
 if(scale) { w = g.box.w * scale; h = g.box.h * scale; } // a file exported here (or by a drawing program in in/cm/mm) keeps its real size
 Object.assign(o, {w, h}, freeSpot(w, h));
 state.objects.push(o); selected = o.id; commit(before);
 return o;
}
$('add-text').onclick = () => add({kind:'text', text:'Bonjour', font:'archivo', spacing:0, line:1.1, align:'center'}, 1).then(() => { $('f-text').focus(); $('f-text').select(); }).catch(() => status('La police n’a pas pu être chargée. Recharge la page.', true));
function shapeMenu() {
 const menu = $('shape-menu');
 for(const [id, s] of Object.entries(Geo.SHAPES)) {
  const b = document.createElement('button'); b.type = 'button'; b.title = s.nom; b.setAttribute('aria-label', s.nom);
  b.innerHTML = `<svg viewBox="-4 -4 108 108" width="40" height="40" aria-hidden="true"><path d="${s.d}" fill="currentColor"${s.evenodd ? ' fill-rule="evenodd"' : ''}/></svg>`;
  b.onclick = () => { menu.hidden = true; $('add-shape').setAttribute('aria-expanded', 'false'); add({kind:'shape', shape:id}, 2); };
  menu.append(b);
 }
 $('add-shape').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; $('add-shape').setAttribute('aria-expanded', String(!menu.hidden)); };
 document.addEventListener('click', e => { if(!menu.hidden && !menu.contains(e.target)) { menu.hidden = true; $('add-shape').setAttribute('aria-expanded', 'false'); } });
}
$('add-image').onclick = () => $('image-file').click();
$('image-file').onchange = async e => {
 const files = [...e.target.files]; e.target.value = '';
 for(const file of files) {
  try {
   if(file.size > 15e6) throw Error('Fichier trop grand (15 Mo au plus).');
   if(file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    const s = sanitizeSvg(await file.text());
    if(!measure(s.colors)) throw Error('Ce dessin est vide.');
    await add({kind:'svg', colors:s.colors, mono:s.mono, keep:false}, 3, 5, s.scale);
    status(s.dropped ? `« ${file.name} » importé. ${s.dropped} élément(s) ignoré(s) (texte ou image intégrée) : convertis-les en tracés dans ton logiciel de dessin.` : `« ${file.name} » importé${s.scale ? ' à sa taille réelle' : ''}.`);
   } else {
    const src = await downscale(file);
    const o = await add({kind:'trace', src, threshold:128, detail:20, invert:false}, 3, 5);
    status(geometry.get(o.id)?.empty ? 'Rien à découper avec ce seuil : bouge le curseur « Seuil » ou coche « Inverser ».' : 'Image tracée : règle le seuil et les détails dans le panneau.');
   }
  } catch(err) { status(`« ${file.name} » : ${err.message || 'fichier illisible.'}`, true); }
 }
};
function downscale(file) {
 return new Promise((ok, fail) => {
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => {
   URL.revokeObjectURL(url);
   const k = Math.min(1, 700 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
   c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
   c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
   ok(c.toDataURL(file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.9));
  };
  im.onerror = () => { URL.revokeObjectURL(url); fail(Error('image illisible.')); };
  im.src = url;
 });
}

// ------------------------------------------------------------------ pointer: move, resize, rotate
let drag = null;
function point(e) { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
svg.addEventListener('pointerdown', e => {
 const h = e.target.closest('[data-h]'), g = e.target.closest('[data-id]');
 if(!h && !g) { if(selected) { selected = null; render(); } return; }
 if(g && !h) { selected = g.dataset.id; render(); }
 const o = obj(); if(!o) return;
 e.preventDefault(); svg.setPointerCapture(e.pointerId);
 drag = {mode:h ? (h.dataset.h === 'rot' ? 'rot' : 'size') : 'move', handle:h?.dataset.h, start:point(e), o0:{...o}, before:snap()};
});
svg.addEventListener('pointermove', e => {
 if(!drag) return;
 const o = obj(), p = point(e), o0 = drag.o0; if(!o) return;
 if(drag.mode === 'move') { o.x = o0.x + p.x - drag.start.x; o.y = o0.y + p.y - drag.start.y; }
 else if(drag.mode === 'rot') { const [cx, cy] = centre(o0); let a = Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI + 90; if(!e.shiftKey) a = Math.round(a / 15) * 15; o.rot = a; }
 else {
  const [sx, sy] = drag.handle.split(',').map(Number), [cx, cy] = centre(o0), a = o0.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const lx = (p.x - cx) * c + (p.y - cy) * s, ly = -(p.x - cx) * s + (p.y - cy) * c;
  const fx = -sx * o0.w / 2, fy = -sy * o0.h / 2;
  let w = sx ? Math.max(0.05, (lx - fx) * sx) : o0.w, h = sy ? Math.max(0.05, (ly - fy) * sy) : o0.h;
  if(sx && sy && $('f-ratio').checked) { const k = Math.max(w / o0.w, h / o0.h); w = o0.w * k; h = o0.h * k; }
  const mx = sx ? fx + sx * w / 2 : 0, my = sy ? fy + sy * h / 2 : 0;
  const ncx = cx + mx * c - my * s, ncy = cy + mx * s + my * c;
  Object.assign(o, {w, h, x:ncx - w / 2, y:ncy - h / 2});
 }
 render();
});
const endDrag = () => { if(!drag) return; const before = drag.before; drag = null; commit(before); };
svg.addEventListener('pointerup', endDrag); svg.addEventListener('pointercancel', endDrag);
document.addEventListener('keydown', e => {
 if(e.target.closest('input,textarea,select')) return;
 const ctrl = e.ctrlKey || e.metaKey;
 if(ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
 if(ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
 if(ctrl && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
 const o = obj(); if(!o) return;
 if(e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); return; }
 const step = e.shiftKey ? 0.5 : 0.05, move = {ArrowLeft:[-step, 0], ArrowRight:[step, 0], ArrowUp:[0, -step], ArrowDown:[0, step]}[e.key];
 if(move) { e.preventDefault(); edit(x => { x.x += move[0]; x.y += move[1]; }); }
});
function undo() { const prev = history.pop(); if(prev === undefined) return; future.push(snap()); state = JSON.parse(prev); if(!obj()) selected = null; syncTop(); prepareAll(); changed(); }
function redo() { const next = future.pop(); if(next === undefined) return; history.push(snap()); state = JSON.parse(next); if(!obj()) selected = null; syncTop(); prepareAll(); changed(); }
$('undo').onclick = undo; $('redo').onclick = redo;

// ------------------------------------------------------------------ export, save, open
function exportSvg() {
 const ready = state.objects.filter(o => geometry.get(o.id));
 if(!ready.length) throw Error('Ajoute au moins un objet avant d’exporter.');
 let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
 for(const o of ready) for(const [x, y] of corners(o)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
 const w = x1 - x0, h = y1 - y0, r = v => Math.round(v * 1e4) / 1e4;
 let body = '';
 for(const o of ready) { const g = geometry.get(o.id); body += `<g transform="${outer(o)}"><g transform="${inner(o, g)}">${shapeMarkup(o, g, false)}</g></g>\n`; }
 const title = (state.name || 'Découpe').replace(/[<&>"]/g, '');
 return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="${NS}" width="${r(w)}in" height="${r(h)}in" viewBox="${r(x0 * PX)} ${r(y0 * PX)} ${r(w * PX)} ${r(h * PX)}">\n<title>${title}</title>\n<g transform="scale(${PX})">\n${body}</g>\n</svg>\n`;
}
function download(name, text, type) { const url = URL.createObjectURL(new Blob([text], {type})), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
$('export').onclick = () => {
 try {
  const out = state.objects.filter(outside).length;
  if(out && !confirm(`${out === 1 ? 'Un objet dépasse' : out + ' objets dépassent'} la zone de coupe du tapis. Exporter quand même ?`)) return;
  download(Geo.fileName(state.name), exportSvg(), 'image/svg+xml');
  status('Fichier exporté. Remets-le à ton enseignant ou ton enseignante pour la découpe.');
 } catch(e) { status(e.message, true); }
};
$('save').onclick = () => { download(Geo.fileName(state.name).replace(/\.svg$/, '') + '.json', JSON.stringify(state), 'application/json'); status('Projet enregistré dans tes téléchargements.'); };
$('open').onclick = () => $('open-file').click();
$('open-file').onchange = async e => {
 const file = e.target.files[0]; e.target.value = ''; if(!file) return;
 try { if(file.size > 2e7) throw Error('Fichier trop grand.'); const next = cleanState(JSON.parse(await file.text())); if(state.objects.length && !confirm('Remplacer le projet affiché ?')) return; const before = snap(); state = next; selected = null; syncTop(); await prepareAll(); commit(before); status('Projet ouvert.'); }
 catch(err) { status('Ouverture refusée : ' + (err.message || 'fichier illisible.'), true); }
};
$('new').onclick = () => { if(state.objects.length && !confirm('Commencer un nouveau projet ? Le projet actuel sera remplacé (tu peux d’abord l’enregistrer).')) return; const before = snap(); state = {...blank(), mat:state.mat, units:state.units}; selected = null; geometry.clear(); syncTop(); commit(before); };
$('project-name').addEventListener('change', e => { const before = snap(); state.name = e.target.value.slice(0, 60); commit(before); });
$('mat').addEventListener('change', e => { const before = snap(); state.mat = e.target.value; commit(before); });
$('units').addEventListener('change', e => { state.units = e.target.value; changed(); });
$('guide-open').onclick = () => $('guide').showModal();
$('about-open').onclick = () => $('about').showModal();
function syncTop() { $('project-name').value = state.name; $('mat').value = state.mat; $('units').value = state.units; }

// ------------------------------------------------------------------ welding and hollowing (one piece to cut)
const later = f => { status('Calcul en cours…'); setTimeout(() => { try { f(); } catch(e) { console.error(e); status('Ce tracé est trop compliqué pour être soudé. Simplifie-le (moins de détails) et réessaie.', true); } }, 30); };
function elementPath(el) {
 const n = a => Number(el.getAttribute(a)) || 0;
 switch(el.localName) {
  case 'path': return el.getAttribute('d') || '';
  case 'rect': {
   const x = n('x'), y = n('y'), w = n('width'), h = n('height'); if(w <= 0 || h <= 0) return '';
   const rx = Math.min(n('rx') || n('ry'), w / 2), ry = Math.min(n('ry') || n('rx'), h / 2);
   if(!rx || !ry) return `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
   return `M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`;
  }
  case 'circle': case 'ellipse': {
   const c = el.localName === 'circle', cx = n('cx'), cy = n('cy'), rx = c ? n('r') : n('rx'), ry = c ? n('r') : n('ry'); if(rx <= 0 || ry <= 0) return '';
   return `M${cx - rx} ${cy}A${rx} ${ry} 0 1 0 ${cx + rx} ${cy}A${rx} ${ry} 0 1 0 ${cx - rx} ${cy}Z`;
  }
  case 'polygon': case 'polyline': {
   const v = (el.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); if(v.length < 6 || v.some(Number.isNaN)) return '';
   let d = `M${v[0]} ${v[1]}`; for(let i = 2; i + 1 < v.length; i += 2) d += `L${v[i]} ${v[i + 1]}`; return d + 'Z';
  }
 }
 return '';
}
/** Filled area of an imported drawing, in its own units (strokes alone cannot be cut as pieces). */
function markupRegion(markup) {
 const probe = document.createElementNS(NS, 'svg'); probe.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;visibility:hidden');
 const g = document.createElementNS(NS, 'g'); g.innerHTML = markup; probe.append(g); document.body.append(probe);
 try {
  const base = g.getCTM().inverse(), bb = g.getBBox(), tol = Math.max(bb.width, bb.height) / 600, parts = [];
  for(const el of g.querySelectorAll('path,rect,circle,ellipse,polygon,polyline')) {
   const cs = getComputedStyle(el); if(cs.fill === 'none') continue;
   const d = elementPath(el); if(!d) continue;
   const m = base.multiply(el.getCTM()), k = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1;
   const rings = Geo.flatten(d, tol / k).map(r => r.map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]));
   if(rings.length) parts.push(cs.fillRule === 'evenodd' ? Geo.evenodd(rings) : Geo.nonzero(rings));
  }
  return Geo.union(...parts);
 } finally { probe.remove(); }
}
function localRegion(o, g) {
 if(!g.region) {
  if(g.markup !== undefined) g.region = markupRegion(o.mono);
  else { const rings = Geo.flatten(g.d, Math.max(g.box.w, g.box.h) / 600); g.region = g.evenodd ? Geo.evenodd(rings) : Geo.nonzero(rings); }
 }
 return g.region;
}
/** Outline of an object on the mat, in inches. */
function worldRegion(o) {
 const g = geometry.get(o.id); if(!g) return [];
 const sx = o.w / g.box.w, sy = o.h / g.box.h, [cx, cy] = centre(o), a = o.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
 return Geo.mapRegion(localRegion(o, g), (px, py) => { let x = (px - g.box.x) * sx - o.w / 2; const y = (py - g.box.y) * sy - o.h / 2; if(o.flip) x = -x; return [cx + x * c - y * s, cy + x * s + y * c]; });
}
const cuttable = o => geometry.get(o.id) && !(o.kind === 'svg' && o.keep);
const boxOf = os => { let b = [Infinity, Infinity, -Infinity, -Infinity]; for(const o of os) for(const [x, y] of corners(o)) b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; return b; };
const boxesTouch = (p, q) => p[0] <= q[2] && q[0] <= p[2] && p[1] <= q[3] && q[1] <= p[3];
/** Replaces some objects by one welded shape. */
function replaceBy(region, color, replaced, message) {
 if(!region.length) { status('Il ne reste rien à découper.', true); return; }
 const [x0, y0, x1, y1] = Geo.regionBox(region), d = Geo.regionPath(region, x0, y0, 100, 2);
 const before = snap(), at = Math.min(...replaced.map(r => state.objects.indexOf(r)));
 const o = {id:uid(), kind:'path', d, x:x0, y:y0, w:x1 - x0, h:y1 - y0, rot:0, flip:false, color};
 state.objects = state.objects.filter(x => !replaced.includes(x)); for(const r of replaced) geometry.delete(r.id);
 state.objects.splice(Math.min(at, state.objects.length), 0, o);
 geometry.set(o.id, {key:geoKey(o), d, box:measure(`<path d="${d}"/>`) || {x:0, y:0, w:(x1 - x0) * 100, h:(y1 - y0) * 100}, evenodd:true});
 selected = o.id; commit(before); status(message);
}
function weld() {
 const o = obj(); if(!o) return;
 if(!cuttable(o)) { status('Décoche « Garder les couleurs d’origine » pour souder ce dessin.', true); return; }
 const col = o.color.toLowerCase(), others = state.objects.filter(x => x !== o && cuttable(x) && x.color.toLowerCase() === col);
 const group = [o]; let region = worldRegion(o), grew = true;
 if(!region.length) { status('Ce dessin est fait de traits seulement : il n’y a pas de pièce à souder.', true); return; }
 while(grew) {
  grew = false;
  for(const x of others) {
   if(group.includes(x) || !boxesTouch(boxOf(group), boxOf([x]))) continue;
   const r = worldRegion(x);
   if(Geo.intersects(region, r)) { group.push(x); region = Geo.union(region, r); grew = true; }
  }
 }
 if(group.length === 1 && o.kind !== 'text' && o.kind !== 'svg' && o.kind !== 'trace') { status('Aucun objet de la même couleur ne touche celui-ci : superpose-les, puis touche Souder.', true); return; }
 replaceBy(region, o.color, group, group.length > 1 ? `${group.length} objets soudés en une seule pièce.` : 'Soudé : les morceaux qui se touchent forment une seule pièce.');
}
function hollow() {
 const o = obj(); if(!o) return;
 if(!cuttable(o)) { status('Décoche « Garder les couleurs d’origine » pour évider ce dessin.', true); return; }
 const base = worldRegion(o), i = state.objects.indexOf(o), box = boxOf([o]);
 const cutters = state.objects.slice(i + 1).filter(x => cuttable(x) && boxesTouch(box, boxOf([x])) && Geo.intersects(base, worldRegion(x)));
 if(!cutters.length) { status('Pose par-dessus cet objet le texte ou la forme à retirer (bouton Devant), puis touche Évider.', true); return; }
 if(!confirm(`Retirer de cet objet la forme de ${cutters.length === 1 ? 'l’objet posé' : `${cutters.length} objets posés`} par-dessus ? ${cutters.length === 1 ? 'Cet objet sera enlevé' : 'Ces objets seront enlevés'} du tapis.`)) { status(''); return; }
 replaceBy(Geo.difference(base, ...cutters.map(worldRegion)), o.color, [o, ...cutters], 'Évidé : la forme est découpée dans l’objet.');
}

// ------------------------------------------------------------------ templates
const TEMPLATES = [
 // Fêtes de l'année (ordre de l'année scolaire)
 {cat:'fetes', nom:'Rentrée', desc:'Pomme, crayon et souhait', items:[{shape:'pomme', cx:2, cy:2, w:2.4, color:'#d62828'}, {shape:'crayon', cx:6, cy:2, w:4, color:'#fcbf49'}, {text:'Bonne rentrée !', font:'chewy', cx:5, cy:4.3, h:0.8, maxW:6.5, color:'#277da1'}]},
 {cat:'fetes', nom:'Action de grâce', desc:'Feuilles d’automne et gland', items:[{shape:'erable', cx:2, cy:2, w:2.6, color:'#f77f00'}, {shape:'feuille', cx:4.9, cy:2.1, h:2.6, rot:20, color:'#fcbf49'}, {shape:'gland', cx:7.4, cy:2, w:1.8, color:'#8d5524'}, {text:'Merci pour tout', font:'pacifico', cx:5, cy:4.6, h:0.9, maxW:6.5, color:'#8d5524'}]},
 {cat:'fetes', nom:'Halloween : citrouille', desc:'Citrouille découpée, chauve-souris', items:[{shape:'citrouille', cx:2.2, cy:2.2, w:3, color:'#f77f00'}, {text:'Bouh !', font:'bangers', cx:6, cy:2.2, h:1.2, maxW:4, color:'#1d1d1b'}, {shape:'chauvesouris', cx:9.6, cy:1.8, w:2.8, color:'#1d1d1b'}]},
 {cat:'fetes', nom:'Halloween : fantômes', desc:'Fantôme, chapeau et chauve-souris', items:[{shape:'fantome', cx:2, cy:2, w:2.4, color:'#ffffff'}, {shape:'chapeausorciere', cx:5.6, cy:2, w:3, color:'#5e60ce'}, {shape:'chauvesouris', cx:9.3, cy:2, w:2.8, color:'#1d1d1b'}, {text:'Joyeuse Halloween', font:'chewy', cx:5.6, cy:4.6, h:0.85, maxW:7.5, color:'#f77f00'}]},
 {cat:'fetes', nom:'Jour du Souvenir', desc:'Coquelicot à porter', items:[{shape:'coquelicot', cx:2, cy:2, w:2.6, color:'#d62828'}, {shape:'cercle', cx:2, cy:2, w:0.8, color:'#1d1d1b'}, {text:'Nous nous souviendrons', font:'archivo', cx:7.2, cy:2, h:0.55, maxW:6.8, color:'#1d1d1b'}]},
 {cat:'fetes', nom:'Diwali', desc:'Lampe diya et souhait', items:[{shape:'diya', cx:2.2, cy:2, w:3, color:'#f77f00'}, {text:'Joyeux Diwali', font:'pacifico', cx:6.8, cy:2, h:0.9, maxW:5.5, color:'#c9a227'}]},
 {cat:'fetes', nom:'Hanoukka', desc:'Étoile et souhait', items:[{shape:'hexagramme', cx:2, cy:2, w:2.6, color:'#277da1'}, {text:'Joyeuse Hanoukka', font:'chewy', cx:6.9, cy:2, h:0.75, maxW:6.4, color:'#277da1'}]},
 {cat:'fetes', nom:'Décorations de Noël', desc:'Boule, sapin, flocon et étoile', items:[{shape:'boule', cx:1.9, cy:1.9, w:2.6, color:'#d62828'}, {shape:'sapin', cx:5, cy:1.9, w:2.6, color:'#38b000'}, {shape:'flocon', cx:8.1, cy:1.9, w:2.6, color:'#277da1'}, {shape:'etoile', cx:1.9, cy:5, w:2.6, color:'#c9a227'}, {text:'Joyeuses fêtes', font:'pacifico', cx:6.4, cy:5, h:1, maxW:5.4, color:'#d62828'}]},
 {cat:'fetes', nom:'Noël : bonhomme et cadeaux', desc:'Bonhomme, cadeau, cloche', items:[{shape:'bonhomme', cx:1.8, cy:2.4, h:3.6, color:'#cfd8dc'}, {shape:'cadeau', cx:4.9, cy:2.6, w:2.4, color:'#d62828'}, {shape:'cloche', cx:8, cy:2.6, w:2.2, color:'#c9a227'}, {text:'Joyeux Noël', font:'lobster', cx:5, cy:5.4, h:1, maxW:6.5, color:'#38b000'}]},
 {cat:'fetes', nom:'Nouvel An', desc:'Étoile filante et chapeau', items:[{shape:'etoilefilante', cx:2, cy:2, w:2.6, color:'#c9a227'}, {text:'Bonne année 2027', font:'chewy', cx:6.4, cy:2, h:0.75, maxW:5.6, color:'#5e60ce'}, {shape:'chapeaufete', cx:10.4, cy:2, w:1.5, color:'#ff70a6'}]},
 {cat:'fetes', nom:'Nouvel An lunaire', desc:'Lanterne et souhait', items:[{shape:'lanterne', cx:2, cy:2.2, w:2.6, color:'#d62828'}, {text:'Bonne année lunaire', font:'archivo', cx:7, cy:2.2, h:0.6, maxW:6.6, color:'#c9a227'}]},
 {cat:'fetes', nom:'Saint-Valentin', desc:'Cœurs et mot doux', items:[{shape:'deuxcoeurs', cx:2.2, cy:2, w:3, color:'#d62828'}, {text:'Je t’aime', font:'pacifico', cx:6.4, cy:2, h:1, maxW:4.4, color:'#ff70a6'}, {shape:'coeur', cx:10.1, cy:2, w:1.4, color:'#ff70a6'}, {text:'Bonne Saint-Valentin', font:'lobster', cx:5.6, cy:4.5, h:0.85, maxW:8, color:'#d62828'}]},
 {cat:'fetes', nom:'Carte de Saint-Valentin', desc:'Devant de carte 5 × 7 po', items:[{shape:'carre', cx:3, cy:4, w:5, h:7, color:'#ff70a6'}, {shape:'coeur', cx:3, cy:3.3, w:2.8, color:'#d62828'}, {text:'Bonne Saint-Valentin', font:'lobster', cx:3, cy:6.1, h:0.6, maxW:4.4, color:'#ffffff'}]},
 {cat:'fetes', nom:'Saint-Patrick', desc:'Trèfle et souhait', items:[{shape:'trefle', cx:2, cy:2, w:2.6, color:'#38b000'}, {text:'Bonne Saint-Patrick', font:'chewy', cx:7, cy:2, h:0.7, maxW:6.6, color:'#38b000'}]},
 {cat:'fetes', nom:'Aïd', desc:'Croissant, étoile et souhait', items:[{shape:'croissantetoile', cx:2, cy:2, w:2.6, color:'#c9a227'}, {text:'Aïd Moubarak', font:'pacifico', cx:6.6, cy:2, h:0.9, maxW:5.6, color:'#2a9d8f'}]},
 {cat:'fetes', nom:'Pâques', desc:'Œuf décoré, lapin et tulipe', items:[{shape:'oeuf', cx:1.8, cy:2, w:2, color:'#fcbf49'}, {shape:'oeufdeco', cx:1.8, cy:2, w:2, color:'#5e60ce'}, {shape:'lapin', cx:4.8, cy:2, h:3, color:'#adb5bd'}, {shape:'tulipe', cx:7.6, cy:2, h:3, color:'#ff70a6'}, {text:'Joyeuses Pâques', font:'lobster', cx:5, cy:4.8, h:0.95, maxW:6.5, color:'#5e60ce'}]},
 {cat:'fetes', nom:'Jour de la Terre', desc:'Planète et feuille', items:[{shape:'cercle', cx:2, cy:2, w:2.6, color:'#277da1'}, {shape:'feuille', cx:2, cy:2, h:2, color:'#38b000'}, {text:'Jour de la Terre', font:'archivo', cx:7, cy:2, h:0.7, maxW:6.6, color:'#38b000'}]},
 {cat:'fetes', nom:'Fête des mères', desc:'Fleurs et papillon', items:[{shape:'fleur', cx:2, cy:2, w:2.6, color:'#ff70a6'}, {shape:'cercle', cx:2, cy:2, w:1, color:'#fcbf49'}, {shape:'tulipe', cx:4.9, cy:2, h:2.8, color:'#d62828'}, {shape:'papillon', cx:7.8, cy:2, w:2.4, color:'#5e60ce'}, {text:'Bonne fête maman', font:'pacifico', cx:5, cy:4.7, h:0.9, maxW:7, color:'#ff70a6'}]},
 {cat:'fetes', nom:'Fête des pères', desc:'Cravate et étoile', items:[{shape:'cravate', cx:1.5, cy:2.2, h:3.4, color:'#277da1'}, {text:'Super papa', font:'bangers', cx:5.6, cy:2.2, h:1.1, maxW:5, color:'#277da1'}, {shape:'etoile', cx:9.4, cy:2.2, w:1.6, color:'#fcbf49'}]},
 {cat:'fetes', nom:'Finissants', desc:'Mortier et félicitations', items:[{shape:'mortier', cx:2.2, cy:2, w:3, color:'#1d1d1b'}, {shape:'medaille', cx:10.2, cy:2.2, h:2.6, color:'#c9a227'}, {text:'Félicitations !', font:'lobster', cx:6.2, cy:2, h:0.95, maxW:5.2, color:'#c9a227'}]},
 {cat:'fetes', nom:'Fête nationale du Québec', desc:'Fleur de lys et souhait', items:[{shape:'fleurdelys', cx:2, cy:2.2, w:2.6, color:'#277da1'}, {text:'Bonne Fête nationale !', font:'chewy', cx:7.1, cy:2.2, h:0.7, maxW:6.8, color:'#277da1'}]},
 {cat:'fetes', nom:'Drapeau du Québec', desc:'Croix blanche et quatre fleurs de lys', items:[{shape:'carre', cx:3.25, cy:2.25, w:6, h:4, color:'#277da1'}, {shape:'carre', cx:3.25, cy:2.25, w:6, h:0.67, color:'#ffffff'}, {shape:'carre', cx:3.25, cy:2.25, w:0.67, h:4, color:'#ffffff'}, ...[[1.6, 1.1], [4.9, 1.1], [1.6, 3.4], [4.9, 3.4]].map(([cx, cy]) => ({shape:'fleurdelys', cx, cy, h:1.15, color:'#ffffff'}))]},
 {cat:'fetes', nom:'Fête du Canada', desc:'Feuille d’érable et souhait', items:[{shape:'erable', cx:2.2, cy:2.2, w:3, color:'#d62828'}, {text:'Bonne fête du Canada !', font:'chewy', cx:7.4, cy:2.2, h:0.7, maxW:6.6, color:'#d62828'}]},
 {cat:'fetes', nom:'Drapeau du Canada', desc:'Bandes rouges et feuille d’érable', items:[{shape:'carre', cx:3.25, cy:1.75, w:6, h:3, color:'#ffffff'}, {shape:'carre', cx:1, cy:1.75, w:1.5, h:3, color:'#d62828'}, {shape:'carre', cx:5.5, cy:1.75, w:1.5, h:3, color:'#d62828'}, {shape:'erable', cx:3.25, cy:1.75, h:2.2, color:'#d62828'}]},
 {cat:'fetes', nom:'Anniversaire', desc:'Gâteau, ballons et chapeau', items:[{shape:'gateau', cx:2, cy:2.4, w:2.6, color:'#ff70a6'}, {shape:'ballon', cx:4.6, cy:2.2, h:2.4, color:'#d62828'}, {shape:'ballon', cx:6, cy:2.6, h:2.4, color:'#277da1'}, {shape:'chapeaufete', cx:8.4, cy:2.5, h:2.6, color:'#5e60ce'}, {text:'Bonne fête !', font:'chewy', cx:5, cy:5.2, h:1, maxW:6, color:'#5e60ce'}]},
 {cat:'fetes', nom:'Semaine des enseignants', desc:'Pomme et merci', items:[{shape:'pomme', cx:2, cy:2, w:2.4, color:'#d62828'}, {text:'Merci prof !', font:'pacifico', cx:6.2, cy:2, h:0.95, maxW:5.4, color:'#d62828'}]},
 // Classe et cadeaux
 {nom:'Porte-clés', desc:'Forme trouée et prénom en vinyle', items:[{shape:'portecles', cx:3, cy:1.8, w:3.4, color:'#277da1'}, {text:'Prénom', font:'pacifico', cx:3.45, cy:1.8, h:0.62, maxW:2.2, color:'#ffffff'}]},
 {nom:'Étiquette de pupitre', desc:'Prénom sur une étiquette', items:[{shape:'etiquette', cx:3, cy:1.5, w:5, h:2, color:'#38b000'}, {text:'Prénom', font:'archivo', cx:3.75, cy:1.5, h:0.8, maxW:2.9, color:'#ffffff'}]},
 {nom:'Signet', desc:'Marque-page avec un mot', items:[{shape:'signet', cx:1.4, cy:3, w:1.7, h:5, color:'#5e60ce'}, {text:'Bonne lecture', font:'chewy', cx:1.4, cy:3.35, h:0.42, maxW:3.4, rot:-90, color:'#ffffff'}]},
 {nom:'Carte de souhaits', desc:'Devant de carte 5 × 7 po', items:[{shape:'carre', cx:3, cy:4, w:5, h:7, color:'#fcbf49'}, {shape:'coeur', cx:3, cy:3.3, w:2.6, color:'#d62828'}, {text:'Merci !', font:'lobster', cx:3, cy:6.1, h:1, maxW:4, color:'#d62828'}]},
 {nom:'Fanions BRAVO', desc:'Banderole de 5 fanions', items:[...'BRAVO'].flatMap((l, k) => [{shape:'fanion', cx:1.4 + k * 2.2, cy:1.7, w:2, h:2.4, color:k % 2 ? '#277da1' : '#d62828'}, {text:l, font:'bangers', cx:1.4 + k * 2.2, cy:1.3, h:0.95, color:'#ffffff'}])},
 {nom:'Macaron', desc:'Médaille de reconnaissance', items:[{shape:'macaron', cx:2, cy:2, w:3.2, color:'#c9a227'}, {shape:'cercle', cx:2, cy:2, w:2.3, color:'#ffffff'}, {text:'Bravo !', font:'chewy', cx:2, cy:2, h:0.62, maxW:1.9, color:'#d62828'}]},
 {nom:'Écusson d’équipe', desc:'Autocollant pour l’équipe', items:[{shape:'ecusson', cx:2, cy:2, w:3, color:'#277da1'}, {shape:'etoile', cx:2, cy:1.35, w:1, color:'#fcbf49'}, {text:'ÉQUIPE', font:'bebas', cx:2, cy:2.45, h:0.6, maxW:2.3, color:'#ffffff'}]},
 {nom:'Mot attaché', desc:'Lettres soudées, une seule pièce', items:[{text:'Merci', font:'pacifico', cx:3.5, cy:1.8, h:1.8, maxW:6, color:'#1d1d1b'}]},
 {nom:'Cœur évidé', desc:'Touche le cœur, puis Évider', items:[{shape:'coeur', cx:2.5, cy:2.2, w:3.6, color:'#ff70a6'}, {text:'Léa', font:'archivo', cx:2.5, cy:1.95, h:0.85, maxW:2.4, color:'#ffffff'}]}
];
function templateObject(it) {
 const o = it.text !== undefined ? {kind:'text', text:it.text, font:it.font || 'archivo', spacing:0, line:1.1, align:'center', weld:!!FONTS[it.font || 'archivo'].cursive} : {kind:'shape', shape:it.shape};
 return Object.assign(o, {id:uid(), rot:it.rot || 0, flip:false, color:it.color || '#1d1d1b', x:0, y:0, w:1, h:1});
}
function fit(it, box) {
 let w = it.w, h = it.h;
 if(w && !h) h = w * box.h / box.w; else if(h && !w) w = h * box.w / box.h;
 if(it.maxW && w > it.maxW) { h = h * it.maxW / w; w = it.maxW; }
 return {w, h, x:it.cx - w / 2, y:it.cy - h / 2};
}
async function useTemplate(t) {
 if(state.objects.length && !confirm(`Remplacer le projet affiché par le modèle « ${t.nom} » ? (Enregistre-le d’abord si tu veux le garder.)`)) return;
 try {
  const objects = [];
  for(const it of t.items) { const o = templateObject(it); Object.assign(o, fit(it, (await prepare(o)).box)); objects.push(o); }
  const before = snap(), next = {...blank(), name:t.nom, mat:state.mat, units:state.units, objects};
  state = next; if(objects.some(outside)) state.mat = 'standard';
  selected = null; syncTop(); commit(before); $('templates').close();
  status(`Modèle « ${t.nom} » : touche un objet pour changer son texte, sa couleur ou sa taille.`);
 } catch { status('Le modèle n’a pas pu être préparé. Recharge la page.', true); }
}
function templateList() {
 const box = $('template-list'), sections = {};
 for(const [cat, title] of [['fetes', 'Fêtes de l’année'], ['classe', 'Classe et cadeaux']]) {
  const h = document.createElement('h3'), grid = document.createElement('div'); h.textContent = title; grid.className = 'template-grid';
  box.append(h, grid); sections[cat] = grid;
 }
 for(const t of TEMPLATES) {
  const list = sections[t.cat || 'classe'];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, art = '';
  for(const it of t.items) {
   let w = it.w || it.maxW || (it.text ? (it.h || 1) * 0.7 * it.text.length : 1), h = it.h;
   if(it.shape) { const g = shapeGeometry({shape:it.shape}); ({w, h} = fit(it, g.box)); art += `<g transform="translate(${it.cx - w / 2} ${it.cy - h / 2}) scale(${w / g.box.w} ${h / g.box.h}) translate(${-g.box.x} ${-g.box.y})"><path d="${g.d}" fill="${it.color}"${g.evenodd ? ' fill-rule="evenodd"' : ''}/></g>`; }
   else { const fs = h * 0.95; art += `<text x="${it.cx}" y="${it.cy + fs * 0.35}" font-size="${fs}" font-weight="700" text-anchor="middle" fill="${it.color}" font-family="${FONTS[it.font].cursive ? 'cursive' : 'sans-serif'}"${it.rot ? ` transform="rotate(${it.rot} ${it.cx} ${it.cy})"` : ''}>${it.text.replace(/[<&>]/g, '')}</text>`; if(it.rot) [w, h] = [h, w]; }
   x0 = Math.min(x0, it.cx - w / 2); y0 = Math.min(y0, it.cy - h / 2); x1 = Math.max(x1, it.cx + w / 2); y1 = Math.max(y1, it.cy + h / 2);
  }
  const b = document.createElement('button'); b.type = 'button';
  b.innerHTML = `<svg viewBox="${x0 - 0.3} ${y0 - 0.3} ${x1 - x0 + 0.6} ${y1 - y0 + 0.6}" aria-hidden="true">${art}</svg><span></span><small></small>`;
  b.querySelector('span').textContent = t.nom; b.querySelector('small').textContent = t.desc;
  b.onclick = () => useTemplate(t);
  list.append(b);
 }
 $('templates-open').onclick = () => $('templates').showModal();
}

// ------------------------------------------------------------------ sending to the teacher (5-digit room on the RÉCIT FP relay: it forwards, stores nothing)
const RELAIS = 'wss://simfp-relais.recitfp1.workers.dev';
function sendStatus(text, kind = '') { const s = $('send-status'); s.textContent = text; s.className = 'send-status ' + kind; }
/** Cuts the file so each message stays under the relay's 8000-character limit. */
function split(text) {
 const parts = []; let i = 0;
 while(i < text.length) { let n = 6000; while(n > 200 && JSON.stringify(text.slice(i, i + n)).length > 6800) n = Math.floor(n * 0.8); parts.push(text.slice(i, i + n)); i += n; }
 return parts;
}
const drain = ws => new Promise(ok => { const t = setInterval(() => { if(ws.bufferedAmount < 64e3 || ws.readyState !== 1) { clearInterval(t); ok(); } }, 40); });
function transmit(code, who, text) {
 return new Promise((ok, fail) => {
  const n = uid().slice(0, 8), parts = split(text);
  let ws, started = false, finished = false, timer = null, problem = 'Pas de réponse. Vérifie le code de la salle et réessaie.';
  const end = err => { if(finished) return; finished = true; clearTimeout(timer); try { ws.close(); } catch { /* already closed */ } err ? fail(err) : ok(); };
  const wait = ms => { clearTimeout(timer); timer = setTimeout(() => end(Error(problem)), ms); };
  try { ws = new WebSocket(`${RELAIS}/decoupe/${code}?role=eleve`); } catch { return fail(Error('Connexion impossible.')); }
  wait(15000);
  const go = async () => {
   if(started) return; started = true; wait(60000); sendStatus('Envoi… 0 %');
   for(let i = 0; i < parts.length && !finished; i++) {
    ws.send(JSON.stringify({type:'fichier', n, i, total:parts.length, nom:(state.name || '').slice(0, 60), qui:who, part:parts[i]}));
    if(ws.bufferedAmount > 256e3) await drain(ws);
    if(i % 4 === 3) sendStatus(`Envoi… ${Math.round(100 * (i + 1) / parts.length)} %`);
   }
   sendStatus('Envoyé : en attente de la confirmation…'); problem = 'L’enseignant n’a pas confirmé la réception. Réessaie.'; wait(20000);
  };
  ws.onmessage = e => {
   let d; try { d = JSON.parse(e.data); } catch { return; }
   if(d.type === 'bienvenue') { if(d.profs > 0) go(); else { problem = 'Aucun enseignant n’a ouvert cette salle. Vérifie le code.'; sendStatus('Salle trouvée : on attend l’enseignant…'); } }
   else if(d.type === 'prof' && d.present) go();
   else if(d.type === 'recu' && d.n === n) end();
   else if(d.type === 'refuse' && d.n === n) end(Error('L’enseignant n’a pas pu lire ce fichier. Exporte-le et remets-le autrement.'));
  };
  ws.onerror = () => end(Error('Connexion au relais impossible. Vérifie Internet, ou exporte le fichier.'));
  ws.onclose = () => end(Error(started ? 'La connexion a été coupée. Réessaie.' : 'Connexion au relais impossible. Vérifie Internet, ou exporte le fichier.'));
 });
}
async function sendToTeacher() {
 const code = $('send-code').value.trim(), who = $('send-who').value.trim().slice(0, 12);
 if(!/^\d{5}$/.test(code)) return sendStatus('Le code de la salle a 5 chiffres.', 'bad');
 if(!who) return sendStatus('Écris ton numéro ou tes initiales.', 'bad');
 let text; try { text = exportSvg(); } catch(e) { return sendStatus(e.message, 'bad'); }
 if(text.length > 2e6) return sendStatus('Ce fichier est trop lourd pour l’envoi (2 Mo au plus) : exporte-le et remets-le autrement.', 'bad');
 try { sessionStorage.setItem('decoupe.envoi', JSON.stringify({code, who})); } catch { /* private mode */ }
 $('send-go').disabled = true; sendStatus('Connexion…');
 try { await transmit(code, who, text); sendStatus('Fichier reçu par ton enseignant ✔', 'ok'); }
 catch(e) { sendStatus(e.message, 'bad'); }
 finally { $('send-go').disabled = false; }
}
$('send-open').onclick = () => {
 try { const last = JSON.parse(sessionStorage.getItem('decoupe.envoi') || 'null'); if(last) { $('send-code').value = last.code || ''; $('send-who').value = last.who || ''; } } catch { /* nothing saved */ }
 sendStatus(''); $('send').showModal(); ($('send-code').value ? $('send-go') : $('send-code')).focus();
};
$('send-go').onclick = sendToTeacher;
$('send-close').onclick = () => $('send').close();
$('send-code').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); });

// teacher password: the relay accepts the teacher role only with this token (same common password as SimFP VR).
// Token = hex PBKDF2-SHA-256(password, "simfp-relais|" + salt of SimFP's acces-enseignant.json, 100 000 rounds),
// as in SimFP VR/relais/jeton-relais.mjs; offered in the protocol header, never in the address.
const ACCES = 'https://simfp.recitfp.qc.ca/acces-enseignant.json', JETON = 'decoupe.jetonProf';
const deb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function pbkdf2(mdp, sel, tours) {
 const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(mdp).normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
 return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2', salt:sel, iterations:tours, hash:'SHA-256'}, k, 256));
}
async function jetonDe(mdp, c) {
 const pre = new TextEncoder().encode('simfp-relais|'), sel = deb64(c.sel), tout = new Uint8Array(pre.length + sel.length);
 tout.set(pre); tout.set(sel, pre.length);
 return [...await pbkdf2(mdp, tout, 100000)].map(b => b.toString(16).padStart(2, '0')).join('');
}
function jetonGarde() {
 try {
  const s = sessionStorage.getItem(JETON); if(s) return s;
  const l = JSON.parse(localStorage.getItem(JETON) || 'null');
  if(l && l.jusqua > Date.now() && l.jeton) return l.jeton;
 } catch { /* private mode */ }
 return '';
}
function oublierJeton() { try { sessionStorage.removeItem(JETON); localStorage.removeItem(JETON); } catch { /* private mode */ } }
let reglageAcces = null;
const lireReglage = () => reglageAcces || (reglageAcces = fetch(ACCES, {cache:'no-cache'}).then(r => { if(!r.ok) throw Error(); return r.json(); }).catch(e => { reglageAcces = null; throw e; }));
/** The teacher token, or the password asked in a small window (null when cancelled). */
function jetonProf() {
 const j = jetonGarde(); if(j) return Promise.resolve(j);
 return new Promise(ok => {
  const d = $('prof'), mdp = $('prof-mdp'), err = $('prof-err'), bouton = $('prof-ok');
  mdp.value = ''; err.textContent = ''; err.className = 'send-status'; bouton.disabled = false;
  const fin = v => { $('prof-form').onsubmit = null; $('prof-annuler').onclick = null; d.onclose = null; if(d.open) d.close(); ok(v); };
  $('prof-annuler').onclick = () => fin(null);
  d.onclose = () => fin(null);
  $('prof-form').onsubmit = async e => {
   e.preventDefault(); err.textContent = 'Vérification…'; bouton.disabled = true;
   try {
    const c = await lireReglage();
    const empreinte = btoa(String.fromCharCode(...await pbkdf2(mdp.value, deb64(c.sel), c.tours)));
    if(empreinte !== c.empreinte) { err.textContent = 'Mot de passe incorrect.'; err.className = 'send-status bad'; bouton.disabled = false; mdp.select(); return; }
    const jt = await jetonDe(mdp.value, c);
    try { if($('prof-retenir').checked) localStorage.setItem(JETON, JSON.stringify({jeton:jt, jusqua:Date.now() + 30 * 864e5})); else sessionStorage.setItem(JETON, jt); } catch { /* private mode: asked again next time */ }
    fin(jt);
   } catch { err.textContent = 'Vérification impossible : vérifiez la connexion Internet.'; err.className = 'send-status bad'; bouton.disabled = false; }
  };
  d.showModal(); mdp.focus();
 });
}

// teacher side
const inbox = {ws:null, code:null, files:new Map(), active:false, online:false, retry:null, jeton:''};
function connectInbox() {
 clearTimeout(inbox.retry);
 let ws; try { ws = inbox.jeton ? new WebSocket(`${RELAIS}/decoupe/${inbox.code}?role=prof`, ['simfp-prof', inbox.jeton]) : new WebSocket(`${RELAIS}/decoupe/${inbox.code}?role=prof`); } catch { inbox.retry = setTimeout(connectInbox, 5000); return; }
 inbox.ws = ws; inbox.online = false; renderInbox();
 ws.onopen = () => { inbox.online = true; renderInbox(); };
 ws.onmessage = e => { if(/"raison":"enseignant"/.test(e.data) && /"type":"refuse"/.test(e.data)) return refusParRelais(); receive(e.data); };
 ws.onclose = () => { if(inbox.ws !== ws) return; inbox.online = false; renderInbox(); if(inbox.active) inbox.retry = setTimeout(connectInbox, 3000); };
}
const reply = (f, type) => { if(inbox.ws && inbox.ws.readyState === 1) inbox.ws.send(JSON.stringify({type, a:f.de, n:f.n})); };
function receive(raw) {
 let d; try { d = JSON.parse(raw); } catch { return; }
 if(!d || d.type !== 'fichier' || typeof d.n !== 'string' || typeof d.de !== 'string' || typeof d.part !== 'string') return;
 const total = Number(d.total), i = Number(d.i);
 if(!Number.isInteger(total) || total < 1 || total > 400 || !Number.isInteger(i) || i < 0 || i >= total) return;
 const key = d.de.slice(0, 16) + ':' + d.n.slice(0, 16);
 let f = inbox.files.get(key);
 if(!f) {
  if(inbox.files.size >= 200) return;
  f = {key, de:d.de, n:d.n, qui:String(d.qui || '?').slice(0, 12), nom:String(d.nom || '').slice(0, 60), parts:new Array(total), got:0, total, at:new Date()};
  inbox.files.set(key, f);
 }
 if(f.done || f.total !== total || f.parts[i] !== undefined) return;
 f.parts[i] = d.part; f.got++;
 if(f.got < total) { if(f.got % 8 === 0) renderInbox(); return; }
 const text = f.parts.join(''); f.parts = null; f.done = true;
 try { const s = sanitizeSvg(text), box = measure(s.colors); if(!box) throw Error(); Object.assign(f, {svg:s, box}); reply(f, 'recu'); status(`Fichier reçu : ${f.qui}${f.nom ? ' · ' + f.nom : ''}`); }
 catch { f.bad = true; reply(f, 'refuse'); }
 renderInbox();
}
function cleanFile(f) { // the student's file, as checked here (nothing else)
 const b = f.box, k = f.svg.scale || 1 / 72, r = v => Math.round(v * 1e4) / 1e4;
 return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="${NS}" width="${r(b.w * k)}in" height="${r(b.h * k)}in" viewBox="${r(b.x)} ${r(b.y)} ${r(b.w)} ${r(b.h)}">${f.svg.colors}</svg>\n`;
}
const fileLabel = f => Geo.fileName(`${f.qui}-${f.nom || 'decoupe'}`);
async function addReceived(f) {
 if(!f.svg) return;
 await add({kind:'svg', colors:f.svg.colors, mono:f.svg.mono, keep:true}, 3, 5, f.svg.scale);
 f.added = true; renderInbox();
}
function saveReceived(f) { if(!f.svg) return; download(fileLabel(f), cleanFile(f), 'image/svg+xml'); f.saved = true; renderInbox(); }
function renderInbox() {
 const files = [...inbox.files.values()], ready = files.filter(f => f.svg);
 $('inbox-badge').classList.toggle('inbox-badge', inbox.active);
 $('inbox-badge').textContent = inbox.active ? `Salle ${inbox.code} · ${ready.length}` : 'Salle enseignant';
 $('inbox-badge').title = inbox.active ? `${ready.length} fichier(s) reçu(s) : ouvrir la liste` : 'Enseignant : ouvrir la salle pour recevoir les fichiers des élèves';
 if(!inbox.active) return;
 $('inbox-code').textContent = inbox.code;
 $('inbox-state').textContent = inbox.online ? (files.length ? `${ready.length} fichier${ready.length > 1 ? 's' : ''} reçu${ready.length > 1 ? 's' : ''}. Les élèves peuvent continuer d’envoyer.` : 'Salle ouverte : les élèves touchent Envoyer et tapent ce code.') : 'Connexion au relais…';
 $('inbox-add-all').disabled = !ready.some(f => !f.added); $('inbox-save-all').disabled = !ready.length;
 const list = $('inbox-list'); list.replaceChildren();
 for(const f of files.slice().reverse()) {
  const row = document.createElement('div'); row.className = 'inbox-item' + (f.added ? ' added' : '');
  const pic = document.createElementNS(NS, 'svg');
  if(f.svg) { pic.setAttribute('viewBox', `${f.box.x} ${f.box.y} ${f.box.w} ${f.box.h}`); pic.innerHTML = f.svg.colors; }
  const info = document.createElement('div'), who = document.createElement('b'), what = document.createElement('small');
  who.textContent = f.qui; what.textContent = f.bad ? 'Fichier illisible : demande à l’élève de l’exporter.' : !f.done ? `Réception… ${Math.round(100 * f.got / f.total)} %` : `${f.nom || 'Sans nom'} · ${f.at.toLocaleTimeString('fr-CA', {hour:'2-digit', minute:'2-digit'})}${f.svg.scale ? ` · ${toUnit(f.box.w * f.svg.scale)} × ${toUnit(f.box.h * f.svg.scale)} ${state.units === 'cm' ? 'cm' : 'po'}` : ''}${f.added ? ' · sur le tapis' : ''}`;
  info.append(who, what);
  const put = document.createElement('button'), save = document.createElement('button');
  put.type = save.type = 'button'; put.textContent = 'Ajouter au tapis'; save.textContent = 'Télécharger';
  put.disabled = save.disabled = !f.svg;
  put.onclick = () => addReceived(f); save.onclick = () => saveReceived(f);
  row.append(pic, info, put, save); list.append(row);
 }
}
function refusParRelais() {
 oublierJeton(); inbox.jeton = '';
 inbox.active = false; clearTimeout(inbox.retry); const ws = inbox.ws; inbox.ws = null; try { ws && ws.close(); } catch { /* closed */ }
 const code = inbox.code; inbox.code = null; renderInbox(); if($('inbox').open) $('inbox').close();
 status('Le relais demande le mot de passe des enseignants pour ouvrir la salle.', true);
 openRoom(code);
}
async function openRoom(garderCode) {
 if($('send').open) $('send').close();
 if(!inbox.active) {
  const j = await jetonProf();
  if(j === null) return; // cancelled
  inbox.jeton = j; inbox.active = true;
  inbox.code = typeof garderCode === 'string' ? garderCode : String(10000 + Math.floor(Math.random() * 90000));
  connectInbox();
 }
 renderInbox(); $('inbox').showModal();
}
$('inbox-open').onclick = () => openRoom();
$('inbox-badge').onclick = () => openRoom();
$('inbox-close').onclick = () => $('inbox').close();
$('inbox-add-all').onclick = async () => { for(const f of inbox.files.values()) if(f.svg && !f.added) await addReceived(f); $('inbox').close(); status('Fichiers ajoutés au tapis à leur taille réelle : place-les pour économiser le matériau.'); };
$('inbox-save-all').onclick = async () => { for(const f of inbox.files.values()) if(f.svg) { saveReceived(f); await new Promise(r => setTimeout(r, 400)); } };
/** Closes the room after confirmation (false when the teacher changed their mind). */
function fermerSalle(question) {
 const unused = [...inbox.files.values()].filter(f => f.svg && !f.added && !f.saved).length;
 if(!confirm(unused ? `${unused} fichier(s) ne sont ni sur le tapis ni téléchargés. ${question}` : question)) return false;
 inbox.active = false; clearTimeout(inbox.retry); const ws = inbox.ws; inbox.ws = null; try { ws && ws.close(); } catch { /* closed */ }
 inbox.files.clear(); inbox.code = null; renderInbox(); $('inbox').close();
 return true;
}
$('inbox-stop').onclick = () => fermerSalle('Fermer la salle ? Les élèves ne pourront plus envoyer avec ce code.');
// Teacher area: logging out closes the room and forgets the password kept on this computer
$('inbox-logout').onclick = () => {
 if(!fermerSalle('Se déconnecter ? La salle sera fermée et le mot de passe sera demandé à la prochaine ouverture.')) return;
 oublierJeton(); inbox.jeton = '';
 status('Espace enseignant déconnecté sur ce poste.');
};

// ------------------------------------------------------------------ start
for(const [id, m] of Object.entries(Geo.MATS)) { const o = document.createElement('option'); o.value = id; o.textContent = m.nom; $('mat').append(o); }
for(const [id, f] of Object.entries(FONTS)) { const o = document.createElement('option'); o.value = id; o.textContent = f.nom; $('f-font').append(o); }
bindPanel(); shapeMenu(); templateList();
try { const saved = localStorage.getItem(KEY); if(saved) state = cleanState(JSON.parse(saved)); } catch { status('Le projet précédent n’a pas pu être relu ; un nouveau projet commence.', true); }
syncTop(); render(); prepareAll();
new ResizeObserver(() => render()).observe($('board'));
addEventListener('beforeunload', e => { if([...inbox.files.values()].some(f => f.svg && !f.added && !f.saved)) { e.preventDefault(); e.returnValue = ''; } });
window.__decoupe = {get state() { return state; }, exportSvg, sanitizeSvg, worldRegion, inbox, receive, useTemplate, TEMPLATES, jetonDe};
