/* Génère les formes des fêtes (soudées, une pièce chacune) pour geo.js.
 * node outils/formes-fetes.cjs > /tmp/formes.json   (le résultat est collé dans Geo.SHAPES) */
const path = require('path');
globalThis.polygonClipping = require(path.join(__dirname, '../vendor/polygon-clipping.min.js'));
const G = require(path.join(__dirname, '../geo.js'));
const r2 = v => Math.round(v * 100) / 100;
const poly = pts => 'M' + pts.map(([x, y]) => r2(x) + ' ' + r2(y)).join('L') + 'Z';
const ell = (cx, cy, rx, ry = rx, rot = 0, n = 64) => { const a = rot * Math.PI / 180; return poly(Array.from({length:n}, (_, k) => { const t = 2 * Math.PI * k / n, x = rx * Math.cos(t), y = ry * Math.sin(t); return [cx + x * Math.cos(a) - y * Math.sin(a), cy + x * Math.sin(a) + y * Math.cos(a)]; })); };
const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
const R = d => G.nonzero(G.flatten(d, 0.1));
const U = (...ds) => G.union(...ds.map(d => typeof d === 'string' ? R(d) : d));
const minus = (a, ...ds) => G.difference(a, ...ds.map(d => typeof d === 'string' ? R(d) : d));
const mirror = pts => pts.concat(pts.slice().reverse().map(([x, y]) => [100 - x, y]));
const out = {};
const put = (id, nom, geom) => { const pieces = geom.length, holes = geom.some(p => p.length > 1); out[id] = {nom, d:G.regionPath(geom, 0, 0, 1, 2), evenodd:holes, pieces}; };

// Halloween
let citrouille = U(ell(50, 60, 24, 36), ell(31, 61, 24, 34, -8), ell(69, 61, 24, 34, 8), poly([[46, 4], [56, 2], [57, 26], [47, 26]]));
citrouille = minus(citrouille, poly([[26, 48], [40, 48], [33, 36]]), poly([[60, 48], [74, 48], [67, 36]]), poly([[46, 62], [54, 62], [50, 54]]),
 poly([[22, 70], [30, 76], [36, 70], [43, 78], [50, 71], [57, 78], [64, 70], [70, 76], [78, 70], [72, 86], [28, 86]]));
put('citrouille', 'Citrouille', citrouille);
let fantome = U(ell(50, 40, 34), rect(16, 40, 68, 46), ell(27.33, 86, 11.33), ell(50, 86, 11.33), ell(72.67, 86, 11.33));
fantome = minus(fantome, ell(38, 40, 6, 9), ell(62, 40, 6, 9), ell(50, 62, 7, 9));
put('fantome', 'Fantôme', fantome);
const aile = [[44, 40], [30, 26], [16, 22], [0, 30], [8, 40], [4, 52], [16, 50], [20, 62], [30, 54], [38, 62], [46, 58]];
put('chauvesouris', 'Chauve-souris', U(poly(aile), poly(aile.map(([x, y]) => [100 - x, y])), ell(50, 48, 9, 16), ell(50, 32, 9), poly([[42, 30], [43, 18], [48, 26]]), poly([[58, 30], [57, 18], [52, 26]])));
put('chapeausorciere', 'Chapeau de sorcière', U(ell(50, 84, 48, 9), poly([[30, 84], [70, 84], [58, 36], [74, 14], [50, 24], [38, 50]])));

// Noël, hiver, Nouvel An
put('cadeau', 'Cadeau', U(rect(10, 40, 80, 58), rect(4, 26, 92, 16), ell(38, 18, 14, 8, 25), ell(62, 18, 14, 8, -25), ell(50, 24, 6)));
put('bonhomme', 'Bonhomme de neige', minus(U(ell(50, 76, 24), ell(50, 42, 18), ell(50, 15, 13), rect(30, 0, 40, 4), rect(38, -14, 24, 16)), ell(45, 13, 2.4), ell(55, 13, 2.4), ell(50, 38, 2.6), ell(50, 48, 2.6)));
put('cloche', 'Cloche', U('M50 6C30 6 22 24 22 46C22 66 14 74 6 82H94C86 74 78 66 78 46C78 24 70 6 50 6Z', ell(50, 88, 9), ell(50, 6, 6)));
put('ballon', 'Ballon', U(ell(50, 38, 30, 37), poly([[44, 80], [56, 80], [50, 72]])));
put('chapeaufete', 'Chapeau de fête', U(poly([[50, 14], [86, 96], [14, 96]]), ell(50, 10, 10)));
put('etoilefilante', 'Étoile filante', U(R(G.SHAPES.etoile.d.replace(/[\d.]+ [\d.]+/g, m => { const [x, y] = m.split(' ').map(Number); return r2(56 + x * 0.44) + ' ' + r2(y * 0.44); })), poly([[8, 60], [74, 16], [80, 26], [14, 66]]), poly([[2, 82], [74, 22], [80, 30], [8, 88]]), poly([[26, 96], [76, 26], [82, 32], [30, 100]])));

// Saint-Valentin, Pâques, printemps
const coeur = (cx, cy, s, rot = 0) => { const a = rot * Math.PI / 180; return G.SHAPES.coeur.d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => { const px = (x - 50) * s, py = (y - 48) * s; return r2(cx + px * Math.cos(a) - py * Math.sin(a)) + ' ' + r2(cy + px * Math.sin(a) + py * Math.cos(a)); }); };
put('deuxcoeurs', 'Deux cœurs', U(coeur(36, 46, 0.62, -12), coeur(64, 54, 0.62, 12)));
const oeuf = 'M50 0C78 0 92 40 92 62C92 86 74 100 50 100C26 100 8 86 8 62C8 40 22 0 50 0Z';
put('oeuf', 'Œuf', R(oeuf));
put('oeufdeco', 'Œuf décoré', minus(R(oeuf), poly([[16, 50], [24, 44], [37, 52], [50, 44], [63, 52], [76, 44], [84, 50], [84, 58], [76, 52], [63, 60], [50, 52], [37, 60], [24, 52], [16, 58]]), ell(30, 30, 4), ell(50, 22, 4), ell(70, 30, 4), ell(32, 80, 4), ell(50, 86, 4), ell(68, 80, 4)));
put('lapin', 'Lapin', U(ell(50, 70, 28, 26), ell(37, 28, 9, 26, -10), ell(63, 28, 9, 26, 10)));
let fleur = [ell(50, 50, 14)]; for(let k = 0; k < 6; k++) { const a = k * Math.PI / 3 - Math.PI / 2; fleur.push(R(ell(50 + 30 * Math.cos(a), 50 + 30 * Math.sin(a), 20))); }
put('fleur', 'Fleur', U(...fleur));
put('tulipe', 'Tulipe', U('M22 14L36 30L50 8L64 30L78 14C84 34 80 56 50 62C20 56 16 34 22 14Z', rect(47, 56, 6, 44), ell(39, 82, 12, 5, -35), ell(61, 82, 12, 5, 35)));
put('papillon', 'Papillon', U(ell(30, 32, 24, 20, -25), ell(70, 32, 24, 20, 25), ell(34, 70, 16, 14, 25), ell(66, 70, 16, 14, -25), ell(50, 52, 5, 28), poly([[48, 26], [38, 4], [41, 3], [50, 24]]), poly([[52, 26], [62, 4], [59, 3], [50, 24]])));
put('trefle', 'Trèfle', U(coeur(50, 26, 0.42, 0), coeur(27, 50, 0.42, -90), coeur(73, 50, 0.42, 90), ell(50, 48, 9), poly([[48, 52], [53, 52], [62, 98], [57, 100]])));

// Automne, Souvenir, Terre
const erable = [[50, 0], [57, 14], [65, 10], [62, 35], [75, 21], [78, 28], [93, 24], [89, 39], [98, 43], [78, 58], [82, 67], [56, 62], [53, 63], [53, 100]];
put('erable', 'Feuille d’érable', R(poly(mirror(erable).filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]))));
put('feuille', 'Feuille', minus(U('M50 0C82 22 90 62 54 90L53 100H47L46 90C10 62 18 22 50 0Z'), poly([[49, 20], [51, 20], [51.5, 84], [48.5, 84]])));
let coquelicot = []; for(let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; coquelicot.push(R(ell(50 + 20 * Math.cos(a), 50 + 20 * Math.sin(a), 27))); }
put('coquelicot', 'Coquelicot', U(...coquelicot));
put('gland', 'Gland', U('M18 38H82C82 72 66 92 50 98C34 92 18 72 18 38Z', 'M12 40C12 22 28 12 50 12C72 12 88 22 88 40Z', rect(47, 0, 6, 14)));

// Fêtes du monde
put('lanterne', 'Lanterne', minus(U(ell(50, 52, 36, 30), rect(32, 16, 36, 10), rect(32, 80, 36, 8), ell(50, 11, 7), rect(47, 86, 6, 14), poly([[40, 96], [60, 96], [62, 100], [38, 100]])), ell(50, 10, 3.4)));
put('diya', 'Lampe diya', U('M4 60H96C96 84 76 96 50 96C24 96 4 84 4 60Z', 'M50 6C62 22 66 36 60 46C56 52 44 52 40 46C34 36 38 22 50 6Z', rect(47, 50, 6, 12)));
put('hexagramme', 'Étoile à six branches', U(poly([[50, 0], [93.3, 75], [6.7, 75]]), poly([[50, 100], [6.7, 25], [93.3, 25]])));
put('croissantetoile', 'Croissant et étoile', U(minus(R(ell(42, 50, 40)), R(ell(56, 44, 34))), R(G.SHAPES.etoile.d.replace(/[\d.]+ [\d.]+/g, m => { const [x, y] = m.split(' ').map(Number); return r2(60 + x * 0.32) + ' ' + r2(26 + y * 0.32); }))));
const lys = 'M50 0C64 16 66 38 56 58H44C34 38 36 16 50 0Z';
const lysDroite = 'M55 58C58 38 72 26 86 28C100 32 100 50 90 56C92 46 86 40 78 42C70 44 64 52 64 62Z';
const lysGauche = lysDroite.replace(/(-?[\d.]+) (-?[\d.]+)/g, (m, x, y) => r2(100 - x) + ' ' + y);
put('fleurdelys', 'Fleur de lys', U(lys, lysDroite, lysGauche, rect(30, 58, 40, 8), 'M44 66H56L54 82C52 90 48 90 46 82Z', 'M56 62C66 68 76 74 80 84C70 84 60 78 52 72Z', 'M44 62C34 68 24 74 20 84C30 84 40 78 48 72Z'));

// Classe et occasions
put('pomme', 'Pomme', U('M50 28C40 20 14 18 10 46C6 72 26 98 40 96C46 95 48 92 50 92C52 92 54 95 60 96C74 98 94 72 90 46C86 18 60 20 50 28Z', poly([[48, 30], [52, 30], [56, 4], [52, 2]]), ell(62, 16, 12, 6, -30)));
put('crayon', 'Crayon', minus(U(poly([[0, 50], [24, 36], [96, 36], [100, 40], [100, 60], [96, 64], [24, 64]])), rect(80, 40, 2.5, 20), rect(86, 40, 2.5, 20), poly([[24, 39], [26, 39], [26, 61], [24, 61]])));
put('gateau', 'Gâteau', U(rect(8, 60, 84, 36), rect(18, 34, 64, 28), rect(4, 94, 92, 6), rect(47, 16, 6, 20), 'M50 0C56 8 58 13 55 17C53 19 47 19 45 17C42 13 44 8 50 0Z'));
put('mortier', 'Mortier de finissant', U(poly([[50, 10], [100, 32], [50, 54], [0, 32]]), 'M24 40V62C24 72 76 72 76 62V40Z', poly([[86, 34], [90, 34], [91, 70], [85, 70]]), ell(88, 74, 5, 7)));
put('cravate', 'Cravate', U(poly([[38, 0], [62, 0], [58, 16], [42, 16]]), poly([[42, 15], [58, 15], [70, 80], [50, 100], [30, 80]])));
put('medaille', 'Médaille', U(poly([[26, 0], [44, 0], [56, 40], [42, 46]]), poly([[74, 0], [56, 0], [44, 40], [58, 46]]), ell(50, 68, 30)));

for(const [k, v] of Object.entries(out)) if(v.pieces !== 1 && !['diya'].includes(k)) console.error('ATTENTION', k, v.pieces, 'pièces');
console.log(JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, {nom:v.nom, d:v.d, evenodd:v.evenodd}]))));
