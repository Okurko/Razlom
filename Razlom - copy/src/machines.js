import { THREE, G, V, rnd, clamp, box, mat, glow, hostile } from './core.js';
import { moveBody, raycast, canSee, LIMIT } from './physics.js';
import { targetsFor, aimPoint, removeEnt } from './units.js';
import { shoot, explode, hurt } from './combat.js';
import { burst, tracer, flash } from './fx.js';
import { sfx } from './audio.js';
import { machineModel } from './models.js';

export const MACHINES = {
  buggy:  { name:'Багги',      kind:'car',    hp:350,  speed:30, turn:1.9, hw:1.3, h:1.7, color:0xd1601f, gun:{ rate:0.09, dmg:14, hitscan:true, snd:'smg' } },
  tank:   { name:'Танк',       kind:'car',    hp:1200, speed:13, turn:1.1, hw:2,   h:2.8, color:0x4b5a3c, gun:{ rate:1.1, dmg:220, blast:7, speed:110, snd:'rocket' } },
  jet:    { name:'Штурмовик',  kind:'air',    hp:300,  speed:40, hw:2.2, h:1.4, color:0xc7ccd1, gun:{ rate:0.13, dmg:18, blast:2, speed:170, snd:'pulse' } },
  turret: { name:'Турель',     kind:'turret', hp:300,  hw:0.9, h:1.9, color:0x3b4650, gun:{ rate:0.14, dmg:11, hitscan:true, snd:'smg' } }
};
export function addMachine(type, team, pos, yaw=0) {
  const d=MACHINES[type]; if (!d) return null;
  const list=G.ents.filter(e=>e.kind!=='npc'); if (list.length>=24) removeEnt(list.find(e=>e!==G.player.vehicle));
  const m=machineModel(type,d.color,team);
  const p=pos.clone(); if (d.kind==='air') p.y=Math.max(p.y,1);
  const e={ kind:d.kind, type, def:d, team, mesh:m.g, turret:m.turret, wheels:m.wheels, pos:p, vel:V(), hw:d.hw, h:d.h, hp:d.hp, maxHp:d.hp, mass:30,
    yaw, speed:0, cd:0, think:0, target:null, sees:false, center:p.clone(), angle:rnd(6), autopilot:d.kind==='air', alt:rnd(34,22) };
  m.g.position.copy(p); m.g.rotation.y=yaw; G.scene.add(m.g); G.ents.push(e);
  return e;
}
export function fireMachine(e, aim) {
  if (e.cd>0) return;
  const w=e.def.gun; e.cd=w.rate;
  const from=e.pos.clone().add(V(0, e.kind==='air'?0.3:e.type==='tank'?2.2:e.type==='buggy'?2.15:1.55, 0));
  const dir=aim.clone().sub(from).normalize();
  from.addScaledVector(dir, e.type==='tank'?4.6:e.hw+1);
  const owner=G.player.vehicle===e?G.player:e;
  const far=G.player.pos.distanceTo(e.pos);
  if (w.hitscan) {
    dir.x+=rnd(0.015,-0.015); dir.y+=rnd(0.015,-0.015); dir.z+=rnd(0.015,-0.015); dir.normalize();
    const r=raycast(from,dir,160,o=>hostile(e.team,o.team)&&!(o===G.player&&G.opt.ignore),e);
    tracer(from,r.point,0xffd27a,0.05);
    if (r.target) hurt(r.target,w.dmg,owner); else burst(r.point,0xbbbbbb,3,3,0.06,0.25);
  } else {
    shoot(from,dir,{ speed:w.speed, dmg:w.dmg, team:e.team, blast:w.blast, color:0xffb040, size:0.18, owner });
  }
  flash(from,0xffb050, e.type==='tank'?90:14); sfx(w.snd, far);
}
function aimTurret(e, point, dt) {
  if (!e.turret) return;
  const p=point.clone().sub(e.pos).sub(V(0,e.turret.position.y,0));
  const yaw=Math.atan2(p.x,p.z)-e.mesh.rotation.y;
  const cur=e.turret.rotation.y, diff=Math.atan2(Math.sin(yaw-cur),Math.cos(yaw-cur));
  e.turret.rotation.order='YXZ';
  e.turret.rotation.y=cur+clamp(diff,-4*dt,4*dt);
  e.turret.rotation.x=clamp(-Math.atan2(p.y,Math.hypot(p.x,p.z)),-1.2,0.35);
}
export function updateMachine(e, dt, input) {
  const d=e.def, driven=G.player.vehicle===e;
  e.cd-=dt;
  if (e.kind==='air') {
    if (driven) {
      e.speed=clamp(e.speed+input.z*28*dt, 0, d.speed);
      const dir=input.aimDir.clone();
      const lift=e.speed<12?0:1;
      e.vel.copy(dir).multiplyScalar(e.speed);
      if (!lift) e.vel.y=e.pos.y>0?-7:Math.max(0,e.vel.y);
      e.pos.addScaledVector(e.vel,dt);
      e.yaw=G.player.yaw+Math.PI;
      e.mesh.rotation.set(-Math.asin(clamp(dir.y,-1,1))*(lift?1:0), e.yaw, clamp(input.x*-0.6-input.turn*3,-0.8,0.8), 'YXZ');
      e.pos.x+=Math.cos(G.player.yaw)*input.x*10*dt; e.pos.z-=Math.sin(G.player.yaw)*input.x*10*dt;
    } else if (e.autopilot && !G.opt.noai) {
      e.angle+=0.45*dt;
      const goal=V(e.center.x+Math.cos(e.angle)*40, e.alt, e.center.z+Math.sin(e.angle)*40);
      const step=goal.sub(e.pos); const l=step.length(); if (l>1) step.multiplyScalar(Math.min(1,26*dt/l));
      e.pos.add(step); e.yaw=Math.atan2(step.x,step.z);
      e.mesh.rotation.set(0,e.yaw,-0.3,'YXZ');
    } else if (e.pos.y>0) { e.pos.y=Math.max(0,e.pos.y-8*dt); e.mesh.rotation.x*=0.9; e.mesh.rotation.z*=0.9; }
    e.pos.y=clamp(e.pos.y,0,90); e.pos.x=clamp(e.pos.x,-LIMIT,LIMIT); e.pos.z=clamp(e.pos.z,-LIMIT,LIMIT);
    for (const s of G.solids) if (Math.abs(e.pos.x-s.pos.x)<s.hw+1 && Math.abs(e.pos.z-s.pos.z)<s.hd+1 && e.pos.y<s.h) e.pos.y=s.h;
  } else if (e.kind==='car') {
    if (driven) {
      const max=d.speed;
      e.speed+=input.z*(e.type==='tank'?10:22)*dt;
      if (!input.z) e.speed*=Math.exp(-1.6*dt);
      e.speed=clamp(e.speed,-max*0.4,max);
      const grip=e.type==='tank'?1:clamp(Math.abs(e.speed)/8,0,1)*Math.sign(e.speed||1);
      e.yaw-=input.x*d.turn*grip*dt;
      G.player.yaw-=input.x*d.turn*grip*dt;
    } else e.speed*=Math.exp(-2.5*dt);
    e.vel.x=Math.sin(e.yaw)*e.speed; e.vel.z=Math.cos(e.yaw)*e.speed; e.vel.y-=22*dt;
    const before=Math.abs(e.speed);
    if (moveBody(e,dt,0.9)) {
      if (before>12) { sfx('thud', G.player.pos.distanceTo(e.pos)); G.shake=Math.max(G.shake,0.2); }
      e.speed*=0.4;
    }
    if (before>6) for (const o of [...G.ents]) if (o.kind==='npc' && hostile(e.team,o.team) && o.def.body!=='walker' && o.pos.distanceTo(e.pos)<e.hw+o.hw+0.7) {
      o.vel.set(Math.sin(e.yaw)*e.speed, 8, Math.cos(e.yaw)*e.speed); o.leaping=0.6;
      hurt(o, before*(e.type==='tank'?22:7), driven?G.player:e);
    }
    e.mesh.position.copy(e.pos); e.mesh.rotation.y=e.yaw;
    for (const w of e.wheels) w.rotation.x+=e.speed*dt/0.55;
    if (driven) aimTurret(e,input.aim,dt);
  }
  e.mesh.position.copy(e.pos);
  // автоматический огонь без игрока
  if (!driven && !G.opt.noai && e.type!=='buggy' && (e.kind!=='air'||e.autopilot)) {
    e.think-=dt;
    if (e.think<=0) { e.think=0.4; const r=targetsFor(e, e.kind==='air'?95:60); e.target=r.sees?r.target:null; }
    const t=e.target;
    if (t && !t.dead) {
      const p=aimPoint(t); aimTurret(e,p,dt);
      if (e.cd<=0) { fireMachine(e,p); e.cd*=e.type==='tank'?2:e.kind==='air'?3:1; }
    }
  }
  if (e.hp<e.maxHp*0.4 && Math.random()<dt*8) burst(e.pos.clone().add(V(0,e.h,0)),0x333333,2,1.5,0.35,1.2,-3,1);
}
export function killMachine(e) {
  const driven=G.player.vehicle===e;
  if (driven) leaveMachine();
  removeEnt(e);
  explode(e.pos.clone().add(V(0,1,0)), 8, 140, null);
}
export function enterMachine() {
  const p=G.player;
  if (p.dead) return;
  if (p.vehicle) { leaveMachine(); return; }
  let best=null, bd=6;
  for (const e of G.ents) if (e.kind==='car'||e.kind==='air') { const d=e.pos.distanceTo(p.pos)-e.hw; if (d<bd) { bd=d; best=e; } }
  if (!best) return;
  if (best.team!=='free') { // угнанная техника перекрашивается в цвета вольных
    const m=machineModel(best.type,best.def.color,'free'); m.g.position.copy(best.mesh.position); m.g.rotation.copy(best.mesh.rotation);
    G.scene.remove(best.mesh); G.scene.add(m.g); Object.assign(best,{ mesh:m.g, turret:m.turret, wheels:m.wheels, team:'free' });
  }
  p.vehicle=best; best.autopilot=false; p.yaw=best.yaw+Math.PI; p.pitch=-0.12; sfx('grab');
}
export function leaveMachine() {
  const p=G.player, v=p.vehicle; if (!v) return;
  p.vehicle=null;
  p.pos.set(v.pos.x+Math.cos(v.yaw)*(v.hw+1), v.pos.y+0.2, v.pos.z-Math.sin(v.yaw)*(v.hw+1));
  p.vel.set(0, v.pos.y>3?4:0, 0); p.chute=v.pos.y>6;
  if (v.kind==='air' && v.pos.y>2) { v.autopilot=true; v.center.copy(v.pos); v.alt=v.pos.y; }
}
