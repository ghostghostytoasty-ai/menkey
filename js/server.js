// The rules of one server: who is in it, the waiting clock, who is The Hollow, who is dead. It runs in the headset of one player (the host).
// It knows nothing about pictures or connections, so it can be tested alone and could move to a real server later.
import{COLORS}from"./actors.js";
import{SLOT,monster}from"./shop.js";
export const MAX=20,WAIT=25,LONG=240,REST=7;
const PLACES={ware:1,lobby:1,hunt:1,sand:1,town:1},plain=s=>s.replace(/ /g,"").replace(/0/g,"O").replace(/3/g,"E").replace(/1/g,"I");
// voices: how far one can be heard. Talking 18 m, a scream up to 45 m. Loudness goes over the net as 0 to 255
export const loudness=r=>Math.max(0,Math.min(255,Math.round(r*600))),reach=lv=>18+27*Math.max(0,Math.min(1,(lv-70)/80));
export const reserved=n=>/OWNER|CREATOR|ADMIN/.test(plain(n));
export function tidy(m){                                                            // what others send is never trusted: only known colors, things and letters come through
  const o={},s=v=>typeof v==="string"?v:"";let n=s(m.name).toUpperCase().replace(/[^A-Z0-9 ]/g,"").trim().slice(0,12);if(!n||reserved(n)&&!m.sig)n="MONKEY";o.name=n;o.color=Object.hasOwn(COLORS,s(m.color))?m.color:"Green";o.wear={};if(m.wear&&typeof m.wear==="object")for(const k in SLOT)if(m.wear[SLOT[k]]===k)o.wear[SLOT[k]]=k;
  o.og=!!m.og;o.a=m.a?1:0;o.pid=s(m.pid).slice(0,24);o.title=m.title==="OWNER"||m.title==="CREATOR"?m.title:"";o.sig=o.title?s(m.sig).slice(0,120):"";return o}
export class Server{
  constructor(out,snap){this.out=out;this.ps=new Map();this.pose=new Map();this.vc=new Map();this.lim=new Map();this.T=0;this.dirty=true;this.send=0;this.sec=0;this.seq=0;this.bad=new Set();this.r={n:0,ph:"idle",clock:0,mon:0,in:[],dead:[],seed:1,res:""};this.last=0;
    if(snap){Object.assign(this.r,snap.r);this.r.in=[...snap.r.in];this.r.dead=[...snap.r.dead];this.old=new Map(snap.ps.map(p=>[p.nid,p]));this.seq=Math.max(0,...snap.ps.map(p=>p.j));this.hold=9}}      // hold: after a change of host everybody gets a few seconds to come back before the round is judged
  get count(){return this.ps.size}  by(n){for(const p of this.ps.values())if(p.n===n)return p}
  free(){const u=new Set([...this.ps.values()].map(p=>p.n));if(this.old)for(const p of this.old.values())u.add(p.n);for(let i=1;i<255;i++)if(!u.has(i))return i}
  join(nid,m){const t=tidy(m);if(this.bad.has(t.pid)&&t.pid)return"kicked";if(this.ps.size>=MAX&&!this.ps.has(nid))return"full";const o=this.ps.get(nid)||this.old&&this.old.get(nid);if(this.old)this.old.delete(nid);const p={...t,nid,n:o?o.n:this.free(),j:o?o.j:++this.seq,place:o?o.place:PLACES[m.place]&&m.place!=="hunt"&&m.place!=="lobby"?m.place:"ware",rep:new Set()};this.ps.set(nid,p);this.out.to(nid,{t:"you",n:p.n});this.dirty=true;return""}
  // said = left on purpose. Otherwise it may be only the Wi-Fi: the place is kept for 8 seconds
  gone(nid,said){const p=this.ps.get(nid);if(!p)return;if(!said){p.away=8;return}this.ps.delete(nid);this.pose.delete(nid);this.vc.delete(nid);this.lim.delete(nid);this.quit(p.n);for(const q of this.ps.values())q.rep.delete(p.n);this.dirty=true}
  left(nid){const p=this.old&&this.old.get(nid);if(p){this.old.delete(nid);this.quit(p.n)}}      // the old host said goodbye: it does not come back
  quit(n){const r=this.r;r.in=r.in.filter(i=>i!==n);r.dead=r.dead.filter(i=>i!==n);this.dirty=true;if(r.ph==="wait"){if(!this.at("lobby").length)this.idle();else if(r.mon===n)this.draw()}}
  at(place){return[...this.ps.values()].filter(p=>p.place===place)}
  check(){const L=this.at("lobby"),r=this.r;if(L.length>1&&(this.few===undefined||this.few<2||!L.some(p=>p.n===r.mon))||r.mon&&!L.some(p=>p.n===r.mon))this.draw()}      // is The Hollow still here? If not, draw again
  idle(){Object.assign(this.r,{ph:"idle",clock:0,mon:0,in:[],dead:[]});this.dirty=true}
  // who is The Hollow? Alone you take turns, together it is drawn
  draw(){const L=this.at("lobby"),r=this.r;if(L.length<2){const a=L[0];r.mon=a&&(a.og?r.n%3!==0:r.n%2===1)?a.n:0}else r.mon=monster(L.map(p=>({id:p.n,og:p.og})),this.last);this.few=L.length;this.dirty=true}
  wait(){const r=this.r;Object.assign(r,{n:r.n+1,ph:"wait",clock:WAIT,in:[],dead:[],seed:1+Math.floor(Math.random()*1e6)});this.sec=0;this.end=0;this.draw()}
  over(res){const r=this.r;r.ph="over";r.clock=REST;r.res=res;this.dirty=true}
  from(nid,m){const p=this.ps.get(nid),r=this.r;if(!p||!m)return;
    if(m.t==="set"){Object.assign(p,tidy(m));this.dirty=true}
    else if(m.t==="at"){if(!PLACES[m.p]||m.p==="lobby"||m.p==="hunt")return;const was=p.place;p.place=m.p;if(was==="lobby"||was==="hunt")this.quit(p.n);this.dirty=true}
    else if(m.t==="play"){if(p.place==="lobby"||p.place==="hunt")return;p.place="lobby";this.dirty=true;if(r.ph==="idle")this.wait();else if(r.ph==="wait"){if(this.few<2)this.draw()}else if(r.in.length<2){for(const q of this.at("hunt"))q.place="lobby";this.wait()}}      // somebody played alone: that round stops, so friends do not have to wait 4 minutes
    else if(m.t==="dead"){const n=m.n|0;if(r.ph==="hunt"&&(p.n===r.mon||p.n===n)&&n!==r.mon&&r.in.includes(n)&&!r.dead.includes(n)){r.dead.push(n);this.dirty=true}}
    else if(m.t==="rep"){const q=this.by(m.n|0);if(!q||q===p)return;m.on?q.rep.add(p.n):q.rep.delete(p.n);if(q.rep.size>=Math.max(2,Math.ceil((this.ps.size-1)*.5))&&q.nid!==this.out.me){if(q.pid)this.bad.add(q.pid);this.out.to(q.nid,{t:"kick"});this.out.kick(q.nid);this.gone(q.nid,true)}}      // half of the others reported this player: out
    else if(m.t==="ev"){const o={...m,f:p.n};for(const q of this.ps.values())if(q!==p&&q.place===p.place&&(p.place!=="sand"&&p.place!=="town"))this.out.to(q.nid,o)}}
  // voices go only to players who are near enough, and to nobody more than the 5 nearest at once. The dead talk only to the dead
  hears(q,p){const r=this.r;return q.place===p.place&&(p.place!=="hunt"||r.ph!=="hunt"||!r.dead.includes(p.n)||r.dead.includes(q.n))}
  far(a,b){const p=this.pose.get(a.nid),q=this.pose.get(b.nid);if(!p||!q)return 0;const x=p.x-q.x,y=p.y-q.y,z=p.z-q.z;return Math.sqrt(x*x+y*y+z*z)/1000}
  voice(p,b){if(b.length<7||b.length>420||p.place==="sand"||p.place==="town"||this.ps.size<2)return;let v=this.vc.get(p.nid);if(!v)this.vc.set(p.nid,v={n:0,w:-9});if(this.T-v.w>=1){v.w=this.T;v.n=0}if(++v.n>60)return;v.t=this.T;const o=new Uint8Array(b.length+1),R=reach(b[3]);o[0]=3;o[1]=p.n;o.set(b.subarray(1),2);
    for(const q of this.ps.values()){if(q===p||!this.hears(q,p))continue;const d=this.far(p,q);if(d<=R&&d<=this.limit(q))this.out.bin(q.nid,o)}}
  // how far the 5th nearest talker is from this player. Worked out 5 times a second, not for every packet
  limit(q){let l=this.lim.get(q.nid);if(l&&this.T-l.t<.2)return l.d;const D=[];for(const[nid,w]of this.vc){const z=this.ps.get(nid);if(z&&z!==q&&this.T-w.t<.3&&this.hears(q,z))D.push(this.far(z,q))}D.sort((x,y)=>x-y);if(!l)this.lim.set(q.nid,l={});l.t=this.T;l.d=D.length>5?D[4]:1e9;return l.d}
  // fast packets: 1 = where head and hands are, 2 = the bodies The Hollow holds, 3 = a voice
  bin(nid,b){const p=this.ps.get(nid);if(!p||!b.length)return;if(b[0]===3)this.voice(p,b);else if(b[0]===1&&b.length>7&&b.length<80){const i=k=>(b[k]<<8|b[k+1])<<16>>16;this.pose.set(nid,{b:b.slice(1),x:i(2),y:i(4),z:i(6)})}else if(b[0]===2&&b.length<1300&&p.n===this.r.mon){const o=new Uint8Array(b.length+1);o[0]=2;o[1]=p.n;o.set(b.subarray(1),2);for(const q of this.ps.values())if(q!==p&&q.place==="hunt"&&p.place==="hunt")this.out.bin(q.nid,o)}}
  snap(){return{t:"room",r:{...this.r,clock:+this.r.clock.toFixed(2)},ps:[...this.ps.values()].map(({rep,away,...p})=>p)}}
  tick(dt){const r=this.r;this.T+=dt;for(const p of[...this.ps.values()])if(p.away>0&&(p.away-=dt)<=0)this.gone(p.nid,true);if(this.hold>0&&(this.hold-=dt)<=0&&this.old){for(const p of this.old.values())this.quit(p.n);this.old=null;if(r.ph==="wait")this.check()}
    if(r.ph!=="idle"){r.clock-=dt;this.sec-=dt;if(this.sec<=0){this.sec=1;for(const q of this.ps.values())this.out.to(q.nid,{t:"c",c:+r.clock.toFixed(2)})}}
    if(r.ph==="wait"&&r.clock<=0){const L=this.at("lobby");if(!L.length)this.idle();else{this.check();r.ph="hunt";r.clock=LONG;r.in=L.map(p=>p.n);r.dead=[];this.last=r.mon;for(const p of L)p.place="hunt";this.dirty=true}}
    else if(r.ph==="hunt"&&!(this.hold>0)){const m=r.in.filter(n=>n!==r.mon),live=m.filter(n=>!r.dead.includes(n));if(!r.in.length)this.idle();else if(r.mon&&!r.in.includes(r.mon))this.over("left");else if(this.multi(m)&&!live.length){if((this.end=(this.end||0)+dt)>2.5)this.over("hollow")}else if(r.clock<=0)this.over(m.length&&r.mon?"monkeys":"time")}
    else if(r.ph==="over"&&r.clock<=0){for(const p of this.at("hunt"))p.place="lobby";if(this.at("lobby").length)this.wait();else this.idle()}
    if(this.dirty){this.dirty=false;const s=this.snap();for(const q of this.ps.values())this.out.to(q.nid,s)}
    this.send-=dt;if(this.send<=0){this.send=this.ps.size>8?1/12:1/20;this.batch()}}
  multi(m){const r=this.r;if(r.n!==this.mn){this.mn=r.n;this.mm=false}if(m.length&&r.mon)this.mm=true;return this.mm}      // was there ever a monkey to hunt in this round?
  batch(){for(const q of this.ps.values()){const L=[];let k=1;for(const[nid,o]of this.pose){const p=this.ps.get(nid);if(!p||p===q||p.place!==q.place||p.place==="sand"||p.place==="town")continue;L.push([p.n,o.b]);k+=2+o.b.length}const b=new Uint8Array(k);b[0]=1;let i=1;for(const[n,d]of L){b[i++]=n;b[i++]=d.length;b.set(d,i);i+=d.length}this.out.bin(q.nid,b)}}      // sent even when nobody moves: it also says "the host is still here"
}
