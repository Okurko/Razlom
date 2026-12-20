import { THREE, G, V, rnd, clamp, pick, box, mat, glow, hostile } from './core.js';
import { moveBody, raycast, canSee, freeSpot, rampHeight } from './physics.js';
import { addProp } from './props.js';
import { burst, tracer, flash } from './fx.js';
import { sfx } from './audio.js';
import { netBroadcast } from './net.js';
import { poseRifle } from './humanoid.js';
import { unitModel } from './models.js';
import { hurt, shoot, explode } from './combat.js';
import { addMachine } from './machines.js';

export const UNITS = {
  skiff: {name:'Дрон «Скат»',team:'free',hp:155,speed:10,color:0x15897e,body:'drone',atk:'rifle',dmg:11,rate:.58,range:32,repair:true},
  wasp:{name:'Дрон «Оса»',team:'corps',hp:85,speed:9,color:0xb93926,body:'drone',atk:'pulse',dmg:12,rate:1.1,range:25},
  mother:{name:'Матка роя',team:'swarm',hp:430,speed:4.2,color:0x7d426d,body:'beast',atk:'spit',dmg:14,rate:1.9,range:24,scale:1.55},
  archon:{name:'Архонт',team:'corps',hp:2800,speed:4.3,color:0xba441c,body:'walker',atk:'salvo',dmg:54,rate:2.5,range:70},
  // вольные
  fighter: { name:'Боец',        team:'free',  hp:100, speed:6,   color:0x3f7d5a, body:'human', atk:'rifle', dmg:8,  rate:0.55, range:28 },
  medic:   { name:'Медик',       team:'free',  hp:100, speed:6.5, color:0xd9ddd6, body:'human', atk:'rifle', dmg:6,  rate:0.8,  range:24, healer:true },
  sniper:  { name:'Снайпер',     team:'free',  hp:80,  speed:5.5, color:0x6b6f3a, body:'human', atk:'rifle', dmg:55, rate:2.4,  range:75, precise:true },
  shaman:  { name:'Тесла-монах', team:'free',  hp:160, speed:6.5, color:0x3b4a8c, body:'human', atk:'zap',   dmg:40, rate:1.8,  range:26 },
  engineer:{ name:'Инженер',     team:'free',  hp:110, speed:6,   color:0xc9772a, body:'human', atk:'rifle', dmg:7,  rate:0.6,  range:26, deploy:true },
  mech:    { name:'Робот «Болт»',team:'free',  hp:600, speed:8,   color:0xd9902b, body:'mech',  atk:'melee', dmg:80, rate:1,    range:3,  scale:1.6 },
  // корпус
  guard:   { name:'Патрульный',  team:'corps', hp:90,  speed:6,   color:0x2c3642, body:'human', atk:'rifle', dmg:6,  rate:0.7,  range:24, visor:0x6fd7ff },
  soldier: { name:'Штурмовик',   team:'corps', hp:130, speed:6,   color:0x4a5560, body:'human', atk:'rifle', dmg:8,  rate:0.5,  range:30, visor:0xffb020 },
  heavy:   { name:'Гренадёр',    team:'corps', hp:220, speed:4.5, color:0x333a40, body:'human', atk:'rocket',dmg:45, rate:3,    range:40, visor:0xff4030, scale:1.2 },
  elite:   { name:'Гвардеец',    team:'corps', hp:220, speed:7,   color:0xdde2e8, body:'human', atk:'rifle', dmg:11, rate:0.3,  range:36, visor:0xff2040, scale:1.08 },
  hound:   { name:'Гончая',      team:'corps', hp:280, speed:10,  color:0x49535c, body:'beast', atk:'rifle', dmg:12, rate:0.4,  range:20, scale:1.3 },
  marksman:{ name:'Стрелок',     team:'corps', hp:100, speed:5.5, color:0x3a4a44, body:'human', atk:'rifle', dmg:40, rate:2.0,  range:70, precise:true, visor:0xff4060 },
  colossus:{ name:'Колосс',      team:'corps', hp:1600,speed:3.4, color:0x23282e, body:'walker',atk:'beam',  dmg:60, rate:2.6,  range:55, scale:1 },
  // рой
  hopper:  { name:'Прыгун',      team:'swarm', hp:35,  speed:7,   color:0xcbb49a, body:'bug',   atk:'leap',  dmg:10, rate:1.4,  range:7,  scale:0.6 },
  walker:  { name:'Ходячий',     team:'swarm', hp:140, speed:3.4, color:0x6d8260, body:'human', atk:'melee', dmg:18, rate:1.2,  range:1.8, shamble:true },
  bomber:  { name:'Подрывник',   team:'swarm', hp:60,  speed:9,   color:0x8a7a3a, body:'human', atk:'boom',  dmg:150,rate:0.2,  range:2.4, scale:1.05 },
  spitter: { name:'Плевун',      team:'swarm', hp:90,  speed:5.5, color:0x6fae3c, body:'bug',   atk:'spit',  dmg:16, rate:1.5,  range:26, scale:1.15 },
  reaper:  { name:'Жнец',        team:'swarm', hp:120, speed:10,  color:0x9aa53a, body:'beast', atk:'melee', dmg:14, rate:0.8,  range:2.2 },
  brute:   { name:'Громила',     team:'swarm', hp:700, speed:4.5, color:0x7d4a6a, body:'human', atk:'melee', dmg:45, rate:1.6,  range:3.4, scale:2.1 },
  dummy:   { name:'Мишень',      team:'neutral',hp:500,speed:0,   color:0xd9a441, body:'human', atk:null }
};
export const SIZE = { drone:[.93,.68],human:[1.85,0.36], mech:[2.1,0.62], beast:[1.45,0.55], bug:[0.75,0.45], walker:[8.2,1.7] };
function hpBar() {
  const g=new THREE.Group();
  const bg=new THREE.Sprite(new THREE.SpriteMaterial({color:0x101214,depthWrite:false,depthTest:true})); bg.scale.set(0.94,0.11,1); bg.renderOrder=1;
  const fg=new THREE.Sprite(new THREE.SpriteMaterial({color:0xffffff,depthWrite:false,depthTest:true})); fg.center.set(0,0.5); fg.position.x=-0.45; fg.scale.set(0.9,0.07,1); fg.renderOrder=2;
  g.add(bg,fg); g.visible=false; return { g, fg };
}
export function addUnit(type, pos) {
  const d=UNITS[type]; if (!d) return null;
  const npcs=G.ents.filter(e=>e.kind==='npc');
  if (npcs.length>=90) removeEnt(npcs.find(x=>!x.isRemotePlayer&&x!==G.raid?.boss)||npcs[0]);
  const m=unitModel(type,d), [mh,mw]=SIZE[d.body], s=d.scale||1;
  m.g.scale.setScalar(s); m.g.position.copy(pos); G.scene.add(m.g);
  const bar=hpBar(); bar.g.position.y=mh+(d.body==='walker'?1.6:0.4); m.g.add(bar.g);
  bar.fg.material.color.set(d.team==='free'?0x2fd6b0:d.team==='neutral'?0xe0b040:0xff4d3d);
  const e={ kind:'npc', netId:'e'+(++G.netSeq), type, def:d, team:d.team, mesh:m.g, legs:m.legs, knees:m.knees, arms:m.arms, elbows:m.elbows, head:m.head, bar, pos:pos.clone(), vel:V(), hw:mw*s, h:mh*s, hp:d.hp, maxHp:d.hp, mass:4,
    cd:rnd(1,0.2), think:rnd(0.4), target:null, sees:false, phase:rnd(6), strafe:pick([-1,1]), stuck:0, slow:0, healT:0, yaw:0, baseScale:s };
  if (d.body==='walker') { freeSpot(e.pos,e.hw,e.h,G.player.pos.x,G.player.pos.z); m.g.position.copy(e.pos); }
  if(d.body==='drone'){e.pos.y=Math.max(e.pos.y,3.4);e.mesh.position.copy(e.pos)}
  G.ents.push(e);
  burst(pos.clone().add(V(0,e.h/2,0)), 0x7fe6ff, 14, 4, 0.09, 0.5, 0, 0.2);
  return e;
}
export function removeEnt(e) {
  const i=G.ents.indexOf(e); if (i>=0) G.ents.splice(i,1);
  G.scene.remove(e.mesh); e.dead=true;
  if(e.bar){e.bar.g.traverse(o=>o.material?.dispose());e.bar.g.visible=false}
}
export const aimPoint = e => V(e.pos.x, e.pos.y+(e.kind==='npc'&&e.def.body==='walker'?7:e.h*(e.kind==='air'?0.5:0.65)), e.pos.z);
export function targetsFor(e, range=90) {
  const list=[]; const from=aimPoint(e);
  for (const o of G.ents) if (!o.dead && o!==e && hostile(e.team,o.team)) list.push(o);
  if (!G.opt.ignore && !G.player.dead && !G.player.vehicle && hostile(e.team,'free')) list.push(G.player);
  let best=null, bd=range, seen=false;
  for (const o of list) {
    if (o.kind==='air' && !(e.kind==='turret'||e.kind==='air'||e.def?.atk==='rifle'||e.def?.atk==='rocket')) continue;
    let d=e.pos.distanceTo(o.pos);
    if (d>=range) continue;
    const s=canSee(from, aimPoint(o)); if (!s) d=d*1.6+10;
    if (d<bd) { bd=d; best=o; seen=s; }
  }
  return { target:best, sees:seen };
}
function attack(e, t, dist) {
  const d=e.def, from=aimPoint(e), to=aimPoint(t);
  const dir=to.clone().sub(from).normalize();
  const far=G.player.pos.distanceTo(e.pos);
  if(d.atk==='pulse'){
    shoot(from,dir,{speed:42,dmg:d.dmg,team:e.team,color:0xff7030,size:.17,owner:e,trail:0xff7030});sfx('pulse',far,e.pos);
  }else if(d.atk==='salvo'){
    // Красный круг оставляет время для рывка до попадания.
    const enraged=e.hp<e.maxHp*.5;
    for(let j=0;j<(enraged?5:3);j++){
      const a=j*2.4+G.time;
      const dest=t.pos.clone().add(V(j?Math.cos(a)*5:0,.2,j?Math.sin(a)*5:0));
      G.strikes.push({dest,owner:e,t:1.45+j*.15,damage:d.dmg});
    }
    sfx('warning',far*.2);
    if(enraged)e.cd*=.78;
  }else if (d.atk==='melee') {
    sfx('thud',far); hurt(t,d.dmg,e); burst(to,0xffffff,6,4,0.07,0.3);
    if (e.def.scale>1.4 && t.vel) { t.vel.addScaledVector(dir,9); t.vel.y+=6; }
  } else if (d.atk==='leap') {
    e.vel.set(dir.x*13, 6.5, dir.z*13); e.onGround=false; e.leaping=0.9;
  } else if (d.atk==='rocket') {
    shoot(from.addScaledVector(dir,1), dir, { speed:30, dmg:d.dmg, team:e.team, blast:4.5, color:0xff7030, size:0.2, owner:e }); sfx('rocket',far);
  } else if (d.atk==='beam') {
    const eye=from.clone(), aim=t.pos.clone().add(V(rnd(1,-1),0.3,rnd(1,-1)));
    const r=raycast(eye, aim.sub(eye).normalize(), 90, o=>hostile(e.team,o.team), e);
    tracer(eye,r.point,0x7fe6ff,0.5,0.4); flash(r.point,0x7fe6ff,120); explode(r.point,5,d.dmg,e); sfx('zap',far*0.4);
  } else if (d.atk==='boom') {
    explode(e.pos.clone().add(V(0,0.8,0)), 5.5, d.dmg, e); e.hp=0; killUnit(e,e);
  } else if (d.atk==='spit') {
    dir.y+=0.08; dir.normalize();
    shoot(from.addScaledVector(dir,0.8), dir, { speed:26, dmg:d.dmg, team:e.team, color:0x9cff3a, size:0.2, owner:e, gravity:6, trail:0x9cff3a }); sfx('ice',far);
  } else if (d.atk==='zap') {
    let a=from, cur=t; const done=new Set();
    for (let i=0;i<4&&cur;i++) {
      const b=aimPoint(cur); tracer(a,b,0x8fdcff,0.09,0.22); burst(b,0x8fdcff,8,5,0.07,0.3); hurt(cur,d.dmg*(1-i*0.18),e); done.add(cur); a=b;
      cur=G.ents.find(o=>!done.has(o) && !o.dead && hostile(e.team,o.team) && aimPoint(o).distanceTo(b)<9);
    }
    flash(from,0x8fdcff,30); sfx('zap',far);
  } else {
    const spread=d.precise?0.004:0.035+dist*0.0006;
    dir.x+=rnd(spread,-spread); dir.y+=rnd(spread,-spread); dir.z+=rnd(spread,-spread); dir.normalize();
    from.addScaledVector(dir,e.hw+0.3);
    const r=raycast(from,dir,d.range*1.5,o=>hostile(e.team,o.team) && !(o===G.player&&G.opt.ignore), e);
    tracer(from,r.point,e.team==='corps'?0x6fd7ff:0xffd27a, d.precise?0.07:0.03);
    if (r.target) hurt(r.target,d.dmg,e); else burst(r.point,0xbbbbbb,3,3,0.05,0.25);
    sfx(e.team==='corps'?'pulse':d.precise?'bolt':'smg', far+4,e.pos);
  }
}
function animate(e, dt) {
  const d=e.def, sp=Math.hypot(e.vel.x,e.vel.z), t=G.time;
  e.phase+=sp*dt*(d.body==='walker'?0.8:d.body==='human'?1.9:2.6);
  const amp=Math.min(1,sp/3), idle=1-amp, firing=e.cd>d.rate-0.25, engaged=!!e.target && !G.opt.noai;
  // айдл: дыхание (лёгкое масштабирование по Y от точки стоп) и перенос веса (покачивание)
  e.mesh.scale.y=(e.baseScale||1)*(1+0.013*Math.sin(t*1.5+e.phase*3)*idle);
  e.mesh.rotation.z=Math.sin(t*0.45+e.phase)*0.022*idle*(d.body==='walker'?0.35:1);
  e.mesh.rotation.x=Math.sin(t*0.62+e.phase*1.3)*0.012*idle;
  if (d.body==='walker') {
    e.legs.forEach((l,i)=>{ const s=Math.sin(e.phase+(i>1?Math.PI:0)); l.rotation.x=s*0.14*amp+Math.sin(t*0.8+i*1.7)*0.02*idle; l.position.y=6.7+Math.max(0,Math.cos(e.phase+(i>1?Math.PI:0)))*0.5*amp; });
    if (e.head) { e.head.rotation.y=Math.sin(t*0.3+e.phase)*0.38*idle*(engaged?0:1); e.head.rotation.x=0.09*Math.sin(t*0.5+e.phase)*idle; }
    return;
  }
  if(d.body==='drone'){
    e.rotors??=['fanL','fanR'].map(n=>e.mesh.getObjectByName(n));
    e.rotors.forEach((rotor,i)=>{rotor.rotation.y+=(i?-1:1)*dt*27});
    e.mesh.rotation.z=Math.sin(t*3+e.phase)*.1;e.mesh.rotation.x=.11*amp;return}
  if (d.body==='bug') {
    e.mesh.position.y+=Math.abs(Math.sin(t*2.1+e.phase))*0.05*idle;
    e.legs.forEach((l,i)=>{ l.rotation.x=Math.sin(e.phase*1.6+(i>1?Math.PI:0))*0.6*amp; l.rotation.z=e.onGround?Math.sin(t*1.8+i*1.9)*0.09*idle:(i===0||i===3?-0.5:0.5); });
    return;
  }
  const four=e.legs.length===4;
  e.legs.forEach((l,i)=>{ const ph=e.phase+(four?(i>1?Math.PI:0):i*Math.PI); l.rotation.x=Math.sin(ph)*(four?0.55:0.7)*amp; const k=e.knees[i]; if (k) k.rotation.x=Math.max(0,-Math.cos(ph))*1.1*amp*(four&&(i===0||i===2)?-0.6:1); });
  if (e.head) {
    const look=idle*(engaged?0:1);
    e.head.rotation.y=(Math.sin(t*0.33+e.phase*1.7)*0.5+Math.sin(t*0.91+e.phase)*0.09)*look;
    e.head.rotation.x=Math.sin(t*1.1+e.phase)*0.035+Math.sin(t*0.27+e.phase*2.3)*0.1*look;
  }
  if (!e.arms.length) return;
  const [a0,a1]=e.arms, [b0,b1]=e.elbows, swing=Math.sin(e.phase)*amp*0.6;
  if (d.atk==='rifle'||d.atk==='rocket') {
    const gun=e.gun||(e.gun=e.mesh.getObjectByName('longGun'));
    if(gun){
      e.ready=(e.ready??.65)+((engaged?1:.15)-(e.ready??.65))*Math.min(1,dt*9);
      poseRifle(e.arms,e.elbows,gun,e.ready,firing?Math.max(0,1-(d.rate-e.cd)*7):0,.013*Math.sin(t*2+e.phase));
    }
    return;
  } else if (d.shamble) {
    a0.rotation.set(-1.35+swing*0.25,0,0.1); a1.rotation.set((firing?-2.3:-1.35)-swing*0.25,0,-0.1); b0.rotation.x=b1.rotation.x=-0.2;
  } else if (d.atk==='zap') {
    const cast=firing?-2.6:-0.4;
    a0.rotation.set(cast,0,-0.3); a1.rotation.set(cast,0,0.3); b0.rotation.x=b1.rotation.x=firing?-0.2:-0.9;
  } else {
    a0.rotation.set(swing,0,-0.14); a1.rotation.set(firing?-2:-swing,0,0.14); b0.rotation.x=-0.45; b1.rotation.x=firing?-0.2:-0.45;
  }
  // дружественный жест: боец рядом машет рукой игроку
  if (d.team==='free'&&idle>0.8&&!engaged&&e.pos.distanceTo(G.player.pos)<7&&Math.sin(t*0.65+e.phase)>0.82) {
    a1.rotation.set(-2.5,0,0.25+Math.sin(t*9+e.phase)*0.4);
  }
  // айдл рук: лёгкое покачивание оружия/рук в покое
  if (idle>0.3) {
    a0.rotation.x+=Math.sin(t*1.3+e.phase)*0.05*idle;
    a1.rotation.x+=Math.sin(t*1.3+e.phase+0.7)*0.06*idle;
    a0.rotation.z+=Math.sin(t*0.9+e.phase)*0.03*idle;
  }
}
export function updateUnit(e, dt) {
  const d=e.def, frozen=G.opt.noai;
  if (e.heldPhys||e.frozen) { e.mesh.position.copy(e.pos); return; }
  if (e.remote) {
    if (!e._netTarget) e._netTarget=e.pos.clone();
    e.pos.lerp(e._netTarget,1-Math.exp(-14*dt));
    e.vel.copy(e._netVel||e.vel);
    e.mesh.position.copy(e.pos);
    let turn2=e.yaw-e.mesh.rotation.y; turn2=Math.atan2(Math.sin(turn2),Math.cos(turn2)); e.mesh.rotation.y+=turn2*Math.min(1,dt*10);
    animate(e,dt);
    e.bar.g.visible=e.hp<e.maxHp;
    e.bar.fg.scale.x=0.9*clamp(e.hp/e.maxHp,0.001,1);
    return;
  }
  e.slow=Math.max(0,e.slow-dt);
  const tm=e.slow>0?0.35:1;
  e.think-=dt; e.cd-=dt*tm; e.leaping=Math.max(0,(e.leaping||0)-dt);
  let mx=0, mz=0, speed=d.speed*tm;
  if (!frozen && d.atk) {
    if (e.think<=0) { e.think=rnd(0.5,0.3); const r=targetsFor(e); e.target=r.target; e.sees=r.sees; }
    if(e===G.raid?.boss&&!G.player.dead){
      const hero=G.player.vehicle||G.player;
      if(canSee(aimPoint(e),aimPoint(hero))){e.target=hero;e.sees=true}
    }
    let t=e.target;
    if(d.repair&&(e.healT-=dt)<=0){
      e.healT=2.25;
      const p=G.player, o=p.vehicle||p;
      const field=p.vehicle?'hp':'ap',cap=p.vehicle?o.maxHp:100;
      if(!p.dead&&o[field]<cap&&o.pos.distanceTo(e.pos)<16&&canSee(aimPoint(e),aimPoint(o))){
        o[field]=Math.min(cap,o[field]+(p.vehicle?38:9));tracer(aimPoint(e),aimPoint(o),0x40ffee,.06,.32);sfx('heal',e.pos.distanceTo(o.pos));
      }
    }
    if(e.type==='mother'&&t&&(e.brood=(e.brood??2)-dt)<=0){
      e.brood=7;
      if(G.ents.length<74&&G.ents.filter(x=>x.type==='hopper').length<10){
        for(const side of [-1,1])addUnit('hopper',freeSpot(e.pos.clone().add(V(side*1.5,.6,0)),.4,.8,e.pos.x,e.pos.z));
        sfx('hatch',e.pos.distanceTo(G.player.pos),e.pos);
      }
    }
    if (t && (t.dead || (t===G.player && (G.opt.ignore||t.vehicle)))) t=e.target=null;
    let goal=null;
    if (t) {
      const dx=t.pos.x-e.pos.x, dz=t.pos.z-e.pos.z, dist=Math.hypot(dx,dz)||.001;
      e.yaw=Math.atan2(dx,dz);
      const reach=d.range+t.hw+(d.atk==='melee'?e.hw:0);
      const ranged=d.atk==='salvo'||d.atk==='pulse'||d.atk==='rifle'||d.atk==='rocket'||d.atk==='zap'||d.atk==='beam'||d.atk==='spit';
      if (dist>reach*(ranged?0.8:1) || (ranged&&!e.sees)) goal=[dx/dist,dz/dist];
      else if (ranged && d.body!=='walker') { goal=[dz/dist*e.strafe,-dx/dist*e.strafe]; speed*=0.35; if (Math.random()<dt*0.5) e.strafe*=-1; }
      if (dist<=reach && e.cd<=0 && (e.sees||!ranged) && canSee(aimPoint(e),aimPoint(t)) && (d.atk!=='melee'||Math.abs(t.pos.y-e.pos.y)<e.h+1)) { e.cd=d.rate*rnd(1.2,0.85); attack(e,t,dist); }
    } else if (e.team==='free' && G.opt.follow && !G.player.dead) {
      const dx=G.player.pos.x-e.pos.x, dz=G.player.pos.z-e.pos.z, dist=Math.hypot(dx,dz)||.001;
      if (dist>7) { goal=[dx/dist,dz/dist]; e.yaw=Math.atan2(dx,dz); }
    } else if ((G.wave.on||G.raid) && hostile(e.team,'free')) {
      const dx=G.player.pos.x-e.pos.x, dz=G.player.pos.z-e.pos.z, dist=Math.hypot(dx,dz)||1;
      goal=[dx/dist,dz/dist]; e.yaw=Math.atan2(dx,dz);
    }
    if (goal) {
      if (e.stuck>0) { e.stuck-=dt; [mx,mz]=[goal[1]*e.strafe, -goal[0]*e.strafe]; }
      else [mx,mz]=goal;
    }
    if (d.deploy && (e.depT=(e.depT??6)-dt)<=0) {
      e.depT=14;
      const mine=G.ents.filter(o=>o.kind==='turret'&&o.owner===e&&!o.dead);
      if (t && mine.length<2 && G.ents.filter(o=>o.kind==='turret').length<8) {
        const p=e.pos.clone().add(V(Math.sin(e.yaw)*1.6,0.05,Math.cos(e.yaw)*1.6));
        freeSpot(p,0.9,1.9,e.pos.x,e.pos.z);
        const tur=addMachine('turret','free',p,e.yaw); if (tur) { tur.owner=e; burst(p.clone().add(V(0,1,0)),0xffb03a,16,4,0.1,0.5,0,0.4); sfx('grab',e.pos.distanceTo(G.player.pos)); }
      }
    }
    if (d.healer && (e.healT-=dt)<=0) {
      e.healT=1.2;
      const pl=G.player;
      for (const o of [pl,...G.ents]) if (o!==e && o.team==='free' && !o.dead && o.hp<(o.maxHp||100) && o.pos.distanceTo(e.pos)<9) {
        o.hp=Math.min(o.maxHp||100,o.hp+10); if (o===pl) G.stats.healed+=10; tracer(aimPoint(e), o===pl?pl.pos.clone().add(V(0,1,0)):aimPoint(o), 0x50ff90, 0.05, 0.3); sfx('heal',e.pos.distanceTo(G.player.pos)); break;
      }
    }
  }
  if (!(e.leaping>0)) {
    const k=1-Math.exp(-(e.onGround?9:0.6)*dt);
    e.vel.x+=(mx*speed-e.vel.x)*k; e.vel.z+=(mz*speed-e.vel.z)*k;
  } else if (d.atk==='leap'&&e.target && aimPoint(e.target).distanceTo(aimPoint(e))<e.hw+e.target.hw+0.6) { hurt(e.target,d.dmg,e); e.leaping=0; e.vel.x*=-0.3; e.vel.z*=-0.3; }
  // расталкивание соседей
  for (const o of G.ents) if (o!==e && o.kind!=='air') {
    const dx=e.pos.x-o.pos.x, dz=e.pos.z-o.pos.z, m=e.hw+o.hw, q=dx*dx+dz*dz;
    if (q<m*m && q>1e-4 && Math.abs(e.pos.y-o.pos.y)<1.5) { const l=Math.sqrt(q), f=(m-l)/l*8; e.vel.x+=dx*f*dt*4; e.vel.z+=dz*f*dt*4; }
  }
  if(d.body==='drone'){
    const y=3.5+.5*Math.sin(G.time*2+e.phase)+Math.min(12,(e.target?.pos.y||0));
    e.vel.y=clamp(3*(y-e.pos.y),-5,6);
  }else e.vel.y-=(G.lightGravity?6:22)*dt;
  const blocked = moveBody(e,dt,d.body==='walker'?2.4:0.7);
  if (blocked && (mx||mz) && e.stuck<=0) {
    if (e.onGround && Math.random()<0.5) e.vel.y=8.5;
    else { e.stuck=rnd(1.4,0.5); e.strafe=pick([-1,1]); }
  }
  // анимация
  e.mesh.position.copy(e.pos);
  let turn=e.yaw-e.mesh.rotation.y; turn=Math.atan2(Math.sin(turn),Math.cos(turn)); e.mesh.rotation.y+=turn*Math.min(1,dt*10);
  animate(e,dt);
  e.bar.g.visible = e.hp<e.maxHp&&e.pos.distanceTo(G.player.pos)<65;
  e.bar.fg.scale.x = 0.9*clamp(e.hp/e.maxHp,0.001,1);
}
export function killUnit(e, from) {
  if(e.dead)return;
  if (G.netRole==='host') netBroadcast({type:'death',id:e.netId,vel:e.vel.toArray()});
  G.stats.corpses++;
  if (e.type==='colossus'&&from===G.player) G.stats.colossus=1;
  removeEnt(e);
  e.bar.g.visible=false;
  G.scene.add(e.mesh);
  // --- рэгдолл: импульс от источника урона, пружинная динамика суставов, отскок и скольжение тела ---
  let dx=0, dz=0, push=1.5;
  if (from?.pos) {
    dx=e.pos.x-from.pos.x; dz=e.pos.z-from.pos.z;
    push=Math.min(3.5, 7/(1+from.pos.distanceTo(e.pos)*0.09));
  } else if (e.vel.lengthSq()>0.04) { dx=e.vel.x; dz=e.vel.z; push=2; }
  const dl=Math.hypot(dx,dz);
  if (dl>0.01) { dx/=dl; dz/=dl; } else { const a=rnd(Math.PI*2); dx=Math.sin(a); dz=Math.cos(a); }
  const rel=Math.atan2(Math.sin(Math.atan2(dx,dz)-e.yaw), Math.cos(Math.atan2(dx,dz)-e.yaw));
  const gun=e.gun||e.mesh.getObjectByName('longGun');
  if(gun&&e.elbows[0])e.elbows[0].attach(gun);
  const joints=[];
  const addJ=(obj,axis,base,tgt)=>{ if (obj) joints.push({ obj, axis, base, target:tgt, vel:rnd(4,-4), k:rnd(26,15), c:rnd(3.4,2.1) }); };
  for (const j of e.legs) addJ(j,'x',j.rotation.x, j.rotation.x+rnd(0.55,-0.55));
  for (const j of e.knees) addJ(j,'x',j.rotation.x, j.rotation.x+rnd(1.15,0.35));
  for (const j of e.arms) addJ(j,'x',j.rotation.x, j.rotation.x+rnd(1.1,-0.5));
  for (const j of e.elbows) addJ(j,'x',j.rotation.x, j.rotation.x+rnd(1.0,0.1));
  if (e.head) { addJ(e.head,'x',e.head.rotation.x, e.head.rotation.x+rnd(0.65,-0.55)); addJ(e.head,'y',e.head.rotation.y, e.head.rotation.y+rnd(0.8,-0.8)); }
  e.mesh.rotation.order='YXZ';
  const floorY=e.onGround?e.pos.y:Math.max(0,rampHeight(e.pos.x,e.pos.z));
  G.corpses.push({
    mesh:e.mesh, netId:e.netId, t:0, side:pick([-1,1]), joints,
    vx:dx*push+e.vel.x*0.25, vz:dz*push+e.vel.z*0.25, vy:1.4+push*0.55, floorY,
    tipX:Math.cos(rel)*1.35, tipZ:-Math.sin(rel)*1.35,
    ax:Math.cos(rel)*2.4*push*0.4+rnd(1.2,-1.2), az:-Math.sin(rel)*2.4*push*0.4+rnd(1.2,-1.2)
  });
  burst(aimPoint(e), e.team==='swarm'?0x9fd13a:e.team==='corps'?0x6fd7ff:0xb02020, 22, 6, 0.13, 0.8);
  if (e.def.body==='walker'&&!e.remote) { explode(e.pos.clone().add(V(0,6,0)),8,100,null); }
  if (!e.remote&&hostile(e.team,'free') && Math.random()<0.22) { const p=addProp('medkit', e.pos.clone().add(V(0,1,0))); if (p) p.vel.y=4; }
}
export function updateCorpses(dt) {
  for (let i=G.corpses.length-1;i>=0;i--) {
    const c=G.corpses[i];
    if (c.heldPhys||c.frozen) continue;
    c.t+=dt;
    // падение тела: пружина к конечной позе лёжа + демпфирование (перелёт и отскок)
    c.ax+=((c.tipX-c.mesh.rotation.x)*14-c.ax*3.4)*dt;
    c.az+=((c.tipZ-c.mesh.rotation.z)*14-c.az*3.4)*dt;
    c.mesh.rotation.x+=c.ax*dt; c.mesh.rotation.z+=c.az*dt;
    // вертикаль: гравитация и отскок от пола
    c.vy-=22*dt;
    c.mesh.position.y+=c.vy*dt;
    c.mesh.position.x+=c.vx*dt; c.mesh.position.z+=c.vz*dt;
    const grounded=c.mesh.position.y<=c.floorY;
    if (!grounded) { c.vx*=Math.exp(-0.4*dt); c.vz*=Math.exp(-0.4*dt); }
    else {
      c.mesh.position.y=c.floorY;
      c.vx*=Math.exp(-5*dt); c.vz*=Math.exp(-5*dt);
      if (Math.abs(c.vy)>1.4) { c.vy*=-0.3; c.ax*=0.55; c.az*=0.55; if (c.joints) for (const j of c.joints) j.vel+=rnd(3,-3)*0.5; }
      else c.vy=0;
    }
    // суставы: пружины к расслабленным позам (конечности обвисают и болтаются)
    if (c.joints) for (const j of c.joints) {
      j.vel+=((j.target-j.obj.rotation[j.axis])*j.k-j.vel*j.c)*dt;
      j.obj.rotation[j.axis]+=j.vel*dt;
    }
    if (c.t>3.2) c.mesh.position.y-=dt*0.5;
    if (c.t>5 || G.corpses.length>30) { G.scene.remove(c.mesh); G.corpses.splice(i,1); }
  }
}
