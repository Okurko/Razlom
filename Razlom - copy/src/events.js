import {G,V,clamp,rnd,pick,hostile} from './core.js';
import {freeSpot,rampHeight} from './physics.js';
import {addUnit} from './units.js';
import {addMachine} from './machines.js';
import {addProp} from './props.js';
import {sfx} from './audio.js';
import {burst,tracer} from './fx.js';

export const presets={
  clash:['Стенка на стенку','Две армии, БТР и боевые дроны.'],
  siege:['Последний рубеж','Турели против стаи и двух маток.'],
  convoy:['Стальной кулак','Танковая дуэль с пехотой.'],
  invasion:['Эскадрилья','Звено штурмовиков против дронов.']
};
export const anomalies={
  strike:['Орбитальный удар','25 секунд обстрела. Уходи из красных кругов.'],
  ducks:['Утиный дождь','Падают резиновые утки. По ним можно стрелять.'],
  orbit:['Лунная гравитация','Прыжки выше, ящики и враги взлетают вверх.'],
  rush:['Заражение','45 секунд продержись против заражённых.'],
  turbo:['Перегрузка','Мгновенная перезарядка и быстрые рывки.']
};
let event=null;
const panel=()=>document.querySelector('#anomaly');
export function stopEvent(){
  if(event){
    G.strikes=G.strikes.filter(s=>!s.orbital);
    G.lightGravity=false;G.turbo=false;panel().hidden=true;event=null;
  }
}
function ground(x,z,w=.6,h=2.2){
  const p=G.player.pos;
  x=clamp(x,-112,112);z=clamp(z,-112,112);
  const at=V(x,Math.max(G.map==='war'?1.73:.1,rampHeight(x,z)+.1),z);
  return freeSpot(at,w,h,p.x,p.z);
}
export function scenario(id,toast,remember){
  if(G.netRole==='guest'||G.raid||G.wave.on){toast('Выбери песочницу. Сценарии запускает хозяин карты');return false}
  if(anomalies[id]&&G.netRole){toast('Аномалии доступны в одиночной песочнице');return false}
  const p=G.player.pos, c=Math.cos(G.player.yaw),s=Math.sin(G.player.yaw);
  const at=(x,z,hw=.65)=>ground(p.x+c*x-s*z,p.z-s*x-c*z,hw,3);
  const items=[];
  if(presets[id]){
    for(let j=0;j<2;j++){
      const side=j?1:-1,team=j?'corps':'free';
      const lineup=({
        clash:[['fighter','fighter','sniper','medic','skiff','engineer'],['guard','guard','soldier','marksman','wasp','heavy']],
        siege:[['engineer','fighter','medic','mech'],['mother','walker','reaper','brute','spitter','bomber','reaper','hopper','mother','hopper']],
        convoy:[['fighter','skiff','sniper'],['heavy','marksman','soldier']],
        invasion:[['skiff','sniper','fighter'],['wasp','wasp','wasp','wasp','wasp','wasp','wasp']]
      })[id][j];
      lineup.forEach((type,i)=>items.push(addUnit(type,at(side*(16+i%2*3),10+i*3))));
      const vehicles=id==='convoy'?['tank','tank']:id==='siege'?(j?[]:['turret','turret']):id==='invasion'?(j?[]:['jet','jet']):['apc'];
      vehicles.forEach((type,i)=>{
        const v=at(side*12,9+i*17,2.6);if(type==='jet')v.y=19+i*9;
        items.push(addMachine(type,team,v,G.player.yaw-side*Math.PI/2));
      });
    }
    remember(items);sfx('wave');toast(presets[id][0]+' · Z — убрать отряды');return true;
  }
  stopEvent();
  if(!anomalies[id]){toast('Аномалия остановлена');return true}
  const time={strike:25,ducks:16,orbit:35,rush:45,turbo:30}[id];
  event={id,t:time,tick:0,count:0,items,toast};G.lightGravity=id==='orbit';G.turbo=id==='turbo';
  sfx('warning');toast(anomalies[id][0]);return true;
}
export function updateEvent(dt,arsenal,weapons){
  if(!event)return;
  const a=event,p=G.player.pos;
  a.t-=dt;
  if(a.t<=0){stopEvent();a.toast('Аномалия закончилась');sfx('unlock');return}
  const box=panel();box.hidden=false;
  const text=anomalies[a.id][0]+'  ·  '+Math.ceil(a.t)+' с';
  if(text!==box.textContent)box.textContent=text;
  if(G.turbo){arsenal.reload=0;arsenal.ammo[arsenal.cur]=weapons[arsenal.cur].mag;G.dash=Math.min(G.dash,.38)}
  if((a.tick-=dt)>0)return;
  a.count++;
  const near=r=>ground(p.x+rnd(r,-r),p.z+rnd(r,-r));
  if(a.id==='strike'){
    a.tick=1.25;sfx('warning',25);
    for(let j=0;j<4;j++){
      const dest=near(j?28:3);dest.y+=.12;
      G.strikes.push({dest,orbital:true,t:1.48+j*.17,damage:135,owner:null});
    }
  }else if(a.id==='ducks'){
    a.tick=.36;
    for(let i=0;i<2&&G.props.length<235;i++){
      const pt=near(12);pt.y=p.y+15;
      const o=addProp('duck',pt);o.vel.set(rnd(5,-5),rnd(2),rnd(5,-5));o.rubber=true;
    }
    if(a.count%4===1)sfx('squeak',6);
  }else if(a.id==='orbit'){
    a.tick=1.6;
    for(const o of [...G.props,...G.ents]){
      if(o.held||o.heldPhys||o.frozen||!o.onGround||o.pos.distanceTo(p)>30)continue;
      if(o.isProp&&o.mass>0||o.kind==='npc'&&hostile(o.team,'free')){
        o.vel.y=rnd(7,4);o.asleep=false;burst(o.pos,0x35e0ff,4,1,.07,.5,0);
      }
    }
  }else if(a.id==='rush'){
    a.tick=3.6;
    for(let i=0;i<5&&G.ents.length<60;i++){
      const angle=rnd(6.28),r=rnd(28,19);
      addUnit(pick(['walker','walker','hopper','reaper',a.count%3?'walker':'brute']),ground(p.x+Math.sin(angle)*r,p.z+Math.cos(angle)*r));
    }
    sfx('hatch');
  }
}
