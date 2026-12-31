// Headset and controllers -> plain numbers. The game is VR only.
import{add,mul,ads,norm,flat,clamp}from"./m.js";
const V=(m,i)=>[m[i],-m[i+2],m[i+1]];                                                // headset: y up  ->  game: z up
const hand=()=>({on:false,p:[0,0,0],d:[0,-1,0],u:[0,0,1],aim:[0,-1,0],ap:[0,0,0],trig:0,grip:0,sq:0,a:0,b:0,sx:0,sy:0,click:0,src:null});
export class Input{
  constructor(){this.head={p:[0,0,0],x:[-1,0,0],y:[0,0,1],z:[0,1,0]};this.L=hand();this.R=hand();this.eyes=[]}
  xr(frame,ref,ses){const vp=frame.getViewerPose(ref);this.eyes=[];if(vp&&vp.views.length&&isFinite(vp.transform.matrix[12])){const m=vp.transform.matrix;this.head={p:V(m,12),x:V(m,0),y:V(m,4),z:V(m,8)};for(const v of vp.views){const e=v.transform.matrix;this.eyes.push({v,p:V(e,12),x:V(e,0),y:V(e,4),z:V(e,8),P:v.projectionMatrix})}}
    this.L.on=this.R.on=false;for(const s of ses.inputSources){if(s.handedness!=="left"&&s.handedness!=="right")continue;const h=s.handedness==="left"?this.L:this.R,sg=s.handedness==="left"?-1:1,a=frame.getPose(s.targetRaySpace,ref),g=s.gripSpace?frame.getPose(s.gripSpace,ref):a;if(!a||!g)continue;const A=a.transform.matrix,G=g.transform.matrix,d=mul(V(A,8),-1),up=V(A,4),out=mul(V(A,0),sg);h.on=true;h.src=s;h.aim=d;h.ap=V(A,12);h.d=norm(ads(d,up,-.18));h.u=norm(flat(add(mul(up,.8),mul(out,.6)),h.d));h.p=ads(V(G,12),h.d,.045);
      const b=s.gamepad?s.gamepad.buttons:[],x=s.gamepad?s.gamepad.axes:[],v=i=>b[i]?Math.max(b[i].value||0,b[i].pressed?1:0):0;h.trig=v(0);h.grip=clamp(v(1)*1.8);h.sq=clamp(h.grip*2);h.click=v(3);h.a=v(4);h.b=v(5);h.sx=x[2]??x[0]??0;h.sy=x[3]??x[1]??0}}
  buzz(k,s,ms){const h=this[k],g=h.src&&h.src.gamepad;try{const a=g&&(g.hapticActuators&&g.hapticActuators[0]||g.vibrationActuator);if(a&&a.pulse)a.pulse(clamp(s),ms)}catch(e){}}
}
