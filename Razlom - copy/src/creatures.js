import {Kit,shade,joint} from './geometry.js';
const sides=[-1,1],metal=0x859397,dark=0x1f262b,bone=0xd4c591,rx=[1.571,0,0],rz=[0,0,1.571];
// Второй слой на подвижных частях: броня, силовые приводы и сегменты хитина.
export function fitCreature(g,type,d){
  const k=new Kit(),c=d.color,dk=shade(c,.48),lt=shade(c,1.48),l=d.repair?0x52ffdc:0xff742e;
  const part=name=>g.getObjectByName(name);
  if(d.body==='drone'){
    k.form([[0,0],[.05,.105],[.13,.167],[.22,.164],[.27,.136]],dark,[0,.006,.148]);
    k.cyl(.105,.105,.043,metal,[0,.188,.306],rx).ball(.078,0x296b7e,[0,.188,.337],[1,1,.56],false,'glass');
    for(let j=-2;j<=2;j++)k.trim(.046,.033,.35,dk,[j*.08,.743,-.079]);
    for(const s of sides){
      const x=s*.78;
      k.rod([s*.21,.66,-.22],[x,.59,-.31],.057,.029,metal);
      k.rod([s*.21,.48,.26],[s*.65,.59,.343],.052,.033,dark);
      k.cyl(.113,.072,.224,dark,[x,.572,0]).cyl(.06,.062,.229,metal,[x,.569,0]);
      k.rod([s*.239,.269,-.249],[s*.352,.026,-.251],.018,.021,dark);
      k.rod([s*.352,.027,-.378],[s*.352,.027,.24],.022,.022,dark);
      k.cyl(.102,.093,.043,metal,[s*.27,.24,.424],rx);
      k.lit(.038,.037,.079,l,[s*1.207,.578,0]);
      joint(g,s<0?'fanL':'fanR',x,.575,0,b=>{
        for(let i=0;i<6;i++){
          const a=i*Math.PI/3;
          b.box(.069,.018,.233,0x515f63,[.197*Math.sin(a),0,.197*Math.cos(a)],[.24,a,.078]);
        }
      });
    }
  }else if(type==='dummy'){
    k.ring(.412,.026,dark,[0,1.3,0]);
    for(const s of sides){
      k.rod([s*.255,.061,0],[0,.688,0],.026,.035,metal);
      k.cyl(.022,.022,.026,metal,[s*.348,1.3,.054],rx,6);
    }
    k.cyl(.082,.092,.184,dark,[0,.157,0]);
  }else if(type==='mech'||type==='hound'||d.body==='walker'){
    const giant=d.body==='walker',dog=type==='hound',h=new Kit();
    if(giant){
      for(const s of sides){
        k.box(.53,.89,2.28,lt,[s*1.208,7.34,-.022],[0,0,.23*s]);
        for(let i=0;i<6;i++)k.trim(.53,.14,.128,metal,[s*1.234,7.748,-.837+i*.283],[.34,0,0]);
        k.rod([0,6.01,0],[s*1.35,7.08,1.22],.23,.183,dark);
        h.box(.278,.883,.839,lt,[s*.554,0,.06],[0,0,.18*s]);
        h.cyl(.12,.12,.203,metal,[s*.35,-.35,1],rx).cyl(.079,.079,.031,dark,[s*.35,-.35,1.11],rx);
      }
      h.ring(.301,.035,metal,[0,0,.604]);
    }else if(dog){
      for(let j=0;j<6;j++) k.box(.558,.094,.07,lt,[0,1.233,-.406+j*.118]);
      k.rod([0,1,.44],[0,1.134,.735],.16,.13,dark);
      k.cyl(.076,.069,.52,dark,[0,1.402,.689],rx).cyl(.08,.08,.072,metal,[0,1.4,.911],rx);
      for(const s of sides){
        h.cyl(.075,.075,.074,metal,[s*.175,.023,.022],rz);
        h.rod([s*.085,-.083,.296],[s*.092,-.174,.353],.03,.006,bone);
        k.rod([s*.242,1.07,.357],[s*.247,1.161,-.36],.036,.032,metal);
      }
    }else{
      k.cyl(.176,.176,.161,dark,[0,1.861,.047]);
      for(const s of sides){
        k.plate([[-.16,.171],[.145,.171],[.164,-.042],[0,-.185],[-.145,-.091]],.068,lt,[s*.316,1.497,.346],[.052,s*.25,0]);
        const b=new Kit();
        b.cyl(.137,.137,.372,dark,[0,0,0],rz).cyl(.077,.077,.394,metal,[0,0,0],rz);
        for(let j=0;j<3;j++)b.box(.3,.021,.043,dark,[0,-.23-j*.065,.192]);
        b.into(part('elbow'+(s>0?1:0)));
      }
      for(let i=0;i<4;i++)k.trim(.326,.034,.043,dark,[0,1.168+i*.055,.411]);
      h.box(.405,.05,.285,c,[0,.125,.086]);
    }
    h.into(part('head'));
    for(let j=0;j<(dog||giant?4:2);j++){
      const x=j===0||j===3?-1:1,z=j%2?-1:1,b=new Kit();
      if(giant){
        b.rod([.08*x,-.236,.09*z],[x*1.51,.831,z*.964],.119,.141,metal);
        b.rod([1.34*x,1.13,.92*z],[1.61*x,-2.48,z*1.1],.292,.228,dk);
        b.rod([1.57*x,-2.11,z*1.1],[1.885*x,-6.441,z*1.32],.184,.138,metal);
        b.rod([1.57*x,-1.861,z*1.26],[1.89*x,-5.041,z*1.477],.118,.087,dark);
        b.cyl(.396,.396,.697,lt,[x*1.35,1.18,z*.9],rz,10).cyl(.22,.22,.737,metal,[x*1.35,1.18,z*.9],rz,10);
        b.cyl(.231,.349,.713,c,[1.89*x,-6.09,1.3*z]);
        for(const t of sides)b.rod([1.89*x,-6.44,z*1.32],[1.89*x+t*.57,-6.609,z*1.553],.181,.091,dark);
        b.into(part('leg'+j));
      }else{
        const width=dog?.087:.139;
        b.cyl(width,width,width*2.72,dark,[0,0,0],rz,12).cyl(width*.55,width*.55,width*2.91,metal,[0,0,0],rz,10);
        b.rod([x*width*.59,-.04,-.027],[x*width*.42,-.36,dog?z*.134:-.083],width*.34,width*.26,metal);
        b.box(width*1.58,.208,width*.71,lt,[0,-.174,dog?z*.08:.112],[dog?-.36*z:.18,0,0]);
        b.into(part('knee'+j));
      }
    }
  }else{
    const small=d.body==='bug',mother=type==='mother';
    const y=small?.49:.949;
    for(let j=0;j<5;j++){
      const r=(small?.335:.378)*(1-j*.104);
      k.ball(r,j%2?lt:c,[0,y+.122,(small?.007:-.239)-j*.138],[1,.51,.66]);
    }
    if(!small)k.rod([0,.948,.116],[0,1.099,.51],.204,.156,dk);
    const face=new Kit();
    for(const s of sides){
      face.rod([s*.108,-.024,.09],[s*.207,-.088,.182],.054,.035,dk);
      face.rod([s*.207,-.088,.182],[s*.061,-.146,.323],.038,.003,bone);
      for(let j=0;j<3;j++)face.ball(.021,0xffb445,[s*(.087-j*.029),.084,.171],undefined,true);
      if(small)face.rod([s*.079,.097,.088],[s*.244,.258,.256],.014,.003,dk);
      if(mother)k.rod([s*.228,1.16,-.29],[s*.575,1.93,-.61],.118,.008,bone);
      for(let j=0;j<4;j++)k.rod([s*.23,y+.051,-.03-j*.128],[s*.39,y+.145,-.18-j*.125],.043,.005,dk);
    }
    if(small)face.into(joint(g,'jaws',0,.46,.33));
    else face.into(part('head'));
    for(let j=0;j<4;j++){
      const x=j===0||j===3?-1:1,z=j%2?-1:1,b=new Kit();
      const bend=small?[x*.246,.071,z*.098]:[x*.351,.147,z*.151];
      const foot=small?[x*.348,-.469,z*.086]:[x*.56,-.903,z*.245];
      b.rod([0,0,0],bend,.072,.048,c).ball(.068,dk,bend);
      b.rod(bend,foot,.046,.014,lt);
      b.rod(foot,[foot[0]+x*.06,foot[1],foot[2]+.099],.023,.005,bone);
      b.into(part('leg'+j));
    }
  }
  k.into(g);
}
