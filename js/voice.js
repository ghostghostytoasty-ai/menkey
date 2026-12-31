// Voice chat with proximity: you hear players who are near, loud when close, quiet when far, dull behind a wall. A scream goes further than talking.
// Your voice goes to the player who holds the server, and from there only to those who are near enough. Nothing is saved.
import{dist,clamp,mix}from"./m.js";
import{reach,loudness}from"./server.js";
const RATE=48000,N=1920,ASK={audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false},now=()=>performance.now();
const OPUS={codec:"opus",sampleRate:RATE,numberOfChannels:1,bitrate:24000,opus:{frameDuration:40000,application:"voip",complexity:5}};
// ---------- the simple way to make voices small (4 bits a step, 16000 steps a second), for browsers without Opus. Every packet can be read alone
const ST=[];for(let i=0,v=7;i<89;i++){ST.push(Math.min(32767,Math.floor(v)));v=v*1.1+.4}const IX=[-1,-1,-1,-1,2,4,6,8];
export function squeeze(d,s){const n=d.length/3|0,o=new Uint8Array(3+(n>>1)),v=new DataView(o.buffer);v.setInt16(0,s.p);o[2]=s.i;for(let k=0;k<n;k++){const x=clamp((d[k*3]+d[k*3+1]+d[k*3+2])/3,-1,1)*32767,st=ST[s.i];let e=x-s.p,c=0;if(e<0){c=8;e=-e}let a=st>>3;if(e>=st){c|=4;e-=st;a+=st}if(e>=st>>1){c|=2;e-=st>>1;a+=st>>1}if(e>=st>>2){c|=1;a+=st>>2}s.p=clamp(c&8?s.p-a:s.p+a,-32768,32767);s.i=clamp(s.i+IX[c&7],0,88);o[3+(k>>1)]|=k&1?c<<4:c}return o}
export function unsqueeze(b,s){const v=new DataView(b.buffer,b.byteOffset,b.length),n=(b.length-3)*2,o=new Float32Array(n*3);let p=v.getInt16(0),i=Math.min(88,b[2]),l=s.l||0;for(let k=0;k<n;k++){const c=b[3+(k>>1)]>>(k&1?4:0)&15,st=ST[i];let a=st>>3;if(c&4)a+=st;if(c&2)a+=st>>1;if(c&1)a+=st>>2;p=clamp(c&8?p-a:p+a,-32768,32767);i=clamp(i+IX[c&7],0,88);const x=p/32768;for(let j=0;j<3;j++)o[k*3+j]=l+(x-l)*(j+1)/3;l=x}s.l=l;return o}
// ---------- one other player who talks
class Talker{
  constructor(V,n){this.V=V;this.n=n;this.last=-1e4;this.seq=0;this.lv=0;this.next=0;this.jit=.08;this.k=0;this.gaps=new Map();this.s={};this.gain=0;this.wt=0;this.wall=this.w=0;this.got=0;this.lost=0}
  put(kind,seq,lv,data){const t=now(),pause=t-this.last>1500;let gap=0;if(!pause){const k=seq-this.seq&255;if(!k||k>200)return;gap=k-1}this.seq=seq;this.last=t;this.got++;this.lost+=gap;this.lv=Math.max(lv,this.lv*.7);if(kind===1){if(data.length>4)this.play(unsqueeze(data,this.s),gap)}else if(typeof AudioDecoder!=="undefined"){if(!this.dec||this.dec.state!=="configured"){this.dec=new AudioDecoder({output:f=>{const a=new Float32Array(f.numberOfFrames),g=this.gaps.get(f.timestamp)||0;this.gaps.delete(f.timestamp);try{f.copyTo(a,{planeIndex:0,format:"f32-planar"})}finally{f.close()}this.play(a,g)},error:e=>{this.dec=null;console.warn("voice",e.message)}});this.dec.configure({codec:"opus",sampleRate:RATE,numberOfChannels:1})}const ts=this.k++*40000;if(gap)this.gaps.set(ts,gap);this.dec.decode(new EncodedAudioChunk({type:"key",timestamp:ts,data}))}}
  // the pieces are put one after the other. A little waiting time hides that some come late
  play(a,gap){const c=this.V.c;if(!c||c.state==="suspended")return;const t=c.currentTime,L=a.length/RATE;this.wire(c);let soft=0;if(this.next<t+.01){if(this.next>t-.3)this.jit=Math.min(.2,this.jit+.025);else this.jit=Math.max(.07,this.jit-.01);this.next=t+this.jit;soft=1}else if(gap){if(gap===1&&this.old)this.put_(c,this.old,this.next,.5);this.next+=Math.min(gap,4)*L;soft=1}
    if(this.next>t+.4){this.cut=1;return}if(this.cut){this.cut=0;soft=1}if(soft)for(let i=0;i<120&&i<a.length;i++)a[i]*=i/120;this.old=a;this.put_(c,a,this.next,1);this.next+=L}
  put_(c,a,t,v){const b=c.createBuffer(1,a.length,RATE);b.getChannelData(0).set(a);const s=c.createBufferSource();s.buffer=b;let e=s;if(v!==1){const g=c.createGain();g.gain.setValueAtTime(v,t);g.gain.linearRampToValueAtTime(0,t+a.length/RATE);e=s.connect(g)}e.connect(this.g);s.start(t)}
  wire(c){if(this.on)return;if(!this.g){this.g=c.createGain();this.g.gain.value=0;this.f=c.createBiquadFilter();this.f.type="lowpass";this.f.frequency.value=16000;this.pan=this.V.on.G.snd.node([0,0,-50],2);this.pan.rolloffFactor=1;this.g.connect(this.f).connect(this.pan)}this.pan.connect(this.V.bus());this.on=true}
  rest(){if(this.on){this.pan.disconnect();this.on=false}}
  end(){this.rest();if(this.dec&&this.dec.state!=="closed")try{this.dec.close()}catch(e){}this.dec=null}
}
// ---------- your microphone and all the voices
export class Voice{
  constructor(on){this.on=on;this.us=new Map();this.ok=false;this.mic=null;this.run=0;this.lv=0;this.low=.003;this.open=0;this.seq=0;this.ts=0;this.sent=0;this.asked=false;this.sq={p:0,i:0};this.can=typeof navigator!=="undefined"&&!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)&&typeof AudioWorkletNode!=="undefined";}
  get c(){return this.on.G.snd.c}
  get state(){return this.mic?"on":this.busy?"wait":"none"}
  bus(){const c=this.c;if(!this.out){const k=this.out=c.createDynamicsCompressor(),v=c.createGain();k.threshold.value=-14;k.ratio.value=6;v.gain.value=.9;k.connect(v).connect(c.destination)}return this.out}                  // its own way to your ears: voices are never in the films
  // before VR: the browser asks you once. The microphone is closed again right after
  async ask(){this.asked=true;if(!this.can)return false;try{if((await navigator.permissions.query({name:"microphone"})).state==="granted"){this.ok=true;this.news();return true}}catch(e){}try{const s=await navigator.mediaDevices.getUserMedia(ASK);for(const t of s.getTracks())t.stop();this.ok=true}catch(e){this.ok=false;this.why=e.name}this.news();return this.ok}
  // open mic: it is on the whole time you are in VR, and closed when VR ends. If it stops by itself it is opened again
  async start(){const c=this.c;this.want=true;this.try_=now();if(!c||!this.can||!this.ok||this.mic||this.busy)return;this.busy=true;const run=++this.run;let s=null;try{s=await navigator.mediaDevices.getUserMedia(ASK);if(!this.mod){await c.audioWorklet.addModule(new URL("mic.js",import.meta.url));this.mod=true}let opus=false;if(typeof AudioEncoder!=="undefined")try{opus=(await AudioEncoder.isConfigSupported(OPUS)).supported}catch(e){}if(run!==this.run)throw Error("stopped");
      const src=c.createMediaStreamSource(s),w=new AudioWorkletNode(c,"mic",{numberOfInputs:1,numberOfOutputs:1,channelCount:1,channelCountMode:"explicit"});w.port.onmessage=e=>this.frame(e.data);src.connect(w);w.connect(c.destination);this.mic={s,src,w};this.opus=opus;for(const t of s.getTracks())t.onended=()=>{if(this.mic&&this.mic.s===s)this.shut()}}
    catch(e){if(s)for(const t of s.getTracks())t.stop();if(e.message!=="stopped"){this.why=e.name;if(e.name==="NotAllowedError")this.ok=false;console.warn("microphone",e.message)}}finally{this.busy=false;this.news()}}
  stop(){this.want=false;this.shut()}
  shut(){this.run++;const m=this.mic;this.mic=null;this.open=0;this.lv=0;this.pre=null;if(m){for(const t of m.s.getTracks())t.stop();m.w.port.onmessage=null;m.src.disconnect();m.w.disconnect()}if(this.enc&&this.enc.state!=="closed")try{this.enc.close()}catch(e){}this.enc=null;this.news()}
  hush(){for(const u of this.us.values())u.end();this.us.clear()}
  news(){const G=this.on.G;if(G.dirty)G.dirty.tab=1}
  // ---------- your voice. Only sent when you really say something and somebody is there
  frame(d){const o=this.on;if(!o.live||!o.shared||o.count<2){this.open=0;this.pre=null;this.lv=0;return}let e=0;for(let i=0;i<d.length;i++)e+=d[i]*d[i];const r=Math.sqrt(e/d.length);this.low=r<this.low?mix(this.low,r,.3):Math.min(.008,Math.max(.0008,this.low)*1.004);this.lv=Math.max(r,this.lv*.8);
    if(r>Math.max(.006,this.low*3)){if(!this.open&&this.pre)this.small(this.pre);this.open=10}else if(this.open>0)this.open--;if(this.open>0){this.small(d);this.pre=null}else this.pre=d}
  small(d){if(!this.opus||this.on.room.ps.some(p=>p.a)){this.emit(1,squeeze(d,this.sq));return}if(!this.enc||this.enc.state!=="configured"){this.enc=new AudioEncoder({output:k=>{const b=new Uint8Array(k.byteLength);k.copyTo(b);this.emit(0,b)},error:e=>{this.enc=null;this.opus=false;console.warn("voice",e.message)}});this.enc.configure(OPUS)}
    if(this.enc.encodeQueueSize>8)return;const a=new AudioData({format:"f32",sampleRate:RATE,numberOfFrames:d.length,numberOfChannels:1,timestamp:this.ts,data:d});this.ts+=Math.round(d.length/RATE*1e6);try{this.enc.encode(a)}finally{a.close()}}
  emit(kind,data){const o=this.on;if(!o.live||!o.shared)return;const b=new Uint8Array(4+data.length);b[0]=3;b[1]=kind;b[2]=this.seq=this.seq+1&255;b[3]=loudness(this.lv);b.set(data,4);this.sent++;o.net.fast(b)}
  // ---------- the others
  quiet(n){const o=this.on,p=o.room&&o.room.ps.find(q=>q.n===n),m=p&&o.marks[p.pid];return!p||!!(m&&(m.m||m.b))}      // MUTE and BLOCK
  hear(b){const n=b[1];if(b.length<7||!this.c||n===this.on.net.n||this.quiet(n))return;let u=this.us.get(n);if(!u){if(this.us.size>24)return;this.us.set(n,u=new Talker(this,n))}try{u.put(b[2],b[3],b[4],b.slice(5))}catch(e){console.warn("voice",e.message)}}
  mouth(n){const o=this.on;if(o.hol&&o.hol.n===n)return o.hol.o?o.hol.eye():null;const m=o.others&&o.others.get(n);return m?m.st==="run"?m.way.c?m.way.c.p:null:m.top():null}
  talks(n){const u=this.us.get(n);return!!u&&now()-u.last<260&&!this.quiet(n)}
  level(n){return this.talks(n)?this.us.get(n).lv/255:0}
  // where every voice is, how loud, and what is in between (3 lines, so a tree alone is not a wall)
  tick(dt){const c=this.c,G=this.on.G;if(this.want&&this.ok&&!this.mic&&!this.busy&&now()-this.try_>8000)this.start();if(!c||!this.us.size)return;const e=G.P.head,t=now(),ct=c.currentTime,set=(p,v,s)=>p.setTargetAtTime?p.setTargetAtTime(v,ct,s):p.value=v;for(const[n,u]of this.us){const idle=t-u.last;if(idle>12000||!this.on.live){u.end();this.us.delete(n);continue}if(idle>1200&&u.next<ct)u.rest();if(!u.g)continue;const p=this.mouth(n);u.lv*=Math.exp(-1.2*dt);let v=0;
      if(p&&!this.quiet(n)){const d=dist(p,e);if((u.wt-=dt)<=0){u.wt=.15;let k=0;if(d>.6){const x=[-(p[1]-e[1])/d*.7,(p[0]-e[0])/d*.7,0];for(const s of[-1,0,1])if(!G.w.clear([e[0]+x[0]*s*.3,e[1]+x[1]*s*.3,e[2]],[p[0]+x[0]*s,p[1]+x[1]*s,p[2]]))k++}u.wall=k/3;if(!u.gain)u.w=u.wall}u.w=mix(u.w,u.wall,1-Math.exp(-8*dt));const far=reach(u.lv)*(1-.4*u.w),s=clamp((u.lv-70)/80);v=1.7*(1+s)*clamp((far-d)/(far*.35))*(1-.4*u.w);if(u.pan.positionX){u.pan.positionX.value=p[0];u.pan.positionY.value=p[1];u.pan.positionZ.value=p[2]}else u.pan.setPosition(...p)}
      u.gain=v;set(u.g.gain,v,.06);set(u.f.frequency,16000*Math.pow(.04,u.w),.08)}}
}
