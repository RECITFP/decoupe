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
