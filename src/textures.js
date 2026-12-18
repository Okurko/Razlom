// Процедурные текстуры с картами нормалей: бесшовный шум, никаких внешних файлов.
import { THREE } from './core.js';
function lattice(seed) {
  const p=new Float32Array(65536); let s=seed*9301+49297;
  for (let i=0;i<p.length;i++) { s=(s*9301+49297)%233280; p[i]=s/233280; }
  return (x,y,period)=>{
    const xi=Math.floor(x), yi=Math.floor(y), fx=x-xi, fy=y-yi;
    const at=(a,b)=>p[(((b%period)+period)%period)*256+(((a%period)+period)%period)];
    const u=fx*fx*(3-2*fx), v=fy*fy*(3-2*fy);
    return (at(xi,yi)*(1-u)+at(xi+1,yi)*u)*(1-v)+(at(xi,yi+1)*(1-u)+at(xi+1,yi+1)*u)*v;
  };
}
const noise=lattice(7);
export function fbm(u,v,base=4,oct=5) {
  let sum=0, amp=0.5, f=base;
  for (let i=0;i<oct;i++) { sum+=noise(u*f,v*f,f)*amp; amp*=0.5; f*=2; }
  return sum/(1-Math.pow(0.5,oct));
}
const KINDS={
  // каждая функция: (u,v) -> [высота, яркость]
  concrete(u,v) {
    const n=fbm(u,v,8), g=fbm(v,u,64,2), seam=Math.min((u*2)%1,1-(u*2)%1,(v*2)%1,1-(v*2)%1)<0.008;
    return [seam?0:0.55+n*0.25+g*0.12, seam?0.55:0.82+n*0.3+(g-0.5)*0.25];
  },
  asphalt(u,v) {
    const g=fbm(u,v,96,2), n=fbm(u,v,4), crack=Math.abs(fbm(v,u,5,4)-0.5)<0.006;
    return [crack?0.1:0.4+g*0.5, crack?0.55:0.72+g*0.55+(n-0.5)*0.35];
  },
  snow(u,v) { const n=fbm(u,v,5), g=fbm(u,v,128,1); return [n*0.9+g*0.1, 0.9+n*0.16+(g>0.82?0.2:0)]; },
  sand(u,v) {
    const n=fbm(u,v,6), r=Math.sin((v*14+n*3)*Math.PI*2)*0.5+0.5, g=fbm(u,v,128,1);
    return [r*0.35+n*0.5+g*0.15, 0.78+n*0.34+r*0.08+(g-0.5)*0.2];
  },
  grass(u,v) {
    const n=fbm(u,v,5), blade=fbm(u,v,96,2), patch=fbm(v,u,14,3);
    return [0.4+blade*0.6, 0.7+n*0.32+(blade-0.5)*0.5+(patch-0.5)*0.35];
  },
  rock(u,v) {
    const n=fbm(u,v,4,6), strata=fbm(v*0.3,v,9,3), crack=Math.abs(fbm(v,u,6,4)-0.5)<0.012;
    return [crack?0:n, (crack?0.55:0.7+n*0.45)+(strata-0.5)*0.55];
  },
  metal(u,v) {
    const seam=Math.min((u*2)%1,1-(u*2)%1,(v*2)%1,1-(v*2)%1), rivet=Math.hypot(((u*16)%1)-0.5,((v*2)%1)-0.06)<0.14||Math.hypot(((u*2)%1)-0.06,((v*16)%1)-0.5)<0.14;
    const n=fbm(u,v,6), streak=fbm(u,v*0.08,24,3);
    return [seam<0.01?0:rivet?1:0.6+n*0.05, seam<0.01?0.55:0.86+(n-0.5)*0.3+(streak-0.5)*0.35];
  }
};
const cache={};
export function surface(kind, size=512, strength=2.5) {
  const key=kind+':'+size+':'+strength;
  if (cache[key]) return cache[key];
  const f=KINDS[kind], h=new Float32Array(size*size);
  const make=()=>{ const c=document.createElement('canvas'); c.width=c.height=size; return c; };
  const cc=make(), nc=make(), ci=new ImageData(size,size), ni=new ImageData(size,size);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const [height,light]=f(x/size,y/size), i=y*size+x;
    h[i]=height; const l=Math.min(255,light*225);
    ci.data.set([l,l,l,255],i*4);
  }
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const at=(a,b)=>h[((b+size)%size)*size+((a+size)%size)];
    const dx=(at(x-1,y)-at(x+1,y))*strength, dy=(at(x,y+1)-at(x,y-1))*strength, l=Math.hypot(dx,dy,1);
    ni.data.set([(dx/l*0.5+0.5)*255,(dy/l*0.5+0.5)*255,(1/l*0.5+0.5)*255,255],(y*size+x)*4);
  }
  cc.getContext('2d').putImageData(ci,0,0); nc.getContext('2d').putImageData(ni,0,0);
  const tex=(c,srgb)=>{ const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8; if (srgb) t.colorSpace=THREE.SRGBColorSpace; return t; };
  return cache[key]={ map:tex(cc,true), normalMap:tex(nc,false) };
}
