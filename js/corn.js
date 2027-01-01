// MENKEY: the life in the cornfield. Bodies push the stalks aside, the corn rustles when somebody runs through it, and the scarecrows look at you as soon as you look away
import{add,sub,mul,dot,norm,len,dist,mm,trn,rz,dir,pos,angd,clamp}from"./m.js";
const SEE=Math.cos(60*Math.PI/180),FAR=25,TURN=2.2;      // under 60 degrees from the middle of your view = you see it; metres; how fast a head turns (radians in a second)
export class Field{
  constructor(G){this.G=G;this.heads=null;this.r=[{t:0,p:null},{t:0,p:null}]}
  // every new round: all heads back to the start
  enter(){const w=this.G.w;this.heads=[];for(let i=0;i<12;i++){const o=w.by&&w.by["Scare_Head_"+i];if(!o)continue;const p=pos(o.M0),f=dir(o.M0,[0,-1,0]);this.heads.push({o,p,y:Math.atan2(f[0],-f[1]),a:0,hid:0});o.M=o.M0.slice();w.moved(o)}for(const r of this.r){r.t=.3;r.p=null}this.bodies()}
  // can the corn or a wall hide this from you?
  hidden(a,b){const w=this.G.w,d=sub(b,a),L=len(d);let c=0;for(let s=.5;s<L-.6;s+=.5)if(w.deep([a[0]+d[0]*s/L,a[1]+d[1]*s/L,a[2]+d[2]*s/L])>.12&&(c+=.5)>=1.5)return true;return!w.clear(a,add(b,mul(norm(sub(a,b)),.35)))}
  // who pushes the stalks: the 8 nearest
  bodies(){const G=this.G,e=G.P.head,big=!!G.P.big,L=[[e[0],e[1],e[2],big?1.25:.85,-1]],put=(p,r)=>{if(p&&isFinite(p[0]+p[1]+p[2])){const d=Math.hypot(p[0]-e[0],p[1]-e[1]);if(d<22&&d>.3)L.push([p[0],p[1],p[2],r,d])}};
    for(const m of G.monkeys)if(m!==G.me&&!m.gone&&m.alive)put(add(m.pos,[0,0,.9]),.8);for(const H of[G.bot_,G.hol])if(H&&!(H===G.hol&&big))put(H.eye(),1.3);L.sort((a,b)=>a[4]-b[4]);G.g.bend=L.slice(0,8).map(b=>b.slice(0,4))}
  // the faster somebody runs through the corn, the louder it is. That gives you away
  rustle(r,p,z,big,dt){const q=r.p;r.p=p.slice();if(!q||dt<=0)return;const v=Math.min(6,Math.hypot(p[0]-q[0],p[1]-q[1])/dt);r.v=(r.v||0)+(v-(r.v||0))*Math.min(1,dt*8);r.t-=dt;if(r.t>0||r.v<.45)return;const d=this.G.w.deep([p[0],p[1],z]);if(d<.2)return;
    const k=clamp(r.v/(big?2.6:2));r.t=.62-.28*k+Math.random()*.14;this.G.any("hand_grass",3,[p[0],p[1],z+.5],(.16+.44*k)*(big?1.35:1),{rate:big?.48+.1*k:.62+.14*k,near:big?2:1.3,vary:.2,gap:.1})}
  update(dt){const G=this.G,w=G.w;if(!this.heads)this.enter();this.mill(dt);this.bodies();const e=G.P.head,big=!!G.P.big;if(!G.ghost)this.rustle(this.r[0],e,e[2]-(G.P.bq||0),big,dt);const b=G.bot_;if(b&&(!G.on.live||G.solo)){const p=b.at();this.rustle(this.r[1],p,p[2],true,dt)}else this.r[1].p=null;
    const f=mul(G.P.rot(G.inp.head.z),-1);for(const h of this.heads){const d=sub(h.p,e),L=len(d);if(L>FAR||L<.6)continue;const seen=dot(f,d)/L>SEE;h.t=(h.t||0)-dt;if(seen&&h.t<=0){h.t=.15;h.hid=this.hidden(e,h.p)}if(seen&&!h.hid){h.still=.25;continue}if((h.still=(h.still||0)-dt)>0)continue;      // you look at it: it does not move at all
      const go=angd(h.y+h.a,Math.atan2(-d[0],d[1]));if(Math.abs(go)<.02)continue;h.a+=Math.sign(go)*Math.min(Math.abs(go),TURN*dt);h.o.M=mm(mm(trn(h.p),rz(h.a)),mm(trn(mul(h.p,-1)),h.o.M0));w.moved(h.o)}}
  // the wheel of the wind pump turns slowly around its own axis (y)
  mill(dt){const w=this.G.w,o=w.by&&w.by.Mill_Wheel;if(!o)return;this.ma=(this.ma||0)+dt*.55;const c=Math.cos(this.ma),s=Math.sin(this.ma);o.M=mm(o.M0,[c,0,-s,0,0,1,0,0,s,0,c,0,0,0,0,1]);w.moved(o)}
  scene(){this.bodies()}
}
