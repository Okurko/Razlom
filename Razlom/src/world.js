import { THREE, G, V, rnd, box, mat, glow, canvasTex } from './core.js';
import { setSnow } from './fx.js';
export const MAPS = {
  arena:  { name:'Полигон',  sky:['#3f74b5','#c9dcea'], fog:0x9fb8cc, ground:'#6d7268', wall:0x4a5258 },
  city:   { name:'Квартал',  sky:['#4b5668','#c2a98d'], fog:0x93857a, ground:'#4a4b4e', wall:0x6a5f57 },
  ice:    { name:'Ледокол',  sky:['#6f9cc4','#eef6fb'], fog:0xcfe2ee, ground:'#d5e6f2', wall:0x55748f },
  canyon: { name:'Каньон',   sky:['#3d5f9a','#f0b27a'], fog:0xd29a72, ground:'#a86b45', wall:0x8a4f35 }
};
let root, sky, hemi, sun;
function speckle(base) {
  return canvasTex(256, (c,s)=>{
    c.fillStyle=base; c.fillRect(0,0,s,s);
    for (let i=0;i<5000;i++){ c.fillStyle=Math.random()<0.5?'rgba(0,0,0,0.09)':'rgba(255,255,255,0.07)'; const r=rnd(3,1); c.fillRect(rnd(s),rnd(s),r,r); }
    c.strokeStyle='rgba(0,0,0,0.22)'; c.lineWidth=2; c.strokeRect(0,0,s,s);
  }, 48);
}
function facade(base, night) {
  return canvasTex(256,(c,s)=>{
    c.fillStyle=base; c.fillRect(0,0,s,s);
    for (let y=14;y<s;y+=42) for (let x=12;x<s;x+=40) {
      c.fillStyle=Math.random()<0.18?'#ffd58a':'#1d2733'; c.fillRect(x,y,22,26);
      c.fillStyle='rgba(255,255,255,0.12)'; c.fillRect(x,y,22,4);
    }
  });
}
export function initWorld(scene) {
  hemi=new THREE.HemisphereLight(0xdfeaff,0x50463c,1.2); scene.add(hemi);
  sun=new THREE.DirectionalLight(0xfff0d8,2.2);
  sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-55,right:55,top:55,bottom:-55,near:1,far:260});
  sun.shadow.bias=-0.0004; sun.shadow.normalBias=0.03;
  scene.add(sun, sun.target);
  sky=new THREE.Mesh(new THREE.SphereGeometry(500,24,12), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false, fog:false,
    uniforms:{ top:{value:new THREE.Color()}, low:{value:new THREE.Color()}, stars:{value:0} },
    vertexShader:'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform vec3 top; uniform vec3 low; uniform float stars; varying vec3 p;
      void main(){ vec3 c=mix(low,top,pow(max(p.y,0.),0.6));
      float h=fract(sin(dot(floor(p*260.),vec3(12.9,78.2,37.7)))*43758.5);
      c+=stars*step(0.997,h)*max(p.y,0.); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`
  }));
  scene.add(sky);
}
export function updateWorld(center) {
  sun.position.set(center.x+40, 80, center.z+25); sun.target.position.set(center.x,0,center.z);
  sky.position.set(center.x,0,center.z);
}
export function setNight(night) {
  G.opt.night=night;
  const m=MAPS[G.map];
  sky.material.uniforms.top.value.set(night?'#050916':m.sky[0]);
  sky.material.uniforms.low.value.set(night?'#1c2741':m.sky[1]);
  sky.material.uniforms.stars.value=night?1:0;
  const fog=new THREE.Color(night?0x141c2e:m.fog);
  G.scene.fog=new THREE.FogExp2(fog, night?0.011:0.0065);
  hemi.intensity=night?0.55:1.2; sun.intensity=night?0.5:2.2;
  sun.color.set(night?0x8fb0ff:0xfff0d8);
}
function solid(x,y,z,w,h,d,material) {
  const mesh=box(root,w,h,d,material,x,y+h/2,z);
  G.solids.push({ pos:V(x,y,z), hw:w/2, hd:d/2, h });
  return mesh;
}
function ramp(x,z,yaw,w,len,height,color) {
  const g=new THREE.BufferGeometry(), a=w/2, b=len/2;
  const p=[[-a,0,b],[a,0,b],[a,height,-b],[-a,height,-b],[-a,0,-b],[a,0,-b]];
  const f=[0,1,2, 0,2,3, 4,3,2, 4,2,5, 0,3,4, 1,5,2];
  g.setAttribute('position',new THREE.Float32BufferAttribute(f.flatMap(i=>p[i]),3)); g.computeVertexNormals();
  const m=new THREE.Mesh(g, mat(color,{side:THREE.DoubleSide})); m.position.set(x,0,z); m.rotation.y=yaw; m.castShadow=m.receiveShadow=true;
  root.add(m);
  G.ramps.push({ pos:V(x,0,z), yaw, w, len, height, fixed:true });
}
export function loadMap(id) {
  const m=MAPS[id]||MAPS.arena; G.map=MAPS[id]?id:'arena';
  if (root) { G.scene.remove(root); root.traverse(o=>{ if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); }
  root=new THREE.Group(); G.scene.add(root);
  G.solids.length=0; G.ramps=G.ramps.filter(r=>!r.fixed);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600), new THREE.MeshStandardMaterial({ map:speckle(m.ground), roughness:G.map==='ice'?0.35:0.95 }));
  ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; root.add(ground);
  for (const [x,z,w,d] of [[0,-121,244,4],[0,121,244,4],[-121,0,4,244],[121,0,4,244]]) solid(x,0,z,w,9,d,mat(m.wall));
  if (G.map==='arena') {
    for (const [x,z] of [[-30,-20],[30,-20],[-30,30],[30,30]]) {
      solid(x,0,z,9,3,9,mat(0x7a8288)); ramp(x,z+9.5,0,5,10,3,0x8d949a);
      box(root,9.2,0.25,9.2,0xe6a21f,x,3.02,z);
    }
    for (let i=-2;i<=2;i++) solid(i*14,0,-55,6,1.4,1.2,mat(0x5d6469));
    solid(-70,0,0,3,14,3,mat(0x394047)); box(root,2,2,2,glow(0xffa928),-70,15,0);
    solid(70,0,0,3,14,3,mat(0x394047)); box(root,2,2,2,glow(0x37d0c0),70,15,0);
  } else if (G.map==='city') {
    const colors=['#8a7568','#6e7680','#94846a','#77615c'];
    for (let gx=-3;gx<=3;gx++) for (let gz=-3;gz<=3;gz++) {
      if (gx===0||gz===0) continue;
      const h=rnd(26,9), w=rnd(20,14), x=gx*30+(gx>0?-4:4), z=gz*30+(gz>0?-4:4);
      const t=facade(colors[(gx*7+gz*3+42)%4]); t.repeat.set(w/10,h/10);
      solid(x,0,z,w,h,w,new THREE.MeshStandardMaterial({map:t}));
      box(root,w+1,0.6,w+1,0x2f3235,x,h+0.3,z);
    }
    for (let i=-100;i<=100;i+=10) { box(root,0.3,0.02,4,0xd8d2bd,0,0.02,i); box(root,4,0.02,0.3,0xd8d2bd,i,0.02,0); }
    for (let i=-90;i<=90;i+=30) for (const sx of [-7,7]) { solid(sx,0,i+8,0.3,6,0.3,mat(0x2a2d30)); box(root,1,0.25,0.5,glow(0xffd98a),sx,6,i+8); }
  } else if (G.map==='ice') {
    solid(0,0,-70,50,6,34,mat(0x7d2f2a)); solid(0,6,-70,30,6,22,mat(0xd9dee3)); solid(0,12,-75,18,5,10,mat(0x2b4257));
    for (let x=-7;x<=7;x+=3.5) box(root,2.4,1.4,0.2,glow(0xbfe6ff),x,15,-69.9);
    solid(-10,12,-66,3,10,3,mat(0xc9402f)); solid(10,12,-66,3,10,3,mat(0xc9402f));
    ramp(-19,-45,0,8,16,6,0x66707a); ramp(19,-45,0,8,16,6,0x66707a);
    for (let i=0;i<34;i++) {
      const x=rnd(105,-105), z=rnd(105,-40), s=rnd(8,2);
      solid(x,0,z,s,s*rnd(1.3,0.4),s*rnd(1.2,0.6),mat(0xbfdcf0,{roughness:0.2,metalness:0.2}));
    }
  } else {
    for (let i=0;i<60;i++) {
      const side=i%2?1:-1, x=side*rnd(115,34), z=rnd(112,-112), s=rnd(18,6), h=rnd(22,5);
      solid(x,0,z,s,h,s*rnd(1.3,0.7),mat(i%3?0x9a5a3a:0xb87348,{roughness:1}));
      solid(x,h,z,s*0.6,h*0.3,s*0.6,mat(0xc98a5c,{roughness:1}));
    }
    for (let i=0;i<12;i++) { const s=rnd(3.5,1); solid(rnd(22,-22),0,rnd(90,-90),s,s*0.8,s,mat(0x7d4a33)); }
    ramp(0,-35,0,10,14,4,0x8a5a40);
  }
  // свободная площадка вокруг точки старта
  G.solids=G.solids.filter(s=>!(Math.abs(s.pos.x)<s.hw+4 && Math.abs(s.pos.z-20)<s.hd+4 && s.h<30));
  setSnow(G.map==='ice');
  setNight(G.opt.night);
}
