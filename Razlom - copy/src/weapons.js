import { THREE, G, V, rnd, clamp, box, mat, glow, hostile, canvasTex } from './core.js';
import { raycast } from './physics.js';
import { hurt, shoot, destroyProp } from './combat.js';
import { removeProp, addProp } from './props.js';
import { removeEnt } from './units.js';
import { burst, tracer, flash } from './fx.js';
import { sfx } from './audio.js';
import { viewModel } from './models.js';

export const WEAPONS = [
  { id:'wrench', name:'Ключ',      mag:0,  rate:0.38, dmg:55 },
  { id:'magnet', name:'Магнит',    mag:0,  rate:0.35 },
  { id:'pistol', name:'Пистолет',  mag:15, rate:0.2,  dmg:28, spread:0.006, reload:1,   snd:'pistol', auto:false },
  { id:'smg',    name:'Автомат',   mag:40, rate:0.085,dmg:17, spread:0.025, reload:1.4, snd:'smg', auto:true },
  { id:'plasma', name:'Плазма',    mag:30, rate:0.12, dmg:30, reload:1.6, snd:'pulse', auto:true, speed:120, color:0x35e0ff },
  { id:'shotgun',name:'Дробовик',  mag:6,  rate:0.7,  dmg:16, pellets:9, spread:0.055, reload:1.8, snd:'shotgun' },
  { id:'bow',    name:'Арбалет',   mag:1,  rate:0.5,  dmg:160, reload:0.9, snd:'bolt', speed:140, color:0xff7a30, zoom:35 },
  { id:'rpg',    name:'Ракетница', mag:1,  rate:0.6,  dmg:220, reload:1.3, snd:'rocket', speed:48, color:0xffa040, blast:7 },
  { id:'cryo',   name:'Крио',      mag:60, rate:0.09, dmg:9,  reload:1.8, snd:'ice', auto:true, speed:75, color:0xaee8ff },
  { id:'tool',   name:'Инструмент',mag:0,  rate:0.25 }
];
export const arsenal = { cur:2, ammo:WEAPONS.map(w=>w.mag), cd:0, reload:0, held:null, zoom:false, kick:0 };
let view, models=[], muzzle, viewBack=0;
export function initWeapons(camera) {
  view=new THREE.Group(); camera.add(view);
  models=WEAPONS.map((_,i)=>{ const g=viewModel(i); if (i===0) g.rotation.x=0.7; g.visible=false; view.add(g); return g; });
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
  muzzle=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTex,transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,toneMapped:false}));
  muzzle.scale.set(0.38,0.38,1); muzzle.position.set(0,0.02,-0.52); muzzle.renderOrder=10; muzzle.visible=false; view.add(muzzle);
  view.scale.setScalar(0.72); view.position.set(0.3,-0.26,-0.55);
  models[arsenal.cur].visible=true;
}
export function selectWeapon(i) {
  i=(i+WEAPONS.length)%WEAPONS.length;
  if (i===arsenal.cur) return;
  release(); models[arsenal.cur].visible=false; arsenal.cur=i; models[i].visible=true;
  arsenal.reload=0; arsenal.cd=0.2; arsenal.zoom=false; arsenal.kick=0.6; sfx('click');
}
export function reload() {
  const w=WEAPONS[arsenal.cur];
  if (!w.mag || arsenal.reload>0 || arsenal.ammo[arsenal.cur]>=w.mag || G.player.vehicle) return;
  arsenal.reload=w.reload; sfx('reload');
}
export function release() { if (arsenal.held) { arsenal.held.held=false; arsenal.held.asleep=false; arsenal.held=null; } }
function aim() {
  const d=V(); G.camera.getWorldDirection(d);
  return { o:G.camera.position.clone(), d };
}
const enemyFilter = e => e!==G.player;
export const look = (max=300) => { const a=aim(); return raycast(a.o,a.d,max,enemyFilter); };
function barrel(a) {
  const right=V(1,0,0).applyQuaternion(G.camera.quaternion), up=V(0,1,0).applyQuaternion(G.camera.quaternion);
  return a.o.clone().addScaledVector(a.d,0.9).addScaledVector(right,0.22).addScaledVector(up,-0.16);
}
export function altFire() {
  if (G.player.vehicle || G.player.dead) return;
  const w=WEAPONS[arsenal.cur], a=aim();
  if (w.id==='magnet') {
    if (arsenal.held) { release(); sfx('click'); return; }
    const r=raycast(a.o,a.d,25);
    const p=r.target;
    if (p?.isProp && p.def.mass>0) { p.frozen=false; p.held=true; arsenal.held=p; sfx('grab'); }
  } else if (w.id==='tool') {
    const r=look(80), p=r.target;
    if (p?.isProp && p.mass>0) { p.frozen=!p.frozen; p.vel.set(0,0,0); burst(r.point,p.frozen?0x8fdcff:0xffd23a,14,3,0.09,0.5,0); sfx('grab'); }
  } else if (w.id==='pistol'||w.id==='smg'||w.zoom) arsenal.zoom=!arsenal.zoom;
  else if (w.id==='wrench') { /* без второго режима */ }
}
export function fire(pressed) {
  if (G.player.vehicle || G.player.dead || arsenal.cd>0) return;
  const i=arsenal.cur, w=WEAPONS[i];
  if (w.mag && !w.auto && !pressed) return;
  if (arsenal.reload>0) return;
  if (w.mag && arsenal.ammo[i]<=0) { reload(); return; }
  if (!w.mag && !pressed && w.id!=='wrench') return;
  arsenal.cd=w.rate;
  const a=aim();
  if (w.id==='wrench') {
    arsenal.kick=1; sfx('swing');
    const r=look(3.4);
    if (r.target) { hurt(r.target,w.dmg,G.player); if (r.target.vel) r.target.vel.addScaledVector(a.d,6); sfx('thud'); burst(r.point,0xffffff,8,4,0.07,0.3); }
    return;
  }
  if (w.id==='magnet') {
    arsenal.kick=0.8;
    const p=arsenal.held || raycast(a.o,a.d,14,enemyFilter).target;
    if (!p) { sfx('click'); return; }
    release(); sfx('punt'); G.shake=Math.max(G.shake,0.15);
    if (p.isProp) { if (p.def.mass>0) { p.frozen=false; p.thrown=true; p.vel.copy(a.d).multiplyScalar(48/Math.pow(p.mass,0.35)); } }
    else if (p.kind==='npc' && p.def.body!=='walker') { p.vel.copy(a.d).multiplyScalar(20); p.vel.y+=7; p.leaping=1; hurt(p,20,G.player); }
    return;
  }
  if (w.id==='tool') {
    const r=look(120), t=r.target; arsenal.kick=0.5;
    tracer(barrel(a),r.point,0x62f0d0,0.03,0.15);
    if (t) { burst(t.pos.clone().add(V(0,t.h/2,0)),0x62f0d0,26,5,0.14,0.5,0); if (t.isProp) removeProp(t); else if (t!==G.player.vehicle) removeEnt(t); sfx('zap'); }
    else sfx('click');
    return;
  }
  arsenal.ammo[i]--; arsenal.kick=w.pellets||w.blast?1.4:0.7;
  sfx(w.snd);
  const from=barrel(a);
  flash(from,w.color||0xffc060,10); muzzle.visible=true; muzzle.userData.t=0.04;
  G.player.pitch+=w.pellets?0.035:w.blast?0.03:0.006;
  const acc=arsenal.zoom?0.35:1;
  if (w.speed) {
    const r=look(200), dir=r.point.clone().sub(from).normalize();
    shoot(from,dir,{ speed:w.speed, dmg:w.dmg, team:'free', owner:G.player, color:w.color, blast:w.blast, arrow:w.id==='bow', size:w.blast?0.2:w.id==='cryo'?0.09:0.13,
      trail:w.blast?0xbbbbbb:w.id==='cryo'?0xcdf1ff:null, ice:w.id==='cryo', gravity:w.id==='bow'?4:0 });
  } else {
    for (let k=0;k<(w.pellets||1);k++) {
      const s=w.spread*acc, d=a.d.clone().add(V(rnd(s,-s),rnd(s,-s),rnd(s,-s))).normalize();
      const r=raycast(a.o,d,250,enemyFilter);
      tracer(from,r.point,0xffd27a,0.02,0.05);
      if (r.target) {
        hurt(r.target,w.dmg,G.player); burst(r.point, r.target.isProp?0xbfa070:r.target.team==='swarm'?0x9fd13a:0xb02020,5,3,0.07,0.35);
        if (r.target.isProp && !r.target.dead && r.target.mass>0 && !r.target.frozen) r.target.vel.addScaledVector(d,2.5/r.target.mass);
      } else burst(r.point,0xcfc8b8,3,2.5,0.06,0.3);
    }
  }
}
export function updateWeapons(dt, t, moving) {
  arsenal.cd-=dt;
  if (arsenal.reload>0) { arsenal.reload-=dt; if (arsenal.reload<=0) arsenal.ammo[arsenal.cur]=WEAPONS[arsenal.cur].mag; }
  arsenal.kick*=Math.exp(-11*dt);
  if (muzzle.userData.t>0) { muzzle.userData.t-=dt; if (muzzle.userData.t<=0) muzzle.visible=false; }
  const bob=moving?Math.sin(t*10)*0.012:Math.sin(t*1.6)*0.003;
  const w=WEAPONS[arsenal.cur];
  const x=arsenal.zoom?0:Math.min(0.3,G.camera.aspect*0.22);
  view.position.x+=(x-view.position.x)*Math.min(1,dt*14);
  view.position.y=(arsenal.zoom?-0.2:-0.26)+bob-(arsenal.reload>0?Math.sin(Math.PI*clamp(arsenal.reload/w.reload,0,1))*0.25:0);
  const a0=aim(), wall=raycast(a0.o,a0.d,1.3,null,arsenal.held);
  const backT=wall.t<1.05?clamp(1.05-wall.t,0,0.34):0;
  viewBack+=(backT-viewBack)*Math.min(1,dt*18);
  view.position.z=-0.55+arsenal.kick*0.09+viewBack;
  view.rotation.x=arsenal.kick*(w.id==='wrench'?-1.1:0.16);
  view.visible=!G.player.vehicle && !G.player.dead && !(arsenal.zoom&&w.zoom);
  const h=arsenal.held;
  if (h) {
    if (h.dead) { arsenal.held=null; return; }
    const a=aim();
    // не даём пронести предмет сквозь стену
    const wall=raycast(a.o,a.d,3.2+h.hw*2,null,h).t;
    const goal=a.o.addScaledVector(a.d,Math.max(1,Math.min(3.2+h.hw,wall-h.hw-0.1))).sub(V(0,h.h/2,0));
    goal.y=Math.max(0,goal.y);
    h.pos.lerp(goal,1-Math.exp(-14*dt)); h.vel.set(0,0,0); h.mesh.position.copy(h.pos);
    if (Math.random()<dt*20) tracer(barrel(aim()), h.pos.clone().add(V(0,h.h/2,0)), 0xffb83a, 0.015, 0.06);
  }
}
