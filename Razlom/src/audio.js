let ctx=null, master=null, noise=null, engine=null;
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
    case 'pistol': hiss(2600,0.12,0.5*k); tone('square',320,60,0.1,0.18*k); break;
    case 'smg': hiss(3400,0.07,0.34*k); tone('square',240,80,0.06,0.12*k); break;
    case 'pulse': tone('sawtooth',900,120,0.13,0.2*k); hiss(5000,0.05,0.2*k,'highpass'); break;
    case 'shotgun': hiss(1500,0.3,0.8*k); tone('triangle',160,35,0.25,0.4*k); break;
    case 'bolt': tone('triangle',700,140,0.22,0.35*k); hiss(4000,0.08,0.2*k,'highpass'); break;
    case 'rocket': hiss(900,0.6,0.55*k); tone('sawtooth',130,50,0.5,0.2*k); break;
    case 'boom': hiss(520,1.1,1*k); tone('sine',110,22,0.9,0.8*k); break;
    case 'ice': tone('sine',1700,900,0.12,0.12*k); hiss(6000,0.1,0.2*k,'highpass'); break;
    case 'zap': tone('sawtooth',1400,200,0.18,0.14*k); hiss(3000,0.18,0.25*k,'bandpass'); break;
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
  }
}
export function engineSound(on, speed=0) {
  if (!ctx) return;
  if (on && !engine) {
    const o=ctx.createOscillator(), g=ctx.createGain(), f=ctx.createBiquadFilter();
    o.type='sawtooth'; f.type='lowpass'; f.frequency.value=380; g.gain.value=0.09;
    o.connect(f); f.connect(g); g.connect(master); o.start(); engine={o,g};
  }
  if (engine) {
    if (!on) { engine.o.stop(); engine=null; }
    else engine.o.frequency.setTargetAtTime(48+Math.abs(speed)*3, ctx.currentTime, 0.08);
  }
}
