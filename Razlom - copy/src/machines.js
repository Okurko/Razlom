import { THREE, G, V, rnd, clamp, box, mat, glow, hostile, pick } from './core.js';
import { moveBody, raycast, canSee, LIMIT, rampHeight } from './physics.js';
function groundH(x,z,refY) {
  let y=Math.max(0,rampHeight(x,z));
  for (const s of G.solids) if (Math.abs(x-s.pos.x)<=s.hw&&Math.abs(z-s.pos.z)<=s.hd) { const top=s.pos.y+s.h; if (top<=refY+1.3&&top>y) y=top; }
  for (const p of G.props) if (!p.dead&&!p.held&&Math.abs(x-p.pos.x)<=p.hw&&Math.abs(z-p.pos.z)<=p.hd) { const top=p.pos.y+p.h; if (top<=refY+1.3&&top>y) y=top; }
  return y;
}
import { targetsFor, aimPoint, removeEnt } from './units.js';
import { shoot, explode, hurt } from './combat.js';
import { burst, tracer, flash, puff } from './fx.js';
import { sfx } from './audio.js';
import { machineModel } from './models.js';
import { netBroadcast, netSend } from './net.js';

export const MACHINES = {
  buggy:  { name:'Багги',      kind:'car',    hp:350,  speed:30, turn:1.9, hw:1.3, h:1.7, color:0xd1601f, gun:{ rate:0.09, dmg:14, hitscan:true, snd:'smg' } },
  apc:    { name:'БТР',        kind:'car',    hp:800,  speed:21, turn:1.35,hw:1.6, h:2.3, color:0x5d6b52, gun:{ rate:0.1, dmg:20, hitscan:true, snd:'smg' } },
  tank:   { name:'Танк',       kind:'car',    hp:1200, speed:13, turn:1.1, hw:2,   h:2.8, color:0x4b5a3c, gun:{ rate:1.1, dmg:220, blast:7, speed:110, snd:'rocket' } },
  jet:    { name:'Штурмовик',  kind:'air',    hp:300,  speed:40, hw:2.2, h:1.4, color:0xc7ccd1, gun:{ rate:0.13, dmg:18, blast:2, speed:170, snd:'pulse' } },
  turret: { name:'Турель',     kind:'turret', hp:300,  hw:0.9, h:1.9, color:0x3b4650, gun:{ rate:0.14, dmg:11, hitscan:true, snd:'smg' } }
};
export function addMachine(type, team, pos, yaw=0) {
  const d=MACHINES[type]; if (!d) return null;
  const list=G.ents.filter(e=>e.kind!=='npc'); if (list.length>=24) removeEnt(list.find(e=>e!==G.player.vehicle));
  const m=machineModel(type,d.color,team);
  const p=pos.clone(); if (d.kind==='air') p.y=Math.max(p.y,1);
  const e={ kind:d.kind, netId:'e'+(++G.netSeq), type, def:d, team, mesh:m.g, turret:m.turret, wheels:m.wheels, pos:p, vel:V(), hw:d.hw, h:d.h, hp:d.hp, maxHp:d.hp, mass:30,
    yaw, speed:0, cd:0, think:0, target:null, sees:false, center:p.clone(), angle:rnd(6), autopilot:d.kind==='air', alt:rnd(34,22), pitch:0, roll:0, visY:p.y };
  m.g.position.copy(p); m.g.rotation.order='YXZ'; m.g.rotation.y=yaw; G.scene.add(m.g); G.ents.push(e);
  return e;
}
export function fireMachine(e, aim) {
  if (e.cd>0) return;
  const w=e.def.gun; e.cd=w.rate;
  const from=e.pos.clone().add(V(0, e.kind==='air'?0.3:e.type==='tank'?2.2:e.type==='buggy'?2.15:e.type==='apc'?2.9:1.55, 0));
  const dir=aim.clone().sub(from).normalize();
  from.addScaledVector(dir, e.type==='tank'?4.6:e.hw+1);
  const owner=G.player.vehicle===e?G.player:(e.netDriven?(e.netPuppet||e):e);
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
  if (!e.turret||!point) return;
  const p=point.clone().sub(e.pos).sub(V(0,e.turret.position.y,0));
  const yaw=Math.atan2(p.x,p.z)-e.mesh.rotation.y;
  const cur=e.turret.rotation.y, diff=Math.atan2(Math.sin(yaw-cur),Math.cos(yaw-cur));
  e.turret.rotation.order='YXZ';
  e.turret.rotation.y=cur+clamp(diff,-4*dt,4*dt);
  e.turret.rotation.x=clamp(-Math.atan2(p.y,Math.hypot(p.x,p.z)),-1.2,0.35);
}
export function updateMachine(e, dt, input) {
  const d=e.def, driven=G.player.vehicle===e||!!e.netDriven;
  if (e.heldPhys||e.frozen) { e.mesh.position.copy(e.pos); return; }
  if (e.netDriven) input=e.netInput||{x:0,z:0,turn:0,aimDir:V(0,0,-1),aim:e.pos.clone().add(V(0,1,4)),firing:false};
  if (e.remote) {
    if (!e._netTarget) e._netTarget=e.pos.clone();
    e.pos.lerp(e._netTarget,1-Math.exp(-12*dt));
    e.mesh.position.copy(e.pos);
    e.mesh.rotation.set(e.pitch||0,e.yaw,e.roll||0);
    for (const w of e.wheels) w.rotation.x+=(e.speed||0)*dt/(w.userData.radius||.55);
    return;
  }
  e.cd-=dt;
  if (e.kind==='air') {
    if (driven) {
      e.speed=clamp(e.speed+input.z*28*dt, 0, d.speed);
      const dir=input.aimDir.clone();
      const lift=e.speed<12?0:1;
      e.vel.copy(dir).multiplyScalar(e.speed);
      if (!lift) e.vel.y=e.pos.y>0?-7:Math.max(0,e.vel.y);
      e.pos.addScaledVector(e.vel,dt);
      const pyaw=e.netDriven?Math.atan2(dir.x,dir.z):G.player.yaw;
      e.yaw=pyaw+Math.PI;
      e.mesh.rotation.set(-Math.asin(clamp(dir.y,-1,1))*(lift?1:0), e.yaw, clamp(input.x*-0.6-input.turn*3,-0.8,0.8), 'YXZ');
      e.pos.x+=Math.cos(pyaw)*input.x*10*dt; e.pos.z-=Math.sin(pyaw)*input.x*10*dt;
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
      if(e===G.player.vehicle)G.player.yaw-=input.x*d.turn*grip*dt;
    } else e.speed*=Math.exp(-2.5*dt);
    if (G.player.vehicle===e) G.stats.drive+=Math.abs(e.speed)*dt;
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
    // выравнивание корпуса по поверхности: высота под четырьмя углами + динамика подвески
    const hl=e.type==='tank'?2.6:e.hw*1.5, tw=e.hw*0.85, cy=Math.cos(e.yaw), sy=Math.sin(e.yaw);
    const corner=(lx,lz)=>groundH(e.pos.x+lx*cy+lz*sy, e.pos.z-lx*sy+lz*cy, e.pos.y);
    const gFL=corner(-tw,hl), gFR=corner(tw,hl), gRL=corner(-tw,-hl), gRR=corner(tw,-hl);
    const air=e.pos.y>(gFL+gFR+gRL+gRR)/4+0.6;
    let tp=0, tr=0;
    if (!air) {
      tp=-Math.atan2((gFL+gFR)/2-(gRL+gRR)/2, hl*2);
      tr=Math.atan2((gFR+gRR)/2-(gFL+gRL)/2, tw*2);
    }
    if (driven) {
      tp-=input.z*0.04;
      const sn=clamp(Math.abs(e.speed)/d.speed,0,1)*Math.sign(e.speed||1);
      tr+=input.x*sn*0.06;
    }
    e.pitch+=(tp-e.pitch)*Math.min(1,dt*(air?3:8));
    e.roll+=(tr-e.roll)*Math.min(1,dt*(air?3:9));
    e.visY+=(e.pos.y-e.visY)*Math.min(1,dt*10);
    e.mesh.position.copy(e.pos); e.mesh.position.y=e.visY; e.mesh.rotation.set(e.pitch,e.yaw,e.roll);
    for (const w of e.wheels) w.rotation.x+=e.speed*dt/(w.userData.radius||.55);
    if (driven) aimTurret(e,input.aim,dt);
  }
  e.mesh.position.copy(e.pos);
  if (e.kind==='car') e.mesh.position.y=e.visY;
  if (driven && e.kind==='car' && Math.abs(e.speed)<0.6) e.mesh.position.y+=Math.sin(G.time*36+e.angle)*0.008;
  // автоматический огонь без игрока
  if (!driven && !G.opt.noai && e.type!=='buggy' && (e.kind!=='air'||e.autopilot)) {
    e.think-=dt;
    if (e.think<=0) { e.think=0.4; const r=targetsFor(e, e.kind==='air'?95:60); e.target=r.sees?r.target:null; }
    const t=e.target;
    if (t && !t.dead) {
      const p=aimPoint(t); aimTurret(e,p,dt);
      if (e.cd<=0) { fireMachine(e,p); e.cd*=e.type==='tank'?2:e.kind==='air'?3:1; }
    } else if (e.kind==='turret' && e.turret) {
      const a=G.time*0.45+e.angle;
      aimTurret(e,V(e.pos.x+Math.sin(a)*30,e.pos.y+1,e.pos.z+Math.cos(a)*30),dt);
    }
  }
  if (e.netDriven&&e.netInput?.firing) fireMachine(e,e.netInput.aim||e.pos);
  if (e.hp<e.maxHp*0.4 && Math.random()<dt*8) puff(e.pos.clone().add(V(0,e.h,0)),0x2e2b28,0.9,1.8,1.4,2.2,0.5);
}
export function killMachine(e) {
  if (G.netRole==='host') netBroadcast({type:'wreck',id:e.netId});
  const driven=G.player.vehicle===e;
  if (driven) leaveMachine();
  const mesh=e.mesh, px=e.pos.x, pz=e.pos.z, py=e.pos.y, vx=e.vel.x, vz=e.vel.z;
  removeEnt(e);
  mesh.rotation.order='YXZ';
  G.scene.add(mesh);
  G.corpses.push({
    mesh, netId:e.netId, t:0, side:pick([-1,1]), joints:null,
    vx:vx*0.3, vz:vz*0.3, vy:3,
    floorY:e.kind==='air'?Math.max(0,rampHeight(px,pz)):py,
    tipX:rnd(0.35,-0.35), tipZ:pick([-1,1])*rnd(0.85,0.5),
    ax:rnd(1.5,-1.5), az:rnd(2,-2)
  });
  mesh.position.set(px,py,pz);
  explode(V(px,py+1,pz), 8, 140, null);
}
export function enterMachine() {
  const p=G.player;
  if (p.dead) return;
  if (p.vehicle) { leaveMachine(); return; }
  let best=null, bd=6;
  for (const e of G.ents) if (!e.netDriven&&!e.frozen&&!e.heldPhys&&(e.kind==='car'||e.kind==='air')) { const d=e.pos.distanceTo(p.pos)-e.hw; if (d<bd) { bd=d; best=e; } }
  if (!best) return;
  if (G.netRole==='guest') {
    if (!best.remote) return;
    netSend({type:'enterReq',id:best.netId});
    p.vehicle=best; best.autopilot=false; p.yaw=best.yaw+Math.PI; p.pitch=-0.12; sfx('grab');
    return;
  }
  if (best.team!=='free') { // угнанная техника перекрашивается в цвета вольных
    const m=machineModel(best.type,best.def.color,'free'); m.g.position.copy(best.mesh.position); m.g.rotation.copy(best.mesh.rotation);
    G.scene.remove(best.mesh); G.scene.add(m.g); Object.assign(best,{ mesh:m.g, turret:m.turret, wheels:m.wheels, team:'free' });
  }
  best.netDriven=null; best.netPuppet=null; best.netInput=null;
  p.vehicle=best; best.autopilot=false; p.yaw=best.yaw+Math.PI; p.pitch=-0.12; sfx('grab');
}
export function netEnterMachine(e,puppet,gid) {
  if (!e||e===G.player.vehicle||e.netDriven) return;
  if (e.team!=='free') {
    const m=machineModel(e.type,e.def.color,'free'); m.g.position.copy(e.mesh.position); m.g.rotation.copy(e.mesh.rotation);
    G.scene.remove(e.mesh); G.scene.add(m.g); Object.assign(e,{mesh:m.g,turret:m.turret,wheels:m.wheels,team:'free'});
  }
  e.netDriven=gid; e.netPuppet=puppet||null; e.autopilot=false;
}
export function netExitMachine(e) {
  if (!e||!e.netDriven) return;
  e.netDriven=null; e.netPuppet=null; e.netInput=null;
  if (e.kind==='air'&&e.pos.y>2) { e.autopilot=true; e.center.copy(e.pos); e.alt=e.pos.y; }
}
export function leaveMachine() {
  const p=G.player, v=p.vehicle; if (!v) return;
  if (G.netRole==='guest') netSend({type:'exitReq',id:v.netId});
  p.vehicle=null;
  for(const turn of [0,Math.PI,Math.PI/2,-Math.PI/2]){
    const a=v.yaw+turn;
    p.pos.set(v.pos.x+Math.cos(a)*(v.hw+1), v.pos.y+.2, v.pos.z-Math.sin(a)*(v.hw+1));
    if(Math.abs(p.pos.x)<LIMIT&&Math.abs(p.pos.z)<LIMIT&&![...G.solids,...G.props].some(o=>Math.abs(o.pos.x-p.pos.x)<o.hw+p.hw&&Math.abs(o.pos.z-p.pos.z)<o.hd+p.hw&&p.pos.y<o.pos.y+o.h&&p.pos.y+p.h>o.pos.y))break;
    p.pos.copy(v.pos);p.pos.y+=v.h+.2;
  }
  p.vel.set(0, v.pos.y>3?4:0, 0); p.chute=v.pos.y>6;
  if (v.kind==='air' && v.pos.y>2) { v.autopilot=true; v.center.copy(v.pos); v.alt=v.pos.y; }
}
