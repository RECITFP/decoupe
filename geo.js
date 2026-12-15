/* Geometry without the DOM: ready-made shapes and image tracing (marching squares).
 * Runs in the browser and in Node (tests). */
(function(root) {
'use strict';
const r2 = v => Math.round(v * 100) / 100;

function star(points, inner) {
 let d = '';
 for(let k = 0; k < points * 2; k++) {
  const a = -Math.PI / 2 + k * Math.PI / points, rad = k % 2 ? 50 * inner : 50;
  d += (k ? 'L' : 'M') + r2(50 + rad * Math.cos(a)) + ' ' + r2(50 + rad * Math.sin(a));
 }
 return d + 'Z';
}
function polygon(n) {
 let d = '';
 for(let k = 0; k < n; k++) { const a = -Math.PI / 2 + Math.PI / n + k * 2 * Math.PI / n; d += (k ? 'L' : 'M') + r2(50 + 50 * Math.cos(a)) + ' ' + r2(50 + 50 * Math.sin(a)); }
 return d + 'Z';
}
const circle = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Shapes drawn in a 100 × 100 box (the box is measured again in the browser). */
const SHAPES = {
 carre: {nom:'Carré', d:'M0 0H100V100H0Z'},
 arrondi: {nom:'Carré arrondi', d:'M18 0H82A18 18 0 0 1 100 18V82A18 18 0 0 1 82 100H18A18 18 0 0 1 0 82V18A18 18 0 0 1 18 0Z'},
 cercle: {nom:'Cercle', d:circle(50, 50, 50)},
 anneau: {nom:'Anneau', d:circle(50, 50, 50) + circle(50, 50, 30), evenodd:true},
 triangle: {nom:'Triangle', d:'M50 0L100 100H0Z'},
 etoile: {nom:'Étoile', d:star(5, 0.45)},
 coeur: {nom:'Cœur', d:'M50 96C20 74 0 54 0 30C0 13 13 0 28 0C38 0 46 5 50 14C54 5 62 0 72 0C87 0 100 13 100 30C100 54 80 74 50 96Z'},
 hexagone: {nom:'Hexagone', d:polygon(6)},
 octogone: {nom:'Octogone', d:polygon(8)},
 fleche: {nom:'Flèche', d:'M0 35H60V10L100 50L60 90V65H0Z'},
 bulle: {nom:'Bulle', d:'M14 0H86A14 14 0 0 1 100 14V60A14 14 0 0 1 86 74H44L22 96L26 74H14A14 14 0 0 1 0 60V14A14 14 0 0 1 14 0Z'},
 etiquette: {nom:'Étiquette', d:'M20 0H100V100H20L0 50Z' + circle(26, 50, 7), evenodd:true},
 nuage: {nom:'Nuage', d:'M24 90A24 24 0 0 1 20 42A30 30 0 0 1 76 30A22 22 0 0 1 80 90Z'},
 lune: {nom:'Lune', d:'M60 0A50 50 0 1 0 100 80A42 42 0 1 1 60 0Z'},
 goutte: {nom:'Goutte', d:'M50 0C50 0 90 46 90 66A40 40 0 0 1 10 66C10 46 50 0 50 0Z'}
};

/**
 * Traces the dark parts of an RGBA image into a filled path (even-odd rule keeps the holes).
 * threshold 0–255 on darkness; smooth: quadratic curves instead of straight segments.
 */
function trace({width, height, data}, {threshold = 128, invert = false, tolerance = 0.7, minArea = 6, smooth = true} = {}) {
 const W = width + 2, H = height + 2, v = new Float32Array(W * H);
 for(let y = 0; y < height; y++) for(let x = 0; x < width; x++) {
  const i = (y * width + x) * 4, a = data[i + 3] / 255;
  const grey = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) * a + 255 * (1 - a);
  let dark = 255 - grey; if(invert) dark = a < 0.05 ? 0 : 255 - dark;
  v[(y + 1) * W + x + 1] = dark;
 }
 const at = (x, y) => v[y * W + x], on = (x, y) => at(x, y) > threshold;
 const point = new Map(), link = new Map();
 const edgePoint = (id, x1, y1, x2, y2) => {
  if(!point.has(id)) { const a = at(x1, y1), b = at(x2, y2), t = a === b ? 0.5 : Math.min(1, Math.max(0, (threshold - a) / (b - a))); point.set(id, [x1 + (x2 - x1) * t - 1, y1 + (y2 - y1) * t - 1]); }
  return id;
 };
 const join = (p, q) => { (link.get(p) || link.set(p, []).get(p)).push(q); (link.get(q) || link.set(q, []).get(q)).push(p); };
 for(let j = 0; j < H - 1; j++) for(let i = 0; i < W - 1; i++) {
  const c = (on(i, j) ? 8 : 0) | (on(i + 1, j) ? 4 : 0) | (on(i + 1, j + 1) ? 2 : 0) | (on(i, j + 1) ? 1 : 0);
  if(c === 0 || c === 15) continue;
  const T = () => edgePoint(`h${i},${j}`, i, j, i + 1, j), B = () => edgePoint(`h${i},${j + 1}`, i, j + 1, i + 1, j + 1);
  const L = () => edgePoint(`v${i},${j}`, i, j, i, j + 1), R = () => edgePoint(`v${i + 1},${j}`, i + 1, j, i + 1, j + 1);
  const centre = (at(i, j) + at(i + 1, j) + at(i + 1, j + 1) + at(i, j + 1)) / 4 > threshold;
  switch(c) {
   case 1: case 14: join(L(), B()); break;
   case 2: case 13: join(B(), R()); break;
   case 3: case 12: join(L(), R()); break;
   case 4: case 11: join(T(), R()); break;
   case 6: case 9: join(T(), B()); break;
   case 7: case 8: join(L(), T()); break;
   case 5: if(centre) { join(L(), B()); join(T(), R()); } else { join(L(), T()); join(B(), R()); } break;
   case 10: if(centre) { join(L(), T()); join(B(), R()); } else { join(L(), B()); join(T(), R()); } break;
  }
 }
 const seen = new Set(), loops = [];
 for(const startId of link.keys()) {
  if(seen.has(startId)) continue;
  const loop = []; let prev = null, cur = startId;
  while(cur && !seen.has(cur)) { seen.add(cur); loop.push(point.get(cur)); const next = link.get(cur).find(n => n !== prev && !seen.has(n)); prev = cur; cur = next; }
  if(loop.length >= 3) loops.push(loop);
 }
 let d = '', x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, count = 0;
 for(const loop of loops) {
  if(Math.abs(area(loop)) < minArea) continue;
  const pts = simplifyClosed(loop, tolerance);
  if(pts.length < 3) continue;
  count++;
  for(const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  d += smooth && pts.length > 4 ? curved(pts) : 'M' + pts.map(([x, y]) => r2(x) + ' ' + r2(y)).join('L') + 'Z';
 }
 return {d, count, box:count ? {x:x0, y:y0, w:x1 - x0, h:y1 - y0} : null};
}
function area(pts) { let s = 0; for(let k = 0; k < pts.length; k++) { const [a, b] = pts[k], [c, e] = pts[(k + 1) % pts.length]; s += a * e - c * b; } return s / 2; }
function curved(pts) {
 const n = pts.length, mid = k => { const [a, b] = pts[k % n], [c, e] = pts[(k + 1) % n]; return [(a + c) / 2, (b + e) / 2]; };
 let [mx, my] = mid(n - 1), d = `M${r2(mx)} ${r2(my)}`;
 for(let k = 0; k < n; k++) { const [px, py] = pts[k], [qx, qy] = mid(k); d += `Q${r2(px)} ${r2(py)} ${r2(qx)} ${r2(qy)}`; }
 return d + 'Z';
}
function simplify(pts, tol) {
 if(pts.length < 3) return pts;
 const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1], len = Math.hypot(bx - ax, by - ay) || 1e-9;
 let worst = 0, at = 0;
 for(let k = 1; k < pts.length - 1; k++) { const [x, y] = pts[k], dist = Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / len; if(dist > worst) { worst = dist; at = k; } }
 if(worst <= tol) return [pts[0], pts[pts.length - 1]];
 const left = simplify(pts.slice(0, at + 1), tol), right = simplify(pts.slice(at), tol);
 return left.slice(0, -1).concat(right);
}
function simplifyClosed(loop, tol) {
 if(tol <= 0 || loop.length < 8) return loop;
 let far = 0, best = 0;
 for(let k = 1; k < loop.length; k++) { const dd = Math.hypot(loop[k][0] - loop[0][0], loop[k][1] - loop[0][1]); if(dd > best) { best = dd; far = k; } }
 const a = simplify(loop.slice(0, far + 1), tol), b = simplify(loop.slice(far).concat([loop[0]]), tol);
 return a.slice(0, -1).concat(b.slice(0, -1));
}

const MATS = {
 standard: {nom:'Tapis 12 × 12 po (Explore, Maker)', w:12, h:12, zone:{x:0.25, y:0.25, w:11.5, h:11.5}},
 long: {nom:'Tapis 12 × 24 po (Explore, Maker)', w:12, h:24, zone:{x:0.25, y:0.25, w:11.5, h:23.5}},
 joyxtra: {nom:'Joy Xtra : tapis 8,5 × 12 po', w:8.5, h:12, zone:{x:0.25, y:0.25, w:8, h:11.5}},
 joy: {nom:'Joy : tapis 4,5 × 6,5 po', w:4.5, h:6.5, zone:{x:0.125, y:0.125, w:4.25, h:6.25}},
 joylong: {nom:'Joy : tapis 4,5 × 12 po', w:4.5, h:12, zone:{x:0.125, y:0.125, w:4.25, h:11.75}}
};

/** Safe file name: letters, digits and dashes, never empty. */
function fileName(name) {
 const base = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50);
 return (base || 'decoupe') + '.svg';
}

root.Geo = {SHAPES, MATS, trace, simplify, area, fileName};
if(typeof module !== 'undefined') module.exports = root.Geo;
})(globalThis);
