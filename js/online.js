// The other players in your game: what you send about yourself, how they look at your place, and what The Hollow does to them.
// Everybody moves their own body. The headset of The Hollow decides about grabs and kills and tells the others.
import{add,sub,mul,ads,dot,len,dist,norm,lerp,mix,clamp,mm,inv,pt,dir,at,rz,trn,scl,angd}from"./m.js";
import{Monkey,Piece,ArmPiece,SETS,SH,basis}from"./actors.js";
import{Hollow,HS}from"./hollow.js";
import{Skinner,NAMES,skinless}from"./skinner.js";
import{Strings}from"./strings.js";
import{wearing,SLOT}from"./shop.js";
import{elbow,LIFT,MS,curls,CLAW,FIST,HOLD,OPEN,FLAT,SHUT,fingers}from"./body.js";
import{Net}from"./net.js";
import{Voice}from"./voice.js";
import{sign,proven}from"./title.js";
const EYE=MS*(LIFT+.575),PIN=fingers(CLAW,FIST,[0,1,1]),r3=v=>Math.round(v*1000)/1000,R3=a=>a.map(r3),num=v=>typeof v==="number"&&isFinite(v),vec=(a,n=3)=>Array.isArray(a)&&a.length===n&&a.every(num),I16=v=>clamp(Math.round(v),-32767,32767);
const LOUD=/^(hand_|hollow_(claws|scream|growl|grab|spine)|punch|scratch|stab|rip_|bone_|snap|spine_|head_snap|door_open|window_open|button$)/,SHARED={ware:1,lobby:1,hunt:1,over:1,town:1},MODE={lobby:"hotel",hunt:"hotel",tlobby:"town",town:"town"};
const BASE={spine:"headspine",torsoL:"halfL",torsoR:"halfR"};
// ---------- one packet: where head and hands are
export function pack(G){const P=G.P,I=G.inp,b=new Uint8Array(46),v=new DataView(b.buffer);let k=1;b[0]=1;const H=G.hol,f=mul(P.rot(I.head.z),-1),h=G.headTurn(),w=x=>{v.setInt16(k,I16(x*1000));k+=2},s=x=>{v.setInt8(k++,clamp(Math.round(x),-127,127))},p=G.ghost||G.caught?G.P.head:P.head;
  b[k++]=(H?1:0)|(H?(H.b>.05?2:0):G.ghost?2:0)|(!H&&(G.caught||G.me&&G.me.st!=="run")?4:0)|(H&&H.dis?128:0)|(H&&H.h.L.hold?8:0)|(H&&H.h.R.hold?16:0)|((P.h.L.nt||0)>.6?32:0)|((P.h.R.nt||0)>.6?64:0);p.forEach(w);v.setInt16(k,I16(Math.atan2(Math.sin(G.byaw),Math.cos(G.byaw))*10000));k+=2;s(h[0]);s(h[1]);
  for(const S of"LR"){const o=P.h[S].hp||{p:P.h[S].last||p,d:f,u:[0,0,1],f:[0,0,0],n:0};sub(o.p,p).forEach(w);o.d.forEach(x=>s(x*127));o.u.forEach(x=>s(x*127));o.f.forEach(x=>{b[k++]=clamp(x)*255});b[k++]=clamp(o.n)*255}return b.subarray(0,k)}
export function unpack(b){if(b.length!==43)return null;const v=new DataView(b.buffer,b.byteOffset,b.length);let k=1;const w=()=>{const x=v.getInt16(k)/1000;k+=2;return x},s=()=>v.getInt8(k++),t=f=>[f(),f(),f()],p=t(w),o={fl:b[0],p};o.yaw=v.getInt16(k)/10000;k+=2;o.pitch=s();o.turn=s();for(const S of"LR"){const q={p:add(p,t(w)),d:norm(t(s)),u:norm(t(s))};q.f=t(()=>b[k++]/255);q.n=b[k++]/255;o[S]=q}return o}
// between two packets the others move on smoothly
class Way{
  constructor(){this.b=null;this.t=0;this.T=.06}
  put(o){if(!this.b||dist(this.b.p,o.p)>3){this.a=this.b=this.c=o;this.t=0;this.T=.06;return}this.T=clamp(mix(this.T,this.t,.12),.03,.2);this.a=this.c;this.b=o;this.t=0}
  step(dt){if(!this.b)return null;this.t+=dt;const k=clamp(this.t/(this.T*1.15),0,1),a=this.a,b=this.b,o={fl:b.fl,p:lerp(a.p,b.p,k),yaw:a.yaw+angd(a.yaw,b.yaw)*k,pitch:mix(a.pitch,b.pitch,k),turn:mix(a.turn,b.turn,k)};for(const S of"LR"){const x=a[S],y=b[S];o[S]={p:lerp(x.p,y.p,k),d:norm(lerp(x.d,y.d,k)),u:norm(lerp(x.u,y.u,k)),f:lerp(x.f,y.f,k),n:mix(x.n,y.n,k)}}return this.c=o}
}
// ---------- another player as a monkey
export class Other extends Monkey{
  constructor(G,p){super(G,p.name,p.color,[0,0,-50],0);this.puppet=true;this.n=p.n;this.nid=p.nid;this.way=new Way();this.B=at(scl(MS,MS,MS),[0,0,-50]);this.o=null;this.new=new Set();this.dress(p)}
  dress(p){const l=this.G.st==="town"?this.G.town.look(p.n):p;this.name=p.name;this.color=l.color;this.tint=this.G.tints[l.color];this.wear=l.wear;this.pid=p.pid}
  put(o){if(o.fl&4)return;this.off=!!(o.fl&2);this.way.put(o)}                      // caught: The Hollow says where the body is, not its own headset
  set(p,yaw){const o=this.way.c;const z={fl:0,p:add(p,[0,0,EYE]),yaw,pitch:0,turn:0};for(const S of"LR")z[S]={p:add(z.p,dir(rz(yaw),[S==="L"?.35:-.35,-.3,-.7])),d:dir(rz(yaw),[0,-1,0]),u:[0,0,1],f:[0,0,0],n:0};this.way.a=this.way.b=this.way.c=z;this.way.t=0;this.shape_(z);void o}
  shape_(o){const pi=o.pitch/57.3,M0=mm(rz(o.yaw),scl(MS,MS,MS)),B=this.B=at(M0,sub(o.p,dir(M0,[0,-.12+.05*Math.min(0,pi),.575]))),V=inv(B);this.pos=[o.p[0],o.p[1],o.p[2]-EYE];this.yaw=o.yaw;this.o={};for(const S of"LR"){const h=o[S];this.o[S]={to:pt(V,h.p),d:norm(dir(V,h.d)),up:norm(dir(V,h.u)),pole:[S==="L"?1.1:-1.1,.35,-.5],curl:o.fl&(S==="L"?32:64)?fingers(OPEN,SHUT,[0,1,1]):fingers(curls(OPEN,FLAT,h.n),SHUT,h.f),stretch:1.7}}this.hd=[o.pitch,o.turn]}
  get ready(){return!!this.o}
  place(){return mm(this.B,trn([0,0,-LIFT]))}  body(){return this.B}  ground(){}
  chest(){return this.pcs.length&&this.st!=="run"?pt(this.pcs[0].M,[0,-.02,.30]):pt(this.B,[0,-.02,.30])}
  top(){return this.pcs.length&&this.st!=="run"?pt(this.pcs[0].M,[0,-.02,.55]):pt(this.B,[0,-.02,.55])}
  limb(S){const o=this.o[S],e=elbow(SH[S],o.to,o.pole,.337,.328);return{o,e,h:ads(o.to,norm(sub(o.to,e)),.03)}}
  cut(i,...a){const k=super.cut(i,...a);this.new.add(k);return k}
  update(dt){const G=this.G,was=this.st;if(G.hol){super.update(dt);this.push=null;if(was==="held"&&this.st==="run"){this.rise=undefined;this.set(this.pos,this.yaw)}}else for(const p of this.pcs)p.step(dt);if(this.st==="run"){const o=this.way.step(dt);if(o)this.shape_(o)}}
  draw(g,P){if(this.st==="run"){if(!this.o||this.off||this.hide)return;const G=this.G,M=this.B,o=this.o;P.reset();P.arm("L",o.L);P.arm("R",o.R);P.turn("head",[1,0,0],-this.hd[0]);P.turn("head",[0,0,1],this.hd[1]);const row=g.pose(P.apply()),q={tint:this.tint,lay:this.lay,cuts:this.cuts,fl:this.fl},d=dist(this.pos,G.P.head);this.sk={s:P.s,W:P.W.slice(),M};this.lo=!G.cam.wide&&d>(this.lo?5.5:6.5);
      if(this.arms.L&&this.arms.R)g.add(row,this.lo&&g.part.Monkey_Far?"Monkey_Far":"Monkey_Body",M,q);else{for(const n of["Gore_Head_L","Gore_Head_R",...SETS.headless.parts])g.add(row,n,M,q);for(const S of"LR")if(this.arms[S])g.add(row,"Gore_Arm_"+S,M,q)}
      if(this.wear&&!(this.fl&&this.fl.all))wearing(g,row,M,this.wear,g.lightAt(pt(M,[0,0,.45])),["Monkey_Body"]);const z=G.w.ray(this.way.c.p,[0,0,-1],2.6,true);if(z&&z.n[2]>.7)G.shadow(z.p,.24*MS)}
    for(const p of this.pcs){p.cuts=this.cuts;p.fl=this.fl;p.draw(g,P)}}
}
// ---------- another player as The Hollow or The Skinner. The Skinner in disguise is drawn as a menkey, and nothing tells you who it is
const far=Base=>class extends Base{
  constructor(G,p){super(G,HS);this.n=p?p.n:0;this.name=p?p.name:"";this.way=new Way();this.o=null}
  put(o){this.way.put(o)}
  get hid(){return!!(this.o&&this.o.fl&128)}  at(){return this.o?add(this.o.p,[0,0,-.9]):[0,0,-50]}  eye(){return this.o?this.o.p:[0,0,-50]}
  update(dt){this.o=this.way.step(dt)||this.o;this.dis=this.hid?1:null;const s=this.sn;if(!s)this.k=Math.max(0,this.k-dt/.35);else{s.t+=dt;if(s.st==="go"){this.k=clamp(s.t/.22);s.at=s.m.chest()}else{this.k=1;if(!s.pc||!s.m.pcs.includes(s.pc))s.pc=s.m.pcs.find(p=>p.nid===s.id)||s.m.pcs[0];if(!s.pc)this.sn=null}}}
  guise(c,w){this.lk={color:c,wear:w};const m=this.ape;if(m){m.color=c;m.tint=this.G.tints[c];m.wear=w}}
  show_(g,Q,dt){const o=this.o;if(!o)return;if(this.hid){let m=this.ape;if(!m){const l=this.lk||{color:"Green",wear:{}};m=this.ape=new Other(this.G,{name:"",color:"Green",wear:{},n:this.n});m.color=l.color;m.tint=this.G.tints[l.color];m.wear=l.wear}m.way.c=o;m.shape_(o);m.draw(g,this.G.PM);this.tail.p=null;this.b=0;return}if(this.kind==="S")this.b=clamp(this.b+(o.fl&2?dt/.15:-dt/.22));const S=this.S,lean=16,pi=o.pitch/57.3,M0=mm(rz(o.yaw),scl(S,S,S));Q.reset();Q.lift([0,0,.10]);Q.turn("body",[1,0,0],lean);const e0=Q.carry("head",[0,-.10,1.07]),lifted=clamp((Math.max(o.L.p[2],o.R.p[2])-o.p[2]+.35*S)/(.5*S)),M=at(M0,sub(o.p,dir(M0,add(e0,[0,-.10-.10*lifted,.06+.12*lifted+.10*Math.max(0,-pi-.5)])))),V=inv(M),arm=k=>{const h=o[k],hold=o.fl&(k==="L"?8:16),nail=o.fl&(k==="L"?32:64);return{to:pt(V,h.p),d:norm(dir(V,h.d)),up:norm(dir(V,h.u)),pole:[k==="L"?1.1:-1.1,.25,.3],curl:hold?HOLD:nail?PIN:fingers(CLAW,FIST,h.f),stretch:1.5}};
    const b=o.fl&24||this.sn?1:0,vo=this.G.on.voice.level(this.n);this.jw=mix(this.jw||0,Math.max(b,clamp(vo*2.4)),1-Math.exp((vo?-16:-5)*dt));this.draw(g,Q,{M,dt,lean,off:[0,0,.10],L:arm("L"),R:arm("R"),head:[-o.pitch+4,0,o.turn],jaw:-8+20*this.jw,glow:1.2});const z=this.G.w.ray(o.p,[0,0,-1],3,true);if(z&&z.n[2]>.7)this.G.shadow(z.p,.42);if(this.kind==="S"&&this.p_)this.G.tagAt({name:this.p_.name,title:this.G.on.titleOf(this.p_),wear:this.p_.og?this.p_.wear:{}},add(o.p,[0,0,.47]),this.G.P.head,{},1.35)}
}
export const OtherHollow=far(Hollow),OtherSkinner=far(Skinner);
// a loose body part that follows what the headset of The Hollow says
function follow(p){p.ice=true;p.frz=null;p.net=1;p.life=0;p.step=function(dt){this.age+=dt;const q=this.nq;if(q){const k=1-Math.exp(-17*dt);for(let i=0;i<this.p.length;i++)if(q[i])this.p[i]=lerp(this.p[i],q[i],k)}if(this.fit)this.fit();else this.M=mm(mm(basis(this.p,this.f),this.Bi),scl(this.K,this.K,this.K));this.still=q&&this.p.every((a,i)=>!q[i]||dist(a,q[i])<.004)?this.still+1:0;this.drip(dt)};return p}
// ---------- the whole online game
export class Online{
  constructor(G){this.G=G;this.can=typeof WebSocket!=="undefined"&&typeof RTCPeerConnection!=="undefined";this.net=null;this.out=[];this.q=[];this.t=0;this.at_=0;this.pt=0;this.doors=new Map();this.sigs=new Map();this.checked=new Map();this.ink=[];this.gaps={};this.pend="";this.auto=false;this.page=0;this.key=0;this.sent=0;this.sig="";this.sfor="";this.seen=0;let s={};try{s=JSON.parse(localStorage.getItem("menkeypeople")||"{}")}catch(e){}this.marks=s.marks&&typeof s.marks==="object"?s.marks:{};this.voice=new Voice(this);this.pid=typeof s.id==="string"&&s.id.length>8?s.id:"";if(!this.pid){this.pid=[...crypto.getRandomValues(new Uint8Array(9))].map(v=>v.toString(36).padStart(2,"0")).join("");this.keep()}
    if(this.can){this.net=new Net({hello:()=>this.hello(),msg:m=>this.msg(m),bin:b=>this.bin(b),state:(s,w)=>this.state(s,w)});this.slow=setInterval(()=>{const t=performance.now();if(this.last&&t-this.last>400&&this.net.state!=="off"){if(t-this.last>45000)this.net.leave();else this.net.tick()}},200)}}      // the headset is off for a moment: the connection stays. After 45 s you leave the server
  keep(){try{localStorage.setItem("menkeypeople",JSON.stringify({id:this.pid,marks:this.marks}))}catch(e){}}
  get live(){return!!(this.net&&this.net.online&&this.net.room&&this.net.n)}
  get room(){return this.net.room}  get r(){return this.G.mode==="town"?this.net.room.w:this.net.room.r}
  me(){return this.live?this.room.ps.find(p=>p.n===this.net.n):null}
  get multi(){return this.live&&this.shared&&(this.G.st==="hunt"||this.G.st==="over"||this.G.st==="town")&&this.wasIn>1}
  get shared(){return!!SHARED[this.G.st]&&!this.G.solo}
  get lobby(){return this.live?this.room.ps.filter(p=>p.place===(this.G.mode==="town"?"tlobby":"lobby")).length:0}
  get inTown(){return this.live?this.room.ps.filter(p=>MODE[p.place]==="town").length:0}
  get count(){return this.live?this.room.ps.length:1}
  hello(){const G=this.G,ok=this.sig&&this.sfor===this.net.nid+G.title;return{name:G.name,color:G.color,wear:G.shop.p.wear,m:G.monp,og:G.shop.og,a:typeof AudioDecoder==="undefined"?1:0,pid:this.pid,title:ok?G.title:"",sig:ok?this.sig:"",place:G.st==="sand"||G.solo?"sand":"ware"}}
  changed(){if(this.live)this.net.send({t:"set",...this.hello()})}
  prove(){const G=this.G,k=this.net.nid+G.title;if(!G.title||!this.live||this.sfor===k)return;this.sfor=k;this.sig="";sign(G.tcode,this.net.nid).then(s=>{if(this.sfor===k){this.sig=s;this.changed()}},()=>{})}
  // ---------- connecting
  connect(){const G=this.G;if(!this.net)return;const kind=G.priv&&G.code?"private":"public",code=kind==="private"?G.code:"";if(this.net.state!=="off"&&this.net.state!=="alone"&&this.net.kind===kind&&this.net.code===code)return;this.net.go(kind,code)}
  // want: "hotel" or "town". The hotel also works alone, the town only with real players
  join(want="hotel"){const G=this.G;this.want=want;if(!this.net){if(want==="town")this.noTown();else{G.solo=true;G.go(()=>G.toWait())}return}this.auto=true;this.wt=0;this.connect();if(this.live){this.auto=false;this.ask()}else if(this.auto)G.msg("CONNECTING ...","#8fe9ff",3,G.server())}
  ask(){this.net.send({t:"play",m:this.want})}
  noTown(w){this.G.msg(w||"NO CONNECTION","#ffd84a",5,"The town only works online, with 2 players or more.\nHit the button again to try again")}
  alone_(w){const G=this.G;this.auto=false;if(this.want==="town"){this.noTown(w);return}G.solo=true;G.go(()=>G.toWait());G.msg(w||"NO CONNECTION","#ffd84a",5,"You play alone until it works")}
  enter(place){this.wasIn=0;this.pend="";if(this.net){if(this.live){this.pend=place;this.net.send({t:"at",p:place})}else if(place==="ware")this.connect()}this.reset()}
  reset(){this.others=new Map();this.hol=null;this.sigs.clear();this.snk="";this.late=null;this.out=[];this.q=[];this.ink=[];this.doors.clear()}
  state(s,w){const G=this.G;if(G.dirty)G.dirty.srv=G.dirty.tab=G.dirty.onl=G.dirty.con=1;if(s==="on"){this.seen=0;if(this.net.skip&&this.net.skip.length&&G.st!=="off")G.msg("OTHER SERVER","#ffd84a",6,"Server "+this.net.skip.join(", ")+" could not be reached. A Wi-Fi blocks it")}if(s==="alone"){if(this.auto)this.alone_(w);else if(this.shared&&G.st!=="ware"){G.msg("CONNECTION LOST","#ffd84a",5);G.go(()=>G.toWarehouse())}else if(w&&w!=="NO CONNECTION")G.msg(w,"#ffd84a",5)}if(s==="move"&&this.shared&&G.st!=="ware")G.msg("ONE MOMENT","#8fe9ff",4,"The player with the server left. Connecting again")}
  stop(){this.voice.stop();this.voice.hush();if(this.net)this.net.leave();this.last=0;this.auto=false;this.reset()}
  // ---------- messages
  msg(m){const G=this.G;if(m.t==="room"){if(this.pend&&this.me()&&this.me().place===this.pend)this.pend="";if(G.dirty)G.dirty.srv=G.dirty.tab=G.dirty.onl=1;if(this.auto&&this.live){this.auto=false;this.ask()}if(G.st==="lobby")G.lobbyNews();this.people();return}
    if(m.t==="c"){if(this.shared&&(G.st==="lobby"||G.st==="hunt"||G.st==="town")&&(m.k==="w")===(G.mode==="town"))G.clock=m.c;return}
    if(m.t!=="ev"||!this.shared)return;const p=this.room&&this.room.ps.find(q=>q.n===m.f);if(!p)return;const mk=this.marks[p.pid]||{},boss=m.f===this.r.mon&&G.st!=="ware"&&G.st!=="lobby",calm=G.st==="ware"||G.st==="lobby";
    try{if(m.e==="s"){if(LOUD.test(m.n)&&vec(m.p)&&!mk.m&&!(mk.b&&calm))G.snd.play(m.n,m.p,clamp(+m.v||0,0,1),{rate:clamp(+m.r||1,.4,2),near:m.n.startsWith("hollow_s")?3:1.4,wet:.2})}
      else if(m.e==="i"){if(Array.isArray(m.l)&&!(mk.b&&calm))for(const l of m.l.slice(0,60))if(vec(l,13)){const a=l.map(v=>v/1000);G.g.paint(a.slice(0,3),a.slice(3,6),clamp(a[6],0,.3),clamp(a[7]),norm(a.slice(8,11)),l[11]|0,a[12])}}
      else if(m.e==="d"){const o=G.w.obj[m.i|0];if(o&&o.hinge&&num(m.a)&&num(m.v)&&!(this.doors.get(o)>0)){o.a=clamp(m.a,...o.lim);o.v=clamp(m.v,-7,7);G.w.turn(o)}}
      else if(m.e==="l"){const c=G.car;if([-4,0,3,6,9,12].includes(m.to)&&G.st==="hunt"){c.to=m.to;if(num(m.z)&&Math.abs(m.z-c.z)>.4&&m.z>=-4&&m.z<=12){c.z=m.z;c.st=["open","close","go"].includes(m.s)?m.s:c.st;c.d=clamp(+m.d||0);c.t=+m.a||0}}}
      else if(m.e==="bell"){if(G.st==="town")G.town.ring()}
      else if(boss&&m.e==="np"){if(G.st==="town")G.town.news(m)}
      else if(boss)this.boss(m)}catch(e){console.warn("message",m.e,e.message)}}
  find(n){return n===this.net.n?this.G.me:this.others.get(n)||(this.G.st==="town"?this.G.town.folk.get(n):undefined)}
  // what The Hollow did
  boss(m){const G=this.G;if(m.e==="body"){const o=this.find(m.n);if(o)this.wear_(o,m)}
    else if(m.e==="b"){if(vec(m.p)&&vec(m.v))this.quiet(()=>G.burst(m.p,m.v,clamp(m.n|0,0,110)))}
    else if(m.e==="m"){if(vec(m.q)&&vec(m.n))this.quiet(()=>G.mess(m.q,norm(m.n),vec(m.c)?m.c:null,m.b?1:0,vec(m.k)?m.k:m.q))}
    else if(m.e==="cut"){const o=this.find(m.n),i=m.i|0;if(o&&i>=0&&i<10&&vec(m.v,12)){const c=o.cuts||(o.cuts={f:new Float32Array(120),n:0,k:0});c.f.set(m.v,i*12);c.n=clamp(m.c|0,0,10)}}
    else if(m.e==="sh"){const h=this.hol,c=typeof m.c==="string"?m.c:"";if(h&&h.guise&&Object.hasOwn(G.tints,c)){const w={};if(m.w&&typeof m.w==="object")for(const k in SLOT)if(m.w[SLOT[k]]===k)w[SLOT[k]]=k;h.guise(c,w)}}
    else if(m.e==="fl"){const o=this.find(m.n);if(o&&Array.isArray(m.s)&&m.s.length<49&&m.s.length%4===0&&m.s.every(num)){const f=o.fl||(o.fl=skinless());if(f.all)return;f.f.fill(0);f.f.set(m.s);f.n=m.s.length/4;if(m.a&&!f.all){f.all=1;f.t=0;G.pelt(o,vec(m.v)?m.v:[0,0,1]);if(o===G.me){G.red=Math.max(G.red,.6);if(o.alive)G.msg("YOUR SKIN IS GONE","#ff2a1c",3)}}}}
    else if(m.e==="k"){const h=this.hol,A=this.find(m.n);if(!h||!A)return;const a=A.pcs.find(p=>p.nid===m.a),b=A.pcs.find(p=>p.nid===m.b);if(a&&b&&Array.isArray(m.s)&&Array.isArray(m.o)&&m.s.length===m.o.length&&m.s.length<90&&m.s.every(v=>vec(v))&&m.o.every(v=>vec(v)))h.str.link(a,b,m.s,clamp(+m.r||.4,.1,1),null,null,m.o)}
    else if(m.e==="sn"){const h=this.hol,A=this.find(m.n);if(!h)return;if(!m.s||!A)h.sn=null;else if(m.s==="go")h.sn={m:A,t:0,st:"go",at:A.chest()};else h.sn={m:A,t:0,st:"up",id:m.a,at:A.chest(),pc:A.pcs.find(p=>p.nid===m.a)}}}
  wear_(o,m){const G=this.G,mine=o===G.me,was=o.st,al=o.alive,hp=o.hp;o.lay=m.l|0;o.how=String(m.h||"");o.arms={L:m.r&1?1:0,R:m.r&2?1:0};if(num(m.hp))o.hp=m.hp;const L=[];
    for(const q of Array.isArray(m.p)?m.p.slice(0,8):[]){let p=o.pcs.find(x=>x.nid===q.i);if(!p&&vec(q.M,16)){const parts=(Array.isArray(q.q)?q.q:[]).filter(n=>/^(Monkey_Body|Gore_[A-Za-z_]+|Gut_Spine)$/.test(n)&&G.g.part[n]),o2={tint:o.tint,wear:o.wear,lay:q.l|0};if(q.s==="arm"){if(!Array.isArray(q.a)||!q.a.every(v=>vec(v)))continue;p=follow(new ArmPiece(G,q.S==="L"?"L":"R",q.a,[0,0,0],o2))}else{const b=BASE[q.s]||q.s;if(!SETS[b])continue;const A=q.A||{},arms={},no={L:1,R:1};for(const S of"LR")if(Array.isArray(A[S])&&A[S].every(v=>vec(v))){arms[S]=A[S];no[S]=0}p=follow(new Piece(G,b,q.M,[0,0,0],{...o2,arms,no,parts}))}p.nid=q.i;p.emit=(Array.isArray(q.e)?q.e:[]).slice(0,4).filter(e=>vec(e.l)).map(e=>({l:e.l,d:vec(e.d)?e.d:[0,0,0],t:clamp(+e.t||0,0,9),rate:clamp(+e.rate||0,0,140),sp:+e.sp||.4}))}
      if(!p)continue;if(p.set!=="arm"){p.set=q.s;if(Array.isArray(q.q)&&q.q.length)p.parts=q.q.filter(n=>G.g.part[n]);const c=q.c||"";for(const S of"LR")if(p.ch[S]&&!c.includes(S))p.lose(S)}p.lay=q.l|0;p.limp=q.z?.1:1;if(vec(q.h))p.hd=q.h;L.push(p)}
    for(const p of o.pcs)if(!L.includes(p))p.gone=1;o.pcs=L;o.st=m.s==="held"||m.s==="dead"?m.s:"run";
    if(o.st==="run"){if(was!=="run"&&vec(m.at,4)){if(mine)G.freed(m.at);else o.set(m.at.slice(0,3),m.at[3])}}else if(mine&&was==="run"&&al)G.tell(o,"caught",G.bot_);
    if(mine&&m.a&&o.hp<hp-1){G.red=Math.max(G.red,.38);G.inp.buzz("L",.8,120);G.inp.buzz("R",.8,120)}
    if(al&&!m.a){o.alive=false;o.hp=0;G.died(o)}}
  quiet(f){this.rx=true;try{f()}finally{this.rx=false}}
  bin(b){if(!this.live||!this.shared)return;if(b[0]===3)this.voice.hear(b);else if(b[0]===1){for(let i=1;i+1<b.length;){const n=b[i],l=b[i+1],d=b.subarray(i+2,i+2+l);i+=2+l;if(d.length!==l)break;const o=unpack(d);if(!o)continue;if(this.hol&&n===this.hol.n&&o.fl&1)this.hol.put(o);else{const m=this.others.get(n);if(m&&!(o.fl&1))m.put(o)}}}
    else if(b[0]===4){if(this.G.st==="town"&&b[1]===this.r.mon&&!this.G.hol)this.G.town.walk(b)}
    else if(b[0]===2&&b[1]===this.r.mon&&!this.G.hol){const v=new DataView(b.buffer,b.byteOffset,b.length);let k=3;for(let c=b[2];c-->0&&k+4<=b.length;){const o=this.find(b[k]),id=v.getUint16(k+1),n=b[k+3];k+=4;if(k+n*6>b.length)break;const p=o&&o.pcs.find(x=>x.nid===id),q=[];for(let i=0;i<n;i++){q.push([v.getInt16(k)/1000,v.getInt16(k+2)/1000,v.getInt16(k+4)/1000]);k+=6}if(p&&n===p.p.length)p.nq=q}}}
  // ---------- who is here
  people(){const G=this.G;if(!this.live||!this.others||!this.shared||G.going)return;const me=this.net.n,tw=G.mode==="town",here=G.st==="ware"?"ware":G.st==="lobby"?(tw?"tlobby":"lobby"):tw?"town":"hunt",hunt=here==="hunt"||here==="town",r=this.r,ids=new Set();
    for(const p of this.room.ps){if(p.n===me||p.place!==here||hunt&&!r.in.includes(p.n))continue;ids.add(p.n);if(hunt&&p.n===r.mon){if(!this.hol&&!G.hol){this.hol=new(r.k==="S"&&G.PK?OtherSkinner:OtherHollow)(G,p);G.bot_=G.hunter=this.hol}if(this.hol)this.hol.p_=p;continue}let m=this.others.get(p.n);if(!m){m=new Other(G,p);this.others.set(p.n,m);G.monkeys.push(m)}else{const l=here==="town"?G.town.look(p.n):p;if(m.name!==p.name||m.color!==l.color||JSON.stringify(m.wear)!==JSON.stringify(l.wear))m.dress(p)}const mk=this.marks[p.pid]||{};m.hide=!hunt&&!!mk.b;m.title=this.titleOf(p);if(hunt&&r.dead.includes(p.n)&&m.alive&&m.st==="run"&&!G.hol){m.alive=false;m.off=true}}
    for(const[n,m]of this.others)if(!ids.has(n)){this.others.delete(n);if(m.alive||!hunt){m.gone=true;const H=G.hol;if(H){for(const k of"LR")if(H.h[k].hold&&H.h[k].hold.m===m)H.h[k].hold=null;if(H.sn&&H.sn.m===m)H.sn=null}const i=G.monkeys.indexOf(m);if(i>=0)G.monkeys.splice(i,1)}}}
  titleOf(p){if(!p.title||!p.sig)return"";const k=p.nid+p.title+p.sig,v=this.checked.get(k);if(v===undefined){this.checked.set(k,"");proven(p.title,p.nid,p.sig).then(ok=>{this.checked.set(k,ok?p.title:"");if(ok){this.people();this.G.dirty.tab=1}},()=>{})}return v||""}
  // ---------- what the game tells the others
  ev(m){if(this.live&&this.shared&&!this.rx)this.q.push(m)}
  sound(n,p,v,o){if(!p||this.rx||!this.live||!this.shared||this.count<2||!LOUD.test(n)||this.sent>14||this.G.ghost)return;const g=n.replace(/_\d$/,"");if(this.t-(this.gaps[g]||-9)<(o&&o.gap||.02))return;this.gaps[g]=this.t;this.sent++;const m={e:"s",n,p:R3(p),v:r3(Math.min(1,v??1))};if(o&&o.rate)m.r=r3(o.rate);this.q.push(m)}
  paint(a,b,w,wet,n,k,u){if(!this.live||!this.shared||this.count<2)return;this.ink.push([...a,...b,w,wet,...n].map(v=>Math.round(v*1000)).concat(k,Math.round((u%60)*1000)))}
  link(a,b,s,far,o){const G=this.G,m=G.monkeys.find(m=>m.pcs.includes(a)||m.pcs.includes(b));if(m&&m.n)this.late=(this.late||[]).concat({e:"k",n:m.n,a:a.id,b:b.id,r:far,s:s.map(R3),o:o.map(R3)})}
  hunter(H){const S=H.str,me=this;S.link=function(a,b,s,far,end,slow,o=s){const l=Strings.prototype.link.call(this,a,b,s,far,end,slow,o);me.link(a,b,s,far,o);return l}}
  bodyOf(m){const no=new Set(this.sigs.get(m.n)?.ids||[]);return{e:"body",n:m.n,s:m.st,a:m.alive?1:0,h:m.how||"",l:m.lay,r:(m.arms.L?1:0)|(m.arms.R?2:0),hp:Math.round(m.hp),at:m.st==="run"?R3([...m.pos,m.yaw]):undefined,p:m.pcs.map(p=>{const q={i:p.id&65535,s:p.set,l:p.lay,z:p.ice?1:0,h:R3(p.hd)};if(p.set==="arm")q.S=p.S;else{q.q=p.parts;q.c=Object.keys(p.ch).join("")}if(!no.has(p.id)){q.M=p.M.map(v=>Math.round(v*1e4)/1e4);q.e=p.emit.map(e=>({...e,l:R3(e.l),t:r3(e.t)}));if(p.set==="arm")q.a=p.p.slice(0,3).map(R3);else{q.A={};for(const S in p.ch)q.A[S]=[R3(p.p[p.ch[S].e]),R3(p.p[p.ch[S].h])]}}return q})}}
  // the headset of The Hollow looks for changes on all monkeys, in the town on the menkeys who live there too
  prey(){return this.G.st==="town"?[...this.others.values(),...this.G.town.folk.values()]:[...this.others.values()]}
  deeds(){const G=this.G,H=G.hol;for(const m of this.prey()){const k=m.st+m.alive+m.lay+(m.how||"")+m.arms.L+m.arms.R+Math.round(m.hp/3)+m.pcs.map(p=>p.id+p.set+p.lay+Object.keys(p.ch).join("")+p.parts.length+(p.ice?1:0)+(p.hd[2]|0)).join(),o=this.sigs.get(m.n);if(o?o.k!==k:m.st!=="run"||m.hp<100){this.q.push(this.bodyOf(m));this.sigs.set(m.n,{k,ids:m.pcs.map(p=>p.id)})}for(const i of m.new)this.q.push({e:"cut",n:m.n,i,c:m.cuts.n,v:Array.from(m.cuts.f.slice(i*12,i*12+12)).map(r3)});m.new.clear();const f=m.fl;if(f&&f.v!==f.sv&&(f.all||this.t-(f.st||-9)>.12)){f.sv=f.v;f.st=this.t;this.q.push({e:"fl",n:m.n,s:Array.from(f.f.slice(0,f.n*4)).map(r3),a:f.all,v:f.pv})}}
    if(this.late){this.q.push(...this.late);this.late=null}const s=H.sn,k=s?s.st+s.m.n+(s.pc?s.pc.id:""):"";if(k!==this.snk){this.snk=k;this.q.push(s?{e:"sn",s:s.st,n:s.m.n,a:s.pc?s.pc.id&65535:0}:{e:"sn",s:"",n:0})}}
  parts(){const L=[];this.rot=(this.rot||0)+1;let j=0;for(const m of this.prey())for(const p of m.pcs)if(p.still<=44||(this.rot+j++*7)%40===0)L.push([m.n,p]);if(!L.length)return;const N=L.slice(0,20),b=new Uint8Array(2+N.reduce((a,[,p])=>a+4+p.p.length*6,0)),v=new DataView(b.buffer);b[0]=2;b[1]=N.length;let k=2;for(const[n,p]of N){b[k]=n;v.setUint16(k+1,p.id&65535);b[k+3]=p.p.length;k+=4;for(const q of p.p){for(let i=0;i<3;i++)v.setInt16(k+i*2,I16(q[i]*1000));k+=6}}this.net.fast(b)}
  // ---------- every picture: before the game moves
  tick(dt){this.last=performance.now();if(!this.net)return;this.t+=dt;const G=this.G;if(this.net.state==="off"&&G.st==="ware")this.connect();this.net.tick();this.voice.tick(dt);if(this.auto&&(this.wt+=dt)>14)this.alone_("");if(!this.live)return;this.prove();if(!G.going)this.follow();
    if((this.pt-=dt)<=0){this.pt=.5;this.people()}if((G.st==="hunt"||G.st==="town")&&!G.caught&&G.me&&G.me.alive&&!G.ghost&&G.red>0)G.red=Math.max(0,G.red-dt*.5)}
  // the server says where you belong, the game goes there
  follow(){const G=this.G,p=this.me();if(!p||this.pend)return;const w=G.st==="ware"||G.st==="sand"?G.st:"";if(w&&p.place!==w&&(w!=="ware"||p.place==="sand")){this.pend=w;this.net.send({t:"at",p:w});return}if(!this.shared)return;
    const md=MODE[p.place];if(md)G.mode=md;const r=this.r,H=r.mon===p.n,al=G.me&&G.me.alive&&!G.ghost,left=r.in.filter(n=>n!==r.mon&&!r.dead.includes(n)).length,T=G.town;
    if(p.place==="lobby"||p.place==="tlobby"){if(G.st!=="lobby")G.go(()=>G.toWait())}
    else if(p.place==="hunt"){if(r.ph==="hunt"&&(G.st!=="hunt"&&G.st!=="over"||this.hn!==r.n))G.go(()=>G.toHunt());else if(r.ph==="over"&&G.st==="hunt"){if(r.res==="left")G.over(!H,"THE MONSTER LEFT","");else if(r.res==="time")G.over(true,"TIME IS UP","");else if(r.res==="hollow")G.over(H,H?"YOU KILLED THEM ALL":"NOBODY MADE IT","");else G.over(!H&&al,H?"TIME IS UP":al?"YOU SURVIVED":"TIME IS UP",left+" got away")}}
    else if(p.place==="town"){if(r.ph==="hunt"&&(G.st!=="town"||this.hn!==r.n))G.go(()=>T.enter());else if(r.ph==="over"&&G.st==="town"&&!T.done){const who=!H&&T.boss?T.boss+" was "+G.mn:"";if(r.res==="left")T.end(!H,"THE MONSTER LEFT");else if(r.res==="gone")T.end(true,"EVERYBODY LEFT");else if(r.res==="hollow")T.end(H,H?"YOU FOUND THEM ALL":"NOBODY MADE IT",who);else T.end(!H&&al,H?"TIME IS UP":al?"YOU SURVIVED":"TIME IS UP",H?left+(left===1?" player":" players")+" got away":who)}}
    else if(p.place==="ware"&&G.st!=="ware"){G.msg("NEW SERVER","#ffd84a",4,"The old one is gone");G.go(()=>G.toWarehouse())}}
  // ---------- after the game moved: send
  flush(dt){if(!this.live||!this.shared)return;const G=this.G;this.sent=Math.max(0,this.sent-dt*25);if(G.hol)this.deeds();
    const o=G.P.pushed;if(o&&o.hinge)this.doors.set(o,.35);this.at_-=dt;if(this.at_>0)return;this.at_=this.count>8?1/12:1/20;if(this.count<2){this.q=[];this.ink=[];return}
    this.net.fast(pack(G));if(G.hol)this.parts();
    for(const[o,t]of this.doors){const left=t-.05;if(t>0||Math.abs(o.v)>.05)this.q.push({e:"d",i:o.i,a:r3(o.a),v:r3(o.v)});if(left<=0&&Math.abs(o.v)<=.05){this.q.push({e:"d",i:o.i,a:r3(o.a),v:0});this.doors.delete(o)}else this.doors.set(o,Math.max(0,left))}
    while(this.ink.length)this.q.push({e:"i",l:this.ink.splice(0,50)});for(const m of this.q)this.net.send({t:"ev",...m});this.q=[]}
  // ---------- the player board
  list(){if(!this.live)return[];const me=this.net.n;return this.room.ps.filter(p=>p.n!==me)}
  tap(p,j){const m=this.marks[p.pid]||(this.marks[p.pid]={});const k="mabr"[j];if(k==="r"){p.rep_=!p.rep_;this.reps=this.reps||{};this.reps[p.nid]=!this.reps[p.nid];this.net.send({t:"rep",n:p.n,on:this.reps[p.nid]?1:0})}else m[k]=m[k]?0:1;if(!m.m&&!m.a&&!m.b)delete this.marks[p.pid];this.keep();this.people();this.G.dirty.tab=1}
  marked(p,j){if(j===3)return!!(this.reps&&this.reps[p.nid]);return!!(this.marks[p.pid]||{})["mab"[j]]}
}
