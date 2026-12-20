import {G,clamp} from './core.js';
let ctx=null, master=null, noise=null, engine=null, amb=null, ambKind=null, ambTimer=null;
export const audio = { volume:0.7 };
export function initAudio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createDynamicsCompressor();
    const out = ctx.createGain(); out.gain.value = audio.mute?0:audio.volume;
    master.connect(out);
    master.threshold.value=-15;master.ratio.value=5;
    const delay=ctx.createDelay(.4),tone=ctx.createBiquadFilter(),decay=ctx.createGain();
    delay.delayTime.value=.148;tone.frequency.value=2140;decay.gain.value=.115;
    master.connect(delay);delay.connect(tone);tone.connect(decay);decay.connect(out); out.connect(ctx.destination); audio.out = out;
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1;
    if (ambKind && ambKind!=='space') { const k=ambKind; ambKind=null; setAmbience(k); }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
}
export function setMute(m){audio.mute=m;setVolume(audio.volume)}
export function setVolume(v){ audio.volume=v; if (audio.out) audio.out.gain.setTargetAtTime(audio.mute?0:v,ctx.currentTime,.018); }
let pan=0;
function output(g){
  if(!pan||!ctx.createStereoPanner){g.connect(master);return}
  const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(master)
}
function env(vol, dur) {
  const g = ctx.createGain(), t = ctx.currentTime;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t+dur);
  output(g); return g;
}
function tone(type, f0, f1, dur, vol) {
  const o = ctx.createOscillator(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  o.connect(env(vol,dur)); o.start(t); o.stop(t+dur);
}
function hiss(freq, dur, vol, type='lowpass') {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = type; f.frequency.value = freq;
  s.connect(f); f.connect(env(vol,dur)); s.loop=true;s.start(0, Math.random()*0.5, dur);
}
const last = {};
export function sfx(name, dist=0,pos=null) {
  if (!ctx || ctx.state!=='running') return;
  const t = ctx.currentTime;
  if (last[name] && t-last[name] < 0.035) return;
  last[name] = t;
  const k = 1/(1+dist*0.07); if (k < 0.08) return;
  const pl=G.player;
  pan=pos?clamp(((pos.x-pl.pos.x)*Math.cos(pl.yaw)-(pos.z-pl.pos.z)*Math.sin(pl.yaw))/Math.max(3,dist),-.88,.88):0;
  switch(name) {
    case 'rail':tone('sine',175,34,.58,.66);tone('triangle',2200,65,.34,.29);hiss(5200,.18,.7);hiss(600,.69,.36);break;
    case 'vortex':tone('triangle',82,720,.42,.3);tone('sine',68,42,1.8,.4);hiss(300,.63,.27);break;
    case 'flame':hiss(880,.28,.55);hiss(4200,.14,.2,'bandpass');tone('sine',73+Math.random()*12,50,.19,.12);break;
    case 'dash':hiss(1500,.32,.5);tone('triangle',260,50,.26,.18);break;
    case 'nova':tone('sine',172,29,.77,.68);tone('triangle',85,1400,.34,.11);hiss(1900,.55,.42);break;
    case 'warning':for(const x of [0,.18,.36])mtone('triangle',392,t+x,.135,.16,.006);break;
    case 'hatch':tone('sawtooth',122,42,.45,.13*k);hiss(630,.58,.32*k);break;
    case 'upgrade':case 'victory':(name==='upgrade'?[392,587,784]:[147,220,294,349,440,587,880]).forEach((f,i)=>{mtone('triangle',f,t+i*.115,.84,.17);mtone('sine',f*.5,t+i*.115,.98,.13)});break;
    case 'critical':tone('triangle',2200,1500,.12,.14);tone('sine',720,1370,.09,.12);break;
    case 'heart':tone('sine',88,42,.25,.16);mtone('sine',65,t+.17,.17,.1);break;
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
    case 'hit': tone('triangle',1500,1100,0.05,0.09); break;
    case 'kill': tone('sine',690,1450,0.13,0.12); break;
    case 'hurt': tone('sawtooth',190,80,0.18,0.25); break;
    case 'pickup': tone('sine',520,1300,0.18,0.25); break;
    case 'click': tone('square',700,500,0.04,0.08); break;
    case 'rustle': hiss(670,.145,.13,'bandpass');break;
    case 'releaseCatch': hiss(4900,.022,.25);tone('triangle',1350,490,.032,.101);break;
    case 'extract': hiss(1890,.128,.21,'bandpass');tone('triangle',317,159,.08,.114);break;
    case 'fetch': hiss(1150,.145,.18,'bandpass');hiss(620,.064,.227);break;
    case 'guide': hiss(2700,.064,.164);tone('triangle',550,250,.061,.064);break;
    case 'insert': hiss(1920,.079,.314);tone('sine',230,67,.071,.321);tone('triangle',1487,603,.031,.14);break;
    case 'boltPull': hiss(3381,.117,.25,'bandpass');tone('triangle',529,178,.107,.125);break;
    case 'boltCatch': hiss(5432,.043,.285);tone('sine',316,94,.068,.24);tone('triangle',1249,880,.064,.099);break;
    case 'powerDown': tone('sine',665,163,.193,.128);hiss(1471,.1,.15);break;
    case 'powerUp': tone('sine',210,972,.23,.114);tone('triangle',460,1924,.177,.043);break;
    case 'pressure': hiss(3660,.239,.267,'bandpass');tone('triangle',708,216,.1,.052);break;
    case 'links': hiss(4110,.124,.185);tone('triangle',1980,352,.113,.103);break;
    case 'bowPull': tone('triangle',112,388,.28,.115);hiss(1382,.247,.175,'bandpass');break;
    case 'drum': tone('sine',181,84,.188,.208);hiss(1701,.149,.204);break;
    case 'wave': tone('sawtooth',220,440,0.6,0.2); break;
    case 'bounce': tone('sine',150,600,0.3,0.3*k); break;
    case 'empty': tone('square',900,500,0.05,0.12); hiss(3000,0.03,0.1,'highpass'); break;
    case 'draw': hiss(2800,0.06,0.25); setTimeout(()=>tone('square',500,220,0.06,0.14),45); setTimeout(()=>hiss(1800,0.05,0.2),110); break;
    case 'step':{
      const snow=['rift','winter','ice'].includes(G.map),grass=['forest','swamp','village'].includes(G.map);
      const f=1+Math.random()*.2;
      hiss((snow?2100:grass?1250:640)*f,snow?.2:.11,snow?.16:.21);
      tone('sine',115*f,45,.1,.1);
      if(!snow&&!grass)tone('triangle',487*f,256,.052,.045);
      if(grass||snow)hiss(3400,.17,.073,'bandpass');break;}
    case 'jump': hiss(900,0.14,0.1,'bandpass'); break;
    case 'land': tone('sine',120,45,0.12,0.22); hiss(500,0.1,0.14); break;
    case 'heal': tone('sine',660,990,0.14,0.12*k); setTimeout(()=>tone('sine',990,1320,0.12,0.1*k),90); break;
    case 'squeak': tone('sine',900,1500,0.08,0.22*k); setTimeout(()=>tone('sine',1300,800,0.09,0.18*k),70); break;
    case 'unlock': tone('sine',660,660,0.16,0.14); setTimeout(()=>tone('sine',880,880,0.16,0.14),110); setTimeout(()=>tone('sine',1320,1320,0.24,0.14),220); break;
  }
  pan=0;
}
export function setAmbience(kind) {
  if (ambKind===kind) return;
  ambKind=kind;
  if (amb) { try { amb.src.stop(); amb.lfo.stop(); } catch {} amb=null; }
  if (ambTimer) { clearTimeout(ambTimer); ambTimer=null; }
  if (!ctx || !kind || kind==='space') return;
  const conf={
    rift:{type:'bandpass',freq:360,gain:.093},wind:{type:'lowpass',freq:420,gain:0.05}, forest:{type:'bandpass',freq:700,gain:0.028},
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
// Музыка. Синтезатор, секвенсор и динамические ударные
let musicTimer=null, musicNext=0, musicStep=0;
function mtone(type,f,t0,dur,vol,attack=0.02) {
  const o=ctx.createOscillator(), g=ctx.createGain();
  o.type=type; o.frequency.value=f;
  g.gain.setValueAtTime(0,t0);
  g.gain.linearRampToValueAtTime(vol,t0+attack);
  g.gain.exponentialRampToValueAtTime(0.001,t0+dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0+dur+0.05);
}

let intensity=0,heartbeat=0, musicBus;
export function mixBattle(dt){
  const threats=G.ents.some(e=>e.team!=='free'&&e.team!=='neutral'&&e.pos.distanceToSquared(G.player.pos)<1600);
  const value=G.raid?.stage===3?1:threats?.82:G.wave.on||G.raid?.38:.08;
  intensity+=(value-intensity)*Math.min(1,dt*1.45);
  if(G.player.hp<26&&!G.player.dead&&(heartbeat-=dt)<=0){heartbeat=.87;sfx('heart')}
}
function note(f,t,d,v,kind='triangle',sweep=0,attack=.012){
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type=kind;o.frequency.setValueAtTime(f,t);
  if(sweep)o.frequency.exponentialRampToValueAtTime(sweep,t+d*.6);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+attack);
  g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(g);g.connect(musicBus);o.start(t);o.stop(t+d);
}
function hat(t,d,v,hz){
  const o=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();
  o.buffer=noise;f.type='highpass';f.frequency.value=hz;
  g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
  o.connect(f);f.connect(g);g.connect(musicBus);o.start(t,.23,d);
}
function scheduleMusicStep(t,i){
  const beat=i%16,root=[73.416,73.416,58.27,65.41,49,58.27,73.416,65.41][Math.floor(i/16)%8],k=intensity;
  if(!beat)for(const m of [1,1.5,2,3])note(root*m,t,5.8,.028,'triangle',0,.6);
  if(i%4===0||k>.44&&beat%4===3)note(root*(i%8===7?2:1),t,.49,.05+.08*k);
  if(i%2===0){
    const scale=[1,1.5,2,2.25,3,2,1.5,2.25];
    note(root*scale[beat/2]*3,t,.48,.016+.016*k,'sine');
  }
  if(k<.17)return;
  if([0,6,8,11].includes(beat)||k>.9&&beat===14)note(138,t,.31,.21*k,'sine',36,.003);
  if(beat===4||beat===12){hat(t,.21,.065*k,1100);note(214,t,.12,.08*k,'triangle',106)}
  if(beat%2===0||k>.86)hat(t,.07,.032*k,6100);
}
export function setMusic(on){
  if(!ctx)return;
  if(on&&!musicTimer){
    musicBus=ctx.createGain();musicBus.connect(master);
    musicNext=ctx.currentTime+.04;musicStep=0;
    musicTimer=setInterval(()=>{
      if(ctx.state!=='running'||document.hidden)return;
      if(musicNext<ctx.currentTime)musicNext=ctx.currentTime+.02;
      while(musicNext<ctx.currentTime+.25){
        scheduleMusicStep(musicNext,musicStep++);
        musicNext+=.144;
      }
    },85);
  }else if(!on&&musicTimer){
    clearInterval(musicTimer);musicTimer=null;
    const old=musicBus;old.gain.setTargetAtTime(.0001,ctx.currentTime,.06);
    setTimeout(()=>old.disconnect(),500);
  }
}
