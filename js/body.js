// Bones and poses. Model space: the character looks along -y, z is up, its left hand is at +x.
import{add,sub,mul,ads,dot,cross,len,dist,norm,lerp,mix,clamp,smooth,flat,mm,inv,pt,dir,col,pos,at,rot,rz,scl,trn,between,axes,row16,ID}from"./m.js";
export class Skel{constructor(d){this.B=d.bones;this.ix={};d.bones.forEach((b,i)=>this.ix[b]=i);this.par=d.par;this.len=d.len;this.rest=d.rest.map(row16);this.inv=this.rest.map(inv);this.loc=this.rest.map((r,i)=>d.par[i]<0?r:mm(this.inv[d.par[i]],r));this.n=d.bones.length}}
const R0=axes([-1,0,0],[0,0,1],[0,1,0]),R0t=inv(R0);
export class Pose{
  constructor(s){this.s=s;this.b=new Array(s.n).fill(null);this.pal=new Float32Array(s.n*12);this.W=new Array(s.n)}
  reset(){this.b.fill(null)}
  i(n){return typeof n==="number"?n:this.s.ix[n]}
  frame(i){const p=this.s.par[i];return p<0?this.s.loc[i]:mm(this.mat(p),this.s.loc[i])}
  mat(n){const i=this.i(n),f=this.frame(i);return this.b[i]?mm(f,this.b[i]):f}
  put(n,M){const i=this.i(n);this.b[i]=mm(inv(this.frame(i)),M)}
  head(n){return pos(this.mat(n))}
  carry(n,p){const i=this.i(n);return pt(this.mat(i),pt(this.s.inv[i],p))}
  spin(n,R){const m=this.mat(n),h=pos(m);this.put(n,at(mm(R,at(m,[0,0,0])),h))}
  aim(n,t){const m=this.mat(n);this.spin(n,between(norm(col(m,1)),norm(sub(t,pos(m)))))}
  turn(n,ax,deg){if(deg)this.spin(n,rot(ax,deg*Math.PI/180))}
  orient(n,d,up){const y=norm(d),z=norm(flat(up,y));this.put(n,axes(cross(y,z),y,z,this.head(n)))}
  curl(S,a){["index","middle","thumb"].forEach((f,k)=>{for(let i=1;i<4;i++)this.b[this.s.ix[f+".0"+i+"."+S]]=rot([1,0,0],-a[k]*Math.PI/180)})}
  lift(v){this.put("root",mm(trn(v),this.mat("root")))}
  arm(S,o){                                                                          // wrist to o.to, elbow toward o.pole; real arms can be longer than monkey arms, so it may stretch
    const u="upper_arm."+S,f="forearm."+S,h=this.head(u);let a=this.s.len[this.i(u)],b=this.s.len[this.i(f)],v=sub(o.to,h),L=len(v),m=(a+b)*.998,k=1;if(L>m){k=Math.min(L/m,o.stretch||1);a*=k;b*=k;m*=k}L=clamp(L,Math.abs(a-b)+.02,m);v=norm(v);const q=norm(flat(o.pole,v)),x=(a*a-b*b+L*L)/(2*L),e=add(ads(h,v,x),mul(q,Math.sqrt(Math.max(a*a-x*x,0)))),w=ads(h,v,L);
    this.aim(u,e);if(k>1)this.put(u,mm(this.mat(u),scl(1,k,1)));const m0=this.mat(f),y=norm(sub(w,e)),R=between(norm(col(m0,1)),y),z=norm(flat(dir(R,col(m0,2)),y));this.put(f,mm(axes(cross(y,z),y,z,pos(m0)),scl(1,k,1)));this.orient("hand."+S,o.d,o.up);this.curl(S,o.curl||[8,8,6])}
  lookAs(r,u,b,n="head"){const i=this.i(n);this.put(i,at(mm(mm(axes(r,u,b),R0t),at(this.s.rest[i],[0,0,0])),this.head(i)))}                  // head turned like the headset: right, up, back in model space
  noHead(n="head"){const i=this.i(n);this.b[i]=mm(this.b[i]||ID(),scl(.001,.001,.001))}
  apply(){const s=this.s;for(const q of"LR"){const h=s.ix["hand."+q],t=s.ix["forearm_twist."+q],m=this.b[h];if(m&&t!==undefined){const tr=m[0]+m[5]+m[10];let y,w;if(tr>0){w=Math.sqrt(1+tr)/2;y=(m[8]-m[2])/(4*w)}else if(m[5]>m[0]&&m[5]>m[10]){y=Math.sqrt(Math.max(1e-9,1-m[0]+m[5]-m[10]))/2;w=(m[8]-m[2])/(4*y)}else{y=(m[8]-m[2]);w=Math.max(1e-6,1+tr)}let a=2*Math.atan2(y,w);a=Math.atan2(Math.sin(a),Math.cos(a));this.b[t]=rot([0,1,0],a*.5)}}
    for(let i=0;i<s.n;i++){const p=s.par[i];let f=p<0?s.loc[i]:mm(this.W[p],s.loc[i]);if(this.b[i])f=mm(f,this.b[i]);this.W[i]=f;const m=mm(f,s.inv[i]),k=i*12,P=this.pal;P[k]=m[0];P[k+1]=m[4];P[k+2]=m[8];P[k+3]=m[12];P[k+4]=m[1];P[k+5]=m[5];P[k+6]=m[9];P[k+7]=m[13];P[k+8]=m[2];P[k+9]=m[6];P[k+10]=m[10];P[k+11]=m[14]}return this.pal}
}
// ---------- the monkey
const mir=o=>({...o,to:[-o.to[0],o.to[1],o.to[2]],pole:[-o.pole[0],o.pole[1],o.pole[2]],d:[-o.d[0],o.d[1],o.d[2]],up:[-o.up[0],o.up[1],o.up[2]]}),two=o=>({L:o,R:mir(o)});
export const DH=two({to:[.312,-.0684,.0793],pole:[.5,.85,0],d:[.16,-1,-.10],up:[0,0,1],curl:[4,4,2]}),LIMP=two({to:[.265,-.03,.10],pole:[.6,.8,0],d:[.1,-.35,-1],up:[.2,-1,.3],curl:[16,18,14]});
export const ARMS=(a,b,k)=>k<=0?a:k>=1?b:{to:lerp(a.to,b.to,k),pole:lerp(a.pole,b.pole,k),d:norm(add(lerp(a.d,b.d,k),[1e-4,0,0])),up:norm(add(lerp(a.up,b.up,k),[0,1e-4,0])),curl:lerp(a.curl,b.curl,k),stretch:b.stretch||a.stretch};
export const nz=(t,s=0)=>(Math.sin(t*2.1+s*7.3)+.6*Math.sin(t*5.3+s*3.1)+.35*Math.sin(t*11.7+s*5.9))/1.95;
export function gait(S,ph,A,hi,o){const s=S==="L"?1:-1,p=((ph+(s>0?0:.5))%1+1)%1,st=p<.5,y=st?mix(-A,A,p*2):mix(A,-A,smooth(.5,1,p)),z=st?0:Math.sin((p-.5)*2*Math.PI)*hi;return{...o,to:[o.to[0],o.to[1]+y,o.to[2]+z],d:norm([o.d[0],o.d[1],o.d[2]+(st?0:.5*Math.sin((p-.5)*2*Math.PI))])}}
export function flail(S,t,k){const s=S==="L"?1:-1,q=s>0?0:2.3;return{to:[s*(.36+.10*nz(t*3.1,q)),-.16+.20*nz(t*3.7,q+1),.34+.20*nz(t*4.3,q+2)],pole:[s*.8,.5,-.3],d:norm([s*.5,-.7+.5*nz(t*3,q+4),.5*nz(t*4,q)]),up:[s*.4,.2,1],curl:[20,24,18]}}
export function monkeyPose(P,o){                                                    // o: lift, lean[3], head[3], L, R
  P.reset();P.lift(add([0,0,.2054],o.off||[0,0,0]));const l=o.lean||[0,0,0];P.turn("body",[1,0,0],l[0]);P.turn("body",[0,1,0],l[1]);P.turn("body",[0,0,1],l[2]);P.arm("L",o.L||DH.L);P.arm("R",o.R||DH.R);const h=o.head||[0,0,0];P.turn("head",[1,0,0],h[0]+4);P.turn("head",[0,1,0],h[1]);P.turn("head",[0,0,1],h[2])}
// ---------- The Hollow
export const SPN=[1,2,3,4,5,6,7,8,9,10,11].map(i=>"spine_"+String(i).padStart(2,"0")).concat("harpoon"),SP0=[0,.086,.575],SPL=[.163,.163,.160,.162,.163,.163,.163,.164,.163,.163,.163,.260];
export const HC=two({to:[.60,-.24,.402],pole:[.3,.35,1],d:[.05,-.42,-1],up:[.25,-1,.35],curl:[-14,-6,-10]}),HR=two({to:[.62,-.42,.86],pole:[.9,.5,.5],d:[-.25,-1,.10],up:[.55,-.1,1],curl:[8,12,6]});
export function spineOn(P,J){                                                       // J: 13 spots in model space, first = where it leaves the body
  for(let i=0;i<12;i++){const v=sub(J[i+1],J[i]),L=len(v)||1e-4,d=mul(v,1/L);let x=Math.abs(d[0])<.97?norm(flat([1,0,0],d)):norm(flat([0,1,0],d));P.put(SPN[i],mm(axes(x,d,cross(x,d),J[i]),scl(1,clamp(L/SPL[i],.6,2.6),1)))}}
export class Tail{                                                                   // the spine drags over the floor like a heavy rope
  constructor(S){this.S=S;this.p=null}
  step(root,back,dt,w){const S=this.S,n=13;if(!this.p||dist(this.p[0],root)>3){this.p=[root];for(let i=0;i<12;i++)this.p.push(add(this.p[i],mul(i<2?[back[0]*.3,back[1]*.3,-.95]:[back[0],back[1],-.02],SPL[i]*S)));this.o=this.p.map(p=>p.slice())}
    dt=Math.min(dt,.033);const p=this.p,o=this.o;for(let i=1;i<n;i++){const v=mul(sub(p[i],o[i]),Math.exp(-3.2*dt));o[i]=p[i];p[i]=add(p[i],v);p[i][2]-=9.8*dt*dt;if(i<3)p[i]=ads(p[i],back,.9*dt)}
    for(let k=0;k<7;k++){p[0]=root;for(let i=0;i<12;i++){const v=sub(p[i+1],p[i]),L=len(v)||1e-5,e=(L-SPL[i]*S)/L;if(i===0)p[1]=ads(p[1],v,-e);else{p[i]=ads(p[i],v,e*.5);p[i+1]=ads(p[i+1],v,-e*.5)}}
      for(let i=0;i<11;i++){const v=sub(p[i+2],p[i]),L=len(v)||1e-5,m=(SPL[i]+SPL[i+1])*S*.90;if(L<m){const e=(L-m)/L*.35;if(i)p[i]=ads(p[i],v,e*.5);p[i+2]=ads(p[i+2],v,-e*.5)}}}
    this.f=(this.f||0)+1;for(let i=1+this.f%2;i<n;i+=2){const q=ads(p[i],[0,0,1],.0),h=w.nearest(q,.055*S);if(h&&h.d<.05*S){p[i]=ads(p[i],h.n,.05*S-h.d);o[i]=lerp(o[i],p[i],.35)}}return p}
}
export function strike(root,tip,k,up=[0,0,1]){                                      // from the back, over the shoulder, into the target
  const c1=add(root,mul(up,1.25)),c2=add(lerp(root,tip,.45),mul(up,.95)),e=lerp(add(root,mul(up,1.35)),tip,k),r=[];let q=[];for(let i=0;i<=40;i++){const t=i/40,u=1-t;q.push(add(add(mul(root,u*u*u),mul(c1,3*u*u*t)),add(mul(lerp(c1,c2,k),3*u*t*t),mul(e,t*t*t))))}const L=[0];for(let i=1;i<q.length;i++)L.push(L[i-1]+dist(q[i],q[i-1]));const T=SPL.reduce((a,b)=>a+b,0);let s=0,j=0;r.push(root);for(let i=0;i<12;i++){s+=SPL[i]/T*L[40];while(j<39&&L[j+1]<s)j++;r.push(lerp(q[j],q[j+1],clamp((s-L[j])/Math.max(1e-6,L[j+1]-L[j]))))}return r}
export function hollowPose(P,o){                                                     // o: off, lean, twist, L, R, neck, head(3 degrees) or look(3 vectors), jaw, J
  P.reset();P.lift(o.off||[0,0,.10]);P.turn("body",[1,0,0],o.lean??14);P.turn("body",[0,0,1],o.twist||0);P.arm("L",o.L);P.arm("R",o.R);P.turn("neck",[1,0,0],-(o.lean??14)*.35);if(o.look)P.lookAs(...o.look);else{const h=o.head||[0,0,0];P.turn("head",[1,0,0],h[0]-(o.lean??14)*.45);P.turn("head",[0,1,0],h[1]);P.turn("head",[0,0,1],h[2])}P.turn("jaw",[1,0,0],o.jaw??-10);if(o.J)spineOn(P,o.J)}
