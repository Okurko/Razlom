// Все модели: сглаженные детали, склеенные в одну сетку на каждый сустав (быстро даже при 90 существах).
import { THREE, canvasTex, boost } from './core.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function noiseHeightCanvas(size) {
  const c=document.createElement('canvas'); c.width=c.height=size;
  const x=c.getContext('2d',{willReadFrequently:true});
  x.fillStyle='#808080'; x.fillRect(0,0,size,size);
  for (let i=0;i<260;i++) {
    const px=Math.random()*size, py=Math.random()*size, r=6+Math.random()*36;
    x.fillStyle=Math.random()<0.5?`rgba(40,40,40,${0.05+Math.random()*0.12})`:`rgba(215,215,215,${0.05+Math.random()*0.12})`;
    x.beginPath(); x.ellipse(px,py,r,r*(0.4+Math.random()*0.6),Math.random()*3,0,7); x.fill();
  }
  for (let i=0;i<7000;i++) {
    const g=90+Math.random()*90|0;
    x.fillStyle=`rgba(${g},${g},${g},${0.12+Math.random()*0.25})`;
    x.fillRect(Math.random()*size,Math.random()*size,1+Math.random()*2,1+Math.random()*2);
  }
  return c;
}
function normalCanvasFrom(hc,strength) {
  const s=hc.width, src=hc.getContext('2d').getImageData(0,0,s,s).data, lum=new Float32Array(s*s);
  for (let i=0;i<s*s;i++) lum[i]=(src[i*4]*0.299+src[i*4+1]*0.587+src[i*4+2]*0.114)/255;
  const oc=document.createElement('canvas'); oc.width=oc.height=s;
  const octx=oc.getContext('2d'), out=octx.createImageData(s,s);
  const L=(x,y)=>lum[(((y+s)%s)*s)+((x+s)%s)];
  for (let y=0;y<s;y++) for (let x=0;x<s;x++) {
    const o=(y*s+x)*4;
    let nx=-(L(x+1,y)-L(x-1,y))*strength, ny=(L(x,y+1)-L(x,y-1))*strength, nz=1;
    const il=1/Math.hypot(nx,ny,nz);
    out.data[o]=(nx*il*0.5+0.5)*255; out.data[o+1]=(ny*il*0.5+0.5)*255; out.data[o+2]=(nz*il*0.5+0.5)*255; out.data[o+3]=255;
  }
  octx.putImageData(out,0,0);
  return oc;
}
function roughCanvasFrom(hc) {
  const s=hc.width, src=hc.getContext('2d').getImageData(0,0,s,s).data;
  const oc=document.createElement('canvas'); oc.width=oc.height=s;
  const octx=oc.getContext('2d'), out=octx.createImageData(s,s);
  for (let i=0;i<s*s;i++) {
    const lum=(src[i*4]*0.299+src[i*4+1]*0.587+src[i*4+2]*0.114)/255, g=Math.round(235-lum*55), o=i*4;
    out.data[o]=out.data[o+1]=out.data[o+2]=g; out.data[o+3]=255;
  }
  octx.putImageData(out,0,0);
  return oc;
}
const microH=noiseHeightCanvas(256);
function microTex(cv) {
  const t=new THREE.CanvasTexture(cv);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=4;
  return t;
}
const microNormal=microTex(normalCanvasFrom(microH,1.5)), microRough=microTex(roughCanvasFrom(microH));
// Сегментированные PBR-материалы: краска, мат/резина/ткань, металл, кожа, стекло — как слои материала в Blender.
const MATS={
  paint: new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.52, metalness:0.28, envMapIntensity:0.95, roughnessMap:microRough, normalMap:microNormal, normalScale:new THREE.Vector2(0.28,0.28) }),
  matte: new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1.0, metalness:0, envMapIntensity:0.45, roughnessMap:microRough, normalMap:microNormal, normalScale:new THREE.Vector2(0.5,0.5) }),
  metal: new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.4, metalness:0.9, envMapIntensity:1.15, roughnessMap:microRough, normalMap:microNormal, normalScale:new THREE.Vector2(0.22,0.22) }),
  skin:  new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.75, metalness:0, envMapIntensity:0.5, roughnessMap:microRough, normalMap:microNormal, normalScale:new THREE.Vector2(0.3,0.3) }),
  glass: new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.08, metalness:0.15, envMapIntensity:1.6 })
};
// Продольные волокна, оксидное покрытие и переплетение ткани в общих атласах.
function surface(kind){
  const n=256,cn=document.createElement('canvas');cn.width=cn.height=n;
  const cx=cn.getContext('2d'),img=cx.createImageData(n,n);
  let seed=271;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),a=x*Math.PI/128,b=y*Math.PI/128;
    const wave=Math.sin(a*3+b*2)+Math.sin(b*5+a*2)+Math.cos(a*11+b*4);
    const val=kind==='cloth'?214+8*wave+16*Math.cos(a*64)*Math.sin(b*64)+25*rand():
      kind==='wood'?208+12*wave+18*Math.sin(24*b+3*Math.sin(3*a)+Math.sin(15*b))+25*rand():
      kind==='stone'?192+7*wave+53*rand():237+2.6*wave+17*rand();
    img.data[i]=img.data[i+1]=img.data[i+2]=val;img.data[i+3]=255;
  }
  cx.putImageData(img,0,0);
  if(kind==='steel')for(let i=0;i<200;i++){
    const x=rand()*256,y=rand()*256;
    cx.strokeStyle=i%3?'#38343230':'#ffffff83';cx.lineWidth=rand()*.75;
    cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+rand()*27,y+rand()*7-3);cx.stroke()
  }
  const t=microTex(cn);t.colorSpace=THREE.SRGBColorSpace;return t;
}
const patina=surface('steel');
MATS.paint.map=MATS.metal.map=patina;MATS.metal.metalness=.68;
for(const kind of ['wood','cloth','stone']){
  const m=MATS[kind]=MATS.matte.clone();m.map=surface(kind);
  m.normalScale.setScalar(kind==='stone'?1.8:.85);m.roughness=kind==='wood'?.68:.94;
}
for(const material of Object.values(MATS))material.userData.kit=true;
const glowMat = boost(new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false }));
const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1,1,1), v = new THREE.Vector3();
export const shade = (c,k) => new THREE.Color(c).multiplyScalar(k).getHex();

export class Kit {
  constructor() { this.buckets={paint:[],matte:[],metal:[],skin:[],glass:[],cloth:[],wood:[],stone:[]}; this.glowing=[]; this.kind='paint'; }
  put(geo, color, p=[0,0,0], r=[0,0,0], glow=false, kind) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    m4.compose(v.set(...p), q.setFromEuler(e.set(...r)), one); g.applyMatrix4(m4);
    col.set(color);
    const n=g.attributes.position.count, a=new Float32Array(n*3), nn=g.attributes.normal, cr=col.r, cg=col.g, cb=col.b;
    for (let i=0;i<n;i++) {
      const ny=nn?nn.getY(i):0;
      const f=glow?1:Math.max(0.7,Math.min(1.18,0.92+0.26*ny));
      a[i*3]=cr*f; a[i*3+1]=cg*f; a[i*3+2]=cb*f;
    }
    g.setAttribute('color', new THREE.BufferAttribute(a,3));
    g.clearGroups();
    if (glow) this.glowing.push(g);
    else (this.buckets[kind||this.kind]||this.buckets.paint).push(g);
    return this;
  }
  box(w,h,d,c,p,r,rad,kind) { return this.put(new RoundedBoxGeometry(w,h,d,1,rad??Math.min(w,h,d)*0.22), c, p, r, false, kind); }
  lit(w,h,d,c,p,r) { return this.put(new THREE.BoxGeometry(w,h,d), c, p, r, true); }
  cyl(r1,r2,h,c,p,r,seg=20,kind) { return this.put(new THREE.CylinderGeometry(r1,r2,h,seg), c, p, r, false, kind); }
  ball(rad,c,p,s=[1,1,1],glow=false,kind) { const g=new THREE.SphereGeometry(rad,14,10); g.scale(...s); return this.put(g,c,p,[0,0,0],glow,kind); }
  cap(rad,len,c,p,r,kind) { return this.put(new THREE.CapsuleGeometry(rad,len,4,10), c, p, r, false, kind); }
  ring(R,t,c,p,r,glow,kind) { return this.put(new THREE.TorusGeometry(R,t,8,24), c, p, r, glow, kind); }
  prism(points, depth, c, p, r, kind) {
    const s=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
    const g=new THREE.ExtrudeGeometry(s,{ depth, bevelEnabled:true, bevelSize:0.04, bevelThickness:0.04, bevelSegments:2 });
    g.translate(0,0,-depth/2);
    return this.put(g,c,p,r,false,kind);
  }
  // Сшитые овальные сечения. Формат ряда [высота, полуось X, полуось Z, сдвиг Z, сдвиг X].
  form(rows,c,p,r,n=14,kind) {
    const points=[],uv=[],idx=[], count=rows.length;
    for(let j=0;j<count;j++){
      const [y,w,d=w,z=0,x=0]=rows[j];
      for(let i=0;i<=n;i++){
        const a=i*Math.PI*2/n;
        points.push(x+w*Math.sin(a),y,z+d*Math.cos(a));uv.push(i/n,j/(count-1));
        if(j&&i){const u=j*(n+1)+i;idx.push(u-n-2,u-n-1,u,u-n-2,u,u-1)}
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(idx);geo.computeVertexNormals();
    const N=geo.attributes.normal;
    for(let i=0;i<N.count;i+=n+1){
      const f=new THREE.Vector3().fromBufferAttribute(N,i).add(new THREE.Vector3().fromBufferAttribute(N,i+n)).normalize();
      N.setXYZ(i,f.x,f.y,f.z);N.setXYZ(i+n,f.x,f.y,f.z)
    }
    return this.put(geo,c,p,r,false,kind);
  }
  rod(a,b,ra,rb,c,kind,n=9){
    const va=new THREE.Vector3(...a), vb=new THREE.Vector3(...b), dir=vb.clone().sub(va);
    const g=new THREE.CylinderGeometry(rb,ra,dir.length(),n);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
    return this.put(g,c,va.lerp(vb,.5).toArray(),undefined,false,kind);
  }
  plate(points,depth,c,p,r,kind,bevel=.006){
    const s=new THREE.Shape(points.map(a=>new THREE.Vector2(...a)));
    const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:!!bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:1});
    return this.put(g.translate(0,0,-depth/2),c,p,r,false,kind);
  }
  trim(w,h,d,c,p,r,kind){return this.put(new THREE.BoxGeometry(w,h,d),c,p,r,false,kind)}
  into(group) {
    for (const [name,list] of Object.entries(this.buckets)) if (list.length) {
      const mesh=new THREE.Mesh(mergeGeometries(list), MATS[name]);
      mesh.castShadow=true; mesh.receiveShadow=true; group.add(mesh);
    }
    if (this.glowing.length) {
      const mesh=new THREE.Mesh(mergeGeometries(this.glowing), glowMat);
      mesh.castShadow=false; mesh.receiveShadow=true; group.add(mesh);
    }
    return group;
  }
}
export function joint(parent, name, x,y,z, fill) {
  const g=new THREE.Group(); g.name=name; g.position.set(x,y,z); parent.add(g);
  if (fill) { const k=new Kit(); fill(k); k.into(g); }
  return g;
}
const cache=new Map();
export function template(key, make) {
  if (!cache.has(key)) { const g=new THREE.Group(); make(g); cache.set(key,g); }
  return cache.get(key).clone();
}

