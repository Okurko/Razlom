import {initPlayerBody,updatePlayerBody} from './playerbody.js';
import {presets,anomalies,scenario,stopEvent,updateEvent} from './events.js';
import {frontEnd} from './front.js';
import {pulse,dash,vortex,clearPowers,updatePowers} from './powers.js';
import {beginRaid,endRaid,raidHUD,tickRaid} from './raid.js';
import {mixBattle,setAmbience} from './audio.js';
import {raycast} from './physics.js';
import { THREE, G, V, rnd, clamp, pick, hostile, store } from './core.js';
import { initAudio, sfx, engineSound, setVolume, setMusic } from './audio.js';
import { initFx, updateFx, tracer, clearFx } from './fx.js';
import { QUALITY, gfx, initGfx, setQuality, autoQuality, watchFps, render as renderGfx, resize as resizeGfx } from './gfx.js';
import { moveBody, rampHeight, freeSpot } from './physics.js';
import { MAPS, initWorld, loadMap, updateWorld, setNight, starTick } from './world.js';
import { PROPS, addProp, removeProp, updateProps } from './props.js';
import { UNITS, SIZE, addUnit, updateUnit, updateCorpses, killUnit, removeEnt } from './units.js';
import { MACHINES, addMachine, updateMachine, enterMachine, leaveMachine, fireMachine, killMachine, netEnterMachine, netExitMachine } from './machines.js';
import { events, hurt, destroyProp, explode, updateShots, updateFuses, shoot } from './combat.js';
import { WEAPONS, arsenal, initWeapons, selectWeapon, reload, release, fire, altFire, updateWeapons, look, setFrozen } from './weapons.js';
import { unitModel } from './models.js';
import { netInit, netSend, netBroadcast, netSendTo, netHostCreate, netHostComplete, netGuestJoin, netDisconnectAll } from './net.js';

const $=s=>document.querySelector(s);
const el=(tag,cls,text)=>{ const e=document.createElement(tag); if (cls) e.className=cls; if (text!=null) e.textContent=text; return e; };
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch',touch);

let sens=clamp(+store.get('sens')||1,0.4,2), baseFov=clamp(+store.get('fov')||75,60,105);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}
catch(error){
  $('#start main').innerHTML='<h2>Не удалось запустить WebGL 2</h2><p>Открой файл в браузере с аппаратным ускорением. Если игра открыта в предпросмотре, скачай HTML и запусти его отдельно.</p>';
  throw error;
}
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.12;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(baseFov,innerWidth/innerHeight,0.08,900);
scene.environmentIntensity=0.38;   // реальное окружение из неба выставит world.refreshEnv() при первой загрузке карты
camera.rotation.order='YXZ'; scene.add(camera);
Object.assign(G,{ scene, camera, renderer });
G.opt.invertY=!!store.get('invertY'); G.opt.bloom=store.get('bloom')!==false;
G.opt.rain=!!store.get('rain'); G.opt.music=store.get('music')!==false;G.level=[0,1,2].includes(store.get('level'))?store.get('level'):1;
{ const ss=store.get('stats'); if (ss) Object.assign(G.stats,ss); }
const unlocked=new Set(store.get('ach')||[]);
initWorld(scene); initFx(scene); initWeapons(camera); initPlayerBody(scene);
initGfx(touch);
G.wave.best=store.get('best')||0;

// ---------- сообщения ----------
let toastT=0;
function toast(msg) { const t=$('#toast'); t.textContent=msg; t.classList.add('on'); toastT=2.6; }
let markT=0, vignette=0, dmgT=0;
const dmgEl=$('#dmgdir');
events.hit=(target,n,crit)=>{
  markT=.13;sfx(crit?'critical':'hit');
  const wrap=$('#numbers');
  if(wrap.children.length>=8)wrap.firstChild.remove();
  const b=el('b',null,(crit?'✦ ':'')+Math.round(n));
  b.style.marginLeft=rnd(36,-5)+'px';b.style.marginTop=rnd(16,-18)+'px';
  if(crit)b.style.color='#ffad59';
  wrap.append(b);b.onanimationend=()=>b.remove();
};
events.kill=(t,from,crit)=>{
  if(from===G.player)sfx('kill');
  const line=el('div','feed-line',(crit?'В голову  ·  ':'×  ')+(t.def?.name||'Цель'));
  $('#feed').prepend(line); setTimeout(()=>line.remove(),3000);
  while ($('#feed').children.length>4) $('#feed').lastChild.remove();
  if (G.wave.on && (from===G.player||from?.team==='free')) G.wave.score+=Math.round(t.maxHp*(from===G.player?1+Math.min(G.combo-1,8)*.15:.5)/10)*10;
};
events.hurtPlayer=from=>{
  vignette=Math.min(1,vignette+0.45); sfx('hurt'); G.shake=Math.max(G.shake,0.12);
  if (from?.pos) {
    const dx=from.pos.x-G.player.pos.x, dz=from.pos.z-G.player.pos.z, yaw=G.player.yaw;
    const ahead=dx*-Math.sin(yaw)+dz*-Math.cos(yaw), right=dx*Math.cos(yaw)+dz*-Math.sin(yaw);
    dmgEl.style.transform=`rotate(${Math.atan2(right,ahead)}rad)`; dmgT=1;
  }
};
events.death=()=>{
  release(); engineSound(false); arsenal.zoom=false;
  resetControls();spawnMenu.hidden=gameMenu.hidden=true;exitPhoto();
  $('#death').classList.remove('won');$('#death h2').textContent='ПОРАЖЕНИЕ';
  $('#respawn').textContent=G.raid||G.wave.on?'ЕЩЁ РАЗ':'ВОЗРОДИТЬСЯ';
  retry=G.raid?'raid':G.wave.on?'wave':null;
  let text=G.raid?'Маяки  '+Math.min(3,G.raid.stage)+' / 3   ·   Убийства  '+(G.kills-G.raid.start):'Вас одолели.';
  if (G.wave.on) {
    const w=G.wave; const record=w.score>w.best; if (record) { w.best=w.score; store.set('best',w.best); }
    text=`Волна ${w.n}. Счёт ${w.score}${record?' — новый рекорд!':`, рекорд ${w.best}`}`;
    w.on=false;
  }
  store.set('stats',G.stats);$('#death-text').textContent=text; $('#death').hidden=false; document.exitPointerLock?.();
};
let retry=null;
function respawn() {
  if(retry){const old=retry;retry=null;if(old==='wave'&&G.netRole==='host')startWaves();else launch(old,G.map);return}
  G.combo=0;G.charge=100;arsenal.reload=0;arsenal.cd=0;
  const p=G.player; if (p.vehicle) leaveMachine();
  p.dead=false; p.hp=100; p.ap=100; p.pos.set(0,spawnY(),20); p.vel.set(0,0,0); p.yaw=0; p.pitch=0;
  arsenal.ammo=WEAPONS.map(w=>w.mag); $('#death').hidden=true; vignette=0; lockPointer();
}

// ---------- спавн ----------
function spot(dist=30) {
  const r=look(dist);
  const p=r.point.clone();
  const back=V(); camera.getWorldDirection(back);
  if (r.t<dist) p.addScaledVector(back,-1.2);
  else { p.copy(G.player.pos).add(V(-Math.sin(G.player.yaw)*12,0,-Math.cos(G.player.yaw)*12)); p.y=0; }
  p.y=Math.max(rampHeight(p.x,p.z), Math.min(p.y, G.player.pos.y+6)); p.y=Math.max(0,p.y);
  p.x=clamp(p.x,-115,115); p.z=clamp(p.z,-115,115);
  return p;
}
function remember(items) { G.undo.push(items.filter(Boolean)); if (G.undo.length>60) G.undo.shift(); }
function spawnUnit(type,count=1) {
  if(!Object.hasOwn(UNITS,type))return;count=clamp(Math.floor(count)||1,1,12);
  if (G.netRole==='guest') { netSend({type:'spawnUnit',unit:type,count}); toast('Запрос хосту: '+UNITS[type].name); return; }
  const c=spot(), list=[];
  for (let i=0;i<count;i++) {
    const p=c.clone(); if (count>1) { p.x+=(i%3-1)*1.6; p.z+=(Math.floor(i/3)-0.5)*1.6; }
    p.y+=0.1; const [sh,sw]=SIZE[UNITS[type].body], sc=UNITS[type].scale||1;
    freeSpot(p,sw*sc,sh*sc,G.player.pos.x,G.player.pos.z); list.push(addUnit(type,p));
  }
  remember(list); toast(`${UNITS[type].name}${count>1?' ×'+count:''}`);
}
function spawnProp(type) {
  if(!Object.hasOwn(PROPS,type))return;
  if (G.netRole==='guest') { netSend({type:'spawnProp',prop:type}); toast('Запрос хосту: '+PROPS[type].name); return; }
  const def=PROPS[type], p=spot(24);
  p.y+=def.mass>0?0.4:0.02;
  const rot=Math.round(G.player.yaw/(Math.PI/2));
  if (def.mass===0 && !def.ramp) { p.x=Math.round(p.x*2)/2; p.z=Math.round(p.z*2)/2; }
  if (Math.hypot(p.x-G.player.pos.x,p.z-G.player.pos.z) < Math.max(def.w,def.d)/2+1) { p.x-=Math.sin(G.player.yaw)*3; p.z-=Math.cos(G.player.yaw)*3; }
  remember([addProp(type,p,rot)]); G.stats.props++; if (type.startsWith('flag_')) G.stats.flags++; toast(def.name);
}
function spawnMachine(type,team) {
  if(!Object.hasOwn(MACHINES,type)||!['free','corps'].includes(team))return;
  if (G.netRole==='guest') { netSend({type:'spawnMachine',machine:type,team}); toast('Запрос хосту: '+MACHINES[type].name); return; }
  const p=spot(30); if (MACHINES[type].kind==='air') p.y+=1;
  freeSpot(p,MACHINES[type].hw+0.3,MACHINES[type].h,G.player.pos.x,G.player.pos.z);
  const e=addMachine(type,team,p,G.player.yaw+Math.PI);
  if (MACHINES[type].kind==='air' && team!=='free') { e.pos.y=28; }
  if (MACHINES[type].kind==='air' && team==='free') e.autopilot=false;
  remember([e]); toast(MACHINES[type].name+(team==='free'?' вольных':' корпуса'));
}
function undo() {
  if (G.netRole==='guest') { toast('В сети отменять может только хост'); return; }
  while (G.undo.length) {
    const items=G.undo.pop().filter(o=>!o.dead && o!==G.player.vehicle);
    if (!items.length) continue;
    for (const o of items) o.isProp?removeProp(o,true):removeEnt(o);
    toast('Отменено'); return;
  }
  toast('Отменять нечего');
}
function clearAll(force=false) {
  if (G.netRole==='guest'&&!force) { toast('В сетевой игре мир очищает только хост'); return; }
  release(); if (G.player.vehicle) leaveMachine();
  stopEvent();endRaid();clearPowers();document.body.classList.remove('raid');$('#spawn-btn').textContent='СПАВН';
  if(G.wave.on&&G.wave.score>G.wave.best){G.wave.best=G.wave.score;store.set('best',G.wave.best)}
  if(G.netRole==='host')puppets.clear();
  arsenal.zoom=false;arsenal.cd=arsenal.reload=0;G.shake=0;
  while (G.props.length) removeProp(G.props[0]);
  while (G.ents.length) removeEnt(G.ents[0]);
  G.shots.forEach(s=>scene.remove(s.mesh)); G.shots.length=0; G.fuses.length=0; clearFx();
  G.corpses.forEach(c=>scene.remove(c.mesh)); G.corpses.length=0;
  G.undo.length=0; G.wave.on=false; G.player.vel.set(0,0,0);
}
function spawnY(){
  let y=0;
  for(const s of G.solids) if(Math.abs(s.pos.x)<s.hw+.4&&Math.abs(s.pos.z-20)<s.hd+.4&&s.pos.y<=y+.1)y=Math.max(y,s.pos.y+s.h);
  return Math.max(y,rampHeight(0,20));
}
function changeMap(id,force=false,seed) {
  if(!Object.hasOwn(MAPS,id))return;
  if (G.netRole==='guest'&&!force) { toast('Карту меняет только хост'); return; }
  clearAll(true); loadMap(id,seed);
  const p=G.player;
  p.dead=false; p.hp=100; p.ap=100; p.chute=false;
  $('#feed').replaceChildren();$('#numbers').replaceChildren();markT=0;dmgT=0;dmgEl.style.opacity=0;
  p.pos.set(0,spawnY(),20); p.vel.set(0,0,0); p.yaw=0; p.pitch=0;
  $('#death').hidden=true; vignette=0;
  if (G.netRole==='host') netBroadcast({type:'map',map:G.map,seed:G.seed,night:G.opt.night});
  toast('Карта: '+MAPS[id].name);
}

// ---------- волны ----------
function startWaves() {
  if (G.netRole==='guest') { toast('Выживание запускает только хост'); return; }
  clearAll(); G.opt.fly=false; G.opt.god=false; G.opt.ignore=false; G.opt.noai=false; G.opt.slowmo=false; syncToggles();
  const pl=G.player;
  pl.dead=false; pl.chute=false; pl.pos.set(0,spawnY(),20); pl.vel.set(0,0,0); pl.yaw=0; pl.pitch=0;
  $('#death').hidden=true; vignette=0;
  Object.assign(pl,{hp:100,ap:100}); arsenal.ammo=WEAPONS.map(w=>w.mag);
  Object.assign(G.wave,{ on:true, n:0, wait:3, score:0 });
  addUnit('fighter',V(-3,spawnY()+.1,16)); addUnit('medic',V(3,spawnY()+.1,16));
  closeGame(); toast('Выживание: приготовьтесь');
}
function nextWave() {
  const w=G.wave; w.n++; G.stats.maxWave=Math.max(G.stats.maxWave,w.n);
  const pool=['walker','guard','hopper','guard','soldier','reaper','walker'];
  if (w.n>=2) pool.push('bomber','spitter');
  if (w.n>=3) pool.push('soldier','hound','heavy');
  if (w.n>=4) pool.push('marksman','spitter');
  if (w.n>=5) pool.push('elite','elite','brute');
  if(w.n>=2)pool.push('wasp');
  if(w.n>=4)pool.push('mother');
  const count=Math.min(30,3+w.n*2+(G.level-1)*2);
  const theme=w.n%4, label=['Налёт дронов','Смешанная атака','Нашествие роя','Штурм корпуса'][theme];
  const spawnAt=()=>{ const a=rnd(Math.PI*2), r=rnd(50,32); return V(clamp(G.player.pos.x+Math.cos(a)*r,-110,110), G.map==='war'?1.72:0, clamp(G.player.pos.z+Math.sin(a)*r,-110,110)); };
  const free=p=>!G.solids.some(s=>s.pos.y+s.h>p.y&&Math.abs(p.x-s.pos.x)<s.hw+1 && Math.abs(p.z-s.pos.z)<s.hd+1);
  const place=()=>{ let p=spawnAt(); for (let i=0;i<20&&!free(p);i++) p=spawnAt(); return p; };
  const group=theme===0?['wasp','wasp','wasp','guard','hound']:theme===1?pool:pool.filter(id=>UNITS[id].team===(theme===2?'swarm':'corps'));
  for(let i=0;i<count;i++)addUnit(pick(group),place());
  if(w.n%5===0)addUnit(w.n%10===0?'archon':'colossus',place());
  if (w.n%4===0) addUnit('engineer',V(G.player.pos.x+3,G.player.pos.y+0.1,G.player.pos.z+3));
  if (w.n%3===0) { const p=place(); addProp('medkit',V(G.player.pos.x+2,G.player.pos.y+2,G.player.pos.z)); addUnit('fighter',V(G.player.pos.x-2,G.player.pos.y+0.1,G.player.pos.z+2)); }
  sfx('wave'); toast('Волна '+w.n+' · '+label);
}
function updateWave(dt) {
  const w=G.wave; if (!w.on) return;
  const list=G.ents.filter(e=>e.kind==='npc'&&hostile('free',e.team)), enemies=list.length;
  for (const e of list) {
    e.lost = (!e.sees||e.frozen||e.pos.distanceTo(G.player.pos)>70) && !e.heldPhys ? (e.lost||0)+dt : 0;
    if (e.lost>15) { e.frozen=false; const a=rnd(Math.PI*2); e.pos.set(clamp(G.player.pos.x+Math.cos(a)*24,-110,110),0.1,clamp(G.player.pos.z+Math.sin(a)*24,-110,110)); freeSpot(e.pos,e.hw,e.h,G.player.pos.x,G.player.pos.z); e.vel.set(0,0,0); e.lost=0; }
  }
  if (enemies===0) {
    if (w.wait<=0) { w.wait=6; if (w.n) { toast(`Волна ${w.n} отбита`); G.player.hp=Math.min(100,G.player.hp+40); G.player.ap=Math.min(100,G.player.ap+40); } }
    w.wait-=dt; if (w.wait<=0) nextWave();
  }
}

// ---------- сохранения ----------
const r2=n=>Math.round(n*100)/100;
function snapshot() {
  return { v:1, map:G.map, seed:G.seed,night:G.opt.night,
    props:G.props.map(p=>[p.type,r2(p.pos.x),r2(p.pos.y),r2(p.pos.z),p.rot,p.frozen?1:0]),
    units:G.ents.filter(e=>e.kind==='npc').map(e=>[e.type,r2(e.pos.x),r2(e.pos.y),r2(e.pos.z)]),
    machines:G.ents.filter(e=>e.kind!=='npc').map(e=>[e.type,e.team,r2(e.pos.x),r2(e.pos.y),r2(e.pos.z),r2(e.yaw)]) };
}
function restore(data) {
  if (G.netRole==='guest') { toast('В сетевой игре сохранения загружает только хост'); return false; }
  if (!data || data.v!==1 || !Object.hasOwn(MAPS,data.map) || !Array.isArray(data.props)) { toast('Это не сохранение «Разлома»'); return false; }
  const num=a=>a.every(Number.isFinite);
  G.opt.night=!!data.night; changeMap(data.map,false,data.seed); syncToggles();
  for (const row of data.props.slice(0,250)) { if (!Array.isArray(row)) continue; const [t,x,y,z,rot,f]=row; if (Object.hasOwn(PROPS,t)&&num([x,y,z,rot])) addProp(t,V(x,y,z),rot,!!f); }
  for (const row of (Array.isArray(data.units)?data.units:[]).slice(0,90)) { if (!Array.isArray(row)) continue; const [t,x,y,z]=row; if (Object.hasOwn(UNITS,t)&&num([x,y,z])) addUnit(t,V(x,y,z)); }
  for (const row of (Array.isArray(data.machines)?data.machines:[]).slice(0,24)) {
    if (!Array.isArray(row)) continue; const [t,team,x,y,z,yaw]=row;
    if (Object.hasOwn(MACHINES,t)&&['free','corps'].includes(team)&&num([x,y,z,yaw])) { const e=addMachine(t,team,V(x,y,z),yaw); if (e&&team==='free'&&e.kind==='air') e.autopilot=false; }
  }
  toast('Загружено'); return true;
}

// ---------- мультиплеер (P2P, хост ведёт мир) ----------
let netStatusEl=null;
const puppets=new Map();
function setNetStatus(t) { if (netStatusEl) netStatusEl.textContent=t; }
const findEntById=id=>G.ents.find(e=>e.netId===id);
const findPropById=id=>G.props.find(p=>p.netId===id);
const findCorpseById=id=>G.corpses.find(c=>c.netId===id);
function findNetObj(kind,id) { return kind==='prop'?findPropById(id):kind==='corpse'?findCorpseById(id):findEntById(id); }
function buildSnapshot(excludeId) {
  const ents=G.ents.map(e=>({id:e.netId,kind:e.kind,type:e.type,team:e.team,pos:e.pos.toArray(),vel:e.vel.toArray(),yaw:e.yaw||0,hp:Math.ceil(e.hp),maxHp:e.maxHp,dead:!!e.dead,speed:e.speed||0,phase:e.phase||0,cd:e.cd||0,pitch:e.pitch||0,roll:e.roll||0,turretYaw:e.turret?e.turret.rotation.y:0,turretPitch:e.turret?e.turret.rotation.x:0,rp:e.isRemotePlayer?e.guestId:0}));
  ents.push({id:'host',kind:'npc',type:'fighter',team:'free',pos:G.player.pos.toArray(),vel:G.player.vel.toArray(),yaw:G.player.yaw,hp:Math.ceil(G.player.hp),maxHp:100,dead:G.player.dead,speed:0,phase:hostPhase,cd:0,pitch:0,roll:0,turretYaw:0,turretPitch:0,rp:0});
  const props=G.props.map(p=>({id:p.netId,type:p.type,pos:p.pos.toArray(),vel:p.vel.toArray(),rot:p.rot,frozen:!!p.frozen,hp:Math.ceil(p.hp)}));
  return {type:'snap',wave:G.wave.on?{n:G.wave.n,wait:G.wave.wait,score:G.wave.score}:null,ents:ents.filter(e=>e.rp!==excludeId),props};
}
function applySnapshot(snap) {
  G.remoteWave=snap.wave||null;
  const seen=new Set();
  for (const se of snap.ents) {
    seen.add(se.id);if(se.dead&&!findEntById(se.id))continue;
    let e=findEntById(se.id);
    if (!e) {
      if (se.kind==='npc') { const u=addUnit(se.type,V(se.pos[0],se.pos[1],se.pos[2])); if (!u) continue; u.remote=true; u.netId=se.id; u._netTarget=V(se.pos[0],se.pos[1],se.pos[2]); u._netVel=V(se.vel[0],se.vel[1],se.vel[2]); e=u; }
      else { const m=addMachine(se.type,se.team,V(se.pos[0],se.pos[1],se.pos[2]),se.yaw); if (!m) continue; m.remote=true; m.netId=se.id; m._netTarget=V(se.pos[0],se.pos[1],se.pos[2]); m._netVel=V(se.vel[0],se.vel[1],se.vel[2]); e=m; }
    }
    if(se.dead){ const fv=V(se.vel[0],se.vel[1],se.vel[2]); killUnit(e,{pos:e.pos.clone().addScaledVector(fv,-0.1),vel:fv}); continue; }
    e._netTarget.set(se.pos[0],se.pos[1],se.pos[2]); e._netVel.set(se.vel[0],se.vel[1],se.vel[2]);
    e.hp=se.hp; e.maxHp=se.maxHp; e.team=se.team; e.yaw=se.yaw; e.phase=se.phase||e.phase; e.cd=se.cd||0;
    if (e.turret) { e.turret.rotation.y=se.turretYaw||0; e.turret.rotation.x=se.turretPitch||0; }
    if (e.kind!=='npc') { e.speed=se.speed||0; e.pitch=se.pitch||0; e.roll=se.roll||0; e.visY=se.pos[1]; }
  }
  for (const e of [...G.ents]) if (e.remote&&e.netId&&!seen.has(e.netId)) removeEnt(e);
  const seenP=new Set();
  for (const sp of snap.props) {
    seenP.add(sp.id);
    let p=findPropById(sp.id);
    if (!p) { const np=addProp(sp.type,V(sp.pos[0],sp.pos[1],sp.pos[2]),sp.rot,sp.frozen); if (!np) continue; np.remote=true; np.netId=sp.id; p=np; }
    if (!(arsenal.grab&&arsenal.grab.obj===p)) { p.pos.set(sp.pos[0],sp.pos[1],sp.pos[2]); p.vel.set(sp.vel[0],sp.vel[1],sp.vel[2]); }
    p.frozen=sp.frozen; p.hp=sp.hp;
    p.mesh.position.copy(p.pos);
  }
  for (const p of [...G.props]) if (p.remote&&p.netId&&!seenP.has(p.netId)) removeProp(p);
}
function makePuppet(gid,msg) {
  const m=unitModel('fighter',UNITS.fighter);
  const pup={kind:'npc',netId:'p'+gid,type:'fighter',def:UNITS.fighter,team:'free',mesh:m.g,legs:m.legs,knees:m.knees,arms:m.arms,elbows:m.elbows,head:m.head,
    bar:{g:new THREE.Group(),fg:{scale:{x:1}}},pos:V(msg.pos[0],msg.pos[1],msg.pos[2]),vel:V(msg.vel[0],msg.vel[1],msg.vel[2]),hw:0.36,h:1.85,hp:msg.hp||100,maxHp:100,mass:4,
    cd:0,think:0,target:null,sees:false,phase:0,strafe:1,stuck:0,slow:0,healT:0,yaw:msg.yaw||0,baseScale:1,remote:true,isRemotePlayer:true,guestId:gid,
    _netTarget:V(msg.pos[0],msg.pos[1],msg.pos[2]),_netVel:V(msg.vel[0],msg.vel[1],msg.vel[2])};
  m.g.position.copy(pup.pos); G.scene.add(m.g); G.ents.push(pup); puppets.set(gid,pup);
  return pup;
}
function cleanupNetGuest() {
  for (const e of [...G.ents]) if (e.remote) removeEnt(e);
  for (const p of [...G.props]) if (p.remote) removeProp(p);
  G.netRole=null;G.remoteWave=null;
}
function hostSpawnAt(pup,fn) {
  if (!pup) { fn(); return; }
  const sv={pos:G.player.pos.clone(),vel:G.player.vel.clone(),yaw:G.player.yaw,pitch:G.player.pitch};
  G.player.pos.copy(pup.pos); G.player.yaw=pup.yaw; G.player.pitch=0; G.player.vel.set(0,0,0); updateCamera(0.016);
  fn();
  G.player.pos.copy(sv.pos); G.player.vel.copy(sv.vel); G.player.yaw=sv.yaw; G.player.pitch=sv.pitch; updateCamera(0.016);
}
function hostHandle(msg,gid) {
  if (msg.type==='hello') {
    if (!puppets.has(gid)) makePuppet(gid,msg);
    netSendTo(gid,{type:'map',map:G.map,seed:G.seed,night:G.opt.night});
    netSendTo(gid,buildSnapshot(gid));
    setNetStatus('Игроков в комнате: '+(puppets.size+1));
    return;
  }
  if (msg.type==='player') {
    const pup=puppets.get(gid);
    if (msg.dead) {
      if (pup&&!pup.dead) { puppets.delete(gid); const fv=V(msg.vel[0],msg.vel[1],msg.vel[2]); killUnit(pup,{pos:pup.pos.clone().addScaledVector(fv,-0.1),vel:fv}); }
      return;
    }
    if (!pup||pup.dead) { makePuppet(gid,msg); return; }
    pup._netTarget.set(msg.pos[0],msg.pos[1],msg.pos[2]); pup._netVel.set(msg.vel[0],msg.vel[1],msg.vel[2]);
    pup.vel.copy(pup._netVel); pup.yaw=msg.yaw; pup.hp=msg.hp;
    if (msg.drive) {
      const m=findEntById(msg.drive.id);
      if (m&&m.netDriven===gid) m.netInput={x:msg.drive.x,z:msg.drive.z,turn:0,aimDir:V(msg.drive.aimDir[0],msg.drive.aimDir[1],msg.drive.aimDir[2]),aim:msg.drive.aim?V(msg.drive.aim[0],msg.drive.aim[1],msg.drive.aim[2]):m.pos.clone().add(V(0,1,4)),firing:msg.drive.firing};
    }
    return;
  }
  if(msg.type==='ability'){
    const pup=puppets.get(gid);
    if(!pup||!Array.isArray(msg.pos)||msg.pos.length!==3||!msg.pos.every(Number.isFinite))return;
    const pos=V(...msg.pos);
    if(msg.id==='vortex'&&pos.distanceTo(pup.pos)<50)vortex(pos,pup);
    if(msg.id==='nova'&&pos.distanceTo(pup.pos)<5)pulse(pos,pup);
    return;
  }
  if (msg.type==='hit') {
    if (msg.id==='host') { const pup=puppets.get(gid); hurt(G.player,msg.dmg,{pos:pup?pup.pos.clone():G.player.pos.clone(),vel:V()}); return; }
    const o=msg.kind==='prop'?findPropById(msg.id):findEntById(msg.id); if (!o) return;
    hurt(o,msg.dmg,G.player);
    if (o.isProp&&!o.dead&&o.mass>0&&!o.frozen&&msg.dir) o.vel.addScaledVector(V(msg.dir[0],msg.dir[1],msg.dir[2]),2.5/Math.max(o.mass,0.1));
    return;
  }
  if (msg.type==='shot') { tracer(V(msg.from[0],msg.from[1],msg.from[2]),V(msg.to[0],msg.to[1],msg.to[2]),msg.color||0xffd27a,msg.width||0.02,0.06,false); return; }
  if (msg.type==='proj') {
    G.netExclude=gid;
    shoot(V(msg.pos[0],msg.pos[1],msg.pos[2]),V(msg.dir[0],msg.dir[1],msg.dir[2]),{speed:msg.speed,dmg:msg.dmg,team:'free',owner:puppets.get(gid)||G.player,netFrom:gid,color:msg.color,blast:msg.blast,size:msg.size,arrow:msg.arrow,trail:msg.trail,ice:msg.ice,gravity:msg.gravity});
    G.netExclude=null;
    return;
  }
  if (msg.type==='enterReq') { const o=findEntById(msg.id); if (o) netEnterMachine(o,puppets.get(gid),gid); return; }
  if (msg.type==='exitReq') { const o=findEntById(msg.id); if (o) netExitMachine(o); return; }
  if (msg.type==='drive') {
    const o=findEntById(msg.id);
    if (o&&o.netDriven===gid&&msg.drive) o.netInput={x:msg.drive.x,z:msg.drive.z,turn:0,aimDir:V(msg.drive.aimDir[0],msg.drive.aimDir[1],msg.drive.aimDir[2]),aim:msg.drive.aim?V(msg.drive.aim[0],msg.drive.aim[1],msg.drive.aim[2]):o.pos.clone().add(V(0,1,4)),firing:msg.drive.firing};
    return;
  }
  if (msg.type==='spawnUnit') { hostSpawnAt(puppets.get(gid),()=>spawnUnit(msg.unit,msg.count)); return; }
  if (msg.type==='spawnProp') { hostSpawnAt(puppets.get(gid),()=>spawnProp(msg.prop)); return; }
  if (msg.type==='spawnMachine') { hostSpawnAt(puppets.get(gid),()=>spawnMachine(msg.machine,msg.team)); return; }
  if (msg.type==='delete') {
    const o=findNetObj(msg.kind,msg.id); if (!o) return;
    if (msg.kind==='prop') removeProp(o);
    else { if (o===G.player.vehicle) leaveMachine(); removeEnt(o); }
    return;
  }
  if (msg.type==='freeze') { const o=findNetObj(msg.kind,msg.id); if (o) setFrozen(o,msg.kind,msg.on); return; }
  if (msg.type==='hold') {
    const o=findNetObj(msg.kind,msg.id); if (!o) return;
    if (msg.kind==='prop') { o.held=true; o.frozen=false; if (o.mass===0) o.mass=1; o.pos.set(msg.pos[0],msg.pos[1],msg.pos[2]); o.vel.set(0,0,0); o.mesh.position.copy(o.pos); }
    else if (msg.kind==='corpse') { o.heldPhys=true; o.frozen=false; o.mesh.position.set(msg.pos[0],msg.pos[1],msg.pos[2]); }
    else { o.heldPhys=true; o.frozen=false; if (o.kind==='machine') o.speed=0; o.pos.set(msg.pos[0],msg.pos[1],msg.pos[2]); o.vel.set(0,0,0); o.mesh.position.copy(o.pos); }
    const pup=puppets.get(gid);
    if (pup) { const bp=msg.kind==='corpse'?o.mesh.position.clone().add(V(0,1,0)):o.pos.clone().add(V(0,1.2,0)); tracer(pup.pos.clone().add(V(0,1.4,0)),bp,0x66d9ff,0.02,0.08,false); }
    return;
  }
  if (msg.type==='holdEnd') {
    const o=findNetObj(msg.kind,msg.id); if (!o) return;
    const vv=V(msg.vel[0],msg.vel[1],msg.vel[2]);
    if (msg.kind==='prop') { o.held=false; o.frozen=msg.frozen; o.vel.copy(msg.frozen?V():vv); o.thrown=o.vel.lengthSq()>16; }
    else if (msg.kind==='corpse') { o.heldPhys=false; o.frozen=msg.frozen; o.vx=msg.frozen?0:vv.x; o.vy=msg.frozen?0:vv.y; o.vz=msg.frozen?0:vv.z; }
    else if (msg.kind==='machine') { o.heldPhys=false; o.frozen=msg.frozen; if (msg.frozen) { o.speed=0; o.vel.set(0,0,0); } else { const fw=V(Math.sin(o.yaw),0,Math.cos(o.yaw)); o.speed=clamp(vv.dot(fw),-(o.def.speed||0)*.4,o.def.speed||0); o.vel.y=vv.y; } }
    else { o.heldPhys=false; o.frozen=msg.frozen; o.vel.copy(msg.frozen?V():vv); }
    return;
  }
}
function guestHandle(msg) {
  if(msg.type==='sky'){setNight(!!msg.night);syncToggles();return}
  if (msg.type==='snap') { applySnapshot(msg); return; }
  if (msg.type==='map') { G.opt.night=!!msg.night;changeMap(msg.map,true,msg.seed); syncToggles(); return; }
  if (msg.type==='tracer') { tracer(V(msg.a[0],msg.a[1],msg.a[2]),V(msg.b[0],msg.b[1],msg.b[2]),msg.color,msg.width||0.02,0.07,false); return; }
  if (msg.type==='proj') { shoot(V(msg.pos[0],msg.pos[1],msg.pos[2]),V(msg.dir[0],msg.dir[1],msg.dir[2]),{speed:msg.speed,dmg:msg.dmg,team:msg.team,owner:null,isNet:true,color:msg.color,blast:msg.blast,size:msg.size,arrow:msg.arrow,trail:msg.trail,ice:msg.ice,gravity:msg.gravity}); return; }
  if (msg.type==='dmg') { hurt(G.player,msg.amount,{pos:msg.fromPos?V(msg.fromPos[0],msg.fromPos[1],msg.fromPos[2]):G.player.pos.clone(),vel:V()}); return; }
  if (msg.type==='death') { const e=findEntById(msg.id); if (e&&!e.dead) { const fv=V(msg.vel[0],msg.vel[1],msg.vel[2]); killUnit(e,{pos:e.pos.clone().addScaledVector(fv,-0.1),vel:fv}); } return; }
  if (msg.type==='wreck') { const e=findEntById(msg.id); if (e) killMachine(e); return; }
}
function onNetMessage(msg,fromId) {
  if (msg.type==='_open') {
    if (G.netRole==='guest') { netSend({type:'hello',pos:G.player.pos.toArray(),vel:G.player.vel.toArray(),yaw:G.player.yaw,hp:G.player.hp}); setNetStatus('Гость: соединение установлено'); toast('Подключено к хосту!'); }
    else setNetStatus('Хост: гость подключается...');
    return;
  }
  if (msg.type==='_dc') {
    if (G.netRole==='host') {
      const pup=puppets.get(fromId);
      if (pup) { puppets.delete(fromId); removeEnt(pup); }
      for(const v of G.ents)if(v.netDriven===fromId)netExitMachine(v);
      setNetStatus(puppets.size?('Игроков в комнате: '+(puppets.size+1)):'Не в сети');
    } else if (G.netRole==='guest') { netDisconnectAll();cleanupNetGuest(); setNetStatus('Не в сети'); toast('Соединение с хостом закрыто'); }
    return;
  }
  if (G.netRole==='host') hostHandle(msg,fromId);
  else if (G.netRole==='guest') guestHandle(msg);
}
netInit(onNetMessage);

// ---------- меню ----------
const toggles=[['ignore','Враги меня не видят'],['god','Бессмертие'],['noai','Заморозить ИИ'],['follow','Союзники идут за мной'],['fly','Полёт'],['slowmo','Замедление'],['night','Ночь'],['shake','Тряска камеры'],['invertY','Инвертировать вертикаль'],['bloom','Bloom и мягкая графика'],['rain','Дождь'],['music','Музыка']];
function btn(label, fn, cls='', title='') { const b=el('button','sb '+cls,label); b.type='button'; if (title) b.title=title; b.onclick=()=>{ sfx('click'); fn(b); }; return b; }
function group(parent, title, items) {
  parent.append(el('h3',null,title));
  const g=el('div','grid'); g.append(...items); parent.append(g);
}
function syncToggles() {
  for (const b of document.querySelectorAll('[data-opt]')) b.setAttribute('aria-pressed', String(!!G.opt[b.dataset.opt]));
  document.body.classList.toggle('flying', !!G.opt.fly);
}
function syncQuality() {
  for (const b of document.querySelectorAll('[data-q]')) b.setAttribute('aria-pressed', String(b.dataset.q==='auto'?!gfx.manual:b.dataset.q===gfx.level));
}
let slN=0;
function sliderRow(parent, label, min, max, step, value, fmt, oninput) {
  const row=el('div','setrow'), id='sl'+(++slN);
  const lab=el('label',null,label); lab.htmlFor=id;
  const out=el('output',null,fmt(value));
  const inp=el('input'); inp.type='range'; inp.id=id; inp.min=min; inp.max=max; inp.step=step; inp.value=value;
  inp.oninput=()=>{ out.textContent=fmt(+inp.value); oninput(+inp.value); };
  row.append(lab,out,inp); parent.append(row);
}
const units=team=>Object.entries(UNITS).filter(([,d])=>d.team===team).map(([k,d])=>btn(d.name,()=>spawnUnit(k),'t-'+team,
  `HP ${d.hp} · скорость ${d.speed}${d.atk?` · урон ${d.dmg}`:''} · ${d.team==='free'?'ваш союзник':d.team==='corps'?'враг корпуса':d.team==='swarm'?'рой, враждует со всеми':'нейтрал'}`));
const ACH=[
  {id:'breakthrough',name:'Закрыть Разлом',desc:'Успешно эвакуируйтесь',p:s=>s.wins,t:1},
  {id:'tower',name:'На связи',desc:'Активируйте 3 маяка',p:s=>s.beacons,t:3},
  {id:'double',name:'Без передышки',desc:'Серия из 5 убийств',p:s=>s.combo,t:5},
  {id:'head',name:'Хирург',desc:'10 убийств в голову',p:s=>s.headshots,t:10},
  {id:'nova',name:'Всплеск',desc:'Используйте импульс 10 раз',p:s=>s.pulses,t:10},
  {id:'first',name:'Первая кровь',desc:'Убейте первого врага',p:s=>s.kills,t:1},
  {id:'killer10',name:'Штурмовик',desc:'10 убийств',p:s=>s.kills,t:10},
  {id:'killer50',name:'Легенда поля боя',desc:'50 убийств',p:s=>s.kills,t:50},
  {id:'shots100',name:'Меткий глаз',desc:'100 выстрелов',p:s=>s.shots,t:100},
  {id:'shots1000',name:'Шквал огня',desc:'1000 выстрелов',p:s=>s.shots,t:1000},
  {id:'boom10',name:'Салют',desc:'10 взрывов',p:s=>s.booms,t:10},
  {id:'boom50',name:'Артиллерист',desc:'50 взрывов',p:s=>s.booms,t:50},
  {id:'jump25',name:'Прыгун',desc:'25 прыжков',p:s=>s.jumps,t:25},
  {id:'traveler',name:'Путешественник',desc:'Пройти 1 км пешком или в полёте',p:s=>Math.floor(s.dist),t:1000,unit:'м'},
  {id:'driver',name:'Водитель',desc:'Проехать 1 км за рулём',p:s=>Math.floor(s.drive),t:1000,unit:'м'},
  {id:'builder',name:'Строитель',desc:'Поставить 25 предметов',p:s=>s.props,t:25},
  {id:'flagman',name:'Флагман',desc:'Поставить 10 флагов',p:s=>s.flags,t:10},
  {id:'freezer',name:'Крио-сторож',desc:'Заморозить 5 объектов',p:s=>s.freezes,t:5},
  {id:'wave5',name:'Выживший',desc:'Дожить до 5-й волны',p:s=>s.maxWave,t:5},
  {id:'colossus',name:'Убийца колоссов',desc:'Убейте Колосса своим выстрелом',p:s=>s.colossus,t:1},
  {id:'healer',name:'Сам себе врач',desc:'Восстановить 300 здоровья',p:s=>Math.floor(s.healed),t:300},
  {id:'stars',name:'Звездочёт',desc:'Собрать 25 золотых звёзд',p:s=>s.stars,t:25},
  {id:'corpses',name:'Могильщик',desc:'Увидеть 25 павших рэгдоллов',p:s=>s.corpses,t:25}
];
let syncAchPage=()=>{}, statSaveT=0, snapT=0, playerT=0, hostPhase=0;
function checkAchievements() {
  for (const a of ACH) {
    if (unlocked.has(a.id)||a.p(G.stats)<a.t) continue;
    unlocked.add(a.id); store.set('ach',[...unlocked]); store.set('stats',G.stats);
    toast('Достижение открыто: '+a.name); sfx('unlock'); syncAchPage();
  }
}
let switchPage;
function buildMenu() {
  const spawnPages={}, gamePages={};
  for (const [id,label] of [['spawn','Существа'],['tech','Техника'],['build','Стройка'],['guns','Арсенал'],['events','События']]) {
    const tab=btn(label,()=>showSpawn(id),'tab'); tab.dataset.tab=id; $('#spawn-tabs').append(tab);
    spawnPages[id]=el('div','page'); $('#spawn-pages').append(spawnPages[id]);
  }
  for (const [id,label] of [['world','Мир'],['game','Игра'],['ach','Достижения']]) {
    const tab=btn(label,()=>showGame(id),'tab'); tab.dataset.tab=id; $('#game-tabs').append(tab);
    gamePages[id]=el('div','page'); $('#game-pages').append(gamePages[id]);
  }
  function showSpawn(id) {
    for (const k in spawnPages) spawnPages[k].hidden=k!==id;
    for (const t of $('#spawn-tabs').children) t.setAttribute('aria-selected',String(t.dataset.tab===id));
    $('#spawn-pages').scrollTop=0; applySearch();
  }
  function showGame(id) {
    for (const k in gamePages) gamePages[k].hidden=k!==id;
    for (const t of $('#game-tabs').children) t.setAttribute('aria-selected',String(t.dataset.tab===id));
    $('#game-pages').scrollTop=0;
    if (id==='ach') syncAchPage();
  }
  const desc=['Ближний бой','Бросок и фиксация','Точный одиночный огонь','Скорострельный','Шары энергии','Девять дробин','Оптика и болты','Взрыв в радиусе 7 м','Замедляет цели','Удаление объектов','150 патронов','Цепная молния','Навесной огонь','Пробивает до 6 целей','Притягивает и взрывает','Поджигает врагов'];
  const weaponButton=i=>{
    const w=WEAPONS[i],b=btn(w.name,()=>{selectWeapon(i);closeSpawn()},i>=13?'t-free':'');
    b.append(el('small',null,desc[i]));return b;
  };
  group(spawnPages.guns,'Новое оружие · B / N / M',[13,14,15].map(weaponButton));
  group(spawnPages.guns,'Снаряжение',Array.from({length:13},(_,i)=>i).map(weaponButton));
  const eventButtons=list=>Object.entries(list).map(([id,[title,description]])=>{
    const b=btn(title,()=>{if(scenario(id,toast,remember))closeSpawn()},'t-free');b.append(el('small',null,description));return b;
  });
  group(spawnPages.events,'Сражения для песочницы',eventButtons(presets));
  group(spawnPages.events,'Аномалии',eventButtons(anomalies));
  group(spawnPages.events,'Управление',[btn('Остановить аномалию',()=>{stopEvent();closeSpawn()}),btn('Убрать всех',()=>{clearAll();closeSpawn()},'danger')]);
  spawnPages.events.append(el('p','note','Сражения появляются перед тобой. В одиночной песочнице можно совмещать бой с одной аномалией.'));
  switchPage=showSpawn;
  group(spawnPages.spawn,'Вольные — за вас',[...units('free'),btn('Отряд ×6',()=>spawnUnit('fighter',6),'t-free')]);
  group(spawnPages.spawn,'Корпус — враги',[...units('corps'),btn('Взвод ×6',()=>spawnUnit('soldier',6),'t-corps')]);
  group(spawnPages.spawn,'Рой — враждует со всеми',[...units('swarm'),btn('Стая ×6',()=>spawnUnit('reaper',6),'t-swarm')]);
  group(spawnPages.spawn,'Прочее',units('neutral'));
  for (const [team,title,cls] of [['free','Вольные','t-free'],['corps','Корпус (без вас стреляет по вам)','t-corps']])
    group(spawnPages.tech,title,Object.entries(MACHINES).map(([k,d])=>btn(d.name,()=>spawnMachine(k,team),cls,
      d.kind==='turret'?`HP ${d.hp} · урон ${d.gun.dmg} · неподвижная`:`HP ${d.hp} · скорость ${d.speed} · урон ${d.gun.dmg}`)));
  spawnPages.tech.append(el('p','note','Подойдите и нажмите E, чтобы сесть. Любую технику можно угнать.'));
  group(spawnPages.build,'Предметы',Object.entries(PROPS).map(([k,d])=>btn(d.name,()=>spawnProp(k),'',d.mass?`Масса ${d.mass} · HP ${d.hp}`:`Неподвижный · HP ${d.hp}`)));
  group(spawnPages.build,'Правки',[btn('Отменить (Z)',undo),btn('Очистить всё',()=>clearAll(),'danger')]);
  spawnPages.build.append(el('p','note','Физ-ган (слот 2): ЛКМ — схватить и удерживать, колесо — ближе/дальше, отпустить ЛКМ — бросить, ПКМ — заморозить в воздухе. Хватает всё: предметы, существ, технику и трупы. Инструмент удаляет (ЛКМ).'));
  group(gamePages.world,'Сессия',[btn('Продолжить',()=>closeGame(),'primary'),btn('В главное меню',()=>goHome())]);
  group(gamePages.world,'Карта',Object.entries(MAPS).map(([k,d])=>btn(d.name,()=>changeMap(k))));
  gamePages.world.append(el('p','note','Смена карты начинает новую песочницу. Сохранить постройки можно на вкладке «Игра».'));
  group(gamePages.world,'Настройки',toggles.map(([k,label])=>{
    const b=btn(label,()=>{ G.opt[k]=!G.opt[k];
      if (k==='night') { setNight(G.opt.night); if (G.netRole==='host') netBroadcast({type:'sky',night:G.opt.night}); }
      if (k==='fly') G.player.vel.set(0,0,0);
      if (k==='invertY'||k==='bloom'||k==='rain'||k==='music') store.set(k,G.opt[k]);
      if (k==='rain') setNight(G.opt.night);
      if (k==='music') setMusic(G.opt.music);
      syncToggles(); },'toggle'); b.dataset.opt=k; return b; }));
  const vol0=store.get('volume')==null?0.7:clamp(+store.get('volume'),0,1);
  setVolume(vol0);
  sliderRow(gamePages.world,'Громкость',0,1,0.05,vol0,v=>Math.round(v*100)+'%',v=>{ setVolume(v); store.set('volume',v); });
  sliderRow(gamePages.world,'Чувствительность обзора',0.4,2,0.1,sens,v=>'×'+v.toFixed(1),v=>{ sens=v; store.set('sens',v); });
  sliderRow(gamePages.world,'Поле зрения (FOV)',60,105,1,baseFov,v=>Math.round(v)+'°',v=>{ baseFov=v; camera.fov=v; camera.updateProjectionMatrix(); store.set('fov',v); });
  group(gamePages.world,'Качество изображения',[...Object.entries(QUALITY).map(([k,label])=>{
    const b=btn(label,()=>{ setQuality(k); syncQuality(); },'toggle'); b.dataset.q=k;
    b.title=k==='low'?'Без постобработки, тени 1024':k==='medium'?'Bloom, мягкая градация, тени 2048':'GTAO, Bloom, тени 4096';
    return b;
  }),(()=>{ const b=btn('Авто',()=>{ autoQuality(); syncQuality(); },'toggle'); b.dataset.q='auto'; b.title='Само снижает качество при просадках FPS'; return b; })()]);
  gamePages.world.append(el('p','note','«Авто» само снизит качество, если кадры начнут проседать. На «Низком» постобработка отключена.'));
  gamePages.world.append(el('h3',null,'Управление'));
  gamePages.world.append(el('p','note',touch
    ? 'Джойстик слева (до упора — бег), обзор свайпом по экрану или по кнопке огня. Кнопки: АЛЬТ — прицел/захват, ВНИЗ — снижение в полёте (появляется при полёте), E — техника, ЗАРЯД — перезарядка. Оружие — полоска внизу или кнопки 1–0.'
    : 'WASD — движение · Shift — бег · Пробел — прыжок · V — полёт (удерживать V — вверх, C — вниз) · Q / Tab — спавн (игра не останавливается) · P / Esc — игровое меню (пауза) · E — сесть в технику · R — перезарядка · Z — отмена · 1–0, колесо, [ ] и боковые кнопки мыши — оружие · ЛКМ — огонь · ПКМ — прицел/захват/заморозка · H — фото-режим (снимок — Enter).')); 
  group(gamePages.game,'Режим',[btn('Прорыв',()=>{if(G.netRole){toast('Прорыв — одиночный режим. Сначала отключи сеть');return}launch('raid','rift')}),btn('Начать выживание',startWaves,'primary'),btn('Песочница',()=>{ clearAll(); closeGame(); toast('Песочница'); })]);
  const box=el('textarea'); box.id='savebox'; box.placeholder='Код сохранения'; box.rows=4;
  group(gamePages.game,'Постройки: сохранить',[1,2,3].map(n=>btn('В слот '+n,()=>toast(store.set('slot'+n,snapshot())?'Сохранено в слот '+n:'Браузер запретил сохранение — возьмите код ниже'))));
  group(gamePages.game,'Загрузить',[1,2,3].map(n=>btn('Из слота '+n,()=>{ const d=store.get('slot'+n); d?restore(d):toast('Слот '+n+' пуст'); })));
  group(gamePages.game,'Перенос между устройствами',[
    btn('Получить код',()=>{ box.value=JSON.stringify(snapshot()); box.select(); navigator.clipboard?.writeText(box.value).then(()=>toast('Код скопирован'),()=>toast('Выделите и скопируйте код')); }),
    btn('Загрузить код',()=>{ try { restore(JSON.parse(box.value)); } catch { toast('Код повреждён'); } })]);
  gamePages.game.append(box);
  netStatusEl=el('p','note','Не в сети'); gamePages.game.append(netStatusEl);
  const netBox=el('textarea'); netBox.id='netbox'; netBox.placeholder='Код комнаты...'; netBox.rows=3; gamePages.game.append(netBox);
  group(gamePages.game,'Мультиплеер (по коду)',[
    btn('Создать комнату',async()=>{if(G.raid){toast('Для сети перейди в песочницу');return} setNetStatus('Подготовка комнаты…');const code=await netHostCreate(); if (code) { netBox.value=code; setNetStatus('Хост: ждём гостя по коду выше'); toast('Код готов — отправьте его другу'); } else setNetStatus('Комната недоступна. Проверьте соединение и поддержку WebRTC, затем повторите попытку.'); },'primary'),
    btn('Войти по коду из поля',async()=>{if(G.raid){toast('Для сети перейди в песочницу');return} setNetStatus('Проверка подключения…');const r=await netGuestJoin(netBox.value); if (r) { netBox.value=r;setNetStatus('Верните ответный код хосту.');toast('Ответ готов — отправьте его хосту'); } else setNetStatus('Проверьте код комнаты и соединение. Если уже подключены, сначала отключите сеть.'); }),
    btn('Подключить гостя по ответу',async()=>{ const ok=await netHostComplete(netBox.value); toast(ok?'Ответ принят, гость подключается...':'Код не подошёл'); }),
    btn('Копировать код',()=>{ netBox.select(); navigator.clipboard?.writeText(netBox.value).then(()=>toast('Код скопирован'),()=>toast('Выделите и скопируйте код')); }),
    btn('Отключить сеть',()=>{ netDisconnectAll(); cleanupNetGuest(); setNetStatus('Не в сети'); toast('Сеть отключена'); },'danger')
  ]);
  gamePages.game.append(el('p','note','Кооп через WebRTC без сервера: хост создаёт код и отправляет другу, друг вставляет код и возвращает ответный, хост вставляет ответ. Хост ведёт мир — карту, спавн и волны меняет он; гость ходит, стреляет, строит физ-ганом и сражается в мире хоста.'));
  const achSummary=el('p','note','');
  gamePages.ach.append(achSummary);
  const achRows=[];
  for (const a of ACH) {
    const row=el('div','achrow');
    const nm=el('span','achname',a.name); nm.title=a.desc;
    const pr=el('span','achprog','');
    row.append(nm,pr); gamePages.ach.append(row);
    achRows.push({a,row,pr});
  }
  syncAchPage=()=>{
    achSummary.textContent=`Открыто ${unlocked.size} из ${ACH.length} · убийств ${G.stats.kills} · выстрелов ${G.stats.shots} · взрывов ${G.stats.booms} · звёзд ${G.stats.stars}`;
    for (const r of achRows) {
      const open=unlocked.has(r.a.id);
      r.row.classList.toggle('open',open);
      r.pr.textContent=(open?'✓ ':'')+Math.min(r.a.p(G.stats),r.a.t)+' / '+r.a.t+(r.a.unit?' '+r.a.unit:'');
    }
  };
  const search=$('#search');
  function applySearch() {
    const q=search.value.trim().toLowerCase();
    const page=Object.values(spawnPages).find(p=>!p.hidden); if (!page) return;
    page.querySelectorAll('.grid .sb').forEach(b=>b.hidden=!!q && !b.textContent.toLowerCase().includes(q));
    page.querySelectorAll('h3').forEach(h=>{
      const g=h.nextElementSibling;
      if (g?.classList.contains('grid')) h.hidden=!!q && ![...g.children].some(b=>!b.hidden);
    });
    page.querySelectorAll('.note').forEach(n=>n.hidden=!!q);
  }
  search.addEventListener('input',applySearch);
  search.addEventListener('keydown',e=>{
    if (e.key==='Escape') { search.value=''; applySearch(); search.blur(); }
    if (e.key==='Enter' && search.value.trim()) {
      const page=Object.values(spawnPages).find(p=>!p.hidden);
      page?.querySelector('.grid .sb:not([hidden])')?.click();
    }
  });
  showSpawn('spawn'); showGame('world'); syncToggles(); syncQuality(); syncAchPage();
}
buildMenu();
const spawnMenu=$('#spawn-menu'), gameMenu=$('#game-menu');
const anyMenuOpen=()=>!spawnMenu.hidden||!gameMenu.hidden;
// Обычно мышь захватывается целиком. Если браузер или окно это запрещают, обзор всё равно идёт простым движением мыши.
const lockPointer=()=>{
  if (touch || document.pointerLockElement) return;
  const attempt=opts=>{
    let p;
    try { p=opts?renderer.domElement.requestPointerLock(opts):renderer.domElement.requestPointerLock(); }
    catch { if (opts) attempt(null); return; }
    if(p?.catch)p.catch(()=>{if(opts&&(!modalBusy()||!$('#boot').hidden)&&!anyMenuOpen())attempt(null)});
  };
  attempt({unadjustedMovement:true});
};
document.addEventListener('pointerlockchange',()=>{
  if(document.pointerLockElement&&(!started&&$('#boot').hidden||anyMenuOpen()||!$('#choice').hidden||!$('#death').hidden)){
    document.exitPointerLock?.();return;
  }
  if(!document.pointerLockElement&&!touch&&!modalBusy()&&!anyMenuOpen()&&!G.opt.photo)openGame();
});
function openSpawn() {
  resetControls();
  $('#search').placeholder=G.raid?'Поиск оружия…':'Поиск в этой вкладке…';
  if(G.raid){$('#search').value='';switchPage('guns')}
  if(G.wave.on&&$('#spawn-tabs [aria-selected=true]')?.dataset.tab==='events')switchPage('spawn');
  gameMenu.hidden=true; spawnMenu.hidden=false; firing=false;
  document.exitPointerLock?.(); document.activeElement?.blur(); for (const k in keys) keys[k]=false;
}
function openGame() {
  resetControls();
  spawnMenu.hidden=true; gameMenu.hidden=false; firing=false; engineSound(false);
  document.exitPointerLock?.(); document.activeElement?.blur(); for (const k in keys) keys[k]=false;
}
function closeSpawn() { spawnMenu.hidden=true; document.activeElement?.blur(); lockPointer(); }
function closeGame() { gameMenu.hidden=true; document.activeElement?.blur(); lockPointer(); }
function closeMenus() { spawnMenu.hidden=true; gameMenu.hidden=true; document.activeElement?.blur(); lockPointer(); }
const toggleSpawn=()=>{if(!modalBusy())spawnMenu.hidden?openSpawn():closeSpawn()};
const toggleGame=()=>{if(!modalBusy())gameMenu.hidden?openGame():closeGame()};
function enterPhoto() {
  G.opt.photo=true; document.body.classList.add('photomode'); firing=false;
  toast('Фото-режим: Enter — снимок, H — выйти');
}
function exitPhoto() {
  if (!G.opt.photo) return;
  G.opt.photo=false; document.body.classList.remove('photomode');
}
function capturePhoto() {
  renderGfx();
  renderer.domElement.toBlob(b=>{
    if (!b) return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(b); a.download='razlom-'+Date.now()+'.png'; a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    toast('Снимок сохранён');
  });
}
$('#spawn-btn').onclick=toggleSpawn; $('#menu-btn').onclick=toggleGame;
$('#spawn-close').onclick=closeSpawn; $('#menu-close').onclick=closeGame;
$('#respawn').onclick=respawn;$('#to-title').onclick=goHome;

WEAPONS.forEach((w,i)=>{
  const b=el('button','slot'); b.type='button';
  const keyLabel=i<10?String((i+1)%10):['-','=','\\','B','N','M'][i-10];
  b.title=`${w.name} — клавиша ${keyLabel}, колесо или [ ]`; b.setAttribute('aria-label',w.name);
  b.append(el('i',null,keyLabel), el('span',null,w.name));
  b.onclick=()=>{ selectWeapon(i); b.blur(); };
  $('#weapons').append(b);
});

// ---------- управление ----------
const keys={}; let firing=false, pressed=false, joy={x:0,y:0}, hover=null, started=false, jumpTouch=false, downTouch=false, turnAcc=0;
function turn(dx,dy,k) {
  const z=arsenal.zoom?camera.fov/baseFov:1, sk=sens*(G.opt.photo?0.45:1);
  G.player.yaw-=dx*k*z*sk;
  G.player.pitch=clamp(G.player.pitch-dy*k*z*sk*(G.opt.invertY?-1:1),-1.5,1.5);
  turnAcc+=dx*k*sk;
}
addEventListener('keydown',e=>{
  if(!started||!$('#boot').hidden)return;
  if(!$('#choice').hidden){
    if(!e.repeat&&/^Digit[123]$/.test(e.code))$('#cards').children[Number(e.code.slice(-1))-1].click();
    return;
  }
  if(!$('#death').hidden){if(e.code==='Enter'&&!e.repeat){e.preventDefault();respawn()}return}
  if(e.target.tagName==='TEXTAREA'||e.target.tagName==='INPUT'){
    if(e.code==='Escape'&&e.target!==$('#search'))closeMenus();
    return;
  }
  if (G.opt.photo) {
    if(e.repeat)return;
    if (e.code==='KeyH'||e.code==='Escape') exitPhoto();
    else if (e.code==='Enter') capturePhoto();
    return;
  }
  if (e.code==='KeyH'&&!anyMenuOpen()&&!e.repeat) { enterPhoto(); return; }
  if (['Space','Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if(!anyMenuOpen())keys[e.code]=true;
  if (e.code==='KeyQ'||e.code==='Tab') {toggleSpawn();return}
  if (e.code==='KeyP') {toggleGame();return}
  if (e.code==='Escape') { if (!spawnMenu.hidden) closeSpawn(); else if (!gameMenu.hidden) closeGame(); else openGame(); }
  if (G.player.dead||anyMenuOpen()) return;
  if(e.code==='KeyX')dash(readInput());
  if(e.code==='KeyG')pulse();
  if(e.code==='KeyB')selectWeapon(13);
  if(e.code==='KeyN')selectWeapon(14);
  if(e.code==='KeyM')selectWeapon(15);
  if (e.code==='KeyE') { release(); enterMachine(); }
  if (e.code==='KeyR') reload();
  if (e.code==='KeyZ'&&!G.raid) undo();
  if (e.code==='BracketLeft') selectWeapon(arsenal.cur-1);
  if (e.code==='BracketRight') selectWeapon(arsenal.cur+1);
  if (!G.raid&&(e.code==='KeyV'||e.code==='KeyF')) { G.opt.fly=!G.opt.fly; syncToggles(); toast(G.opt.fly?'Полёт включён':'Полёт выключен'); }
  if (e.code.startsWith('Digit')) selectWeapon((+e.code.slice(5)+9)%10);
  if (e.code==='Minus') selectWeapon(10);
  if (e.code==='Equal') selectWeapon(11);
  if (e.code==='Backslash') selectWeapon(12);
});
addEventListener('keyup',e=>keys[e.code]=false);
function resetControls(){
  for(const k in keys)keys[k]=false;
  firing=pressed=jumpTouch=downTouch=false;turnAcc=0;hover=null;joy={x:0,y:0};
  joyId=lookId=null;stick.style.transform='';release();
}
function modalBusy(){return !started||!$('#boot').hidden||!$('#death').hidden||!$('#choice').hidden}
addEventListener('blur',()=>{if(!started)return;resetControls();if(!modalBusy()&&!anyMenuOpen()&&!G.opt.photo&&!G.netRole)openGame()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetControls();store.set('stats',G.stats);setMusic(false)}else if(started)setMusic(G.opt.music)});
renderer.domElement.addEventListener('mousedown',e=>{
  if (touch||modalBusy()||G.opt.photo) return;
  if (anyMenuOpen()) { closeMenus(); return; }
  lockPointer();
  if (e.button===0) { firing=true; pressed=true; }
  if (e.button===2) altFire();
  if (e.button===3) selectWeapon(arsenal.cur-1);
  if (e.button===4) selectWeapon(arsenal.cur+1);
});
addEventListener('mouseup',e=>{ if (e.button===0) firing=false; });
addEventListener('mousemove',e=>{
  if (touch || modalBusy() || G.player.dead||anyMenuOpen()) return;
  if (document.pointerLockElement===renderer.domElement) { hover=null; turn(e.movementX,e.movementY,0.0022); return; }
  if (anyMenuOpen() || e.target!==renderer.domElement) { hover=null; return; }
  if (hover) turn(clamp(e.clientX-hover.x,-60,60), clamp(e.clientY-hover.y,-60,60), 0.0045);
  hover={ x:e.clientX, y:e.clientY };
});
document.documentElement.addEventListener('mouseleave',()=>hover=null);
// без захвата курсор упирается в край окна, поэтому у края камера поворачивается сама
function edgeTurn(dt) {
  if (!hover || document.pointerLockElement || anyMenuOpen()) return;
  const m=Math.min(56,innerWidth*0.06), push=(v,size)=> v<m ? -(1-v/m) : v>size-m ? 1-(size-v)/m : 0;
  turn(push(hover.x,innerWidth)*dt*900, push(hover.y,innerHeight)*dt*400, 0.0030);
}
addEventListener('wheel',e=>{
  if (anyMenuOpen()||modalBusy()||G.opt.photo) return;
  if (WEAPONS[arsenal.cur].id==='physgun'&&arsenal.grab) { arsenal.grab.dist=clamp(arsenal.grab.dist+Math.sign(e.deltaY)*1.6,2.5,45); return; }
  selectWeapon(arsenal.cur+Math.sign(e.deltaY));
},{passive:true});
addEventListener('contextmenu',e=>{ if (e.target.tagName!=='TEXTAREA') e.preventDefault(); });
// сенсор: каждый палец отслеживается отдельно
const joyZone=$('#joy'), stick=$('#stick'); let joyId=null, lookId=null, lx=0, ly=0;
joyZone.addEventListener('pointerdown',e=>{ joyId=e.pointerId; joyZone.setPointerCapture(joyId); moveJoy(e); });
function moveJoy(e) {
  if (e.pointerId!==joyId) return;
  const r=joyZone.getBoundingClientRect();
  let x=(e.clientX-r.left-r.width/2)/50, y=(e.clientY-r.top-r.height/2)/50;
  const l=Math.hypot(x,y); if (l>1) { x/=l; y/=l; }
  const l2=Math.hypot(x,y);
  if (l2<0.12) joy={x:0,y:0};
  else { const m=(Math.min(l2,1)-0.12)/0.88; joy={x:x/l2*m, y:y/l2*m}; }
  stick.style.transform=`translate(${joy.x*40}px, ${joy.y*40}px)`;
}
const endJoy=e=>{ if (e.pointerId===joyId) { joyId=null; joy={x:0,y:0}; stick.style.transform=''; } };
joyZone.addEventListener('pointermove',moveJoy); joyZone.addEventListener('pointerup',endJoy); joyZone.addEventListener('pointercancel',endJoy);
renderer.domElement.addEventListener('pointerdown',e=>{ if (!modalBusy()&&e.pointerType==='touch' && lookId===null) { lookId=e.pointerId; lx=e.clientX; ly=e.clientY; spawnMenu.hidden=true; gameMenu.hidden=true; } });
addEventListener('pointermove',e=>{ if (e.pointerId===lookId) { turn(e.clientX-lx,e.clientY-ly,0.006); lx=e.clientX; ly=e.clientY; } });
const endLook=e=>{ if (e.pointerId===lookId) lookId=null; };
addEventListener('pointerup',endLook); addEventListener('pointercancel',endLook);
function hold(id, down, up) {
  const b=$(id);
  b.addEventListener('pointerdown',e=>{ e.preventDefault(); b.setPointerCapture(e.pointerId); down(e); });
  b.addEventListener('pointerup',()=>up?.()); b.addEventListener('pointercancel',()=>up?.());
}
// кнопка огня заодно крутит камеру, если вести по ней пальцем
let fx0=0, fy0=0;
hold('#t-fire', e=>{ firing=true; pressed=true; fx0=e.clientX; fy0=e.clientY; }, ()=>firing=false);
$('#t-fire').addEventListener('pointermove',e=>{ if (firing) { turn(e.clientX-fx0,e.clientY-fy0,0.006); fx0=e.clientX; fy0=e.clientY; } });
hold('#t-alt', altFire);
hold('#t-jump', ()=>jumpTouch=true, ()=>jumpTouch=false);
hold('#t-down', ()=>downTouch=true, ()=>downTouch=false);
hold('#t-use', ()=>{ release(); enterMachine(); });
hold('#t-reload', reload);

$('#dash').onclick=()=>{if(!modalBusy()&&!anyMenuOpen())dash(readInput())};
$('#nova').onclick=()=>{if(!modalBusy()&&!anyMenuOpen())pulse()};
function goHome(){
  store.set('stats',G.stats);setMusic(false);setAmbience(null);netDisconnectAll();cleanupNetGuest();puppets.clear();
  resetControls();engineSound(false);exitPhoto();clearAll(true);setNetStatus('Не в сети');$('#netbox').value='';started=false;
  spawnMenu.hidden=gameMenu.hidden=$('#death').hidden=true;$('#start').hidden=false;
  document.body.classList.add('front');document.exitPointerLock?.();document.activeElement?.blur();
}
function finish(){
  resetControls();engineSound(false);document.exitPointerLock?.();retry='raid';exitPhoto();spawnMenu.hidden=true;
  const r=G.raid;$('#death').classList.add('won');$('#death h2').textContent='ЭВАКУАЦИЯ УСПЕШНА';
  $('#death-text').textContent='Маяки  3 / 3   ·   Архонт уничтожен\nУбийства  '+(G.kills-r.start)+'   ·   Время  '+Math.floor(r.elapsed/60)+':'+String(Math.floor(r.elapsed%60)).padStart(2,'0');
  $('#respawn').textContent='ЕЩЁ РАЗ';$('#death').hidden=false;sfx('victory');checkAchievements();
}
function launch(mode,map){
  if(!$('#boot').hidden)return;
  initAudio();setMusic(G.opt.music);sfx('click');
  $('#boot').hidden=false;$('#death').hidden=gameMenu.hidden=spawnMenu.hidden=true;resetControls();lockPointer();document.activeElement?.blur();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    $('#death').hidden=gameMenu.hidden=spawnMenu.hidden=true;
    started=true;retry=null;$('#start').hidden=true;document.body.classList.remove('front');
    if(mode==='raid')G.opt.night=false;
    Object.assign(G.opt,{fly:false,ignore:false,noai:false,god:false,slowmo:false,follow:true});
    changeMap(map);$('#search').value='';switchPage('spawn');syncToggles();
    selectWeapon(mode==='sandbox'?3:13);
    arsenal.ammo=WEAPONS.map(w=>w.mag);arsenal.cd=arsenal.reload=0;
    if(mode==='raid'){
      document.body.classList.add('raid');$('#spawn-btn').textContent='ОРУЖИЕ';
      beginRaid({toast,finish,pause(){resetControls();spawnMenu.hidden=true;engineSound(false);document.exitPointerLock?.()},resume(){resetControls();lockPointer()}});
    }else if(mode==='wave')startWaves();
    else toast(touch?'СПАВН — отряды, техника, стройка и оружие':'Q — спавн и арсенал    ·    P — меню    ·    E — техника');
    updateCamera(.1);updateWorld(G.player.pos);updateWeapons(.1,G.time,false);updatePlayerBody(.1);updateHud(.01);
    prev=performance.now();$('#boot').hidden=true;
  }));
}
frontEnd({start:launch,touch,refresh(){syncToggles();syncQuality()}});

// ---------- радар и интерфейс ----------
const radar=$('#radar').getContext('2d');
const compassCtx=$('#compass').getContext('2d'), compassEl=$('#compass'), captureEl=$('#capture-hint');
function drawCompass() {
  const w=compassEl.width, h=compassEl.height, c=w/2, pxDeg=w/120;
  const head=((-G.player.yaw*180/Math.PI)%360+360)%360;
  const names={0:'С',45:'СВ',90:'В',135:'ЮВ',180:'Ю',225:'ЮЗ',270:'З',315:'СЗ'};
  compassCtx.clearRect(0,0,w,h);
  compassCtx.textAlign='center'; compassCtx.textBaseline='top';
  for (let a=Math.floor((head-60)/15)*15; a<=head+60; a+=15) {
    const diff=((a-head+540)%360)-180, x=c+diff*pxDeg, norm=((a%360)+360)%360;
    if (names[norm]) {
      compassCtx.fillStyle=norm===0?'#ffab1f':'#e9eef0';
      compassCtx.font=(norm%90===0?'bold ':'')+'11px "Exo 2",sans-serif';
      compassCtx.fillText(names[norm],x,5);
    } else {
      compassCtx.fillStyle='rgba(233,238,240,0.45)';
      compassCtx.fillRect(x-0.5,h-8,1,norm%45===0?5:3);
    }
  }
  compassCtx.fillStyle='#ffab1f';
  compassCtx.beginPath(); compassCtx.moveTo(c-4,h-5); compassCtx.lineTo(c+4,h-5); compassCtx.lineTo(c,h-1); compassCtx.fill();
}
function drawRadar() {
  const p=G.player, s=140, c=s/2, k=c/60;
  radar.clearRect(0,0,s,s);
  radar.strokeStyle='rgba(233,238,240,0.16)'; radar.lineWidth=1;
  for (const r of [c*0.36,c*0.68,c-1]) { radar.beginPath(); radar.arc(c,c,r,0,7); radar.stroke(); }
  radar.beginPath(); radar.moveTo(c,3); radar.lineTo(c,s-3); radar.moveTo(3,c); radar.lineTo(s-3,c); radar.stroke();
  const cos=Math.cos(p.yaw), sin=Math.sin(p.yaw);
  const dot=(o,color,size)=>{
    const dx=o.pos.x-p.pos.x, dz=o.pos.z-p.pos.z;
    let x=(dx*cos-dz*sin)*k, y=(dx*sin+dz*cos)*k;
    const l=Math.hypot(x,y); if (l>c-6) { x*=(c-6)/l; y*=(c-6)/l; }
    radar.fillStyle=color; radar.fillRect(c+x-size/2,c+y-size/2,size,size);
  };
  if(G.raid)dot({pos:G.raid.target},'#ff9b42',9);
  for(const star of G.starPos||[])if(!G.raid&&!G.wave.on&&star.distanceTo(p.pos)<50)dot({pos:star},'#ffcf4a',4);
  for(const s of G.strikes)dot({pos:s.dest},'#ff5333',6);
  for (const e of G.ents) if (e!==p.vehicle) dot(e, e.team==='free'?'#2fd6b0':e.team==='corps'?'#ff4d3d':e.team==='swarm'?'#c6e03a':'#e0b040', e.kind==='npc'?4:7);
  radar.fillStyle='#fff'; radar.beginPath(); radar.moveTo(c,c-6); radar.lineTo(c+4,c+4); radar.lineTo(c-4,c+4); radar.fill();
}
let hudT=0;
const set=(id,v)=>{ const e=$(id); v=String(v); if (e.textContent!==v) e.textContent=v; };
function updateHud(dt) {
  document.body.classList.toggle('aiming', !anyMenuOpen() && !G.player.dead && (touch || document.pointerLockElement===renderer.domElement));
  const p=G.player, v=p.vehicle, w=WEAPONS[arsenal.cur];
  document.body.classList.toggle('zoomed', arsenal.zoom && !v && !p.dead);
  captureEl.hidden=!(!touch && !anyMenuOpen() && !p.dead && !document.pointerLockElement);
  if (dmgT>0) { dmgT=Math.max(0,dmgT-dt*1.1); dmgEl.style.opacity=dmgT.toFixed(2); }
  drawCompass();raidHUD();
  $('#scope').hidden=!(arsenal.zoom&&w.zoom&&!v);
  $('#loadingBar').hidden=arsenal.reload<=0||!!v;
  if(arsenal.reload>0)$('#loadingBar').style.setProperty('--fill',100*(1-arsenal.reload/arsenal.duration)+'%');
  $('#streak').hidden=G.combo<2;
  if(G.combo>1)set('#streak','СЕРИЯ ×'+G.combo);
  $('#abilities').hidden=!!v;
  $('#dash').style.setProperty('--fill',100*(1-G.dash/(G.perks.thruster?1.2:2.8))+'%');
  $('#nova').style.setProperty('--fill',G.charge+'%');
  $('#dash').lastChild.nodeValue=G.dash>0?' '+G.dash.toFixed(1)+' с':' Рывок';
  $('#nova').lastChild.nodeValue=G.charge<100?' '+Math.floor(G.charge)+'%':' Импульс';
  toastT-=dt; if (toastT<=0) $('#toast').classList.remove('on');
  markT-=dt; $('#cross').classList.toggle('hit',markT>0);
  vignette=Math.max(0,vignette-dt*0.8); $('#vignette').style.opacity=Math.max(vignette, p.hp<30&&!p.dead?0.4:0);
  hudT-=dt; if (hudT>0) return; hudT=0.08;
  set('#hp',Math.ceil(p.hp)); set('#ap',Math.ceil(p.ap));
  $('#hp-fill').style.width=p.hp+'%'; $('#ap-fill').style.width=p.ap+'%';
  set('#wname', v?v.def.name:w.name);
  set('#ammo', v?`${Math.ceil(v.hp)} прочн.`:arsenal.reload>0?'перезарядка':w.mag?`${arsenal.ammo[arsenal.cur]} / ∞`:'∞');
  $('#ammo').classList.toggle('low', !!w.mag && !v && arsenal.reload<=0 && arsenal.ammo[arsenal.cur]<=Math.max(1,Math.ceil(w.mag*0.25)));
  const slots=$('#weapons');
  if(slots.children[arsenal.cur].getAttribute('aria-pressed')!=='true'){
    [...slots.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===arsenal.cur)));
    const b=slots.children[arsenal.cur];slots.scrollLeft=b.offsetLeft-(slots.clientWidth-b.clientWidth)/2;
  }
  let hint=G.raid&&w.id==='tool'?'Инструмент удаляет только предметы и технику':'';
  if (v) hint=(touch?'«E»':'E')+' — выйти'+(v.kind==='air'?' · вперёд — разгон, взлёт по взгляду':'');
  else if (G.ents.some(e=>(e.kind==='car'||e.kind==='air') && e.pos.distanceTo(p.pos)-e.hw<6)) hint=(touch?'«E»':'E')+' — сесть';
  set('#hint',hint); $('#hint').hidden=!hint;
  const wv=$('#wave'),wave=G.wave.on?G.wave:G.remoteWave;wv.hidden=!wave;
  if (wave) { const n=G.ents.filter(e=>e.kind==='npc'&&hostile('free',e.team)).length; set('#wave', n?`Волна ${wave.n} · врагов ${n} · счёт ${wave.score}`:`Волна ${wave.n+1} через ${Math.max(0,Math.ceil(wave.wait))}`); }
  drawRadar();
}

// ---------- игрок и камера ----------

function updatePlayer(dt, inp) {
  const p=G.player, v=p.vehicle;
  if (v) { arsenal.zoom=false;p.pos.copy(v.pos); p.vel.set(0,0,0); return; }
  if (p.dead) return;
  const f=V(-Math.sin(p.yaw),0,-Math.cos(p.yaw)), r=V(Math.cos(p.yaw),0,-Math.sin(p.yaw));
  const dir=f.multiplyScalar(inp.z).addScaledVector(r,inp.x); if (dir.length()>1) dir.normalize();
  const run=keys.ShiftLeft||keys.ShiftRight||Math.hypot(joy.x,joy.y)>0.88;
  const speed=G.opt.fly?(run?30:16):(run?13:8)*(arsenal.zoom?0.6:1);
  const k=1-Math.exp(-(p.onGround||G.opt.fly?14:1.8)*dt);
  p.vel.x+=(dir.x*speed-p.vel.x)*k; p.vel.z+=(dir.z*speed-p.vel.z)*k;
  if (G.opt.fly) p.vel.y=(((keys.Space||jumpTouch||keys.KeyV)?1:0)-((keys.KeyC||downTouch)?1:0))*speed;
  else {
    p.vel.y-=(G.lightGravity?6:24)*dt;
    if ((keys.Space||jumpTouch) && p.onGround) { p.vel.y=9; p.onGround=false; G.stats.jumps++; sfx('jump'); }
  }
  if(G.boost>0){p.vel.x=G.push.x*34;p.vel.z=G.push.z*34}
  if (p.chute) p.vel.y=Math.max(p.vel.y,-9);
  const fall=p.vel.y, wasG=p.onGround;
  p.mass=3;
  const n=Math.max(1,Math.ceil(p.vel.length()*dt/.44));for(let i=0;i<n;i++)moveBody(p,dt/n,.6);
  for (const e of G.ents) {
    if (e.dead || !(p.pos.y<e.pos.y+e.h && e.pos.y<p.pos.y+p.h)) continue;
    let dx=p.pos.x-e.pos.x, dz=p.pos.z-e.pos.z;
    const min=e.hw+p.hw, d2=dx*dx+dz*dz;
    if (d2>=min*min) continue;
    const d=Math.sqrt(d2);
    if (d>1e-4) { dx/=d; dz/=d; } else { dx=-Math.sin(p.yaw); dz=-Math.cos(p.yaw); }
    p.pos.x=e.pos.x+dx*min; p.pos.z=e.pos.z+dz*min;
  }
  G.stats.dist+=p.vel.length()*dt;
  if (p.onGround && !wasG && fall<-7) sfx('land');
  if (p.onGround && !G.opt.fly) {
    const prev=p.stridePhase||0;
    const next=prev+Math.min(Math.hypot(p.vel.x,p.vel.z),14)*dt*Math.PI/(run?3:2.1);
    if (Math.floor(prev/Math.PI)!==Math.floor(next/Math.PI)) sfx('step');
    p.stridePhase=next%(2*Math.PI);
  }
  if (p.onGround) p.chute=false;
  if (p.onGround && fall<-22 && !G.opt.god) hurt(p,(-fall-22)*4,null);
}
const camPos=V();
function updateCamera(dt) {
  const p=G.player, v=p.vehicle;
  camera.rotation.set(p.pitch,p.yaw,0);
  if (v) {
    const back=v.kind==='air'?11:v.type==='tank'?10:7.5;
    const d=V(); camera.getWorldDirection(d);
    camPos.copy(v.pos).add(V(0,v.h+1.4,0));
    const hit=raycast(camPos,d.clone().negate(),back);
    camPos.addScaledVector(d,-Math.max(.1,hit.t-.25));
    camPos.y=Math.max(0.6,camPos.y);
    camera.position.copy(camPos);
  } else camera.position.set(p.pos.x, p.pos.y+(p.dead?0.35:1.65), p.pos.z);
  if (G.shake>0.002 && G.opt.shake) { camera.position.x+=rnd(G.shake,-G.shake)*0.4; camera.position.y+=rnd(G.shake,-G.shake)*0.4; camera.rotation.z=rnd(G.shake,-G.shake)*0.06; }
  G.shake*=Math.exp(-7*dt);
  const w=WEAPONS[arsenal.cur], fov=arsenal.zoom&&!v?(w.zoom||52):G.boost>0?baseFov+12:v&&Math.abs(v.speed)>20?baseFov+9:baseFov;
  if (Math.abs(camera.fov-fov)>0.05) { camera.fov+=(fov-camera.fov)*Math.min(1,dt*12); camera.updateProjectionMatrix(); }
}
function readInput() {
  const z=clamp((keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y,-1,1);
  const x=clamp((keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joy.x,-1,1);
  const aimDir=V(); camera.getWorldDirection(aimDir);
  const v=G.player.vehicle;
  let aim=null;
  if (v) aim=look(250).point;
  const turnV=turnAcc; turnAcc=0;
  return { x, z, aimDir, aim, turn:turnV };
}
function impact(p, speed) {
  if (!p.thrown) return;
  for (const e of [...G.ents]) if (e.kind==='npc' && e.team!=='free' && e.pos.distanceTo(p.pos)<e.hw+p.hw+0.5 && p.pos.y<e.pos.y+e.h) {
    hurt(e, speed*p.mass*3.2, G.player); e.vel.addScaledVector(p.vel,0.3); e.vel.y+=3; e.leaping=0.5; p.vel.multiplyScalar(0.35); p.thrown=false; sfx('thud',e.pos.distanceTo(G.player.pos));
    if (p.def.explosive) destroyProp(p);
    return;
  }
}

// ---------- цикл ----------
function step(raw) {
  const dt=raw*(G.opt.slowmo?0.3:1);
  G.time+=dt;
  edgeTurn(raw);
  const inp=readInput();
  updatePlayer(raw,inp);
  updateCamera(raw);
  if (G.player.vehicle) {
    if (!G.player.dead&&(firing||pressed)) fireMachine(G.player.vehicle, look(250).point);
    engineSound(true, G.player.vehicle.speed);
  } else {
    engineSound(false);
    if (firing||pressed) fire(pressed);
  }
  pressed=false;
  for (const e of [...G.ents]) {
    if (e.dead) continue;
    if (e.kind==='npc') updateUnit(e,dt); else updateMachine(e, G.player.vehicle===e?raw:dt, inp);
  }
  if (G.player.vehicle) G.player.pos.copy(G.player.vehicle.pos);
  updateProps(dt,{ impact, destroy:destroyProp });
  updateShots(dt);
  updateFuses(dt);
  updateCorpses(dt);
  updateEvent(dt,arsenal,WEAPONS);updatePowers(dt,raw);updateWave(dt);tickRaid(dt);mixBattle(raw);
  const gotStars=starTick(G.player.pos);
  if (gotStars) { G.charge=100;G.player.ap=Math.min(100,G.player.ap+30);G.stats.stars+=gotStars; toast(`Звезда · +30 брони · Импульс заряжен`); sfx('pickup'); }
  checkAchievements();
  statSaveT+=raw; if (statSaveT>2) { statSaveT=0; store.set('stats',G.stats); }
  if (G.netRole==='host') {
    hostPhase+=Math.hypot(G.player.vel.x,G.player.vel.z)*raw*1.9;
    snapT+=raw; if (snapT>0.1) { snapT=0; for (const gid of puppets.keys()) netSendTo(gid,buildSnapshot(gid)); }
  } else if (G.netRole==='guest') {
    playerT+=raw;
    if (playerT>0.05) { playerT=0; netSend({type:'player',pos:G.player.pos.toArray(),vel:G.player.vel.toArray(),yaw:G.player.yaw,pitch:G.player.pitch,hp:G.player.hp,ap:G.player.ap,dead:G.player.dead,drive:G.player.vehicle?{id:G.player.vehicle.netId,x:inp.x,z:inp.z,aimDir:inp.aimDir.toArray(),aim:inp.aim?inp.aim.toArray():null,firing}:null}); }
  }
  if (G.player.vehicle)updateCamera(0);
  updatePlayerBody(raw);
  updateWeapons(raw, performance.now()/1000, G.player.onGround && Math.hypot(G.player.vel.x,G.player.vel.z)>1, firing);
  updateFx(dt, G.player.pos);
  updateWorld(G.player.pos);
}
let prev=performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const real=Math.max(.001,(now-prev)/1000),raw=Math.min(.085,real);prev=now;
  if(!started||document.hidden||!$('#boot').hidden)return;
  const blocked=modalBusy(), paused=(!gameMenu.hidden||G.raid&&!spawnMenu.hidden)&&!G.netRole;
  if((!blocked||G.netRole)&&!paused){
    const n=Math.ceil(raw/.034);
    for(let i=0;i<n&&(!modalBusy()||G.netRole);i++)step(raw/n);
  }
  if(!blocked)updateHud(raw);
  if(!blocked||G.netRole)renderGfx();
  if(!paused&&!blocked){const lower=watchFps(Math.min(.35,real));if(lower){toast('Качество графики снижено: '+lower);syncQuality()}}
}
requestAnimationFrame(frame);
addEventListener('resize',()=>{ camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); resizeGfx(); });
window.__game={ G, arsenal, gfx, setQuality, step, spawnUnit, spawnProp, spawnMachine, startWaves, clearAll, changeMap, snapshot, restore, selectWeapon, fire, altFire, enterMachine, undo };
