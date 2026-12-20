// Анимация от первого лица. Все позы вычисляются по доле времени перезарядки,
// чтобы ускорение, пауза и смена оружия не оставляли незавершённых движений.
import { THREE,V,clamp } from './core.js';
import { Kit,joint,template } from './geometry.js';
import { sfx } from './audio.js';
const leather=0x524b3e,black=0x191e21,pad=0x313435,seam=0xa4997a;

const S=(t,a,b)=>{const x=clamp((t-a)/(b-a),0,1);return x*x*(3-2*x)};
const wave=(t,a,b,c)=>S(t,a,b)-S(t,b,c);
const mix=(x,y,w)=>x+(y-x)*w;
const axis=V(0,1),v=V(),dst=V(),dock=V(),back=V(),inv=new THREE.Quaternion();
export function supportHand(g,rest){
  const hand=template('left-hand',root=>{
    const k=new Kit();k.kind='matte';
    k.form([[-.057,0,0,.018],[-.046,.019,.037,.012],[-.022,.024,.052,.009],
      [.021,.022,.056,.009],[.043,.02,.046,.009],[.052,.012,.029,.006],[.055,0,0,0]],leather);
    k.ball(.037,leather,[-.009,-.024,.034],[.91,1.03,1.11]);
    k.box(.016,.072,.057,pad,[-.021,.002,.008],[0,-.072,.032],.008);
    for(let j=0;j<4;j++){
      const y=.0345-j*.023;
      k.ball(.013,black,[-.02,y,-.022],[.92,.89,1.32]);
      k.trim(.003,.002,.033,seam,[-.03,y,.005],[.12,0,0]);
    }
    k.into(root);
    // Три фаланги с собственными центрами вращения для каждого пальца.
    for(let j=0;j<4;j++){
      const y=.0355-j*.0237,len=[1.02,1.07,1,.831][j];
      const finger=joint(root,'digit'+j,.004,y,-.029,b=>{
        b.rod([0,0,.003],[0,0,-.033],.012,.011,leather,'matte',9);
        b.ball(.0117,pad,[0,0,-.032],undefined,false,'matte');
      });
      const middle=joint(finger,'middle',0,0,-.032,b=>{
        b.rod([0,0,0],[0,0,-.031],.011,.0099,pad,'matte',9);
        b.ball(.0104,black,[0,0,-.031],undefined,false,'matte');
      });
      joint(middle,'tip',0,0,-.03,b=>{
        b.rod([0,0,0],[0,0,-.022],.01,.009,leather,'matte',9);
        b.ball(.0095,pad,[0,0,-.021],undefined,false,'matte');
      });
      finger.scale.setScalar(len);
    }
    const thumb=joint(root,'thumb',.016,.018,.041,b=>{
      b.rod([0,0,0],[.028,.025,.011],.021,.015,leather,'matte');
      b.ball(.016,black,[.028,.025,.011],undefined,false,'matte');
    });
    joint(thumb,'tip',.028,.025,.011,b=>{
      b.rod([0,0,0],[.036,.003,-.022],.015,.012,leather,'matte');
      b.ball(.0125,pad,[.036,.003,-.022],undefined,false,'matte');
    });
  });
  g.add(hand);hand.name='support';
  const u=hand.userData;
  u.wrist=V(-.023,-.041,.052);
  u.digits=Array.from({length:4},(_,n)=>hand.getObjectByName('digit'+n));
  u.mids=u.digits.map(o=>o.getObjectByName('middle'));
  u.tips=u.mids.map(o=>o.getObjectByName('tip'));
  u.thumb=hand.getObjectByName('thumb');
  u.thumbTip=u.thumb.getObjectByName('tip');
  u.rest=rest?V(rest[0]-rest[3]-.018,rest[1]+.023,rest[2]+.018):V(-.295,-.95,.095);
  return hand;
}
function flex(hand,grip){
  const u=hand.userData;
  for(let i=0;i<4;i++){
    const finger=u.digits[i],middle=u.mids[i];
    finger.rotation.set((1.5-i)*(.11-.1*grip),-.14-grip*(.252+i*.046),0);
    middle.rotation.y=-.23-1.008*grip;
    u.tips[i].rotation.y=-.14-.989*grip;
  }
  u.thumb.rotation.x=.63*(1-grip);
  u.thumbTip.rotation.y=.19-.62*grip;
}
// Ключевые моменты контакта озвучиваются при пересечении во времени, без setTimeout.
const feedSounds={
  2:'steel',3:'steel',4:'energy',5:'shell',6:'bow',7:'shell',8:'valve',
  10:'belt',11:'energy',12:'drum',13:'energy',14:'energy',15:'valve'
};
// У каждого механизма свой ритм. Узлы кривой — захват, уборка, посадка и взвод.
// Звуки и позы читают одну и ту же кривую, в том числе с перком «Быстрые руки».
const rhythm={
  2:[.142,.399,.63,.837], 3:[.166,.396,.675,.854],
  4:[.17,.432,.688,.832], 5:[.142,.373,.607,.811],
  7:[.149,.408,.693,.866], 8:[.169,.444,.674,.835],
  10:[.126,.407,.69,.861], 11:[.167,.45,.712,.881],
  12:[.135,.439,.704,.866], 13:[.157,.39,.644,.855],
  14:[.17,.435,.677,.84], 15:[.16,.448,.721,.873]
};
export function handlingTime(i,t){
  const r=rhythm[i];if(!r)return t;
  if(t<r[0])return t*.151/r[0];
  if(t<r[1])return mix(.151,.421,(t-r[0])/(r[1]-r[0]));
  if(t<r[2])return mix(.421,.658,(t-r[1])/(r[2]-r[1]));
  if(t<r[3])return mix(.658,.845,(t-r[2])/(r[3]-r[2]));
  return mix(.845,1,(t-r[3])/(1-r[3]));
}
export function sounds(i,a,b){
  const kind=feedSounds[i];if(!kind)return;
  a=handlingTime(i,a);b=handlingTime(i,b);
  const at=(t,name)=>{if(a<t&&b>=t)sfx(name)};
  if(i===6){at(.086,'bowPull');at(.322,'boltCatch');at(.536,'fetch');at(.79,'insert');return}
  if(i!==7){
    at(.157,'releaseCatch');
    at(.217,kind==='valve'?'pressure':kind==='energy'?'powerDown':kind==='belt'?'links':'extract');
    if(i===12)at(.29,'drum');
  }
  at(i===7?.275:.456,'fetch');
  if(i===10)at(.541,'links');
  at(.607,'guide');at(.656,'insert');
  at(.79,kind==='valve'?'pressure':kind==='drum'?'drum':'boltPull');
  at(.862,'boltCatch');
  if(kind==='energy')at(.876,'powerUp');
}
// Положение всей модели держит шахту магазина и руку в кадре.
export function displayPose(view,i,gun,t,mobile){
  const f=gun.userData.feed;if(!f||t<=0)return;
  const up=S(t,0,.19)*(1-S(t,.88,1));
  const kick=wave(t,.63,.663,.73),release=wave(t,.835,.865,.918);
  const drag=wave(t,.194,.306,.49),draw=wave(t,.436,.555,.651);
  const raise=i===6?.804:i===7?.953:.755;
  const size=mobile?1-mobile*1.55:1;
  const x=i===7?.252:i===6?.137:i===2?.095:i===15?.15:.108;
  v.set(x*size+.016*drag-.013*draw,f.lift+.016*kick-.01*drag+.006*release,
    -(i===7?.795:i===6?.689:i===2?.628:.637)-mobile*.29+.019*release);
  view.position.lerp(v,up);
  const lean=i===7?-.015:i===6?.031:.098;
  view.rotation.set(mix(view.rotation.x,lean+.067*drag-.04*draw+.051*kick-.023*release,up),
    mix(view.rotation.y,f.yaw+.046*drag-.039*draw-.085*wave(t,.68,.804,.949),up),
    mix(view.rotation.z,f.roll+.091*drag-.085*draw+.168*wave(t,.671,.81,.948),up));
  view.scale.setScalar(mix(view.scale.x,(i===2?.94:raise)*size,up));
}
function bowString(f,z){
  for(const part of f.strings){
    v.set(0,.059,z).sub(part.position);
    part.scale.y=v.length();part.quaternion.setFromUnitVectors(axis,v.normalize());
  }
}
function bow(f,glove,t,spent){
  const active=t>0,pull=S(t,.111,.327);
  const z=active?mix(-.158,.112,pull):spent?-.158:.112;
  bowString(f,z);
  const reach=S(t,.43,.638),insert=S(t,.64,.797);
  f.old.visible=!active&&!spent;
  f.fresh.visible=active&&t>.425;
  f.fresh.position.copy(f.home).addScaledVector(f.travel,1-insert).addScaledVector(back,1-reach);
  f.fresh.rotation.set(-.221*(1-insert),-.26*(1-reach),0);
  if(!active){
    glove.position.copy(glove.userData.rest);glove.rotation.x=-1.36;flex(glove,.817);return;
  }
  if(t<.425){
    const grab=S(t,.001,.115),drop=S(t,.329,.421);
    dst.set(-.044,.067,z).lerp(back,drop);
    glove.position.copy(glove.userData.rest).lerp(dst,grab);
    glove.position.x-=.073*wave(t,0,.057,.115);
    glove.rotation.x=mix(-1.36,-.61,grab);
    flex(glove,.817-.504*wave(t,0,.06,.125)-.22*S(t,.326,.409));
  }else{
    dst.copy(f.hold).applyQuaternion(f.fresh.quaternion).add(f.fresh.position);
    const home=S(t,.805,.998);
    glove.position.copy(dst).lerp(glove.userData.rest,home);glove.position.x-=.111*wave(t,.80,.87,1);
    glove.rotation.x=mix(-.99,-1.36,home);flex(glove,.87-.65*wave(t,.779,.834,.986));
  }
}
function cycle(f,i,t,kick,spent){
  const pull=(S(t,.759,.845)-S(t,.848,.89));
  const amount=t>0?(i===2&&spent?.53*(1-S(t,.759,.845))+pull:pull):i===2&&spent?.53:([2,3,13].includes(i)?Math.min(.77,kick*.834):0);
  f.bolt.position.z=f.rack*amount;
  if(i===12)f.bolt.rotation.z=-.18*pull;
  if(i===15)f.needle.rotation.z=t>0?mix(1.07,-.784,S(t,.67,.87)):spent?1.07:-.784;
}
function magazine(f,i,t,remaining,kick,glove){
  const active=t>0,spent=remaining===0;
  const {old,fresh,home,hold,angle,handle}=f;
  cycle(f,i,t,kick,spent);
  old.visible=(!active||t<.421)&&!(i===7&&(active||spent));
  fresh.visible=active&&t>=(i===7?.233:.421);
  f.live.visible=!spent;
  if(i===12){
    f.live.rotation.z=Number.isFinite(remaining)?Math.PI/3*(6-remaining):0;
    for(let n=0;n<6;n++)f.live.children[n].visible=n<remaining;
  }
  const m=fresh.visible?fresh:old;
  const out=S(t,.181,.301),down=S(t,.288,.42);
  const draw=S(t,i===7?.233:.421,.561),seat=S(t,.554,.658);
  const move=fresh.visible?1-seat:out,stow=fresh.visible?1-draw:down;
  const twist=[4,8,11,14,15].includes(i)?.68:0;
  const rotate=twist*(S(t,.143,.208)-S(t,.593,.666));
  const sideways=[4,8,11,12,14,15].includes(i);
  m.position.copy(home).addScaledVector(f.travel,move);
  if(sideways)m.position.x-=.108*wave(t,.257,.426,.608);
  m.position.addScaledVector(back,stow);
  m.rotation.set((i===2?-.23:i===3?.103:0)+stow*(fresh.visible?-.42:.6),-.36*stow,
    rotate+(i===12?(fresh.visible?-1:1)*move*1.048:0)+.32*stow);
  if(i===12&&m===old)m.rotation.z-=Math.PI/3*Math.min(1,kick*.915)*(1-S(t,0,.15));
  if(i===3)m.rotation.x+=.102*wave(t,.534,.59,.668);
  if(i===7)m.rotation.x+=.186*wave(t,.276,.476,.637);
  // Единое преобразование детали и кисти от захвата до щелчка защёлки.
  dst.copy(hold).applyQuaternion(m.quaternion).add(m.position);
  const u=glove.userData;
  if(!active){
    glove.position.copy(u.rest);glove.rotation.set(-1.36,0,0);flex(glove,.817);
    return;
  }
  const grasp=S(t,.008,.151);
  const letGo=S(t,.66,.761),release=S(t,.844,.986);
  const approach=wave(t,.008,.078,.15),shift=wave(t,.66,.71,.761),returning=wave(t,.844,.913,.997);
  if(i===7&&t<.233)dst.copy(back);
  glove.position.copy(u.rest).lerp(dst,grasp);
  glove.position.x-=(i===2?.064:.083)*approach;
  if(i!==2)glove.position.y-=.033*approach;
  const a0=i===2?-.62:-1.36;
  const turn=mix(a0,angle+m.rotation.x,grasp);
  dock.copy(handle);
  if(i===5) dock.z+=f.bolt.position.z;
  else dock.z+=f.rack*mix(i===2&&spent?.53:0,1,S(t,.759,.845));
  glove.position.lerp(dock,letGo).lerp(u.rest,release);
  glove.position.x-=shift*(i===2?.116:.083)+returning*.086;
  glove.position.z+=.045*shift;
  if(i===2)glove.position.y+=.078*(shift+returning);
  const onBolt=i===5?-1.36:i===2?.296:-.98;
  glove.rotation.set(mix(mix(turn,onBolt,letGo),a0,release),
    (m.rotation.y*grasp-.08*shift)*(1-letGo),m.rotation.z*grasp*(1-letGo)+.14*returning);
  flex(glove,clamp(.846-.624*approach-.67*shift-.58*returning+.13*wave(t,.749,.801,.87),.16,1));
}
export function supportPose(view,g,i,t,kick,remaining){
  const f=g.userData.feed;if(!f)return;
  const hand=g.userData.hands[1];
  // Точка у пояса задана в координатах камеры, за нижним краем экрана.
  inv.copy(view.quaternion).invert();
  back.set(-.192,-.834,-.385).sub(view.position).applyQuaternion(inv).divideScalar(view.scale.x);
  if(i===6)bow(f,hand,t,remaining===0);
  else magazine(f,i,t,remaining,kick,hand);
  hand.visible=i!==2||t>0;
}
