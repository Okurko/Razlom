let ctx=null, master=null, noise=null, engine=null, amb=null, ambKind=null, ambTimer=null;
export const audio = { volume:0.7 };
export function initAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createDynamicsCompressor();
    const out = ctx.createGain(); out.gain.value = audio.volume;
    master.connect(out); out.connect(ctx.destination); audio.out = out;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    if (ambKind && ambKind!=='space') { const k=ambKind; ambKind=null; setAmbience(k); }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
}
export function setVolume(v){ audio.volume=v; if (audio.out) audio.out.gain.value=v; }
function env(vol, dur) {
  const g = ctx.createGain(), t = ctx.currentTime;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t+dur);
  g.connect(master); return g;
}
function tone(type, f0, f1, dur, vol) {
  const o = ctx.createOscillator(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  o.connect(env(vol,dur)); o.start(t); o.stop(t+dur);
}
function hiss(freq, dur, vol, type='lowpass') {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  s.connect(f); f.connect(env(vol,dur)); s.start(0, Math.random()*0.5, dur);
}
const last = {};
export function sfx(name, dist=0) {
  if (!ctx || ctx.state!=='running') return;
  const t = ctx.currentTime;
  if (last[name] && t-last[name] < 0.035) return;
  last[name] = t;
  const k = 1/(1+dist*0.07); if (k < 0.08) return;
  switch(name) {
    case 'pistol': hiss(2600,0.12,0.5*k); tone('square',320,60,0.1,0.18*k); tone('sine',140,45,0.09,0.22*k); hiss(5200,0.04,0.18*k,'highpass'); break;
    case 'smg': hiss(3400,0.07,0.34*k); tone('square',240,80,0.06,0.12*k); hiss(6000,0.03,0.12*k,'highpass'); tone('sine',110,50,0.05,0.1*k); break;
    case 'pulse': tone('sawtooth',900,120,0.13,0.2*k); tone('sine',1600,300,0.1,0.1*k); hiss(5000,0.05,0.2*k,'highpass'); break;
    case 'shotgun': hiss(1500,0.3,0.8*k); tone('triangle',160,35,0.25,0.4*k); tone('sine',90,35,0.28,0.4*k); hiss(3000,0.08,0.2*k,'bandpass'); break;
    case 'bolt': tone('triangle',700,140,0.22,0.35*k); tone('sine',180,70,0.12,0.15*k); hiss(4000,0.08,0.2*k,'highpass'); break;
    case 'rocket': hiss(900,0.6,0.55*k); hiss(1600,0.5,0.25*k,'bandpass'); tone('sawtooth',130,50,0.5,0.2*k); break;
    case 'boom': hiss(520,1.1,1*k); tone('sine',110,22,0.9,0.8*k); tone('sine',180,28,0.7,0.45*k); hiss(2400,0.25,0.3*k,'highpass'); break;
    case 'ice': tone('sine',1700,900,0.12,0.12*k); tone('sine',2300,1400,0.08,0.06*k); hiss(6000,0.1,0.2*k,'highpass'); break;
    case 'zap': tone('sawtooth',1400,200,0.18,0.14*k); tone('square',2400,500,0.07,0.08*k); hiss(3000,0.18,0.25*k,'bandpass'); break;
    case 'swing': hiss(900,0.14,0.35*k,'bandpass'); break;
    case 'thud': tone('sine',130,45,0.14,0.45*k); hiss(700,0.08,0.3*k); break;
    case 'grab': tone('sine',180,520,0.2,0.22*k); break;
    case 'punt': tone('sine',420,60,0.25,0.4*k); hiss(1200,0.15,0.3*k); break;
    case 'hit': tone('square',1500,1100,0.04,0.1); break;
    case 'kill': tone('square',900,1800,0.1,0.1); break;
    case 'hurt': tone('sawtooth',190,80,0.18,0.25); break;
    case 'pickup': tone('sine',520,1300,0.18,0.25); break;
    case 'click': tone('square',700,500,0.04,0.08); break;
    case 'reload': hiss(2200,0.06,0.3); setTimeout(()=>hiss(3000,0.07,0.3),220); break;
    case 'wave': tone('sawtooth',220,440,0.6,0.2); break;
    case 'bounce': tone('sine',150,600,0.3,0.3*k); break;
    case 'empty': tone('square',900,500,0.05,0.12); hiss(3000,0.03,0.1,'highpass'); break;
    case 'draw': hiss(2800,0.06,0.25); setTimeout(()=>tone('square',500,220,0.06,0.14),45); setTimeout(()=>hiss(1800,0.05,0.2),110); break;
    case 'step': hiss(480,0.09,0.16); tone('sine',95,55,0.07,0.06); break;
    case 'jump': hiss(900,0.14,0.1,'bandpass'); break;
    case 'land': tone('sine',120,45,0.12,0.22); hiss(500,0.1,0.14); break;
    case 'heal': tone('sine',660,990,0.14,0.12*k); setTimeout(()=>tone('sine',990,1320,0.12,0.1*k),90); break;
    case 'squeak': tone('sine',900,1500,0.08,0.22*k); setTimeout(()=>tone('sine',1300,800,0.09,0.18*k),70); break;
    case 'unlock': tone('sine',660,660,0.16,0.14); setTimeout(()=>tone('sine',880,880,0.16,0.14),110); setTimeout(()=>tone('sine',1320,1320,0.24,0.14),220); break;
  }
}
export function setAmbience(kind) {
  if (ambKind===kind) return;
  ambKind=kind;
  if (amb) { try { amb.src.stop(); amb.lfo.stop(); } catch {} amb=null; }
  if (ambTimer) { clearTimeout(ambTimer); ambTimer=null; }
  if (!ctx || !kind || kind==='space') return;
  const conf={
    wind:{type:'lowpass',freq:420,gain:0.05}, forest:{type:'bandpass',freq:700,gain:0.028},
    city:{type:'lowpass',freq:220,gain:0.05}, swamp:{type:'lowpass',freq:300,gain:0.04},
    winter:{type:'lowpass',freq:600,gain:0.065}, night:{type:'bandpass',freq:1200,gain:0.012},
    rain:{type:'bandpass',freq:1800,gain:0.07}
  }[kind]||{type:'lowpass',freq:400,gain:0.04};
  const src=ctx.createBufferSource(); src.buffer=noise; src.loop=true;
  const f=ctx.createBiquadFilter(); f.type=conf.type; f.frequency.value=conf.freq;
  const g=ctx.createGain(); g.gain.value=conf.gain;
  const lfo=ctx.createOscillator(), lg=ctx.createGain();
  lfo.frequency.value=0.07; lg.gain.value=conf.gain*0.5;
  lfo.connect(lg); lg.connect(g.gain);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(); lfo.start();
  amb={src,lfo};
  if (kind==='forest'||kind==='swamp') {
    const chirp=()=>{
      if (ambKind!==kind||!amb) return;
      if (kind==='forest') tone('sine',2200+Math.random()*1200,3200,0.09,0.045);
      else tone('square',95,70,0.09,0.03);
      ambTimer=setTimeout(chirp,1500+Math.random()*4500);
    };
    ambTimer=setTimeout(chirp,1200);
  }
}
export function engineSound(on, speed=0) {
  if (!ctx) return;
  if (on && !engine) {
    const o=ctx.createOscillator(), g=ctx.createGain(), f=ctx.createBiquadFilter();
    o.type='sawtooth'; f.type='lowpass'; f.frequency.value=380; g.gain.value=0.09;
    o.connect(f); f.connect(g); g.connect(master); o.start();
    const ns=ctx.createBufferSource(); ns.buffer=noise; ns.loop=true;
    const nf=ctx.createBiquadFilter(), ng=ctx.createGain();
    nf.type='bandpass'; nf.frequency.value=300; ng.gain.value=0.16;
    ns.connect(nf); nf.connect(ng); ng.connect(g); ns.start();
    engine={o,g,ns};
  }
  if (engine) {
    if (!on) { try { engine.o.stop(); engine.ns.stop(); } catch {} engine=null; }
    else engine.o.frequency.setTargetAtTime(48+Math.abs(speed)*3, ctx.currentTime, 0.08);
  }
}
// генеративная спокойная музыка: пады по кругу аккордов + редкие пентатонные плёссики
let musicTimer=null, musicNext=0, musicStep=0;
function mtone(type,f,t0,dur,vol,attack=0.02) {
  const o=ctx.createOscillator(), g=ctx.createGain();
  o.type=type; o.frequency.value=f;
  g.gain.setValueAtTime(0,t0);
  g.gain.linearRampToValueAtTime(vol,t0+attack);
  g.gain.exponentialRampToValueAtTime(0.001,t0+dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0+dur+0.05);
}
function scheduleMusicStep(t,step) {
  const roots=[130.81,110,87.31,98], bar=Math.floor(step/16)%4, root=roots[bar];
  if (step%16===0) for (const f of [root,root*1.5,root*2,root*2.52]) mtone('triangle',f,t,6.8,0.016,1.4);
  if (step%16===0) mtone('sine',root,t,3.2,0.05,0.05);
  if (Math.random()<0.5) {
    const scale=[1,1.125,1.26,1.5,1.68,2,2.25,2.52];
    mtone('sine',root*4*scale[Math.floor(Math.random()*scale.length)],t,0.55,0.032,0.012);
  }
  if (step%2===1&&Math.random()<0.4) {
    const s=ctx.createBufferSource(), f=ctx.createBiquadFilter(), g=ctx.createGain();
    s.buffer=noise; f.type='highpass'; f.frequency.value=6000;
    g.gain.setValueAtTime(0.012,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.06);
    s.connect(f); f.connect(g); g.connect(master); s.start(t,Math.random()*0.5,0.08);
  }
}
export function setMusic(on) {
  if (on&&!musicTimer) {
    if (!ctx) return;
    musicNext=ctx.currentTime+0.1; musicStep=0;
    musicTimer=setInterval(()=>{
      while (musicNext<ctx.currentTime+0.35) { scheduleMusicStep(musicNext,musicStep); musicStep++; musicNext+=0.42; }
    },180);
  } else if (!on&&musicTimer) { clearInterval(musicTimer); musicTimer=null; }
}
