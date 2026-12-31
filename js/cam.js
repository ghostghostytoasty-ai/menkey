// The film camera: a small floating screen that only you can see.
// LEFT STICK short = it comes or goes. LEFT STICK held = start or stop filming. HOLD BUTTON = drag it. Finger, or point and trigger = its buttons.
import{add,sub,mul,ads,dot,cross,len,dist,norm,lerp,mix,clamp,flat,mm,inv,view,persp,axes,ortho,pos,col}from"./m.js";
import{Rec,LONGEST}from"./rec.js";
const W=.46,H=.42,PIC=[.015,.140,.43,.2419],Z=2304,F=(n,w=900)=>`${w} ${n}px "Arial Black",Arial,Roboto,sans-serif`;      // sizes in real metres before the scale K. Corner = bottom left
const K=.8,VIEWS=[["WHERE I PUT IT","drag it to a good place"],["BEHIND ME","it flies after you"],["MY EYES","what you see"]],FPS=[24,30,60];
const BT={rec:[.015,.012,.115,.118],view:[.140,.074,.150,.056],fps:[.295,.074,.150,.056],turn:[.140,.012,.150,.056],hide:[.295,.012,.150,.056]};
const clock=s=>Math.floor(s/60)+":"+String(Math.floor(s%60)).padStart(2,"0");
export class Cam{
  constructor(G){this.G=G;this.r=new Rec(G.g);this.ok=Rec.can();this.on=false;this.M=null;this.dots={};this.films=[];this.acc=0;this.pv=9;this.dirty=1;this.say="";this.err="";let s={};try{s=JSON.parse(localStorage.getItem("menkeycam")||"{}")}catch(e){}this.view=[0,1,2].includes(s.view)?s.view:0;this.fps=FPS.includes(s.fps)?s.fps:30;this.self=s.self!==false;this.used=!!s.used}
  keep(){try{localStorage.setItem("menkeycam",JSON.stringify({view:this.view,fps:this.fps,self:this.self,used:this.used}))}catch(e){}this.dirty=1}
  get live(){return this.on||this.r.on}                                                // a picture is needed
  get wide(){return this.live&&this.view!==2}                                          // it sees you from outside, so you need a head
  get k(){return K*this.G.P.S*(this.G.hol?1.55:1)}
  // ---------- where it is
  place(){const G=this.G,P=G.P,I=G.inp,S=P.S,e=P.head,f=norm(flat(mul(P.rot(I.head.z),-1),[0,0,1])),r=cross(f,[0,0,1]);let p=add(ads(ads(e,f,(G.hol?.98:.60)*S),r,-.06*S),[0,0,-.13*S]);const h=G.w.sweep(e,.10*S,sub(p,e));if(h)p=h.p;const n=norm(sub(e,p)),x=norm(cross([0,0,1],n));this.M=axes(x,cross(n,x),n,p);this.sm=null;for(const k of"LR")P.h[k].cz=-1}
  loc(p){const M=this.M,v=sub(p,pos(M)),k=this.k;return[dot(v,col(M,0))/k,dot(v,col(M,1))/k,dot(v,col(M,2))/k]}
  axis(k){const P=this.G.P,I=this.G.inp[k],d=norm(P.rot(I.d)),u=norm(P.rot(I.u));return axes(cross(d,u),d,u,P.h[k].last)}
  free(k){const h=this.G.P.h[k];if(h.cam==="hold"&&h.busy==="cam")h.busy=null;h.cam=null}
  open(){const G=this.G,P=G.P;if(this.on){const c=pos(this.M),v=sub(c,P.head),f=mul(P.rot(G.inp.head.z),-1);if(len(v)<1.7*P.S&&dot(norm(v),f)>.45){this.on=false;for(const k of"LR")this.free(k);G.play("button",c,.5,{rate:.8});return}}
    if(!this.ready())return;this.on=true;if(!this.used){this.used=true;this.keep()}this.dirty=1;if(!(this.r.on&&this.view===0&&!this.lost))this.place();G.play("button",pos(this.M),.7);G.inp.buzz("L",.4,40)}
  show(){if(!this.ready())return;if(!this.on)this.open();else this.place();if(this.on)this.tell("PRESS THE LEFT STICK: I COME ANYWHERE",7)}      // the button on the camera stand
  ready(){try{this.r.open();return true}catch(e){return this.broke(e)}}
  broke(e){console.warn("camera",e.message);this.on=false;this.err=e.message;this.r.on=false;for(const k of"LR")this.free(k);this.G.msg("THE CAMERA BROKE","#ffd84a",3,"The game goes on");return false}      // a problem with the camera must never stop the game
  update(dt,T){const G=this.G,P=G.P,I=G.inp,S=P.S;if(G.world!==this.w||S!==this.S){this.w=G.world;this.S=S;for(const k of"LR")this.free(k);if(this.M||this.live)this.place()}
    const c=I.L.click>.5,t=this.ct||0;if(c){this.ct=t+dt;if(t<.6&&this.ct>=.6){this.did=1;this.toggle()}}else{if(t>0&&!this.did)this.open();this.ct=0;this.did=0}
    this.dots={};if(this.hot&&(this.ht-=dt)<=0){this.hot=null;this.dirty=1}if(this.say&&(this.st-=dt)<=0){this.say="";this.dirty=1}
    for(const k of"LR"){const h=P.h[k],q=G.hol&&G.hol.h[k];if(q)q.off=h.cam==="hold";if(h.cam==="hold"){if(I[k].grip<.4||!this.on){this.free(k);G.play("hand_metal_1",pos(this.M),.4)}T[k]=T["g"+k]=0;continue}
      if(h.cam&&I[k].trig<.4)h.cam=null;if(!this.on||!h.last||h.tab||q&&q.hold)continue;
      const d=norm(P.rot(I[k].d)),w=q&&G.hol.claw(q),tip=w?ads(w.a,w.d,w.L):ads(h.last,d,.13*S),l=this.loc(tip),a=this.loc(h.last),inr=Math.abs(l[0])<W/2+.02&&Math.abs(l[1])<H/2+.02,z=h.cz??-1;h.cz=l[2];
      let near=inr&&Math.abs(l[2])<.14||Math.abs(a[0])<W/2+.10&&Math.abs(a[1])<H/2+.10&&Math.abs(a[2])<.15;if(q)q.off=near;
      if(T["g"+k]>0&&near){for(const o of"LR")this.free(o);h.cam="hold";h.busy="cam";h.rel=mm(inv(this.axis(k)),this.M);T[k]=T["g"+k]=0;I_buzz(I,k,.5,40);G.play("hand_metal_2",pos(this.M),.4);continue}
      if(l[2]>.05)h.cy=1;if(inr&&l[2]<.015&&l[2]>-.2&&z>=.015&&h.cy){h.cy=0;this.press(l,k)}                // lift the finger before the next press counts
      const o=P.far(I[k].ap),ad=norm(P.rot(I[k].aim)),n=col(this.M,2),dn=dot(ad,n);let on=false;if(dn<-.08){const s=dot(sub(pos(this.M),o),n)/dn,x=ads(o,ad,s),m=this.loc(x);if(s>0&&s<3.2*S&&Math.abs(m[0])<W/2&&Math.abs(m[1])<H/2){on=true;this.dots[k]=ads(x,n,.004*S);if(T[k]>0)this.press(m,k)}}
      if(near||on){if(I[k].trig>.4)h.cam="press";T[k]=Math.min(T[k],0);if(near)T["g"+k]=Math.min(T["g"+k],0)}}}
  press(l,k){const x=l[0]+W/2,y=l[1]+H/2,n=Object.keys(BT).find(b=>{const r=BT[b];return x>r[0]-.003&&x<r[0]+r[2]+.003&&y>r[1]-.003&&y<r[1]+r[3]+.003});if(!n)return;this.hot=n;this.ht=.18;this.dirty=1;I_buzz(this.G.inp,k,.6,35);this.G.play("button",pos(this.M),.6);
    if(n==="rec")this.toggle();else if(n==="view"){this.view=(this.view+1)%3;this.sm=null;this.keep()}else if(n==="turn"){this.self=!this.self;this.sm=null;this.keep()}else if(n==="hide"){this.on=false;for(const o of"LR")this.free(o)}
    else if(this.r.on)this.tell("STOP THE FILM FIRST");else{this.fps=FPS[(FPS.indexOf(this.fps)+1)%FPS.length];this.keep()}}
  tell(s,t=4){this.say=s;this.st=t;this.dirty=1}
  // ---------- filming
  async toggle(){const G=this.G,r=this.r;if(this.wait||r.busy)return;if(r.on)return this.stop();if(!this.ok){this.tell("THIS BROWSER CAN NOT FILM",6);G.msg("NO FILMING HERE","#ffd84a",3,"This browser can not make videos");return}
    this.wait=1;try{if(!this.M)this.place();if(!this.ready())return;if(!this.used){this.used=true;this.keep()}if(await r.start(this.fps,G.snd)){this.acc=9;this.sm=null;this.now=0;this.err="";G.play("play_button",null,.7);G.inp.buzz("L",.8,90);if(!this.on)G.msg("FILMING","#ff4a38",1.6)}}catch(e){this.err=e.message;console.warn("film",e.message);this.tell("IT DID NOT START",6);G.msg("FILMING DID NOT START","#ffd84a",3,e.message)}finally{this.wait=0;this.dirty=1}}
  async stop(why=""){const G=this.G;if(!this.r.on||this.wait)return;this.wait=1;try{const f=await this.r.stop();if(f){this.last=f;this.save(f);if(why==="bad")console.warn("film stopped",this.r.err);this.tell("VIDEO SAVED",8);G.play("button",null,.8);G.inp.buzz("L",.8,90);if(G.st!=="off")G.msg("VIDEO SAVED","#7dff5a",4,(why==="full"?"10 minutes is the longest. ":"")+"Look in your Files app,\nin the folder Downloads")}}catch(e){this.err=e.message;console.warn("film",e.message);this.tell("NOTHING WAS SAVED",8);if(G.st!=="off")G.msg("NOTHING WAS SAVED","#ffd84a",4,e.message)}finally{this.wait=0;this.dirty=1}}
  save(f){const d=new Date(),n=v=>String(v).padStart(2,"0"),name=`MENKEY_${d.getFullYear()}-${n(d.getMonth()+1)}-${n(d.getDate())}_${n(d.getHours())}-${n(d.getMinutes())}-${n(d.getSeconds())}.mp4`,url=URL.createObjectURL(f.blob),mk=t=>Object.assign(document.createElement("a"),{href:url,download:name,textContent:t});
    const a=mk("");document.body.append(a);a.click();a.remove();this.films.push({name,url,f});while(this.films.length>5){const o=this.films.shift();URL.revokeObjectURL(o.url);if(o.a)o.a.remove()}const L=document.getElementById("films");if(L){const b=this.films[this.films.length-1].a=mk(`Save again: ${name} (${clock(f.sec)}, ${(f.blob.size/1e6).toFixed(0)} MB)`);L.append(b);L.className="some"}}      // saved right away. The list on the page is for when the browser said no
  // where the lens is and where it looks
  lens(d){const P=this.G.P,I=this.G.inp,S=P.S;let e,z,y,s=12,fov=68;if(this.view===2){e=P.head;z=norm(P.rot(I.head.z));y=norm(P.rot(I.head.y));const up=flat([0,0,1],z);if(len(up)>.35)y=norm(lerp(y,norm(up),.55));s=16;fov=76}
    else if(this.view===1){const a=this.G.byaw,f=[Math.sin(a),-Math.cos(a),0],t=add(P.head,[0,0,-.06*S]),w=add(ads(t,f,-1.75*S),[0,0,.50*S]),h=this.G.w.sweep(P.head,.12,sub(w,P.head));e=h?h.p:w;z=norm(sub(e,add(ads(t,f,.9*S),[0,0,.02*S])));y=[0,0,1];s=7;fov=66}
    else{const n=mul(col(this.M,2),this.self?1:-1);e=ads(pos(this.M),n,.02*S);z=mul(n,-1);y=col(this.M,1);s=this.held?9:40}
    const o=this.sm;if(o&&dist(o.e,e)<2.5*S){const k=1-Math.exp(-s*d);e=this.view===2?e:lerp(o.e,e,k);z=norm(lerp(o.z,z,k));y=norm(lerp(o.y,y,k))}this.sm={e,z,y};let x=cross(y,z);x=len(x)>.02?norm(x):[1,0,0];y=cross(z,x);return[new Float32Array(mm(persp(fov*Math.PI/180,this.r.w/this.r.h,.04,140),view(e,x,y,z))),e]}
  film(){try{this.film_()}catch(e){this.broke(e)}}
  film_(){const r=this.r,G=this.G,t=performance.now(),d=clamp((t-(this.now||t))/1000,0,.25);this.now=t;if(!this.live||G.st==="title"||G.st==="off"||!this.M||G.w!==this.w)return;
    if(r.on){const s=r.tick(d);if(s){this.stop(s);return}this.acc+=d;if(this.acc<1/this.fps-.004)return;const q=Math.min(this.acc,.1);this.acc=Math.min(this.acc-1/this.fps,1/this.fps);this.shoot(q);r.keep(Math.round(r.t*1e6))}
    else{this.pv+=d;const c=sub(pos(this.M),G.P.head);if(this.pv<1/15||dot(norm(c),mul(G.P.rot(G.inp.head.z),-1))<.3)return;this.shoot(this.pv);this.pv=0}}
  shoot(d){const g=this.G.g,[VP,e]=this.lens(Math.min(d,.1));g.film=true;try{this.r.shoot(VP,e)}finally{g.film=false}}
  // ---------- what you see of it
  scene(){const G=this.G,g=G.g,P=G.P,S=P.S,k=this.k;this.held=false;if(this.on)for(const h of"LR")if(P.h[h].cam==="hold"&&P.h[h].rel){this.M=ortho(mm(this.axis(h),P.h[h].rel));this.held=true}
    if(this.r.on&&Math.floor(this.r.t)!==this.sec){this.sec=Math.floor(this.r.t);this.dirty=1}g.v=1;
    if(this.r.on){const v=mul(P.rot(G.inp.head.z),-1),x=norm(cross(v,P.rot(G.inp.head.y))),y=cross(x,v),c=add(add(ads(P.head,v,S),mul(x,.34*S)),mul(y,.34*S)),w=.022*S;if(!this.red)this.red=g.canvas(64,64,a=>{a.fillStyle="#ff2a1c";a.beginPath();a.arc(32,32,27,0,7);a.fill()});g.quad(this.red,axes(mul(x,w),mul(y,w),mul(v,-1),add(c,add(mul(x,-w/2),mul(y,-w/2)))),.55+.45*Math.sin(this.r.t*5),{flat:1,top:1,late:1})}      // a small red light in the corner of your eye: it films
    if(this.on&&this.M){if(this.dirty||!this.ui){this.paint();this.dirty=0}if(!this.back)this.back=g.canvas(256,234,(a,w,h)=>{a.fillStyle="#15191d";a.fillRect(0,0,w,h);a.strokeStyle="#ff8a1e";a.lineWidth=6;a.strokeRect(3,3,w-6,h-6);a.fillStyle="#050607";a.beginPath();a.arc(w/2,h/2,58,0,7);a.fill();a.lineWidth=5;a.strokeStyle="#59646c";a.stroke();a.fillStyle="#123a55";a.beginPath();a.arc(w/2,h/2,34,0,7);a.fill();a.fillStyle="#9fd8ff";a.beginPath();a.arc(w/2-12,h/2-13,9,0,7);a.fill()});
      const M=this.M,X=col(M,0),Y=col(M,1),N=col(M,2),c=pos(M),D=-.018,q=(t,x,y,w,h,z,fl)=>{const o=ads(ads(ads(c,X,(x-W/2)*k),Y,(y-H/2+(fl?h:0))*k),N,z*k);g.quad(t,axes(mul(X,w*k),mul(Y,(fl?-h:h)*k),N,o),1,{flat:1})};q(this.back,0,0,W,H,D);q(this.ui,0,0,W,H,0);if(this.r.tex)q({t:this.r.tex},...PIC,.003,true);
      for(const[a,b]of[[ads(ads(c,X,-W/2*k),Y,-H/2*k),mul(Y,H*k)],[ads(ads(c,X,W/2*k),Y,-H/2*k),mul(Y,H*k)],[ads(ads(c,X,-W/2*k),Y,-H/2*k),mul(X,W*k)],[ads(ads(c,X,-W/2*k),Y,H/2*k),mul(X,W*k)]]){if(!this.edge)this.edge=g.canvas(8,8,(x,w,h)=>{x.fillStyle="#2a3036";x.fillRect(0,0,w,h)});g.quad(this.edge,axes(b,mul(N,D*k),X,a),1,{flat:1})}
      for(const h of"LR"){const p=this.dots[h];if(p)g.quad(G.dot||(G.dot=G.dotPic()),G.bill(p,.020*S),1,{flat:1,top:1,late:1})}}g.v=0}
  paint(){const r=this.r,on=r.on;this.ui=this.G.g.canvas(Math.round(W*Z),Math.round(H*Z),(x,w,h)=>{const R=(b,c,rad=22)=>{const[a,y,p,q]=BT[b];x.fillStyle=this.hot===b?"#ffd34d":c;x.beginPath();x.roundRect(a*Z,h-(y+q)*Z,p*Z,q*Z,rad);x.fill();return[(a+p/2)*Z,h-(y+q/2)*Z,p*Z]},T=(s,a,b,z,c,m,f=900)=>{x.fillStyle=c;x.font=F(z,f);while(m&&x.measureText(s).width>m&&z>12){z-=2;x.font=F(z,f)}x.fillText(s,a,b)};x.fillStyle="#101418";x.fillRect(0,0,w,h);x.strokeStyle=on?"#ff2a1c":"#ff8a1e";x.lineWidth=12;x.strokeRect(6,6,w-12,h-12);x.textBaseline="middle";
      x.textAlign="left";T(this.say||(on?"FILMING":"CAMERA"),40,48,36,this.say?"#ffd84a":on?"#ff5a48":"#fff",w*.55);x.textAlign="right";T(on?"● "+clock(r.t):"drag me with the hold button",w-40,48,on?38:25,on?"#ff5a48":"#9fb0ba",w*.42,on?900:700);x.fillStyle="#000";x.fillRect(PIC[0]*Z,h-(PIC[1]+PIC[3])*Z,PIC[2]*Z,PIC[3]*Z);x.textAlign="center";
      {const[a,b]=R("rec",on?"#3a1210":"#c4180c",34);if(on){x.fillStyle="#ff4a38";x.fillRect(a-38,b-66,76,76)}else{x.fillStyle="#fff";x.beginPath();x.arc(a,b-28,44,0,7);x.fill();x.fillStyle="#ff2a1c";x.beginPath();x.arc(a,b-28,33,0,7);x.fill()}T(on?"STOP":this.wait?"WAIT":"REC",a,b+66,44,"#fff")}
      for(const[b,t,s]of[["view","VIEW",VIEWS[this.view][0]],["fps","PICTURES / SECOND",String(this.fps)],["turn","TURN IT",this.view?"only for WHERE I PUT IT":this.self?"it looks at you":"it looks away"],["hide","HIDE",on?"it goes on filming":"left stick: back"]]){const[a,y,m]=R(b,b==="turn"&&this.view?"#1a2025":"#26313a"),h2=this.hot===b,big=b==="view"||b==="fps";T(t,a,y-(big?32:22),big?22:34,h2?"#12171a":big?"#9fb0ba":"#fff",m-30,big?700:900);T(s,a,y+(big?16:28),big?(b==="fps"?52:36):23,h2?"#12171a":big?"#fff":"#9fb0ba",m-26,big?900:700)}},this.ui)}
}
const I_buzz=(I,k,s,t)=>I.buzz(k,s,t);
