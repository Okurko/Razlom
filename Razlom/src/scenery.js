import {Kit,shade,template} from './geometry.js';
const rx=[Math.PI/2,0,0],rz=[0,0,Math.PI/2],sides=[-1,1],steel=0x838982,iron=0x42494c,dark=0x232729,gold=0xdfa332;
// Многоразовые модели по местной высоте. Форма не расходует генератор расстановки карты.
export function plant(kind,snow=false){
  return template('plant:'+kind+snow,g=>{
    const k=new Kit(); k.kind='matte';
    if(kind==='pine'){
      k.cyl(.038,.197,4.57,0x5a4837,[0,2.285,0],undefined,9);
      for(let i=0;i<7;i++){
        const y=1.09+i*.484,r=1.473-i*.179;
        k.cyl(.056,r*.747,1.26,0x23452f,[0,y+.466,0],undefined,9);
        for(let j=0;j<7;j++){
          const a=(j+.49*i)*Math.PI*2/7,x=Math.cos(a),z=Math.sin(a),len=r*(.86+Math.sin(j*27+i*4)*.118);
          const p=[x*len,y-.28+.11*Math.sin(12*a),z*len];
          const c=[0x284c36,0x386641,0x325a37,0x346447][(i+j)%4];
          k.rod([0,y+.284,0],p,r*.292,.013,c,undefined,5);
          if(snow)k.rod([0,y+.449,0],[p[0],p[1]+.057,p[2]],r*.232,.021,0xdfecee,undefined,5);
          else k.rod([x*len*.41,y+.09,z*len*.41],[p[0]-.19*z,p[1]+.155,p[2]+.19*x],r*.172,.008,shade(c,1.12),undefined,5);
        }
      }
      k.cyl(.005,.284,.946,snow?0xf6ffff:0x3b704a,[0,4.407,0],undefined,8);
    }else if(kind==='palm'){
      const trunk=y=>[.043*y*y,y,0];
      for(let i=0;i<16;i++)k.rod(trunk(i*.223),trunk((i+1)*.223),.191-i*.005,.179-i*.005,i%2?0x84684b:0x755738,undefined,9);
      for(let j=0;j<11;j++){
        const a=j*2.4,x=Math.cos(a),z=Math.sin(a),length=1.91-(j%3)*.246;
        const rib=u=>[.544+x*length*u,3.53+Math.sin(u*3)*.457-u*u*(.93-.335*(j%3)),z*length*u];
        for(let i=0;i<8;i++){
          const p=rib(i/8),q=rib((i+1)/8);
          k.rod(p,q,.028,.022,0x4d7330,undefined,5);
          for(const s of sides){
            const w=s*(.12+.188*Math.sin(i*.45));
            k.rod(p,[q[0]+w*z,q[1]-.147,q[2]-w*x],.104,.009,j%2?0x45723c:0x5c843a,undefined,4);
          }
        }
      }
      for(const s of sides)k.ball(.155,0x684528,[.545+s*.139,3.388,.09*s]);
    }else if(kind==='bare'){
      const c=0x554536;
      k.rod([0,0,0],[-.146,1.513,0],.18,.116,c).rod([-.146,1.513,0],[.05,3.32,.12],.117,.033,c);
      for(let j=0;j<7;j++){
        const x=Math.sin(j*2.4),z=Math.cos(j*2.4),y=1.239+j*.239;
        const p=[.53*x,y+.345,.54*z];
        k.rod([-.16+j*.02,y,0],p,.071,.049,c).rod(p,[.761*x,y+1.1,.883*z],.051,.014,c);
        k.rod(p,[x-.107*z,y+.631,z+.115*x],.039,.003,0x695443);
      }
    }else{
      k.cap(.222,1.673,0x345b38,[0,1.06,0]);
      for(let j=0;j<11;j++){
        const a=j*6.283/11;
        k.cap(.054,1.702,j%2?0x50864b:0x416b3b,[.181*Math.cos(a),1.046,.181*Math.sin(a)]);
      }
      for(const s of sides){
        const y=1.063+s*.153;
        k.rod([0,y,0],[.456*s,y,0],.106,.095,0x416f41);
        k.rod([.456*s,y,0],[.582*s,y+.16,0],.096,.089,0x457445);
        k.cap(.097,.41,0x4e8346,[.582*s,y+.336,0]);
        k.ball(.061,0xf28d51,[.582*s,y+.64,0]);
      }
    }
    k.into(g);
  });
}
export function pole(k){
  k.kind='metal';
  k.cyl(.046,.064,.38,iron,[0,.19,0]);
  for(const y of [.19,.35,2.321,3.311])k.cyl(.057,.057,.04,steel,[0,y,0]);
  for(const s of sides){
    k.rod([s*.047,.281,.029],[s*.047,3.352,.029],.004,.004,0xb8b093);
    k.rod([.021,2.824+s*.486,0],[.08,2.824+s*.486,0],.011,.011,gold);
  }
  k.box(.053,.123,.039,steel,[.039,.64,.009]);
}
export function finishProp(k,type,w,h,d){
  k.kind='metal';
  if(type.startsWith('flag'))return pole(k);
  switch(type){
    case 'ball':
      k.ball(.374,0xb85433,[0,.375,0],undefined,false,'matte');
      for(const r of [rx,rz,[0,1.571,0],[0,.792,0],[0,-.792,0]])k.ring(.372,.006,dark,[0,.375,0],r);break;
    case 'pin':
      k.form([[0,0],[0,.133],[.03,.153],[.154,.186],[.29,.19],[.386,.176],[.518,.132],[.633,.084],[.75,.077],[.854,.101],[.94,.119],[1.009,.109],[1.067,.07],[1.1,0]],0xf0ece0,undefined,undefined,24,'paint');
      for(const y of [.669,.741])k.cyl(.082,.085,.037,0xc23525,[0,y,0],undefined,24,'paint');
      break;
    case 'duck':
      k.form([[0,0],[.02,.194,.216],[.118,.271,.307],[.227,.296,.341],[.328,.274,.307],[.384,.191,.234,.04],[.41,.117,.121,.121],[.5,.099,.109,.146]],0xf3bb2f,undefined,undefined,22,'paint');
      k.ball(.163,0xffc83c,[0,.563,.144],[1,1.045,1.063]);
      for(const s of sides){
        k.ball(.154,0xe8aa23,[s*.24,.227,-.041],[.484,.798,1.34]);
        k.ball(.028,dark,[s*.106,.604,.269]).ball(.008,0xfaf8e6,[s*.11,.615,.294]);
      }
      k.ball(.091,0xf37726,[0,.509,.339],[1.09,.31,.836])
       .ball(.097,0xff9325,[0,.538,.331],[1.08,.289,.81]);break;
    case 'target':
      k.ring(.551,.029,iron,[0,1.301,0]);
      for(const r of [.123,.293,.481])k.ring(r,.004,dark,[0,1.3,r>.4?.041:r>.2?.056:.071]);
      for(const s of sides)k.box(.246,.083,.473,dark,[s*.616,.041,0]);
      k.trim(.978,.083,.068,steel,[0,.413,0]);break;
    case 'crate':
      for(const s of sides){
        for(let j=0;j<6;j++){
          const h=.218+.172*j,wood=j%2?0xa0794d:0xb28a5a;
          k.trim(1.048,.165,.025,wood,[0,h,s*.615],undefined,'wood');
          k.trim(.025,.165,1.048,wood,[s*.615,h,0],undefined,'wood');
        }
        for(const t of sides)for(const y of [.083,1.214]){
          k.trim(.193,.108,.021,iron,[s*.55,y,t*.649]);
          k.trim(.021,.108,.193,iron,[s*.649,y,t*.55]);
          k.cyl(.021,.021,.033,steel,[s*.491,y,t*.652],rx,7);
        }
      }
      break;
    case 'container':
      for(const s of sides){
        for(const t of sides){
          k.box(.056,2.183,1.064,0x9b3225,[s*3.002,1.307,t*.55]);
          for(const u of [.19,.903]){
            k.cyl(.028,.028,2.243,steel,[s*3.06,1.308,t*u]);
            for(const y of [.34,1.13,2.217])k.box(.094,.083,.11,iron,[s*3.063,y,t*u]);
          }
          k.box(.074,.056,.491,steel,[s*3.109,1.019,t*.61]);
          for(const y of [.485,1.274,2.097])k.box(.117,.151,.175,iron,[s*3.04,y,t*1.058]);
        }
        k.trim(.681,.355,.031,0xdacfad,[2.36,1.992,s*1.286]);
        for(let j=0;j<6;j++)k.trim(.055,.203,.036,iron,[2.13+j*.089,2.016,s*1.29]);
      }break;
    case 'tires':
      for(let j=0;j<3;j++){
        const y=.179+j*.363;
        k.form([[-.178,.329],[-.179,.51],[-.15,.586],[-.103,.621],[.111,.621],[.163,.574],[.179,.513],[.178,.321],[.139,.304],[-.164,.304],[-.178,.329]],0x232528,[0,y,0],undefined,28,'matte');
        for(let i=0;i<28;i++){
          const a=i*Math.PI/14+j*.372;
          for(const s of sides) k.trim(.091,.126,.045,dark,[.619*Math.sin(a),y+s*.063,.619*Math.cos(a)],[0,a,s*.37],'matte');
        }
      }break;
    case 'gas':
      k.cyl(.226,.235,.121,iron,[0,.061,0]);
      for(const s of sides)k.rod([s*.18,1.414,0],[s*.12,1.596,0],.019,.018,iron);
      k.cyl(.049,.037,.123,gold,[.082,1.542,0],rz,8)
       .cyl(.024,.024,.101,dark,[.115,1.542,0],rz,8);
      k.ring(.087,.014,0xbd4524,[0,1.604,0],rx);
      for(const y of [.643,1.113])k.cyl(.283,.284,.016,0x753024,[0,y,0]);break;
    case 'barrel':
      for(const y of [.043,1.312])k.cyl(.441,.441,.029,iron,[0,y,0],undefined,26);
      k.cyl(.071,.071,.036,steel,[.178,1.39,0],undefined,8).cyl(.029,.029,.031,dark,[-.217,1.357,-.123]);
      for(let j=0;j<14;j++){
        const a=j*Math.PI/7;
        k.trim(.093,.044,.009,gold,[.433*Math.sin(a),1.137,.433*Math.cos(a)],[0,a,.345]);
      }break;
    case 'lamp':
      for(let j=0;j<6;j++){
        const x=.184*Math.sin(j*Math.PI/3),z=.184*Math.cos(j*Math.PI/3);
        k.rod([x,3.251,z],[x,3.596,z],.011,.014,iron);
        k.cyl(.018,.018,.047,steel,[x,.208,z],undefined,6);
      }
      k.cyl(.212,.177,.046,iron,[0,3.255,0]).cyl(.05,.338,.147,dark,[0,3.763,0]);break;
    case 'medkit':
      for(const s of sides){
        k.box(.092,.112,.039,iron,[s*.211,.22,.254]).box(.058,.081,.018,steel,[s*.211,.221,.281]);
        for(const t of sides)k.box(.057,.084,.102,iron,[s*.333,.062,t*.166]);
      }
      for(const s of sides)k.trim(.027,.08,.036,iron,[s*.108,.249,.261]);
      k.trim(.118,.026,.026,0xca2e21,[0,.127,.252]).trim(.026,.112,.026,0xca2e21,[0,.127,.252]);
      break;
    case 'wall':
      for(let i=0;i<3;i++)for(const s of sides){
        const x=(i-1)*1.587;
        k.trim(1.322,.018,.018,iron,[x,1.751,s*.21]);
        for(const y of [.401,1.493,2.732])for(const t of sides)
          k.cyl(.028,.028,.019,iron,[x+t*.531,y,s*.214],rx,8);
      }break;
    case 'barricade':
      for(let j=0;j<4;j++){
        const n=j%2?4:5,len=w/(j%2?4.4:5);
        for(let i=0;i<n;i++)for(const s of sides){
          const x=(i-(n-1)/2)*len,zz=s*d*(1-j*.06)*.501;
          k.rod([x-len*.35,.155+j*.3,zz],[x+len*.35,.158+j*.3,zz],.009,.009,0x75623f,'cloth',5);
        }
      }break;
    case 'floor':
    case 'ramp':
      const a=type==='ramp'?Math.atan2(h,d):0;
      for(let j=0;j<12;j++) for(const s of sides){
        const z=d*((j+.5)/12-.5),y=a?h*(.5-z/d):h;
        k.trim(.21,.018,.151,j%2?gold:dark,[s*(w*.5-.329),y+.024,z],[a,.275*s,0]);
      }
      if(!a)for(const s of sides)for(let j=-4;j<=4;j++) k.trim(.273,.126,.032,dark,[j*.51,.203,s*2.5]);
      break;
    case 'pillar':
      for(const y of [.274,4.726])k.cyl(.417,.417,.111,iron,[0,y,0]);
      for(const s of sides)for(const t of sides)k.cyl(.032,.032,.039,steel,[s*.366,.264,t*.366],undefined,6);break;
    case 'trampoline':
      for(let j=0;j<32;j++){
        const a=j*Math.PI/16,x=Math.sin(a),z=Math.cos(a);
        k.rod([1.19*x,.365,1.19*z],[1.363*x,.367,1.363*z],.015,.015,steel);
        if(j%4===0)k.cyl(.093,.091,.05,dark,[1.347*x,.025,1.347*z]);
      }
      k.ring(1.192,.011,0xf5f5da,[0,.36,0],rx);break;
  }
}
