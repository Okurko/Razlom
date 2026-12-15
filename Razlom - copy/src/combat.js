import { THREE, G, V, rnd, clamp, hostile, glow } from './core.js';
import { raycast } from './physics.js';
import { removeProp } from './props.js';
import { killUnit } from './units.js';
import { killMachine } from './machines.js';
import { burst, flash } from './fx.js';
import { sfx } from './audio.js';
export const events = { hit(){}, kill(){}, hurtPlayer(){}, death(){} };

export function hurt(t, amount, from) {
  if (!t || t.dead || amount<=0) return;
  if (from && from!==G.player && t===G.player) amount*=0.7;
  if (t===G.player) {
    if (G.opt.god || (from && from!==G.player && G.opt.ignore)) return;
    const armor=Math.min(t.ap, amount*0.6);
    t.ap-=armor; t.hp-=amount-armor;
    events.hurtPlayer(from);
    if (t.hp<=0) { t.hp=0; t.dead=true; events.death(); }
    return;
  }
  if (t.isProp) {
    t.hp-=amount; t.asleep=false;
    if (t.hp<=0) destroyProp(t);
    return;
  }
  // сидя в технике, игрок получает урон через неё
  if (t===G.player.vehicle && G.opt.god) return;
  t.hp-=amount;
  if (from===G.player && t.team!=='free') events.hit(t, amount);
  if (from && from!==G.player && !from.dead && t.kind==='npc' && hostile(t.team,from.team)) t.target=from;
  if (t.hp<=0) {
    if (from===G.player && hostile('free',t.team)) G.kills++;
    if (hostile('free',t.team)) events.kill(t);
    if (t.kind==='npc') killUnit(t); else killMachine(t);
  }
}
export function destroyProp(p) {
  if (p.dead) return;
  removeProp(p, true);
  if (p.def.explosive) G.fuses.push({ t:0.09, pos:p.pos.clone().add(V(0,0.7,0)) });
}
export function explode(pos, radius=7, dmg=150, from=null) {
  const far=G.player.pos.distanceTo(pos);
  sfx('boom', far*0.5); flash(pos.clone().add(V(0,1,0)),0xffa040,240);
  burst(pos,0xffd23a,26,radius*1.7,0.35,0.45,4);
  burst(pos,0xff6a18,30,radius*1.4,0.45,0.6,6);
  burst(pos,0x3a3a3a,18,radius*0.7,0.7,1.6,-2);
  G.shake=Math.max(G.shake, clamp(1-far/40,0,1)*0.6);
  const push=(t,k)=>{ if (t.vel) { const d=t.pos.clone().add(V(0,t.h/2,0)).sub(pos).normalize(); t.vel.addScaledVector(d, k); t.vel.y+=k*0.4; if (t.kind==='npc') t.leaping=0.5; } };
  const falloff=t=>{ const d=Math.max(0, t.pos.clone().add(V(0,Math.min(t.h/2,2),0)).distanceTo(pos)-t.hw); return d<radius?1-d/radius*0.75:0; };
  const owner = from && from.team;
  for (const e of [...G.ents]) {
    const k=falloff(e); if (!k || (owner && !hostile(owner,e.team) && from!==G.player)) continue;
    if (e.kind==='npc' && e.def.body!=='walker') push(e,14*k);
    hurt(e, dmg*k, from);
  }
  for (const p of [...G.props]) {
    const k=falloff(p); if (!k) continue;
    if (p.mass>0 && !p.frozen) { push(p, 20*k/Math.sqrt(p.mass)); p.thrown=true; }
    hurt(p, dmg*k*0.8, from);
  }
  const pl=G.player, k=falloff(pl);
  if (k && !pl.vehicle && (!owner || from===pl || hostile(owner,'free'))) {
    push(pl,11*k); pl.onGround=false;
    hurt(pl, dmg*k*(from===pl?0.18:0.35), from===pl?null:from);
  }
}
const sphere=new THREE.SphereGeometry(1,8,8), arrowGeo=new THREE.BoxGeometry(0.06,0.06,1), shotMats=new Map();
function shotMat(o) {
  const k=(o.arrow?'a:':'b:')+o.color;
  if (!shotMats.has(k)) shotMats.set(k, o.arrow?glow(o.color):new THREE.MeshBasicMaterial({color:o.color}));
  return shotMats.get(k);
}
export function shoot(pos, dir, o) {
  const mesh=new THREE.Mesh(o.arrow?arrowGeo:sphere, shotMat(o));
  if (!o.arrow) mesh.scale.setScalar(o.size||0.12);
  mesh.position.copy(pos); G.scene.add(mesh);
  G.shots.push({ ...o, mesh, pos:pos.clone(), vel:dir.clone().multiplyScalar(o.speed), life:4 });
}
export function updateFuses(dt) {
  for (const f of [...G.fuses]) if ((f.t-=dt)<=0) { G.fuses.splice(G.fuses.indexOf(f),1); explode(f.pos,7,160,G.player); }
}
export function updateShots(dt) {
  for (let i=G.shots.length-1;i>=0;i--) {
    const s=G.shots[i]; if (!s) continue;
    s.life-=dt; s.vel.y-=(s.gravity||0)*dt;
    const step=s.vel.length()*dt, dir=s.vel.clone().normalize();
    const r=step>0?raycast(s.pos,dir,step,e=>s.owner===G.player?e!==G.player:hostile(s.team,e.team), s.owner===G.player?G.player.vehicle:s.owner):{t:1e9,target:null};
    const hit = r.t<step-1e-6 || s.life<=0;
    if (hit) s.pos.copy(r.point||s.pos); else s.pos.addScaledVector(s.vel,dt);
    s.mesh.position.copy(s.pos); s.mesh.lookAt(s.pos.clone().add(dir));
    if (s.trail) burst(s.pos,s.trail,2,0.6,0.14,0.45,0,0);
    if (hit) {
      G.shots.splice(i,1); G.scene.remove(s.mesh);
      if (s.blast) explode(s.pos.clone(), s.blast, s.dmg, s.owner);
      else {
        burst(s.pos,s.color,6,4,0.07,0.3);
        if (r.target) { hurt(r.target,s.dmg,s.owner); if (s.ice && r.target.kind==='npc') r.target.slow=3.5; }
      }
    }
  }
}
