// Every car, pole, tree and object collides with every other one. Impulses follow mass and contact point.
import * as T from 'three';
import {V3,clamp,lerp,rnd,hash,angDiff,U} from './core.js';
const GR=9.81,UP=V3(0,1,0),q0=new T.Quaternion(),q1=new T.Quaternion(),v0=V3(),v1=V3(),v2=V3(),M0=new T.Matrix4(),M1=new T.Matrix4(),ONE=V3(1,1,1);
export const iner=b=>b.m*((b.hl*2)**2+(b.hw*2)**2)/12*1.15;
const cor=o=>{const s=Math.sin(o.yaw),c=Math.cos(o.yaw),L=o.hl,W=o.hw;return[[L,W],[L,-W],[-L,-W],[-L,W]].map(([a,b])=>[o.x-s*a+c*b,o.z-c*a-s*b])};
// oriented boxes: normal points from b to a
export function sat(a,b){const dx=a.x-b.x,dz=a.z-b.z,rr=Math.hypot(a.hl,a.hw)+Math.hypot(b.hl,b.hw);if(dx*dx+dz*dz>rr*rr)return null;const A=cor(a),B=cor(b);let r=null;
  for(const y of[a.yaw,b.yaw])for(const[nx,nz]of[[-Math.sin(y),-Math.cos(y)],[Math.cos(y),-Math.sin(y)]]){let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9;for(const[x,z]of A){const p=x*nx+z*nz;a0=Math.min(a0,p);a1=Math.max(a1,p)}for(const[x,z]of B){const p=x*nx+z*nz;b0=Math.min(b0,p);b1=Math.max(b1,p)}const o=Math.min(a1-b0,b1-a0);if(o<=0)return null;if(!r||o<r.p){const s=dx*nx+dz*nz>0?1:-1;r={p:o,nx:nx*s,nz:nz*s}}}
  const ins=(p,o)=>{const x=p[0]-o.x,z=p[1]-o.z,s=Math.sin(o.yaw),c=Math.cos(o.yaw);return Math.abs(x*-s+z*-c)<=o.hl+.04&&Math.abs(x*c-z*s)<=o.hw+.04};let n=0,x=0,z=0;for(const p of A)if(ins(p,b)){x+=p[0];z+=p[1];n++}for(const p of B)if(ins(p,a)){x+=p[0];z+=p[1];n++}r.x=n?x/n:(a.x+b.x)/2;r.z=n?z/n:(a.z+b.z)/2;return r}

export class Phys{
  constructor(g){this.g=g;this.W=g.world;this.F=g.fleet;this.P=g.player;this.deb=[];this.falls=[];this.P.phys=this;this.W.logs=[];this.id=0}
  // impulse at a contact; b null means something that does not move
  imp(a,b,x,z,nx,nz,fr=.3,re=.16){const ia=1/a.m,ja=1/iner(a),ib=b?1/b.m:0,jb=b?1/iner(b):0;const ax=x-a.x,az=z-a.z,bx=b?x-b.x:0,bz=b?z-b.z:0;let ux=a.vx+a.w*az,uz=a.vz-a.w*ax;if(b){ux-=b.vx+b.w*bz;uz-=b.vz-b.w*bx}const vn=ux*nx+uz*nz;if(vn>=0)return 0;if(a===this.P&&vn>-1.5){const v=Math.abs(-ux*nz+uz*nx);if(v>3&&v>(a.scr?.v||0))a.scr={x,z,v}}
    const ra=az*nx-ax*nz,rb=bz*nx-bx*nz,e=-vn>1.5?re:0,j=-(1+e)*vn/(ia+ib+ra*ra*ja+rb*rb*jb),tx=-nz,tz=nx,vt=ux*tx+uz*tz,sa=az*tx-ax*tz,sb=bz*tx-bx*tz,jt=clamp(-vt/(ia+ib+sa*sa*ja+sb*sb*jb),-fr*j,fr*j),X=nx*j+tx*jt,Z=nz*j+tz*jt;
    a.vx+=X*ia;a.vz+=Z*ia;a.w=clamp(a.w+(az*X-ax*Z)*ja,-7,7);if(b){b.vx-=X*ib;b.vz-=Z*ib;b.w=clamp(b.w-(bz*X-bx*Z)*jb,-7,7)}
    this.shove(a,X*ia,Z*ia,-vn,x,z,!!b);if(b)this.shove(b,-X*ib,-Z*ib,-vn,x,z,true);const k=a===this.P||b===this.P;if(k){if(Math.abs(vt)>3&&Math.abs(vt)>(this.P.scr?.v||0))this.P.scr={x,z,v:Math.abs(vt)};if(-vn>1){this.P.hit=Math.max(this.P.hit,-vn);this.P.ev.push(['hit',-vn,x,z,b?1:0])}}else if(-vn>2)this.g.crashFx?.(x,z,-vn);return-vn}
  // what a car body does when it is shoved: rock on its springs and, if it had a driver, stop following the lane
  shove(c,dx,dz,vn,x,z,car){const s=Math.sin(c.yaw),k=Math.cos(c.yaw),f=dx*-s+dz*-k,r=dx*k-dz*s;this.g.dmg?.hit(c,dx,dz,vn,x,z,car);if(c===this.P){c.vr+=clamp(r*.05,-.9,.9);c.vp+=clamp(f*.035,-.6,.6);return}
    c.vrl=(c.vrl||0)+clamp(r*.16,-2.4,2.4);c.vpt=(c.vpt||0)+clamp(-f*.07,-1.2,1.2);if(vn>1.5)c.dmg=(c.dmg||0)+vn;const d=Math.hypot(dx,dz);
    if(c.rival){c.v=Math.max(0,c.v+f);c.slide=clamp((c.slide||0)+r*.35,-4,4);return}if(!(c.crash>0)&&(d>.9||vn>3)){c.crash=c.parkedCar?1e9:2.2+Math.min(vn*.3,4);c.spin0=1}}
  free(c){return c===this.P||c.crash>0||c.rival}
  // two cars; whoever is lighter gives way more
  pair(a,b){const o=sat(a,b);if(!o)return false;const fa=this.free(a),fb=this.free(b),P=this.P;if(a===P&&P.alt>1.25||b===P&&P.alt>1.25)return false;
    if(!fa&&!fb){ // two drivers in their lanes: the one with the other ahead waits
      const h=(p,q)=>(q.x-p.x)*-Math.sin(p.yaw)+(q.z-p.z)*-Math.cos(p.yaw),y=h(a,b)>h(b,a)?a:b;y.v=0;y.hold=.5;const s=y===a?1:-1;y.x+=o.nx*s*Math.min(o.p,.12);y.z+=o.nz*s*Math.min(o.p,.12);return true}
    this.imp(a,b,o.x,o.z,o.nx,o.nz,.35,.15);const t=1/a.m+1/b.m,k=Math.max(0,o.p-.01)*.9/t;a.x+=o.nx*k/a.m;a.z+=o.nz*k/a.m;b.x-=o.nx*k/b.m;b.z-=o.nz*k/b.m;return true}
  // walls, poles, trees and loose objects against one moving car
  env(b){const W=this.W,S=Math.sin(b.yaw),C=Math.cos(b.yaw),r=b.hw,n=b.hl>2.8?3:b.hl>1.4?2:1;if(b===this.P&&b.alt>1.35)return;
    for(let i=0;i<=n;i++){const o=n?lerp(b.hl-r,-(b.hl-r),i/n):0,cx=b.x-S*o,cz=b.z-C*o;let q=null;W.near(W.segs,cx,cz,s=>{const dx=s.bx-s.ax,dz=s.bz-s.az,l2=dx*dx+dz*dz,t=((cx-s.ax)*dx+(cz-s.az)*dz)/l2,u=clamp(t,0,1),px=s.ax+dx*u,pz=s.az+dz*u,ex=cx-px,ez=cz-pz,sd=ex*s.nx+ez*s.nz,d=Math.hypot(ex,ez);if(t>=0&&t<=1){if(sd<r&&sd>-1.3){const p=r-sd;if(!q||p<q.p)q={p,px,pz,nx:s.nx,nz:s.nz}}}else if(d<r&&d>.001&&sd>-.2){const p=r-d;if(!q||p<q.p)q={p,px,pz,nx:ex/d,nz:ez/d}}});
      if(q){b.x+=q.nx*q.p*.85;b.z+=q.nz*q.p*.85;this.imp(b,null,q.px,q.pz,q.nx,q.nz,.28,.12);this.touch=true}}
for(const L of[b.hl,-b.hl])for(const R of[b.hw,-b.hw]){const cx=b.x-S*L+C*R,cz=b.z-C*L-S*R;let q=null;W.near(W.segs,cx,cz,s=>{const dx=s.bx-s.ax,dz=s.bz-s.az,t=((cx-s.ax)*dx+(cz-s.az)*dz)/(dx*dx+dz*dz);if(t<0||t>1)return;const sd=(cx-s.ax)*s.nx+(cz-s.az)*s.nz;if(sd<.04&&sd>-1){const p=.04-sd;if(!q||p<q.p)q={p,nx:s.nx,nz:s.nz}}});if(q){b.x+=q.nx*q.p;b.z+=q.nz*q.p;this.imp(b,null,cx,cz,q.nx,q.nz,.25,.1);this.touch=true}}
        if(!this.free(b))return;W.near(W.solids,b.x,b.z,s=>{if(s.off||s.r<=0)return;if(s.car){this.wake(s,b);return}const dx=s.x-b.x,dz=s.z-b.z,l=dx*-S+dz*-C,w=dx*C-dz*S,ql=clamp(l,-b.hl,b.hl),qw=clamp(w,-b.hw,b.hw);let el=l-ql,ew=w-qw,d=Math.hypot(el,ew);if(d>=s.r)return;let nl,nw,p;if(d>1e-4){nl=-el/d;nw=-ew/d;p=s.r-d}else{const x=b.hl-Math.abs(l),z=b.hw-Math.abs(w);if(x<z){nl=-Math.sign(l)||1;nw=0;p=x+s.r}else{nl=0;nw=-Math.sign(w)||1;p=z+s.r}}
      const nx=nl*-S+nw*C,nz=nl*-C-nw*S,ax=s.x-b.x,az=s.z-b.z,vn=-((b.vx+b.w*az)*nx+(b.vz-b.w*ax)*nz),pw=vn*Math.sqrt(b.m/1950);
      if(s.prop&&!s.hard){if(vn>.35)this.knock(s,b,nx,nz,vn);return}
      if(vn>.8&&pw>(s.brk??1e9)){this.fell(s,-nx,-nz,vn);this.imp(b,{x:s.x,z:s.z,yaw:0,vx:0,vz:0,w:0,m:s.fall.tree?s.brk*s.brk*13+60:s.brk*45+60,hl:1,hw:1,ghost:1},s.x+nx*s.r,s.z+nz*s.r,nx,nz,.15,.02);return}
      b.x+=nx*p*.9;b.z+=nz*p*.9;this.imp(b,null,s.x+nx*s.r,s.z+nz*s.r,nx,nz,.2,.1);if(vn>2&&s.fall)this.shake(s,vn);this.touch=true})}
  // nobody ends a frame inside a building: go back to the last free spot and lose the speed into the wall
  inside(c,m=.12){const S=Math.sin(c.yaw),C=Math.cos(c.yaw),W=this.W;for(const l of[c.hl-m,0,-c.hl+m])for(const r of[c.hw-m,-c.hw+m])if(W.built(c.x-S*l+C*r,c.z-C*l-S*r))return true;return false}
  guard(c){if(!this.inside(c)){c.ok??=[0,0,0];c.ok[0]=c.x;c.ok[1]=c.z;c.ok[2]=c.yaw;return}if(!c.ok){if(c!==this.P)c.gone=1;return}const dx=c.x-c.ok[0],dz=c.z-c.ok[1],l=Math.hypot(dx,dz)||1,v=(c.vx*dx+c.vz*dz)/l;c.x=c.ok[0];c.z=c.ok[1];c.yaw=c.ok[2];if(v>0){c.vx-=dx/l*v*1.15;c.vz-=dz/l*v*1.15}c.w*=-.2;if(!this.free(c)){c.v*=.3;c.bad=(c.bad||0)+1;if(c.bad>40)c.gone=1}}
  // a parked car becomes a normal body the moment something reaches it
  wake(s,b){const t=this.F.types[s.car.k];if(!sat(b,{x:s.x,z:s.z,yaw:s.a,hl:s.hl,hw:s.hw}))return;s.off=true;s.car.off=true;this.W.dirty(s.car);this.F.cars.push({id:++this.id,k:s.car.k,t,x:s.x,z:s.z,yaw:s.a,vx:0,vz:0,w:0,v:0,hl:t.hl,hw:t.hw,m:t.m,col:s.car.c,spin:0,crash:1e9,parkedCar:1,src:s,lean:0,brake:0,e:null,s:0,next:1})}
  // free cars roll forward easily and scrub sideways
  slide(c,dt){const S=-Math.sin(c.yaw),C=-Math.cos(c.yaw);let f=c.vx*S+c.vz*C,r=c.vx*-C+c.vz*S;const g=GR*(1-.3*U.uWet.value),spd=Math.hypot(f,r),off=this.W.roadD(c.x,c.z)<-.5?1.6:1;const df=(c.parkedCar?5.2:3.2)*off*dt,dr=.78*g*off*dt;f=Math.sign(f)*Math.max(0,Math.abs(f)-df);r=Math.sign(r)*Math.max(0,Math.abs(r)-dr*(c.t.moto?.7:1));c.w=Math.sign(c.w)*Math.max(0,Math.abs(c.w)-(spd>3?1.7:4.5)*dt);c.vx=S*f-C*r;c.vz=C*f+S*r;c.x+=c.vx*dt;c.z+=c.vz*dt;c.yaw+=c.w*dt;c.spin+=(c.parkedCar?0:f)*dt/c.t.r;c.v=0;c.brake=c.parkedCar?0:1}
  step(dt){const P=this.P,F=this.F,L=F.extra?.length?[P,...F.cars,...F.extra]:[P,...F.cars];this.touch=false;
    for(let k=0;k<3;k++){for(let i=0;i<L.length;i++){const a=L[i];for(let j=i+1;j<L.length;j++){const b=L[j],dx=a.x-b.x,dz=a.z-b.z,r=a.hl+b.hl+1;if(dx*dx+dz*dz<r*r){if(a.still>1&&b.still>1)continue;this.pair(a,b)}}}
      for(const c of L)if(!(c.still>1))this.env(c)}
    for(const c of L)if(!(c.still>1))this.guard(c)
    for(const c of L){if(c===P)continue;c.still=c.crash>0&&Math.hypot(c.vx,c.vz)<.05&&Math.abs(c.w)<.05?(c.still||0)+dt:0;c.vrl=(c.vrl||0)+(-(c.rl||0)*70-(c.vrl||0)*7)*dt;c.rl=(c.rl||0)+c.vrl*dt;c.vpt=(c.vpt||0)+(-(c.pt||0)*80-(c.vpt||0)*8)*dt;c.pt=(c.pt||0)+c.vpt*dt}
    this.debris(dt);this.falling(dt);this.logs(dt)}

  // ---------- loose objects: small rigid boxes that tumble, slide and settle ----------
  knock(s,b,nx,nz,vn){const it=s.prop;for(const o of it.sols||[s])o.off=true;it.off=true;this.W.dirty(it);const m=s.mass||10,k=b.m/(b.m+m);const f=vn*m/(b.m+m);b.vx+=nx*f;b.vz+=nz*f;if(b===this.P)b.ev.push(['prop',vn,s.x,s.z,it.kind,m]);
    this.spawn(it,s,-nx*vn*k*1.12+(rnd()-.5)*vn*.12,-nz*vn*k*1.12+(rnd()-.5)*vn*.12,Math.min(5.5,vn*.13*k+rnd()*vn*.07),m,vn)}
  spawn(it,s,vx,vz,vy,m,vn){let g=it.mesh;if(!g){g=new T.Group();for(const p of it.field.levels[0].parts){let o;if(p.tint&&it.c){o=new T.InstancedMesh(p.geo,p.mat,1);o.setMatrixAt(0,new T.Matrix4());o.instanceColor=new T.InstancedBufferAttribute(new Float32Array(it.c.toArray()),3);o.frustumCulled=false}else o=new T.Mesh(p.geo,p.mat);o.castShadow=true;g.add(o)}it.m.decompose(g.position,g.quaternion,g.scale);this.g.scene.add(g)}
    const bb=g.userData.bb??=(()=>{const b=new T.Box3();g.children.length?g.children.forEach(o=>{o.geometry.boundingBox||o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox)}):b.copy(g.geometry.boundingBox);return b})();const sc=g.scale.x,c=bb.getCenter(V3()).multiplyScalar(sc),e=bb.getSize(V3()).multiplyScalar(sc/2);e.set(Math.max(e.x,.06),Math.max(e.y,.06),Math.max(e.z,.06));
    const p=c.clone().applyQuaternion(g.quaternion).add(g.position),I=(e.x*e.x+e.y*e.y+e.z*e.z)*.42;const arm=clamp(p.y-this.W.height(p.x,p.z)-.45,-.4,1.4);
    const d={g,c,e,p,q:g.quaternion.clone(),v:V3(vx,vy,vz),w:V3(-vz,0,vx).multiplyScalar(-arm*.55/Math.max(I*3,.12)).clampLength(0,11).add(V3(rnd()-.5,rnd()-.5,rnd()-.5).multiplyScalar(Math.min(vn*.35,5))),I,m,it,s,sl:0,age:0};this.deb.push(d);if(this.deb.length>150)this.drop(this.deb[0]);return d}
  drop(d){this.deb.splice(this.deb.indexOf(d),1);this.g.scene.remove(d.g);if(d.it.field){d.it.off=false;for(const o of d.it.sols||[d.s])o.off=false;this.W.dirty(d.it)}}
  debris(dt){const W=this.W,P=this.P;for(const d of this.deb.slice()){d.age+=dt;const far=Math.hypot(d.p.x-P.x,d.p.z-P.z);if(far>170&&d.age>15){this.drop(d);continue}
      // cars kick what is lying on the road
      if(d.p.y-W.height(d.p.x,d.p.z)<1.3)for(const c of[P,...this.F.cars]){const x=d.p.x-c.x,z=d.p.z-c.z;if(x*x+z*z>16)continue;const S=Math.sin(c.yaw),C=Math.cos(c.yaw),l=x*-S-z*C,r=x*C-z*S,L=c.hl+.25,B=c.hw+.2;if(Math.abs(l)>L||Math.abs(r)>B)continue;const v=Math.hypot(c.vx,c.vz);if(v<.4&&c!==P)continue;const a=L-Math.abs(l)<B-Math.abs(r);const n=a?[-S*Math.sign(l),-C*Math.sign(l)]:[C*Math.sign(r),-S*Math.sign(r)],pn=a?L-Math.abs(l):B-Math.abs(r);const rel=(d.v.x-c.vx)*n[0]+(d.v.z-c.vz)*n[1];d.p.x+=n[0]*Math.min(pn,.3);d.p.z+=n[1]*Math.min(pn,.3);if(rel<0){const j=-1.2*rel*c.m/(c.m+d.m);d.v.x+=n[0]*j;d.v.z+=n[1]*j;d.v.y+=Math.min(j*.12,2);d.w.add(v0.set(-n[1]*j,(rnd()-.5)*j,n[0]*j).multiplyScalar(-.35));const f=-rel*d.m/(c.m+d.m);c.vx-=n[0]*f;c.vz-=n[1]*f;if(j>3)this.g.crashFx?.(d.p.x,d.p.z,j*.5,true)}d.sl=0}
      if(d.sl>.6)continue;const n=2,h=dt/n;for(let k=0;k<n;k++){d.v.y-=GR*h;d.p.addScaledVector(d.v,h);const a=d.w.length();if(a>1e-4){d.q.premultiply(q0.setFromAxisAngle(v0.copy(d.w).divideScalar(a),a*h));d.q.normalize()}
        const gy=W.height(d.p.x,d.p.z);let hit=0,deep=0;for(let i=0;i<8;i++){v0.set(i&1?d.e.x:-d.e.x,i&2?d.e.y:-d.e.y,i&4?d.e.z:-d.e.z).applyQuaternion(d.q);const y=d.p.y+v0.y-gy;if(y>0)continue;hit++;deep=Math.min(deep,y);v1.crossVectors(d.w,v0).add(d.v);if(v1.y<0){const j=-(1+(v1.y<-1.6?.26:0))*v1.y/(1+(v0.x*v0.x+v0.z*v0.z)/d.I)*.5;const t=Math.hypot(v1.x,v1.z);d.v.y+=j;v2.set(0,j,0);if(t>.01){const f=Math.min(.55*j,t*.4);v2.x=-v1.x/t*f;v2.z=-v1.z/t*f;d.v.x+=v2.x;d.v.z+=v2.z}d.w.addScaledVector(v0.cross(v2),1/d.I);if(-v1.y>2.4&&!(d.snd>0)){d.snd=.25;this.g.thud?.(d.p.x,d.p.z,Math.min(3,-v1.y*.5),d.it.kind,d.m)}}}
        if(hit){d.p.y-=deep*.6;const f=Math.exp(-h*(hit>3?4.5:1.6));d.w.multiplyScalar(f)}
        W.near(W.segs,d.p.x,d.p.z,s=>{const dx=s.bx-s.ax,dz=s.bz-s.az,t=((d.p.x-s.ax)*dx+(d.p.z-s.az)*dz)/(dx*dx+dz*dz);if(t<0||t>1)return;const sd=(d.p.x-s.ax)*s.nx+(d.p.z-s.az)*s.nz;if(sd<.35&&sd>-1){d.p.x+=s.nx*(.35-sd);d.p.z+=s.nz*(.35-sd);const v=d.v.x*s.nx+d.v.z*s.nz;if(v<0){d.v.x-=s.nx*v*1.35;d.v.z-=s.nz*v*1.35}}})}
      d.snd-=dt;d.sl=d.v.length()<.22&&d.w.length()<.4?d.sl+dt:0;d.g.quaternion.copy(d.q);d.g.position.copy(d.c).applyQuaternion(d.q).negate().add(d.p)}}

  // ---------- trees, lamp posts and traffic lights: snap at the base and fall over ----------
  shake(s,v){if((s.sh||0)>performance.now())return;s.sh=performance.now()+700;this.g.leaves?.(s.x,s.z,s.fall.h*.6,Math.min(16,v*2|0),s.fall.tree)}
  fell(s,dx,dz,vn){if(s.off)return;const f=s.fall,it=f.it;s.off=true;it.off=true;this.W.dirty(it);const F=it.field,g=[];const add=(p,sh)=>{const m=new T.InstancedMesh(p.geo,p.mat,1);if(p.tint&&it.c){m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(it.c.toArray()),3)}m.castShadow=!!(sh||p.cast);m.receiveShadow=true;m.frustumCulled=false;if(p.dep)m.customDepthMaterial=p.dep;this.g.scene.add(m);g.push(m)};F.levels[0].parts.forEach(p=>add(p));if(f.tree)F.levels[1]?.parts.forEach(p=>add(p,true));
    // lean on a façade if there is one in the way
    let mx=f.tree?1.43:1.52;for(let d=1.2;d<f.h;d+=.6){let w=false;this.W.near(this.W.segs,s.x+dx*d,s.z+dz*d,q=>{const ex=q.bx-q.ax,ez=q.bz-q.az,t=((s.x+dx*d-q.ax)*ex+(s.z+dz*d-q.az)*ez)/(ex*ex+ez*ez),sd=(s.x+dx*d-q.ax)*q.nx+(s.z+dz*d-q.az)*q.nz;if(t>0&&t<1&&Math.abs(sd)<.4&&!q.low)w=true});if(w){mx=Math.min(mx,Math.asin(clamp(d/f.h,.1,1)));break}}
    const o={s,it,g,dx,dz,bx:0,bz:0,h:f.h,th:.02,w:clamp(vn*.55/f.h,.3,2.4),mx,tree:f.tree,age:0,y:it.m.elements[13],bn:0,kick:clamp(vn*.012,0,.45)};this.falls.push(o);f.off?.(true);this.g.snapFx?.(s.x,s.z,vn,f);this.pose(o);
    if(this.falls.length>16){const k=this.falls.find(q=>Math.hypot(q.s.x-this.P.x,q.s.z-this.P.z)>60)||this.falls[0];this.restore(k)}}
  pose(o){q0.setFromAxisAngle(v0.set(o.dz,0,-o.dx),o.th);const e=o.it.m.elements;M1.compose(v1.set(o.s.x+o.bx+o.dx*o.kick*Math.min(1,o.th),o.y+(o.th>.3?.1*Math.sin(o.th):0),o.s.z+o.bz+o.dz*o.kick*Math.min(1,o.th)),q0,ONE);M0.copy(o.it.m).setPosition(0,0,0);M1.multiply(M0);for(const m of o.g){m.setMatrixAt(0,M1);m.instanceMatrix.needsUpdate=true}}
  restore(o){this.falls.splice(this.falls.indexOf(o),1);o.g.forEach(m=>{this.g.scene.remove(m);m.dispose()});o.it.off=false;o.s.off=false;o.s.fall.off?.(false);this.W.dirty(o.it);this.W.logs=this.W.logs.filter(l=>l.o!==o)}
  falling(dt){for(const o of this.falls.slice()){o.age+=dt;const d=Math.hypot(o.s.x-this.P.x,o.s.z-this.P.z);if(d>170&&o.age>20){this.restore(o);continue}if(d<4&&!(o.done&&o.mx>1.2)){const P=this.P,S=Math.sin(P.yaw),C=Math.cos(P.yaw),x=o.s.x+o.bx-P.x,z=o.s.z+o.bz-P.z,l=x*-S-z*C,r=x*C-z*S,R=o.s.r;if(Math.abs(l)<P.hl+R&&Math.abs(r)<P.hw+R){const a=P.hl+R-Math.abs(l),b=P.hw+R-Math.abs(r),n=a<b+.6?[-S*Math.sign(l),-C*Math.sign(l)]:[C*Math.sign(r),-S*Math.sign(r)],q=a<b+.6?a:b;o.bx+=n[0]*q;o.bz+=n[1]*q;const k=Math.exp(-dt*(o.tree?1.6:.8));P.vx*=k;P.vz*=k;this.pose(o)}}if(o.done)continue;o.w+=(1.45*GR/o.h*Math.sin(o.th)-(o.tree?.25:.05)*o.w*Math.abs(o.w))*dt;o.th+=o.w*dt;
      if(o.th>=o.mx){o.th=o.mx;if(!o.bn){this.g.landFx?.(o,o.w*o.h);if(o.mx>1.2){const l=o.h*(o.tree?.62:.95);this.W.logs.push({o,ax:o.s.x+o.bx,az:o.s.z+o.bz,dx:o.dx,dz:o.dz,l,r:o.tree?.3:.13,tree:o.tree})}}o.bn++;o.w*=-(o.tree?.2:.16);if(Math.abs(o.w)<.07||o.bn>5)o.done=1}this.pose(o)}}
  // driving through a fallen crown scrapes and slows the car
  logs(dt){const P=this.P;for(const l of this.W.logs)if(l.tree&&P.v>2){const t=(P.x-l.ax)*l.dx+(P.z-l.az)*l.dz,s=Math.abs((P.x-l.ax)*l.dz-(P.z-l.az)*l.dx);if(t>l.o.h*.35&&t<l.o.h&&s<2.6){const k=Math.exp(-dt*1.1);P.vx*=k;P.vz*=k;if(rnd()<dt*14)this.g.leaves?.(P.x,P.z,1.2,2,true)}}}
  reset(){this.deb.slice().forEach(d=>this.drop(d));this.falls.slice().forEach(o=>this.restore(o))}
}
