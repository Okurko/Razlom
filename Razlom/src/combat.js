import {Kit,template} from './geometry.js';
import { THREE, G, V, rnd, clamp, hostile, glow } from './core.js';
import { raycast } from './physics.js';
import { removeProp } from './props.js';
import { killUnit } from './units.js';
import { killMachine } from './machines.js';
import { burst, flash, puff, blast } from './fx.js';
import { sfx } from './audio.js';
import { netBroadcast, netSendTo } from './net.js';
export const events = { hit(){}, kill(){}, hurtPlayer(){}, death(){} };

export function hurt(t, amount, from, critical=false) {
  if (!t || t.dead || amount<=0) return;
  if(G.raid&&from===G.player&&t.team==='free'&&t!==G.player)return;
  if(from===G.player&&t!==G.player&&!t.isProp){
    if(G.perks.power)amount*=1.35;
    if(critical)amount*=1.8;
  }
  if (from && from!==G.player && t===G.player) amount*=(G.raid?.56:.7)*[.6,1,1.47][G.level];
  if(t===G.player&&G.boost>0&&from)return;
  if (t===G.player) {
    if (G.opt.god || (from && from!==G.player && G.opt.ignore)) return;
    const armor=Math.min(t.ap, amount*0.6);
    t.ap-=armor; t.hp-=amount-armor;
    events.hurtPlayer(from);
    if (t.hp<=0) { t.hp=0; t.dead=true; events.death(); }
    return;
  }
  if (t.isRemotePlayer) {
    if (from===G.player) events.hit(t,amount);
    if (G.netRole==='host'&&!G.opt.god) netSendTo(t.guestId,{type:'dmg',amount,fromPos:from?.pos?.toArray()});
    return;
  }
  if (t.remote) { if (from===G.player) events.hit(t,amount,critical); return; }
  if (t.isProp) {
    t.hp-=amount; t.asleep=false;
    if (t.type==='duck') sfx('squeak',G.player.pos.distanceTo(t.pos));
    if (t.hp<=0) destroyProp(t);
    return;
  }
  // сидя в технике, игрок получает урон через неё
  if (t===G.player.vehicle && G.opt.god) return;
  t.hp-=amount;
  if (from===G.player && t.team!=='free') events.hit(t, amount, critical);
  if (from && from!==G.player && !from.dead && t.kind==='npc' && hostile(t.team,from.team)) t.target=from;
  if (t.hp<=0) {
    if (from===G.player && hostile('free',t.team)) { G.kills++; G.stats.kills++;
      if(critical)G.stats.headshots++;
      G.combo++;G.streakTime=4;G.stats.combo=Math.max(G.stats.combo,G.combo);
      G.charge=Math.min(100,G.charge+13);
      if(G.perks.siphon&&!G.player.dead)G.player.hp=Math.min(100,G.player.hp+9); }
    if (hostile('free',t.team)) events.kill(t,from,critical);
    if (t.kind==='npc') killUnit(t,from); else killMachine(t);
  }
}
export function destroyProp(p) {
  if (p.dead) return;
  removeProp(p, true);
  if (p.def.explosive) G.fuses.push({ t:0.09, pos:p.pos.clone().add(V(0,0.7,0)), r:p.def.blast||7, dmg:p.def.dmg||160 });
}
export function explode(pos, radius=7, dmg=150, from=null) {
  G.stats.booms++;
  const far=G.player.pos.distanceTo(pos);
  sfx('boom',far*.5,pos); flash(pos.clone().add(V(0,1,0)),0xffa040,240);
  blast(pos,radius);
  burst(pos,0xffd23a,26,radius*2,0.14,0.7,14);
  burst(pos,0xff6a18,20,radius*1.6,0.18,0.8,14);
  burst(pos,0x3a332c,14,radius*1.5,0.22,1.3,20);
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
  if (k && !pl.vehicle && G.netRole!=='guest' && (!owner || from===pl || hostile(owner,'free') || from?.isRemotePlayer)) {
    push(pl,11*k); pl.onGround=false;
    hurt(pl, dmg*k*(from===pl?0.18:0.35), from===pl?null:from);
  }
}
const projectileShapes={
  arrow(k){
    k.cyl(.015,.015,.841,0x445263,[0,0,-.014],forward,8);
    k.cyl(.002,.042,.141,0x9aa8ae,[0,0,.474],forward,6);
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      k.box(.008,.064,.156,0xce622b,[.02*Math.sin(a),.02*Math.cos(a),-.331],[0,0,-a]);
    }
  },
  rocket(k){
    k.form([[-1.56,0],[-1.56,.462],[-1.3,.395],[-1.15,.447],[.423,.447],[.914,.563],[1.341,.432],[1.957,.061],[2.032,0]],0x676c4c,undefined,forward,12);
    k.cyl(.48,.48,.154,0xc6883a,[0,0,.274],forward,12);
    for(const n of [-1,1])k.trim(.064,.447,.502,0x606871,[0,n*.51,-1.22]).trim(.447,.064,.5,0x606871,[n*.51,0,-1.22]);
  },
  grenade(k){
    k.cyl(.69,.69,1.1,0x303b38,[0,0,0],forward,12).ball(.669,0x9c9f68,[0,0,.486],[1,1,.873]);
    for(const z of [-.46,.346])k.cyl(.713,.713,.137,0xca9144,[0,0,z],forward,12);
  },
  ice(k){
    k.form([[-1.499,0],[-.382,.782],[.635,.661],[1.47,0]],0x91dbec,undefined,forward,6,'glass');
  },
  fluid(k){
    k.ball(.83,0x6a9c32,[0,0,0],[.921,1.01,1.24]);
    k.ball(.432,0xb7d944,[.41,.34,-.239]);
  },
  pulse(k){
    k.ring(.612,.119,0x95d9ed,[0,0,-.124]);
    k.ring(.448,.072,0x4e91af,[0,0,-.674]);
  }
};
const forward=[Math.PI/2,0,0];
function projectile(o){
  const key=o.arrow?'arrow':o.blast?(o.gravity?'grenade':'rocket'):o.ice?'ice':o.gravity?'fluid':'pulse';
  const mesh=template('shot:'+key,g=>{
    const k=new Kit();projectileShapes[key](k);k.into(g);
    const core=new THREE.Mesh(new THREE.SphereGeometry(1,10,6),new THREE.MeshBasicMaterial());
    core.name='core';
    core.position.z={arrow:.426,rocket:-1.684,grenade:-.544,fluid:.035,ice:0,pulse:.092}[key];
    const R={arrow:.032,rocket:.341,grenade:.595,fluid:.683,ice:.456,pulse:.561}[key];
    core.scale.set(R,R,key==='ice'||key==='pulse'?1.27:R*.83);g.add(core);
    g.traverse(m=>{m.castShadow=m.receiveShadow=false});
  });
  const tint=mesh.getObjectByName('core');
  tint.material=glow(o.color);
  if(!o.arrow)mesh.scale.setScalar(o.size||.12);
  return mesh;
}
export function shoot(pos, dir, o) {
  const mesh=projectile(o);
  mesh.quaternion.setFromUnitVectors(V(0,0,1),dir);
  mesh.position.copy(pos); G.scene.add(mesh);
  G.shots.push({ ...o, mesh, pos:pos.clone(), vel:dir.clone().multiplyScalar(o.speed), life:4 });
  if (G.netRole==='host'&&!o.isNet) netBroadcast({type:'proj',pos:pos.toArray(),dir:dir.toArray(),speed:o.speed,dmg:o.dmg,blast:o.blast,color:o.color,size:o.size,arrow:!!o.arrow,trail:o.trail,ice:o.ice,gravity:o.gravity,team:o.team},G.netExclude);
}
export function updateFuses(dt) {
  for (const f of [...G.fuses]) if ((f.t-=dt)<=0) { G.fuses.splice(G.fuses.indexOf(f),1); explode(f.pos,f.r||7,f.dmg||160,G.player); }
}
export function updateShots(dt) {
  for (let i=G.shots.length-1;i>=0;i--) {
    const s=G.shots[i]; if (!s) continue;
    s.life-=dt; s.vel.y-=(s.gravity||0)*dt;
    const step=s.vel.length()*dt, dir=s.vel.clone().normalize();
    const r=step>0?raycast(s.pos,dir,step,e=>s.owner===G.player?e!==G.player&&(!G.raid||e.team!=='free'):(hostile(s.team,e.team)||(s.netFrom&&e===G.player)), s.owner===G.player?G.player.vehicle:s.owner):{t:1e9,target:null};
    const hit = r.t<step-1e-6 || s.life<=0;
    if (hit) s.pos.copy(r.point||s.pos); else s.pos.addScaledVector(s.vel,dt);
    s.mesh.position.copy(s.pos); s.mesh.lookAt(s.pos.clone().add(dir));
    if (s.trail) { if (s.blast) puff(s.pos,0x9a948c,0.45,0.9,2.2,0.3,0.45); else burst(s.pos,s.trail,2,0.6,0.09,0.4,0,0); }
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
