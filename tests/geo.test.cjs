const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../geo.js');
const image=(w,h,inside)=>{const data=new Uint8ClampedArray(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,v=inside(x,y)?0:255;data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;}return {width:w,height:h,data};};
test('trace finds a filled square at the right place and size',()=>{
 const r=G.trace(image(40,40,(x,y)=>x>=10&&x<30&&y>=5&&y<25),{smooth:false});
 assert.equal(r.count,1);assert.ok(Math.abs(r.box.x-9.5)<0.6&&Math.abs(r.box.w-20)<1.2&&Math.abs(r.box.h-20)<1.2);
});
test('trace keeps holes (ring = two loops) and drops specks',()=>{
 const ring=G.trace(image(60,60,(x,y)=>{const d=Math.hypot(x-30,y-30);return d<25&&d>12||(x===2&&y===2);}));
 assert.equal(ring.count,2);
 const inv=G.trace(image(20,20,(x,y)=>x<10),{invert:true});assert.equal(inv.count,1);
 assert.equal(G.trace(image(10,10,()=>false)).count,0);
});
test('shapes, mats and safe file names',()=>{
 for(const [id,s] of Object.entries(G.SHAPES))assert.match(s.d,/^M[\d\s.MLHVACQZaz-]+$/,id);
 for(const m of Object.values(G.MATS))assert.ok(m.zone.x+m.zone.w<=m.w&&m.zone.y+m.zone.h<=m.h);
 assert.equal(G.fileName('Équipe Zoé / groupe 3'),'Equipe-Zoe-groupe-3.svg');assert.equal(G.fileName('<<>>'),'decoupe.svg');
});
globalThis.polygonClipping=require('../vendor/polygon-clipping.min.js');
test('flatten reads lines, curves, arcs and packed arc flags',()=>{
 assert.equal(G.flatten('M0 0H10V10H0Z').length,1);
 const c=G.flatten('M0 0a5 5 0 1010 0a5 5 0 1 0-10 0z',0.02)[0];assert.ok(Math.abs(Math.abs(G.area(c))-Math.PI*25)<1.5);
 assert.equal(G.flatten('M0 0C10 0 10 10 0 10Q-5 5 0 0ZM20 0L30 0L25 5Z').length,2);
 assert.throws(()=>G.flatten('M0 0 L x'));
});
test('weld: overlaps merge, holes stay, islands in holes stay (nonzero)',()=>{
 const two=G.nonzero(G.flatten('M0 0H10V10H0ZM5 5H15V15H5Z'));assert.equal(two.length,1);assert.equal(two[0].length,1);
 const ring=G.nonzero(G.flatten('M0 0H10V10H0ZM2 2V8H8V2Z'));assert.equal(ring.length,1);assert.equal(ring[0].length,2);
 assert.equal(G.nonzero(G.flatten('M0 0H30V30H0ZM5 5V25H25V5ZM10 10H20V20H10Z')).length,2);
 assert.equal(G.evenodd(G.flatten('M0 0H30V30H0ZM5 5H25V25H5ZM10 10H20V20H10Z')).length,2);
 const cut=G.difference(G.nonzero(G.flatten('M0 0H10V10H0Z')),G.nonzero(G.flatten('M3 3H7V7H3Z')));assert.equal(cut[0].length,2);
 assert.deepEqual(G.regionBox(two),[0,0,15,15]);
 assert.match(G.regionPath(two,0,0,100),/^M0 0L1000 0/);
});
test('every ready-made shape welds into pieces',()=>{
 for(const [id,s] of Object.entries(G.SHAPES)){const r=G.flatten(s.d);const g=s.evenodd?G.evenodd(r):G.nonzero(r);assert.ok(g.length>=1,id);}
});
