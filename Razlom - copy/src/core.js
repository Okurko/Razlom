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
  opt:{ ignore:false, noai:false, slowmo:false, fly:false, god:false, follow:true, night:false, shake:true, invertY:false },
  player:{ pos:V(0,0,20), vel:V(), hw:0.4, h:1.8, onGround:false, yaw:0, pitch:0, hp:100, ap:100, team:'free', vehicle:null, dead:false, isPlayer:true },
  shake:0, kills:0, undo:[], fuses:[],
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
export const glow = c => mat(c, { emissive:c, emissiveIntensity:1.4 });
export function box(parent, w,h,d, material, x=0,y=0,z=0) {
  const m = new THREE.Mesh(boxGeo, typeof material==='number'?mat(material):material);
  m.scale.set(w,h,d); m.position.set(x,y,z); m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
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
