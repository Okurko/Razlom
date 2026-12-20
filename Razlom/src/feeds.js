// Съёмные узлы оружия. Каждый магазин собран вокруг собственной точки посадки.
// +Z направлен к стрелку, −X — в сторону поддерживающей руки.
import {THREE,V} from './core.js';
import {joint} from './geometry.js';
const iron=0x48535c,graphite=0x242a31,black=0x111519,steel=0x9faeb6,brass=0xd6a153,orange=0xde692b,
      rx=[Math.PI/2,0,0],rz=[0,0,Math.PI/2],pair=[-1,1];
const config={
  // socket, extraction, local palm, wrist angle, latch contact, bolt travel, roll, yaw, lift
  2:[[0,-.201,.092],[0,-.179,.042],[-.054,-.013,.01],-.04,[-.053,.033,.032],.073,-.425,.805,.144],
  3:[[0,-.054,-.073],[0,-.123,-.021],[-.055,-.128,-.012],.16,[-.096,.026,.005],.098,-.41,.81,.064],
  4:[[-.068,.009,.079],[-.142,.018,0],[-.079,0,.004],-1.43,[-.09,.045,.163],.056,.18,.84,-.044],
  5:[[0,-.049,.027],[0,-.124,-.004],[-.068,-.128,.004],.03,[-.075,-.029,-.201],.113,-.42,.74,.064],
  6:[[0,.059,-.117],[-.146,.14,-.041],[-.029,.004,.048],-.99,null,0,.36,.8,-.082],
  7:[[.02,.05,-.391],[0,0,-.426],[-.083,-.019,.041],-1.25,[-.091,.013,.107],.069,-.16,1.025,-.046],
  8:[[0,.117,.066],[-.079,.136,.024],[-.076,.008,.014],-1.55,[-.075,.043,.165],.065,.15,.76,-.079],
  10:[[-.083,-.064,.067],[-.094,-.149,0],[-.085,-.108,0],-.35,[-.098,.059,.039],.095,-.35,.68,.054],
  11:[[0,.114,.081],[-.097,.136,0],[-.073,.003,.012],-1.18,[-.096,.028,.124],.069,.25,.89,-.071],
  12:[[0,.02,.059],[-.204,.01,.004],[-.124,.003,.028],-1.24,[-.079,.096,.022],.092,-.21,.86,-.012],
  13:[[0,-.082,-.085],[0,-.158,-.027],[-.069,-.124,0],.12,[-.128,.049,.092],.081,-.48,.68,.061],
  14:[[-.108,.006,.055],[-.185,.039,.04],[-.094,.005,.002],-1.29,[-.142,.067,.137],.048,.14,.87,-.028],
  15:[[-.137,-.012,.044],[-.146,-.041,-.014],[-.085,-.009,.014],-1.47,[-.11,.079,.136],.066,-.24,.796,-.041]
};
function clip(b,i){
  const pistol=i===2,pump=i===5,rail=i===13,w=pistol?.045:pump?.082:rail?.091:.061;
  const h=pistol?.152:rail?.209:.199, d=pistol?.057:rail?.121:pump?.111:.089;
  const mid=pistol?h*.5:-h*.5+.022;
  b.kind='paint';
  b.box(w,h,d,rail?0x345365:pistol?0x596570:0x383e42,[0,mid,0],undefined,.008);
  b.box(w*1.21,.019,d*1.087,black,[0,mid-h/2,0]);
  b.trim(w*1.23,.005,d*.783,rail?orange:0x63696d,[0,mid-h/2+.005,0]);
  for(const s of pair){
    for(let j=0;j<3;j++){
      b.box(.005,h*.58,d*.083,graphite,[s*w/2,mid-h*.043,(j-1)*d*.235],undefined,.002);
    }
    b.box(.006,.025,d*.84,black,[s*w/2,mid-h*.368,0]);
    for(let n=0;n<5;n++)b.trim(.008,.023,.003,iron,[s*w/2,mid-h*.365,d*(n-2)*.15]);
  }
  b.box(w*.95,.017,d*.92,black,[0,mid+h/2-.006,0]);
  if(!pistol)b.box(w*1.04,.011,d*1.08,graphite,[0,mid+h*.272,0]);
  if(rail){
    for(let j=0;j<5;j++)b.box(.014,.021,.064,0xd58545,[-.044,mid-.041+.022*j,.009]);
  }else if(pump){
    b.trim(.009,.108,.09,black,[-.04,mid+.006,0]);
  }else for(let j=0;j<4;j++)b.cyl(.004,.004,.004,0x171d20,[-w/2,mid-.037+j*.023,.001],rz,8);
}
function cartridge(b,i){
  const r=i===5?.015:i===2?.009:.011;
  if(i===13){
    b.lit(.009,.116,.019,0x53eaff,[-.051,-.079,-.028]);b.cyl(.019,.019,.017,brass,[0,.027,0]);return;
  }
  if(i===5)for(let j=0;j<3;j++)b.cyl(.014,.014,.078,0xc93720,[-.035,-.101+j*.033,0],rx,12);
  b.cyl(r,r,i===2?.036:.058,i===5?0xc03421:brass,[0,i===2?.155:.024,0],rx,12,'metal');
  b.cyl(r,r,.012,brass,[0,i===2?.155:.024,i===2?.019:.031],rx,12);
  b.cyl(r,.002,.018,0xc07b49,[0,i===2?.155:.024,i===2?-.023:-.036],rx,12);
}
function powerPack(b,i){
  const cryo=i===8,tesla=i===11,flame=i===15;
  const length=flame?.323:cryo?.183:tesla?.147:.144;
  const r=flame?.067:cryo?.054:tesla?.044:.049;
  const col=cryo?0x96d1de:tesla?0x4b3541:flame?0xe7a031:0x556774;
  b.cap(r,length,col,[0,0,0],rx,'paint');
  for(const s of pair){
    const z=s*length*.397;
    b.cyl(r+.006,r+.006,.019,graphite,[0,0,z],rx,20);
    b.cyl(r+.007,r+.007,.004,steel,[0,0,z+.001],rx,20,'metal');
    b.cyl(r*.606,r*.61,.039,iron,[0,0,s*(length*.5+r*.97)],rx,16);
  }
  if(tesla){
    for(let j=-7;j<=7;j++)b.ring(.047,.004,brass,[0,0,.008*j],undefined,false,'metal');
  }else{
    b.box(.014,.046,length*.555,graphite,[-r,0,0]);
    for(let n=-3;n<=3;n++)b.trim(.007,.036,.004,steel,[-r-.005,0,n*length*.063]);
  }
  b.cyl(.019,.019,.021,brass,[0,0,length*.5+r+.024],rx,12);
}
function loadModel(b,i){
  if([2,3,5,13].includes(i))clip(b,i);
  if([4,8,11,15].includes(i))powerPack(b,i);
  if(i===6){
    b.cyl(.007,.007,.44,steel,[0,0,0],rx,9,'metal').cyl(.018,.001,.05,iron,[0,0,-.243],rx,6);
    for(const a of [0,2.094,4.188])b.plate([[-.038,0],[.025,0],[.036,.018],[-.004,.015]],.002,orange,[Math.sin(a)*.005,Math.cos(a)*.005,.175],[0,-1.57,-a],undefined,.001);
    b.cyl(.01,.01,.034,orange,[0,0,.21],rx);
  }
  if(i===7){
    b.form([[-.209,.002],[-.154,.037],[-.089,.059],[-.056,.062],[.052,.062],[.093,.038],[.323,.038],[.347,.039],[.35,0]],0x536342,undefined,rx,18);
    b.cyl(.013,.031,.032,iron,[0,0,-.179],rx);
    for(const s of pair)b.cyl(.064,.064,.012,s<0?0xe7b747:iron,[0,0,.043*s],rx,18);
    for(let j=0;j<6;j++)b.cyl(.041,.041,.012,graphite,[0,0,.26+j*.013],rx,10);
  }
  if(i===10){
    b.box(.127,.176,.205,0x47513a,[0,-.076,0],undefined,.014);
    b.box(.142,.029,.215,iron,[0,-.012,0]);
    b.box(.131,.018,.208,graphite,[0,-.163,0]);
    for(let j=-2;j<=2;j++)b.box(.014,.12,.012,0x33402b,[-.063,-.089,j*.037]);
    b.trim(.018,.029,.089,0xa19368,[-.064,-.07,.021]);
    b.box(.025,.046,.041,black,[-.073,-.012,0]);
  }
  if(i===12){
    b.cyl(.074,.074,.168,graphite,[0,0,0],rx,12);
    for(let n=0;n<6;n++){
      const a=n*Math.PI/3,x=.067*Math.cos(a),y=.067*Math.sin(a);
      b.cyl(.041,.041,.176,iron,[x,y,0],rx,14);
      b.cyl(.031,.031,.183,black,[x,y,0],rx,14);
    }
    for(const z of [-.069,.065])b.ring(.105,.006,black,[0,0,z]);
    b.cyl(.019,.019,.21,steel,[0,0,0],rx);
  }
  if(i===14){
    b.ball(.074,0x482456,[0,0,0],[1.16,1,1],false,'glass');
    for(const x of [-.034,.031])b.ring(.075,.01,steel,[x,0,0],[0,1.57,0]);
    for(let j=0;j<5;j++){
      const a=j*1.257;b.rod([-.047,.076*Math.sin(a),.076*Math.cos(a)],[.047,.076*Math.sin(a),.076*Math.cos(a)],.007,.007,graphite);
    }
    b.cyl(.046,.046,.014,graphite,[-.076,0,0],rz,12);
  }
}
function charge(b,i){
  if([2,3,5,13].includes(i))cartridge(b,i);
  if(i===10){
    for(let j=0;j<7;j++){
      const x=-.024+.041*Math.sin(j*.431),y=.018+.014*j;
      b.cyl(.011,.011,.106,brass,[x,y,.028],rx,10).cyl(.011,.002,.031,0x8e573a,[x,y,-.039],rx,10);
      b.trim(.027,.027,.022,iron,[x,y,.011]);
    }
  }

  if(i===14)b.ring(.034,.008,0xd061ff,[-.086,0,0],[0,1.57,0],true);
  if([4,8,11,15].includes(i)){
    const r=i===8?.054:i===11?.046:i===15?.067:.049,l=i===15?.32:i===8?.18:.146;
    const c=i===15?0xff9d27:i===11?0x84aaff:0x49e0ff;
    for(const t of pair)b.ring(r+.001,.004,c,[0,0,l*.295*t],undefined,true);
    if(i!==11)for(let j=-2;j<=2;j++)b.lit(.004,.017,.005,c,[-r-.01,0,j*l*.063]);
  }
}
function mounts(k,g,i,p){
  if(i===6){
    k.box(.044,.013,.326,graphite,[0,.044,-.079]);
    for(const x of [-.022,.022])k.trim(.006,.015,.333,steel,[x,.05,-.076]);
    return;
  }
  if([3,5,13].includes(i)){
    const w=i===13?.117:i===5?.108:.084;
    k.box(w,.042,i===13?.145:.123,graphite,[0,p[1]+.008,p[2]]);
    k.box(w-.018,.009,i===13?.123:.101,black,[0,p[1]-.014,p[2]]);
    k.trim(w+.002,.007,.076,iron,[0,p[1],p[2]]);
  }
  if(i===7)k.ring(.071,.012,iron,[.02,.05,-.443]);
  if(i===8||i===11)k.box(.092,.031,.191,iron,[0,.068,.064]);
  if(i===4||i===15||i===14)k.cyl(.066,.066,.042,black,[p[0]+.021,p[1],p[2]],rz,12);
  if(i===12)k.rod([0,.02,-.073],[0,.02,.166],.02,.02,steel);
}
export function fitMechanism(g,i,k){
  if(!config[i])return;
  const [home,travel,hold,angle,handle,rack,roll,yaw,lift]=config[i];
  mounts(k,g,i,home);
  const old=joint(g,'feed',...home,b=>loadModel(b,i));
  const live=joint(old,'charge',0,0,0,b=>charge(b,i));
  if(i===12)for(let n=0;n<6;n++){
    const a=n*Math.PI/3;
    joint(live,'shell'+n,.067*Math.cos(a),.067*Math.sin(a),.092,b=>{
      b.cyl(.029,.029,.015,brass,[0,0,0],rx,16).cyl(.011,.011,.018,steel,[0,0,.001],rx,12);
    });
  }
  const fresh=old.clone();fresh.name='spare';fresh.visible=false;g.add(fresh);
  const f={old,fresh,live,home:V(...home),travel:V(...travel),hold:V(...hold),angle,handle:handle&&V(...handle),rack,roll,yaw,lift};
  if(i===6){
    f.strings=pair.map(x=>joint(g,'string'+x,x*.283,.057,-.176,b=>b.cyl(.003,.003,1,0xddd7ba,[0,.5,0],undefined,6,'matte')));
  }else if(i===2)f.bolt=g.userData.action;
  else if(i===5){
    f.bolt=joint(g,'pump',0,0,0,b=>{
      b.box(.104,.071,.192,0x8b522a,[0,-.035,-.229],undefined,.019,'wood');
      for(let z=-.305;z<-.15;z+=.022)b.box(.109,.074,.009,0x4d3226,[0,-.035,z]);
      for(const s of pair)b.rod([s*.033,-.027,-.185],[s*.033,-.027,.029],.007,.007,steel);
    });
    k.cyl(.019,.019,.358,iron,[0,-.036,-.178],rx);
  }else{
    const [x,y,z]=handle;
    k.box(.017,.026,rack+.06,black,[x+.034,y,z+rack*.5]);
    k.rod([x+.039,y,z+rack*.372],[0,y*.74,z+rack*.372],.014,.014,iron);
    f.bolt=joint(g,'bolt',0,0,0,b=>{
      b.rod([x-.005,y,z],[x+.05,y,z],.011,.009,steel);
      b.box(.028,.036,.043,graphite,[x+.008,y,z]);
      for(let j=0;j<3;j++)b.trim(.005,.03,.004,j===1?orange:iron,[x-.006,y,z-.011+j*.011]);
    });
  }
  if(i===15)f.needle=joint(g,'needle',0,.131,.147,b=>b.box(.004,.029,.004,0xe02d11,[0,.014,0]));
  g.userData.feed=f;
}
