import {G,V,THREE,clamp,hostile,rnd} from './core.js';
import {canSee,raycast} from './physics.js';
import {explode,hurt} from './combat.js';
import {burst,puff,tracer,flash} from './fx.js';
import {sfx} from './audio.js';
import {netSend} from './net.js';

const rings=[],wells=[];
const hoop=new THREE.RingGeometry(.94,1,64);
const lens=new THREE.IcosahedronGeometry(1,1);
function ring(pos,color,r,life,still=false){
  const m=new THREE.Mesh(hoop,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,depthWrite:false}));
  m.position.copy(pos);m.rotation.x=-Math.PI/2;m.scale.setScalar(still?r:.25);
  m.material.color.multiplyScalar(1.8);
  G.scene.add(m);rings.push({m,r,life,max:life,still});return m;
}
function dispose(m){G.scene.remove(m);m.material.dispose()}
export function clearPowers(){
  rings.forEach(o=>dispose(o.m));wells.forEach(o=>dispose(o.m));rings.length=wells.length=G.strikes.length=0;
  Object.assign(G,{dash:0,boost:0,charge:100,combo:0,streakTime:0,perks:{}});
}
export function dash(input){
  const p=G.player;if(G.dash>0||p.vehicle||p.dead)return;
  const dx=input.x,dz=input.z||(!dx?1:0),c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  G.push=V(dx*c-dz*s,0,-dx*s-dz*c).normalize();
  G.boost=.17;G.dash=G.perks.thruster?1.2:2.8;
  sfx('dash');burst(p.pos,0x35e0ff,16,5,.09,.3,0);
}
export function pulse(pos=G.player.pos,owner=G.player){
  if(owner===G.player){
    if(G.charge<100||G.player.dead||G.player.vehicle)return;
    G.charge=0;G.stats.pulses++;
    if(G.netRole==='guest')netSend({type:'ability',id:'nova',pos:pos.toArray()});
  }
  const r=G.perks.arc?21:14;
  const src=pos.clone().add(V(0,.9,0));
  ring(src,0x44edff,r,.48);ring(pos.clone().add(V(0,.18,0)),0x61daff,r,.72);
  flash(src,0x44deff,145);burst(src,0x35e0ff,64,23,.1,.6,0,0);sfx('nova');
  for(const e of [...G.ents,...G.props]){
    if(e.dead||(!e.isProp&&!hostile('free',e.team)))continue;
    const pt=e.pos.clone().add(V(0,e.h*.5,0)),d=pt.distanceTo(src);
    if(d>r||(!e.isProp&&!canSee(src,pt)))continue;
    tracer(src,pt,0x4eeeff,.045,.23);
    if(e.isProp&&(!e.mass||e.frozen))continue;
    if(e.kind==='npc'||e.isProp){
      if(e.def.body!=='walker'){e.vel.addScaledVector(pt.sub(src).normalize(),22);e.vel.y+=8;e.leaping=.48;e.thrown=true}
      e.slow=3;
    }
    if(!e.isProp)hurt(e,G.perks.arc?145:78,owner);
  }
}
export function vortex(pos,owner=G.player){
  if(G.netRole==='guest'&&owner===G.player)netSend({type:'ability',id:'vortex',pos:pos.toArray()});
  if(wells.length>=5)return;
  const m=new THREE.Mesh(lens,new THREE.MeshBasicMaterial({color:0x1e092d}));
  G.scene.add(m);m.position.copy(pos);m.scale.setScalar(.62);
  wells.push({m,t:2.2,owner,next:0});
  ring(pos,0xb16bff,1.5,2.2,true);
}
export function updatePowers(dt,raw){
  G.dash=Math.max(0,G.dash-raw);G.boost=Math.max(0,G.boost-raw);
  G.charge=Math.min(100,G.charge+raw*(G.perks.arc?6:3));
  if((G.streakTime-=raw)<=0)G.combo=0;
  for(let i=rings.length-1;i>=0;i--){
    const a=rings[i],k=(a.life-=dt)/a.max;
    if(k<=0){dispose(a.m);rings.splice(i,1);continue}
    if(!a.still)a.m.scale.setScalar(a.r*(1-k*k));
    a.m.material.opacity=a.still?.62+Math.sin(k*25)*.28:k;
  }
  for(let j=G.strikes.length-1;j>=0;j--){
    const a=G.strikes[j];
    if(!a.warn){a.warn=true;ring(a.dest,0xff3011,5.7,a.t,true);ring(a.dest,0xff6c20,5.7,a.t)}
    if((a.t-=dt)<=0){
      G.strikes.splice(j,1);tracer(a.dest.clone().add(V(0,90,0)),a.dest,0xff560d,.48,.32);
      explode(a.dest,5.7,a.damage,a.owner);
    }
  }
  for(let i=wells.length-1;i>=0;i--){
    const w=wells[i],p=w.m.position;
    if((w.t-=dt)<=0){
      dispose(w.m);wells.splice(i,1);ring(p,0xce66ff,9,.5);burst(p,0x8fdcff,40,19,.14,.7);
      if(G.netRole!=='guest')explode(p,7.4,190,w.owner);
      continue;
    }
    w.m.rotation.y+=dt*4;w.m.scale.setScalar(.7+.15*Math.sin(w.t*10));
    if((w.next-=dt)<0){
      w.next=.045;
      for(let j=0;j<4;j++){
        const a=w.t*8+j*1.57;
        const b=V(Math.cos(a)*2.7,Math.sin(a*2)*.9,Math.sin(a)*2.7).add(p);
        tracer(b,b.clone().lerp(p,.65).add(V(-Math.sin(a),.1,Math.cos(a))),0xb557ff,.09,.13,false);
      }
      puff(p,0x8834ff,3.1,.24,.4,0,.65,2.4);
    }
    for(const e of [...G.ents,...G.props]){
      if(e.frozen||e.held||e.remote||e.heldPhys||!(e.kind==='npc'&&e.def.body!=='walker'&&hostile('free',e.team)||e.isProp&&e.mass>0))continue;
      const d=p.clone().sub(e.pos).add(V(0,.65,0));
      if(d.lengthSq()>144||!canSee(p,e.pos.clone().add(V(0,e.h*.5,0)))&&!e.isProp)continue;
      e.vel.lerp(d.multiplyScalar(4).clampLength(0,26),1-Math.exp(-dt*13));e.leaping=.24;e.slow=1.3;e.asleep=false;
    }
  }
  for(const e of [...G.ents]){
    if(e.burn>0&&!e.dead){
      e.burn-=dt;
      if((e.ember=(e.ember||0)-dt)<=0){
        e.ember=.24;hurt(e,8,G.player);
        puff(e.pos.clone().add(V(0,e.h*.55,0)),0xff6617,1,.5,.8,2,.8,2.8);
      }
    }
  }
}
