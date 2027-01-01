// The rules of one server: who is in it, the waiting clock, who is The Hollow, who is dead. It runs in the headset of one player (the host).
// It knows nothing about pictures or connections, so it can be tested alone and could move to a real server later.
import{COLORS}from"./actors.js";
import{SLOT,monster}from"./shop.js";
const KIND={H:1,S:1},MAPS={H:1,C:1};                                               // The Hollow, The Skinner. Maps of the hotel round: hotel, cornfield
export const MAX=20,WAIT=25,LONG=240,REST=7;
const PLACES={ware:1,sand:1},plain=s=>s.replace(/ /g,"").replace(/0/g,"O").replace(/3/g,"E").replace(/1/g,"I");
// voices: how far one can be heard. Talking 18 m, a scream up to 45 m. Loudness goes over the net as 0 to 255
export const loudness=r=>Math.max(0,Math.min(255,Math.round(r*600))),reach=lv=>18+27*Math.max(0,Math.min(1,(lv-70)/80));
export const reserved=n=>/OWNER|CREATOR|ADMIN/.test(plain(n));
export function tidy(m){                                                            // what others send is never trusted: only known colors, things and letters come through
  const o={},s=v=>typeof v==="string"?v:"";let n=s(m.name).toUpperCase().replace(/[^A-Z0-9 ]/g,"").trim().slice(0,12);if(!n||reserved(n)&&!m.sig)n="MONKEY";o.name=n;o.color=Object.hasOwn(COLORS,s(m.color))?m.color:"Green";o.wear={};if(m.wear&&typeof m.wear==="object")for(const k in SLOT)if(m.wear[SLOT[k]]===k)o.wear[SLOT[k]]=k;
  o.m=Object.hasOwn(KIND,s(m.m))?m.m:"R";o.og=!!m.og;o.a=m.a?1:0;o.pid=s(m.pid).slice(0,24);o.title=m.title==="OWNER"||m.title==="CREATOR"?m.title:"";o.sig=o.title?s(m.sig).slice(0,120):"";return o}
// one kind of round: its waiting room, its map, its clock. The hotel (r) and the town (w) have one each in the same server, so friends with one code can play both
class Round{
  constructor(S,k,wait,map,min,old){Object.assign(this,{S,k,wait,map,min,last:0,before:0,sec:0,end:0});this.r={n:0,ph:"idle",clock:0,mon:0,k:"H",in:[],dead:[],seed:1,res:"",v:{},map:"H"};if(old){Object.assign(this.r,old);this.r.in=[...old.in];this.r.dead=[...old.dead];this.r.v={...old.v}}}
  get L(){return this.S.at(this.wait)}
  quit(n){const r=this.r;r.in=r.in.filter(i=>i!==n);r.dead=r.dead.filter(i=>i!==n);delete r.v[n];this.S.dirty=true;if(r.ph==="wait"){if(!this.L.length)this.idle();else if(r.mon===n)this.draw()}}
  check(){const L=this.L,r=this.r;if(L.length>1&&(this.few===undefined||this.few<2||!L.some(p=>p.n===r.mon))||r.mon&&!L.some(p=>p.n===r.mon))this.draw()}      // is The Hollow still here? If not, draw again
  idle(){Object.assign(this.r,{ph:"idle",clock:0,mon:0,in:[],dead:[]});this.S.dirty=true}
  // who is The Hollow? Hotel: alone you take turns, together it is drawn and nobody is it twice in a row. Town: really random, only never 3 times in a row
  draw(){const L=this.L,r=this.r,q=L.map(p=>({id:p.n,og:p.og}));if(this.min>1)r.mon=L.length<2?0:monster(q.length>1&&this.last===this.before?q.filter(p=>p.id!==this.last):q,0);else if(L.length<2){const a=L[0];r.mon=a&&(a.og?r.n%3!==0:r.n%2===1)?a.n:0}else r.mon=monster(q,this.last);this.few=L.length;this.which();this.S.dirty=true}
  // The Hollow or The Skinner? What this player chose. RANDOM: it takes turns with the rounds
  which(){const r=this.r,p=this.L.find(p=>p.n===r.mon);r.k=!p?"H":p.m!=="R"?p.m:(r.seed+r.n)%2?"S":"H"}
  // the vote for the map: one vote each, you can change it until the clock says 0. Most votes win, a tie or no votes at all: drawn
  vote(n,m){if(this.k!=="r"||typeof m!=="string"||!Object.hasOwn(MAPS,m)||this.r.v[n]===m)return;this.r.v[n]=m;this.S.dirty=true}
  choose(){const r=this.r,c={H:0,C:0};for(const p of this.L)if(r.v[p.n])c[r.v[p.n]]++;r.map=c.H>c.C?"H":c.C>c.H?"C":Math.random()<.5?"H":"C";r.v={}}
  begin(){const r=this.r;Object.assign(r,{n:r.n+1,ph:"wait",clock:WAIT,in:[],dead:[],mon:0,seed:1+Math.floor(Math.random()*1e6)});this.sec=0;this.end=0;if(this.min<2)this.draw();this.S.dirty=true}      // the town tells nobody who it is before it starts
  over(res){const r=this.r;r.ph="over";r.clock=REST;r.res=res;this.S.dirty=true}
  came(){const r=this.r;if(r.ph==="idle")this.begin();else if(r.ph==="wait"){if(this.min<2&&this.few<2)this.draw()}else if(this.min<2&&r.in.length<2){for(const q of this.S.at(this.map))q.place=this.wait;this.begin()}}      // somebody played alone: that round stops, so friends do not have to wait 4 minutes
  multi(m){const r=this.r;if(r.n!==this.mn){this.mn=r.n;this.mm=false}if(m.length&&r.mon)this.mm=true;return this.mm}      // was there ever a monkey to hunt in this round?
  tick(dt,hold){const r=this.r,S=this.S;if(r.ph==="idle")return;if(r.ph==="wait"&&this.L.length<this.min)r.clock=WAIT;else r.clock-=dt;this.sec-=dt;if(this.sec<=0){this.sec=1;for(const q of S.ps.values())S.out.to(q.nid,{t:"c",k:this.k,c:+r.clock.toFixed(2)})}      // too few players: the clock waits
    if(r.ph==="wait"&&r.clock<=0){const L=this.L;if(!L.length)this.idle();else{if(this.min>1)this.draw();else this.check();this.which();if(this.k==="r")this.choose();r.ph="hunt";r.clock=LONG;r.in=L.map(p=>p.n);r.dead=[];this.before=this.last;this.last=r.mon;for(const p of L)p.place=this.map;S.dirty=true}}
    else if(r.ph==="hunt"&&!hold){const m=r.in.filter(n=>n!==r.mon),live=m.filter(n=>!r.dead.includes(n));if(!r.in.length)this.idle();else if(r.mon&&!r.in.includes(r.mon))this.over("left");else if(this.min>1&&!m.length)this.over("gone");else if(this.multi(m)&&!live.length){if((this.end=(this.end||0)+dt)>2.5)this.over("hollow")}else if(r.clock<=0)this.over(m.length&&r.mon?"monkeys":"time")}
    else if(r.ph==="over"&&r.clock<=0){for(const p of S.at(this.map))p.place=this.wait;if(this.L.length)this.begin();else this.idle()}}
}
export class Server{
  constructor(out,snap){this.out=out;this.ps=new Map();this.pose=new Map();this.vc=new Map();this.lim=new Map();this.T=0;this.dirty=true;this.send=0;this.seq=0;this.bad=new Set();this.hotel=new Round(this,"r","lobby","hunt",1,snap&&snap.r);this.town=new Round(this,"w","tlobby","town",2,snap&&snap.w);this.both=[this.hotel,this.town];
    if(snap){this.old=new Map(snap.ps.map(p=>[p.nid,p]));this.seq=Math.max(0,...snap.ps.map(p=>p.j));this.hold=9}}      // hold: after a change of host everybody gets a few seconds to come back before the round is judged
  get r(){return this.hotel.r}  get w(){return this.town.r}  get busy(){return this.both.some(R=>R.r.ph==="hunt")}
  of(p){return this.both.find(R=>p.place===R.wait||p.place===R.map)}
  get count(){return this.ps.size}  by(n){for(const p of this.ps.values())if(p.n===n)return p}
  free(){const u=new Set([...this.ps.values()].map(p=>p.n));if(this.old)for(const p of this.old.values())u.add(p.n);for(let i=1;i<100;i++)if(!u.has(i))return i}      // 100 and more are the menkeys of the town
  join(nid,m){const t=tidy(m);if(this.bad.has(t.pid)&&t.pid)return"kicked";if(this.ps.size>=MAX&&!this.ps.has(nid))return"full";const o=this.ps.get(nid)||this.old&&this.old.get(nid);if(this.old)this.old.delete(nid);const p={...t,nid,n:o?o.n:this.free(),j:o?o.j:++this.seq,place:o?o.place:Object.hasOwn(PLACES,String(m.place))?m.place:"ware",rep:new Set()};this.ps.set(nid,p);this.out.to(nid,{t:"you",n:p.n});this.dirty=true;return""}
  // said = left on purpose. Otherwise it may be only the Wi-Fi: the place is kept for 8 seconds
  gone(nid,said){const p=this.ps.get(nid);if(!p)return;if(!said){p.away=8;return}this.ps.delete(nid);this.pose.delete(nid);this.vc.delete(nid);this.lim.delete(nid);this.quit(p.n);for(const q of this.ps.values())q.rep.delete(p.n);this.dirty=true}
  left(nid){const p=this.old&&this.old.get(nid);if(p){this.old.delete(nid);this.quit(p.n)}}      // the old host said goodbye: it does not come back
  quit(n){for(const R of this.both)R.quit(n)}
  at(place){return[...this.ps.values()].filter(p=>p.place===place)}
  from(nid,m){const p=this.ps.get(nid);if(!p||!m)return;const R=this.of(p),r=R&&p.place===R.map?R.r:null;
    if(m.t==="set"){Object.assign(p,tidy(m));this.dirty=true}
    else if(m.t==="at"){if(!Object.hasOwn(PLACES,String(m.p)))return;p.place=m.p;if(R)this.quit(p.n);this.dirty=true}
    else if(m.t==="play"){if(R)return;const W=m.m==="town"?this.town:this.hotel;p.place=W.wait;this.dirty=true;W.came()}
    else if(m.t==="vote"){if(R&&p.place===R.wait)R.vote(p.n,m.m)}
    else if(m.t==="dead"){const n=m.n|0;if(r&&r.ph==="hunt"&&(p.n===r.mon||p.n===n)&&n!==r.mon&&r.in.includes(n)&&!r.dead.includes(n)){r.dead.push(n);this.dirty=true}}
    else if(m.t==="rep"){const q=this.by(m.n|0);if(!q||q===p)return;m.on?q.rep.add(p.n):q.rep.delete(p.n);if(q.rep.size>=Math.max(2,Math.ceil((this.ps.size-1)*.5))&&q.nid!==this.out.me){if(q.pid)this.bad.add(q.pid);this.out.to(q.nid,{t:"kick"});this.out.kick(q.nid);this.gone(q.nid,true)}}      // half of the others reported this player: out
    else if(m.t==="ev"){const o={...m,f:p.n};for(const q of this.ps.values())if(q!==p&&q.place===p.place&&p.place!=="sand")this.out.to(q.nid,o)}}
  // voices go only to players who are near enough, and to nobody more than the 5 nearest at once. The dead talk only to the dead
  hears(q,p){const R=this.of(p),r=R&&R.r;return q.place===p.place&&(!R||p.place!==R.map||r.ph!=="hunt"||!r.dead.includes(p.n)||r.dead.includes(q.n))}
  far(a,b){const p=this.pose.get(a.nid),q=this.pose.get(b.nid);if(!p||!q)return 0;const x=p.x-q.x,y=p.y-q.y,z=p.z-q.z;return Math.sqrt(x*x+y*y+z*z)/1000}
  voice(p,b){if(b.length<7||b.length>420||p.place==="sand"||this.ps.size<2)return;let v=this.vc.get(p.nid);if(!v)this.vc.set(p.nid,v={n:0,w:-9});if(this.T-v.w>=1){v.w=this.T;v.n=0}if(++v.n>60)return;v.t=this.T;const o=new Uint8Array(b.length+1),R=reach(b[3]);o[0]=3;o[1]=p.n;o.set(b.subarray(1),2);
    for(const q of this.ps.values()){if(q===p||!this.hears(q,p))continue;const d=this.far(p,q);if(d<=R&&d<=this.limit(q))this.out.bin(q.nid,o)}}
  // how far the 5th nearest talker is from this player. Worked out 5 times a second, not for every packet
  limit(q){let l=this.lim.get(q.nid);if(l&&this.T-l.t<.2)return l.d;const D=[];for(const[nid,w]of this.vc){const z=this.ps.get(nid);if(z&&z!==q&&this.T-w.t<.3&&this.hears(q,z))D.push(this.far(z,q))}D.sort((x,y)=>x-y);if(!l)this.lim.set(q.nid,l={});l.t=this.T;l.d=D.length>5?D[4]:1e9;return l.d}
  // fast packets: 1 = where head and hands are, 2 = the bodies The Hollow holds, 3 = a voice, 4 = where the menkeys of the town are
  bin(nid,b){const p=this.ps.get(nid);if(!p||!b.length)return;if(b[0]===3)this.voice(p,b);else if(b[0]===1&&b.length>7&&b.length<80){const i=k=>(b[k]<<8|b[k+1])<<16>>16;this.pose.set(nid,{b:b.slice(1),x:i(2),y:i(4),z:i(6)})}else if((b[0]===2||b[0]===4)&&b.length<1300){const R=this.of(p);if(!R||p.place!==R.map||p.n!==R.r.mon)return;const o=new Uint8Array(b.length+1);o[0]=b[0];o[1]=p.n;o.set(b.subarray(1),2);for(const q of this.ps.values())if(q!==p&&q.place===p.place)this.out.bin(q.nid,o)}}
  snap(){const f=R=>({...R.r,clock:+R.r.clock.toFixed(2)});return{t:"room",r:f(this.hotel),w:f(this.town),ps:[...this.ps.values()].map(({rep,away,...p})=>p)}}
  tick(dt){this.T+=dt;for(const p of[...this.ps.values()])if(p.away>0&&(p.away-=dt)<=0)this.gone(p.nid,true);if(this.hold>0&&(this.hold-=dt)<=0&&this.old){for(const p of this.old.values())this.quit(p.n);this.old=null;if(this.r.ph==="wait")this.hotel.check()}
    for(const R of this.both)R.tick(dt,this.hold>0);
    if(this.dirty){this.dirty=false;const s=this.snap();for(const q of this.ps.values())this.out.to(q.nid,s)}
    this.send-=dt;if(this.send<=0){this.send=this.ps.size>8?1/12:1/20;this.batch()}}
  batch(){for(const q of this.ps.values()){const L=[];let k=1;for(const[nid,o]of this.pose){const p=this.ps.get(nid);if(!p||p===q||p.place!==q.place||p.place==="sand")continue;L.push([p.n,o.b]);k+=2+o.b.length}const b=new Uint8Array(k);b[0]=1;let i=1;for(const[n,d]of L){b[i++]=n;b[i++]=d.length;b.set(d,i);i+=d.length}this.out.bin(q.nid,b)}}      // sent even when nobody moves: it also says "the host is still here"
}
