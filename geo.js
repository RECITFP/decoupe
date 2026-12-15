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
 goutte: {nom:'Goutte', d:'M50 0C50 0 90 46 90 66A40 40 0 0 1 10 66C10 46 50 0 50 0Z'},
 ecusson: {nom:'Écusson', d:'M0 0H100V45C100 75 78 92 50 100C22 92 0 75 0 45Z'},
 macaron: {nom:'Macaron', d:'M-0.5 50L-0.24 48.06L0.5 46.25L1.7 44.7L3.25 43.5L5.06 42.76L7 42.5L8.67 42.72L8.68 42.67L7.65 42.54L5.84 41.79L4.29 40.6L3.1 39.04L2.35 37.23L2.09 35.29L2.35 33.35L3.1 31.54L4.29 29.99L5.84 28.8L7.65 28.05L9.59 27.79L11.53 28.05L13.11 28.7L11.76 27.66L10.56 26.11L9.82 24.3L9.56 22.36L9.82 20.42L10.56 18.61L11.76 17.06L13.31 15.86L15.12 15.12L17.06 14.86L19 15.12L20.81 15.86L22.36 17.06L22.99 17.87L23.02 17.83L22 16.51L21.26 14.7L21 12.76L21.26 10.82L22 9.01L23.2 7.46L24.75 6.27L26.56 5.52L28.5 5.26L30.44 5.52L32.25 6.27L33.8 7.46L35 9.01L35.64 10.59L35.7 10.57L35.29 9.59L35.03 7.65L35.29 5.71L36.04 3.9L37.23 2.35L38.78 1.16L40.59 0.41L42.53 0.15L44.47 0.41L46.28 1.16L47.84 2.35L49.03 3.9L49.78 5.71L50 7.42L50.22 5.71L50.97 3.9L52.16 2.35L53.72 1.16L55.53 0.41L57.47 0.15L59.41 0.41L61.22 1.16L62.77 2.35L63.96 3.9L64.71 5.71L64.97 7.65L64.71 9.59L64.3 10.57L64.36 10.59L65 9.01L66.2 7.46L67.75 6.27L69.56 5.52L71.5 5.26L73.44 5.52L75.25 6.27L76.8 7.46L78 9.01L78.74 10.82L79 12.76L78.74 14.7L78 16.51L76.98 17.83L77.01 17.87L77.64 17.06L79.19 15.86L81 15.12L82.94 14.86L84.88 15.12L86.69 15.86L88.24 17.06L89.44 18.61L90.18 20.42L90.44 22.36L90.18 24.3L89.44 26.11L88.24 27.66L86.89 28.7L88.47 28.05L90.41 27.79L92.35 28.05L94.16 28.8L95.71 29.99L96.9 31.54L97.65 33.35L97.91 35.29L97.65 37.23L96.9 39.04L95.71 40.6L94.16 41.79L92.35 42.54L91.32 42.67L91.33 42.72L93 42.5L94.94 42.76L96.75 43.5L98.3 44.7L99.5 46.25L100.24 48.06L100.5 50L100.24 51.94L99.5 53.75L98.3 55.3L96.75 56.5L94.94 57.24L93 57.5L91.33 57.28L91.32 57.33L92.35 57.46L94.16 58.21L95.71 59.4L96.9 60.96L97.65 62.77L97.91 64.71L97.65 66.65L96.9 68.46L95.71 70.01L94.16 71.2L92.35 71.95L90.41 72.21L88.47 71.95L86.89 71.3L88.24 72.34L89.44 73.89L90.18 75.7L90.44 77.64L90.18 79.58L89.44 81.39L88.24 82.94L86.69 84.14L84.88 84.88L82.94 85.14L81 84.88L79.19 84.14L77.64 82.94L77.01 82.13L76.98 82.17L78 83.49L78.74 85.3L79 87.24L78.74 89.18L78 90.99L76.8 92.54L75.25 93.73L73.44 94.48L71.5 94.74L69.56 94.48L67.75 93.73L66.2 92.54L65 90.99L64.36 89.41L64.3 89.43L64.71 90.41L64.97 92.35L64.71 94.29L63.96 96.1L62.77 97.65L61.22 98.84L59.41 99.59L57.47 99.85L55.53 99.59L53.72 98.84L52.16 97.65L50.97 96.1L50.22 94.29L50 92.58L49.78 94.29L49.03 96.1L47.84 97.65L46.28 98.84L44.47 99.59L42.53 99.85L40.59 99.59L38.78 98.84L37.23 97.65L36.04 96.1L35.29 94.29L35.03 92.35L35.29 90.41L35.7 89.43L35.64 89.41L35 90.99L33.8 92.54L32.25 93.73L30.44 94.48L28.5 94.74L26.56 94.48L24.75 93.73L23.2 92.54L22 90.99L21.26 89.18L21 87.24L21.26 85.3L22 83.49L23.02 82.17L22.99 82.13L22.36 82.94L20.81 84.14L19 84.88L17.06 85.14L15.12 84.88L13.31 84.14L11.76 82.94L10.56 81.39L9.82 79.58L9.56 77.64L9.82 75.7L10.56 73.89L11.76 72.34L13.11 71.3L11.53 71.95L9.59 72.21L7.65 71.95L5.84 71.2L4.29 70.01L3.1 68.46L2.35 66.65L2.09 64.71L2.35 62.77L3.1 60.96L4.29 59.4L5.84 58.21L7.65 57.46L8.68 57.33L8.67 57.28L7 57.5L5.06 57.24L3.25 56.5L1.7 55.3L0.5 53.75L-0.24 51.94ZM13.54 28.96L13.66 29.04L13.68 29.01ZM13.54 71.04L13.68 70.99L13.66 70.96ZM49.98 8L50 8L50.02 8L50 7.88ZM49.98 92L50 92.12L50.02 92L50 92ZM86.32 29.01L86.34 29.04L86.46 28.96ZM86.32 70.99L86.46 71.04L86.34 70.96Z'},
 fanion: {nom:'Fanion', d:'M0 0H100V10L50 100L0 10Z'},
 portecles: {nom:'Porte-clés', d:'M18 0H88A12 12 0 0 1 100 12V28A12 12 0 0 1 88 40H18A20 20 0 0 1 18 0Z' + circle(15, 20, 6), evenodd:true},
 signet: {nom:'Signet', d:'M0 0H34V100L17 86L0 100Z' + circle(17, 10, 4.5), evenodd:true},
 sapin: {nom:'Sapin', d:'M4 84L31.18 58L14 58L35.6 34L22 34L50 0L78 34L64.4 34L86 58L68.82 58L96 84L58 84L58 100L42 100L42 84Z'},
 boule: {nom:'Boule de Noël', d:'M10 60L10.19 56.08L10.77 52.2L11.72 48.39L13.04 44.69L14.72 41.14L16.74 37.78L19.08 34.62L21.72 31.72L24.62 29.08L27.78 26.74L31.14 24.72L34.69 23.04L38.39 21.72L40 21.32L40 12L44.27 12L44.18 11.89L43.53 10.68L43.13 9.37L43 8L43.13 6.63L43.53 5.32L44.18 4.11L45.05 3.05L46.11 2.18L47.32 1.53L48.63 1.13L50 1L51.37 1.13L52.68 1.53L53.89 2.18L54.95 3.05L55.82 4.11L56.47 5.32L56.87 6.63L57 8L56.87 9.37L56.47 10.68L55.82 11.89L55.73 12L60 12L60 21.32L61.61 21.72L65.31 23.04L68.86 24.72L72.22 26.74L75.38 29.08L78.28 31.72L80.92 34.62L83.26 37.78L85.28 41.14L86.96 44.69L88.28 48.39L89.23 52.2L89.81 56.08L90 60L89.81 63.92L89.23 67.8L88.28 71.61L86.96 75.31L85.28 78.86L83.26 82.22L80.92 85.38L78.28 88.28L75.38 90.92L72.22 93.26L68.86 95.28L65.31 96.96L61.61 98.28L57.8 99.23L53.92 99.81L50 100L46.08 99.81L42.2 99.23L38.39 98.28L34.69 96.96L31.14 95.28L27.78 93.26L24.62 90.92L21.72 88.28L19.08 85.38L16.74 82.22L14.72 78.86L13.04 75.31L11.72 71.61L10.77 67.8L10.19 63.92ZM46.6 8L46.72 8.88L47.06 9.7L47.6 10.4L48.3 10.94L49.12 11.28L50 11.4L50.88 11.28L51.7 10.94L52.4 10.4L52.94 9.7L53.28 8.88L53.4 8L53.28 7.12L52.94 6.3L52.4 5.6L51.7 5.06L50.88 4.72L50 4.6L49.12 4.72L48.3 5.06L47.6 5.6L47.06 6.3L46.72 7.12Z', evenodd:true},
 flocon: {nom:'Flocon', d:'M6.68 29.03L10.18 22.97L22.42 30.04L22.42 22L25.62 22L25.62 31.88L34.54 37.03L34.54 32L37.74 32L37.74 38.88L44.64 42.87L45.5 42.21L46.5 41.8L46.5 33.83L40.54 30.39L42.14 27.61L46.5 30.13L46.5 19.83L37.94 14.89L39.54 12.11L46.5 16.13L46.5 2L53.5 2L53.5 16.13L60.46 12.11L62.06 14.89L53.5 19.83L53.5 30.13L57.86 27.61L59.46 30.39L53.5 33.83L53.5 41.8L54.5 42.21L55.36 42.87L62.26 38.88L62.26 32L65.46 32L65.46 37.03L74.38 31.88L74.38 22L77.58 22L77.58 30.04L89.82 22.97L93.32 29.03L81.08 36.09L88.04 40.11L86.44 42.89L77.88 37.95L68.96 43.09L73.32 45.61L71.72 48.39L65.75 44.95L58.86 48.93L59 50L58.86 51.07L65.75 55.05L71.72 51.61L73.32 54.39L68.96 56.91L77.88 62.05L86.44 57.11L88.04 59.89L81.08 63.91L93.32 70.97L89.82 77.03L77.58 69.96L77.58 78L74.38 78L74.38 68.12L65.46 62.97L65.46 68L62.26 68L62.26 61.12L55.36 57.13L54.5 57.79L53.5 58.2L53.5 66.17L59.46 69.61L57.86 72.39L53.5 69.87L53.5 80.17L62.06 85.11L60.46 87.89L53.5 83.87L53.5 98L46.5 98L46.5 83.87L39.54 87.89L37.94 85.11L46.5 80.17L46.5 69.87L42.14 72.39L40.54 69.61L46.5 66.17L46.5 58.2L45.5 57.79L44.64 57.13L37.74 61.12L37.74 68L34.54 68L34.54 62.97L25.62 68.12L25.62 78L22.42 78L22.42 69.96L10.18 77.03L6.68 70.97L18.92 63.91L11.96 59.89L13.56 57.11L22.12 62.05L31.04 56.91L26.68 54.39L28.28 51.61L34.25 55.05L41.14 51.07L41 50L41.14 48.93L34.25 44.95L28.28 48.39L26.68 45.61L31.04 43.09L22.12 37.95L13.56 42.89L11.96 40.11L18.92 36.09ZM46 50L46.14 51.04L46.54 52L47.17 52.83L48 53.46L48.96 53.86L50 54L51.04 53.86L52 53.46L52.83 52.83L53.46 52L53.86 51.04L54 50L53.86 48.96L53.46 48L52.83 47.17L52 46.54L51.04 46.14L50 46L48.96 46.14L48 46.54L47.17 47.17L46.54 48L46.14 48.96Z', evenodd:true}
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

// ------------------------------------------------------------------ welding: outlines → polygons → union / difference
const PC = () => root.polygonClipping || (typeof require === 'function' ? require('./vendor/polygon-clipping.min.js') : null);

/** Reads SVG path data into closed rings of points (curves and arcs flattened to within tol). */
function flatten(d, tol = 0.25) {
 const rings = [], re = /([MmLlHhVvCcSsQqTtAaZz])|([-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?)/g;
 const tokens = []; let m;
 while((m = re.exec(d))) tokens.push(m[1] ? {c:m[1]} : m[2]);
 let k = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, qx = 0, qy = 0, ring = null, last = '';
 const isNum = () => k < tokens.length && typeof tokens[k] === 'string';
 const nb = () => { if(!isNum()) throw Error('tracé illisible'); return Number(tokens[k++]); };
 const flag = () => { // flags may be packed: "a5 5 0 1010 10"
  const t = tokens[k]; if(typeof t !== 'string' || !/^[01]/.test(t)) throw Error('tracé illisible');
  if(t.length === 1) k++; else tokens[k] = t.slice(1);
  return Number(t[0]);
 };
 const close = () => { if(ring && ring.length > 2) rings.push(ring); ring = null; };
 const to = (nx, ny) => { if(!ring) ring = [[x, y]]; ring.push([nx, ny]); x = nx; y = ny; };
 const steps = len => Math.max(2, Math.min(64, Math.ceil(Math.sqrt(len / tol))));
 const cubic = (x1, y1, x2, y2, x3, y3) => {
  const x0 = x, y0 = y, n = steps(Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2));
  for(let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; to(u*u*u*x0 + 3*u*u*t*x1 + 3*u*t*t*x2 + t*t*t*x3, u*u*u*y0 + 3*u*u*t*y1 + 3*u*t*t*y2 + t*t*t*y3); }
 };
 const quad = (x1, y1, x2, y2) => {
  const x0 = x, y0 = y, n = steps(Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1));
  for(let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; to(u*u*x0 + 2*u*t*x1 + t*t*x2, u*u*y0 + 2*u*t*y1 + t*t*y2); }
 };
 const arc = (rx, ry, phi, large, sweep, x2, y2) => { // SVG spec, appendix F.6
  const x1 = x, y1 = y; rx = Math.abs(rx); ry = Math.abs(ry);
  if(!rx || !ry || (x1 === x2 && y1 === y2)) return to(x2, y2);
  const p = phi * Math.PI / 180, c = Math.cos(p), s = Math.sin(p);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, x1p = c * dx + s * dy, y1p = -s * dx + c * dy;
  const lam = x1p * x1p / (rx * rx) + y1p * y1p / (ry * ry); if(lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  const num = rx*rx*ry*ry - rx*rx*y1p*y1p - ry*ry*x1p*x1p, den = rx*rx*y1p*y1p + ry*ry*x1p*x1p;
  const co = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx, ccx = c * cxp - s * cyp + (x1 + x2) / 2, ccy = s * cxp + c * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry); let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if(!sweep && dt > 0) dt -= 2 * Math.PI; else if(sweep && dt < 0) dt += 2 * Math.PI;
  const r = Math.max(rx, ry), step = tol < r ? 2 * Math.acos(1 - tol / r) : Math.PI / 2, n = Math.max(2, Math.min(200, Math.ceil(Math.abs(dt) / step)));
  for(let i = 1; i <= n; i++) { const t = t1 + dt * i / n, ex = rx * Math.cos(t), ey = ry * Math.sin(t); i === n ? to(x2, y2) : to(c * ex - s * ey + ccx, s * ex + c * ey + ccy); }
 };
 while(k < tokens.length) {
  if(typeof tokens[k] === 'object') cmd = tokens[k++].c;
  else if(!cmd) throw Error('tracé illisible');
  const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
  if(C === 'Z') { close(); x = sx; y = sy; last = 'Z'; continue; }
  if(C === 'M') { close(); x = nb() + ox; y = nb() + oy; sx = x; sy = y; ring = [[x, y]]; cmd = rel ? 'l' : 'L'; last = 'M'; continue; }
  if(C === 'L') to(nb() + ox, nb() + oy);
  else if(C === 'H') to(nb() + ox, y);
  else if(C === 'V') to(x, nb() + oy);
  else if(C === 'C') { const a = nb() + ox, b = nb() + oy, c2 = nb() + ox, d2 = nb() + oy, e = nb() + ox, f = nb() + oy; cubic(a, b, c2, d2, e, f); cx = c2; cy = d2; }
  else if(C === 'S') { const a = 'CS'.includes(last) ? 2 * x - cx : x, b = 'CS'.includes(last) ? 2 * y - cy : y, c2 = nb() + ox, d2 = nb() + oy, e = nb() + ox, f = nb() + oy; cubic(a, b, c2, d2, e, f); cx = c2; cy = d2; }
  else if(C === 'Q') { const a = nb() + ox, b = nb() + oy, e = nb() + ox, f = nb() + oy; quad(a, b, e, f); qx = a; qy = b; }
  else if(C === 'T') { const a = 'QT'.includes(last) ? 2 * x - qx : x, b = 'QT'.includes(last) ? 2 * y - qy : y, e = nb() + ox, f = nb() + oy; quad(a, b, e, f); qx = a; qy = b; }
  else if(C === 'A') { const rx = nb(), ry = nb(), phi = nb(), large = flag(), sweep = flag(), e = nb() + ox, f = nb() + oy; arc(rx, ry, phi, large, sweep, e, f); }
  else throw Error('tracé illisible');
  last = C;
 }
 close();
 return rings.map(r => { const out = [r[0]]; for(const p of r) { const q = out[out.length - 1]; if(Math.abs(p[0] - q[0]) > 1e-9 || Math.abs(p[1] - q[1]) > 1e-9) out.push(p); } return out; }).filter(r => r.length > 2 && Math.abs(area(r)) > 1e-9);
}
const ringBox = r => { let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity; for(const [x, y] of r) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); e = Math.max(e, y); } return [a, b, c, e]; };
const touch = (p, q) => p[0] <= q[2] && q[0] <= p[2] && p[1] <= q[3] && q[1] <= p[3];
/** Groups rings whose boxes overlap (directly or through others): each group can be filled on its own. */
function clusters(rings) {
 const boxes = rings.map(ringBox), parent = rings.map((_, i) => i), find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
 for(let i = 0; i < rings.length; i++) for(let j = i + 1; j < rings.length; j++) if(touch(boxes[i], boxes[j])) parent[find(i)] = find(j);
 const groups = new Map(); rings.forEach((r, i) => { const g = find(i); (groups.get(g) || groups.set(g, []).get(g)).push(r); });
 return [...groups.values()];
}
/** Region filled by rings under the nonzero rule (fonts, most drawings): overlaps merge, opposite loops are holes. */
function nonzero(rings) {
 const pc = PC(), parts = [];
 for(const group of clusters(rings)) {
  if(group.length === 1) { parts.push([[group[0]]]); continue; }
  let levels = new Map(); // winding number → region (disjoint)
  const put = (map, n, g) => { if(g.length) map.set(n, map.has(n) ? pc.union(map.get(n), g) : g); };
  for(const ring of group) {
   const R = [[ring]], s = area(ring) >= 0 ? 1 : -1, next = new Map(), seen = [];
   for(const [n, g] of levels) { put(next, n, pc.difference(g, R)); put(next, n + s, pc.intersection(g, R)); seen.push(g); }
   put(next, s, seen.length ? pc.difference(R, ...seen) : R);
   levels = next;
  }
  const filled = [...levels].filter(([n]) => n !== 0).map(([, g]) => g);
  if(filled.length) parts.push(filled.length > 1 ? pc.union(...filled) : filled[0]);
 }
 return parts.length ? (parts.length > 1 ? pc.union(...parts) : parts[0]) : [];
}
/** Region under the even-odd rule (traced images, rings with holes). */
function evenodd(rings) { if(!rings.length) return []; const pc = PC(); return rings.length > 1 ? pc.xor(...rings.map(r => [[r]])) : [[rings[0]]]; }
const union = (...geoms) => { const g = geoms.filter(x => x && x.length); return g.length > 1 ? PC().union(...g) : g[0] || []; };
const difference = (a, ...b) => { const g = b.filter(x => x && x.length); return g.length ? PC().difference(a, ...g) : a; };
const intersects = (a, b) => a.length && b.length && PC().intersection(a, b).length > 0;
const mapRegion = (geom, f) => geom.map(poly => poly.map(ring => ring.map(([x, y]) => f(x, y))));
function regionBox(geom) { let b = [Infinity, Infinity, -Infinity, -Infinity]; for(const poly of geom) { const r = ringBox(poly[0]); b = [Math.min(b[0], r[0]), Math.min(b[1], r[1]), Math.max(b[2], r[2]), Math.max(b[3], r[3])]; } return b; }
/** Region → path data (even-odd), moved by (-dx, -dy) and scaled by k. */
function regionPath(geom, dx = 0, dy = 0, k = 1, digits = 3) {
 const f = 10 ** digits, n = v => Math.round(v * f) / f;
 let d = '';
 for(const poly of geom) for(const ring of poly) { const pts = ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring; d += 'M' + pts.map(([x, y]) => n((x - dx) * k) + ' ' + n((y - dy) * k)).join('L') + 'Z'; }
 return d;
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

root.Geo = {SHAPES, MATS, trace, simplify, area, fileName, flatten, nonzero, evenodd, union, difference, intersects, mapRegion, regionBox, regionPath};
if(typeof module !== 'undefined') module.exports = root.Geo;
})(globalThis);
