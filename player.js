// Car physics: tyre-slip bicycle model + walls, props, traffic and jumps.
import {clamp,lerp,rnd,angDiff,U} from './core.js';
const M=1950,I=3300,LA=1.45,LB=1.44,HL=2.38,HW=.96;
export class Player{
  constructor(W,F){this.W=W;this.F=F;this.x=0;this.z=0;this.y=0;this.yaw=0;this.vx=this.vz=this.vy=this.w=0;this.steer=0;this.pitch=this.roll=0;this.sp=this.sr=this.vp=this.vr=0;this.ax=this.ay=0;this.spin=[0,0,0,0];this.air=0;this.slip=0;this.hit=0;this.ev=[];this.odo=0;this.hl=HL;this.hw=HW;this.m=M;this.alt=0}
  place(x,z,yaw){this.ok=null;Object.assign(this,{x,z,yaw,vx:0,vz:0,vy:0,w:0,steer:0,pitch:0,roll:0,air:0,sp:0,sr:0,vp:0,vr:0,ax:0,ay:0,beta:0,slip:0,fwd:0,y:this.W.height(x,z)})}
  get v(){return Math.hypot(this.vx,this.vz)}
  step(dt,inp){const n=4,h=dt/n;this.hit=0;for(let i=0;i<n;i++){this.sub(h,inp);this.phys?.env(this)}
    const f=this.vx*-Math.sin(this.yaw)+this.vz*-Math.cos(this.yaw);this.fwd=f;for(let i=0;i<4;i++)this.spin[i]+=(inp.hb&&i>1?0:f)*dt/.353;this.odo+=Math.abs(f)*dt;
    // springy body roll and pitch
    const tp=clamp(this.ax*.0042,-.045,.05),tr=clamp(this.ay*.0058,-.06,.06);this.vp+=((tp-this.sp)*95-this.vp*11)*dt;this.vr+=((tr-this.sr)*95-this.vr*11)*dt;this.sp+=this.vp*dt;this.sr+=this.vr*dt}
  sub(dt,inp){const W=this.W,s=Math.sin(this.yaw),c=Math.cos(this.yaw),fx=-s,fz=-c,rx=c,rz=-s;let vf=this.vx*fx+this.vz*fz,vr=this.vx*rx+this.vz*rz;const v=Math.abs(vf);
    const beta=v>4?Math.atan2(vr,v):0;let mx=.6/(1+Math.pow(v/14,1.35));let tg=inp.steer*mx;if(v>6)tg+=clamp(beta*.75,-.4,.4)*(vf>0?1:0);const rate=(Math.abs(inp.steer)>.05?2.6:3.8);this.steer+=clamp(tg-this.steer,-rate*dt,rate*dt);
    const d=W.roadD(this.x,this.z);let mu=(d>-.3?1.27:d>-3.3?1.12:.78)*(1-.24*U.uWet.value);const off=d<-3.3;
    const air=this.air>0;if(air){this.w*=Math.exp(-dt*.5);this.ax=this.ay=0}
    else{const g=9.81,Nf=M*g*.49,Nr=M*g*.51;let Fx=0;if(inp.gas>0)Fx+=inp.gas*Math.min(8.2,175/Math.max(v,1))*M*(vf<59?1:0);
      if(inp.brake>0){if(vf>.6)Fx-=inp.brake*mu*9.2*M;else Fx-=inp.brake*(vf>-9?4.2:0)*M}
      else if(!inp.gas)Fx-=Math.sign(vf)*Math.min(v/dt/8,1.3)*M;
      Fx-=vf*v*.62+Math.sign(vf)*Math.min(v,1)*(off?1500:150)+(off?vf*70:0);
      const cv=(a,N,m)=>-m*N*Math.sin(1.5*Math.atan(8.5*a));const sg=vf>=0?1:-1,vv=Math.max(v,2.2);
      let af=Math.atan2(vr-this.w*LA,vv)-this.steer*sg,ar=Math.atan2(vr+this.w*LB,vv);
      const use=clamp(Math.abs(Fx)/(mu*M*g),0,.92),el=Math.sqrt(1-use*use*.55);let Ff=cv(af,Nf,mu*el),Fr=cv(ar,Nr,mu*1.11*el*(inp.hb?.36:1)*(inp.gas>.8&&Math.abs(ar)>.12?.86:1));
      if(inp.hb&&v>.5)Fx-=Math.sign(vf)*mu*Nr*.62;
      const lim=mu*M*g*1.02;Fx=clamp(Fx,-lim,lim);
      const cs=Math.cos(this.steer),sn=Math.sin(this.steer);const Fl=Fx-Ff*sn*sg,Fy=Ff*cs+Fr;
      vf+=Fl/M*dt;vr+=Fy/M*dt;this.w+=(-LA*Ff*cs+LB*Fr)/I*dt;
      const k=clamp(1-v/5.5,0,1);if(k>0){const e=1-Math.exp(-dt*14*k);this.w=lerp(this.w,-vf*Math.tan(this.steer)/2.89,e);vr=lerp(vr,0,e)}
      if(!inp.gas&&!inp.brake&&v<.12){vf=0;vr*=.8;this.w*=.8}
      this.w*=Math.exp(-dt*.55);this.vx=fx*vf+rx*vr;this.vz=fz*vf+rz*vr;
      const q=1-Math.exp(-dt*9);this.ax=lerp(this.ax,Fl/M,q);this.ay=lerp(this.ay,Fy/M,q);this.slip=Math.max(Math.abs(ar)*Math.min(1,v/5),inp.hb?clamp(v/9,0,.5):0,inp.brake>.8&&v>5?.16:0)}
    this.beta=beta;this.x+=this.vx*dt;this.z+=this.vz*dt;this.yaw+=this.w*dt;
    // ground under each axle
    const S=Math.sin(this.yaw),C=Math.cos(this.yaw),H=(a,b)=>W.height(this.x-S*a+C*b,this.z-C*a-S*b);const a=H(1.5,-.8),b=H(1.5,.8),e=H(-1.4,-.8),f=H(-1.4,.8);const hf=(a+b)/2,hr=(e+f)/2,hg=Math.max((hf+hr)/2,W.height(this.x,this.z)-.1),pt=Math.atan2(hf-hr,2.9),rl=Math.atan2(a+e-b-f,3.2);
    const ramp=W.ramps.length&&hg>.2&&this.x>W.b[0];if(this.air<=0&&this.x<W.b[0]&&Math.abs(pt)<.5){const g=9.81*Math.sin(pt)*dt;this.vx-=-S*g;this.vz-=-C*g}this.vy-=13*dt;const ny=this.y+this.vy*dt;
    if(ny<=hg+.015||(!ramp&&this.air<=0&&this.y-hg<.45)){if(this.air>.12){this.ev.push(['land',this.air,-this.vy]);this.vp-=1.2*clamp(-this.vy/6,0,1)}this.air=0;if(ramp){this.y=hg;this.vy=Math.max(0,Math.tan(pt)*vf)}else{this.y=lerp(this.y,hg,1-Math.exp(-dt*26));this.vy=0}const k=1-Math.exp(-dt*22);this.pitch=lerp(this.pitch,pt,k);this.roll=lerp(this.roll,-rl,k);this.vpitch=0}
    else{if(this.air<=0)this.vpitch=0;this.air+=dt;this.y=ny;this.pitch=lerp(this.pitch,Math.atan2(this.vy,Math.max(8,v))*.55,1-Math.exp(-dt*1.6));this.roll*=Math.exp(-dt*2)}
    this.alt=this.y-hg}
}
