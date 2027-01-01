// The map you can touch: walls in a grid of small boxes, doors and windows that swing, the elevator, and paths.
import{add,sub,mul,ads,dot,cross,len,dist,norm,lerp,clamp,flat,mm,inv,pt,dir,pos,rz,trn,row16,ID,rnd}from"./m.js";
const near=(p,a,b,c)=>{                                                             // nearest spot on a triangle
  const ab=sub(b,a),ac=sub(c,a),ap=sub(p,a),d1=dot(ab,ap),d2=dot(ac,ap);if(d1<=0&&d2<=0)return a;const bp=sub(p,b),d3=dot(ab,bp),d4=dot(ac,bp);if(d3>=0&&d4<=d3)return b;const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return ads(a,ab,d1/(d1-d3));
  const cp=sub(p,c),d5=dot(ab,cp),d6=dot(ac,cp);if(d6>=0&&d5<=d6)return c;const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return ads(a,ac,d2/(d2-d6));const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0){const w=(d4-d3)/((d4-d3)+(d5-d6));return ads(b,sub(c,b),w)}
  const k=1/(va+vb+vc);return[a[0]+ab[0]*vb*k+ac[0]*vc*k,a[1]+ab[1]*vb*k+ac[1]*vc*k,a[2]+ab[2]*vb*k+ac[2]*vc*k]};
export class World{
  constructor(J,buf){this.J=J;this.name=J.name;const f=r=>new Float32Array(buf,r[0],r[1]),u=r=>new Uint32Array(buf,r[0],r[1]);this.cp=f(J.cpos);this.ci=u(J.cidx);this.cm=new Uint8Array(buf,J.cmat[0],J.cmat[1]);this.buf=buf;
    this.C=1;this.g=new Map();const P=this.cp,T=this.ci,n=T.length/3;this.st=new Int32Array(n);this.k=0;
    for(let t=0;t<n;t++){const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3,lo=[0,1,2].map(i=>Math.floor(Math.min(P[a+i],P[b+i],P[c+i])-.02)),hi=[0,1,2].map(i=>Math.floor(Math.max(P[a+i],P[b+i],P[c+i])+.02));for(let x=lo[0];x<=hi[0];x++)for(let y=lo[1];y<=hi[1];y++)for(let z=lo[2];z<=hi[2];z++){const q=this.key(x,y,z);let l=this.g.get(q);if(!l)this.g.set(q,l=[]);l.push(t)}}
    for(const[q,l]of this.g)this.g.set(q,Int32Array.from(l));
    this.obj=J.objs.map((o,i)=>i?{i,name:o.name,M:row16(o.M),M0:row16(o.M),box:o.box||[],lo:o.lo,hi:o.hi,a:0,v:0,on:true,kind:o.name.split("_")[0]}:{i:0,name:"static",M:ID(),box:[]});this.by={};for(const o of this.obj)this.by[o.name]=o;
    this.solid=this.obj.filter(o=>o.box.length);for(const o of this.solid){o.I=inv(o.M);o.mid=mul(add(o.lo,o.hi),.5);o.rad=dist(o.lo,o.hi)/2;o.c=pt(o.M,o.mid)}
    for(const o of this.solid)if(o.kind==="Window"||o.kind==="Door"){o.hinge=1;o.lim=o.kind==="Window"?[-1.5,1.85]:[-1.75,1.6];o.home=o.M0.slice();
      o.yaw0=this.wallYaw(o)||0;const d=Math.atan2(o.M0[1],o.M0[0])-o.yaw0;o.a=clamp(Math.atan2(Math.sin(d),Math.cos(d)),...o.lim);this.turn(o)}
  }
  wallYaw(o){const m=o.name.match(/F\d_([NESW])\d/);if(m)return{N:0,E:-Math.PI/2,S:Math.PI,W:Math.PI/2}[m[1]];const c=o.name.match(/Door_(N[EW])_/);return c?{NE:0,NW:Math.PI/2}[c[1]]:undefined}
  // the corn of the cornfield (made by scripts/map/corn_layout.py). deep: how many metres this spot is inside the corn. 0 = on a path, above the corn, or a map without corn
  setCorn(J,buf){const m=J.mask;this.corn={J,buf,m:new Uint8Array(buf,...m.data),n:m.n,o:m.o,c:m.c,xy:new Float32Array(buf,...J.xy),by:new Uint8Array(buf,...J.by)};return this}
  deep(p){const k=this.corn;if(!k||!(p[2]<3.2))return 0;const n=k.n,x=Math.min(Math.max((p[0]-k.o)/k.c-.5,0),n-1.001),y=Math.min(Math.max((p[1]-k.o)/k.c-.5,0),n-1.001);if(x!==x||y!==y)return 0;const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,m=k.m,o=j*n+i;return((m[o]*(1-a)+m[o+1]*a)*(1-b)+(m[o+n]*(1-a)+m[o+n+1]*a)*b)/100}
  key(x,y,z){return(x+512)*1048576+(y+512)*1024+(z+512)}
  turn(o){o.M=mm(trn(pos(o.M0)),rz(o.yaw0+o.a));this.moved(o)}
  moved(o){o.I=inv(o.M);if(o.mid)o.c=pt(o.M,o.mid)}
  nearest(p,R){                                                                      // nearest solid spot within R: {d, q, n, o, t}
    if(!(Math.abs(p[0])+Math.abs(p[1])+Math.abs(p[2])<900)||!(R<9))return null;const P=this.cp,T=this.ci,k=++this.k;let bd=R,bq=null,bt=-1,bo=null;const x0=Math.floor(p[0]-R),x1=Math.floor(p[0]+R),y0=Math.floor(p[1]-R),y1=Math.floor(p[1]+R),z0=Math.floor(p[2]-R),z1=Math.floor(p[2]+R);
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){const l=this.g.get(this.key(x,y,z));if(!l)continue;for(let i=0;i<l.length;i++){const t=l[i];if(this.st[t]===k)continue;this.st[t]=k;const a=T[t*3]*3,b=T[t*3+1]*3,c=T[t*3+2]*3;
      if(Math.min(P[a],P[b],P[c])>p[0]+bd||Math.max(P[a],P[b],P[c])<p[0]-bd||Math.min(P[a+1],P[b+1],P[c+1])>p[1]+bd||Math.max(P[a+1],P[b+1],P[c+1])<p[1]-bd||Math.min(P[a+2],P[b+2],P[c+2])>p[2]+bd||Math.max(P[a+2],P[b+2],P[c+2])<p[2]-bd)continue;
      const q=near(p,[P[a],P[a+1],P[a+2]],[P[b],P[b+1],P[b+2]],[P[c],P[c+1],P[c+2]]),d=dist(p,q);if(d<bd){bd=d;bq=q;bt=t;bo=null}}}
    for(const o of this.solid){const c=o.c,m=o.rad+bd;if(c[2]-p[2]>m||p[2]-c[2]>m||c[0]-p[0]>m||p[0]-c[0]>m||c[1]-p[1]>m||p[1]-c[1]>m||!o.on)continue;if(dist(p,c)>m)continue;const l=pt(o.I,p);for(const b of o.box){const q=[clamp(l[0],b[0][0],b[1][0]),clamp(l[1],b[0][1],b[1][1]),clamp(l[2],b[0][2],b[1][2])];let d=dist(l,q);if(d<1e-6){let m=9,ax=0,s=1;for(let i=0;i<3;i++){const u=l[i]-b[0][i],v=b[1][i]-l[i];if(u<m){m=u;ax=i;s=-1}if(v<m){m=v;ax=i;s=1}}q[ax]=s>0?b[1][ax]:b[0][ax];d=-m}if(d<bd){bd=d;bq=pt(o.M,q);bt=-1;bo=o}}}
    if(!bq)return null;let n=sub(p,bq),L=len(n);n=L>1e-6?mul(n,(bd<0?-1:1)/L):[0,0,1];return{d:bd,q:bq,n,o:bo,t:bt,m:bo?(bo.kind==="Window"||/Elev|Lift|Car/.test(bo.kind)?1:2):this.cm[bt]}}
  sweep(a,r,v){                                                                      // move a ball from a along v, stop at the first wall
    const L=len(v);if(!(L<900))return null;if(L<1e-7){const h=this.nearest(a,r+.002);return h&&h.d<r-.004?{p:a,h,k:0}:null}const d=mul(v,1/L);let s=0;
    for(let i=0;i<28;i++){const p=ads(a,d,s),rest=L-s,h=this.nearest(p,r+Math.min(rest,.45)+.003);if(!h){if(rest<=.45)return null;s+=.45;continue}const g=h.d-r;if(g<.0025){if(dot(h.n,d)<-.02||g<-.012)return{p,h,k:s/L};s+=Math.max(.006,Math.min(.03,rest));if(s>=L)return null;continue}s+=g;if(s>=L)return null}
    return null}
  ray(a,d,max,skip){                                                                 // straight line against walls (and shut doors, windows)
    const P=this.cp,T=this.ci,k=++this.k;let best=max,bn=null,bt=-1,bo=null,c=[0,1,2].map(i=>Math.floor(a[i])),st=d.map(x=>x>0?1:-1),td=d.map(x=>Math.abs(x)<1e-9?1e9:Math.abs(1/x)),tm=[0,1,2].map(i=>Math.abs(d[i])<1e-9?1e9:((d[i]>0?c[i]+1-a[i]:a[i]-c[i])*td[i])),t0=0;
    for(let g=0;g<200&&t0<=best;g++){const l=this.g.get(this.key(...c));if(l)for(let i=0;i<l.length;i++){const t=l[i];if(this.st[t]===k)continue;this.st[t]=k;const A=T[t*3]*3,B=T[t*3+1]*3,C=T[t*3+2]*3,e1=[P[B]-P[A],P[B+1]-P[A+1],P[B+2]-P[A+2]],e2=[P[C]-P[A],P[C+1]-P[A+1],P[C+2]-P[A+2]],h=cross(d,e2),D=dot(e1,h);if(Math.abs(D)<1e-10)continue;const f=1/D,s=[a[0]-P[A],a[1]-P[A+1],a[2]-P[A+2]],u=f*dot(s,h);if(u<-1e-6||u>1.000001)continue;const q=cross(s,e1),v=f*dot(d,q);if(v<-1e-6||u+v>1.000001)continue;const w=f*dot(e2,q);if(w>1e-5&&w<best){best=w;bn=norm(cross(e1,e2));if(dot(bn,d)>0)bn=mul(bn,-1);bt=t}}
      const i=tm[0]<tm[1]?(tm[0]<tm[2]?0:2):(tm[1]<tm[2]?1:2);t0=tm[i];c[i]+=st[i];tm[i]+=td[i]}
    if(!skip)for(const o of this.solid){if(!o.on||dist(add(a,mul(d,clamp(dot(sub(o.c,a),d),0,best))),o.c)>o.rad)continue;const A=pt(o.I,a),D=dir(o.I,d);for(const b of o.box){let lo=0,hi=best,ax=0;for(let i=0;i<3;i++){if(Math.abs(D[i])<1e-9){if(A[i]<b[0][i]||A[i]>b[1][i]){lo=1;hi=0;break}continue}let u=(b[0][i]-A[i])/D[i],v=(b[1][i]-A[i])/D[i];if(u>v)[u,v]=[v,u];if(u>lo){lo=u;ax=i}hi=Math.min(hi,v)}if(lo<hi&&lo>0&&lo<best){best=lo;const n=[0,0,0];n[ax]=D[ax]>0?-1:1;bn=dir(o.M,n);bo=o;bt=-1}}}
    return bn?{d:best,p:ads(a,d,best),n:bn,o:bo,t:bt}:null}
  clear(a,b){const v=sub(b,a),L=len(v);return L<.05||!this.ray(a,mul(v,1/L),L-.04)}
  push(o,q,v){                                                                       // a hand or body at q moves by v against a door or window
    const c=pos(o.M0),r=[q[0]-c[0],q[1]-c[1]],L2=r[0]*r[0]+r[1]*r[1]+.03,da=clamp((r[0]*v[1]-r[1]*v[0])/L2,-.22,.22),old=o.a;o.a=clamp(o.a+da,...o.lim);o.v=clamp((o.a-old)/.016,-7,7);this.turn(o);return Math.abs(o.a-old)>.0005}
  swing(dt,said){for(const o of this.solid)if(o.hinge&&Math.abs(o.v)>.02){const a=o.a;o.a+=o.v*dt;o.v*=Math.exp(-2.6*dt);if(o.a<o.lim[0]||o.a>o.lim[1]){o.a=clamp(o.a,...o.lim);if(said&&Math.abs(o.v)>1)said(o,"bang");o.v*=-.25}else if(said&&Math.floor(a*2.2)!==Math.floor(o.a*2.2)&&Math.abs(o.v)>.5)said(o,"creak");this.turn(o)}}
}
// ---------- paths
export class Nav{
  constructor(J){this.n=J.n;this.ok=J.ok;this.a=J.n.map(()=>[]);for(const[a,b]of J.e){const d=dist(J.n[a],J.n[b]);this.a[a].push([b,d]);this.a[b].push([a,d])}this.live=J.n.map((_,i)=>i).filter(i=>J.ok[i]&&this.a[i].length);this.rooms=this.live.filter(i=>J.n[i][3]);if(!this.rooms.length)this.rooms=this.live}
  closest(p){let b=this.live[0],d=1e9;for(const i of this.live){const n=this.n[i],q=Math.hypot(n[0]-p[0],n[1]-p[1])+Math.abs(n[2]-p[2])*3;if(q<d){d=q;b=i}}return b}
  path(a,b,avoid){const n=this.n.length,g=new Float32Array(n).fill(1e9),from=new Int32Array(n).fill(-1),done=new Uint8Array(n),q=[[0,a]];g[a]=0;const B=this.n[b];while(q.length){let m=0;for(let i=1;i<q.length;i++)if(q[i][0]<q[m][0])m=i;const[,u]=q[m];q[m]=q[q.length-1];q.pop();if(done[u])continue;if(u===b)break;done[u]=1;for(const[v,d]of this.a[u]){let c=g[u]+d;if(avoid){const z=dist(this.n[v],avoid);if(z<5)c+=(5-z)*6}if(c<g[v]){g[v]=c;from[v]=u;q.push([c+dist(this.n[v],B),v])}}}if(from[b]<0&&a!==b)return[a];const r=[b];let u=b;while(from[u]>=0){u=from[u];r.push(u)}return r.reverse()}
}
