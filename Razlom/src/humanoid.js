import {THREE,V} from './core.js';
import {Kit,shade,joint} from './geometry.js';
const sides=[-1,1], rubber=0x202329, belt=0x393833,steel=0x899399,red=0xd73921, rx=[1.571,0,0],rz=[0,0,1.571];

// Локальная ось ствола +Z. Опорная точка — середина задней рукояти.
function longGun(k,d){
  const rocket=d.atk==='rocket',sniper=d.precise,c=sniper?0x575548:0x353f43;
  if(rocket){
    k.cyl(.077,.087,.86,0x576241,[0,.135,.064],rx)
     .cyl(.115,.089,.114,rubber,[0,.135,.50],rx)
     .cyl(.084,.125,.132,rubber,[0,.135,-.39],rx)
     .cyl(.087,.087,.012,0x0c1013,[0,.135,.559],rx);
    for(const z of [-.28,-.16,.09,.19,.34]) k.cyl(.092,.092,.022,z>0?0xce8e35:rubber,[0,.135,z],rx);
    k.box(.08,.124,.126,0x363d46,[.073,.211,.064]);
  }else{
    const len=sniper?.45:.23;
    k.box(.068,.098,.404,c,[0,.073,.072])
     .box(.051,.071,.145,rubber,[0,.074,.296])
     .box(.053,.078,.213,c,[0,.048,-.211])
     .box(.058,.121,.035,rubber,[0,.037,-.303])
     .box(.044,.148,.075,rubber,[0,-.037,.124],[-.21,0,0])
     .cyl(.016,.019,len,rubber,[0,.081,.349+len/2],rx)
     .cyl(.026,.026,sniper?.157:.051,0x191c20,[0,.081,.369+len],rx);
    for(let j=0;j<6;j++)k.trim(.059,.077,.011,0x535757,[0,.074,.23+.022*j]);
    k.box(.044,.036,.103,rubber,[0,.131,.033]).cyl(.032,.029,sniper?.26:.09,rubber,[0,.16,.047],rx)
     .cyl(.023,.023,.009,0x357581,[0,.16,sniper?.18:.095],rx);
    if(sniper) k.cyl(.044,.03,.065,rubber,[0,.16,.145],rx);
  }
  for(const z of [0,.206])k.box(.045,.126,.055,rubber,[0,0,z]);
}
const down=V(0,-1),target=V(),axis=V(),pole=V(),bend=V(),inverse=new THREE.Quaternion();
// Двухзвенная кинематика. Центр каждой ладони остаётся на своей рукояти.
export function poseRifle(arms,elbows,gun,ready,recoil,bob){
  gun.position.set(-.075,1.272+.137*ready+bob,.29-.03*recoil);
  gun.rotation.set(.31*(1-ready)-.075*recoil,.105*(1-ready),-.07*(1-ready));
  for(let i=0;i<2;i++){
    const a=arms[i],b=elbows[i];
    target.set(0,0,i*.206).applyQuaternion(gun.quaternion).add(gun.position);
    axis.subVectors(target,a.position);
    const d=Math.min(.6249,axis.length());axis.normalize();
    const u=(.321**2-.304**2+d*d)/(2*d);
    pole.set(i?.24:-.53,-1,-.1);
    pole.addScaledVector(axis,-axis.dot(pole)).normalize();
    bend.copy(axis).multiplyScalar(u).addScaledVector(pole,Math.sqrt(Math.max(0,.321**2-u*u)));
    a.quaternion.setFromUnitVectors(down,bend.normalize());
    inverse.copy(a.quaternion).invert();
    axis.subVectors(target,a.position).addScaledVector(bend,-.321).normalize().applyQuaternion(inverse);
    b.quaternion.setFromUnitVectors(down,axis);
  }
}
function helmet(k,type,d,c,infected){
  const medic=d.healer,tech=d.deploy,hood=type==='shaman',enemy=d.team==='corps',visor=d.visor||0x55deca;
  const skin=infected?shade(c,1.36):0xa17457;
  k.kind='matte';
  k.form([[-.117,0,0,.042],[-.107,.046,.051,.033],[-.072,.071,.08,.013],[-.036,.081,.091,.009],[.015,.084,.105],[.055,.083,.104,-.008],[.094,.063,.077,-.007],[.119,0,0]],skin,undefined,undefined,14);
  if(infected){
    for(const s of sides){
      k.ball(.026,0x342b2a,[s*.036,.004,.087],[1.22,.69,.55])
       .ball(.012,0xe9bc54,[s*.036,.002,.1],[1,.52,.39],true)
       .box(.055,.018,.02,skin,[s*.037,.021,.094],[0,.2*s,s*.17]);
      for(let j=0;j<3;j++)k.rod([s*(.007+.012*j),-.055,.1],[s*(.008+.012*j),-.067,.102],.004,.001,0xe8d6aa);
    }
    k.ball(.021,shade(c,.8),[0,-.026,.096],[.76,1.32,1])
     .ball(.038,0x4d2927,[0,-.066,.091],[1.2,.48,.24]);
    for(let j=0;j<4;j++)k.ball(.025+.007*j,shade(c,.6+j*.19),[-.066,.034+j*.013,.038-.035*j]);
    return;
  }
  const top=tech?0xe58b32:medic?0xe4e2cf:hood?shade(c,.56):enemy?shade(c,1.15):shade(c,.77);
  k.form([[-.015,.095,.101,-.014],[.024,.108,.124,-.008],[.065,.108,.129,-.007],
    [.106,.089,.104,-.009],[.131,.055,.066,-.008],[.138,0,0]],top,undefined,undefined,18,enemy?'paint':'cloth');
  k.ball(.101,rubber,[0,.007,.046],[1,.386,.79]);
  k.plate([[-.082,.02],[.082,.02],[.075,-.014],[.028,-.026],[0,-.013],[-.028,-.026],[-.075,-.014]],.01,enemy?0x222b37:0x374446,[0,.003,.116],undefined,'glass',.003);
  for(const s of sides){
    k.lit(.06,enemy?.008:.003,.005,visor,[s*.039,.008,.125],[0,0,.09*s]);
    k.cyl(.039,.039,.03,rubber,[s*.099,-.015,-.012],rz,10)
     .cyl(.028,.028,.034,top,[s*.102,-.015,-.012],rz,10);
    k.rod([s*.088,-.005,-.018],[s*.043,-.088,.061],.011,.009,rubber);
  }
  k.form([[-.115,0,0,.055],[-.098,.054,.064,.041],[-.06,.081,.074,.049],[-.027,.08,.067,.044],[-.016,.044,.051,.065]],enemy?shade(c,.56):belt);
  if(enemy){
    for(const s of sides)k.cyl(.028,.032,.034,rubber,[s*.045,-.067,.119],[1.68,.32*s,0],9)
      .cyl(.018,.018,.006,steel,[s*.049,-.071,.136],[1.68,.32*s,0],9);
  } else k.rod([-.114,-.019,.01],[-.053,-.064,.13],.005,.006,rubber);
  if(type==='sniper'||tech)k.ball(.13,top,[0,.044,.051],[1.08,.078,1.03]);
  if(medic||tech||d.precise||type==='elite'){
    k.box(.063,.044,.032,medic?top:rubber,[0,.073,.112]);
    if(medic)k.trim(.044,.011,.006,red,[0,.073,.13]).trim(.011,.037,.006,red,[0,.073,.13]);
    else k.lit(.041,.018,.005,tech?0xffdd88:visor,[0,.073,.13]);
  }
  if(hood)k.ball(.122,shade(c,.64),[0,.01,-.054],[1.04,1.19,1]);
}
export function human(g,type,d){
  const c=d.color,infected=d.team==='swarm',enemy=d.team==='corps',brute=type==='brute',bomber=type==='bomber',
        bulk=brute?1.33:type==='heavy'?1.15:1, dk=shade(c,.53),trim=shade(c,1.42), gear=enemy?dk:0x514e3c,
        gun=d.atk==='rifle'||d.atk==='rocket',k=new Kit();
  k.kind='cloth';
  k.form([[.84,0,0],[.89,.166,.107],[.96,.181,.12],[1.055,.168,.109],[1.138,.152,.105],[1.244,.173,.114],
    [1.373,.206,.139,.008],[1.48,.226,.126],[1.535,.176,.099,-.012],[1.582,.084,.085],[1.60,0,0]]
    .map(([y,w,a,z])=>[y,w*bulk,a*bulk,z]),c);
  k.cyl(.063,.081,.164,infected?trim:rubber,[0,1.588,.009],undefined,12);
  k.form([[.98,.186*bulk,.128],[.989,.197*bulk,.136*bulk],[1.041,.196*bulk,.134*bulk],[1.05,.181*bulk,.13]],belt);
  k.box(.081,.051,.019,steel,[0,1.016,.137*bulk]);
  if(!infected){
    k.box(.29,.339,.139,gear,[0,1.328,-.154*bulk],undefined,.043);
    k.box(.257,.165,.054,dk,[0,1.328,-.227*bulk]);
    k.cyl(.105,.132,.073,dk,[0,1.555,.016],undefined,14);
    k.plate([[-.172,-.115],[-.172,.067],[-.108,.146],[.108,.146],[.172,.067],[.172,-.115],[.11,-.148],[-.11,-.148]],
      .068,enemy?trim:dk,[0,1.349,.126*bulk],undefined,enemy?'paint':'cloth',.012);
    for(const s of sides){
      k.box(.057,.101,.27,gear,[s*.128,1.5,0],[.09,0,0]);
      k.box(.05,.065,.02,steel,[s*.133,1.433,.16*bulk]);
      k.box(.033,.038,.023,belt,[s*.133,1.432,.162*bulk]);
      k.box(.067,.116,.126,gear,[s*.184*bulk,1.034,.016]);
      if(type==='shaman'){
        k.cyl(.024,.036,.37,0xb68240,[s*.155,1.589,-.17]);
        k.ball(.036,0x62dcff,[s*.155,1.79,-.17],undefined,true);
        for(let j=0;j<5;j++)k.cyl(.046,.046,.02,0xd69e5c,[s*.155,1.57+j*.035]);
      }
    }
    for(let j=-1;j<=1;j++){
      k.box(.091,.146,.062,gear,[j*.102,1.215,.156*bulk]);
      k.box(.094,.059,.02,enemy?c:0x68644e,[j*.102,1.249,.189*bulk]);
      k.trim(.024,.109,.01,belt,[j*.102,1.206,.201*bulk]);
    }
    if(d.healer)for(const z of [.176,-.262])
      k.trim(.106,.032,.009,red,[0,1.397,z]).trim(.032,.106,.009,red,[0,1.397,z]);
    else{
      k.box(.156,.051,.013,rubber,[0,1.393,.177*bulk]);
      for(let i=-1;i<=1;i++)k.lit(.028,.014,.007,d.visor||0x49c8ae,[i*.04,1.393,.185*bulk]);
    }
    if(d.deploy)k.cyl(.054,.054,.419,0xf29537,[.149,1.35,-.172]);
    if(d.precise||type==='guard')k.rod([-.12,1.47,-.179],[-.134,1.813,-.184],.01,.005,rubber);
  }else{
    for(const s of sides)for(let j=0;j<4;j++)
      k.rod([0,1.416-j*.049,.136*bulk],[s*(.163-.009*j),1.368-j*.049,.081*bulk],.012,.019,j===2?trim:dk);
    if(brute||bomber)for(let j=-2;j<=2;j++){
      const h=1.449-.043*Math.abs(j);
      k.ball(.146,dk,[j*.091,h,-.127],[.76,1.4,1]);
      k.rod([j*.106,h+.085,-.14],[j*.146,h+.293,-.25],.055,.002,0xd3bfa2);
    }
    if(bomber)for(const x of [-.106,0,.106])k.cyl(.044,.042,.281,0xd19829,[x,1.295,.141]).lit(.043,.021,.033,0xff3617,[x,1.421,.18]);
  }
  k.into(g);
  joint(g,'head',0,1.713,infected?.064:.018,b=>helmet(b,type,d,c,infected));
  const arms=[],elbows=[];
  sides.forEach((s,i)=>{
    const hip=joint(g,'leg'+i,.104*s*bulk,.933,0,l=>{
      l.kind='cloth';
      l.form([[-.49,0,0],[-.456,.069,.073],[-.406,.079,.087],[-.351,.072,.082],[-.267,.088,.096],
        [-.166,.099,.111],[-.059,.102,.118],[.011,.094,.103],[.061,0,0]],dk);
      l.box(.067,.163,.132,gear,[s*.086,-.192,.01]).trim(.031,.047,.137,belt,[s*.111,-.15,.01]);
    });
    hip.rotation.z=s*.093;hip.rotation.y=s*.105;
    joint(hip,'knee'+i,0,-.456,0,l=>{
      l.kind='cloth';
      l.form([[-.403,.055,.066],[-.325,.063,.07],[-.284,.073,.077,-.008],[-.26,.066,.069,-.014],[-.18,.081,.087,-.017],[-.09,.072,.084,-.009],[-.026,.076,.074],[.038,.062,.068],[.059,0,0]],dk);
      l.box(.117,.144,.062,infected?c:gear,[0,-.024,.071],undefined,.026);
      l.kind='matte';
      l.cyl(.073,.065,.148,belt,[0,-.329,0],undefined,10);
      l.form([[-.469,.069,.131,.052],[-.425,.081,.144,.052],[-.386,.073,.13,.043],[-.349,.061,.081,.006],[-.311,.063,.07]],rubber);
      l.box(.152,.04,.277,0x131618,[0,-.457,.054],undefined,.017);
      for(let j=0;j<3;j++)l.trim(.107,.012,.024,0x515250,[0,-.38+j*.029,.102-j*.017]);
    });
    const sh=joint(g,'arm'+i,s*.222*bulk,1.467,.012,a=>{
      a.kind='cloth';a.form([[-.36,0,0],[-.316,.063,.058],[-.248,.058,.06],[-.2,.077,.073],[-.124,.081,.082],
       [-.049,.089,.09],[.013,.082,.082],[.07,.048,.063],[.081,0,0]].map(([y,w,z])=>[y,w*bulk,z*bulk]),c);
      if(!infected){
        a.box(.074,.148,.173,trim,[s*.061*bulk,-.044,0],[0,0,-s*.23],.033,enemy?'paint':'cloth');
        a.box(.009,.031,.09,d.healer?red:enemy?0xb43329:0x308b74,[s*.102*bulk,-.052,.002],[0,0,-s*.23]);
      }
    });
    const el=joint(sh,'elbow'+i,0,-.321,0,a=>{
      a.kind='matte';
      a.form([[-.304,0,0],[-.269,.044,.047],[-.236,.046,.047],[-.211,.055,.054],[-.131,.061,.065],[-.074,.069,.071],[.005,.059,.064],[.052,0,0]],infected?c:dk);
      a.cyl(.056,.049,.041,infected?dk:belt,[0,-.237,0],undefined,10);
      if(!infected)a.box(.099,.127,.04,gear,[0,-.103,-.054],[.14,0,0]);
      a.ball(.052,infected?trim:rubber,[0,-.303,0],[.931,1.118,1]);
      for(let j=0;j<4;j++)a.rod([s*.021,-.309,.028-j*.02],[s*.005,infected?-.414:-.354,.034-j*.019],.014,infected?.002:.009,infected?0xe1d4a3:belt);
      a.rod([-s*.029,-.284,.027],[-s*.04,-.326,.033],.022,.014,infected?trim:belt);
      if(d.atk==='zap')a.cyl(.057,.057,.015,0x63dbff,[0,-.224,0]);
    });
    arms.push(sh);elbows.push(el);
  });
  if(gun)poseRifle(arms,elbows,joint(g,'longGun',0,0,0,b=>longGun(b,d)),.65,0,0);
}
