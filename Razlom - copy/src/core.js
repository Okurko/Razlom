import * as THREE from 'three';
export { THREE };
export const V = (x=0,y=0,z=0) => new THREE.Vector3(x,y,z);
export const rnd = (a=1,b=0) => b + Math.random()*(a-b);
export const clamp = (v,a,b) => v<a?a:v>b?b:v;
export const pick = a => a[Math.floor(Math.random()*a.length)];

export const G = {
  scene:null, camera:null, renderer:null,
  solids:[],   // статичная геометрия карты
  ramps:[],
  props:[], ents:[], shots:[], pickups:[], corpses:[],
  map:'arena', time:0,
  opt:{ ignore:false, noai:false, slowmo:false, fly:false, god:false, follow:true, night:false, shake:true, invertY:false, bloom:true, rain:false, music:false, photo:false },
  player:{ pos:V(0,0,20), vel:V(), hw:0.4, h:1.8, onGround:false, yaw:0, pitch:0, hp:100, ap:100, team:'free', vehicle:null, dead:false, isPlayer:true },
  strikes:[], level:1, raid:null, perks:{}, dash:0,charge:100, combo:0, streakTime:0, shake:0, kills:0, undo:[], fuses:[],
  stats:{ headshots:0, combo:0, wins:0, pulses:0, beacons:0, kills:0, shots:0, booms:0, jumps:0, dist:0, drive:0, props:0, flags:0, freezes:0, corpses:0, healed:0, stars:0, maxWave:0, colossus:0 },
  netSeq:0, netRole:null, netExclude:null,
  wave:{ on:false, n:0, wait:0, score:0, best:0 }
};
export const hostile = (a,b) => a!==b && a!=='neutral' && b!=='neutral';

const boxGeo = new THREE.BoxGeometry(1,1,1);
const mats = new Map();
export function mat(color, o={}) {
  const k = color+JSON.stringify(o);
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, roughness:0.75, metalness:0.1, envMapIntensity:0.45, ...o }));
  return mats.get(k);
}
const glows=new Set(), boosted=new Set(); let glowK=1;
export const glow = c => { const m=mat(c, { emissive:c }); m.emissiveIntensity=glowK>1?2.4:1.2; glows.add(m); return m; };
export function boost(m) { m.color.setScalar(glowK>1?2.6:1); boosted.add(m); return m; }
export function setGlow(k) { glowK=k; for (const m of glows) m.emissiveIntensity=k>1?2.4:1.2; for (const m of boosted) m.color.setScalar(k>1?2.6:1); }
export function box(parent, w,h,d, material, x=0,y=0,z=0) {
  const m = new THREE.Mesh(boxGeo, typeof material==='number'?mat(material):material);
  m.scale.set(w,h,d); m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export function waveCloth(mesh, t, amp=1) {
  const pos=mesh.geometry.attributes.position;
  if (!mesh.userData.base) {
    mesh.userData.base=pos.array.slice();
    let mn=Infinity, mx=-Infinity;
    for (let i=0;i<pos.count;i++) { const x=pos.getX(i); if (x<mn) mn=x; if (x>mx) mx=x; }
    mesh.userData.xr=[mn,(mx-mn)||1];
  }
  const b=mesh.userData.base, [x0,xr]=mesh.userData.xr;
  for (let i=0;i<pos.count;i++) {
    const x=b[i*3], y=b[i*3+1], f=(x-x0)/xr;
    pos.setZ(i,(Math.sin(x*6-t*7+y*2.5)*0.07+Math.sin(x*11-t*11)*0.03+Math.sin(y*3+x*2-t*3.1)*.071)*f*amp);
    pos.setY(i,y-.122*f*f+Math.sin(x*5-t*6)*0.024*f*amp);
  }
  pos.needsUpdate=true;
  mesh.geometry.computeVertexNormals();
}
export function canvasTex(size, draw, repeat=1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat,repeat);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export const store = {
  get(k){ try { return JSON.parse(localStorage.getItem('razlom.'+k)); } catch { return null; } },
  set(k,v){ try { localStorage.setItem('razlom.'+k, JSON.stringify(v)); return true; } catch { return false; } }
};
