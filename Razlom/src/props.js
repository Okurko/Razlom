import { THREE, G, V, rnd, clamp, box, waveCloth } from './core.js';
import { moveBody } from './physics.js';
import { burst } from './fx.js';
import { sfx } from './audio.js';
import { propModel } from './models.js';
export const PROPS = {
  crate:  { name:'Ящик',           w:1.3, h:1.3, d:1.3, mass:1,   hp:40 },
  barrel: { name:'Взрывная бочка', w:0.9, h:1.35,d:0.9, mass:1.2, hp:25, explosive:true },
  wall:   { name:'Бетонная стена', w:5,   h:3.2, d:0.6, mass:0,   hp:600 },
  barricade:{ name:'Баррикада',    w:3.4, h:1.2, d:0.8, mass:6,   hp:220 },
  floor:  { name:'Платформа',      w:5,   h:0.4, d:5,   mass:0,   hp:500 },
  pillar: { name:'Столб',          w:0.9, h:5,   d:0.9, mass:0,   hp:400 },
  ramp:   { name:'Рампа',          w:4,   h:2,   d:6,   mass:0,   hp:500, ramp:true },
  trampoline:{ name:'Батут',       w:3,   h:0.4, d:3,   mass:0,   hp:150, bouncy:true },
  medkit: { name:'Аптечка',        w:0.7, h:0.4, d:0.5, mass:0.4, hp:20, heal:true },
  container:{ name:'Контейнер',    w:6,   h:2.6, d:2.5, mass:0,   hp:900 },
  tires:  { name:'Покрышки',       w:1.3, h:1.1, d:1.3, mass:0.8, hp:60 },
  gas:    { name:'Газовый баллон', w:0.6, h:1.6, d:0.6, mass:1.4, hp:30, explosive:true, blast:11, dmg:260 },
  tree:   { name:'Дерево',         w:1.1, h:9,   d:1.1, mass:0,   hp:300 },
  lamp:   { name:'Фонарь',         w:0.5, h:3.5, d:0.5, mass:0,   hp:80, lamp:true },
  flag_free:{ name:'Флаг вольных', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_corps:{ name:'Флаг корпуса', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_swarm:{ name:'Флаг роя',     w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_pirate:{ name:'Пиратский флаг', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_gold:{ name:'Золотой флаг',  w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_check:{ name:'Флаг финиша',  w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_rainbow:{ name:'Радужный флаг', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_russia:{ name:'Флаг России',  w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_usa:   { name:'Флаг США',     w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_germany:{ name:'Флаг Германии', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_france:{ name:'Флаг Франции', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_italy: { name:'Флаг Италии',  w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_uk:    { name:'Флаг Британии', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_japan: { name:'Флаг Японии',  w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_canada:{ name:'Флаг Канады',  w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_brazil:{ name:'Флаг Бразилии', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_china: { name:'Флаг Китая',   w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_turkey:{ name:'Флаг Турции',  w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_spain: { name:'Флаг Испании', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_india: { name:'Флаг Индии',   w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  flag_ukraine:{ name:'Флаг Украины', w:0.24, h:3.4, d:0.24, mass:0, hp:60, flag:true },
  ball:   { name:'Мяч',     w:0.75, h:0.75, d:0.75, mass:0.6, hp:30, ball:true },
  pin:    { name:'Кегля',   w:0.55, h:1.1,  d:0.55, mass:0.5, hp:15 },
  target: { name:'Мишень',  w:1.4,  h:1.9,  d:0.5,  mass:0,   hp:9999, target:true },
  duck:   { name:'Уточка',  w:0.6,  h:0.75, d:0.7,  mass:0.4, hp:20 }
};
function model(type, def) {
  const g=propModel(type,def);
  if (def.lamp) { const l=new THREE.PointLight(0xffd28a,G.opt.night?36:14,24,1.6); l.position.y=def.h-0.2; g.add(l); }
  return g;
}
export function addProp(type, pos, rot=0, frozen=false) {
  const def=PROPS[type]; if (!def) return null;
  if (G.props.length>=250) removeProp(G.props[0]);
  rot=((rot%4)+4)%4;
  const mesh=model(type,def); mesh.position.copy(pos); mesh.rotation.y=rot*Math.PI/2; G.scene.add(mesh);
  // лампы дорогие: держим не больше восьми источников света
  if (def.lamp && G.props.filter(p=>p.def.lamp).length>=8) mesh.children.filter(c=>c.isPointLight).forEach(l=>mesh.remove(l));
  const p={ type, def, mesh, netId:'e'+(++G.netSeq), isProp:true, team:'neutral', pos:pos.clone(), vel:V(), rot, frozen,
    hw:(rot%2?def.d:def.w)/2, hd:(rot%2?def.w:def.d)/2, h:def.ramp?0.01:def.h, mass:def.mass, hp:def.hp, maxHp:def.hp,
    soft:!!def.ramp||!!def.heal, onGround:false, asleep:false };
  if (def.ramp) { p.ramp={ pos:p.pos, yaw:rot*Math.PI/2, w:def.w, len:def.d, height:def.h }; G.ramps.push(p.ramp); }
  if (def.flag) { const cm=mesh.getObjectByName('cloth'); if (cm) { cm.geometry=cm.geometry.clone(); p.cloth=cm; } }
  G.props.push(p);
  return p;
}
export function removeProp(p, fx=false) {
  const i=G.props.indexOf(p); if (i<0) return;
  G.props.splice(i,1); G.scene.remove(p.mesh); p.dead=true;
  if(p.cloth)p.cloth.geometry.dispose();
  if (p.ramp) G.ramps.splice(G.ramps.indexOf(p.ramp),1);
  if (fx) burst(p.pos.clone().add(V(0,p.def.h/2,0)), p.type==='crate'?0xa57a45:0x8d969c, 24, 6, 0.2, 0.8);
  for (const q of G.props) q.asleep=false;
}
export function updateProps(dt, hooks) {
  for (let i=G.props.length-1;i>=0;i--) {
    const p=G.props[i]; if (!p) continue;
    if (p.mass>0 && !p.remote && !p.frozen && !p.held) {
      p.vel.y-=(G.lightGravity?5:22)*dt;
      const speed=p.vel.length();
      const bx=p.vel.x, by=p.vel.y, bz=p.vel.z;
      if (speed>9) hooks.impact(p,speed);
      if (p.dead) continue;
      moveBody(p,dt,0);
      if((p.def.ball||p.rubber)&&p.onGround&&by<-3){p.vel.y=-by*(p.rubber?.72:.55);if(p.rubber&&by<-11)sfx('squeak',p.pos.distanceTo(G.player.pos)+20)}
      if (speed>14 && (p.onGround && by<-12)) sfx('thud', p.pos.distanceTo(G.player.pos));
      if (p.def.explosive && by<-17 && p.onGround) { hooks.destroy(p); continue; }
      const f=p.onGround?Math.exp(-6*dt):Math.exp(-0.2*dt);
      p.vel.x*=f; p.vel.z*=f;
      if (p.thrown && p.vel.lengthSq()<9) p.thrown=false;
    }
    p.mesh.position.copy(p.pos);
    if (p.cloth) waveCloth(p.cloth,G.time,1);
    if (p.def.ball) {
      const hs=Math.hypot(p.vel.x,p.vel.z);
      if (p.onGround && hs>0.3) p.mesh.rotateOnWorldAxis(V(p.vel.z/hs,0,-p.vel.x/hs), hs*dt/0.36);
    }
    if (p.def.target) {
      const down=p.hp<p.maxHp;
      if (down) p.downT=(p.downT||0)+dt; else p.downT=0;
      if (p.downT>4) { p.hp=p.maxHp; p.downT=0; }
      const tgt=p.hp<p.maxHp?-1.35:0;
      p.mesh.rotation.x+=(tgt-p.mesh.rotation.x)*Math.min(1,dt*7);
    }
    if (p.def.bouncy) {
      for (const b of [G.player, ...G.ents.filter(e=>e.kind==='npc'), ...G.props.filter(q=>q.mass>0)]) {
        if (b!==p && Math.abs(b.pos.x-p.pos.x)<p.hw && Math.abs(b.pos.z-p.pos.z)<p.hd && b.pos.y<=p.pos.y+p.h+0.05 && b.pos.y>p.pos.y && b.vel.y<=0.1) {
          b.vel.y=19; b.onGround=false; b.asleep=false; sfx('bounce', p.pos.distanceTo(G.player.pos));
        }
      }
    }
    const pl=G.player;
    if (p.def.heal && !p.remote && !pl.dead && !p.held && !pl.vehicle && (pl.hp<100||pl.ap<100) && pl.pos.distanceTo(p.pos)<1.4) {
      pl.hp=Math.min(100,pl.hp+35); pl.ap=Math.min(100,pl.ap+20); G.stats.healed+=35; sfx('pickup'); removeProp(p);
    }
  }
}
