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
  dc.onopen=()=>{ try { handler&&handler({type:'_open'},id); } catch {} };
  dc.onclose=()=>{ try { handler&&handler({type:'_dc',_close:true},id); } catch {} };
}
function waitIce(pc) {
  return new Promise(res=>{
    if (pc.iceGatheringState==='complete') return res();
    pc.addEventListener('icegatheringstatechange',()=>{ if (pc.iceGatheringState==='complete') res(); });
    setTimeout(res,3000);
  });
}
const enc=o=>btoa(JSON.stringify(o));
const dec=s=>JSON.parse(atob(s.trim()));
export async function netHostCreate() {
  try {
    const id=Math.random().toString(36).slice(2,7);
    const pc=new RTCPeerConnection(RTC_CONF);
    const dc=pc.createDataChannel('game');
    wire(dc,id);
    peers.set(id,{pc,dc});
    G.netRole='host';
    await pc.setLocalDescription(await pc.createOffer());
    await waitIce(pc);
    return enc({id,sdp:pc.localDescription});
  } catch { return null; }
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
  try {
    const {id,sdp}=dec(code);
    guestPc=new RTCPeerConnection(RTC_CONF);
    guestPc.ondatachannel=ev=>{
      guestDc=ev.channel;
      wire(guestDc,'host');
    };
    await guestPc.setRemoteDescription(sdp);
    await guestPc.setLocalDescription(await guestPc.createAnswer());
    await waitIce(guestPc);
    G.netRole='guest';
    return enc({id,sdp:guestPc.localDescription});
  } catch { return null; }
}
export function netSend(obj) {
  try { if (guestDc&&guestDc.readyState==='open') guestDc.send(JSON.stringify(obj)); } catch {}
}
export function netSendTo(id,obj) {
  const pe=peers.get(id);
  try { if (pe&&pe.dc.readyState==='open') pe.dc.send(JSON.stringify(obj)); } catch {}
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
