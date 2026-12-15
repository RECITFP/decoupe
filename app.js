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
 return {colors, mono, dropped};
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
  if(!o || !['text','shape','svg','trace'].includes(o.kind)) continue;
  const c = {id:uid(), kind:o.kind, x:num(o.x, -50, 50, 1), y:num(o.y, -50, 50, 1), w:num(o.w, 0.05, 60, 1), h:num(o.h, 0.05, 60, 1), rot:num(o.rot, -3600, 3600, 0), flip:!!o.flip, color:SAFE_COLOR.test(o.color || '') && o.color !== 'none' ? o.color : '#1d1d1b'};
  if(o.kind === 'text') Object.assign(c, {text:String(o.text || 'Texte').slice(0, 300), font:FONTS[o.font] ? o.font : 'archivo', spacing:num(o.spacing, -0.2, 1, 0), line:num(o.line, 0.6, 3, 1.1), align:['left','center','right'].includes(o.align) ? o.align : 'center'});
  if(o.kind === 'shape') { if(!Geo.SHAPES[o.shape]) continue; c.shape = o.shape; }
  if(o.kind === 'svg') { try { Object.assign(c, sanitizeSvg(`<svg xmlns="${NS}">${String(o.colors || '')}</svg>`)); c.keep = !!o.keep; delete c.dropped; } catch { continue; } }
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
 return {d, box:x1 > x0 ? {x:x0, y:y0, w:x1 - x0, h:y1 - y0} : {x:0, y:0, w:1, h:1}, missing};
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
const geoKey = o => o.kind === 'text' ? [o.text, o.font, o.spacing, o.line, o.align].join('|') : o.kind === 'trace' ? [o.src.length, o.src.slice(-40), o.threshold, o.detail, o.invert].join('|') : o.kind === 'shape' ? o.shape : (o.keep ? 'c' : 'm') + o.mono.length;
/** Builds (or rebuilds) the outline; keepScale keeps the letter size when the text changes. */
async function prepare(o, keepScale = false) {
 const key = geoKey(o), old = geometry.get(o.id);
 if(old && old.key === key) return old;
 let g;
 if(o.kind === 'text') g = await textGeometry(o);
 else if(o.kind === 'shape') g = shapeGeometry(o);
 else if(o.kind === 'trace') g = await traceGeometry(o);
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
 const used = [...new Set(state.objects.filter(o => !(o.kind === 'svg' && o.keep)).map(o => o.color.toLowerCase()))];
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
 $('object-title').textContent = {text:'Texte', shape:Geo.SHAPES[o.shape]?.nom || 'Forme', svg:'Dessin importé', trace:'Image tracée'}[o.kind];
 $('text-fields').hidden = o.kind !== 'text'; $('trace-fields').hidden = o.kind !== 'trace'; $('svg-fields').hidden = o.kind !== 'svg';
 const set = (id, v) => { const f = $(id); if(document.activeElement !== f) f.value = v; };
 set('f-x', toUnit(o.x)); set('f-y', toUnit(o.y)); set('f-w', toUnit(o.w)); set('f-h', toUnit(o.h)); set('f-rot', Math.round(((o.rot % 360) + 360) % 360));
 if(o.kind === 'text') {
  set('f-text', o.text); $('f-font').value = o.font; set('f-spacing', o.spacing); set('f-line', o.line);
  document.querySelectorAll('[data-align]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.align === o.align)));
  const g = geometry.get(o.id), f = FONTS[o.font];
  $('font-hint').textContent = (g?.missing ? `Ces caractères n’existent pas dans cette police : ${g.missing}. ` : '') + (f.cursive ? 'Police attachée : dans Design Space, choisis « Souder » pour que les lettres restent ensemble.' : f.stencil ? 'Police pochoir : les ponts gardent l’intérieur des lettres.' : '');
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
 $('f-font').addEventListener('change', e => edit(o => { o.font = e.target.value; }, true));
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
async function add(o, height = 1.2, maxWidth = 6) {
 const before = snap();
 o.id = uid(); o.rot = 0; o.flip = false; o.color = o.color || '#1d1d1b';
 o.w = 1; o.h = 1; o.x = 0; o.y = 0;
 const g = await prepare(o);
 const z = mat().zone; let h = Math.min(height, z.h * 0.9), w = h * g.box.w / g.box.h;
 const limit = Math.min(maxWidth, z.w * 0.9); if(w > limit) { w = limit; h = w * g.box.h / g.box.w; }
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
    await add({kind:'svg', colors:s.colors, mono:s.mono, keep:false}, 3, 5);
    status(s.dropped ? `« ${file.name} » importé. ${s.dropped} élément(s) ignoré(s) (texte ou image intégrée) : convertis-les en tracés dans ton logiciel de dessin.` : `« ${file.name} » importé.`);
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

// ------------------------------------------------------------------ start
for(const [id, m] of Object.entries(Geo.MATS)) { const o = document.createElement('option'); o.value = id; o.textContent = m.nom; $('mat').append(o); }
for(const [id, f] of Object.entries(FONTS)) { const o = document.createElement('option'); o.value = id; o.textContent = f.nom; $('f-font').append(o); }
bindPanel(); shapeMenu();
try { const saved = localStorage.getItem(KEY); if(saved) state = cleanState(JSON.parse(saved)); } catch { status('Le projet précédent n’a pas pu être relu ; un nouveau projet commence.', true); }
syncTop(); render(); prepareAll();
new ResizeObserver(() => render()).observe($('board'));
window.__decoupe = {get state() { return state; }, exportSvg, sanitizeSvg};
