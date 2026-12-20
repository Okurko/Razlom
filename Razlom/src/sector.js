// Северная станция. Декорации зависят от геометрии карты, а не от режима.
import {THREE as T, G,V, glow, mat, box,canvasTex} from './core.js';
export const points=[[0,-5],[-42,-30],[42,-38],[0,20]];
let fissure,shards=[],spinner=[];
export function moveSector(t){
  if(G.map!=='rift'||!fissure)return;
  fissure.material.uniforms.t.value=t;
  for(const [o,y,i] of shards){o.rotation.x=t*.14+i;o.rotation.z=t*.11+i;o.position.y=y+Math.sin(t*.8+i)*2.8}
  spinner.forEach((o,i)=>o.rotation.y=t*(i%2?-.22:.18));
}
export function sector(root,solid,ramp,geo){
  shards=[];spinner=[];
  const teal=glow(0x24e2fb),orange=glow(0xff5a12), dark=0x14232c,mid=0x344754,white=0xa1babc;
  const add=(g,m,x,y,z)=>{const obj=new T.Mesh(g,m);geo.push(g);root.add(obj);obj.position.set(x,y,z);return obj};
  const block=(x,y,z,w,h,d,c)=>box(root,w,h,d,c,x,y,z);
  // Сотни деталей, одна отрисовка на материал.
  const batch=new T.Group();root.add(batch);
  const detail=(x,y,z,w,h,d,c)=>box(batch,w,h,d,c,x,y,z);
  for(let i=0;i<30;i++){
    const a=i*2.4,x=Math.sin(a)*(155+i%4*14),z=Math.cos(a)*(155+i%4*14),h=32+(i*71%53);
    const mountain=add(new T.ConeGeometry(42+i%4*7,h,6),mat(0x476479,{flatShading:true}),x,h/2-5,z);
    mountain.rotation.z=.18;mountain.rotation.y=i;
    const cap=add(new T.ConeGeometry((42+i%4*7)*.37,h*.35,6),mat(0xb6d8e2,{flatShading:true}),x-h*.058,h*.81-5,z);
    cap.rotation.copy(mountain.rotation);
  }
  for(const side of [-1,1]){
    for(const [a,b,h] of [[76,-78,19],[95,-14,32],[87,57,14],[45,91,21],[27,-94,29]]){
      const x=a*side,z=b;
      solid(x,0,z,19,h,19,mat(mid));
      for(let j=0;j<h-4;j+=5){
        detail(x,j+2,z,19.5,1,19.5,dark);
        for(let l=-3;l<=3;l++){
          detail(x+l*2.5,j+2,z,1.6,.35,19.7,(l+j)%3?teal:mid);
          detail(x,j+2,z+l*2.5,19.7,.35,1.6,(l+j)%3?mid:orange);
        }
      }
      detail(x,h-.6,z,20,1.2,20,white);
      if(a===76||a===45){
        const dome=add(new T.IcosahedronGeometry(8,1),mat(0xbbd7e3,{flatShading:true}),x,h,z);
        dome.castShadow=true;
      }else{
        for(const d of [-1,1]){detail(x+d*5,h+5,z,.42,10,.42,dark);detail(x+d*5,h+10,z,.6,.8,.6,orange)}
      }
    }
    for(const [a,z,h] of [[14,-67,24],[61,5,13],[17,42,11]]){
      const x=a*side;
      solid(x,0,z,5,h,5,mat(dark));
      detail(x,h*.5,z,5.3,h*.84,4,white);
      detail(x,h*.56,z,2.6,h*.39,5.2,0xca531e);
      detail(x,h*.56,z,.28,h*.36,5.3,orange);
      for(const y of [1,h-3,h-1])detail(x,y,z,6.8,1,6.8,mid);
      detail(x,h+2,z,1,5,1,dark);detail(x,h+4,z,.7,1.6,.7,orange);
    }
    for(const [a,z] of [[24,-6],[50,26],[58,-57],[36,56]]){
      const x=a*side;
      solid(x,0,z,12,3,10,mat(mid));
      ramp(x,z+11,0,6,12,3,0x526b78);
      detail(x,2.72,z,12.2,.15,10.2,teal);
      detail(x,1.42,z,7,1.8,10.1,dark);
      for(let j=-2;j<=2;j++)detail(x+j*1.15,1.42,z,.38,1.38,10.23,0xe46925).rotation.z=-.4;
    }
    for(const [a,z] of [[9,6],[22,-39],[10,-25],[47,-12],[12,29],[35,13],[55,-33],[30,-55]]){
      const x=a*side;
      solid(x,0,z,5,1.25,1.8,mat(mid));
      detail(x,1.18,z,5.08,.14,1.9,0xf98931);
      for(const d of [-1,1])detail(x+d*1.85,.57,z,.33,1.15,1.87,dark);
    }
    for(let i=-16;i<=14;i++){
      detail(side*5,.013,i*5,.14,.024,4.95,0x223946);
      detail(side*4.6,.014,i*5,.15,.026,3.5,0xed7624);
      if(i%3===0)detail(side*5.45,.03,i*5,.32,.07,1.4,teal);
    }
  }
  const steelPanel=canvasTex(512,(ctx,n)=>{
    ctx.fillStyle='#324758';ctx.fillRect(0,0,n,n);
    for(let i=0;i<6;i++)for(let j=0;j<6;j++){
      const w=n/6,x=i*w,y=j*w;
      ctx.fillStyle=(j+i)%2?'#425663':'#3c515e';ctx.fillRect(x+1,y+1,w-2,w-2);
      ctx.fillStyle='#31424d';
      for(const u of [4,w-5])for(const v of [4,w-5])ctx.fillRect(x+u,y+v,2,2);
      ctx.fillStyle='#4d626d';
      for(let t=0;t<6;t++)ctx.fillRect(x+8,y+7+t*5,14,1);
      ctx.fillStyle='#566976';ctx.fillRect(x+1,y+1,w-2,.75);
    }
    ctx.globalCompositeOperation='destination-in';
    ctx.beginPath();ctx.arc(n/2,n/2,n/2-1,0,Math.PI*2);ctx.fill();
  });
  const deck=new T.MeshStandardMaterial({map:steelPanel,alphaTest:.43,roughness:.79,metalness:.18});
  for(const [i,[x,z]] of points.entries()){
    const pad=add(new T.PlaneGeometry(13.29,13.29,13,13),deck,x,.042,z);pad.rotation.x=-Math.PI/2;pad.receiveShadow=true;
    for(const r of [5.4,6.3]){const m=add(new T.RingGeometry(r-.12,r,64),i===3?teal:mat(0xe2eaeb),x,.062,z);m.rotation.x=-Math.PI/2}
    for(let j=0;j<12;j++){let a=j*Math.PI/6;detail(x+Math.sin(a)*5.86,.07,z+Math.cos(a)*5.86,.47,.04,.32,j%3?white:orange).rotation.y=a}
    for(const sign of [-1,1])for(let l=-3;l<=3;l++){
      const x1=x+sign*3.8;
      detail(x1,.068,z+l*.86,.65,.02,.14,0x758390).rotation.y=sign*.45;
    }
    const mark=canvasTex(128,(c,s)=>{c.fillStyle='#dceaf0';c.font='bold 86px sans-serif';c.textAlign='center';c.fillText(['01','02','03','H'][i],64,95)});
    const label=add(new T.PlaneGeometry(5,5),new T.MeshBasicMaterial({map:mark,transparent:true,depthWrite:false}),x,.085,z);label.rotation.x=-1.57;
  }
  for(let j=0;j<3;j++){
    const ring=add(new T.TorusGeometry(6+j*2,.13,5,48,Math.PI*1.84),j===1?teal:orange,0,6+j*4,-69);
    ring.geometry.rotateX(Math.PI/2);spinner.push(ring);
  }
  const plane=new T.PlaneGeometry(118,164);
  const fire=new T.ShaderMaterial({
    uniforms:{t:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:[
    'varying vec2 v;uniform float t;',
    'float h(float i){return fract(sin(i*35.97)*329.21);}',
    'float n(float p){return mix(h(floor(p)),h(floor(p)+1.),fract(p))-.5;}',
    'void main(){float y=v.y,x=v.x-.5-.15*y;float k=(.021+.17*y);',
    'x-=k*(n(y*10.-t*.13)+.33*n(y*38.-t*.4)+.17*n(y*80.-t*.7));',
    'float d=abs(x)/k;float a=exp(-d*1.3)+.55*exp(-d*.45);',
    'vec3 c=vec3(1.,.14,.02)*a+vec3(1.8,.91,.25)*(1.-smoothstep(.04,.25,d));',
    'gl_FragColor=vec4(c,(1.-smoothstep(.3,.49,abs(v.x-.5)))*(1.-smoothstep(.78,1.,y)));',
    '#include <colorspace_fragment>','}'].join('\n')
  });
  fissure=add(plane,fire,0,82,-76);fissure.userData.noAO=true;
  const chunks=[new T.DodecahedronGeometry(.72),new T.IcosahedronGeometry(.82,0),new T.OctahedronGeometry(.78)];
  geo.push(...chunks);
  for(let i=1;i<=60;i++){
    const y=9+i*1.13,s=.42+(i*31%13)*.2;
    const o=new T.Mesh(chunks[i%3],mat(i%6?0x202933:0xf45412,{flatShading:true}));
    o.scale.set(s,s*(.74+.11*(i%4)),s*.85);o.position.set(Math.sin(i*7.8)*(4+y*.45),y,-71+Math.sin(i*4)*8);root.add(o);
    o.rotation.y=i;shards.push([o,y,i]);
  }
  const groups=new Map();
  for(const o of batch.children){if(!groups.has(o.material))groups.set(o.material,[]);groups.get(o.material).push(o)}
  for(const [m,list] of groups){
    const set=new T.InstancedMesh(list[0].geometry,m,list.length);
    list.forEach((o,i)=>{o.updateMatrix();set.setMatrixAt(i,o.matrix)});
    set.receiveShadow=true;root.add(set);
  }
  root.remove(batch);
}
