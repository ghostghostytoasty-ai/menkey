// Moving with your arms, like Gorilla Tag. The idea (hands that stick where they touch and push the body) follows
// Another Axiom's GorillaLocomotion, MIT licence, see LICENSES.txt. This is our own version for this game's walls.
import{add,sub,mul,ads,dot,len,dist,norm,lerp,flat,clamp,rz,dir,cross,mm,mix}from"./m.js";
export const JUMP=1.95;                                                             // how much stronger a jump is than the push of your hands
export class Player{
  constructor(){this.S=1;this.yaw=0;this.rig=[0,0,0];this.vel=[0,0,0];this.h={L:{},R:{}};this.hist=[];this.w=null;this.lock=0;this.air=0}
  rot(v){const c=Math.cos(this.yaw),s=Math.sin(this.yaw);return[v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]]}
  wpt(p){return add(this.rig,mul(this.rot(p),this.S))}
  size(S){const big=S>1.7;this.S=S;this.hr=.05*(big?.95:.88)*S;this.HR=big?Math.min(.27,.11*S):.115*S;this.br=big?Math.min(.37,.125*S):.145*S;this.bd=(big?.55:.41)*S;this.ag=big?1.15:1;this.bq=this.bd;this.big=big;this.arm=(big?1.07:.80)*S}      // hands, head, belly, how high the head sits over the belly, how far the hands reach
  put(w,p,yaw,inp){this.w=w;if(yaw!==undefined){const f=mul(inp.head.z,-1),a=Math.atan2(f[0],-f[1]);this.yaw=yaw-a}this.rig=sub(p,mul(this.rot(inp.head.p),this.S));this.vel=[0,0,0];this.hist=Array.from({length:6},()=>[0,0,0]);this.body=null;this.bq=this.bd;if(this.big){const q=w.sweep(p,this.br*.95,[0,0,-this.bd]);if(q)this.bq=Math.max(.05,p[2]-q.p[2])}   // starts with a calm past, so a hand near a wall can not throw you
    this.head=p.slice();for(const k of"LR"){const h=this.h[k];const to=this.want(inp,k),q=w.sweep(p,this.hr,sub(to,p));h.last=q?q.p:to;h.on=false;h.n=null;h.pre=h.last}this.mat=0;this.floor=false}
  want(inp,k){return this.wantAt(inp,k,this.head)}
  far(p){return ads(this.head,sub(this.wpt(p),this.head),this.ag||1)}                 // where a spot of your real hand is in the game: the big one has longer arms than you
  turn(a,inp){const H=this.wpt(inp.head.p);this.yaw+=a;this.rig=add(this.rig,sub(H,this.wpt(inp.head.p)));const c=Math.cos(a),s=Math.sin(a),R=v=>[H[0]+(v[0]-H[0])*c-(v[1]-H[1])*s,H[1]+(v[0]-H[0])*s+(v[1]-H[1])*c,v[2]];for(const k of"LR"){this.h[k].last=R(this.h[k].last);this.h[k].on=false}this.hist=this.hist.map(v=>[v[0]*c-v[1]*s,v[0]*s+v[1]*c,v[2]])}
  ride(d){this.rig=add(this.rig,d);this.head=add(this.head,d);for(const k of"LR")this.h[k].last=add(this.h[k].last,d)}
  cast(a,v,r,slip,k){let h=this.w.sweep(a,r,v);for(let i=0;h&&h.h.o&&h.h.o.hinge&&i<3;i++){const o=h.h.o,m=mul(v,1-h.k);if(!this.w.push(o,h.h.q,m)&&!this.w.push(o,h.h.q,mul(m,.5)))break;this.pushed=o;h=this.w.sweep(h.p,r,m);if(!h)return null}
    if(!h)return null;const n=h.h.n,rest=mul(v,1-h.k),sl=mul(flat(rest,n),slip);let p=h.p;if(len(sl)>1e-5){const g=this.w.sweep(p,r,sl);p=g?g.p:add(p,sl)}return{p,n,m:h.h.m,o:h.h.o,t:h.h.t}}
  step(inp,dt,ev){                                                                   // one frame. ev(hand, info) is called when a hand lands
    const w=this.w,g=9.8;this.pushed=null;const H=()=>this.wpt(inp.head.p);let head=H();const free=this.lock>0;
    if(free){for(const k of"LR"){this.h[k].last=this.want2(inp,k,head);this.h[k].on=false}this.head=head;return}
    // 1. where did each hand go since the last frame, and did it hit something?
    const old=this.rig.slice(),mv={},c={},was={L:this.h.L.on,R:this.h.R.on};for(const k of"LR"){const h=this.h[k];if(!inp[k].on||h.busy||h.slide){c[k]=null;if(h.slide)was[k]=false;continue}const cur=this.wantAt(inp,k,head);h.cur=cur;const e=w.nearest(h.last,this.hr-.012);if(e){const o=this.head,q=w.sweep(o,this.hr,sub(h.last,o));h.last=q&&q.k>.02?q.p:o.slice();h.on=was[k]=false}   // a hand that ended up inside something frees itself
      const v=sub(cur,h.last);v[2]-=2*g*dt*dt;c[k]=this.cast(h.last,v,this.hr,.03,k);if(c[k])mv[k]=was[k]?sub(h.last,cur):sub(c[k].p,cur)}
    const touch=!!(c.L||c.R);let m=[0,0,0];if((c.L||was.L)&&(c.R||was.R)&&(mv.L||mv.R))m=mul(add(mv.L||[0,0,0],mv.R||[0,0,0]),.5);else m=add(mv.L||[0,0,0],mv.R||[0,0,0]);
    if(touch){this.vel=[0,0,0];this.air=0}else{this.vel[2]-=g*dt;const s=len(this.vel);if(s>14)this.vel=mul(this.vel,14/s);m=add(m,mul(this.vel,dt));this.air+=dt}
    if(w.corn)m=this.wade(w,m,mv,touch,dt);
    // 2. the head and the body must not go through walls
    let tgt=add(head,m),d=sub(tgt,this.head);let hh=w.sweep(this.head,this.HR,d);if(hh&&hh.h.o&&hh.h.o.hinge&&w.push(hh.h.o,hh.h.q,mul(d,1-hh.k))){this.pushed=hh.h.o;hh=w.sweep(this.head,this.HR,d)}if(hh){const n=hh.h.n,sl=flat(mul(d,1-hh.k),n),g2=w.sweep(hh.p,this.HR,sl);const e=g2?g2.p:add(hh.p,sl);tgt=e;if(!touch){const vn=dot(this.vel,n);if(vn<0)this.vel=ads(this.vel,n,-vn)}}
    if(this.big&&hh&&!(hh.h.o&&hh.h.o.hinge)){                                   // something in front of its face, but lower down it is free: a door. It bends down by itself
      const g0=add(head,m);for(const z of[.12,.25,.4,.6,.85,1.1]){if(this.bq-z<.26*this.S)break;const a=[this.head[0],this.head[1],this.head[2]-z],v=[g0[0]-a[0],g0[1]-a[1],0];if(w.nearest(a,this.HR)||w.sweep(a,this.HR,v)||Math.hypot(v[0],v[1])>1e-6&&w.sweep(a,this.HR,mul(v,.35/Math.hypot(v[0],v[1]))))continue;const k=Math.min(z,4.2*dt);tgt=[tgt[0],tgt[1],tgt[2]-k];this.bq-=k;this.low=.3;break}}
    this.low=Math.max(0,(this.low||0)-dt);
    if(this.bq<this.bd&&!this.low){const t=Math.min(this.bd,this.bq+2.4*this.S*dt),q=w.nearest([tgt[0],tgt[1],tgt[2]-t],this.br);if(!q)this.bq=t;else if(q.n[2]>.6){const u=1.5*dt,k=w.nearest([tgt[0],tgt[1],tgt[2]+u],this.HR+.01);if(!k){tgt=add(tgt,[0,0,u]);this.bq=Math.min(this.bd,this.bq+u)}}}      // the big one stands up again as soon as there is room
    let b=[tgt[0],tgt[1],tgt[2]-this.bq];const b0=this.body||b,bv=sub(b,b0);this.floor=false;if(len(bv)>this.br*.6&&len(bv)<2.5){const q=w.sweep(b0,this.br,bv);if(q){const s=sub(q.p,b);tgt=add(tgt,s);b=q.p}}
    for(let i=0;i<4;i++){const q=w.nearest(b,this.br);if(!q||q.d>=this.br-.001)break;if(q.o&&q.o.hinge&&i===0&&w.push(q.o,q.q,mul(q.n,-(this.br-q.d)))){this.pushed=q.o;continue}if(this.big&&i===0&&Math.abs(q.n[2])<.5&&!hh&&this.bq>.27*this.S){const c=[tgt[0],tgt[1],tgt[2]-.26*this.S];if(!w.nearest(c,this.br*.94)){this.bq=.26*this.S;b=c;continue}}      // a wall in front of the body, but nothing in front of the head: a window. It pulls its body up and goes through
      const e=mul(q.n,this.br-q.d);b=add(b,e);tgt=add(tgt,e);if(q.n[2]>.6){this.floor=true;this.mat=q.m;this.on=q.o}if(!touch){const vn=dot(this.vel,q.n);if(vn<0)this.vel=ads(this.vel,q.n,-vn)}}
    this.gr=this.floor?0:(this.gr||0)+dt;if(this.floor&&!touch){const f=Math.exp(-7*dt);this.vel[0]*=f;this.vel[1]*=f}
    const h2=w.nearest(tgt,this.HR*.9);if(h2&&h2.d<this.HR*.9&&!(h2.o&&h2.o.hinge)){tgt=ads(tgt,h2.n,this.HR*.9-h2.d)}
    this.body=b;this.rig=add(this.rig,sub(tgt,head));head=H();this.head=head;
    // 3. put the hands where they ended up
    const both=(c.L||was.L)&&(c.R||was.R);for(const k of"LR"){const h=this.h[k];h.pre=h.last;if(!inp[k].on||h.busy){h.last=this.wantAt(inp,k,head);h.on=false;h.n=null;continue}const cur=this.wantAt(inp,k,head);h.cur=cur;if(h.slide){if(w.nearest(h.last,this.hr-.012))h.last=w.sweep(head,this.hr,sub(h.last,head))?.p||head.slice();const r=this.cast(h.last,sub(cur,h.last),this.hr,1,k),q=w.nearest(r?r.p:cur,this.hr+.07*this.S);h.last=r?r.p:cur;h.on=!!q;h.n=q?q.n:null;h.m=q?q.m:0;h.o=q?q.o:null;h.at=q?q.q:null;continue}      // drawing with blood: the hand slides over the wall and does not push you
      const r=this.cast(h.last,sub(cur,h.last),this.hr,both?0:.03,k),hit=r||c[k];const sp=len(sub(cur,h.last))/Math.max(dt,.004);if(r)h.last=r.p;else h.last=cur;const on=!!(r||(c[k]&&dist(cur,h.last)<.03));if(on&&!h.on&&ev)ev(k,hit,Math.max(sp,len(this.hist[this.hist.length-1]||[0,0,0])));h.on=on;h.n=on?hit.n:null;h.m=on?hit.m:0;h.o=on?hit.o:null;
      if(on&&dist(cur,h.last)>1.0*this.S&&!w.sweep(head,this.hr,sub(cur,head))){h.last=cur;h.on=false}
      if(dist(h.last,head)>this.arm*1.35){h.last=w.sweep(head,this.hr,sub(cur,head))?.p||cur;h.on=false}}
    // 4. how fast are we going? pushing off fast enough makes a jump
    const v=mul(sub(this.rig,old),1/Math.max(dt,.004));this.hist.push(v);if(this.hist.length>Math.max(5,Math.round(.085/dt)))this.hist.shift();if(this.h.L.on||this.h.R.on||touch){const a=mul(this.hist.reduce(add,[0,0,0]),1/this.hist.length),s=len(a);if(s>.4){this.vel=mul(a,Math.min(s*1.1,7*Math.sqrt(Math.min(this.S,2.3)))/s);if(this.vel[2]>0)this.vel[2]=Math.min(this.vel[2]*mix(1,JUMP,clamp((this.vel[2]-.7)/1.6)),8.4*Math.sqrt(Math.min(this.S,1.9)))}}      /* a push down really throws you up; running stays as it was */
    if(this.rig.some(x=>!isFinite(x)))this.bad=true}
  // deep in the corn you are slow: the stalks hold you back. Hands on the ground slip by what was lost, so nothing builds up and throws you later
  wade(w,m,mv,touch,dt){const H=this.head,q=w.deep([H[0],H[1],H[2]-this.bq]),v0=this.cv||0;let s=Math.hypot(m[0],m[1]);this.corn=q;if(q<.15){this.cv=s/dt;return m}
    const k=clamp((q-.15)/.25),lim=mix(11,this.big?2.6:2.0,k*(2-k)),L=Math.max(lim,Math.min(v0,11)*Math.exp(-9*dt))*dt;if(s>L){const f=L/s,lost=[m[0]*(1-f),m[1]*(1-f),0];m=[m[0]*f,m[1]*f,m[2]];if(touch){for(const k of"LR")if(mv[k]){const h=this.h[k],v=mul(lost,-1),g=w.sweep(h.last,this.hr,v);h.last=g?g.p:add(h.last,v)}}else{this.vel[0]*=f;this.vel[1]*=f}s=L}this.cv=s/dt;return m}
  wantAt(inp,k,head){const d=mul(sub(this.wpt(inp[k].p),head),this.ag||1),L=len(d);return ads(head,d,L>this.arm?this.arm/L:1)}
  want2(inp,k,head){return this.wantAt(inp,k,head)}
}
