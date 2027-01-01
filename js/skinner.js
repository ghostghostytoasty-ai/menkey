// The Skinner: no skin of its own, so it takes yours. Right trigger = the flaying blade, X button = it looks like any menkey it wants.
// Everything else (grabbing, tearing, smashing, nails) it can do like The Hollow. It has no spine attack.
import{add,sub,mul,ads,dot,cross,len,dist,norm,lerp,mix,clamp,smooth,flat,mm,inv,pt,dir,pos,at,rot,axes,rnd,pick,rdir,ID}from"./m.js";
import{MS,LIFT}from"./body.js";
import{COLORS}from"./actors.js";
import{BOTWEAR}from"./shop.js";
import{Hollow,HS}from"./hollow.js";
export const NAMES={H:"The Hollow",S:"The Skinner"},kindOf=(p,r=Math.random())=>p==="S"||p==="H"?p:r<.5?"S":"H";      // p: what the player chose. "R" = a different one every time
export const NEED=1.25;                                                             // how many metres of cuts until the whole skin comes off
const FOLD=168,BIG=1.75,SMALL=.95;                                                  // the blade folds back along the arm; how high the head is after a change of shape
// ---------- skin that is gone: up to 12 spots in the pose the monkey was modelled in, x y z and how big
export const skinless=()=>({f:new Float32Array(48),n:0,cm:0,all:0,t:0,done:0,v:0});
export function peel(fl,p,r){                                                       // one more bit of skin is gone at p
  let b=-1,bs=9;for(let i=0;i<fl.n;i++){const k=i*4,d=Math.hypot(fl.f[k]-p[0],fl.f[k+1]-p[1],fl.f[k+2]-p[2])-fl.f[k+3]*.55;if(d<bs){bs=d;b=i}}
  if(b>=0&&(bs<0||fl.n>11)){const k=b*4+3;if(fl.f[k]<.12)fl.f[k]+=r*.06}else{fl.f.set([...p,r],fl.n*4);fl.n++}fl.v++}
export function peeling(fl,dt){if(!fl.all||fl.done)return;fl.t+=dt;for(let i=0;i<fl.n;i++)fl.f[i*4+3]+=dt*(.18+1.9*fl.t);if(fl.t>.85){fl.done=1;fl.n=1;fl.f.set([0,0,.4,9])}}      // the rest comes off by itself, very fast
// ---------- the empty skin that is left over. It falls like a wet cloth and lies there with holes for eyes
export class Pelt{
  constructor(G,m,v){const a=m.pcs.length&&m.st!=="run"?m.pcs[0].M:m.body(),f=dir(a,[0,-1,0]);this.G=G;this.p=pt(a,[0,-.05,.28]);this.v=v;this.y=Math.atan2(f[0],-f[1]);this.w=rnd(-1.6,1.6);this.tint=m.tint;this.color=m.color;this.wear=m.wear;this.arms={...m.arms};this.s=rnd(9);this.t=0;this.d=0;this.lie=0}
  step(dt){if(this.lie>1)return;this.t+=dt;if(this.lie){this.lie+=dt/.28;this.d=smooth(0,1,Math.min(1,this.lie-.001));return}const G=this.G;this.v=mul(this.v,Math.exp(-1.5*dt));this.v[2]-=6.2*dt;this.y+=this.w*dt;const s=mul(this.v,dt),h=G.w.sweep(this.p,.07,s);if(Math.random()<20*dt)G.g.drop(add(this.p,mul(rdir(),.15)),[0,0,-.2],rnd(.003,.006));
    if(h){const n=h.h.n;this.p=h.p;if(n[2]>.6){this.lie=.01;this.p[2]-=.045;G.g.splat(ads(h.h.q,n,.002),n,.5);G.snd.play("rip_arm",this.p,.35,{rate:.55})}else this.v=mul(flat(this.v,n),.5)}else this.p=add(this.p,s);if(this.t>6)this.lie=.01}
  draw(g,P){const k=this.d,t=this.t,S=MS,c=Math.cos(this.y),s=Math.sin(this.y),q=Math.sin(this.s*3+t*5)*(1-k);P.reset();const arm=m=>({to:[m*mix(.34,.60,k),0,mix(-.05,.33+.12*Math.sin(this.s+m),k)],pole:[m*.3,0,-1],d:norm([m,0,-.3]),up:[0,-1,.1],curl:[8,10,6],stretch:1.2});P.arm("L",arm(1));P.arm("R",arm(-1));P.turn("head",[0,1,0],28*Math.sin(this.s));
    const side=[c,s,0],face=[s,-c,0],z=norm(lerp([.25*q,.2*q,1],mul(face,-1),mix(.42,1,k))),y0=lerp(mul(face,-1),[0,0,-1],mix(.3,1,k)),y=norm(flat(y0,z)),x=cross(y,z),th=mix(.15,.075,k),M=axes(mul(x,S*mix(.74,1.06,k)),mul(y,S*th),mul(z,S*mix(.80,1,k)),this.p);const o=sub(this.p,dir(M,[0,0,.28])),W=at(M,o),row=g.pose(P.apply()),L=g.lightAt(add(this.p,[0,0,.3]));void side;
    const u={tint:this.tint,light:L,pelt:1};if(this.arms.L&&this.arms.R)g.add(row,"Monkey_Body",W,u);else{for(const n of["Gore_Head_L","Gore_Head_R","Gore_Chest_L","Gore_Chest_R","Gore_Belly_L","Gore_Belly_R"])g.add(row,n,W,u);for(const S of"LR")if(this.arms[S])g.add(row,"Gore_Arm_"+S,W,u)}}
}
export class Skinner extends Hollow{
  constructor(G,S=HS){super(G,S);this.b=0;this.want=false;this.dis=null;this.ct_=null;this.cool=0;this.skins=0}
  get body_(){return"Skinner_Body"}  get kind(){return"S"}  get title(){return"THE SKINNER"}
  extra(o,I){return{jaw:((o.jaw??-10)+10)*1.1-24,train:norm(dir(I,[0,0,1]))}}
  more(P){const k=smooth(0,1,this.b);P.b[P.i("blade.R")]=rot([0,0,1],FOLD*(1-k)*Math.PI/180);this.bp=P;if(this.h.R.H){const h=inv(this.h.R.H),M=P.mat("blade.R"),l=P.s.len[P.i("blade.R")];if(this.b>.95)this.bl={S:this.S,a:pt(h,pt(this.M,pt(M,[0,l*.16,0]))),b:pt(h,pt(this.M,pt(M,[0,l*.97,0])))}}}
  snatch(){return false}
  melee(k,dt){if(this.dis||k==="R"&&this.b>.02){this.h[k].tc=null;return}super.melee(k,dt)}
  work(dt){this.blade(dt);super.work(dt)}
  edge(){const h=this.h.R,S=this.S,l=this.bl&&this.bl.S===S?this.bl:{a:[0,.03*S,.05*S],b:[0,.41*S,.05*S]};return[pt(h.H,l.a),pt(h.H,l.b)]}      // where the sharp side is, as you see it
  // ---------- the blade. Hold the trigger and drag it over a monkey, alive or dead: the skin comes off where it cuts
  blade(dt){const G=this.G,h=this.h.R,on=this.want&&!h.hold&&!this.dis,was=this.b;this.b=clamp(this.b+(on?dt/.15:-dt/.22));if(on&&was===0){G.any("hollow_claws",3,h.p,.9,{gap:.1});G.said("stab_2",h.p,.35);if(G.feel)G.feel(this,"R",.7,70)}if(this.b<.9||!h.H){this.ct_=null;return}
    const[a,e]=this.edge(),d=sub(e,a),hit=[];for(let i=0;i<11;i++){const u=i/10,t=this.touch(ads(a,d,u),.035);if(t)hit.push([u,t])}if(!hit.length){this.ct_=null;return}
    hit.sort((p,q)=>p[1].d-q[1].d);const[u,t]=hit[0],m=t.m,id=t.p||m,I=inv(t.M),q=pt(I,ads(a,d,u)),c=this.ct_,w=pt(t.M,t.s);if(!c||c.id!==id||Math.abs(c.u-u)>.45){this.ct_={id,u,q,s:0};if(!m.fl||!m.fl.done){G.one(["stab","stab_2","stab_3"],w,.55,{gap:.25,wet:.2});G.burst(w,mul(norm(dir(t.M,t.n)),.5),8)}return}
    const q0=pt(I,ads(a,d,c.u)),v=flat(sub(q0,c.q),norm(dir(I,d))),s=len(v)*MS,sp=s/Math.max(dt,.004);c.q=q;c.u=u;if(sp<.22||s>.6)return;c.s+=s;const n=norm(dir(t.M,v));if(G.feel)G.feel(this,"R",clamp(.25+sp*.18,0,.9),25);if(G.wet)G.wet.R=1;
    if(m.fl&&m.fl.all){if(c.s>.16){c.s=0;G.one(["scratch","scratch_2","scratch_3"],w,.5,{gap:.16,rate:.8});G.burst(w,mul(n,.5),7)}return}
    const fl=m.fl||(m.fl=skinless()),sk=id.sk,hs=hit.filter(x=>x[1].m===m&&(x[1].p||m)===id);fl.cm+=s;if(sk)for(const[,x]of hs.length>2?[hs[0],hs[hs.length-1]]:hs.slice(0,1)){const r=m.skinAt(sk,x.part,pt(x.M,x.s),dir(x.M,x.n));peel(fl,r.p,x.part.startsWith("arm")?.052:.064)}
    if(c.s>.05){c.s=0;G.one(["scratch","scratch_2","scratch_3"],w,.8,{gap:.13,rate:.72,wet:.2});G.burst(w,add(mul(n,.35+.25*Math.min(sp,4)),mul(norm(dir(t.M,t.n)),.3)),9);if(m.alive){const x=Math.min(5,m.hp-16);if(x>0)m.hurt(x,0,w,mul(n,.3))}}
    if(fl.cm>=NEED)this.strip(m,n)}
  // all of it
  strip(m,n){const G=this.G,fl=m.fl,c=m.chest();fl.all=1;fl.t=0;fl.v++;this.skins++;m.how="SKIN";fl.pv=add(mul(n,.9),add(mul(norm(flat(sub(G.P.head,c),[0,0,1])),.5),[0,0,1.1])).map(v=>Math.round(v*100)/100);G.pelt(m,fl.pv);G.play("rip_in_half",c,1,{rate:1.22,wet:.3});G.play("rip_arm",c,.9,{rate:.74,wait:.12});G.one(["stab","stab_2","stab_3"],c,.8,{rate:.7});if(G.wet)G.wet.L=G.wet.R=1;if(G.feel){G.feel(this,"R",1,260);G.feel(this,"L",.6,160)}
    G.burst(c,[0,0,.8],100);for(const p of m.pcs)if(p.set!=="arm")p.emit.push({l:[0,0,.12],d:[0,0,-1],t:8,rate:60,sp:.3},{l:[0,-.12,.40],d:[0,-1,0],t:5,rate:25,sp:.5});
    if(m.alive){m.hp=Math.max(m.hp,72);m.bleed=(m.bleed||0)+9.5;if(!G.calm)m.scare=9}}
  // ---------- changing its shape
  // who do you point at with your left hand? Nobody: the nearest one you can see. Nobody at all: just some menkey
  model(){const G=this.G,o=this.h.L.ao||G.P.head,d=this.h.L.aim||[0,-1,0],e=G.P.head,L=G.monkeys.filter(m=>m!==G.me&&!m.gone&&!m.off&&!(m.fl&&m.fl.all)&&m.color);let b=null,bs=9;
    for(const m of L)for(const q of[m.chest(),m.top()]){const v=sub(q,o),l=len(v),a=Math.acos(clamp(dot(v,d)/(l||1),-1,1));if(l<16&&a<.13+Math.atan(.35/l)&&a+l*.01<bs&&G.w.clear(o,q)){bs=a+l*.01;b=m}}
    if(!b){bs=99;for(const m of L){const l=dist(m.chest(),e);if(l<bs&&G.w.clear(e,m.chest())){bs=l;b=m}}}if(!b&&L.length)b=pick(L);return b?{color:b.color,wear:{...(b.wear||{})},name:b.name}:{color:pick(Object.keys(COLORS)),wear:Math.random()<.5?{...pick(Object.values(BOTWEAR))}:{}}}
  shift(){const G=this.G;if(this.cool>0)return false;const look=this.dis?null:this.model();if(!this.fit(look?MS:this.S,look?SMALL:BIG)){G.snd.play("hand_metal_2",null,.7);G.msg("NO ROOM HERE","#ffd84a",1.6,"You are big. Go to a place with more room");return false}
    for(const k of"LR")this.drop(k);this.want=false;this.b=0;this.ct_=null;this.cool=.7;this.dis=look;this.tail.p=null;const m=G.me;m.gone=!look;if(look){m.color=look.color;m.tint=COLORS[look.color];m.wear=look.wear;m.cuts=null;m.fl=null}
    const p=add(G.P.head,[0,0,-.35]);G.play("bone_snap_3",p,.9,{rate:look?1.25:.8});G.play("rip_arm",p,.7,{rate:look?1.3:.8,wait:.06});G.burst(p,[0,0,.5],46);G.red=Math.max(G.red,.45);G.inp.buzz("L",1,180);G.inp.buzz("R",1,180);if(G.on)G.on.ev({e:"sh",c:look?look.color:"",w:look?look.wear:{}});
    G.msg(look?"YOU LOOK LIKE "+(look.name&&G.st!=="town"&&!G.calm?look.name:"A MENKEY"):"YOU ARE THE SKINNER",look?"#7dff5a":"#ff2a1c",2.6,look?"Nobody sees your name now.\nPress X: you are The Skinner again":"Right trigger: your blade");return true}
  // another size: stand on the same spot, but not inside a wall or a ceiling
  fit(S,z){const G=this.G,P=G.P,w=G.w,h=P.head,old=P.S,f=w.ray(h,[0,0,-1],2.8,true),p=f?[h[0],h[1],f.p[2]+z]:h.slice();P.size(S);if(f){const u=w.ray([h[0],h[1],f.p[2]+.25],[0,0,1],z+1,true);if(u)p[2]=Math.min(p[2],u.p[2]-P.HR-.04)}for(let i=0;i<8;i++){const q=w.nearest(p,P.HR+.03);if(!q||q.d>=P.HR+.02)break;const n=i<4?norm([q.n[0],q.n[1],q.n[2]*.3]):q.n;p[0]+=n[0]*(P.HR+.03-q.d);p[1]+=n[1]*(P.HR+.03-q.d);p[2]+=n[2]*(P.HR+.03-q.d)}
    const q=w.nearest(p,P.HR),bad=q&&q.d<P.HR*.7||!w.clear(h,p)||f&&p[2]<f.p[2]+P.HR+.3;if(bad){P.size(old);return false}P.put(w,p,undefined,G.inp);return true}
}
