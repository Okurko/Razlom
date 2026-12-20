import { THREE, G, V, rnd, clamp } from './core.js';
import { rampHeight } from './physics.js';
import { netBroadcast } from './net.js';
const MAX=1400, dummy=new THREE.Object3D(), col=new THREE.Color();
// эти цвета светятся (огонь, энергия), остальные частицы матовые
const HOT=new Set([0xffd23a,0xff6a18,0x35e0ff,0x8fdcff,0x7fe6ff,0x62f0d0,0xffb040,0xffa040,0xcdf1ff,0xaee8ff,0xffc060,0xff7a30,0xffd27a,0xff7030,0x9cff3a,0x50ff90,0xffe6b0,0xff7a20]);
let pools, tracers=[], lights=[], snow=null, dust=null, blobMesh=null, rain=null, puffs=[], scorches=[], nextScorch=0, soft;
function softTexture() {
  const c=document.createElement('canvas'); c.width=c.height=128;
  const g=c.getContext('2d'), r=g.createRadialGradient(64,64,4,64,64,63);
  r.addColorStop(0,'rgba(255,255,255,1)'); r.addColorStop(0.45,'rgba(255,255,255,.55)'); r.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=r; g.fillRect(0,0,128,128);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t;
}
const cases=[];
export function eject(a,shell){
  const right=V(1,0,0).applyQuaternion(G.camera.quaternion),up=V(0,1,0).applyQuaternion(G.camera.quaternion);
  const c=cases.find(c=>c.t<=0)||cases[0];
  c.m.position.copy(a.o).addScaledVector(a.d,.51).addScaledVector(right,.24).addScaledVector(up,-.16);
  c.m.rotation.set(rnd(3),rnd(3),rnd(3));
  c.v.copy(right).multiplyScalar(rnd(2.65,1.35)).addScaledVector(up,rnd(2.2,1)).addScaledVector(a.d,rnd(1.7,.3));
  c.t=1.8;c.m.visible=true;c.m.scale.setScalar(shell?1.6:1);
  c.m.material.color.set(shell?0xe84a2a:0xeeb754);
}
export function initFx(scene) {
  const brass=new THREE.LatheGeometry([[0,-.031],[.014,-.031],[.014,-.028],[.011,-.027],[.011,-.025],[.013,-.023],[.011,.025],[.009,.029],[.009,.034],[.007,.034],[.007,.011],[0,.01]].map(p=>new THREE.Vector2(...p)),12);
  for(let i=0;i<36;i++){
    const m=new THREE.Mesh(brass,new THREE.MeshStandardMaterial({color:0xeeb754,roughness:.31,metalness:.57}));
    m.visible=false;scene.add(m);cases.push({m,v:V(),t:0});
  }
  const make=(boost)=>{
    const inst=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.6,0), new THREE.MeshBasicMaterial({color:new THREE.Color(boost,boost,boost)}), MAX);
    inst.frustumCulled=false; inst.count=0; inst.setColorAt(0,col.set(0xffffff)); inst.userData.noAO=true;
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (inst.instanceColor) inst.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(inst);
    return { inst, parts:[] };
  };
  pools={ hot:make(3), matte:make(1) };
  const tg=new THREE.BoxGeometry(1,1,1);
  for (let i=0;i<70;i++) {
    const m=new THREE.Mesh(tg, new THREE.MeshBasicMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
    m.visible=false; scene.add(m); tracers.push({m,life:0,max:1});
  }
  for (let i=0;i<4;i++) { const l=new THREE.PointLight(0xffa040,0,30,1.6); scene.add(l); lights.push(l); }
  soft=softTexture();
  for (let i=0;i<110;i++) {
    const s=new THREE.Sprite(new THREE.SpriteMaterial({ map:soft, transparent:true, depthWrite:false }));
    s.visible=false; scene.add(s); puffs.push({ s, life:0, max:1, v:V(), grow:0, alpha:1 });
  }
  const disc=new THREE.PlaneGeometry(1,1); disc.rotateX(-Math.PI/2);
  for (let i=0;i<40;i++) {
    const m=new THREE.Mesh(disc, new THREE.MeshBasicMaterial({ map:soft, color:0x0a0806, transparent:true, opacity:0, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2 }));
    m.visible=false; scene.add(m); scorches.push({ m, life:0 });
  }
  const n=1600, a=new Float32Array(n*3);
  for (let i=0;i<n;i++){ a[i*3]=rnd(60,-60); a[i*3+1]=rnd(30); a[i*3+2]=rnd(60,-60); }
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(a,3));
  snow=new THREE.Points(sg, new THREE.PointsMaterial({color:0xffffff,size:0.2,map:soft,transparent:true,opacity:0.9,depthWrite:false}));
  snow.frustumCulled=false; snow.visible=false; scene.add(snow);
  const dn=450, da=new Float32Array(dn*3);
  for (let i=0;i<dn;i++){ da[i*3]=rnd(55,-55); da[i*3+1]=rnd(14,0.4); da[i*3+2]=rnd(55,-55); }
  const dg=new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(da,3));
  dust=new THREE.Points(dg, new THREE.PointsMaterial({color:0xffd9a8,size:0.09,map:soft,transparent:true,opacity:0.5,depthWrite:false}));
  dust.frustumCulled=false; dust.visible=false; scene.add(dust);
  const blobGeo=new THREE.PlaneGeometry(1,1); blobGeo.rotateX(-Math.PI/2);
  blobMesh=new THREE.InstancedMesh(blobGeo, new THREE.MeshBasicMaterial({map:soft,color:0x000000,transparent:true,opacity:0.42,depthWrite:false}), 420);
  blobMesh.frustumCulled=false; blobMesh.renderOrder=1; blobMesh.count=0;
  blobMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(blobMesh);
  const rc=document.createElement('canvas'); rc.width=16; rc.height=64;
  const rctx=rc.getContext('2d'), rg=rctx.createLinearGradient(0,0,0,64);
  rg.addColorStop(0,'rgba(255,255,255,0)'); rg.addColorStop(0.5,'rgba(255,255,255,0.9)'); rg.addColorStop(1,'rgba(255,255,255,0)');
  rctx.fillStyle=rg; rctx.fillRect(6,0,4,64);
  const rt2=new THREE.CanvasTexture(rc);
  const rn=1300, ra=new Float32Array(rn*3);
  for (let i=0;i<rn;i++){ ra[i*3]=rnd(42,-42); ra[i*3+1]=rnd(26,0); ra[i*3+2]=rnd(42,-42); }
  const rgd=new THREE.BufferGeometry(); rgd.setAttribute('position',new THREE.BufferAttribute(ra,3));
  rain=new THREE.Points(rgd,new THREE.PointsMaterial({color:0x9fc4e8,size:0.7,map:rt2,transparent:true,opacity:0.5,depthWrite:false}));
  rain.frustumCulled=false; rain.visible=false; scene.add(rain);
}
export function setSnow(on){ snow.visible=on; }
export function setDust(on){ if (dust) dust.visible=on; }
export function setRain(on){ if (rain) rain.visible=on; }
export function burst(pos, color, count=10, speed=6, size=0.12, life=0.6, grav=16, up=0.4) {
  const list=(HOT.has(color)?pools.hot:pools.matte).parts;
  for (let i=0;i<count;i++) {
    if (list.length>=MAX) list.shift();
    list.push({ p:pos.clone(), v:V(rnd(1,-1),rnd(1,-1)+up,rnd(1,-1)).multiplyScalar(speed*rnd(1,0.3)), c:color, s:size*rnd(1.4,0.6), life:life*rnd(1.2,0.6), max:life, g:grav });
  }
}
export function puff(pos, color, size, life, grow=1.5, rise=1, alpha=0.55, hot=0) {
  const p=puffs.find(p=>p.life<=0) || puffs[0];
  p.s.position.copy(pos); p.s.scale.setScalar(size); p.s.material.color.set(color); if (hot) p.s.material.color.multiplyScalar(hot);
  p.s.material.blending=hot?THREE.AdditiveBlending:THREE.NormalBlending; p.s.material.opacity=alpha; p.s.material.rotation=rnd(6.3);
  p.s.visible=true; p.life=p.max=life; p.grow=grow*size; p.alpha=alpha; p.v.set(rnd(0.6,-0.6),rise*rnd(1.3,0.5),rnd(0.6,-0.6));
}
export function scorch(pos, size) {
  let gy=Math.max(0,rampHeight(pos.x,pos.z));
  for (const s of G.solids) if (Math.abs(pos.x-s.pos.x)<=s.hw&&Math.abs(pos.z-s.pos.z)<=s.hd) { const top=s.pos.y+s.h; if (top<=pos.y+0.6&&top>gy) gy=top; }
  if (pos.y>gy+2.4) return;
  const s=scorches[nextScorch++%scorches.length];
  s.m.position.set(pos.x, gy+0.03+(nextScorch%40)*0.0004, pos.z); s.m.scale.setScalar(size); s.m.rotation.y=rnd(6.3); s.m.visible=true; s.life=30;
}
// полноценный взрыв: вспышка, клубы огня и дыма, след на земле
export function blast(pos, radius) {
  puff(pos, 0xffe6b0, radius*1.1, 0.14, 1.2, 0, 1, 4);
  for (let i=0;i<7;i++) puff(pos.clone().add(V(rnd(1,-1),rnd(1),rnd(1,-1)).multiplyScalar(radius*0.22)), i%2?0xff7a20:0xffb040, radius*rnd(0.5,0.3), rnd(0.45,0.25), 1.4, 1.5, 0.85, 2.2);
  for (let i=0;i<9;i++) puff(pos.clone().add(V(rnd(1,-1),rnd(1),rnd(1,-1)).multiplyScalar(radius*0.3)), i%2?0x2b2724:0x55504a, radius*rnd(0.55,0.3), rnd(2.4,1.2), 1.3, 1.8, 0.6);
  scorch(pos, radius*1.1);
}
export function flash(pos, color=0xffa040, power=60) {
  const l=lights.reduce((a,b)=>a.intensity<b.intensity?a:b);
  l.position.copy(pos); l.color.set(color); l.intensity=power;
}
export function tracer(a, b, color=0xffd27a, width=0.035, life=0.07, netFlag=true) {
  const t=tracers.find(t=>t.life<=0) || tracers[0];
  const len=a.distanceTo(b); if (len<0.01) return;
  t.m.position.copy(a).add(b).multiplyScalar(0.5); t.m.lookAt(b);
  t.m.scale.set(width,width,len); t.m.material.color.set(color).multiplyScalar(1.6); t.m.visible=true; t.life=t.max=life;
  if (netFlag&&G.netRole==='host') netBroadcast({type:'tracer',a:a.toArray(),b:b.toArray(),color,width},G.netExclude);
}
export function updateFx(dt, center) {
  for(const c of cases)if(c.t>0){
    c.t-=dt;c.v.y-=15*dt;c.m.position.addScaledVector(c.v,dt);
    const p=c.m.position;
    if(p.y<.017){p.y=.017;c.v.y=Math.abs(c.v.y)*.32;c.v.x*=.73;c.v.z*=.73}
    if(Math.abs(c.v.y)>.18){c.m.rotation.z+=dt*18;c.m.rotation.x+=dt*13}
    if(c.t<=0)c.m.visible=false;
  }
  for (const { inst, parts } of Object.values(pools)) {
    for (let i=parts.length-1;i>=0;i--) {
      const q=parts[i]; q.life-=dt;
      if (q.life<=0) { parts.splice(i,1); continue; }
      q.v.y-=q.g*dt; q.p.addScaledVector(q.v,dt);
      if (q.p.y<0.03){ q.p.y=0.03; q.v.set(0,0,0); }
    }
    let n=0;
    for (const q of parts) {
      dummy.position.copy(q.p); dummy.scale.setScalar(q.s*clamp(q.life/q.max*1.6,0,1)); dummy.rotation.set(q.life*7,q.life*5,0); dummy.updateMatrix();
      inst.setMatrixAt(n,dummy.matrix); inst.setColorAt(n,col.set(q.c)); n++;
    }
    inst.count=n; inst.instanceMatrix.needsUpdate=true; if (inst.instanceColor) inst.instanceColor.needsUpdate=true;
  }
  if (blobMesh) {
    let bn=0;
    const addBlob=(e,diam)=>{
      if (bn>=420) return;
      const gy=Math.max(0,rampHeight(e.pos.x,e.pos.z)), hAbove=e.pos.y-gy;
      if (hAbove>14) return;
      const sc=diam*Math.max(0.45,1-hAbove*0.03);
      dummy.position.set(e.pos.x,gy+0.05,e.pos.z); dummy.rotation.set(0,0,0); dummy.scale.set(sc,1,sc); dummy.updateMatrix();
      blobMesh.setMatrixAt(bn++,dummy.matrix);
    };
    for (const e of G.ents) {
      if (e.dead) continue;
      if (e.kind==='air') { if (e.pos.y<=20) addBlob(e,e.hw*4); }
      else if (e.kind==='npc') addBlob(e,e.hw*4.6);
      else addBlob(e,e.hw*3.2);
    }
    for (const p of G.props) if (!p.dead && p.mass>0 && !p.held && !p.frozen) addBlob(p,(p.hw+p.hd)*1.9);
    blobMesh.count=bn; blobMesh.instanceMatrix.needsUpdate=true;
  }
  for (const t of tracers) if (t.life>0) { t.life-=dt; t.m.material.opacity=Math.max(0,t.life/t.max); if (t.life<=0) t.m.visible=false; }
  for (const p of puffs) if (p.life>0) {
    p.life-=dt; if (p.life<=0) { p.s.visible=false; continue; }
    const k=p.life/p.max;
    p.s.position.addScaledVector(p.v,dt); p.v.multiplyScalar(Math.exp(-1.2*dt));
    p.s.scale.addScalar(p.grow*dt); p.s.material.opacity=p.alpha*Math.min(1,k*1.6);
  }
  for (const s of scorches) if (s.life>0) { s.life-=dt; s.m.material.opacity=0.8*clamp(s.life/6,0,1); if (s.life<=0) s.m.visible=false; }
  for (const l of lights) l.intensity=Math.max(0, l.intensity-dt*(240+l.intensity*2.5));
  if (snow.visible) {
    const a=snow.geometry.attributes.position.array;
    for (let i=0;i<a.length;i+=3){ a[i+1]-=dt*3; a[i]+=dt*1.2; if (a[i+1]<0){a[i+1]=30;a[i]-=36;} if(a[i]>60)a[i]-=120; const dy=a[i+1]-1.65; if (a[i]*a[i]+dy*dy+a[i+2]*a[i+2]<1.44) a[i+1]=30; }
    snow.position.set(center.x,0,center.z); snow.geometry.attributes.position.needsUpdate=true;
  }
  if (dust?.visible) {
    const a=dust.geometry.attributes.position.array;
    for (let i=0;i<a.length;i+=3){
      const dy=a[i+1]-1.65;
      if (a[i]*a[i]+dy*dy+a[i+2]*a[i+2]<1.44) { a[i]=-55+Math.random()*4; a[i+1]=0.4+Math.random()*13; a[i+2]=rnd(55,-55); }
      a[i]+=dt*0.8; a[i+1]+=Math.sin(a[i]*1.7+i)*dt*0.3;
      if (a[i]>55) a[i]-=110; if (a[i+1]>14) a[i+1]=0.4; if (a[i+1]<0.2) a[i+1]=14;
    }
    dust.position.set(center.x,0,center.z); dust.geometry.attributes.position.needsUpdate=true;
  }
  if (rain?.visible) {
    const a=rain.geometry.attributes.position.array;
    for (let i=0;i<a.length;i+=3){
      a[i+1]-=dt*26; a[i]+=dt*3;
      const dy=a[i+1]-1.65;
      if (a[i]*a[i]+dy*dy+a[i+2]*a[i+2]<1.44) a[i+1]=26;
      if (a[i+1]<0) a[i+1]=26;
      if (a[i]>42) a[i]-=84;
    }
    rain.position.set(center.x,0,center.z); rain.geometry.attributes.position.needsUpdate=true;
  }
}
export function clearFx() {
  for(const c of cases){c.t=0;c.m.visible=false}
  if (pools) for (const { inst, parts } of Object.values(pools)) { parts.length=0; inst.count=0; }
  for (const p of puffs) { p.life=0; p.s.visible=false; }
  for (const s of scorches) { s.life=0; s.m.visible=false; }
  for (const t of tracers) { t.life=0; t.m.visible=false; }
  for (const l of lights) l.intensity=0;
}
