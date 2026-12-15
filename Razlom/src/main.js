import { THREE, G, V, rnd, clamp, pick, hostile, store } from './core.js';
import { initAudio, sfx, engineSound, setVolume } from './audio.js';
import { initFx, updateFx } from './fx.js';
import { moveBody, rampHeight, freeSpot } from './physics.js';
import { MAPS, initWorld, loadMap, updateWorld, setNight } from './world.js';
import { PROPS, addProp, removeProp, updateProps } from './props.js';
import { UNITS, addUnit, updateUnit, updateCorpses, removeEnt } from './units.js';
import { MACHINES, addMachine, updateMachine, enterMachine, leaveMachine, fireMachine } from './machines.js';
import { events, hurt, destroyProp, explode, updateShots, updateFuses } from './combat.js';
import { WEAPONS, arsenal, initWeapons, selectWeapon, reload, release, fire, altFire, updateWeapons, look } from './weapons.js';

const $=s=>document.querySelector(s);
const el=(tag,cls,text)=>{ const e=document.createElement(tag); if (cls) e.className=cls; if (text!=null) e.textContent=text; return e; };
const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
document.body.classList.toggle('touch',touch);

const renderer=new THREE.WebGLRenderer({ antialias:true, powerPreference:'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, touch?1.5:2));
renderer.setSize(innerWidth,innerHeight);
renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
document.body.prepend(renderer.domElement);
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(75,innerWidth/innerHeight,0.08,900);
camera.rotation.order='YXZ'; scene.add(camera);
Object.assign(G,{ scene, camera, renderer });
initWorld(scene); initFx(scene); initWeapons(camera); loadMap('arena');
G.wave.best=store.get('best')||0;

// ---------- сообщения ----------
let toastT=0;
function toast(msg) { const t=$('#toast'); t.textContent=msg; t.classList.add('on'); toastT=2.6; }
let markT=0, vignette=0;
events.hit=()=>{ markT=0.12; sfx('hit'); };
events.kill=t=>{
  sfx('kill');
  const line=el('div','feed-line',(t.def?.name||'Цель')+' уничтожен');
  $('#feed').prepend(line); setTimeout(()=>line.remove(),3000);
  while ($('#feed').children.length>4) $('#feed').lastChild.remove();
  if (G.wave.on) G.wave.score+=Math.round(t.maxHp/10)*10;
};
events.hurtPlayer=()=>{ vignette=Math.min(1,vignette+0.45); sfx('hurt'); G.shake=Math.max(G.shake,0.12); };
events.death=()=>{
  release(); engineSound(false); arsenal.zoom=false;
  let text='Вас одолели.';
  if (G.wave.on) {
    const w=G.wave; const record=w.score>w.best; if (record) { w.best=w.score; store.set('best',w.best); }
    text=`Волна ${w.n}. Счёт ${w.score}${record?' — новый рекорд!':`, рекорд ${w.best}`}`;
    w.on=false;
  }
  $('#death-text').textContent=text; $('#death').hidden=false; document.exitPointerLock?.();
};
function respawn() {
  const p=G.player; p.dead=false; p.hp=100; p.ap=100; p.pos.set(0,0,20); p.vel.set(0,0,0); p.yaw=0; p.pitch=0;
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
  const c=spot(), list=[];
  for (let i=0;i<count;i++) {
    const p=c.clone(); if (count>1) { p.x+=(i%3-1)*1.6; p.z+=(Math.floor(i/3)-0.5)*1.6; }
    p.y+=0.1; freeSpot(p,0.7,2,G.player.pos.x,G.player.pos.z); list.push(addUnit(type,p));
  }
  remember(list); toast(`${UNITS[type].name}${count>1?' ×'+count:''}`);
}
function spawnProp(type) {
  const def=PROPS[type], p=spot(24);
  p.y+=def.mass>0?0.4:0.02;
  const rot=Math.round(G.player.yaw/(Math.PI/2));
  if (def.mass===0 && !def.ramp) { p.x=Math.round(p.x*2)/2; p.z=Math.round(p.z*2)/2; }
  if (Math.hypot(p.x-G.player.pos.x,p.z-G.player.pos.z) < Math.max(def.w,def.d)/2+1) { p.x-=Math.sin(G.player.yaw)*3; p.z-=Math.cos(G.player.yaw)*3; }
  remember([addProp(type,p,rot)]); toast(def.name);
}
function spawnMachine(type,team) {
  const p=spot(30); if (MACHINES[type].kind==='air') p.y+=1;
  freeSpot(p,MACHINES[type].hw+0.3,MACHINES[type].h,G.player.pos.x,G.player.pos.z);
  const e=addMachine(type,team,p,G.player.yaw+Math.PI);
  if (MACHINES[type].kind==='air' && team!=='free') { e.pos.y=28; }
  if (MACHINES[type].kind==='air' && team==='free') e.autopilot=false;
  remember([e]); toast(MACHINES[type].name+(team==='free'?' вольных':' корпуса'));
}
function undo() {
  while (G.undo.length) {
    const items=G.undo.pop().filter(o=>!o.dead && o!==G.player.vehicle);
    if (!items.length) continue;
    for (const o of items) o.isProp?removeProp(o,true):removeEnt(o);
    toast('Отменено'); return;
  }
  toast('Отменять нечего');
}
function clearAll() {
  release(); if (G.player.vehicle) leaveMachine();
  while (G.props.length) removeProp(G.props[0]);
  while (G.ents.length) removeEnt(G.ents[0]);
  G.shots.forEach(s=>scene.remove(s.mesh)); G.shots.length=0; G.fuses.length=0;
  G.corpses.forEach(c=>scene.remove(c.mesh)); G.corpses.length=0;
  G.undo.length=0; G.wave.on=false; G.player.vel.set(0,0,0);
}
function changeMap(id) { clearAll(); loadMap(id); G.player.pos.set(0,0,20); G.player.yaw=0; G.player.pitch=0; toast('Карта: '+MAPS[id].name); }

// ---------- волны ----------
function startWaves() {
  clearAll(); G.opt.fly=false; G.opt.god=false; G.opt.ignore=false; G.opt.noai=false; G.opt.slowmo=false; syncToggles();
  Object.assign(G.player,{hp:100,ap:100}); arsenal.ammo=WEAPONS.map(w=>w.mag);
  Object.assign(G.wave,{ on:true, n:0, wait:3, score:0 });
  addUnit('fighter',V(-3,0.1,16)); addUnit('medic',V(3,0.1,16));
  closeMenu(); toast('Выживание: приготовьтесь');
}
function nextWave() {
  const w=G.wave; w.n++;
  const pool=['walker','guard','hopper','guard','soldier','reaper','walker'];
  if (w.n>=3) pool.push('soldier','hound','heavy');
  if (w.n>=5) pool.push('elite','elite','brute');
  const count=Math.min(30,3+w.n*2);
  const spawnAt=()=>{ const a=rnd(Math.PI*2), r=rnd(50,32); return V(clamp(G.player.pos.x+Math.cos(a)*r,-110,110), 0, clamp(G.player.pos.z+Math.sin(a)*r,-110,110)); };
  const free=p=>!G.solids.some(s=>Math.abs(p.x-s.pos.x)<s.hw+1 && Math.abs(p.z-s.pos.z)<s.hd+1);
  const place=()=>{ let p=spawnAt(); for (let i=0;i<20&&!free(p);i++) p=spawnAt(); return p; };
  for (let i=0;i<count;i++) addUnit(pick(pool), place());
  if (w.n%5===0) addUnit('colossus', place());
  if (w.n%3===0) { const p=place(); addProp('medkit',V(G.player.pos.x+2,G.player.pos.y+2,G.player.pos.z)); addUnit('fighter',V(G.player.pos.x-2,G.player.pos.y+0.1,G.player.pos.z+2)); }
  sfx('wave'); toast('Волна '+w.n);
}
function updateWave(dt) {
  const w=G.wave; if (!w.on) return;
  const list=G.ents.filter(e=>e.kind==='npc'&&hostile('free',e.team)), enemies=list.length;
  for (const e of list) {
    e.lost = !e.sees && e.pos.distanceTo(G.player.pos)>18 ? (e.lost||0)+dt : 0;
    if (e.lost>18) { const a=rnd(Math.PI*2); e.pos.set(clamp(G.player.pos.x+Math.cos(a)*24,-110,110),0.1,clamp(G.player.pos.z+Math.sin(a)*24,-110,110)); freeSpot(e.pos,e.hw,e.h,G.player.pos.x,G.player.pos.z); e.vel.set(0,0,0); e.lost=0; }
  }
  if (enemies===0) {
    if (w.wait<=0) { w.wait=6; if (w.n) { toast(`Волна ${w.n} отбита`); G.player.hp=Math.min(100,G.player.hp+40); G.player.ap=Math.min(100,G.player.ap+40); } }
    w.wait-=dt; if (w.wait<=0) nextWave();
  }
}

// ---------- сохранения ----------
const r2=n=>Math.round(n*100)/100;
function snapshot() {
  return { v:1, map:G.map, night:G.opt.night,
    props:G.props.map(p=>[p.type,r2(p.pos.x),r2(p.pos.y),r2(p.pos.z),p.rot,p.frozen?1:0]),
    units:G.ents.filter(e=>e.kind==='npc').map(e=>[e.type,r2(e.pos.x),r2(e.pos.y),r2(e.pos.z)]),
    machines:G.ents.filter(e=>e.kind!=='npc').map(e=>[e.type,e.team,r2(e.pos.x),r2(e.pos.y),r2(e.pos.z),r2(e.yaw)]) };
}
function restore(data) {
  if (!data || data.v!==1 || !MAPS[data.map] || !Array.isArray(data.props)) { toast('Это не сохранение «Разлома»'); return false; }
  const num=a=>a.every(Number.isFinite);
  G.opt.night=!!data.night; changeMap(data.map); syncToggles();
  for (const [t,x,y,z,rot,f] of data.props.slice(0,250)) if (Object.hasOwn(PROPS,t)&&num([x,y,z,rot])) addProp(t,V(x,y,z),rot,!!f);
  for (const [t,x,y,z] of (data.units||[]).slice(0,90)) if (Object.hasOwn(UNITS,t)&&num([x,y,z])) addUnit(t,V(x,y,z));
  for (const [t,team,x,y,z,yaw] of (data.machines||[]).slice(0,24)) if (Object.hasOwn(MACHINES,t)&&['free','corps'].includes(team)&&num([x,y,z,yaw])) addMachine(t,team,V(x,y,z),yaw);
  toast('Загружено'); return true;
}

// ---------- меню ----------
const toggles=[['ignore','Враги меня не видят'],['god','Бессмертие'],['noai','Заморозить ИИ'],['follow','Союзники идут за мной'],['fly','Полёт'],['slowmo','Замедление'],['night','Ночь'],['shake','Тряска камеры']];
function btn(label, fn, cls='') { const b=el('button','sb '+cls,label); b.type='button'; b.onclick=()=>{ sfx('click'); fn(b); }; return b; }
function group(parent, title, items) {
  parent.append(el('h3',null,title));
  const g=el('div','grid'); g.append(...items); parent.append(g);
}
function syncToggles() { for (const b of document.querySelectorAll('[data-opt]')) b.setAttribute('aria-pressed', String(!!G.opt[b.dataset.opt])); }
const units=team=>Object.entries(UNITS).filter(([,d])=>d.team===team).map(([k,d])=>btn(d.name,()=>spawnUnit(k),'t-'+team));
function buildMenu() {
  const pages={};
  for (const [id,label] of [['spawn','Существа'],['tech','Техника'],['build','Стройка'],['world','Мир'],['game','Игра']]) {
    const tab=btn(label,()=>show(id),'tab'); tab.dataset.tab=id; $('#tabs').append(tab);
    pages[id]=el('div','page'); $('#pages').append(pages[id]);
  }
  function show(id) { for (const k in pages) pages[k].hidden=k!==id; for (const t of $('#tabs').children) t.setAttribute('aria-selected',String(t.dataset.tab===id)); }
  group(pages.spawn,'Вольные — за вас',[...units('free'),btn('Отряд ×6',()=>spawnUnit('fighter',6),'t-free')]);
  group(pages.spawn,'Корпус — враги',[...units('corps'),btn('Взвод ×6',()=>spawnUnit('soldier',6),'t-corps')]);
  group(pages.spawn,'Рой — враждует со всеми',[...units('swarm'),btn('Стая ×6',()=>spawnUnit('reaper',6),'t-swarm')]);
  group(pages.spawn,'Прочее',units('neutral'));
  for (const [team,title,cls] of [['free','Вольные','t-free'],['corps','Корпус (без вас стреляет по вам)','t-corps']])
    group(pages.tech,title,Object.entries(MACHINES).map(([k,d])=>btn(d.name,()=>spawnMachine(k,team),cls)));
  pages.tech.append(el('p','note','Подойдите и нажмите E, чтобы сесть. Любую технику можно угнать.'));
  group(pages.build,'Предметы',Object.entries(PROPS).map(([k,d])=>btn(d.name,()=>spawnProp(k))));
  group(pages.build,'Правки',[btn('Отменить (Z)',undo),btn('Очистить всё',clearAll,'danger')]);
  pages.build.append(el('p','note','Магнит двигает и швыряет предметы. Инструмент удаляет (ЛКМ) и замораживает в воздухе (ПКМ).'));
  group(pages.world,'Карта',Object.entries(MAPS).map(([k,d])=>btn(d.name,()=>changeMap(k))));
  group(pages.world,'Настройки',toggles.map(([k,label])=>{
    const b=btn(label,()=>{ G.opt[k]=!G.opt[k]; if (k==='night') setNight(G.opt.night); if (k==='fly') G.player.vel.set(0,0,0); syncToggles(); },'toggle'); b.dataset.opt=k; return b; }));
  pages.world.append(el('h3',null,'Громкость'));
  const vol=el('input'); vol.type='range'; vol.id='volume'; vol.min=0; vol.max=1; vol.step=0.05; vol.value=0.7; vol.oninput=()=>setVolume(+vol.value); pages.world.append(vol);
  group(pages.game,'Режим',[btn('Начать выживание',startWaves,'primary'),btn('Песочница',()=>{ clearAll(); closeMenu(); toast('Песочница'); })]);
  const box=el('textarea'); box.id='savebox'; box.placeholder='Код сохранения'; box.rows=4;
  group(pages.game,'Постройки: сохранить',[1,2,3].map(n=>btn('В слот '+n,()=>toast(store.set('slot'+n,snapshot())?'Сохранено в слот '+n:'Браузер запретил сохранение — возьмите код ниже'))));
  group(pages.game,'Загрузить',[1,2,3].map(n=>btn('Из слота '+n,()=>{ const d=store.get('slot'+n); d?restore(d):toast('Слот '+n+' пуст'); })));
  group(pages.game,'Перенос между устройствами',[
    btn('Получить код',()=>{ box.value=JSON.stringify(snapshot()); box.select(); navigator.clipboard?.writeText(box.value).then(()=>toast('Код скопирован'),()=>toast('Выделите и скопируйте код')); }),
    btn('Загрузить код',()=>{ try { restore(JSON.parse(box.value)); } catch { toast('Код повреждён'); } })]);
  pages.game.append(box);
  show('spawn'); syncToggles();
}
buildMenu();
const menu=$('#menu');
// Обычно мышь захватывается целиком. Если браузер или окно это запрещают, обзор всё равно идёт простым движением мыши.
const lockPointer=()=>{ if (touch || document.pointerLockElement) return; try { renderer.domElement.requestPointerLock()?.catch?.(()=>{}); } catch {} };
function openMenu() { menu.hidden=false; firing=false; document.exitPointerLock?.(); for (const k in keys) keys[k]=false; }
function closeMenu() { menu.hidden=true; document.activeElement?.blur(); lockPointer(); }
const toggleMenu=()=>menu.hidden?openMenu():closeMenu();
$('#menu-btn').onclick=toggleMenu; $('#menu-close').onclick=closeMenu;
$('#respawn').onclick=respawn;

WEAPONS.forEach((w,i)=>{
  const b=el('button','slot'); b.type='button';
  b.append(el('i',null,String((i+1)%10)), el('span',null,w.name));
  b.onclick=()=>{ selectWeapon(i); b.blur(); };
  $('#weapons').append(b);
});

// ---------- управление ----------
const keys={}; let firing=false, pressed=false, joy={x:0,y:0}, hover=null, started=false, jumpTouch=false, turnAcc=0;
function turn(dx,dy,k) {
  const z=arsenal.zoom?camera.fov/75:1;
  G.player.yaw-=dx*k*z; G.player.pitch=clamp(G.player.pitch-dy*k*z,-1.5,1.5); turnAcc+=dx*k;
}
addEventListener('keydown',e=>{
  if (!started || e.target.tagName==='TEXTAREA' || e.target.tagName==='INPUT') return;
  if (['Space','Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys[e.code]=true;
  if (e.code==='KeyQ'||e.code==='Tab') toggleMenu();
  if (e.code==='Escape' && !menu.hidden) menu.hidden=true;
  if (G.player.dead) return;
  if (e.code==='KeyE') { release(); enterMachine(); }
  if (e.code==='KeyR') reload();
  if (e.code==='KeyZ') undo();
  if (e.code==='KeyF') { G.opt.fly=!G.opt.fly; syncToggles(); toast(G.opt.fly?'Полёт включён':'Полёт выключен'); }
  if (e.code.startsWith('Digit')) selectWeapon((+e.code.slice(5)+9)%10);
});
addEventListener('keyup',e=>keys[e.code]=false);
addEventListener('blur',()=>{ for (const k in keys) keys[k]=false; firing=false; });
renderer.domElement.addEventListener('mousedown',e=>{
  if (touch) return;
  if (!menu.hidden) { closeMenu(); return; }
  lockPointer();
  if (e.button===0) { firing=true; pressed=true; }
  if (e.button===2) altFire();
});
addEventListener('mouseup',e=>{ if (e.button===0) firing=false; });
addEventListener('mousemove',e=>{
  if (touch || !started || G.player.dead) return;
  if (document.pointerLockElement===renderer.domElement) { hover=null; turn(e.movementX,e.movementY,0.0022); return; }
  if (!menu.hidden || e.target!==renderer.domElement) { hover=null; return; }
  if (hover) turn(e.clientX-hover.x, e.clientY-hover.y, 0.0045);
  hover={ x:e.clientX, y:e.clientY };
});
document.documentElement.addEventListener('mouseleave',()=>hover=null);
// без захвата курсор упирается в край окна, поэтому у края камера поворачивается сама
function edgeTurn(dt) {
  if (!hover || document.pointerLockElement || !menu.hidden) return;
  const m=Math.min(140,innerWidth*0.12), push=(v,size)=> v<m ? -(1-v/m) : v>size-m ? 1-(size-v)/m : 0;
  turn(push(hover.x,innerWidth)*dt*900, push(hover.y,innerHeight)*dt*400, 0.0030);
}
addEventListener('wheel',e=>{ if (menu.hidden && started) selectWeapon(arsenal.cur+Math.sign(e.deltaY)); },{passive:true});
addEventListener('contextmenu',e=>{ if (e.target.tagName!=='TEXTAREA') e.preventDefault(); });
// сенсор: каждый палец отслеживается отдельно
const joyZone=$('#joy'), stick=$('#stick'); let joyId=null, lookId=null, lx=0, ly=0;
joyZone.addEventListener('pointerdown',e=>{ joyId=e.pointerId; joyZone.setPointerCapture(joyId); moveJoy(e); });
function moveJoy(e) {
  if (e.pointerId!==joyId) return;
  const r=joyZone.getBoundingClientRect();
  let x=(e.clientX-r.left-r.width/2)/50, y=(e.clientY-r.top-r.height/2)/50;
  const l=Math.hypot(x,y); if (l>1) { x/=l; y/=l; }
  joy={x,y}; stick.style.transform=`translate(${x*40}px, ${y*40}px)`;
}
const endJoy=e=>{ if (e.pointerId===joyId) { joyId=null; joy={x:0,y:0}; stick.style.transform=''; } };
joyZone.addEventListener('pointermove',moveJoy); joyZone.addEventListener('pointerup',endJoy); joyZone.addEventListener('pointercancel',endJoy);
renderer.domElement.addEventListener('pointerdown',e=>{ if (e.pointerType==='touch' && lookId===null) { lookId=e.pointerId; lx=e.clientX; ly=e.clientY; menu.hidden=true; } });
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
hold('#t-use', ()=>{ release(); enterMachine(); });
hold('#t-reload', reload);

$('#start-btn').onclick=()=>{ started=true; initAudio(); $('#start').hidden=true; lockPointer(); toast(touch?'Кнопка «Меню» — всё для спавна':'Q — меню спавна, E — сесть в технику'); };
$('#start-wave').onclick=()=>{ $('#start-btn').onclick(); startWaves(); };

// ---------- радар и интерфейс ----------
const radar=$('#radar').getContext('2d');
function drawRadar() {
  const p=G.player, s=140, c=s/2, k=c/60;
  radar.clearRect(0,0,s,s);
  const cos=Math.cos(p.yaw), sin=Math.sin(p.yaw);
  const dot=(o,color,size)=>{
    const dx=o.pos.x-p.pos.x, dz=o.pos.z-p.pos.z;
    let x=(dx*cos-dz*sin)*k, y=(dx*sin+dz*cos)*k;
    const l=Math.hypot(x,y); if (l>c-6) { x*=(c-6)/l; y*=(c-6)/l; }
    radar.fillStyle=color; radar.fillRect(c+x-size/2,c+y-size/2,size,size);
  };
  for (const e of G.ents) if (e!==p.vehicle) dot(e, e.team==='free'?'#2fd6b0':e.team==='corps'?'#ff4d3d':e.team==='swarm'?'#c6e03a':'#e0b040', e.kind==='npc'?4:7);
  radar.fillStyle='#fff'; radar.beginPath(); radar.moveTo(c,c-6); radar.lineTo(c+4,c+4); radar.lineTo(c-4,c+4); radar.fill();
}
let hudT=0;
const set=(id,v)=>{ const e=$(id); v=String(v); if (e.textContent!==v) e.textContent=v; };
function updateHud(dt) {
  document.body.classList.toggle('aiming', menu.hidden && !G.player.dead);
  const p=G.player, v=p.vehicle, w=WEAPONS[arsenal.cur];
  toastT-=dt; if (toastT<=0) $('#toast').classList.remove('on');
  markT-=dt; $('#cross').classList.toggle('hit',markT>0);
  vignette=Math.max(0,vignette-dt*0.8); $('#vignette').style.opacity=Math.max(vignette, p.hp<30&&!p.dead?0.4:0);
  hudT-=dt; if (hudT>0) return; hudT=0.08;
  set('#hp',Math.ceil(p.hp)); set('#ap',Math.ceil(p.ap));
  $('#hp-fill').style.width=p.hp+'%'; $('#ap-fill').style.width=p.ap+'%';
  set('#wname', v?v.def.name:w.name);
  set('#ammo', v?`${Math.ceil(v.hp)} прочн.`:arsenal.reload>0?'перезарядка':w.mag?`${arsenal.ammo[arsenal.cur]} / ${w.mag}`:'∞');
  [...$('#weapons').children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===arsenal.cur)));
  let hint='';
  if (v) hint=(touch?'«E»':'E')+' — выйти'+(v.kind==='air'?' · вперёд — разгон, взлёт по взгляду':'');
  else if (G.ents.some(e=>(e.kind==='car'||e.kind==='air') && e.pos.distanceTo(p.pos)-e.hw<6)) hint=(touch?'«E»':'E')+' — сесть';
  set('#hint',hint); $('#hint').hidden=!hint;
  const wv=$('#wave'); wv.hidden=!G.wave.on;
  if (G.wave.on) { const n=G.ents.filter(e=>e.kind==='npc'&&hostile('free',e.team)).length; set('#wave', n?`Волна ${G.wave.n} · врагов ${n} · счёт ${G.wave.score}`:`Волна ${G.wave.n+1} через ${Math.max(0,Math.ceil(G.wave.wait))}`); }
  drawRadar();
}

// ---------- игрок и камера ----------
let stepT=0;
function updatePlayer(dt, inp) {
  const p=G.player, v=p.vehicle;
  if (v) { p.pos.copy(v.pos); p.vel.set(0,0,0); return; }
  if (p.dead) return;
  const f=V(-Math.sin(p.yaw),0,-Math.cos(p.yaw)), r=V(Math.cos(p.yaw),0,-Math.sin(p.yaw));
  const dir=f.multiplyScalar(inp.z).addScaledVector(r,inp.x); if (dir.length()>1) dir.normalize();
  const run=keys.ShiftLeft||keys.ShiftRight||Math.hypot(joy.x,joy.y)>0.96;
  const speed=G.opt.fly?(run?30:16):(run?13:8)*(arsenal.zoom?0.6:1);
  const k=1-Math.exp(-(p.onGround||G.opt.fly?14:1.8)*dt);
  p.vel.x+=(dir.x*speed-p.vel.x)*k; p.vel.z+=(dir.z*speed-p.vel.z)*k;
  if (G.opt.fly) p.vel.y=((keys.Space||jumpTouch?1:0)-(keys.KeyC?1:0))*speed;
  else {
    p.vel.y-=24*dt;
    if ((keys.Space||jumpTouch) && p.onGround) { p.vel.y=9; p.onGround=false; }
  }
  if (p.chute) p.vel.y=Math.max(p.vel.y,-9);
  const fall=p.vel.y;
  p.mass=3;
  moveBody(p,dt,0.6);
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
    camPos.copy(v.pos).add(V(0,v.h+1.4,0)).addScaledVector(d,-back);
    camPos.y=Math.max(0.6,camPos.y);
    camera.position.copy(camPos);
  } else camera.position.set(p.pos.x, p.pos.y+(p.dead?0.35:1.65), p.pos.z);
  if (G.shake>0.002 && G.opt.shake) { camera.position.x+=rnd(G.shake,-G.shake)*0.4; camera.position.y+=rnd(G.shake,-G.shake)*0.4; camera.rotation.z=rnd(G.shake,-G.shake)*0.06; }
  G.shake*=Math.exp(-7*dt);
  const w=WEAPONS[arsenal.cur], fov=arsenal.zoom&&!v?(w.zoom||52):v&&Math.abs(v.speed)>20?84:75;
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
  if (G.player.vehicle) {
    updateCamera(raw);
    if (firing) fireMachine(G.player.vehicle, look(250).point);
    engineSound(true, G.player.vehicle.speed);
  } else {
    engineSound(false);
    if (firing) fire(pressed);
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
  updateWave(dt);
  updateCamera(raw);
  updateWeapons(raw, performance.now()/1000, G.player.onGround && Math.hypot(G.player.vel.x,G.player.vel.z)>1);
  updateFx(dt, G.player.pos);
  updateWorld(G.player.pos);
}
let prev=performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw=Math.min(0.05,(now-prev)/1000); prev=now;
  if (started && G.wave.on && !menu.hidden) updateHud(raw);   // в выживании меню ставит паузу
  else if (started && !document.hidden) { step(raw); updateHud(raw); }
  else { if (!started) { G.player.yaw+=raw*0.08; updateCamera(raw); updateWorld(G.player.pos); } }
  renderer.render(scene,camera);
}
requestAnimationFrame(frame);
addEventListener('resize',()=>{ camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight); });
window.__game={ G, arsenal, step, spawnUnit, spawnProp, spawnMachine, startWaves, clearAll, changeMap, snapshot, restore, selectWeapon, fire, altFire, enterMachine, undo };
