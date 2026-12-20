import {G,THREE as T, V,rnd,pick,clamp,store,hostile} from './core.js';
import {points} from './sector.js';
import {addUnit} from './units.js';
import {addMachine} from './machines.js';
import {addProp} from './props.js';
import {freeSpot} from './physics.js';
import {sfx} from './audio.js';
import {hurt} from './combat.js';
import {burst,flash,tracer} from './fx.js';
import {arsenal,WEAPONS} from './weapons.js';

const $=s=>document.querySelector(s);
const skills=[
  ['power','Форсаж','+35% к урону всех твоих атак.'],
  ['siphon','Вампиризм','Каждое убийство возвращает 9 здоровья.'],
  ['arc','Сверхзаряд','Радиус импульса 21 м, урон 145. Заряд копится вдвое быстрее.'],
  ['thruster','Ускоритель','Рывок доступен каждые 1,2 секунды.'],
  ['loader','Быстрые руки','Перезарядка занимает на 44% меньше времени.'],
  ['repair','Ремкомплект','Броня восстанавливается на 4 единицы в секунду.'],
  ['squad','Подкрепление','На помощь приходят робот «Болт» и медик.'],
  ['support','Воздушная поддержка','К отряду присоединяются два ремонтных дрона.']
];
const pts=points.map(([x,z])=>V(x,0,z));
const geom=new T.RingGeometry(6.1,6.48,68), diamond=new T.OctahedronGeometry(.83),beam=new T.CylinderGeometry(.1,.18,46,10,1,true);
function marker(){
  const root=new T.Group();G.scene.add(root);
  const mat=new T.MeshBasicMaterial({color:0xff7221,side:T.DoubleSide,transparent:true,opacity:.87,depthWrite:false});
  mat.color.multiplyScalar(2);
  const ring=new T.Mesh(geom,mat);ring.rotation.x=-Math.PI/2;ring.position.y=.11;
  const gem=new T.Mesh(diamond,mat);gem.position.y=3;
  const col=new T.Mesh(beam,mat);col.position.y=24;
  root.add(ring,gem,col);
  return {root,gem,mat};
}
export function endRaid(){
  if(G.raid){G.scene.remove(G.raid.root);G.raid.mat.dispose()}
  G.raid=null;
  $('#task').hidden=$('#way').hidden=$('#choice').hidden=true;
}
function focus(i){
  const r=G.raid;
  r.stage=i;r.arrived=false;r.capture=0;r.tick=0;r.standing=false;
  r.root.visible=i!==3;r.target=i===3?r.boss.pos:pts[i===4?3:i];
  r.root.position.copy(r.target);
}
export function beginRaid(io){
  G.raid={...marker(),io,stage:0,start:G.kills,elapsed:0,boss:null};
  focus(0);
  addUnit('skiff',V(-4,3,13));addMachine('buggy','free',V(7,0,17),Math.PI);
  for(const [x,z] of [[-7,-10],[6,-16],[-25,-20],[15,-34],[30,-24],[-41,-43],[42,-50],[12,12]])addProp('barrel',V(x,.12,z));
  for(const [x,z] of [[-32,-28],[37,-28],[9,10]])addProp('medkit',V(x,.15,z));
  for(const [x,z] of [[-3,-13],[5,-18],[-8,-19]])addUnit('guard',V(x,0,z));
  io.toast('Заходи в оранжевый круг и удерживай позицию');
}
function choose(){
  const r=G.raid,box=$('#cards');
  box.replaceChildren();
  const pool=skills.filter(([id])=>!G.perks[id]);
  for(let i=1;i<=3;i++){
    const [id,name,text]=pool.splice(Math.floor(Math.random()*pool.length),1)[0];
    const b=document.createElement('button');
    b.innerHTML='<span>0'+i+'</span><b>'+name+'</b><small>'+text+'</small>';
    b.onclick=()=>{
      if($('#choice').hidden||!G.raid)return;
      G.perks[id]=true;
      const p=G.player;
      if(id==='squad'||id==='support'){
        (id==='squad'?['mech','medic']:['skiff','skiff']).forEach((k,j)=>{
          let pos=p.pos.clone().add(V(j?3:-3,.1,1));addUnit(k,freeSpot(pos,1,3,p.pos.x,p.pos.z));
        });
      }
      $('#choice').hidden=true;sfx('upgrade');r.io.resume();
      if(r.stage===2){
        const e=addUnit('archon',V(0,0,-47));
        e.maxHp=e.hp=[1950,2800,3800][G.level];r.boss=e;r.boss.target=G.player;r.boss.cd=1.6;
        focus(3);sfx('warning');
        r.io.toast('Архонт на поле боя. Рывком уходи из красных кругов!');
      }else{
        focus(r.stage+1);r.io.toast('Усиление «'+name+'» · Следуй к следующему маяку');
      }
    };
    box.append(b);
  }
  r.io.pause();$('#choice').hidden=false;
}
const packs=[
  ['guard','soldier','guard','wasp'],
  ['spitter','walker','hopper','reaper','mother'],
  ['hound','wasp','soldier','heavy','elite'],
  ['wasp','soldier','guard'],
  ['bomber','hopper','reaper','spitter']
];
function reinforce(r){
  const pool=packs[r.stage],final=r.stage>=3;
  const amount=(final?1:r.stage===1?3:2)+G.level;
  for(let i=0;i<amount;i++){
    if(G.ents.filter(o=>hostile('free',o.team)).length>=[7,10,16][G.level])break;
    const a=rnd(6.28),b=rnd(31,18),p=r.stage===3?G.player.pos:r.target;
    const pos=V(clamp(p.x+Math.sin(a)*b,-110,110),.18,clamp(p.z+Math.cos(a)*b,-110,110));
    const mob=addUnit(i===0&&r.stage===1&&!r.brood?'mother':pick(pool.slice(0,r.stage===1?4:pool.length)),freeSpot(pos,.97,3,p.x,p.z));
    mob.cd=1;mob.think=.05;
  }
  if(r.stage===1)r.brood=true;
  sfx('wave');
}
export function tickRaid(dt){
  const r=G.raid, p=G.player;if(!r||p.dead||!$('#choice').hidden||r.won)return;
  r.elapsed+=dt;
  if(G.perks.repair)p.ap=Math.min(100,p.ap+4*dt);
  if(r.stage===3){
    if(r.boss.dead){
      focus(4);r.mat.color.set(0x30ffde).multiplyScalar(2);r.io.toast('Архонт повержен. Вернись на площадку эвакуации!');
      p.hp=Math.min(100,p.hp+45);sfx('upgrade');reinforce(r);r.tick=10;
      return;
    }
    if((r.tick-=dt)<=0){r.tick=14;reinforce(r)}
    return;
  }
  const d=p.pos.distanceTo(r.target);
  if(!r.arrived&&d<14&&r.stage>0&&r.stage<3){
    r.arrived=true;
    let i=0;
    for(const o of G.ents)if(o.team==='free'&&o.kind==='npc'&&G.opt.follow&&o.pos.distanceTo(p.pos)>27){
      const a=++i*2.4;
      o.pos.copy(r.target).add(V(4*Math.sin(a),o.def.body==='drone'?3:.2,4*Math.cos(a)));o.vel.set(0,0,0);
      burst(o.pos,0x35e0ff,8,3,.1,.52);
    }
  }
  r.gem.rotation.y+=dt*2;r.gem.position.y=3+.23*Math.sin(G.time*3);
  r.standing=d<6.45&&Math.abs(p.pos.y)<3.5;
  if((d<16||r.stage===4||r.capture>0)&&(r.tick-=dt)<=0){
    reinforce(r);r.tick=r.stage===1?10:9;
  }
  if(!r.standing)return;
  r.capture+=dt/(r.stage===4?4:12);
  if(r.capture<1)return;
  burst(r.target.clone().add(V(0,2,0)),0x35e0ff,70,10,.16,1.7);flash(r.target,0x35e0ff,160);
  if(r.stage===4){
    r.won=true;G.stats.wins++;store.set('stats',G.stats);
    r.io.finish();return;
  }
  G.stats.beacons++;
  // Разряд забирает у преследователей силы и даёт время сменить позицию.
  const src=r.target.clone().add(V(0,3,0));
  for(const o of [...G.ents])if(!o.dead&&hostile('free',o.team)&&o.pos.distanceTo(src)<34){
    tracer(src,o.pos.clone().add(V(0,o.h*.6,0)),0x35e0ff,.115,.48,false);
    hurt(o,[420,245,115][G.level],{pos:src,team:'free'});
    o.slow=6;
  }
  if(G.level<2&&!G.ents.some(o=>o.type==='medic'))addUnit('medic',r.target.clone().add(V(2,.1,1)));
  if(r.stage===1&&G.level<2)addUnit('fighter',r.target.clone().add(V(-2,.1,-1)));
  p.hp=Math.min(100,p.hp+(G.level===2?45:85));p.ap=Math.min(100,p.ap+(G.level===2?55:90));
  // Отставшие союзники перегруппируются на захваченной точке.
  let idx=0;
  for(const o of G.ents)if(o.team==='free'&&o.kind==='npc'&&o.pos.distanceTo(p.pos)>18&&G.opt.follow){
    const ang=idx++*2.4;
    o.pos.copy(r.target).add(V(3.7*Math.cos(ang),o.def.body==='drone'?3:.1,3.7*Math.sin(ang)));o.vel.set(0,0,0);
    o.hp=Math.min(o.maxHp,o.hp+45);
  }
  G.charge=100;arsenal.reload=0;arsenal.ammo=WEAPONS.map(w=>w.mag);
  sfx('unlock');choose();
}
export function raidHUD(){
  const r=G.raid;if(!r)return;
  const pos=r.target.clone(),d=G.player.pos.distanceTo(pos),boss=r.stage===3,ex=r.stage===4;
  const task=$('#task'),mark=$('#way');
  task.hidden=false;
  task.children[0].textContent=boss?'АРХОНТ   /   '+Math.max(0,Math.ceil(r.boss.hp))+' ОЗ':ex?'ЭВАКУАЦИЯ':'МАЯК   0'+(r.stage+1)+'   /   03';
  task.children[1].textContent=boss?'Уничтожь Архонта':r.standing?'Удерживай зону · '+Math.ceil(Math.max(0,1-r.capture)*(ex?4:12))+' с':(ex?'Вернись на базу':'Зайди в круг')+' · '+Math.round(d)+' м';
  const bar=task.querySelector('i');bar.style.width=100*clamp(boss?r.boss.hp/r.boss.maxHp:r.capture,0,1)+'%';bar.style.background=boss?'#ff633b':'';
  mark.hidden=r.standing||d<4;
  if(mark.hidden)return;
  pos.y+=boss?10.6:5.4;
  const v=G.camera.worldToLocal(pos);
  const back=v.z>=0,sign=v.x>0?1:-1;
  v.applyMatrix4(G.camera.projectionMatrix);
  const x=back?sign*.89:clamp(v.x,-.89,.89),y=back?0:clamp(v.y,-.61,.66);
  mark.style.left=50*(1+x)+'%';mark.style.top=50*(1-y)+'%';
  mark.style.color=ex?'#65fff0':boss?'#ff5933':'#ffb158';
  mark.lastElementChild.textContent=(x<=-.89?'◀  ':'')+Math.round(d)+' м'+(x>=.89?'  ▶':'');
}
