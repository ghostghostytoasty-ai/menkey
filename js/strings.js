// Red strings: when an arm or a head comes off, lots of wet strings hang between the two parts. They stretch, get thin, snap one after the other,
// and the ends keep hanging down. When enough of them are gone the rest snaps all at once.
import{add,sub,mul,ads,cross,len,dist,norm,lerp,clamp,pt,rnd,rdir}from"./m.js";
export const MOST=230;
export class Strings{
  constructor(G){this.G=G;this.links=[];this.s=[]}
  clear(){for(const l of this.links)this.done(l,true);this.links=[];this.s=[]}
  // a, b: the two pieces. spots: places on both of them (seen from the monkey's body). far: how far apart until it snaps. end: called when it snaps
  link(a,b,spots,far,end,slow,other=spots){const mid=L=>mul(L.reduce(add,[0,0,0]),1/L.length),l={a,b,far,end,slow,c:mid(spots),cb:mid(other),t:0,n:spots.length};this.links.push(l);if(slow)slow.soft=9;
    spots.forEach((q,i)=>{const p=pt(a.M,q);this.s.push({l,a,b,A:q,B:add(other[i],mul(rdir(),.010)),r:rnd(.0034,.0105),L:rnd(.03,.13),brk:far*rnd(.22,1.05),m:p,o:p.slice(),c:Math.random(),t:0})});
    while(this.s.length>MOST)this.s.shift();return l}
  done(l,quiet){if(l.over)return;l.over=1;if(l.slow)l.slow.soft=Math.max(l.slow.soft||0,30);for(const s of this.s)if(s.l===l)s.brk=Math.min(s.brk,quiet?0:Math.random()<.8?0:l.far*rnd(1.1,1.9));if(!quiet&&l.end)l.end(pt(l.a.M,l.c),pt(l.b.M,l.cb))}
  step(dt){const G=this.G;dt=Math.min(dt,.033);
    for(const l of this.links){l.t+=dt;const d=dist(pt(l.a.M,l.c),pt(l.b.M,l.cb));l.d=d;if(!l.over&&(d>l.far||l.a.gone||l.b.gone))this.done(l);if(l.over&&l.slow&&l.slow.soft){l.slow.soft*=Math.exp(9*dt);if(l.slow.soft>400){l.slow.soft=0;l.gone=1}}}
    this.links=this.links.filter(l=>!l.gone&&l.t<40);
    this.s=this.s.filter(s=>{s.t+=dt;const p=pt(s.a.M,s.A),v=mul(sub(s.m,s.o),Math.exp(-3*dt));s.o=s.m;s.m=add(s.m,v);s.m[2]-=9.8*dt*dt;
      if(!s.b){                                                                     // a broken end: hangs from one part and swings
        const w=mul(sub(s.e,s.q),Math.exp(-2.2*dt));s.q=s.e;s.e=add(s.e,w);s.e[2]-=9.8*dt*dt;const h=s.L/2;for(let i=0;i<2;i++){let d=sub(s.m,p),l=len(d)||1e-5;s.m=ads(p,d,h/l);d=sub(s.e,s.m);l=len(d)||1e-5;s.e=ads(s.m,d,h/l)}s.L+=(s.L1-s.L)*(1-Math.exp(-10*dt));s.p=p;if(Math.random()<.25*dt)G.drop(s.e,[0,0,0],rnd(.002,.0038));return s.t<26&&!s.a.gone}
      const b=pt(s.b.M,s.B),d=dist(p,b),c=lerp(p,b,.5),sag=d<s.L?.5*Math.sqrt(s.L*s.L-d*d):.004+.03*Math.exp(-(d-s.L)*14),q=sub(s.m,c),l=len(q);if(l>sag)s.m=ads(c,q,sag/l);s.p=p;s.e=b;s.k=clamp(Math.sqrt(s.L*2/(d+s.L)),.35,1);
      if(d>s.brk){for(const[k,x,y,z]of[[s.a,s.A,p,b],[s.b,s.B,b,p]]){const n=d*rnd(.35,.6),e=lerp(y,z,.5),t={a:k,A:x,b:null,l:null,r:s.r*s.k*rnd(.8,1.1),L:n,L1:clamp(n*rnd(.35,.8),.03,.20),m:lerp(y,e,.5),o:lerp(y,e,.5),e,q:ads(e,norm(sub(y,z)),-rnd(.01,.03)),c:s.c,k:1,p:y,t:rnd(3)};this.new=(this.new||[]);this.new.push(t)}if(Math.random()<.5)G.drop(c,mul(rdir(),.6),rnd(.002,.005));return false}
      if(d>s.L&&Math.random()<.10*dt)G.drop(s.m,[0,0,0],rnd(.002,.004));return true});
    if(this.new){this.s.push(...this.new);this.new=null;if(this.s.length>MOST)this.s.splice(0,this.s.length-MOST)}}
}
// where the strings sit: a round cut (middle c, direction n: 0 = x, 2 = z) or the long cut through the middle
export const cut=(c,n,r,k)=>Array.from({length:k},()=>{const a=rnd(6.2832),q=r*Math.sqrt(rnd(.08,1)),u=q*Math.cos(a),v=q*Math.sin(a);return n===0?[c[0],c[1]+u,c[2]+v]:[c[0]+u,c[1]+v,c[2]]});
// the same round cut on two parts that point in different directions n and m
export const stump=(c,n,e,m,r,k)=>{const f=q=>{const x=norm(cross(q,[0,.3,1]));return[x,cross(q,x)]},[x,y]=f(n),[u,v]=f(m),A=[],B=[];for(let i=0;i<k;i++){const a=rnd(6.2832),q=r*Math.sqrt(rnd(.08,1)),s=q*Math.cos(a),t=q*Math.sin(a);A.push(add(c,add(mul(x,s),mul(y,t))));B.push(add(e,add(mul(u,s),mul(v,t))))}return[A,B]};
export const slit=k=>Array.from({length:k},()=>[0,rnd(-.09,.08),rnd(.08,.50)]);
