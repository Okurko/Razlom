// Тело игрока расположено в мире. Камера может наклоняться независимо от таза.
import { G,V,clamp } from './core.js';
import { joint } from './geometry.js';
import { rampHeight } from './physics.js';
import { points } from './sector.js';

const pants=0x48574c, canvas=0x576256, edge=0x333e37, kevlar=0x222a2c,
  sole=0x17191a, leather=0x41382e, trim=0x827862, buckle=0x858b8b, stripe=0xf18c38;
const sides=[-1,1];
let root,vest,legs;
function jacket(k){
  k.kind='cloth';
  k.form([[-.081,0,0],[-.053,.149,.103],[.037,.182,.123],[.121,.156,.109,.004],
    [.19,.165,.115,.025],[.29,.187,.119,.05],[.416,.209,.13,.094],[.478,.195,.133,.106],[.51,0,0,.112]],pants);
  k.form([[.092,.159,.109],[.096,.176,.127],[.154,.175,.124],[.159,.161,.113]],kevlar);
  k.box(.095,.063,.024,buckle,[0,.126,-.125],undefined,.01,'metal');
  k.box(.059,.041,.027,kevlar,[0,.126,-.129]);
  k.trim(.026,.005,.003,stripe,[0,.14,-.143]);
  for(const s of sides){
    k.box(.027,.081,.023,canvas,[.091*s,.125,-.106],[0,-s*.41,0]);
    k.box(.066,.104,.069,edge,[.15*s,.115,-.081],[0,-s*.71,0],.012);
    k.box(.069,.034,.075,canvas,[.15*s,.156,-.083],[0,-s*.71,0]);
    k.box(.018,.015,.035,kevlar,[.167*s,.166,-.105],[0,-s*.71,0]);
    k.box(.057,.28,.045,kevlar,[s*.14,.348,-.009],[.29,-s*.27,-s*.135]);
    k.box(.038,.27,.034,canvas,[s*.14,.347,-.021],[.29,-s*.27,-s*.135]);
  }
  // Разгрузочный жилет и стяжки на подсумках.
  k.box(.306,.249,.075,edge,[0,.336,-.04],[.268,0,0],.032);
  for(const s of sides){
    k.box(.023,.086,.087,edge,[s*.114,.438,.013],[.266,0,0],.007);
    k.box(.036,.046,.049,kevlar,[s*.113,.462,-.018],[.266,0,0],.007);
    k.box(.022,.034,.014,trim,[s*.114,.466,-.04],[.266,0,0]);
    k.rod([s*.083,.427,-.058],[s*.083,.471,-.039],.002,.002,trim);
  }
  for(let j=0;j<2;j++){
    const y=.418+.031*j,z=-.058+.009*j;
    k.box(.197,.022,.009,0x27302d,[0,y,z],[.268,0,0]);
    for(let n=-2;n<=2;n++) k.box(.033,.019,.007,0x455048,[n*.039,y,z-.005],[.268,0,0]);
  }
  for(let j=-1;j<=1;j++){
    const x=j*.093;
    k.box(.09,.128,.052,kevlar,[x,.293,-.105],[.27,-j*.065,0],.012);
    k.box(.082,.115,.049,canvas,[x,.28,-.116],[.27,-j*.065,0],.012);
    k.box(.068,.072,.039,0x2e3435,[x,.364,-.093],[.27,0,0],.006);
    for(const s of sides)k.rod([x+.026*s,.32,-.133],[x-.006*s,.403,-.101],.0035,.0035,trim);
    k.box(.071,.018,.044,0x191e20,[x,.394,-.086],[.27,0,0]);
    for(const a of sides)k.trim(.005,.001,.023,trim,[x+.023*a,.406,-.082],[.27,0,0]);
    k.box(.021,.055,.012,j?edge:stripe,[x,.399,-.09],[.28,0,0]);
    for(let a=0;a<2;a++)k.box(.084,.018,.009,edge,[x,.251+.036*a,-.148+.01*a],[.27,0,0]);
  }
}
function upper(k,s){
  k.kind='cloth';
  k.form([[-.469,0,0],[-.451,.063,.065],[-.406,.077,.082],[-.378,.072,.075],
    [-.36,.083,.088],[-.339,.074,.081],[-.29,.082,.09],[-.217,.091,.107],
    [-.11,.102,.12],[0,.094,.105],[.05,.063,.08],[.063,0,0]],pants);
  // Боковой карман с клапаном, ремни и усиление колена.
  k.box(.056,.16,.129,edge,[s*.081,-.193,-.013],[0,-s*.25,0],.016);
  k.box(.06,.054,.136,canvas,[s*.084,-.137,-.013],[0,-s*.25,0],.014);
  k.box(.015,.026,.045,kevlar,[s*.109,-.127,-.019],[0,-s*.25,0]);
  for(let j=0;j<2;j++){
    k.box(.006,.19,.009,edge,[s*(.049+.009*j),-.185,-.088+.006*j],[-.116,0,-.04*s]);
    for(let n=0;n<11;n++)k.trim(.0015,.007,.002,0x96927c,[s*(.049+.009*j),-.107-.015*n,-.102+.006*j+.00185*n],[-.116,0,0]);
  }
  k.rod([s*.064,-.073,-.09],[s*.054,-.34,-.064],.002,.002,trim);
  k.form([[-.331,.08,.085],[-.33,.086,.092],[-.301,.087,.096],[-.298,.082,.09]],kevlar);
  k.box(.135,.154,.073,edge,[0,-.41,-.045],undefined,.032);
  k.box(.124,.138,.064,kevlar,[0,-.411,-.067],undefined,.029,'matte');
  k.box(.083,.105,.034,0x394144,[0,-.41,-.089],undefined,.017,'matte');
  for(let j=-1;j<=1;j++)k.box(.07,.009,.008,sole,[0,-.41+.024*j,-.106]);
  for(const a of sides)k.ball(.007,buckle,[a*.049,-.377,-.092],undefined,false,'metal');
}
function lower(k){
  k.kind='cloth';
  k.form([[-.392,0,0],[-.375,.059,.073],[-.342,.066,.068],[-.312,.056,.069],
    [-.289,.07,.073],[-.274,.064,.062],[-.243,.075,.078,.01],[-.172,.076,.09,.012],
    [-.107,.079,.084,.01],[-.061,.07,.076],[0,.071,.075],[.04,.061,.064],[.063,0,0]],pants);
  k.form([[-.121,.075,.082,.008],[-.118,.083,.09,.008],[-.091,.081,.088,.006],[-.088,.074,.078,.008]],kevlar);
  k.form([[-.322,.061,.073],[-.315,.066,.075],[-.292,.064,.068]],edge);
}
function boot(k,s){
  k.kind='matte';
  k.box(.128,.044,.304,sole,[0,.024,-.067],undefined,.022);
  k.box(.129,.021,.303,0x564d40,[0,.042,-.067],undefined,.01);
  k.box(.128,.09,.28,leather,[0,.078,-.065],[.11,0,0],.042);
  k.form([[.048,.062,.091,-.018],[.115,.064,.089,-.011],[.176,.061,.079,.004],
    [.194,.072,.083,.005],[.222,.07,.078,.005],[.224,.053,.064,.005]],leather);
  k.box(.13,.078,.115,0x292727,[0,.074,-.158],[.084,0,0],.033);
  k.box(.124,.079,.09,0x342f2b,[0,.079,.034],undefined,.02);
  k.box(.065,.048,.16,kevlar,[0,.14,-.063],[.8,0,0],.018);
  for(let i=0;i<5;i++){
    for(const a of sides){
      const x=.034*a,y=.113+i*.016,z=-.106+i*.009;
      k.ball(.005,buckle,[x,y,z],undefined,false,'metal');
      k.rod([x,y,z],[-x,y+.015,z+.007],.003,.003,trim,'matte',6);
      k.trim(.014,.029,.023,sole,[.061*a,.021,-.161+.041*i]);
    }
  }
  k.box(.02,.018,.034,trim,[s*.064,.172,-.001]);
}
export function initPlayerBody(scene){
  root=joint(scene,'playerBody',0,0,0);root.visible=false;
  vest=joint(root,'vest',0,0,0,jacket);
  legs=sides.map(s=>({s,thigh:joint(root,'thigh',0,0,0,k=>upper(k,s)),
    shin:joint(root,'shin',0,0,0,lower),foot:joint(root,'boot',0,0,0,k=>boot(k,s))}));
  root.traverse(o=>{o.castShadow=false});
}
const hip=V(),knee=V(),ankle=V(),dir=V(),bend=V(),down=V(0,-1,0);
function bone(node,from,to,len){
  dir.subVectors(to,from);node.position.copy(from);node.scale.y=dir.length()/len;
  node.quaternion.setFromUnitVectors(down,dir.normalize());
}
function groundAt(x,z,ref){
  let h=rampHeight(x,z);
  if(G.map==='rift'&&!h){
    for(const p of points)if((x-p[0])**2+(z-p[1])**2<43.8){h=.042;break}
  }
  return Math.abs(h-ref)<.26?h-ref:0;
}
let air=0,pace=0,land=0,side=0,forward=0;
export function updatePlayerBody(dt){
  const p=G.player,fly=G.opt.fly,inAir=fly||!p.onGround;
  const c=Math.cos(p.yaw),sn=Math.sin(p.yaw),speed=Math.hypot(p.vel.x,p.vel.z);
  const blend=1-Math.exp(-dt*16),stride=p.stridePhase||0;
  if(!inAir&&air>.48)land=Math.max(land,air);
  land*=Math.exp(-dt*10);
  air+=((inAir?1:0)-air)*blend;
  pace+=(clamp(speed/7,0,1)-pace)*blend;
  side+=((p.vel.x*c-p.vel.z*sn)/Math.max(7,speed)-side)*blend;
  forward+=((p.vel.x*sn+p.vel.z*c)/Math.max(7,speed)-forward)*blend;
  root.visible=!(p.dead||p.vehicle||G.opt.photo)&&p.pitch<-.15;
  if(!root.visible)return;
  root.position.copy(p.pos);root.rotation.y=p.yaw;
  const walk=pace*(1-air),sway=.018*Math.cos(stride)*walk;
  const y=.907-.034*walk-.028*Math.abs(Math.sin(stride))*walk-.082*land+.003*Math.sin(G.time*2);
  vest.position.set(sway,y,.225);vest.rotation.set(.014*walk,.054*Math.cos(stride)*walk,sway*.79);
  for(const {s,foot,thigh,shin} of legs){
    const wave=Math.cos(stride)*s, lift=Math.max(0,Math.sin(stride)*s),
      swing=-wave*(1-air),step=(speed>9?.276:.211)*swing;
    const x=s*.177+sway+step*side*.331;
    const z=-.108+.028*s+step*forward+.04*side*wave+air*(.132*s+.04);
    const wx=p.pos.x+c*x+sn*z,wz=p.pos.z+c*z-sn*x;
    const h=groundAt(wx,wz,p.pos.y);
    const slope=Math.atan2(groundAt(wx-sn*.17,wz-c*.17,p.pos.y)-h,.17);
    foot.position.set(x,h*(1-air)+.003+lift*.137*walk+air*(s<0?.166:.076),z);
    foot.rotation.set(slope*(1-air)-.32*lift*walk-.41*air,-s*.13-side*.16,0,'YXZ');
    hip.set(s*.103+sway,y,.212);ankle.set(0,.106,0).applyQuaternion(foot.quaternion).add(foot.position);
    // Два отрезка ноги и направляющая колена дают естественный сгиб при подъёме стопы.
    dir.subVectors(ankle,hip);const d=dir.length();dir.normalize();
    bend.set(s*.2,0,-1);bend.addScaledVector(dir,-bend.dot(dir)).normalize();
    const m=(.443**2-.43**2+d*d)/(2*d);
    knee.copy(hip).addScaledVector(dir,m).addScaledVector(bend,Math.sqrt(Math.max(.00018,.443**2-m*m)));
    bone(thigh,hip,knee,.443);bone(shin,knee,ankle,.43);
  }
}
