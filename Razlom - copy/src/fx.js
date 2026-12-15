import { THREE, G, V, rnd, clamp } from './core.js';
const MAX=1400, parts=[], dummy=new THREE.Object3D(), col=new THREE.Color();
let inst, tracers=[], lights=[], snow=null;
export function initFx(scene) {
  inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1), new THREE.MeshBasicMaterial({color:0xffffff}), MAX);
  inst.frustumCulled=false; inst.count=0; inst.setColorAt(0,col.set(0xffffff));
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (inst.instanceColor) inst.instanceColor.setUsage(THREE.DynamicDrawUsage);
  scene.add(inst);
  const tg = new THREE.BoxGeometry(1,1,1);
  for (let i=0;i<70;i++) {
    const m = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
    m.visible=false; scene.add(m); tracers.push({m,life:0,max:1});
  }
  for (let i=0;i<4;i++) { const l=new THREE.PointLight(0xffa040,0,30,1.6); scene.add(l); lights.push(l); }
  const n=1600, a=new Float32Array(n*3);
  for (let i=0;i<n;i++){ a[i*3]=rnd(60,-60); a[i*3+1]=rnd(30); a[i*3+2]=rnd(60,-60); }
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(a,3));
  const sc=document.createElement('canvas'); sc.width=sc.height=64;
  const sctx=sc.getContext('2d'), grad=sctx.createRadialGradient(32,32,0,32,32,32);
  grad.addColorStop(0,'rgba(255,255,255,1)'); grad.addColorStop(0.45,'rgba(255,255,255,0.55)'); grad.addColorStop(1,'rgba(255,255,255,0)');
  sctx.fillStyle=grad; sctx.fillRect(0,0,64,64);
  const st=new THREE.CanvasTexture(sc); st.colorSpace=THREE.SRGBColorSpace;
  snow = new THREE.Points(sg, new THREE.PointsMaterial({color:0xffffff,size:0.2,map:st,transparent:true,opacity:0.9,depthWrite:false}));
  snow.frustumCulled=false; snow.visible=false; scene.add(snow);
}
export function setSnow(on){ snow.visible=on; }
export function burst(pos, color, count=10, speed=6, size=0.12, life=0.6, grav=16, up=0.4) {
  for (let i=0;i<count;i++) {
    if (parts.length>=MAX) parts.shift();
    parts.push({ p:pos.clone(), v:V(rnd(1,-1),rnd(1,-1)+up,rnd(1,-1)).multiplyScalar(speed*rnd(1,0.3)), c:color, s:size*rnd(1.4,0.6), life:life*rnd(1.2,0.6), max:life, g:grav });
  }
}
export function flash(pos, color=0xffa040, power=60) {
  const l = lights.reduce((a,b)=>a.intensity<b.intensity?a:b);
  l.position.copy(pos); l.color.set(color); l.intensity=power;
}
export function tracer(a, b, color=0xffd27a, width=0.035, life=0.07) {
  const t = tracers.find(t=>t.life<=0) || tracers[0];
  const len = a.distanceTo(b); if (len<0.01) return;
  t.m.position.copy(a).add(b).multiplyScalar(0.5); t.m.lookAt(b);
  t.m.scale.set(width,width,len); t.m.material.color.set(color); t.m.visible=true; t.life=t.max=life;
}
export function updateFx(dt, center) {
  let n=0;
  for (let i=parts.length-1;i>=0;i--) {
    const q=parts[i]; q.life-=dt;
    if (q.life<=0) { parts.splice(i,1); continue; }
    q.v.y-=q.g*dt; q.p.addScaledVector(q.v,dt);
    if (q.p.y<0.03){ q.p.y=0.03; q.v.set(0,0,0); }
  }
  for (const q of parts) {
    dummy.position.copy(q.p); dummy.scale.setScalar(q.s*clamp(q.life/q.max*1.6,0,1)); dummy.updateMatrix();
    inst.setMatrixAt(n,dummy.matrix); inst.setColorAt(n,col.set(q.c)); n++;
  }
  inst.count=n; inst.instanceMatrix.needsUpdate=true; if (inst.instanceColor) inst.instanceColor.needsUpdate=true;
  for (const t of tracers) if (t.life>0) { t.life-=dt; t.m.material.opacity=Math.max(0,t.life/t.max); if (t.life<=0) t.m.visible=false; }
  for (const l of lights) l.intensity = Math.max(0, l.intensity - dt*(240 + l.intensity*2.5));
  if (snow.visible) {
    const a=snow.geometry.attributes.position.array;
    for (let i=0;i<a.length;i+=3){ a[i+1]-=dt*3; a[i]+=dt*1.2; if (a[i+1]<0){a[i+1]=30;a[i]-=36;} if(a[i]>60)a[i]-=120; }
    snow.position.set(center.x,0,center.z); snow.geometry.attributes.position.needsUpdate=true;
  }
}
