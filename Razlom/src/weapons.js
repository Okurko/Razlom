import {displayPose,sounds,handlingTime} from './handling.js';
import { THREE, G, V, rnd, clamp, box, mat, glow, hostile, canvasTex } from './core.js';
import { vortex } from './powers.js';
import { puff,eject } from './fx.js';
import { raycast,canSee } from './physics.js';
import { hurt, shoot, destroyProp } from './combat.js';
import { removeProp, addProp } from './props.js';
import { removeEnt } from './units.js';
import { burst, tracer, flash } from './fx.js';
import { sfx } from './audio.js';
import { viewModel,makeArms,poseHands } from './firstperson.js';
import { netSend } from './net.js';

export const WEAPONS = [
  { id:'wrench', name:'Ключ',      mag:0,  rate:0.38, dmg:55 },
  { id:'physgun', name:'Физ-ган',  mag:0,  rate:0.35 },
  { id:'pistol', name:'Пистолет',  mag:15, rate:0.2,  dmg:28, spread:0.006, reload:1.39,   snd:'pistol', auto:false },
  { id:'smg',    name:'Автомат',   mag:40, rate:0.085,dmg:17, spread:0.025, reload:1.68, snd:'smg', auto:true },
  { id:'plasma', name:'Плазма',    mag:30, rate:0.12, dmg:30, reload:1.71, snd:'pulse', auto:true, speed:120, color:0x35e0ff },
  { id:'shotgun',name:'Дробовик',  mag:6,  rate:0.7,  dmg:16, pellets:9, spread:0.055, reload:1.96, snd:'shotgun' },
  { id:'bow',    name:'Арбалет',   mag:1,  rate:0.5,  dmg:160, reload:1.45, snd:'bolt', speed:140, color:0xff7a30, zoom:35 },
  { id:'rpg',    name:'Ракетница', mag:1,  rate:0.6,  dmg:220, reload:1.85, snd:'rocket', speed:48, color:0xffa040, blast:7 },
  { id:'cryo',   name:'Крио',      mag:60, rate:0.09, dmg:9,  reload:1.94, snd:'ice', auto:true, speed:75, color:0xaee8ff },
  { id:'tool',   name:'Инструмент',mag:0,  rate:0.25 },
  { id:'mini',   name:'Миниган',   mag:150,rate:0.04, dmg:9,  spread:0.06, reload:3, snd:'smg', auto:true },
  { id:'tesla',  name:'Тесла',     mag:40, rate:0.28, dmg:34, reload:2, snd:'zap', auto:true, chain:true },
  { id:'nade',   name:'Гранатомёт',mag:6,  rate:0.5,  dmg:130,reload:2.2, snd:'rocket', speed:30, color:0x9cff3a, blast:5, gravity:14 },
  {id:'rail',name:'Рельсотрон',mag:5,rate:.8,dmg:185,reload:2.05,snd:'rail',color:0x39deff,zoom:30},
  {id:'vortex',name:'Гравипушка',mag:2,rate:1.1,dmg:190,reload:2.7,snd:'vortex',color:0xb762ff},
  {id:'fire',name:'Огнемёт',mag:96,rate:.075,dmg:12,reload:2.1,snd:'flame',color:0xff5c15,auto:true}
];
export const arsenal = { cur:2, ammo:WEAPONS.map(w=>w.mag), cd:0, reload:0, held:null, grab:null, zoom:false, kick:0 };
let frame,arms,view, models=[], muzzle, viewBack=0, prevFiring=false;
export function initWeapons(camera) {
  frame=new THREE.Group();camera.add(frame);frame.name='firstPerson';frame.scale.setScalar(.48);frame.userData.noAO=true;
  view=new THREE.Group();frame.add(view);arms=makeArms(frame);
  models=WEAPONS.map((_,i)=>{ const g=viewModel(i); if (i===0) g.rotation.x=1.03; g.visible=false; view.add(g); return g; });
  const flashTex=canvasTex(128,(c,s)=>{
    c.clearRect(0,0,s,s); c.translate(s/2,s/2);
    const g=c.createRadialGradient(0,0,0,0,0,s*0.4);
    g.addColorStop(0,'rgba(255,255,240,1)'); g.addColorStop(0.25,'rgba(255,200,90,0.9)'); g.addColorStop(0.6,'rgba(255,120,30,0.35)'); g.addColorStop(1,'rgba(255,80,20,0)');
    c.fillStyle=g; c.beginPath(); c.arc(0,0,s*0.4,0,7); c.fill();
    c.fillStyle='rgba(255,220,150,0.85)';
    for (const a of [0,Math.PI/2,Math.PI,-Math.PI/2,Math.PI/4,-Math.PI/4,Math.PI*0.75,-Math.PI*0.75]) {
      c.save(); c.rotate(a); c.beginPath(); c.moveTo(s*0.08,0); c.lineTo(s*0.48,-s*0.035); c.lineTo(s*0.48,s*0.035); c.closePath(); c.fill(); c.restore();
    }
  });
  muzzle=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTex,color:new THREE.Color(1.5,1.5,1.5),transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false}));
  muzzle.scale.set(0.38,0.38,1); muzzle.position.set(0,0.02,-0.52); muzzle.renderOrder=10; muzzle.visible=false; view.add(muzzle);
  view.scale.setScalar(.8); view.position.set(.217,-.168,-.66);
  models[arsenal.cur].visible=true;
  poseHands(view,arms,models[arsenal.cur],arsenal.cur,0,0,0);
}
export function selectWeapon(i) {
  i=(i+WEAPONS.length)%WEAPONS.length;
  if (i===arsenal.cur) return;
  release(); models[arsenal.cur].visible=false; arsenal.cur=i; models[i].visible=true;
  arsenal.reload=0; arsenal.cd=0.2; arsenal.zoom=false; arsenal.kick=0.6;muzzle.visible=false; sfx('draw');
}
export function reload() {
  const w=WEAPONS[arsenal.cur];
  if (!w.mag || arsenal.reload>0 || arsenal.ammo[arsenal.cur]>=w.mag || G.player.vehicle) return;
  if(G.player.dead||G.opt.photo)return;
  arsenal.zoom=false;
  arsenal.reload=w.reload*(G.perks.loader?.56:1);arsenal.duration=arsenal.reload;
  sfx('rustle');
}
export function release() {
  if (arsenal.held) { arsenal.held.held=false; arsenal.held.asleep=false; arsenal.held=null; }
  if (arsenal.grab) dropGrab(0);
}
function aim() {
  const d=V(); G.camera.getWorldDirection(d);
  return { o:G.camera.position.clone(), d };
}
const enemyFilter = e => e!==G.player && e!==G.player.vehicle;
const fireFilter=e=>enemyFilter(e)&&!(G.raid&&e.team==='free');
export const look = (max=300) => { const a=aim(); return raycast(a.o,a.d,max,enemyFilter); };
function barrel(a) {
  const gun=models[arsenal.cur];
  if(!frame.visible)return a.o.clone().addScaledVector(a.d,.9);
  const tip=gun.localToWorld(V(...gun.userData.muzzle)).sub(a.o);
  // Проецируем точку вылета из ближнего плана в мир без скачка трассера в прицеле.
  return tip.multiplyScalar(.9/Math.max(.15,tip.dot(a.d))).add(a.o);
}
const physPos=(o,kind)=>kind==='corpse'?o.mesh.position:o.pos;
const holdOff=(o,kind)=>kind==='prop'?o.h/2:kind==='npc'?o.h*0.55:kind==='corpse'?(o.joints?1.0:1.3):o.h*0.6;
function findTargetPhys(a) {
  const r=raycast(a.o,a.d,60,enemyFilter);
  let bestT=r.t, best=null;
  if (r.target && r.target!==G.player.vehicle&&r.target!==G.raid?.boss) best={kind:r.target.isProp?'prop':r.target.kind==='npc'?'npc':'machine', obj:r.target, t:r.t};
  const ray=new THREE.Ray(a.o,a.d);
  for (const c of G.corpses) {
    const center=c.mesh.position.clone(); center.y+=c.joints?1.0:1.3;
    const hit=new THREE.Vector3();
    if (ray.intersectSphere(new THREE.Sphere(center,c.joints?1.25:2.6),hit)) {
      const tt=a.o.distanceTo(hit);
      if (tt<60&&tt<bestT) { best={kind:'corpse',obj:c,t:tt}; bestT=tt; }
    }
  }
  return best;
}
export function setFrozen(o,kind,on) {
  if (on) G.stats.freezes++;
  if (kind==='prop') { o.frozen=on; o.vel.set(0,0,0); }
  else if (kind==='npc') { o.frozen=on; o.vel.set(0,0,0); }
  else if (kind==='machine') { o.frozen=on; if (on) o.speed=0; o.vel.set(0,0,0); }
  else { o.frozen=on; o.vy=0; }
}
function dropGrab(power=1) {
  const g=arsenal.grab; if (!g) return;
  arsenal.grab=null;
  const o=g.obj;
  if (G.netRole==='guest') netSend({type:'holdEnd',kind:g.kind,id:o.netId,vel:g.vel.toArray(),frozen:!!o.frozen});
  if (g.kind==='prop') { o.held=false; o.vel.copy(g.vel).multiplyScalar(power); o.thrown=o.vel.lengthSq()>16; }
  else if (g.kind==='npc') { o.heldPhys=false; o.vel.copy(g.vel).multiplyScalar(power); }
  else if (g.kind==='machine') { o.heldPhys=false; const fw=V(Math.sin(o.yaw),0,Math.cos(o.yaw)); o.speed=clamp(g.vel.dot(fw)*power,-(o.def.speed||0)*0.4,o.def.speed||0); o.vel.y=g.vel.y*power; }
  else { o.heldPhys=false; o.vy=g.vel.y*power; o.vx=g.vel.x*power; o.vz=g.vel.z*power; }
}
function tryGrab() {
  const a=aim(), bt=findTargetPhys(a); if (!bt) return false;
  const o=bt.obj;
  if (bt.kind==='prop') { o.frozen=false; o.held=true; if (o.mass===0) { o._physStatic=true; o.mass=1; } o.vel.set(0,0,0); }
  else if (bt.kind==='npc') { o.heldPhys=true; o.frozen=false; o.vel.set(0,0,0); }
  else if (bt.kind==='machine') { o.heldPhys=true; o.frozen=false; o.speed=0; o.vel.set(0,0,0); }
  else { o.heldPhys=true; o.frozen=false; }
  arsenal.grab={kind:bt.kind,obj:o,dist:clamp(bt.t+0.5,2.5,45),vel:V()};
  sfx('grab');
  return true;
}
export function altFire() {
  if (G.player.vehicle || G.player.dead) return;
  const w=WEAPONS[arsenal.cur], a=aim();
  if (w.id==='physgun') {
    if (arsenal.grab) { const g=arsenal.grab; dropGrab(0); setFrozen(g.obj,g.kind,true); if (G.netRole==='guest') netSend({type:'freeze',kind:g.kind,id:g.obj.netId,on:true}); sfx('click'); }
    else {
      const bt=findTargetPhys(a);
      if (bt) { if (G.netRole==='guest') netSend({type:'freeze',kind:bt.kind,id:bt.obj.netId,on:!bt.obj.frozen}); setFrozen(bt.obj,bt.kind,!bt.obj.frozen); burst(physPos(bt.obj,bt.kind).clone().add(V(0,holdOff(bt.obj,bt.kind),0)),bt.obj.frozen?0x8fdcff:0xffd23a,10,3,0.08,0.4,0); sfx('grab'); }
      else sfx('click');
    }
  } else if (w.id==='tool') {
    const r=look(80), p=r.target;
    if (p?.isProp && p.mass>0) { if (G.netRole==='guest') netSend({type:'freeze',kind:'prop',id:p.netId,on:!p.frozen}); p.frozen=!p.frozen; if (p.frozen) G.stats.freezes++; p.vel.set(0,0,0); burst(r.point,p.frozen?0x8fdcff:0xffd23a,14,3,0.09,0.5,0); sfx('grab'); }
  } else if (arsenal.reload<=0 && w.mag && !w.blast && w.id!=='fire' && w.id!=='vortex') arsenal.zoom=!arsenal.zoom;
  else if (w.id==='wrench') { /* без второго режима */ }
}
function headHit(r){const t=r.target;return t?.kind==='npc'&&t.def.body==='human'&&t.type!=='dummy'&&r.point.y>t.pos.y+t.h*.81}
function sendDamage(t,dmg,crit,d){
  if(t.netId)netSend({type:'hit',kind:t.isProp?'prop':'ent',id:t.netId,dmg:dmg*(crit?1.8:1),dir:d.toArray()});
}
export function fire(pressed) {
  if (G.player.vehicle || G.player.dead || arsenal.cd>0) return;
  const i=arsenal.cur, w=WEAPONS[i];
  if (w.mag && !w.auto && !pressed) return;
  if (arsenal.reload>0) return;
  if (w.mag && arsenal.ammo[i]<=0) { sfx('empty'); reload(); return; }
  if (!w.mag && !pressed && w.id!=='wrench') return;
  arsenal.cd=w.rate;
  const a=aim();
  if (w.id==='wrench') {
    arsenal.kick=1; sfx('swing');
    const r=look(3.4);
    if (r.target) { if (G.netRole==='guest'&&r.target.netId) netSend({type:'hit',kind:r.target.isProp?'prop':'ent',id:r.target.netId,dmg:w.dmg,dir:a.d.toArray()}); hurt(r.target,w.dmg,G.player); if (r.target.vel) r.target.vel.addScaledVector(a.d,6); sfx('thud'); burst(r.point,0xffffff,8,4,0.07,0.3); }
    return;
  }
  if (w.id==='physgun') {
    arsenal.kick=0.35;
    if (pressed && !arsenal.grab && !tryGrab()) sfx('click');
    return;
  }
  if (w.id==='tool') {
    const r=look(120), t=r.target; arsenal.kick=0.5;
    tracer(barrel(a),r.point,0x62f0d0,0.03,0.15);
    if(G.raid&&t?.kind==='npc'){sfx('empty');return}
    if (t) { burst(t.pos.clone().add(V(0,t.h/2,0)),0x62f0d0,26,5,0.14,0.5,0); if (G.netRole==='guest') { if (t.netId) netSend({type:'delete',kind:t.isProp?'prop':'ent',id:t.netId}); } else if (t.isProp) removeProp(t); else if (t!==G.player.vehicle) removeEnt(t); sfx('zap'); }
    else sfx('click');
    return;
  }
  arsenal.ammo[i]--; G.stats.shots++; arsenal.kick=w.pellets||w.blast?1.4:0.7;
  sfx(w.snd);
  const from=barrel(a);
  if(['pistol','smg','mini','shotgun'].includes(w.id))eject(a,w.id==='shotgun');
  flash(from,w.color||0xffc060,w.id==='rail'?34:14);
  muzzle.material.color.set(w.color||0xfff5d9).multiplyScalar(1.7);
  muzzle.position.set(...models[i].userData.muzzle);
  muzzle.scale.setScalar(w.pellets?.5:w.id==='rail'?.61:.33);muzzle.visible=true; muzzle.userData.t=0.04;
  G.player.pitch=Math.min(1.47,G.player.pitch+(w.pellets?.035:w.blast?.03:w.id==='mini'?.002:w.id==='fire'?0:.006));
  const acc=arsenal.zoom?0.35:1;
  if(w.id==='rail'){
    const pierced=new Set();let last;
    for(let k=0;k<6;k++){
      const r=raycast(a.o,a.d,250,e=>fireFilter(e)&&!pierced.has(e));
      last=r.point;
      if(!r.target)break;
      const t=r.target,crit=headHit(r);
      const damage=w.dmg*Math.pow(.83,k);
      if(G.netRole==='guest')sendDamage(t,damage,crit,a.d);
      hurt(t,damage,G.player,crit);burst(r.point,0x35e0ff,14,6,.09,.4);
      if(t.isProp)break;
      pierced.add(t);
    }
    tracer(from,last,0x16cfff,.095,.32);tracer(from,last,0xffffff,.036,.2);
    flash(last,0x35e0ff,60);G.shake=Math.max(G.shake,.095);G.player.pitch+=.02;
    return;
  }
  if(w.id==='vortex'){
    const r=look(46),pt=a.o.clone().addScaledVector(a.d,Math.max(.6,r.t-.65));
    pt.y=Math.max(.8,pt.y);
    tracer(from,pt,0xaf48ff,.15,.32);vortex(pt);return;
  }
  if(w.id==='fire'){
    const r=look(15);
    for(let j=0;j<9;j++){
      const t=(j+Math.random())/9;
      const pt=from.clone().lerp(r.point,t).add(V(rnd(.7,-.7),rnd(.9,-.35),rnd(.7,-.7)).multiplyScalar(t));
      puff(pt,j<3?0xffde5e:0xff5e10,.48+t*1.5,.15+t*.13,.85,1.3,.8,2.1);
    }
    for(const o of [...G.ents,...G.props]){
      const to=o.pos.clone().add(V(0,o.h*.52,0)),d=to.clone().sub(a.o),len=d.length();
      if(len>15||d.dot(a.d)<0||d.cross(a.d).length()>len*.16+o.hw||(!canSee(a.o,to)&&r.target!==o))continue;
      if(G.netRole==='guest')sendDamage(o,w.dmg,false,a.d);
      hurt(o,w.dmg,G.player);
      if(o.kind==='npc'&&!o.dead&&fireFilter(o))o.burn=1.85;
    }
    return;
  }
  if (w.chain) {
    // молния перескакивает на ближайших врагов
    const r=raycast(a.o,a.d,70,fireFilter); let from2=from, cur=r.target, left=4; const done=new Set();
    tracer(from,r.point,0x8fdcff,0.05,0.12);
    if (!cur) { flash(r.point,0x8fdcff,18); burst(r.point,0x8fdcff,6,4,0.07,0.3); }
    while (cur && left-->0) {
      const b=cur.isProp?cur.pos.clone().add(V(0,cur.h/2,0)):V(cur.pos.x,cur.pos.y+cur.h*0.6,cur.pos.z);
      if (cur!==r.target) tracer(from2,b,0x8fdcff,0.06,0.2);
      burst(b,0x8fdcff,8,5,0.07,0.3);
      const dmg=w.dmg*(1-(3-left)*0.15);
      if (G.netRole==='guest'&&cur.netId) netSend({type:'hit',kind:cur.isProp?'prop':'ent',id:cur.netId,dmg,dir:b.clone().sub(from2).normalize().toArray()});
      hurt(cur,dmg,G.player); done.add(cur); from2=b;
      cur=G.ents.filter(o=>!done.has(o)&&!o.dead&&o!==G.player.vehicle&&hostile('free',o.team)&&o.pos.distanceTo(cur.pos)<10&&canSee(b,o.pos.clone().add(V(0,o.h*.6,0)))).sort((u,v)=>u.pos.distanceToSquared(b)-v.pos.distanceToSquared(b))[0];
    }
    return;
  }
  if (w.speed) {
    const r=raycast(a.o,a.d,200,fireFilter);
    if(r.t<1.45)from.copy(a.o);
    const dir=r.point.clone().sub(from).normalize();
    shoot(from,dir,{ speed:w.speed, dmg:w.dmg, team:'free', owner:G.player, color:w.color, blast:w.blast, arrow:w.id==='bow', size:w.blast?0.2:w.id==='cryo'?0.09:0.13,
      trail:w.blast?(w.id==='nade'?0x9cff3a:0xbbbbbb):w.id==='cryo'?0xcdf1ff:null, ice:w.id==='cryo', gravity:w.gravity||(w.id==='bow'?4:0) });
    if (G.netRole==='guest') netSend({type:'proj',pos:from.toArray(),dir:dir.toArray(),speed:w.speed,dmg:w.dmg,blast:w.blast,color:w.color,size:w.blast?0.2:w.id==='cryo'?0.09:0.13,arrow:w.id==='bow',trail:w.blast?(w.id==='nade'?0x9cff3a:0xbbbbbb):w.id==='cryo'?0xcdf1ff:null,ice:w.id==='cryo',gravity:w.gravity||(w.id==='bow'?4:0)});
  } else {
    for (let k=0;k<(w.pellets||1);k++) {
      const s=w.spread*acc, d=a.d.clone().add(V(rnd(s,-s),rnd(s,-s),rnd(s,-s))).normalize();
      const r=raycast(a.o,d,250,fireFilter);
      tracer(from,r.point,0xffd27a,0.02,0.05);
      if (G.netRole==='guest') {
        if(r.target?.netId)sendDamage(r.target,w.dmg,headHit(r),d);
        else netSend({type:'shot',from:from.toArray(),to:r.point.toArray(),color:0xffd27a,width:0.02});
      }
      if (r.target) {
        hurt(r.target,w.dmg,G.player,headHit(r)); burst(r.point, r.target.isProp?0xbfa070:r.target.team==='swarm'?0x9fd13a:0xb02020,5,3,0.07,0.35);
        if (r.target.isProp && !r.target.dead && r.target.mass>0 && !r.target.frozen) r.target.vel.addScaledVector(d,2.5/r.target.mass);
      } else burst(r.point,0xcfc8b8,3,2.5,0.06,0.3);
    }
  }
}
export function updateWeapons(dt, t, moving, firing=false) {
  arsenal.cd-=dt;
  if(G.player.dead||G.player.vehicle)arsenal.reload=0;
  if(arsenal.reload>0){
    const prev=1-arsenal.reload/arsenal.duration;
    arsenal.reload=Math.max(0,arsenal.reload-dt);
    sounds(arsenal.cur,prev,1-arsenal.reload/arsenal.duration);
    if(!arsenal.reload)arsenal.ammo[arsenal.cur]=WEAPONS[arsenal.cur].mag;
  }
  arsenal.kick*=Math.exp(-11*dt);
  if (muzzle.userData.t>0) { muzzle.userData.t-=dt; if (muzzle.userData.t<=0) muzzle.visible=false; }
  const bob=moving?Math.sin(t*10)*0.012:Math.sin(t*1.6)*0.0045+Math.sin(t*2.7)*0.002;
  const w=WEAPONS[arsenal.cur];
  // Координаты рук зависят от угла обзора только при переходе в прицел.
  const size=Math.tan(G.camera.fov*Math.PI/360)/Math.tan(75*Math.PI/360);
  frame.scale.set(.48*size,.48*size,.48);
  const index=arsenal.cur,gun=models[index],oneHand=[0,1,2,9].includes(index);
  const sway=moving?.008*Math.cos(t*5):.002*Math.cos(t*1.6),ads=arsenal.zoom;
  const phase=arsenal.reload>0?handlingTime(index,clamp(1-arsenal.reload/arsenal.duration,0,1)):0;
  const down=ads?0:clamp((-G.player.pitch-.73)/.69,0,1);
  const x=ads?0:Math.min((oneHand?.204:.216)+down*.127,G.camera.aspect*(.198+.157*down));
  view.userData.side??=view.position.x;
  view.userData.side+=(x+sway*(ads?.1:1)-view.userData.side)*Math.min(1,dt*16);
  view.position.x=view.userData.side;
  const a0=aim(),wall=raycast(a0.o,a0.d,1.3,null,arsenal.grab?.kind==='prop'?arsenal.grab.obj:arsenal.held);
  viewBack+=(clamp(1-wall.t,0,.66)-viewBack)*Math.min(1,dt*18);
  const mobile=clamp((.924-G.camera.aspect)*.37,0,.19);
  const tScale=(oneHand?.87:.77)*(ads?1.04:1-mobile);
  view.scale.setScalar(tScale);
  const sight=[0,0,.081,.125,.102,.073,.125,.167,.169,0,.112,.16,.17,.16,.16,.18][index];
  view.position.y=(ads?-sight*tScale-.01:oneHand?-.173:-.203)+bob*(ads?.16:1)-down*.024;
  view.position.z=(oneHand?-.546:index===7?-.674:-.564)+arsenal.kick*.039+viewBack*.072;
  view.rotation.x=arsenal.kick*(w.id==='wrench'?-1.24:.122)-viewBack*(ads?.055:.29);
  view.rotation.z=(moving?.014*Math.cos(t*10):Math.sin(t*.85)*.007);
  view.rotation.y=ads?0:.196;
  displayPose(view,index,gun,phase,mobile);
  poseHands(view,arms,gun,index,phase,arsenal.kick,dt,arsenal.ammo[index]);
  if(w.mag&&arsenal.ammo[arsenal.cur]<=0&&arsenal.cd<=0&&arsenal.reload<=0)reload();
  frame.visible=!G.player.vehicle && !G.player.dead && !(arsenal.zoom&&w.zoom) && !G.opt.photo;
  if (arsenal.grab) {
    const g=arsenal.grab, o=g.obj;
    if (o.dead) arsenal.grab=null;
    else {
      const a=aim();
      const wt=raycast(a.o,a.d,g.dist+1.5,null,g.kind==='prop'?o:null).t;
      const effDist=Math.min(g.dist,Math.max(1.2,wt-0.6));
      const target=a.o.clone().addScaledVector(a.d,effDist); target.y-=holdOff(o,g.kind);
      const center=physPos(o,g.kind), prev=center.clone();
      center.lerp(target,1-Math.exp(-11*dt));
      o.mesh.position.copy(center);
      g.vel.copy(center).sub(prev).divideScalar(Math.max(dt,0.001));
      if (g.vel.lengthSq()>2500) g.vel.setLength(50);
      if (g.kind==='prop') o.vel.set(0,0,0);
      const bp=center.clone(); bp.y+=holdOff(o,g.kind);
      tracer(barrel(a),bp,0x66d9ff,0.02,0.06,false);
      if (G.netRole==='guest') netSend({type:'hold',kind:g.kind,id:o.netId,pos:center.toArray(),vel:g.vel.toArray()});
      if (!firing) { const sp=g.vel.length(); dropGrab(1); if (sp>9) sfx('swing',G.player.pos.distanceTo(center)); }
    }
  }
  if (arsenal.held) { arsenal.held.held=false; arsenal.held=null; }
  prevFiring=firing;
}
