// Online play. The headsets connect straight to each other (WebRTC). A free meeting service (PeerJS cloud) is only used to find each other.
// One player holds the server (host), all others are connected to that one. When the host leaves, the next player takes over.
import{Server,MAX}from"./server.js";
import{RELAY}from"./relay.js";
const MEET="wss://0.peerjs.com/peerjs?key=peerjs",ICE=[{urls:"stun:stun.l.google.com:19302"},{urls:"stun:stun.cloudflare.com:3478"},...(RELAY.server?[{urls:[`turn:${RELAY.server}?transport=udp`,`turn:${RELAY.server}?transport=tcp`],username:RELAY.name,credential:RELAY.pass}]:[])],VER=2,SILENT=3500;
const rid=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(v=>"abcdefghjkmnpqrstuvwxyz23456789"[v%31]).join(""),now=()=>performance.now(),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const roomId=(kind,code,k)=>`menkey-v${VER}-`+(kind==="private"?"prv-"+code.toLowerCase():"pub-"+k);
// ---------- the meeting service: one name, one line
class Meet{
  constructor(id,on){this.id=id;this.on=on;this.token=rid(12);this.ok=false;this.dead=false;this.beat=0}
  open(){return new Promise(done=>{let s,end=v=>{if(done){const d=done;done=null;clearTimeout(t);d(v)}};const t=setTimeout(()=>{end("fail");if(!this.ok&&s)s.close()},8000);try{s=this.s=new WebSocket(`${MEET}&id=${this.id}&token=${this.token}`)}catch(e){end("fail");return}
    s.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(m.type==="OPEN"){this.ok=true;this.taken=false;this.beat=now();end("own")}else if(m.type==="ID-TAKEN"){this.taken=true;end("taken");s.close()}else if(m.type==="ERROR")end("fail");else if(!this.dead)this.on(m,this)};s.onerror=()=>end("fail");s.onclose=()=>{end("fail");if(this.s===s)this.ok=false}})}
  send(type,dst,payload){if(this.ok&&this.s.readyState===1){this.s.send(JSON.stringify({type,dst,payload}));return true}return false}
  tick(){if(this.dead)return;const t=now();if(this.ok){if(t-this.beat>5000){this.beat=t;this.s.send(JSON.stringify({type:"HEARTBEAT"}))}}else if(!this.busy&&t-(this.tried||0)>5000){this.tried=t;this.busy=true;this.open().then(()=>{this.busy=false;if(this.dead)this.close()})}}
  close(){this.dead=true;this.ok=false;if(this.s)try{this.s.close()}catch(e){}}
}
// ---------- one direct connection: r = nothing gets lost, u = fast, a lost packet does not matter
class Link{
  constructor(id,on){this.id=id;this.on=on;this.open=false;this.shut=false;this.heard=now();const pc=this.pc=new RTCPeerConnection({iceServers:ICE});this.r=pc.createDataChannel("r",{negotiated:true,id:0});this.u=pc.createDataChannel("u",{negotiated:true,id:1,ordered:false,maxRetransmits:0});this.u.binaryType="arraybuffer";
    this.ready=new Promise(ok=>{this.yes=ok});this.first=new Promise(ok=>{this.tell=ok});this.buf=[];this.r.onopen=()=>{this.open=true;this.heard=now();this.yes(true)};this.r.onmessage=e=>{this.heard=now();if(this.shut||typeof e.data!=="string"||e.data.length>2e5)return;let m;try{m=JSON.parse(e.data)}catch(x){return}if(m&&typeof m==="object")on.msg(this,m)};this.u.onmessage=e=>{this.heard=now();if(!this.shut&&e.data instanceof ArrayBuffer)on.bin(this,new Uint8Array(e.data))};this.r.onclose=()=>this.close();pc.onconnectionstatechange=()=>{if(pc.connectionState==="failed"||pc.connectionState==="closed")this.close()}}
  async words(d){const pc=this.pc;await pc.setLocalDescription(d);for(const t=now(),max=RELAY.server?3000:1500;pc.iceGatheringState!=="complete"&&now()-t<max&&!(RELAY.server&&/ typ relay/.test((pc.localDescription||{}).sdp||""));)await sleep(40);return pc.localDescription.sdp}
  async offer(){return this.words(await this.pc.createOffer())}
  async answer(sdp){await this.pc.setRemoteDescription({type:"offer",sdp});return this.words(await this.pc.createAnswer())}
  say(m){if(this.r.readyState==="open")try{this.r.send(JSON.stringify(m))}catch(e){}}
  fast(b){if(this.u.readyState==="open"&&this.u.bufferedAmount<20000)try{this.u.send(b)}catch(e){}}
  close(){if(this.shut)return;this.shut=true;this.open=false;this.yes(false);this.tell(null);try{this.pc.close()}catch(e){}this.on.gone(this)}
}
// ---------- the whole thing, as the game sees it
export class Net{
  constructor(on){this.on=on;this.state="off";this.run=0;this.nid=rid(16);this.links=new Map();this.pend=new Set();this.calls=new Map();this.last=0;this.room=null;this.n=0;this.why=""}      // on: hello() = what the others may know about you, msg(m), bin(b), state()
  get online(){return this.state==="on"}  get host(){return!!this.S}  get count(){return this.S?this.S.count:this.room?this.room.ps.length:1}
  set_(s,why=""){this.state=s;this.why=why;this.on.state(s,why)}
  // find a server. public: the first one with a free place. private: the one with your code
  async go(kind,code="",avoid){this.leave();const run=++this.run,ok=()=>run===this.run;this.kind=kind;this.code=code;this.skip=[];this.lostn=0;this.set_("find");this.nid=rid(16);const self=this.self=new Meet(this.nid,(m,s)=>this.heard(m,s));if(await self.open()!=="own"){if(ok()){this.set_("alone","NO CONNECTION");this.again=now()+15000}return}if(!ok()){self.close();return}
    const until=now()+80000;for(let k=1;k<60&&ok();){const id=roomId(kind,code,k),s=new Meet(id,(m,q)=>this.heard(m,q)),c=await s.open();if(!ok()){s.close();return}
      if(c==="own"){this.k=k;this.lead(s);return}s.close();if(c==="fail"){this.set_("alone","NO CONNECTION");this.again=now()+15000;return}
      const a=await this.call(id,9000);if(!ok()){if(a&&a.link)a.link.close();return}if(a&&a.link){this.k=k;this.follow(a.link);return}
      if(a&&a.no==="kicked"&&kind==="private"){this.set_("alone","YOU WERE REMOVED FROM THIS SERVER");return}if(a&&a.no==="full"&&kind==="private"){this.set_("alone","THIS SERVER IS FULL");this.again=now()+15000;return}
      if(a&&a.no==="blocked"){if(kind==="private"){this.set_("alone","YOUR FRIEND IS THERE, BUT A WI-FI BLOCKS IT");this.again=now()+8000;return}this.skip.push(k)}if(kind==="public"){k++;continue}if(now()>until){this.set_("alone","COULD NOT REACH YOUR FRIENDS");this.again=now()+20000;return}await sleep(4000)}}
  // ask somebody for a connection. gives {link}, {no:"why"} or null (no answer). The meeting service only carries the two halves of the handshake, everything else goes over the direct connection
  async call(id,ms){const l=new Link(id,this.wires()),key="dc_"+rid(10);let end;const ans=new Promise(r=>{end=r});this.calls.set(key,end);const t=setTimeout(()=>end(null),ms);let out=null;try{const sdp=await l.offer();if(this.self&&this.self.send("OFFER",id,{sdp:{type:"offer",sdp},type:"data",connectionId:key,label:"menkey",reliable:true,serialization:"json"})){const a=await ans;if(a){await l.pc.setRemoteDescription({type:"answer",sdp:a});if(await Promise.race([l.ready,sleep(Math.max(ms,2500))])!==true)out={no:"blocked"};else{l.asking=1;l.say({t:"hi",...this.on.hello()});const m=await Promise.race([l.first,sleep(5000)]);if(m)out=m.t==="no"?{no:m.w}:{link:l}}}}}catch(e){console.warn("call",e.message)}clearTimeout(t);this.calls.delete(key);if(!out||!out.link){l.quiet=1;l.close()}return out}
  wires(){return{msg:(l,m)=>this.got(l,m),bin:(l,b)=>this.gotBin(l,b),gone:l=>this.lost(l)}}
  heard(m,s){const p=m.payload||{},w=p.sdp&&typeof p.sdp==="object"&&typeof p.sdp.sdp==="string"?p.sdp.sdp:"";if(m.type==="ANSWER"){const f=this.calls.get(p.connectionId);if(f&&w)f(w)}else if(m.type==="EXPIRE"){/* nobody there: the call ends by its clock */}
    else if(m.type==="OFFER"&&w&&this.pend.size<MAX*2){const l=new Link(m.src,this.wires());this.pend.add(l);l.answer(w).then(sdp=>s.send("ANSWER",m.src,{sdp:{type:"answer",sdp},type:"data",connectionId:p.connectionId}),e=>{console.warn("answer",e.message);l.close()});setTimeout(()=>{if(this.pend.delete(l))l.close()},12000)}}
  // you hold the server
  lead(sock,snap,left){this.up=null;this.sock=sock;this.links=new Map();this.S=new Server({me:this.nid,to:(nid,m)=>{if(nid===this.nid)this.mine(m);else{const l=this.links.get(nid);if(l)l.say(m)}},bin:(nid,b)=>{if(nid===this.nid)this.on.bin(b);else{const l=this.links.get(nid);if(l)l.fast(b)}},kick:nid=>{const l=this.links.get(nid);if(l)setTimeout(()=>l.close(),300)}},snap);this.S.join(this.nid,this.on.hello());if(left)this.S.left(left);this.last=now();this.set_("on");this.S.tick(0)}
  // somebody else holds it
  follow(l){this.S=null;this.up=l;this.moving=false;this.set_("on");l.asking=0;const b=l.buf;l.buf=[];for(const m of b)if(this.up===l)this.mine(m)}
  mine(m){if(m.t==="you")this.n=m.n;else if(m.t==="room")this.room=m;else if(m.t==="c"){const r=this.room&&this.room[m.k==="w"?"w":"r"];if(r)r.clock=m.c}else if(m.t==="kick"){const w="YOU WERE REMOVED FROM THIS SERVER";this.leave();this.set_("alone",w);return}else if(m.t==="again"){this.go(this.kind,this.code);return}else if(m.t==="bye"){if(this.up){const l=this.up;l.said=1;l.close()}return}this.on.msg(m)}
  got(l,m){if(l.asking){if(m.t!=="no"&&l.buf.length<50)l.buf.push(m);l.tell(m);return}if(l===this.up){this.mine(m);return}
    if(m.t==="hi"&&this.pend.delete(l)){let no="moved";if(this.S){const o=this.links.get(l.id);if(o){this.links.delete(l.id);o.quiet=1;o.close()}this.links.set(l.id,l);no=this.S.join(l.id,m)}if(no){if(this.links.get(l.id)===l)this.links.delete(l.id);l.say({t:"no",w:no});setTimeout(()=>{l.quiet=1;l.close()},400)}return}
    if(this.S&&this.links.get(l.id)===l){const t=now();if(!(t-l.mt<1000)){l.mt=t;l.mc=0}if(m.t==="bye"){this.links.delete(l.id);l.quiet=1;l.close();this.S.gone(l.id,true)}else if(++l.mc<400)this.S.from(l.id,m)}}      // nobody can flood the server
  gotBin(l,b){if(this.S){if(this.links.get(l.id)===l)this.S.bin(l.id,b)}else if(l===this.up)this.on.bin(b)}
  send(m){if(this.S)this.S.from(this.nid,m);else if(this.up)this.up.say(m)}
  fast(b){if(this.S)this.S.bin(this.nid,b);else if(this.up)this.up.fast(b)}
  lost(l){this.pend.delete(l);if(l.quiet||l.asking)return;if(this.S){if(this.links.get(l.id)===l){this.links.delete(l.id);this.S.gone(l.id)}}else if(l===this.up&&!this.moving){this.up=null;this.move(l)}}
  // the host is gone. Everybody knows the same list, so everybody agrees who is next
  async move(l){const run=this.run,ok=()=>run===this.run,R=this.room;this.moving=true;this.set_("move");if(!R){this.go(this.kind,this.code);return}const L=[...R.ps].sort((a,b)=>a.j-b.j).filter(p=>p.nid!==l.id);
    if(!l.said){const a=await this.call(l.id,1800);if(!ok()){if(a&&a.link)a.link.close();return}if(a&&a.link){this.follow(a.link);return}}
    for(const p of L){if(p.nid===this.nid){this.moving=false;this.lead(null,R,l.said?l.id:"");return}for(let i=0;i<6;i++){const a=await this.call(p.nid,4000);if(!ok()){if(a&&a.link)a.link.close();return}if(a&&a.link){this.follow(a.link);return}if(!a||a.no!=="moved")break;await sleep(700)}}      // "moved": it has not noticed yet, ask again
    this.moving=false;if(ok())this.go(this.kind,this.code)}
  leave(){this.run++;if(this.S){for(const l of this.links.values()){l.say({t:"bye"});l.quiet=1;setTimeout(()=>l.close(),250)}}if(this.up){const l=this.up;l.say({t:"bye"});l.quiet=1;setTimeout(()=>l.close(),250)}for(const s of[this.self,this.sock])if(s)s.close();this.self=this.sock=this.S=this.up=this.room=null;this.links=new Map();this.moving=false;this.again=0;this.n=0;if(this.state!=="off")this.set_("off")}
  // two servers with the same name (the line to the meeting service was gone for a moment and somebody else took the name): everybody here moves over to the other one
  merge(){for(const l of this.links.values())l.say({t:"again"});const run=this.run;this.lostn=0;this.merging=true;setTimeout(()=>{this.merging=false;if(run===this.run)this.go(this.kind,this.code)},this.links.size?300:0)}
  // called for every picture (and by a slow clock, when no pictures come)
  tick(){const t=now(),dt=(t-this.last)/1000;this.last=t;if(this.self)this.self.tick();
    if(this.S){if(dt>SILENT/1000&&(this.links.size||dt>15)){this.go(this.kind,this.code);return}      // this headset was asleep: the others have a new host by now
      this.S.tick(Math.min(dt,1));for(const l of[...this.links.values()])if(t-l.heard>SILENT*2.2)l.close();
      if(this.sock)this.sock.tick();if(!this.merging&&(this.sock?this.sock.taken:this.lostn>3)&&(!this.links.size||!this.S.busy)){this.merge();return}if(this.sock);else if(!this.claim&&t-(this.ct||0)>6000){this.ct=t;this.claim=true;const run=this.run,s=new Meet(roomId(this.kind,this.code,this.k||1),(m,q)=>this.heard(m,q));s.open().then(c=>{this.claim=false;if(c==="own"&&run===this.run&&this.S&&!this.sock)this.sock=s;else{if(c==="taken")this.lostn++;s.close()}})}}      // after a change of host: get the name of the server, so new players find it
    else if(this.up){if(dt>1)this.up.heard=Math.max(this.up.heard,t-SILENT+1500);if(t-this.up.heard>SILENT)this.up.close()}
    else if(this.state==="alone"&&this.again&&t>this.again){this.again=0;this.go(this.kind,this.code)}}
}
