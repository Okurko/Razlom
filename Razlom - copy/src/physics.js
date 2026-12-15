import { G, V, clamp } from './core.js';
export const LIMIT = 118;
// ищет свободное место рядом: отступает от точки в сторону (tx,tz)
export function freeSpot(p, hw, h, tx, tz) {
  const hit=()=>G.solids.some(s=>Math.abs(p.x-s.pos.x)<hw+s.hw && Math.abs(p.z-s.pos.z)<hw+s.hd && p.y<s.pos.y+s.h-0.05 && p.y+h>s.pos.y);
  const dx=tx-p.x, dz=tz-p.z, l=Math.hypot(dx,dz)||1;
  for (let i=0;i<40 && hit();i++) { p.x+=dx/l*0.6; p.z+=dz/l*0.6; }
  return p;
}
// Все тела: pos = центр основания, hw/hd = полуширины, h = высота.
const overlap = (a,b) => Math.abs(a.pos.x-b.pos.x) < a.hw+b.hw && Math.abs(a.pos.z-b.pos.z) < (a.hd??a.hw)+(b.hd??b.hw) && a.pos.y < b.pos.y+b.h && a.pos.y+a.h > b.pos.y;
function eachSolid(self, fn) {
  for (const s of G.solids) if (overlap(self,s)) fn(s);
  for (const p of G.props) if (p!==self && !p.held && !p.soft && overlap(self,p)) fn(p);
}
export function rampHeight(x,z) {
  let y=0;
  for (const r of G.ramps) {
    const dx=x-r.pos.x, dz=z-r.pos.z, c=Math.cos(r.yaw), s=Math.sin(r.yaw);
    const lx=dx*c-dz*s, lz=dx*s+dz*c;
    if (Math.abs(lx)<=r.w/2 && Math.abs(lz)<=r.len/2) y=Math.max(y, r.pos.y + r.height*(0.5-lz/r.len));
  }
  return y;
}
export function moveBody(b, dt, step=0.55) {
  let blocked=false;
  const wasGround=b.onGround;
  const ox=b.pos.x, oz=b.pos.z;
  for (const ax of ['x','z']) {
    const d=b.vel[ax]*dt; if (!d) continue;
    b.pos[ax]+=d;
    eachSolid(b, s=>{
      if (!overlap(b,s)) return;
      const rise=s.pos.y+s.h-b.pos.y;
      if (step && wasGround && rise>0 && rise<=step) { b.pos.y=s.pos.y+s.h+0.001; return; }
      const half = ax==='x' ? b.hw+s.hw : (b.hd??b.hw)+(s.hd??s.hw);
      if (s.mass>0 && !s.frozen) { s.vel[ax] += b.vel[ax]*Math.min(0.5, (b.mass??3)/(s.mass*6)); s.asleep=false; }
      b.pos[ax] = s.pos[ax] - Math.sign(d)*(half+0.002);
      blocked=true;
    });
  }
  // в высокий торец или бок рампы упираемся, а не телепортируемся наверх
  if (rampHeight(b.pos.x,b.pos.z)-b.pos.y>0.9) {
    if (rampHeight(b.pos.x,oz)-b.pos.y<=0.9) b.pos.z=oz; else if (rampHeight(ox,b.pos.z)-b.pos.y<=0.9) b.pos.x=ox; else { b.pos.x=ox; b.pos.z=oz; }
    blocked=true;
  }
  const dy=b.vel.y*dt;
  b.pos.y+=dy; b.onGround=false;
  eachSolid(b, s=>{
    if (!overlap(b,s)) return;
    if (b.pos.y+b.h/2 > s.pos.y+s.h/2) { b.pos.y=s.pos.y+s.h; b.onGround=true; }
    else b.pos.y=s.pos.y-b.h-0.002;
    b.vel.y=0;
  });
  const floor=rampHeight(b.pos.x,b.pos.z);
  if (b.pos.y<=floor) { b.pos.y=floor; if (b.vel.y<0) b.vel.y=0; b.onGround=true; }
  b.pos.x=clamp(b.pos.x,-LIMIT,LIMIT); b.pos.z=clamp(b.pos.z,-LIMIT,LIMIT);
  return blocked;
}
export function rayBox(o, d, b, pad=0) {
  let t0=0, t1=1e9;
  const min=[b.pos.x-b.hw-pad, b.pos.y-pad, b.pos.z-(b.hd??b.hw)-pad];
  const max=[b.pos.x+b.hw+pad, b.pos.y+b.h+pad, b.pos.z+(b.hd??b.hw)+pad];
  const oo=[o.x,o.y,o.z], dd=[d.x,d.y,d.z];
  for (let i=0;i<3;i++) {
    if (Math.abs(dd[i])<1e-8) { if (oo[i]<min[i]||oo[i]>max[i]) return null; continue; }
    let a=(min[i]-oo[i])/dd[i], c=(max[i]-oo[i])/dd[i];
    if (a>c) [a,c]=[c,a];
    t0=Math.max(t0,a); t1=Math.min(t1,c);
    if (t0>t1) return null;
  }
  return t0;
}
// луч против клина рампы: отсекаем отрезок пятью плоскостями в локальных координатах
export function rayRamp(o, d, r) {
  const c=Math.cos(r.yaw), s=Math.sin(r.yaw), px=o.x-r.pos.x, py=o.y-r.pos.y, pz=o.z-r.pos.z;
  const x=px*c-pz*s, z=px*s+pz*c, dx=d.x*c-d.z*s, dz=d.x*s+d.z*c, k=r.height/r.len;
  let t0=0, t1=1e9;
  for (const [dist,rate] of [[x-r.w/2,dx],[-x-r.w/2,-dx],[z-r.len/2,dz],[-py,-d.y],[py+k*z-r.height/2,d.y+k*dz]]) {
    if (Math.abs(rate)<1e-8) { if (dist>0) return null; continue; }
    const t=-dist/rate;
    if (rate<0) t0=Math.max(t0,t); else t1=Math.min(t1,t);
    if (t0>t1) return null;
  }
  return t0;
}
// filter(entity) решает, какие живые цели учитывать
export function raycast(o, d, max=300, filter=null, skip=null) {
  let best={ t:max, target:null };
  const test=(b,target,pad)=>{ const t=rayBox(o,d,b,pad); if (t!==null && t<best.t) best={t,target}; };
  for (const s of G.solids) test(s,null);
  for (const r of G.ramps) { const t=rayRamp(o,d,r); if (t!==null && t>0 && t<best.t) best={t,target:G.props.find(p=>p.ramp===r&&p!==skip)||null}; }
  for (const p of G.props) if (p!==skip && !p.held) test(p,p);
  if (filter) for (const e of G.ents) if (e!==skip && filter(e)) test(e,e,0.08);
  if (filter && filter(G.player) && G.player!==skip && !G.player.vehicle) test(G.player,G.player);
  if (d.y<0) { const t=-o.y/d.y; if (t>0 && t<best.t) best={t,target:null}; }
  best.point=o.clone().addScaledVector(d,best.t);
  return best;
}
export function canSee(a, b) {
  const d=b.clone().sub(a), len=d.length(); if (len<0.1) return true;
  d.divideScalar(len);
  for (const s of G.solids) { const t=rayBox(a,d,s); if (t!==null && t<len) return false; }
  for (const r of G.ramps) { const t=rayRamp(a,d,r); if (t!==null && t>0 && t<len) return false; }
  for (const p of G.props) if (p.h>1.2 && !p.held) { const t=rayBox(a,d,p); if (t!==null && t<len) return false; }
  return true;
}
