// The town: menkeys that live there (played by the computer), and real players. One player is The Hollow, all others pretend to be town menkeys.
// The headset of The Hollow moves the town menkeys and tells the others where they are. Everybody else only shows them.
import{add,sub,mul,ads,dot,cross,len,dist,norm,lerp,mix,clamp,smooth,flat,mm,inv,pt,pos,rz,scl,axes,angd,rnd,pick,ID}from"./m.js";
import{LIFT,MS,ARMS,DH,nz}from"./body.js";
import{COLORS,Monkey}from"./actors.js";
import{HS}from"./hollow.js";
import{NAMES}from"./skinner.js";
import{BOTWEAR}from"./shop.js";
const F=(n,w=900)=>`${w} ${n}px "Arial Black",Arial,Roboto,sans-serif`;
const BODIES=17,WALK=[.95,1.30],SAFE=1.95,GATE=[0,-14.6,2.3];                         // most menkeys with bodies; how fast they walk; faster than SAFE looks wrong; where The Hollow comes in
const CN=Object.keys(COLORS),LOOKS=[{},...Object.values(BOTWEAR).map(w=>{const{badge,...o}=w;return o})],LOW=100,HIGH=249;      // LOW to HIGH: the numbers of the town menkeys, players have smaller ones
// ---------- a menkey that lives in the town
export class Folk extends Monkey{
  constructor(W,n,ci,wi,p,yaw=0){super(W.G,"MENKEY",CN[ci],p,yaw);this.W=W;this.n=n;this.ci=ci;this.wi=wi;this.wear=LOOKS[wi];this.npc=true;this.new=new Set();this.pace=rnd(...WALK);this.wait=rnd(2,8);this.vis=true;this.nb=null}
  brain(dt){this.W.think(this,dt)}
  cut(i,...a){const k=super.cut(i,...a);this.new.add(k);return k}
  set(p,yaw){this.pos=p.slice();this.yaw=yaw;this.rise=undefined;this.nb=null}
  update(dt){if(this.G.hol){super.update(dt);return}for(const p of this.pcs)p.step(dt);if(this.st==="run"&&this.alive)this.trail(dt)}
  // the other headsets: walk smoothly to where The Hollow's headset says
  put(q){this.off=false;if(!this.nb||dist(q.p,this.pos)>3){this.pos=q.p.slice();this.yaw=q.yaw;this.nT=.1}else this.nT=clamp(mix(this.nT,this.nt,.15),.05,.35);this.na={p:this.pos,yaw:this.yaw};this.nb=q;this.nt=0}
  trail(dt){const b=this.nb,a=this.na;if(!b){return}this.nt+=dt;const k=clamp(this.nt/(this.nT*1.1));this.pos=lerp(a.p,b.p,k);this.yaw=a.yaw+angd(a.yaw,b.yaw)*k;this.v=mix(this.v,b.v,1-Math.exp(-8*dt));this.ph+=this.v*dt/.62;this.headYaw=mix(this.headYaw,b.h,1-Math.exp(-6*dt));this.scare=b.s?1:0}
}
export class Town{
  constructor(G,J){this.G=G;this.J=J;this.sp=J.spots;this.sign=J.sign;this.q={};this.folk=new Map();this.done=0}
  // ---------- nobody can see who you are: in the town every player gets a new color and a new hat, and no name. All headsets count with the same number, so all see the same
  dice(a){let s=(this.G.on.r.seed*997+this.G.on.r.n*31+a*7919)%2147483646+1;const q=()=>(s=s*16807%2147483647)/2147483647;q();q();return q}
  look(n){const q=this.dice(n);return{color:CN[Math.floor(q()*CN.length)],wear:q()<.55?LOOKS[1+Math.floor(q()*(LOOKS.length-1))]:LOOKS[0]}}
  starts(){const r=this.G.on.r,N=this.G.nav.n,q=this.dice(0),L=this.sp.filter(s=>dist(N[s.n],[0,-14.6,0])>9),T=new Map();for(const n of r.in.filter(n=>n!==r.mon).sort((a,b)=>a-b)){let b=null,bs=-1;for(let i=0;i<12;i++){const s=L[Math.floor(q()*L.length)],d=Math.min(7,...[...T.values()].map(t=>dist(N[t.n],N[s.n])));if(d>bs){bs=d;b=s}}T.set(n,b)}return T}
  // ---------- a new round. The server says who is The Hollow
  enter(){const G=this.G,o=G.on;if(!o.live||!o.r.in.includes(o.net.n)){G.toWarehouse();return}const r=o.r,me=o.net.n,hollow=r.mon===me;G.mk=r.k||"H";G.enter("town");G.st="town";G.hunting=true;G.kills=0;G.asHollow=hollow;G.clock=r.clock;o.hn=r.n;o.wasIn=r.in.length;this.hollow=hollow;this.folk=new Map();this.id=LOW;this.lastS=-1;this.why="";this.whyT=0;this.done=0;this.seen=0;this.k0=-1;this.n=0;this.bell=0;this.still=0;this.safe=null;this.lp=null;this.sp_=0;this.tx=0;this.rt=0;this.nt=0;this.bad=0;this.age=0;this.hc="";this.people=clamp(18-r.in.length,6,12);for(const d of G.w.solid)if(d.hinge){d.a=d.a0;d.v=0;G.w.turn(d)}
    G.makeMe();const p=o.room.ps.find(q=>q.n===r.mon),T=this.starts(),N=G.nav.n;this.boss=p?p.name:"";G.mon=hollow?"*":this.boss;
    if(hollow){G.me.gone=true;G.P.size(HS);G.hol=G.newMon(G.mk);o.hunter(G.hol);G.hunter=G.hol;G.P.put(G.w,GATE,Math.PI,G.inp);const at=[...T.values()].map(s=>N[s.n]);
      for(let i=0;i<this.people;i++){let b=null,bs=-1;for(let k=0;k<14;k++){const s=pick(this.sp),q=N[s.n],d=Math.min(6,Math.hypot(q[0],q[1]+13)-3,...at.map(m=>Math.hypot(m[0]-q[0],m[1]-q[1])*1.4))-(s.room?1.5:0);if(d>bs||!b){bs=d;b=s}}at.push(N[b.n]);const m=this.person(N[b.n],b.yaw);m.spot=b;m.wait=rnd(.5,7)}
      const k=r.in.length-1;G.play("hollow_scream",[0,-14,2],1,{near:4,wet:.4});G.msg("YOU ARE "+G.mn.toUpperCase(),"#ff2a1c",7,(k===1?"1 real player hides":k+" real players hide")+" among the menkeys.\nFind and kill "+(k===1?"that one":"them"))}
    else{const s=T.get(me)||pick(this.sp),q=N[s.n],l=this.look(me),m=G.me;m.color=l.color;m.tint=COLORS[l.color];m.wear=l.wear;G.P.put(G.w,[q[0],q[1],q[2]+.95],s.yaw,G.inp);G.monkeys.push(m);G.play("game_start",[0,0,6],.8,{near:9,vary:0,wet:.25});G.msg("PRETEND YOU ARE AN NPC","#7dff5a",8,(this.boss?this.boss+" is "+G.mn+". ":"")+"You look different now.\nWalk slowly like the others")}
    o.people();this.drawPop();this.clockPic()}
  person(p,yaw){let n=this.id;while(this.folk.has(n))n=n>=HIGH?LOW:n+1;this.id=n>=HIGH?LOW:n+1;const m=new Folk(this,n,Math.floor(Math.random()*CN.length),Math.random()<.55?1+Math.floor(Math.random()*(LOOKS.length-1)):0,p.slice(0,3),yaw);this.folk.set(n,m);this.G.monkeys.push(m);this.rt=0;return m}
  away(m){this.folk.delete(m.n);this.G.on.sigs.delete(m.n);m.gone=true;const L=this.G.monkeys,i=L.indexOf(m);if(i>=0)L.splice(i,1)}
  // ---------- what goes over the net: who lives here (again and again, so nobody misses it), and 10 times a second where they walk
  list(){return{e:"np",l:[...this.folk.values()].map(m=>[m.n,m.ci,m.wi,m.alive?1:0])}}
  news(m){if(this.G.hol||!Array.isArray(m.l))return;const ids=new Set();for(const q of m.l.slice(0,40)){if(!Array.isArray(q)||!q.every(Number.isInteger))continue;const[n,c,w,al]=q;if(n<LOW||n>HIGH||!CN[c]||!LOOKS[w])continue;ids.add(n);let f=this.folk.get(n);if(f&&(f.ci!==c||f.wi!==w)){this.away(f);f=null}if(!f){f=new Folk(this,n,c,w,[0,0,-50]);f.off=true;this.folk.set(n,f);this.G.monkeys.push(f)}if(!al&&f.alive&&f.st==="run"){f.alive=false;f.off=true}}for(const[n,f]of this.folk)if(!ids.has(n))this.away(f);this.drawPop()}
  pack(){const L=[...this.folk.values()].filter(m=>m.alive&&m.st==="run"),b=new Uint8Array(1+L.length*12),v=new DataView(b.buffer);b[0]=4;let k=1;for(const m of L){b[k]=m.n;m.pos.forEach((x,i)=>v.setInt16(k+1+i*2,clamp(Math.round(x*1000),-32767,32767)));v.setInt16(k+7,Math.round(Math.atan2(Math.sin(m.yaw),Math.cos(m.yaw))*10000));v.setInt8(k+9,clamp(Math.round(m.headYaw),-127,127));b[k+10]=clamp(Math.round(m.v*50),0,255);b[k+11]=m.scared>0||m.scare>0?1:0;k+=12}return b}
  walk(b){const v=new DataView(b.buffer,b.byteOffset,b.length);for(let k=2;k+12<=b.length;k+=12){const m=this.folk.get(b[k]);if(m&&m.alive)m.put({p:[0,1,2].map(i=>v.getInt16(k+1+i*2)/1000),yaw:v.getInt16(k+7)/10000,h:v.getInt8(k+9),v:b[k+10]/50,s:b[k+11]&1})}}
  // how many real players are still hiding
  left(){const r=this.G.on.live?this.G.on.r:null;return r?r.in.filter(n=>n!==r.mon&&!r.dead.includes(n)).length:0}
  died(m){const G=this.G;if(G.hol){if(m.npc)G.msg("JUST AN NPC","#d8cfc8",1.8,"Not a real player");else{const r=G.on.r,k=r.in.filter(n=>n!==r.mon&&n!==m.n&&!r.dead.includes(n)).length;G.msg("YOU GOT "+m.name,"#ff2a1c",3.5,k?k+(k===1?" player is left":" players are left"):"That was the last one")}}else if(!m.npc&&m!==G.me)G.msg(m.name+" IS DEAD","#ff8a5a",3.5)}
  // ---------- what goes on in the head of a town menkey
  think(m,dt){const G=this.G,H=G.hunter;m.think-=dt;m.wait-=dt;m.scare=Math.max(0,(m.scare||0)-dt);m.scared=Math.max(0,(m.scared||0)-dt);
    if(m.think<=0){m.think=.3+rnd(.25);const h=H&&H.at(),d=h?dist(h,m.pos):99,bad=H&&!H.dis&&(H.h.L.hold||H.h.R.hold||H.sn||this.bad>0||H.act);
      if(H&&(!H.dis||m.scare>0)&&!m.scared&&(m.scare>0||bad&&d<13)&&(d<3.5||m.scare>0||G.w.clear(add(m.pos,[0,0,.95]),H.eye()))){m.scared=rnd(6,11);m.path=null}      // it saw a kill: run
      if(m.scared>0){if(!m.path||m.path.length<2||d<4&&Math.random()<.3)m.go(m.flee(H))}
      else if(!m.path&&m.wait<=0){const L=this.sp.filter(s=>s!==m.spot&&!G.monkeys.some(q=>q!==m&&q.spot===s)&&dist(G.nav.n[s.n],m.pos)<24);if(L.length){m.spot=pick(L);m.go(m.spot.n);m.wait=rnd(4,15)}}
      m.eyes=null;if(H&&!H.dis&&!m.scared&&d<6&&Math.random()<.75)m.eyes=H.eye();else if(Math.random()<.35){const q=G.monkeys.find(q=>q!==m&&q.alive&&!q.gone&&q.st==="run"&&dist(q.pos,m.pos)<3);if(q)m.eyes=add(q.pos,[0,0,.9])}if(!m.eyes&&!m.path&&Math.random()<.4)m.look=rnd(-55,55)}
    const run=m.scared>0;let sp=(run?mix(2.6,3.4,smooth(.1,.5,m.wind)):m.pace)*(m.arms.L+m.arms.R<2?.62:1);m.wind=clamp(m.wind+(run?-dt/8:dt/5));m.mood=run?"flee":"idle";
    if(m.path&&m.path.length){const n=G.nav.n[m.path[0]],end=m.path.length<2,j=end?0:1,to=[n[0]+m.jig[0]*j,n[1]+m.jig[1]*j,n[2]],d=[to[0]-m.pos[0],to[1]-m.pos[1]],L=Math.hypot(d[0],d[1]);
        if(L<(end?.10:.24)){m.path.shift();if(!m.path.length){m.path=null;m.wait=rnd(4,15)}}
        else{if(!run)for(const q of G.monkeys)if(q!==m&&!q.gone&&q.alive&&q.st==="run"){const e=[q.pos[0]-m.pos[0],q.pos[1]-m.pos[1]],l=Math.hypot(e[0],e[1]);if(l<.75&&(e[0]*d[0]+e[1]*d[1])/(l*L+.01)>.5&&Math.abs(q.pos[2]-m.pos[2])<.6){sp*=l<.5?.12:.5;if((m.stuck=(m.stuck||0)+dt)>2.5){m.stuck=0;m.path=null;m.wait=rnd(.3,1.5);return}}}      // do not walk into each other
          const a=angd(m.yaw,Math.atan2(d[0],-d[1]));m.yaw+=clamp(a,-(run?9:4.5)*dt,(run?9:4.5)*dt);const k=clamp(1.25-Math.abs(a)*.9,.06,1);m.v=mix(m.v,sp*k*(end?clamp(L*2.2,.35,1):1),1-Math.exp(-7*dt));const s=Math.min(L,m.v*dt);m.pos=[m.pos[0]+d[0]/L*s,m.pos[1]+d[1]/L*s,m.pos[2]];G.openDoors(m.pos,d)}}
    else{m.v=mix(m.v,0,1-Math.exp(-9*dt));if(m.spot&&!run)m.yaw+=clamp(angd(m.yaw,m.spot.yaw),-2.4*dt,2.4*dt)}
    m.ph+=m.v*dt/.62;let ty=m.path?0:m.look||0;if(run)ty=Math.sin(m.ph*2.2+m.seed)*22;else if(m.eyes)ty=clamp(angd(m.yaw,Math.atan2(m.eyes[0]-m.pos[0],m.pos[1]-m.eyes[1]))*57.3,-70,70);m.headYaw=mix(m.headYaw,ty,1-Math.exp(-3.5*dt))}
  living(){let n=0;for(const m of this.folk.values())if(m.alive)n++;return n}
  // ---------- can The Hollow see you right now, and do you look wrong?
  watch(dt){const G=this.G,B=G.on.hol,o=B&&B.o,P=G.P;if(!o||B.dis||!G.me.alive||G.caught||G.ghost){this.seen=0;return}const e=o.p,d=dist(e,P.head),y=o.yaw+o.turn/57.3,f=[Math.sin(y),-Math.cos(y),0],to=norm(sub(P.head,e));
    if((this.vt=(this.vt||0)-dt)<=0){this.vt=.12;const was=this.seen;this.seen=d<19&&(dot(flat(to,[0,0,1]),f)>.35||d<2.2)&&G.w.clear(e,P.head)?1:0;if(this.seen&&!was&&G.t-(this.bz||-9)>4){this.bz=G.t;G.inp.buzz("L",.5,90)}}
    const g=G.w.ray(P.head,[0,0,-1],9,true),high=P.head[2]-(g?g.p[2]:-9),p=[P.head[0],P.head[1]],v=this.lp?Math.min(9,Math.hypot(p[0]-this.lp[0],p[1]-this.lp[1])/Math.max(dt,.004)):0;this.lp=p;this.sp_=mix(this.sp_||0,v,1-Math.exp(-3.2*dt));this.still=v<.25?this.still+dt:0;
    const panic=G.monkeys.some(q=>q.npc&&q.alive&&q.scare>0&&dist(q.pos,P.head)<9);let w="";      // when everybody runs, you may run too
    if(high>MS*(LIFT+.575)+.55)w="YOU ARE UP TOO HIGH";else if(Math.min(P.air,P.gr||0)>.35)w="NO JUMPING";else if(this.sp_>SAFE&&!panic)w="TOO FAST";else if(this.still>14)w="DO SOMETHING. WALK";else if(P.h.L.last[2]>P.head[2]+.22&&P.h.R.last[2]>P.head[2]+.22)w="HANDS DOWN";else if(panic)w="RUN WITH THEM";if(w){this.why=w;this.whyT=1.2}this.whyT-=dt}
  // ---------- every frame
  update(dt){const G=this.G,I=G.inp,N=G.nav.n,H=G.hol;this.bad=Math.max(0,this.bad-dt);this.age+=dt;const k=G.kills;if(k!==this.k0){if(this.k0>=0&&k>this.k0)this.bad=4;this.k0=k;this.drawPop()}
    if(!this.done){G.clock=Math.max(0,G.clock-dt);const s=Math.ceil(G.clock);if(s!==this.lastS){this.lastS=s;this.clockPic();if(s<=5&&s>0)G.play("clock_last_seconds",[0,11,7],.9,{near:9,vary:0})}if(!H)this.watch(dt)}
    if(H){      // this headset moves the town menkeys
      if(!this.done&&this.living()<this.people&&(this.nt=(this.nt||rnd(4,9))-dt)<=0){this.nt=rnd(4,9);const e=G.P.head,L=this.sp.filter(s=>{const p=add(N[s.n],[0,0,.9]);return s.room&&dist(p,e)>7&&!G.w.clear(e,p)});if(L.length){const s=pick(L),m=this.person(N[s.n],s.yaw);m.spot=s;m.wait=rnd(1,3);this.drawPop()}}      // new ones move in: they come out of a house nobody looks at
      for(const q of[...this.folk.values()]){if(G.monkeys.length<=BODIES+G.on.others.size)break;if(!q.alive&&!G.held(q))this.away(q)}
      if((this.rt-=dt)<=0){this.rt=this.age<8?.5:2;G.on.ev(this.list())}if((this.tx-=dt)<=0){this.tx=.1;if(G.on.live&&G.on.count>1)G.on.net.fast(this.pack())}}
    // who is behind a wall is not drawn: one of them is checked in each frame
    {const L=G.monkeys,m=L[this.n++%Math.max(1,L.length)];if(m&&m.npc){if(m.pcs.length||G.cam.wide)m.vis=true;else{const e=G.P.head,c=add(m.pos,[0,0,.75]),d=dist(e,c);let see=d<3;if(!see){const x=norm(cross(sub(c,e),[0,0,1]));for(const q of[[0,.45],[.45,0],[-.45,0],[0,-.5]])if(G.w.clear(e,add(ads(c,x,q[0]),[0,0,q[1]]))){see=true;break}}if(see){m.vis=true;m.nv=0}else if((m.nv=(m.nv||0)+1)>1)m.vis=false}}}
    // under the floor or behind the wall: back to the last good place
    {const p=G.P.head;if(p[2]<-.05||Math.abs(p[0])>23.1||Math.abs(p[1])>19.1){const q=this.safe||[0,-13,G.big?2.3:1.1];G.P.put(G.w,q.slice(),undefined,I)}else if((this.ck=(this.ck||0)-dt)<=0){this.ck=.4;const h=G.w.nearest(p,.3);if(!(h&&h.d<.16)&&p[2]>.5&&!G.caught)this.safe=p.slice()}}
    // the bell in the tower
    this.bell-=dt;for(const h of"LR"){const p=G.P.h[h].last;if(p&&this.bell<=0&&!G.ghost&&Math.hypot(p[0],p[1]-12.8)<.62&&p[2]>10.1&&p[2]<11.2){this.ring();I.buzz(h,1,120);G.on.ev({e:"bell"})}}}
  ring(){this.bell=1.2;this.G.snd.play("elevator_ding",[0,12.8,10.6],1,{rate:.42,vary:0,near:14,wet:.6})}
  end(win,t,sub=""){const G=this.G;this.done=1;G.hunting=false;G.msg(t,win?"#7dff5a":"#ff2a1c",7,sub);G.result=t;G.play(win?"button":"clock_last_seconds",null,.6)}
  // ---------- pictures with words
  pic(n,w,h,fn){this.q[n]=this.G.g.canvas(w,h,fn,this.q[n])}
  clockPic(){const s=Math.max(0,Math.ceil(this.G.clock)),t=Math.floor(s/60)+":"+String(s%60).padStart(2,"0");this.pic("Clock",440,480,(x,W,H)=>{x.fillStyle="#070203";x.fillRect(0,0,W,H);x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.font=F(56);x.fillText("TIME LEFT",W/2,112);x.fillStyle="#ff2a1c";x.font=F(172);x.fillText(t,W/2,262)})}
  drawPop(){const n=this.living()+this.left(),k=this.G.kills;this.pic("Pop",880,456,(x,W,H)=>{x.fillStyle="#0c2a17";x.fillRect(0,0,W,H);x.lineWidth=10;x.strokeStyle="#dfe5d8";x.strokeRect(14,14,W-28,H-28);x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.font=F(92);x.fillText("MENKEY TOWN",W/2,100);x.font=F(60,700);x.fillText("POPULATION",W/2,210);x.font=F(170);x.fillText(n,k?W*.30:W/2,336);if(k){x.fillStyle="#ff2a1c";x.fillText(k,W*.70,336);x.font=F(34,700);x.fillText("DEAD",W*.70,424);x.fillStyle="#fff";x.fillText("ALIVE",W*.30,424)}})}
  signs(){const N=[["Bar","BANANA BAR","#ffd34d","#1c1002"],["Games","ARCADE","#59b6ff","#03081a"],["Bank","MUCK BANK","#5dff8c","#02140a"],["Hats","HATS","#ff6a5a","#1a0304"],["Hall","TOWN HALL","#ffe2a0","#120d05"],["Gate","NO WAY OUT","#ff3a28","#160b04"]];for(const[k,t,c,b]of N)this.pic(k,k==="Gate"?1360:k==="Hall"?1120:900,k==="Gate"?160:k==="Hall"?202:150,(x,W,H)=>{x.fillStyle=b;x.fillRect(0,0,W,H);x.textAlign="center";x.textBaseline="middle";x.shadowColor=c;x.shadowBlur=22;x.fillStyle=c;let z=H*.86;x.font=F(z);while(x.measureText(t).width>W*.92){z-=4;x.font=F(z)}x.fillText(t,W/2,H/2+z*.05)})}
  hud(){const h=this.hollow,n=this.left(),t=Math.max(0,Math.ceil(this.G.clock)),w=!h&&this.whyT>0;this.pic("hud",384,184,(x,W,H)=>{this.G.rr(x,2,2,W-4,H-4,22,"rgba(0,0,0,.74)");x.textAlign="center";x.textBaseline="middle";x.fillStyle=h?"#ff6a5a":this.seen?"#ffd84a":"#9fe8a8";x.font=F(35);x.fillText(h?"FIND "+n+(n===1?" PLAYER":" PLAYERS"):this.seen?"IT SEES YOU":"NOT SEEN",W/2,38);x.fillStyle="#fff";x.font=F(52);x.fillText(Math.floor(t/60)+":"+String(t%60).padStart(2,"0"),W/2,94);x.fillStyle=w?"#ffb02e":"#cfd6da";x.font=F(25,700);x.fillText(w?this.why:h?"new NPCs move in":n+(n===1?" player alive":" players alive"),W/2,148)})}
  scene(){const G=this.G,g=G.g,q=this.q,e=G.P.head;if(!q.Bar)this.signs();for(const k in this.sign){const s=this.sign[k];if(!q[k])continue;if(dot(cross(s.x,s.y),sub(e,s.o))<0&&!G.cam.wide)continue;g.quad(q[k],G.plate(s.o,s.x,s.y),k==="Pop"?.35:k==="Gate"?.4:.7)}
    const st=this.J.statue;if(dist(e,st)<26||G.cam.wide){const D=this.stat||(this.stat=Object.assign(G.newMonkey("STATUE","Yellow",st.slice()),{k:MS*1.15}));D.tint=[.95,.52,.06];D.gz=st[2];D.npc=D.still=true;D.yaw=0;D.seed=2;D.wear={head:"crown"};const t=G.t;G.t=0;D.draw(g,G.PM);G.t=t}
    if((this.hollow||G.me.alive)&&!G.caught&&!G.ghost&&!this.done&&G.P.h.L.last){const c=this.seen+"|"+(this.whyT>0?this.why:"")+"|"+this.left()+"|"+this.lastS;if(c!==this.hc){this.hc=c;this.hud()}const s=G.P.S;g.quad(q.hud,G.bill(add(G.P.h.L.last,[0,0,.19*s]),.25*s,.479),1,{flat:1,late:1,v:1})}}
}
