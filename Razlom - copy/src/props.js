import { THREE, G, V, rnd, clamp, box } from './core.js';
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
  lamp:   { name:'Фонарь',         w:0.5, h:3.5, d:0.5, mass:0,   hp:80, lamp:true }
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
  const p={ type, def, mesh, isProp:true, team:'neutral', pos:pos.clone(), vel:V(), rot, frozen,
    hw:(rot%2?def.d:def.w)/2, hd:(rot%2?def.w:def.d)/2, h:def.ramp?0.01:def.h, mass:def.mass, hp:def.hp, maxHp:def.hp,
    soft:!!def.ramp||!!def.heal, onGround:false, asleep:false };
  if (def.ramp) { p.ramp={ pos:p.pos, yaw:rot*Math.PI/2, w:def.w, len:def.d, height:def.h }; G.ramps.push(p.ramp); }
  G.props.push(p);
  return p;
}
export function removeProp(p, fx=false) {
  const i=G.props.indexOf(p); if (i<0) return;
  G.props.splice(i,1); G.scene.remove(p.mesh); p.dead=true;
  if (p.ramp) G.ramps.splice(G.ramps.indexOf(p.ramp),1);
  if (fx) burst(p.pos.clone().add(V(0,p.def.h/2,0)), p.type==='crate'?0xa57a45:0x8d969c, 24, 6, 0.2, 0.8);
  for (const q of G.props) q.asleep=false;
}
export function updateProps(dt, hooks) {
  for (let i=G.props.length-1;i>=0;i--) {
    const p=G.props[i]; if (!p) continue;
    if (p.mass>0 && !p.frozen && !p.held) {
      p.vel.y-=22*dt;
      const speed=p.vel.length();
      const bx=p.vel.x, by=p.vel.y, bz=p.vel.z;
      if (speed>9) hooks.impact(p,speed);
      if (p.dead) continue;
      moveBody(p,dt,0);
      if (speed>14 && (p.onGround && by<-12)) sfx('thud', p.pos.distanceTo(G.player.pos));
      if (p.def.explosive && by<-17 && p.onGround) { hooks.destroy(p); continue; }
      const f=p.onGround?Math.exp(-6*dt):Math.exp(-0.2*dt);
      p.vel.x*=f; p.vel.z*=f;
      if (p.thrown && p.vel.lengthSq()<9) p.thrown=false;
    }
    p.mesh.position.copy(p.pos);
    if (p.def.bouncy) {
      for (const b of [G.player, ...G.ents.filter(e=>e.kind==='npc'), ...G.props.filter(q=>q.mass>0)]) {
        if (b!==p && Math.abs(b.pos.x-p.pos.x)<p.hw && Math.abs(b.pos.z-p.pos.z)<p.hd && b.pos.y<=p.pos.y+p.h+0.05 && b.pos.y>p.pos.y && b.vel.y<=0.1) {
          b.vel.y=19; b.onGround=false; b.asleep=false; sfx('bounce', p.pos.distanceTo(G.player.pos));
        }
      }
    }
    const pl=G.player;
    if (p.def.heal && !p.held && !pl.vehicle && (pl.hp<100||pl.ap<100) && pl.pos.distanceTo(p.pos)<1.4) {
      pl.hp=Math.min(100,pl.hp+35); pl.ap=Math.min(100,pl.ap+20); sfx('pickup'); removeProp(p);
    }
  }
}
