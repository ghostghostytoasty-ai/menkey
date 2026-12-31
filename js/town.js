// The town: menkeys that live there (played by the computer), and you. As a menkey you pretend to be one of them. As The Hollow you hunt.
import{add,sub,mul,ads,dot,cross,len,dist,norm,lerp,mix,clamp,smooth,flat,mm,inv,pt,pos,rz,scl,axes,angd,rnd,pick,ID}from"./m.js";
import{LIFT,MS,ARMS,DH,nz}from"./body.js";
import{COLORS}from"./actors.js";
import{Hollow,HollowBot,HS}from"./hollow.js";
import{BOTWEAR}from"./shop.js";
const F=(n,w=900)=>`${w} ${n}px "Arial Black",Arial,Roboto,sans-serif`;
export const PEOPLE=12,TIME=240;                                                      // how many menkeys live in the town, how long a round is
const BODIES=17,WALK=[.95,1.30],SAFE=1.95;                                            // most menkeys with bodies; how fast they walk; faster than SAFE looks wrong
const NAMES=["BOB","GARY","KEVIN","LINDA","STEVE","MR NANA","TINA","OTTO","CARL","PEPE","GRANNY","BIG TIM","LOLA","FRED","WALTER","NINA"];
const START=[0,-15.6,1],CALM=9;                                                       // CALM: so many seconds nothing you do looks wrong
export class Town{
  constructor(G,J){this.G=G;this.J=J;this.sp=J.spots;this.sign=J.sign;this.q={}}
  // ---------- a new round. hollow: you are the monster. Otherwise you are a menkey and the computer plays The Hollow
  enter(hollow){const G=this.G;G.enter("town");G.on.enter("town");G.st="town";G.hunting=true;G.kills=0;G.asHollow=hollow;this.hollow=hollow;this.clock=TIME;this.lastS=-1;this.sus=0;this.why="";this.whyT=0;this.done=0;this.seen=0;this.new=[];this.k0=-1;this.n=0;this.free=null;this.bell=0;this.still=0;this.age=0;this.safe=null;this.lp=null;this.sp_=0;for(const o of G.w.solid)if(o.hinge)o.v=0;
    G.makeMe();const from=hollow?[0,-13]:[0,-15.6];if(hollow){G.me.gone=true;G.P.size(HS);G.hol=new Hollow(G);G.hunter=G.hol;G.P.put(G.w,[0,-14.6,2.3],Math.PI,G.inp)}else{G.P.put(G.w,START,Math.PI,G.inp);G.monkeys.push(G.me)}
    const S=this.sp.slice();for(let i=0;i<PEOPLE;i++){let b=null,bs=-1;for(let k=0;k<14;k++){const s=pick(S),p=G.nav.n[s.n],d=Math.min(6,Math.hypot(p[0]-from[0],p[1]-from[1])-3,...G.monkeys.map(m=>Math.hypot(m.pos[0]-p[0],m.pos[1]-p[1])*1.4))-(s.room?1.5:0);if(d>bs||!b){bs=d;b=s}}const m=this.person(G.nav.n[b.n],b.yaw);m.spot=b;m.wait=rnd(.5,7)}
    if(hollow){G.play("hollow_scream",[0,-14,2],1,{near:4,wet:.4});G.msg("THE TOWN","#ff2a1c",6,"The menkeys who live here do not know\nwhat you are. Hunt them")}
    else{const e=[0,-15.6,1.1],L=S.filter(s=>{const p=add(G.nav.n[s.n],[0,0,1]);return s.room&&dist(p,e)>17&&!G.w.clear(e,p)}),l=pick(L.length?L:S);G.bot_=new TownBot(G,this,G.nav.n[l.n].slice(0,3),l.yaw);G.hunter=G.bot_;G.play("game_start",[0,0,6],.8,{near:9,vary:0,wet:.25});G.msg("PRETEND YOU LIVE HERE","#7dff5a",8,"Walk slowly like the others.\nDo not run, jump or climb near it")}
    this.drawPop();this.clockPic()}
  person(p,yaw){const G=this.G,used=G.monkeys.map(m=>m.name),n=pick(NAMES.filter(q=>!used.includes(q)))||"BOB",m=G.newMonkey(n,pick(Object.keys(COLORS)),p.slice(0,3),yaw);m.npc=true;if(Math.random()<.55)m.wear={...pick(Object.values(BOTWEAR)),badge:undefined};m.pace=rnd(...WALK);m.wait=rnd(2,8);m.brain=dt=>this.think(m,dt);m.vis=true;G.monkeys.push(m);return m}
  // ---------- what goes on in the head of a town menkey
  think(m,dt){const G=this.G,H=G.hunter;m.think-=dt;m.wait-=dt;m.scare=Math.max(0,(m.scare||0)-dt);m.scared=Math.max(0,(m.scared||0)-dt);
    if(m.think<=0){m.think=.3+rnd(.25);const h=H&&H.at(),d=h?dist(h,m.pos):99,bad=H&&(H.h.L.hold||H.h.R.hold||H.sn||this.bad>0||H.act);
      if(H&&!m.scared&&(m.scare>0||bad&&d<13)&&(d<3.5||m.scare>0||G.w.clear(add(m.pos,[0,0,.95]),H.eye()))){m.scared=rnd(6,11);m.path=null}      // it saw a kill: run
      if(m.scared>0){if(!m.path||m.path.length<2||d<4&&Math.random()<.3)m.go(m.flee(H))}
      else if(!m.path&&m.wait<=0){const L=this.sp.filter(s=>s!==m.spot&&!G.monkeys.some(q=>q!==m&&q.spot===s)&&dist(G.nav.n[s.n],m.pos)<24);if(L.length){m.spot=pick(L);m.go(m.spot.n);m.wait=rnd(4,15)}}
      m.eyes=null;if(H&&!m.scared&&d<6&&Math.random()<.75)m.eyes=H.eye();else if(Math.random()<.35){const q=G.monkeys.find(q=>q!==m&&q.alive&&!q.gone&&q.st==="run"&&dist(q.pos,m.pos)<3);if(q)m.eyes=add(q.pos,[0,0,.9])}if(!m.eyes&&!m.path&&Math.random()<.4)m.look=rnd(-55,55)}
    const run=m.scared>0;let sp=(run?mix(2.6,3.4,smooth(.1,.5,m.wind)):m.pace)*(m.arms.L+m.arms.R<2?.62:1);m.wind=clamp(m.wind+(run?-dt/8:dt/5));m.mood=run?"flee":"idle";
    if(m.path&&m.path.length){const n=G.nav.n[m.path[0]],end=m.path.length<2,j=end?0:1,to=[n[0]+m.jig[0]*j,n[1]+m.jig[1]*j,n[2]],d=[to[0]-m.pos[0],to[1]-m.pos[1]],L=Math.hypot(d[0],d[1]);
        if(L<(end?.10:.24)){m.path.shift();if(!m.path.length){m.path=null;m.wait=rnd(4,15)}}
        else{if(!run)for(const q of G.monkeys)if(q!==m&&!q.gone&&q.alive&&q.st==="run"){const e=[q.pos[0]-m.pos[0],q.pos[1]-m.pos[1]],l=Math.hypot(e[0],e[1]);if(l<.75&&(e[0]*d[0]+e[1]*d[1])/(l*L+.01)>.5&&Math.abs(q.pos[2]-m.pos[2])<.6){sp*=l<.5?.12:.5;if((m.stuck=(m.stuck||0)+dt)>2.5){m.stuck=0;m.path=null;m.wait=rnd(.3,1.5);return}}}      // do not walk into each other
          const a=angd(m.yaw,Math.atan2(d[0],-d[1]));m.yaw+=clamp(a,-(run?9:4.5)*dt,(run?9:4.5)*dt);const k=clamp(1.25-Math.abs(a)*.9,.06,1);m.v=mix(m.v,sp*k*(end?clamp(L*2.2,.35,1):1),1-Math.exp(-7*dt));const s=Math.min(L,m.v*dt);m.pos=[m.pos[0]+d[0]/L*s,m.pos[1]+d[1]/L*s,m.pos[2]];G.openDoors(m.pos,d)}}
    else{m.v=mix(m.v,0,1-Math.exp(-9*dt));if(m.spot&&!run)m.yaw+=clamp(angd(m.yaw,m.spot.yaw),-2.4*dt,2.4*dt)}
    m.ph+=m.v*dt/.62;let ty=m.path?0:m.look||0;if(run)ty=Math.sin(m.ph*2.2+m.seed)*22;else if(m.eyes)ty=clamp(angd(m.yaw,Math.atan2(m.eyes[0]-m.pos[0],m.pos[1]-m.eyes[1]))*57.3,-70,70);m.headYaw=mix(m.headYaw,ty,1-Math.exp(-3.5*dt))}
  living(){return this.G.monkeys.reduce((n,m)=>n+(m.npc&&m.alive?1:0),0)}
  // ---------- does The Hollow notice that you are no town menkey?
  watch(dt){const G=this.G,B=G.bot_,m=G.me,P=G.P;if(!B||!m.alive||G.caught){this.sus=Math.max(0,this.sus-dt*.1);return}const e=B.eye(),d=dist(e,P.head),f=[Math.sin(B.yaw+(B.hy||0)),-Math.cos(B.yaw+(B.hy||0)),0],to=norm(sub(P.head,e));
    if((this.vt=(this.vt||0)-dt)<=0){this.vt=.12;this.seen=d<19&&(dot(flat(to,[0,0,1]),f)>.17||d<2.2)&&G.w.clear(e,P.head)?1:0}
    const g=G.w.ray(P.head,[0,0,-1],9,true),high=P.head[2]-(g?g.p[2]:-9),p=[P.head[0],P.head[1]],v=this.lp?Math.min(9,Math.hypot(p[0]-this.lp[0],p[1]-this.lp[1])/Math.max(dt,.004)):0;this.lp=p;this.age+=dt;this.sp_=mix(this.sp_||0,Math.min(v,9),1-Math.exp(-3.2*dt));this.still=v<.25?this.still+dt:0;
    let r=0,w="";const panic=G.monkeys.some(q=>q.npc&&q.alive&&q.scared>0&&dist(q.pos,P.head)<9);      // when everybody runs, you may run too
    if(high>MS*(LIFT+.575)+.55){r+=.62;w="YOU ARE UP TOO HIGH"}else if(Math.min(P.air,P.gr||0)>.35){r+=.4;w="NO JUMPING"}
    if(this.sp_>SAFE&&!panic){r+=clamp((this.sp_-SAFE)*.42,.12,.95);w=w||"TOO FAST"}if(d<2.1){r+=.22;w=w||"TOO CLOSE TO IT"}if(this.still>14){r+=.10;w=w||"DO SOMETHING. WALK"}if((P.h.L.last[2]>P.head[2]+.22)&&(P.h.R.last[2]>P.head[2]+.22)){r+=.2;w=w||"HANDS DOWN"}
    const near=1.15-.6*clamp((d-3)/16);if(this.seen&&r&&this.age>CALM){this.sus=Math.min(1.25,this.sus+r*near*dt);this.why=w;this.whyT=1.4}else this.sus=Math.max(0,this.sus-(B.on?.05:.085)*dt);this.whyT-=dt;
    if(this.sus>=1&&!B.on&&this.seen){B.on=1;B.lost=0;B.last=m.pos.slice();this.found=(this.found||0)+1;G.msg("IT KNOWS","#ff2a1c",2.6,"Run! Get out of its sight");G.inp.buzz("L",1,300);G.inp.buzz("R",1,300)}}
  // ---------- every frame
  update(dt,T){const G=this.G,I=G.inp;this.bad=Math.max(0,(this.bad||0)-dt);const k=G.kills;if(k!==this.k0){if(this.k0>=0&&k>this.k0)this.bad=4;this.k0=k;this.drawPop()}
    if(!this.done){this.clock-=dt;const s=Math.ceil(this.clock);if(s!==this.lastS){this.lastS=s;this.clockPic();this.hudD=1;if(s<=5&&s>0)G.play("clock_last_seconds",[0,11,7],.9,{near:9,vary:0})}
      if(!this.hollow){this.watch(dt);if(this.clock<=0)this.end(true,"YOU SURVIVED","It never found out");else if(G.deadT!==undefined&&G.deadT>2.6)this.end(false,"YOU DIED",this.found?"It knew you were not one of them":"Bad luck")}
      else if(this.clock<=0)this.end(true,"THE NIGHT IS OVER",k+(k===1?" menkey is dead":" menkeys are dead"))}
    else if((this.done+=dt)>6&&!G.going)G.go(()=>this.enter(this.hollow));
    // new menkeys move in when some are dead: they come out of a house nobody looks at
    if(this.living()<PEOPLE&&(this.nt=(this.nt||(this.hollow?7:16))-dt)<=0){this.nt=this.hollow?rnd(4,9):rnd(14,24);if(this.hollow||this.living()>4){const e=G.P.head,b=G.bot_?G.bot_.eye():e,L=this.sp.filter(s=>{const p=add(G.nav.n[s.n],[0,0,.9]);return s.room&&dist(p,e)>7&&dist(p,b)>6&&!G.w.clear(e,p)&&!G.w.clear(b,p)});if(L.length){const s=pick(L),m=this.person(G.nav.n[s.n],s.yaw);m.spot=s;m.wait=rnd(1,3);this.drawPop()}}}
    for(let i=0;G.monkeys.length>BODIES&&i<G.monkeys.length;){const q=G.monkeys[i];if(q.alive||q===G.me||G.held(q)||G.bot_&&G.bot_.act&&G.bot_.act.m===q)i++;else G.monkeys.splice(i,1)}
    // who is behind a wall is not drawn: one of them is checked in each frame
    for(let i=0;i<1;i++){const L=G.monkeys,m=L[this.n++%Math.max(1,L.length)];if(!m||!m.npc)continue;if(m.pcs.length||G.cam.wide){m.vis=true;continue}const e=G.P.head,c=add(m.pos,[0,0,.75]),d=dist(e,c);let see=d<3;if(!see){const x=norm(cross(sub(c,e),[0,0,1]));for(const q of[[0,.45],[.45,0],[-.45,0],[0,-.5]])if(G.w.clear(e,add(ads(c,x,q[0]),[0,0,q[1]]))){see=true;break}}if(see){m.vis=true;m.nv=0}else if((m.nv=(m.nv||0)+1)>1)m.vis=false}
    // under the floor or behind the wall: back to the last good place
    {const p=G.P.head;if(p[2]<-.05||Math.abs(p[0])>23.1||Math.abs(p[1])>19.1){const q=this.safe||[0,-13,G.hol?2.3:1.1];G.P.put(G.w,q.slice(),undefined,I)}else if((this.ck=(this.ck||0)-dt)<=0){this.ck=.4;const h=G.w.nearest(p,.3);if(!(h&&h.d<.16)&&p[2]>.5&&!G.caught)this.safe=p.slice()}}
    // the bell in the tower
    this.bell-=dt;for(const h of"LR"){const p=G.P.h[h].last;if(p&&this.bell<=0&&Math.hypot(p[0],p[1]-12.8)<.62&&p[2]>10.1&&p[2]<11.2){this.bell=1.2;G.play("elevator_ding",[0,12.8,10.6],1,{rate:.42,vary:0,near:14,wet:.6});I.buzz(h,1,120);if(G.bot_&&!G.bot_.on)G.bot_.hear([0,12.8,0])}}}
  end(win,t,sub){const G=this.G;this.done=.001;if(G.bot_)G.bot_.on=0;G.msg(t,win?"#7dff5a":"#ff2a1c",6,sub+"\nA new round starts. Hold the right stick to leave");G.result=t;G.play(win?"button":"clock_last_seconds",null,.6)}
  // ---------- pictures with words
  pic(n,w,h,fn){this.q[n]=this.G.g.canvas(w,h,fn,this.q[n])}
  clockPic(){const s=Math.max(0,Math.ceil(this.clock)),t=Math.floor(s/60)+":"+String(s%60).padStart(2,"0");this.pic("Clock",440,480,(x,W,H)=>{x.fillStyle="#070203";x.fillRect(0,0,W,H);x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.font=F(56);x.fillText(this.hollow?"NIGHT ENDS":"SURVIVE",W/2,112);x.fillStyle="#ff2a1c";x.font=F(172);x.fillText(t,W/2,262)})}
  drawPop(){const n=this.living()+(this.hollow?0:1),k=this.G.kills;this.pic("Pop",880,456,(x,W,H)=>{x.fillStyle="#0c2a17";x.fillRect(0,0,W,H);x.lineWidth=10;x.strokeStyle="#dfe5d8";x.strokeRect(14,14,W-28,H-28);x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.font=F(92);x.fillText("MENKEY TOWN",W/2,100);x.font=F(60,700);x.fillText("POPULATION",W/2,210);x.font=F(170);x.fillText(n,k?W*.30:W/2,336);if(k){x.fillStyle="#ff2a1c";x.fillText(k,W*.70,336);x.font=F(34,700);x.fillText("DEAD",W*.70,424);x.fillStyle="#fff";x.fillText("ALIVE",W*.30,424)}})}
  signs(){const N=[["Bar","BANANA BAR","#ffd34d","#1c1002"],["Games","ARCADE","#59b6ff","#03081a"],["Bank","MUCK BANK","#5dff8c","#02140a"],["Hats","HATS","#ff6a5a","#1a0304"],["Hall","TOWN HALL","#ffe2a0","#120d05"],["Gate","NO WAY OUT","#ff3a28","#160b04"]];for(const[k,t,c,b]of N)this.pic(k,k==="Gate"?1360:k==="Hall"?1120:900,k==="Gate"?160:k==="Hall"?202:150,(x,W,H)=>{x.fillStyle=b;x.fillRect(0,0,W,H);x.textAlign="center";x.textBaseline="middle";x.shadowColor=c;x.shadowBlur=22;x.fillStyle=c;let z=H*.86;x.font=F(z);while(x.measureText(t).width>W*.92){z-=4;x.font=F(z)}x.fillText(t,W/2,H/2+z*.05)})}
  hud(){const s=clamp(this.sus),on=this.G.bot_&&this.G.bot_.on;this.pic("hud",384,176,(x,W,H)=>{this.G.rr(x,2,2,W-4,H-4,22,"rgba(0,0,0,.74)");x.textAlign="center";x.textBaseline="middle";x.fillStyle=on?"#ff4a38":this.seen?"#ffd84a":"#9fe8a8";x.font=F(35);x.fillText(on?"IT HUNTS YOU":this.seen?"IT SEES YOU":"NOT SEEN",W/2,38);this.G.rr(x,26,68,W-52,34,12,"#26282a");if(s>.01)this.G.rr(x,26,68,Math.max(20,(W-52)*s),34,12,s>.66?"#ff3a28":s>.33?"#ffb02e":"#5fd06c");x.fillStyle="#fff";x.font=F(27,700);x.fillText(this.whyT>0?this.why:this.living()+" others alive",W/2,138)})}
  scene(){const G=this.G,g=G.g,q=this.q,e=G.P.head;if(!q.Bar)this.signs();for(const k in this.sign){const s=this.sign[k];if(!q[k])continue;if(dot(cross(s.x,s.y),sub(e,s.o))<0&&!G.cam.wide)continue;g.quad(q[k],G.plate(s.o,s.x,s.y),k==="Pop"?.35:k==="Gate"?.4:.7)}
    const st=this.J.statue;if(dist(e,st)<26||G.cam.wide){const D=this.stat||(this.stat=Object.assign(G.newMonkey("STATUE","Yellow",st.slice()),{k:MS*1.15}));D.tint=[.95,.52,.06];D.gz=st[2];D.npc=D.still=true;D.yaw=0;D.seed=2;D.wear={head:"crown"};const t=G.t;G.t=0;D.draw(g,G.PM);G.t=t}
    if(!this.hollow&&G.me.alive&&!G.caught&&!this.done){const c=Math.round(this.sus*40)+"|"+this.seen+"|"+(this.whyT>0?this.why:this.living())+"|"+(G.bot_&&G.bot_.on);if(c!==this.hc){this.hc=c;this.hud()}const s=G.P.S;g.quad(q.hud,G.bill(add(G.P.h.L.last,[0,0,.19*s]),.25*s,.458),1,{flat:1,late:1,v:1})}}
}
// ---------- The Hollow of the town, played by the computer: walks about, watches, takes somebody now and then, and hunts you when it knows
export class TownBot extends HollowBot{
  constructor(G,W,p,yaw){super(G,p,yaw,2.25);this.town=W;this.next=rnd(16,24);this.mark=null;this.on=0;this.rest=0;this.hy=0;this.lost=0}
  hear(p){this.path=this.G.nav.path(this.G.nav.closest(this.pos),this.G.nav.closest(p));this.rest=0}
  prey(){const G=this.G,m=G.me,W=this.town,d3=q=>dist(q.pos,this.pos);if(W.done)return null;
    if(this.on&&m.alive&&m.st==="run"){const see=d3(m)<22&&G.w.clear(this.eye(),m.top());if(see){this.lost=0;this.last=m.pos.slice()}else this.lost+=.3;if(this.lost>5.5){this.on=0;W.sus=.45;this.lost=0;this.rest=2.5;G.msg("IT LOST YOU","#7dff5a",2.5,"Be one of them again");return null}if(this.lost>1.2){const n=G.nav,b=n.closest(this.last||m.pos);if(this.pos&&dist(n.n[b],this.pos)<1.2)this.lost+=.8;return{m:{pos:n.n[b],top:()=>add(n.n[b],[0,0,1]),chest:()=>add(n.n[b],[0,0,.8]),st:"away"},see:false,d:9}}return{m,see:see||d3(m)<3,d:d3(m)}}
    if(this.mark&&(!this.mark.alive||this.mark.st!=="run"||(this.markT-=.3)<0)){this.mark=null;this.next=rnd(20,34)}
    if(!this.mark&&this.next<=0){const L=G.monkeys.filter(q=>q.npc&&q.alive&&q.st==="run").sort((a,b)=>d3(a)-d3(b));if(L.length){this.mark=pick(L.slice(0,3));this.markT=16}}
    if(this.mark){const q=this.mark;return{m:q,see:d3(q)<11&&G.w.clear(this.eye(),q.top())||d3(q)<3,d:d3(q)}}this.goal=null;return null}
  update(dt){const G=this.G;if(!this.on&&!this.mark)this.next-=dt;this.rest-=dt;this.lk=(this.lk||0)-dt;if(this.lk<=0){this.lk=rnd(1.2,3.5);this.hw=rnd(-1.0,1.0)}const tg=this.on||this.mark?0:this.hw*(this.v<.3?1:.55);this.hy=mix(this.hy,tg,1-Math.exp(-2.2*dt));
    if(this.mode==="roam"&&!this.act&&!this.path&&this.rest<-1)this.rest=rnd(1.5,4.5);if(this.mode==="roam"&&!this.act&&this.rest>0&&!this.on&&!this.mark){this.path=null;this.M=this.place();this.think=Math.max(this.think,.05);this.move(dt,0);this.arms(dt);this.work(dt);return}
    super.update(dt);const m=G.me;if(this.on&&!this.act&&this.cool<0&&m.alive&&m.st==="run"&&!this.town.done){const c=m.chest(),d=dist(c,this.root),up=c[2]-this.pos[2];if(up>1.5&&d<6&&this.lost<.4)this.start(m,"snatch")}}
}
