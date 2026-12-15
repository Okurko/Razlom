// Все модели: сглаженные детали, склеенные в одну сетку на каждый сустав (быстро даже при 90 существах).
import { THREE } from './core.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const solidMat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:0.5, metalness:0.26, envMapIntensity:0.7 });
const glowMat = new THREE.MeshBasicMaterial({ vertexColors:true, toneMapped:false });
const col = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1,1,1), v = new THREE.Vector3();
export const shade = (c,k) => new THREE.Color(c).multiplyScalar(k).getHex();

class Kit {
  constructor() { this.solid=[]; this.glowing=[]; }
  put(geo, color, p=[0,0,0], r=[0,0,0], glow=false) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    m4.compose(v.set(...p), q.setFromEuler(e.set(...r)), one); g.applyMatrix4(m4);
    col.set(color);
    const n=g.attributes.position.count, a=new Float32Array(n*3);
    for (let i=0;i<n;i++) col.toArray(a,i*3);
    g.setAttribute('color', new THREE.BufferAttribute(a,3));
    g.clearGroups();
    (glow?this.glowing:this.solid).push(g);
    return this;
  }
  box(w,h,d,c,p,r,rad) { return this.put(new RoundedBoxGeometry(w,h,d,2,rad??Math.min(w,h,d)*0.22), c, p, r); }
  lit(w,h,d,c,p,r) { return this.put(new THREE.BoxGeometry(w,h,d), c, p, r, true); }
  cyl(r1,r2,h,c,p,r,seg=14) { return this.put(new THREE.CylinderGeometry(r1,r2,h,seg), c, p, r); }
  ball(rad,c,p,s=[1,1,1],glow=false) { const g=new THREE.SphereGeometry(rad,14,10); g.scale(...s); return this.put(g,c,p,[0,0,0],glow); }
  cap(rad,len,c,p,r) { return this.put(new THREE.CapsuleGeometry(rad,len,4,10), c, p, r); }
  ring(R,t,c,p,r,glow) { return this.put(new THREE.TorusGeometry(R,t,6,20), c, p, r, glow); }
  prism(points, depth, c, p, r) {
    const s=new THREE.Shape(points.map(([x,y])=>new THREE.Vector2(x,y)));
    const g=new THREE.ExtrudeGeometry(s,{ depth, bevelEnabled:true, bevelSize:0.04, bevelThickness:0.04, bevelSegments:1 });
    g.translate(0,0,-depth/2);
    return this.put(g,c,p,r);
  }
  into(group) {
    for (const [list,material] of [[this.solid,solidMat],[this.glowing,glowMat]]) if (list.length) {
      const mesh=new THREE.Mesh(mergeGeometries(list), material);
      mesh.castShadow=material===solidMat; mesh.receiveShadow=true; group.add(mesh);
    }
    return group;
  }
}
function joint(parent, name, x,y,z, fill) {
  const g=new THREE.Group(); g.name=name; g.position.set(x,y,z); parent.add(g);
  if (fill) { const k=new Kit(); fill(k); k.into(g); }
  return g;
}
const cache=new Map();
function template(key, make) {
  if (!cache.has(key)) { const g=new THREE.Group(); make(g); cache.set(key,g); }
  return cache.get(key).clone();
}

// ---------- люди и гуманоиды ----------
function rifle(k, kind) {
  // ствол смотрит вдоль -Y предплечья, верх оружия +Z
  const y=-0.36;
  if (kind==='rocket') {
    k.cyl(0.11,0.11,0.95,0x3f5136,[0,y-0.05,0.12]).cyl(0.14,0.12,0.14,0x1c1f22,[0,y-0.56,0.12]).cyl(0.12,0.14,0.14,0x1c1f22,[0,y+0.46,0.12]);
    k.box(0.06,0.09,0.16,0x1c1f22,[0,y,0]).lit(0.04,0.04,0.04,0xff5030,[0,y-0.2,0.24]);
  } else if (kind==='sniper') {
    k.box(0.07,0.5,0.11,0x4b3b2a,[0,y,0.04]).cyl(0.022,0.022,0.6,0x17191c,[0,y-0.52,0.06]).cyl(0.042,0.042,0.26,0x0e1012,[0,y-0.05,0.15]).box(0.06,0.14,0.14,0x4b3b2a,[0,y+0.28,0]);
  } else {
    k.box(0.08,0.42,0.12,0x23272c,[0,y,0.05]).cyl(0.024,0.024,0.28,0x101214,[0,y-0.34,0.06]).box(0.05,0.08,0.2,0x15171a,[0,y-0.08,-0.09],[0.25,0,0]);
    k.box(0.06,0.14,0.08,0x23272c,[0,y+0.26,0.02]).box(0.03,0.16,0.04,0x101214,[0,y,0.13]);
  }
}
function human(g, type, d) {
  const c=d.color, dk=shade(c,0.55), lt=shade(c,1.25), boot=0x1b1a19;
  const skin = d.team==='swarm'?0x93a67c : 0xcf9d7c;
  const bulk = type==='heavy'?1.25 : type==='brute'?1.3 : 1;
  const armored = d.team==='corps';
  const k=new Kit();
  k.box(0.38*bulk,0.2,0.25,dk,[0,0.86,0]);                              // таз
  k.box(0.4*bulk,0.07,0.28,0x211e1b,[0,0.97,0]).box(0.09,0.08,0.03,0x9a8a55,[0,0.97,0.15]);
  k.box(0.4*bulk,0.28,0.25,c,[0,1.12,0]);                               // живот
  k.box(0.52*bulk,0.36,0.3*bulk,c,[0,1.38,0],[0,0,0],0.1);              // грудь
  k.cyl(0.07,0.085,0.12,skin,[0,1.6,0]);
  if (armored) {
    k.box(0.4*bulk,0.3,0.1,lt,[0,1.38,0.14*bulk]).box(0.3,0.1,0.09,dk,[0,1.14,0.12]);
    k.box(0.34,0.38,0.14,dk,[0,1.34,-0.2*bulk]).lit(0.06,0.06,0.02,d.visor,[0.11,1.44,0.19*bulk+0.01]);
    for (const x of [-1,1]) k.ball(0.13*bulk,lt,[x*0.31*bulk,1.5,0],[1,0.75,1.1]);
  } else if (d.team==='free') {
    k.box(0.42,0.3,0.32,shade(c,0.75),[0,1.33,0]);
    for (const x of [-0.12,0,0.12]) k.box(0.09,0.13,0.06,0x57503a,[x,1.2,0.16]);
    k.box(0.3,0.34,0.16,0x5b5138,[0,1.32,-0.21]).cyl(0.06,0.06,0.34,0x6e6a4a,[0,1.53,-0.22],[0,0,Math.PI/2]);
    k.ring(0.11,0.035,0x1fb6a6,[0,1.55,0.01],[Math.PI/2,0,0]);
  } else if (type==='walker') {
    k.box(0.24,0.2,0.04,0x6b2f2a,[0.06,1.34,0.155],[0,0,0.3]).box(0.12,0.26,0.03,0x3f4a33,[-0.12,1.12,0.13]);
    for (let i=0;i<3;i++) k.cyl(0.012,0.012,0.14,0xd8d2bd,[-0.1,1.32+i*0.07,0.15],[0,0,1.35]);
  } else if (type==='brute') {
    k.ball(0.3,c,[0,1.46,-0.14],[1.3,1,1]);
    for (let i=0;i<5;i++) k.cyl(0,0.05,0.2,0xd8c8b0,[(i-2)*0.13,1.66-Math.abs(i-2)*0.04,-0.26],[-0.7,0,(2-i)*0.2]);
    k.ball(0.09,0xc07090,[0.16,1.3,0.19]).ball(0.07,0xc07090,[-0.12,1.18,0.15]);
  }
  if (d.healer) k.lit(0.18,0.055,0.02,0xff3b30,[0,1.4,0.17]).lit(0.055,0.18,0.02,0xff3b30,[0,1.4,0.17]);
  if (type==='shaman') {
    k.cyl(0.24,0.36,0.62,shade(c,0.8),[0,0.7,0]).ring(0.28,0.025,0x7fd8ff,[0,1.0,0],[Math.PI/2,0,0],true);
    for (const x of [-0.2,0.2]) { k.cyl(0.02,0.03,0.4,0xa07c3a,[x,1.72,-0.2]).ball(0.055,0x9fe6ff,[x,1.95,-0.2],[1,1,1],true); }
  }
  k.into(g);
  joint(g,'head',0,1.72,0,h=>{
    h.ball(0.15,d.team==='neutral'?c:skin,[0,0,0],[1,1.12,1.02]);
    if (armored) {
      h.ball(0.175,c,[0,0.04,-0.01],[1,0.95,1.08]).box(0.24,0.13,0.14,dk,[0,-0.07,0.09]);
      h.lit(0.22,0.05,0.04,d.visor,[0,0.025,0.165]);
      for (const x of [-1,1]) h.cyl(0.045,0.045,0.05,dk,[x*0.09,-0.09,0.15],[Math.PI/2,0,0]);
      if (type==='elite') h.box(0.04,0.12,0.26,0xc0392b,[0,0.2,-0.03]);
    } else {
      const eye = d.team==='swarm'?0xfff060:0x1a1412;
      for (const x of [-0.055,0.055]) d.team==='swarm'?h.lit(0.045,0.03,0.02,eye,[x,0.02,0.15]):h.ball(0.02,eye,[x,0.02,0.142]);
      h.box(0.035,0.06,0.05,skin,[0,-0.025,0.155]);
      if (d.team==='swarm') h.box(0.13,0.045,0.04,0x3a1c18,[0,-0.09,0.13]).ball(0.07,0x6f7f58,[0.07,0.1,0.03]);
      else if (type==='shaman') h.ball(0.19,shade(c,0.7),[0,0.03,-0.05],[1,1.1,1]).box(0.14,0.14,0.06,0xd8d8d0,[0,-0.14,0.1]);
      else {
        h.box(0.1,0.02,0.02,0x5a3a2a,[0,-0.085,0.145]);
        if (type==='medic') h.ball(0.165,0xe8e8e0,[0,0.06,0],[1,0.8,1.05]).lit(0.08,0.025,0.02,0xff3b30,[0,0.13,0.145]).lit(0.025,0.08,0.02,0xff3b30,[0,0.13,0.145]);
        else if (type==='sniper') h.ball(0.18,shade(c,0.9),[0,0.05,-0.03],[1,0.95,1.1]).box(0.3,0.03,0.2,shade(c,0.7),[0,0.11,0.12]);
        else h.ball(0.165,0x4a3222,[0,0.055,-0.02],[1,0.85,1.05]).ring(0.152,0.025,0x1fb6a6,[0,0.07,0],[Math.PI/2-0.15,0,0]);
      }
    }
  });
  const armR = 0.072*bulk*(type==='brute'?1.25:1);
  [-1,1].forEach((s,i)=>{
    const hip=joint(g,'leg'+i, s*0.12*bulk,0.86,0, l=>l.cap(0.1*bulk,0.26,dk,[0,-0.2,0]));
    joint(hip,'knee'+i,0,-0.41,0, l=>{
      l.cap(0.082*bulk,0.26,dk,[0,-0.18,0]).box(0.16,0.14,0.28,boot,[0,-0.39,0.05]);
      if (armored) l.box(0.13,0.13,0.07,lt,[0,-0.02,0.075]);
    });
    const sh=joint(g,'arm'+i, s*0.33*bulk,1.46,0, a=>a.cap(armR,0.22,c,[0,-0.16,0]));
    joint(sh,'elbow'+i,0,-0.33,0, a=>{
      a.cap(armR*0.86,0.2,armored?lt:c,[0,-0.13,0]).ball(armR*(type==='brute'?1.25:0.95),armored?0x17181a:skin,[0,-0.31,0]);
      if (type==='walker'||type==='brute') for (const x of [-0.04,0,0.04]) a.cyl(0,0.018,0.12,0xd8d2bd,[x,-0.4,0.01],[Math.PI,0,0]);
      if (i===1 && (d.atk==='rifle'||d.atk==='rocket')) rifle(a, d.atk==='rocket'?'rocket':d.precise?'sniper':'rifle');
    });
  });
}
function dummy(g) {
  const k=new Kit();
  k.cyl(0.32,0.38,0.08,0x3a3f44,[0,0.04,0]).cyl(0.05,0.05,1,0x8a6a42,[0,0.55,0]);
  k.cyl(0.42,0.42,0.1,0xe8e2d2,[0,1.3,0],[Math.PI/2,0,0],24).cyl(0.3,0.3,0.11,0xd0392b,[0,1.3,0],[Math.PI/2,0,0],24)
   .cyl(0.18,0.18,0.12,0xe8e2d2,[0,1.3,0],[Math.PI/2,0,0],24).cyl(0.07,0.07,0.13,0xd0392b,[0,1.3,0],[Math.PI/2,0,0]);
  k.into(g);
}
// ---------- машины-бойцы и существа ----------
function mech(g, c) {
  const k=new Kit(), dk=0x3c4248;
  k.box(0.6,0.3,0.45,dk,[0,0.95,0]).box(1.05,0.75,0.7,c,[0,1.45,0],[0,0,0],0.18).box(0.7,0.3,0.1,shade(c,0.7),[0,1.4,0.35]);
  k.cyl(0.14,0.14,0.05,0x17181a,[0,1.55,0.37],[Math.PI/2,0,0]).ball(0.09,0x40ffd0,[0,1.55,0.39],[1,1,0.5],true);
  for (const x of [-0.25,0.25]) k.cyl(0.08,0.1,0.35,dk,[x,1.85,-0.33]);
  k.into(g);
  joint(g,'head',0,1.98,0.05,h=>h.box(0.42,0.26,0.36,dk,[0,0,0]).lit(0.28,0.06,0.02,0x40ffd0,[0,0.01,0.19]).cyl(0.01,0.01,0.3,0x17181a,[0.16,0.25,-0.05]));
  [-1,1].forEach((s,i)=>{
    const hip=joint(g,'leg'+i,s*0.28,0.9,0,l=>l.ball(0.14,dk,[0,0,0]).box(0.2,0.45,0.24,c,[0,-0.23,0]));
    joint(hip,'knee'+i,0,-0.45,0,l=>l.ball(0.11,dk,[0,0,0]).box(0.24,0.38,0.28,shade(c,0.8),[0,-0.2,0]).box(0.34,0.14,0.5,dk,[0,-0.39,0.07]));
    const sh=joint(g,'arm'+i,s*0.7,1.68,0,a=>a.ball(0.23,dk,[0,0,0]).box(0.34,0.24,0.42,c,[s*0.04,0.12,0]).box(0.2,0.45,0.22,dk,[0,-0.3,0]));
    joint(sh,'elbow'+i,0,-0.55,0,a=>{ a.box(0.34,0.5,0.38,c,[0,-0.22,0],[0,0,0],0.12); for (const x of [-0.1,0.1]) a.box(0.1,0.22,0.3,dk,[x,-0.55,0.02]); });
  });
}
function hopper(g, c) {
  const k=new Kit(), dk=shade(c,0.6);
  k.ball(0.38,c,[0,0.5,-0.05],[1,0.62,1.15]).ball(0.22,shade(c,0.85),[0,0.46,0.33],[1,0.8,0.9]).ball(0.19,0x8a3a34,[0,0.38,0.42],[1,0.5,0.7]);
  for (let i=0;i<3;i++) k.ring(0.3-i*0.05,0.028,dk,[0,0.55,-0.15-i*0.13],[0,0,0]);
  for (const x of [-0.11,0.11]) k.ball(0.045,0xffe040,[x,0.55,0.48],[1,1,1],true).cyl(0,0.035,0.16,0xeee5d0,[x*0.7,0.3,0.52],[2.6,0,0]);
  k.into(g);
  [[-1,1],[1,-1],[1,1],[-1,-1]].forEach(([x,z],i)=>{
    joint(g,'leg'+i,x*0.27,0.48,z*0.22,l=>l.cap(0.05,0.2,dk,[x*0.12,0.03,z*0.05],[z*-0.35,0,x*1.2]).cyl(0.045,0.008,0.52,c,[x*0.29,-0.21,z*0.1],[0,0,x*0.22]));
  });
}
function reaper(g, c) {
  const k=new Kit(), dk=shade(c,0.55);
  k.ball(0.38,c,[0,0.95,-0.45],[0.95,0.8,1.35]).ball(0.27,dk,[0,0.98,0.12],[1,0.95,1.1]);
  for (let i=0;i<4;i++) k.ring(0.33-i*0.045,0.03,dk,[0,0.96,-0.45-i*0.13],[0,0,0]);
  for (const x of [-1,1]) k.ball(0.3,shade(c,1.35),[x*0.2,1.24,-0.55],[0.5,0.1,1.7]).cyl(0,0.05,0.22,0xe8ddb0,[x*0.09,1.32,-0.15],[-0.5,0,x*-0.3]);
  k.into(g);
  joint(g,'head',0,1.12,0.48,h=>{
    h.ball(0.2,c,[0,0,0],[1.15,0.9,1]);
    for (const x of [-1,1]) h.ball(0.07,0xfff27a,[x*0.14,0.07,0.13],[1,1,1],true).cyl(0.008,0.05,0.3,0x3a3320,[x*0.11,-0.11,0.22],[1.4,0,x*0.55]).cyl(0.008,0.012,0.45,dk,[x*0.1,0.32,0.06],[0.4,0,x*-0.45]);
  });
  [[-1,1],[1,-1],[1,1],[-1,-1]].forEach(([x,z],i)=>{
    joint(g,'leg'+i,x*0.22,0.92,z*0.28,l=>l.cap(0.055,0.32,c,[x*0.18,0.08,z*0.08],[z*-0.35,0,x*1.15]).ball(0.07,dk,[x*0.36,0.14,z*0.15]).cyl(0.055,0.01,1.06,dk,[x*0.46,-0.36,z*0.2],[z*-0.08,0,x*0.19]));
  });
}
function hound(g, c) {
  const k=new Kit(), dk=0x2b3036;
  k.box(0.62,0.42,1.15,c,[0,1,0],[0,0,0],0.16).box(0.44,0.16,0.8,shade(c,1.3),[0,1.25,-0.08]).box(0.4,0.26,0.4,dk,[0,0.82,0]);
  k.cyl(0.11,0.11,0.66,dk,[0,0.98,0.45],[0,0,Math.PI/2]).cyl(0.11,0.11,0.66,dk,[0,0.98,-0.45],[0,0,Math.PI/2]);
  k.cyl(0.07,0.07,0.6,0x17181a,[0,1.4,0.15],[Math.PI/2,0,0]).lit(0.05,0.05,0.02,0xff5030,[0,1.4,0.46]).cyl(0.02,0.04,0.4,dk,[0,1.2,-0.7],[-1.1,0,0]);
  k.into(g);
  joint(g,'head',0,1.12,0.72,h=>{
    h.box(0.36,0.3,0.34,c,[0,0,0],[0,0,0],0.1).box(0.24,0.14,0.22,dk,[0,-0.07,0.24]);
    for (const x of [-0.09,0.09]) h.lit(0.08,0.05,0.02,0xff5030,[x,0.04,0.18]).box(0.05,0.18,0.06,dk,[x*1.7,0.2,-0.08],[-0.4,0,0]);
  });
  [[-1,1],[1,-1],[1,1],[-1,-1]].forEach(([x,z],i)=>{
    const hip=joint(g,'leg'+i,x*0.38,0.98,z*0.45,l=>l.ball(0.11,dk,[0,0,0]).box(0.13,0.52,0.17,c,[0,-0.22,-z*0.09],[z*0.4,0,0]));
    joint(hip,'knee'+i,0,-0.44,-z*0.18,l=>l.ball(0.075,dk,[0,0,0]).cyl(0.055,0.035,0.55,dk,[0,-0.24,z*0.09],[-z*0.36,0,0]).box(0.14,0.08,0.22,c,[0,-0.5,z*0.19]));
  });
}
function walkerMachine(g, c) {
  const k=new Kit(), dk=0x3a424a, lt=shade(c,1.8);
  k.ball(1.5,c,[0,7.1,0],[1,0.62,1.25]).box(1.9,0.4,2.6,lt,[0,7.85,-0.1],[0,0,0],0.18).cyl(0.85,0.7,0.6,dk,[0,6.25,0]);
  k.box(0.3,0.9,0.3,dk,[0.7,8.3,-1]).cyl(0.02,0.02,1.6,0x17181a,[-0.7,8.6,-1]).lit(0.12,0.12,0.12,0xff3020,[-0.7,9.4,-1]);
  for (const x of [-1.2,1.2]) for (let z=-0.8;z<=0.8;z+=0.4) k.lit(0.05,0.12,0.2,0x7fe6ff,[x*1.22,7.1,z]);
  k.into(g);
  joint(g,'head',0,6.75,1.75,h=>{
    h.box(1.1,0.8,0.9,dk,[0,0,0],[0,0,0],0.28).cyl(0.3,0.3,0.2,0x17181a,[0,0,0.5],[Math.PI/2,0,0]).ball(0.22,0x7fe6ff,[0,0,0.58],[1,1,0.6],true);
    for (const x of [-0.35,0.35]) h.cyl(0.08,0.08,1,0x17181a,[x,-0.35,0.55],[Math.PI/2,0,0]);
  });
  [[-1,1],[1,-1],[1,1],[-1,-1]].forEach(([x,z],i)=>{
    // бедро поднимается вверх-наружу, голень уходит к земле
    joint(g,'leg'+i,x*1.05,6.7,z*1.1,l=>{
      l.ball(0.42,dk,[0,0,0]).cap(0.22,1.7,c,[x*0.65,0.6,z*0.45],[z*0.55,0,x*-0.8]).ball(0.34,dk,[x*1.3,1.2,z*0.9]);
      l.cyl(0.2,0.09,8.0,c,[x*1.6,-2.7,z*1.1],[z*-0.05,0,x*0.076]).cyl(0.11,0.11,3,lt,[x*1.45,-0.6,z*1.0],[z*-0.05,0,x*0.076]);
      l.cyl(0.22,0.5,0.3,dk,[x*1.9,-6.55,z*1.3]).cyl(0.02,0.14,0.5,0x17181a,[x*1.9,-6.6,z*1.75],[z*1.2,0,0]);
    });
  });
}
export function unitModel(type, d) {
  const g=template('u:'+type, root=>{
    if (type==='dummy') dummy(root);
    else if (d.body==='human') human(root,type,d);
    else if (type==='mech') mech(root,d.color);
    else if (type==='hopper') hopper(root,d.color);
    else if (type==='reaper') reaper(root,d.color);
    else if (type==='hound') hound(root,d.color);
    else walkerMachine(root,d.color);
  });
  const find=n=>[0,1,2,3].map(i=>g.getObjectByName(n+i)).filter(Boolean);
  return { g, legs:find('leg'), knees:find('knee'), arms:find('arm'), elbows:find('elbow'), head:g.getObjectByName('head') };
}

// ---------- техника ----------
function wheel(g, x,y,z, R, w, i) {
  joint(g,'wheel'+i,x,y,z,k=>{
    k.cyl(R,R,w,0x151617,[0,0,0],[0,0,Math.PI/2],18).cyl(R*0.55,R*0.55,w+0.03,0x9aa2a8,[0,0,0],[0,0,Math.PI/2]).cyl(R*0.16,R*0.16,w+0.1,0x2a2d30,[0,0,0],[0,0,Math.PI/2]);
    for (let a=0;a<3;a++) k.box(w+0.06,R*0.9,R*0.13,0x4a5056,[0,0,0],[a*Math.PI/3,0,0]);
    for (let a=0;a<10;a++) k.box(w*0.9,0.07,R*0.22,0x222426,[0,Math.cos(a*0.628)*R,Math.sin(a*0.628)*R],[a*0.628,0,0]);
  });
}
export function machineModel(type, color, team) {
  const g=template(`m:${type}:${team}`, root=>{
    const trim=team==='free'?0x1fb6a6:0xff4d3d, dk=0x25282b, c=color, lt=shade(c,1.25), k=new Kit();
    const turret=(x,y,z,fill)=>joint(root,'turret',x,y,z,fill);
    if (type==='buggy') {
      // профиль сбоку: x = вперёд, y = вверх
      k.prism([[-1.85,0.6],[1.9,0.6],[2.0,0.88],[1.45,1.18],[0.55,1.3],[-0.3,1.0],[-1.2,1.0],[-1.45,1.3],[-1.9,1.25]],1.5,c,[0,0,0],[0,-Math.PI/2,0]);
      for (const x of [-1,1]) {
        for (const z of [1.25,-1.25]) k.box(0.55,0.1,1.2,dk,[x*1.1,1.25,z]).box(0.3,0.08,0.1,dk,[x*0.85,0.62,z]).cyl(0.05,0.05,0.6,0xd8b020,[x*0.85,0.95,z],[0,0,x*0.5]);
        k.cyl(0.055,0.055,1.25,dk,[x*0.72,1.55,0.3],[-0.55,0,0]).cyl(0.055,0.055,1.15,dk,[x*0.72,1.55,-1.25],[0.2,0,0]).cyl(0.055,0.055,1.35,dk,[x*0.72,2.05,-0.55],[Math.PI/2,0,0]);
        k.ball(0.13,0xfff2b0,[x*0.55,0.95,1.95],[1,1,0.5],true).lit(0.2,0.1,0.04,0xff2a1a,[x*0.6,1.1,-1.92]);
        k.box(0.5,0.16,0.5,0x3a2f24,[x*0.38,1.05,-0.4]).box(0.5,0.6,0.14,0x3a2f24,[x*0.38,1.35,-0.7],[-0.15,0,0]);
      }
      k.cyl(0.055,0.055,1.55,dk,[0,2.05,0.02],[0,0,Math.PI/2]).cyl(0.055,0.055,1.55,dk,[0,2.05,-1.2],[0,0,Math.PI/2]);
      k.cyl(0.06,0.06,1.9,0x8a9096,[0,0.72,2.05],[0,0,Math.PI/2]).cyl(0.19,0.19,0.04,dk,[0.38,1.35,0.15],[1.1,0,0]).box(1.52,0.1,0.35,trim,[0,1.18,-1.6]);
      for (const x of [-0.3,0.3]) k.cyl(0.09,0.09,0.5,0x55595e,[x,1.2,-1.85],[1.2,0,0]);
      [[-1.15,1.25],[1.15,1.25],[-1.15,-1.25],[1.15,-1.25]].forEach(([x,z],i)=>wheel(root,x,0.58,z,0.58,0.45,i));
      turret(0,2.2,-0.6,t=>{ t.cyl(0.18,0.2,0.12,dk,[0,-0.1,0]).box(0.24,0.2,0.55,0x2e3236,[0,0.05,0.05]).cyl(0.045,0.045,0.9,0x101214,[0,0.07,0.7],[Math.PI/2,0,0]).box(0.16,0.2,0.2,0x55603a,[0.2,0.02,0]); });
    } else if (type==='tank') {
      for (const s of [-1,1]) {
        k.prism([[-2.7,0.55],[-2.2,0.05],[2.2,0.05],[2.75,0.6],[2.45,1.05],[-2.45,1.05]],0.75,0x1d1f20,[s*1.55,0,0],[0,-Math.PI/2,0]);
        k.box(0.9,0.14,5.4,c,[s*1.58,1.18,0]).box(0.12,0.5,4.4,shade(c,0.8),[s*1.98,0.9,0]);
        for (let z=-2;z<=2;z+=0.8) k.cyl(0.34,0.34,0.1,0x4a4f48,[s*1.95,0.45,z],[0,0,Math.PI/2]);
        for (let z=-2.3;z<=2.3;z+=0.35) k.box(0.82,0.05,0.14,0x3a3d3f,[s*1.55,0.04,z]);
        k.lit(0.22,0.14,0.04,0xfff2b0,[s*1.1,1.35,2.62]);
      }
      k.prism([[-2.6,0.6],[2.3,0.6],[2.75,1.05],[1.7,1.7],[-2.3,1.7],[-2.65,1.35]],2.3,c,[0,0,0],[0,-Math.PI/2,0]);
      for (let i=0;i<5;i++) k.box(1.6,0.05,0.12,dk,[0,1.74,-1.3-i*0.2]);
      for (const x of [-0.7,0.7]) k.cyl(0.14,0.14,0.55,dk,[x,1.4,-2.75],[Math.PI/2,0,0]);
      turret(0,2.15,-0.2,t=>{
        t.cyl(1.25,1.45,0.65,c,[0,0,0],[0,0,0],8).box(1.5,0.5,1,lt,[0,0,-1.05]).box(0.8,0.5,0.6,shade(c,0.85),[0,0,1.3]);
        t.cyl(0.16,0.19,2.9,0x2d3226,[0,0.02,2.9],[Math.PI/2,0,0]).cyl(0.26,0.26,0.4,dk,[0,0.02,4.45],[Math.PI/2,0,0]).cyl(0.23,0.23,0.5,c,[0,0.02,2.6],[Math.PI/2,0,0]);
        t.cyl(0.42,0.45,0.22,lt,[-0.45,0.43,-0.3]).cyl(0.04,0.04,0.7,0x101214,[-0.45,0.68,0.05],[Math.PI/2,0,0]).cyl(0.012,0.012,1.5,dk,[0.7,1,-1.2]).box(0.9,0.1,0.5,trim,[0.35,0.36,-0.8]);
      });
    } else if (type==='jet') {
      k.cyl(0.5,0.62,2.8,c,[0,0.75,-0.1],[Math.PI/2,0,0],16).cyl(0.04,0.5,1.8,c,[0,0.75,2.2],[Math.PI/2,0,0],16).cyl(0.62,0.45,0.9,shade(c,0.7),[0,0.75,-1.9],[Math.PI/2,0,0],16);
      k.cyl(0.36,0.36,0.1,0x17181a,[0,0.75,-2.36],[Math.PI/2,0,0]).ball(0.3,0xff9a30,[0,0.75,-2.4],[1,1,0.5],true);
      k.ball(0.36,0x2a5a80,[0,1.13,0.75],[0.85,0.75,1.9]);
      for (const s of [-1,1]) {
        // крылья в плане: x = вбок, y = вперёд
        k.prism([[s*0.4,0.7],[s*3.4,-0.9],[s*3.4,-1.45],[s*0.4,-1.15]],0.08,c,[0,0.65,0],[Math.PI/2,0,0]);
        k.prism([[s*0.3,-1.5],[s*1.55,-2.25],[s*1.55,-2.55],[s*0.3,-2.3]],0.06,lt,[0,0.8,0],[Math.PI/2,0,0]);
        k.box(0.3,0.34,1.3,shade(c,0.8),[s*0.66,0.65,0.1]).box(0.2,0.24,0.05,0x101214,[s*0.66,0.65,0.77]);
        k.cyl(0.09,0.09,1.1,0xe8e8e0,[s*2.3,0.48,-0.7],[Math.PI/2,0,0]).cyl(0,0.09,0.25,0xc0392b,[s*2.3,0.48,-0.02],[Math.PI/2,0,0]).cyl(0.05,0.05,1.5,trim,[s*3.42,0.65,-1.05],[Math.PI/2,0,0]);
        k.ball(0.07,s<0?0xff3020:0x30ff50,[s*3.45,0.65,-0.3],[1,1,1],true).cyl(0.05,0.05,0.5,dk,[s*0.6,0.28,0.2],[0,0,s*0.25]).cyl(0.17,0.17,0.12,0x151617,[s*0.68,0.14,0.2],[0,0,Math.PI/2]);
      }
      k.prism([[0,0],[-0.35,1.25],[-0.85,1.25],[-1.2,0]],0.08,trim,[0,1.15,-1.1],[0,-Math.PI/2,0]).cyl(0.04,0.04,0.55,dk,[0,0.34,1.6]).cyl(0.15,0.15,0.1,0x151617,[0,0.14,1.6],[0,0,Math.PI/2]);
    } else {
      for (let i=0;i<3;i++) { const a=i*2.094; k.cyl(0.06,0.08,1.15,dk,[Math.sin(a)*0.45,0.5,Math.cos(a)*0.45],[-Math.cos(a)*0.65,0,Math.sin(a)*0.65]).cyl(0.14,0.16,0.08,c,[Math.sin(a)*0.8,0.04,Math.cos(a)*0.8]); }
      k.cyl(0.24,0.3,0.55,c,[0,1.05,0]).cyl(0.32,0.32,0.08,trim,[0,1.3,0]);
      turret(0,1.6,0,t=>{
        t.box(0.6,0.45,0.7,c,[0,0,0],[0,0,0],0.12).box(0.24,0.34,0.5,0x55603a,[0.46,-0.02,-0.05]).box(0.3,0.16,0.28,dk,[-0.15,0.3,0.05]).ball(0.08,trim,[-0.15,0.3,0.2],[1,1,0.6],true);
        for (const x of [-0.14,0.14]) t.cyl(0.055,0.055,1.15,0x101214,[x,-0.02,0.85],[Math.PI/2,0,0]).cyl(0.08,0.08,0.3,dk,[x,-0.02,0.45],[Math.PI/2,0,0]);
      });
    }
    k.into(root);
  });
  return { g, turret:g.getObjectByName('turret'), wheels:[0,1,2,3].map(i=>g.getObjectByName('wheel'+i)).filter(Boolean) };
}

// ---------- оружие от первого лица (ствол смотрит в -Z) ----------
const GLOVE=0x2b2a27, SLEEVE=0x3f5a46;
function hand(k, x,y,z, grip=true) {
  k.box(0.09,0.1,0.11,GLOVE,[x,y,z],[grip?0.25:0,0,0],0.035);
  for (let i=0;i<3;i++) k.box(0.1,0.025,0.035,GLOVE,[x-0.005,y+0.025-i*0.03,z-0.06],[0,0,0],0.012);
  k.cap(0.055,0.26,SLEEVE,[x+0.04,y-0.09,z+0.2],[1.15,0.2,0]).cyl(0.057,0.057,0.022,0x17807a,[x+0.018,y-0.04,z+0.09],[1.15,0.2,0]);
}
const VIEW = [
  k=>{ // ключ
    k.box(0.04,0.035,0.46,0x9aa3aa,[0,0,-0.05]).box(0.052,0.048,0.17,0xc0392b,[0,0,0.12]);
    k.ring(0.06,0.022,0xb8c0c6,[0,0,-0.33],[Math.PI/2,0,0]).box(0.03,0.04,0.07,0x1a1b1d,[0,0,-0.41]);
    hand(k,0.005,-0.02,0.13,false);
  },
  k=>{ // магнит
    k.box(0.17,0.15,0.3,0xe08a1e,[0,0,0.02],[0,0,0],0.05).box(0.19,0.06,0.14,0x2a2d31,[0,-0.03,0.04]).cyl(0.075,0.075,0.12,0x2a2d31,[0,0,-0.18],[Math.PI/2,0,0]);
    k.ball(0.05,0xffb83a,[0,0,-0.25],[1,1,1],true).ring(0.078,0.012,0xffb83a,[0,0,-0.21],[0,0,0],true);
    for (const [x,y] of [[-0.12,0.05],[0.12,0.05],[0,-0.13]]) k.box(0.035,0.035,0.24,0x8b949c,[x,y,-0.24],[y<0?0.12:-0.1,x*-1.2,0]).box(0.05,0.05,0.07,0x2a2d31,[x*0.62,y*0.7,-0.38]);
    for (let z=-0.04;z<0.14;z+=0.06) k.lit(0.06,0.01,0.025,0xffd23a,[0,0.078,z]);
    hand(k,0.02,-0.11,0.12);
  },
  k=>{ // пистолет
    k.box(0.065,0.07,0.32,0x3a4046,[0,0.03,-0.08]).box(0.055,0.045,0.26,0x1c1f22,[0,-0.02,-0.05]).cyl(0.016,0.016,0.04,0x08090a,[0,0.032,-0.25],[Math.PI/2,0,0]);
    k.box(0.06,0.18,0.085,0x1c1f22,[0,-0.11,0.07],[0.25,0,0]).ring(0.028,0.007,0x1c1f22,[0,-0.06,-0.01],[0,Math.PI/2,0]);
    for (let z=0.02;z<0.08;z+=0.018) k.box(0.069,0.055,0.007,0x23272c,[0,0.035,z]);
    k.lit(0.012,0.016,0.012,0xffb020,[0,0.074,-0.22]).box(0.04,0.018,0.014,0x101214,[0,0.072,0.06]);
    hand(k,0.01,-0.11,0.09);
  },
  k=>{ // автомат
    k.box(0.085,0.11,0.36,0x2b3036,[0,0,0.02]).box(0.07,0.08,0.2,0x1c1f22,[0,0.005,-0.26]).cyl(0.02,0.02,0.16,0x101214,[0,0.01,-0.43],[Math.PI/2,0,0]).cyl(0.03,0.03,0.05,0x08090a,[0,0.01,-0.52],[Math.PI/2,0,0]);
    k.box(0.05,0.2,0.085,0x15171a,[0,-0.14,-0.08],[-0.2,0,0]).box(0.055,0.13,0.07,0x1c1f22,[0,-0.1,0.13],[0.3,0,0]).box(0.07,0.09,0.16,0x2b3036,[0,-0.01,0.27]);
    k.box(0.022,0.03,0.3,0x15171a,[0,0.072,-0.06]).ring(0.028,0.008,0x15171a,[0,0.115,-0.02]).lit(0.008,0.008,0.004,0x40ff80,[0,0.115,-0.02]);
    for (let z=-0.34;z<-0.18;z+=0.04) k.box(0.076,0.012,0.014,0x08090a,[0,0.02,z]);
    hand(k,0.01,-0.11,0.15); hand(k,-0.035,-0.08,-0.24,false);
  },
  k=>{ // плазма
    k.box(0.13,0.13,0.34,0x52636f,[0,0,0.08],[0,0,0],0.05).cyl(0.035,0.035,0.34,0x1c1f22,[0,0,-0.24],[Math.PI/2,0,0]);
    for (let i=0;i<4;i++) k.ring(0.058,0.014,0x35e0ff,[0,0,-0.14-i*0.075],[0,0,0],true);
    for (const x of [-0.075,0.075]) k.box(0.025,0.05,0.42,0x2b3036,[x,0,-0.16]);
    k.box(0.05,0.14,0.07,0x1c1f22,[0,-0.12,0.14],[0.3,0,0]).box(0.07,0.04,0.18,0xdfe7ec,[0,0.08,0.08]).lit(0.02,0.008,0.1,0x35e0ff,[0,0.103,0.08]);
    hand(k,0.01,-0.13,0.17);
  },
  k=>{ // дробовик
    for (const x of [-0.028,0.028]) k.cyl(0.027,0.027,0.6,0x202327,[x,0.035,-0.22],[Math.PI/2,0,0]).cyl(0.018,0.018,0.02,0x050505,[x,0.035,-0.525],[Math.PI/2,0,0]);
    k.box(0.12,0.09,0.2,0x3a3f45,[0,0.01,0.1]).box(0.11,0.065,0.2,0x8a5a32,[0,-0.035,-0.22]).box(0.085,0.11,0.26,0x7a4a28,[0,-0.04,0.3],[0.18,0,0]).box(0.02,0.015,0.02,0xd8b020,[0,0.07,-0.5]);
    for (let z=-0.29;z<-0.14;z+=0.03) k.box(0.115,0.07,0.008,0x5c3a1f,[0,-0.035,z]);
    hand(k,0.01,-0.09,0.17); hand(k,-0.04,-0.09,-0.21,false);
  },
  k=>{ // арбалет
    k.box(0.065,0.08,0.52,0x7a5232,[0,0,0.02]).box(0.08,0.12,0.16,0x6a4428,[0,-0.03,0.3]);
    for (const s of [-1,1]) k.box(0.3,0.03,0.045,0x2b3036,[s*0.15,0.025,-0.22],[0,s*-0.28,0]).cyl(0.004,0.004,0.35,0xd8d2bd,[s*0.15,0.028,-0.1],[0,s*0.62,Math.PI/2]);
    k.cyl(0.009,0.009,0.46,0xb8c0c6,[0,0.058,-0.12],[Math.PI/2,0,0]).ball(0.022,0xff7a30,[0,0.058,-0.36],[0.6,0.6,1.8],true);
    k.cyl(0.03,0.03,0.18,0x1c1f22,[0,0.125,0.07],[Math.PI/2,0,0]).lit(0.02,0.02,0.005,0x60c8ff,[0,0.125,0.165]);
    hand(k,0.01,-0.09,0.16); 
  },
  k=>{ // ракетница
    k.cyl(0.085,0.085,0.72,0x4d6b3a,[0.02,0.05,0],[Math.PI/2,0,0],18).cyl(0.11,0.095,0.09,0x23272c,[0.02,0.05,-0.39],[Math.PI/2,0,0],18).cyl(0.095,0.125,0.11,0x23272c,[0.02,0.05,0.4],[Math.PI/2,0,0],18);
    k.cyl(0.062,0.062,0.02,0x060606,[0.02,0.05,-0.437],[Math.PI/2,0,0]).ring(0.09,0.012,0xd8b020,[0.02,0.05,-0.18]).ring(0.09,0.012,0xd8b020,[0.02,0.05,0.18]);
    k.box(0.05,0.14,0.07,0x23272c,[0,-0.08,0.08],[0.25,0,0]).box(0.04,0.09,0.12,0x23272c,[-0.09,0.12,-0.06]).lit(0.008,0.04,0.05,0xff5030,[-0.112,0.12,-0.06]);
    hand(k,0.01,-0.09,0.1); hand(k,-0.06,-0.06,-0.2,false);
  },
  k=>{ // крио
    k.box(0.12,0.12,0.34,0xd9e8f2,[0,0,0.04],[0,0,0],0.05).cyl(0.045,0.065,0.14,0x6e7e8a,[0,0,-0.2],[Math.PI/2,0,0]).cyl(0.07,0.03,0.08,0x2b3036,[0,0,-0.3],[Math.PI/2,0,0]);
    k.cap(0.055,0.16,0x8fdcff,[0,0.11,0.07],[Math.PI/2,0,0]).ring(0.058,0.008,0x2b3036,[0,0.11,0.02]).ring(0.058,0.008,0x2b3036,[0,0.11,0.12]).ball(0.022,0xcdf4ff,[0,0,-0.34],[1,1,1],true);
    k.box(0.05,0.14,0.07,0x2b3036,[0,-0.11,0.12],[0.3,0,0]);
    hand(k,0.01,-0.12,0.15);
  },
  k=>{ // инструмент
    k.box(0.09,0.1,0.28,0x2e7d8c,[0,0.01,-0.02],[0,0,0],0.04).box(0.06,0.17,0.075,0x1c1f22,[0,-0.11,0.08],[0.3,0,0]).cyl(0.03,0.045,0.1,0x8b949c,[0,0.015,-0.21],[Math.PI/2,0,0]);
    k.ring(0.047,0.01,0xffd23a,[0,0.015,-0.27],[0,0,0],true).ball(0.018,0x62f0d0,[0,0.015,-0.275],[1,1,1],true);
    k.box(0.08,0.012,0.13,0x0e1a1c,[0,0.066,0.01]).lit(0.06,0.004,0.09,0x62f0d0,[0,0.074,0.01]);
    hand(k,0.01,-0.12,0.11);
  }
];
export function viewModel(i) {
  const g=new THREE.Group(), k=new Kit(); VIEW[i](k); k.into(g);
  g.traverse(o=>{ o.castShadow=false; o.receiveShadow=false; });
  return g;
}

// ---------- предметы (основание в y=0) ----------
export function propModel(type, def) {
  return template('p:'+type, g=>{
    const k=new Kit(), { w,h,d }=def;
    if (type==='crate') {
      k.box(w-0.08,h-0.08,d-0.08,0xa57a45,[0,h/2,0]);
      const beam=0x70502c, a=w/2-0.06;
      for (const x of [-a,a]) for (const z of [-a,a]) k.box(0.13,h,0.13,beam,[x,h/2,z]);
      for (const y of [0.065,h-0.065]) for (const s of [-a,a]) k.box(w,0.13,0.13,beam,[0,y,s]).box(0.13,0.13,d,beam,[s,y,0]);
      for (const s of [-1,1]) k.box(0.11,h*1.2,0.04,beam,[0,h/2,s*(d/2-0.03)],[0,0,s*0.78]).box(0.04,h*1.2,0.11,beam,[s*(w/2-0.03),h/2,0],[s*0.78,0,0]);
    } else if (type==='barrel') {
      k.cyl(w/2-0.02,w/2-0.02,h,0xb03a2e,[0,h/2,0],[0,0,0],20);
      for (const y of [0.05,h*0.34,h*0.66,h-0.05]) k.ring(w/2-0.02,0.032,0x7a241c,[0,y,0],[Math.PI/2,0,0]);
      k.cyl(0.09,0.09,0.05,0x2a2d30,[0.18,h+0.01,0]).box(0.4,0.34,0.03,0xf2c11f,[0,h/2,w/2-0.03]).box(0.05,0.17,0.02,0x17181a,[0,h/2+0.03,w/2-0.01]).box(0.05,0.05,0.02,0x17181a,[0,h/2-0.11,w/2-0.01]);
    } else if (type==='wall') {
      k.box(w,h,d*0.7,0x8d969c,[0,h/2,0],[0,0,0],0.04).box(w,0.22,d,0x6f777d,[0,0.11,0]).box(w,0.16,d*0.9,0x6f777d,[0,h-0.08,0]);
      for (let x=-w/2+0.12;x<=w/2;x+=(w-0.24)/3) k.box(0.24,h,d*0.9,0x7b848a,[x,h/2,0]);
    } else if (type==='barricade') {
      // мешки с песком
      for (let row=0;row<4;row++) { const n=row%2?4:5, len=w/(row%2?4.4:5);
        for (let i=0;i<n;i++) k.box(len*0.98,h/4+0.04,d*(1-row*0.06),(i+row)%3?0xa08f66:0x8d7c56,[(i-(n-1)/2)*len,h/8+row*h/4,0],[0,(i%2-0.5)*0.08,0],0.14); }
    } else if (type==='floor') {
      k.box(w,h,d,0x6e7a83,[0,h/2,0],[0,0,0],0.05);
      for (let x=-2;x<=2;x++) k.box(0.05,0.02,d-0.3,0x8d99a2,[x,h,0]);
      for (const x of [-1,1]) for (const z of [-1,1]) k.cyl(0.08,0.08,0.04,0xf2b11f,[x*(w/2-0.25),h,z*(d/2-0.25)]);
    } else if (type==='pillar') {
      k.cyl(w*0.36,w*0.4,h-0.4,0x9aa0a4,[0,h/2,0]).box(w,0.25,d,0x7d868c,[0,0.125,0]).box(w,0.25,d,0x7d868c,[0,h-0.125,0]);
      for (const y of [1,h-1]) k.ring(w*0.39,0.04,0xf2b11f,[0,y,0],[Math.PI/2,0,0]);
    } else if (type==='trampoline') {
      for (let i=0;i<8;i++) { const a=i*0.785; k.cyl(0.06,0.06,h*0.8,0x8b949c,[Math.sin(a)*1.35,h*0.4,Math.cos(a)*1.35]); }
      k.ring(1.38,0.11,0x1d5fa8,[0,h*0.82,0],[Math.PI/2,0,0]).cyl(1.3,1.3,0.06,0x191c20,[0,h*0.82,0],[0,0,0],28).ring(0.55,0.03,0x22c99a,[0,h*0.93,0],[Math.PI/2,0,0],true);
    } else if (type==='medkit') {
      k.box(w,h,d,0xf2f2ee,[0,h/2,0],[0,0,0],0.07).lit(0.34,0.02,0.11,0xe0342c,[0,h+0.005,0]).lit(0.11,0.022,0.34,0xe0342c,[0,h+0.005,0]);
      k.box(w+0.02,0.05,d+0.02,0x9aa0a4,[0,h*0.55,0],[0,0,0],0.01).ring(0.11,0.022,0x44484c,[0,h*0.6,d/2],[0,0,0]);
    } else if (type==='lamp') {
      k.cyl(0.22,0.28,0.2,0x25282b,[0,0.1,0]).cyl(0.06,0.09,h-0.2,0x2f3337,[0,h/2,0]).cyl(0.3,0.16,0.14,0x25282b,[0,h+0.14,0]).ball(0.17,0xffe2a0,[0,h-0.04,0],[1,1,1],true);
    } else {
      k.prism([[-d/2,0],[d/2,0],[d/2,h]],w-0.1,0x7b8a96,[0,0,0],[0,Math.PI/2,0]);
      const a=Math.atan2(h,d);
      for (let i=1;i<7;i++) k.box(w-0.5,0.05,0.14,0x55636e,[0,h*(i/7)+0.02,d/2-d*(i/7)],[a,0,0]);
      for (const x of [-1,1]) k.box(0.14,0.07,Math.hypot(h,d),0xf2b11f,[x*(w/2-0.08),h/2+0.04,0],[a,0,0]);
    }
    k.into(g);
  });
}
