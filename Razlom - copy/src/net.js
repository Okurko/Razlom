import { G } from './core.js';
// P2P WebRTC мультиплеер с ручной сигнализацией кодами (без сервера).
// Хост: netHostCreate() -> код приглашения; netHostComplete(ответ) -> подключение.
// Гость: netGuestJoin(код) -> ответный код. Сообщения: JSON через DataChannel.
const peers=new Map();
const RTC_CONF={iceServers:[{urls:'stun:stun.l.google.com:19302'},{urls:'stun:stun1.l.google.com:19302'}]};
let guestPc=null, guestDc=null, handler=null;
export function netInit(fn) { handler=fn; }
function wire(dc,id) {
  dc.onmessage=ev=>{ try { handler&&handler(JSON.parse(ev.data),id); } catch {} };
  let ready=false;
  dc.onopen=()=>{if(ready)return;ready=true;handler?.({type:'_open'},id)};
  if(dc.readyState==='open')queueMicrotask(dc.onopen);
  dc.onclose=()=>{ try { handler&&handler({type:'_dc',_close:true},id); } catch {} };
}
function waitIce(pc) {
  return new Promise(resolve=>{
    let timer;
    function end(){
      pc.removeEventListener('icegatheringstatechange',check);
      clearTimeout(timer);
      resolve(!!pc.localDescription?.sdp?.includes('a=candidate:'));
    }
    function check(){if(pc.iceGatheringState==='complete'||pc.signalingState==='closed')end()}
    timer=setTimeout(end,5500);
    pc.addEventListener('icegatheringstatechange',check);check();
  });
}
const enc=o=>btoa(JSON.stringify(o));
const dec=s=>JSON.parse(atob(s.trim()));
export async function netHostCreate(){
  if(G.netRole==='guest')return null;
  const id=Math.random().toString(36).slice(2,9);
  let pc;
  try{
    pc=new RTCPeerConnection(RTC_CONF);
    const dc=pc.createDataChannel('game');
    wire(dc,id);peers.set(id,{pc,dc});G.netRole='host';
    await pc.setLocalDescription(await pc.createOffer());
    if(!await waitIce(pc)||!peers.has(id))throw Error();
    return enc({id,sdp:pc.localDescription});
  }catch{
    peers.delete(id);pc?.close();if(!peers.size&&G.netRole==='host')G.netRole=null;return null;
  }
}
export async function netHostComplete(code) {
  try {
    const {id,sdp}=dec(code), pe=peers.get(id);
    if (!pe) return false;
    await pe.pc.setRemoteDescription(sdp);
    return true;
  } catch { return false; }
}
export async function netGuestJoin(code) {
  if(G.netRole||guestPc)return null;
  let pc;
  try {
    const {id,sdp}=dec(code);
    pc=guestPc=new RTCPeerConnection(RTC_CONF);
    pc.ondatachannel=ev=>{guestDc=ev.channel;wire(guestDc,'host')};
    await pc.setRemoteDescription(sdp);
    await pc.setLocalDescription(await pc.createAnswer());
    if(!await waitIce(pc)||pc!==guestPc)throw Error();
    G.netRole='guest';
    return enc({id,sdp:pc.localDescription});
  }catch{
    pc?.close();if(guestPc===pc)guestPc=null;return null;
  }
}
export function netSend(obj) {
  try { if (guestDc&&guestDc.readyState==='open') guestDc.send(JSON.stringify(obj)); } catch {}
}
export function netSendTo(id,obj) {
  const pe=peers.get(id);
  try { if(pe&&pe.dc.readyState==='open'&&(obj.type!=='snap'||pe.dc.bufferedAmount<131072)) pe.dc.send(JSON.stringify(obj)); } catch {}
}
export function netBroadcast(obj,excludeId) {
  const s=JSON.stringify(obj);
  for (const [id,pe] of peers) {
    if (id===excludeId) continue;
    try { if (pe.dc.readyState==='open') pe.dc.send(s); } catch {}
  }
}
export function netDisconnectAll() {
  for (const [id,pe] of peers) {
    try { handler&&handler({type:'_dc',_close:true},id); } catch {}
    try { pe.dc.close(); pe.pc.close(); } catch {}
  }
  peers.clear();
  try { if (guestDc) guestDc.onclose=null; guestDc?.close(); guestPc?.close(); } catch {}
  guestDc=null; guestPc=null;
  G.netRole=null;
}
