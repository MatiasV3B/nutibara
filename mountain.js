// The road up the hill west of the city: track, terrain, guard rails, look-out and police closures.
import * as T from 'three';
import {V3,clamp,lerp,hash,U,patch,groundMat,Kit,mergeGeometries} from './core.js';
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const HWD=4.7,RAIL=5.7,R=[-3450,-1030,-1330,870],G=10;
const PTS=[[-1130,-868],[-1260,-930],[-1400,-1010],[-1560,-960],[-1605,-820],[-1500,-700],[-1560,-575],[-1740,-600],[-1860,-720],[-2010,-790],[-2150,-680],[-2120,-500],[-2230,-360],[-2390,-290],[-2420,-120],[-2270,-10],[-2080,-60],[-1960,60],[-2040,220],[-2000,390],[-1840,445],[-1720,330],[-1580,250],[-1470,360],[-1380,500],[-1240,480],[-1130,412]];
const n2=(x,z)=>{const i=Math.floor(x),j=Math.floor(z),f=x-i,g=z-j,h=(a,b)=>hash(a*1.37+b*57.31+3.7),u=f*f*(3-2*f),v=g*g*(3-2*g);return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v)};
export class Mountain{
  constructor(W){this.W=W;const ex=W.C.ex.filter(e=>e[0]=='m').sort((a,b)=>a[3]-b[3]);this.ex=ex;const[A,B]=ex;const x0=W.b[0];
    const c=new T.CatmullRomCurve3([[A[2],A[3]],[x0,A[3]],...PTS,[x0,B[3]],[B[2],B[3]]].map(p=>V3(p[0],0,p[1])),false,'centripetal');const len=c.getLength(),n=Math.round(len/5);this.P=c.getSpacedPoints(n).map(p=>[p.x,p.z]);this.n=n+1;this.L=[0];for(let i=1;i<=n;i++)this.L.push(this.L[i-1]+Math.hypot(this.P[i][0]-this.P[i-1][0],this.P[i][1]-this.P[i-1][1]));this.len=this.L[n];
    // look-out terrace next to the highest part of the road
    const m=this.P.reduce((b,p,i)=>Math.hypot(p[0]+2398,p[1]+280)<Math.hypot(this.P[b][0]+2398,this.P[b][1]+280)?i:b,0);this.mi=m;this.look=[this.P[m][0]+15,this.P[m][1]+9,20];
    let y=this.P.map(p=>this.nat(p[0],p[1]));for(let k=0;k<260;k++)y=y.map((v,i)=>i&&i<n?(y[i-1]+v*2+y[i+1])/4:0);
    for(let i=1;i<=n;i++)y[i]=Math.min(y[i],y[i-1]+.5);for(let i=n-1;i>=0;i--)y[i]=Math.min(y[i],y[i+1]+.5);for(let k=0;k<12;k++)y=y.map((v,i)=>i&&i<n?(y[i-1]+v*2+y[i+1])/4:0);
    this.P.forEach((p,i)=>{if(p[0]>x0-30)y[i]=0});for(let k=0;k<4;k++)y=y.map((v,i)=>this.P[i][0]>x0-8?0:(y[i-1]+v*2+y[i+1])/4);this.Y=y;this.look[3]=y[m];
    this.grid=new Map();this.P.forEach((p,i)=>{const k=Math.floor(p[0]/50)+','+Math.floor(p[1]/50);(this.grid.get(k)||this.grid.set(k,[]).get(k)).push(i)})}
  in(x,z){return x<this.W.b[0]&&x>R[0]&&z>R[2]&&z<R[3]}
  // natural hillside: real elevation plus one rounded hill
  nat0(x,z){const w=clamp(1-((x+2540)/1180)**2-((z+230)/1000)**2,0,1),e=w*w*(3-2*w);return(this.W.base(x,z)+145*e+26*e*(n2(x/210,z/210)-.3)+9*e*n2(x/70+9,z/70))*ss(-1040,-1330,x)+.12}
  // the slope drops away in front of the terrace, so the whole city is in view
  nat(x,z){let h=this.nat0(x,z);const L=this.look;if(L?.[3]&&x>L[0]-8){const d=x-L[0]+8,s=Math.abs(z-L[1]-d*.12)/(46+d*1.05);if(s<1.25){const m=Math.max(L[3]-3-Math.max(0,d-26)*.3,.1);if(h>m)h=lerp(m,h,ss(.8,1.25,s))}}return h}
  near(x,z){const i=Math.floor(x/50),j=Math.floor(z/50);let b=-1,bd=1e9;for(let a=-1;a<2;a++)for(let c=-1;c<2;c++){const l=this.grid.get((i+a)+','+(j+c));if(l)for(const q of l){const p=this.P[q],d=(p[0]-x)**2+(p[1]-z)**2;if(d<bd){bd=d;b=q}}}if(b<0)return null;
    let o=null;for(const k of[b-1,b]){if(k<0||k>=this.n-1)continue;const A=this.P[k],B=this.P[k+1],dx=B[0]-A[0],dz=B[1]-A[1],t=clamp(((x-A[0])*dx+(z-A[1])*dz)/(dx*dx+dz*dz),0,1),d=Math.hypot(A[0]+dx*t-x,A[1]+dz*t-z);if(!o||d<o.d)o={d,y:lerp(this.Y[k],this.Y[k+1],t),i:k+t}}return o}
  dist(x,z){const q=this.near(x,z),l=Math.hypot(x-this.look[0],z-this.look[1])-this.look[2]+HWD;if(q&&q.d<=Math.max(l,HWD))return q;if(l<60)return{d:Math.max(0,l),y:this.look[3],i:this.mi};return q}
  roadD(x,z){const q=this.dist(x,z);return q?HWD-q.d:-12}
  height(x,z,mesh){const q=this.dist(x,z);if(!q)return this.nat(x,z);const y=q.y-(mesh?.42:0);if(q.d<(mesh?15:7.5))return y;return lerp(y,this.nat(x,z),ss(mesh?15:7.5,48,q.d))}
  build(){this.det=[];const W=this.W,S=W.scene,A=W.A.tex;
    const nx=(R[1]-R[0])/G,nz=(R[3]-R[2])/G,H=new Float32Array((nx+1)*(nz+1));for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)H[j*(nx+1)+i]=this.height(R[0]+i*G,R[2]+j*G,true);
    const mat=patch(new T.MeshStandardMaterial({map:A.t_leafy_grass,color:'#fff',roughness:1}),'mgrass',{fog:.7,chunks:{map_fragment:`float dd=length(vWP-cameraPosition);float a1=vn(vWP.xz*.013)*.6+vn(vWP.xz*.06)*.4;vec3 tg=texture2D(map,vMapUv).rgb*vec3(.5,.78,.3)*(.6+.6*a1);vec3 fo=mix(vec3(.05,.1,.03),vec3(.12,.18,.06),smoothstep(.3,.75,a1))*(.75+.5*vn(vWP.xz*.2));tg=mix(tg,vec3(.24,.16,.09)*(.7+.6*vn(vWP.xz*.5)),smoothstep(.62,.8,vn(vWP.xz*.045+7.))*.7);diffuseColor.rgb=mix(tg,fo,smoothstep(50.,220.,dd));`}});
    const C=44;for(let a=0;a<nx;a+=C)for(let b=0;b<nz;b+=C){const w=Math.min(C,nx-a),h=Math.min(C,nz-b),p=[],u=[],n=[],ix=[];for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){const I=a+i,J=b+j,x=R[0]+I*G,z=R[2]+J*G,q=(i,j)=>H[clamp(j,0,nz)*(nx+1)+clamp(i,0,nx)];p.push(x,q(I,J),z);u.push(x/3.4,z/3.4);const k=V3(q(I-1,J)-q(I+1,J),2*G,q(I,J-1)-q(I,J+1)).normalize();n.push(k.x,k.y,k.z)}for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*(w+1)+i;ix.push(k,k+w+1,k+1,k+1,k+w+1,k+w+2)}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);const m=new T.Mesh(g,mat);m.receiveShadow=true;m.matrixAutoUpdate=false;S.add(m)}
    // road, shoulders and lines, in pieces so off-screen ones are skipped
    const N=(i)=>{const a=this.P[Math.max(0,i-1)],b=this.P[Math.min(this.n-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return[-(b[1]-a[1])/l,(b[0]-a[0])/l]};this.N=N;
    const i0=this.P.findIndex(p=>p[0]<=W.b[0]+.5),i1=this.P.findLastIndex(p=>p[0]<=W.b[0]+.5);this.i0=i0;this.i1=i1;
    const strip=(cols,mt,f=()=>true,y0=0)=>{for(let s=i0;s<i1;s+=70){const p=[],u=[],ix=[],w=cols.length;for(let i=s;i<=Math.min(s+70,i1);i++){const[nx,nz]=N(i);for(const[o,y]of cols){const x=this.P[i][0]+nx*o,z=this.P[i][1]+nz*o;p.push(x,this.Y[i]+y+y0,z);u.push(x/4.2,z/4.2)}}for(let r=0;r<p.length/3/w-1;r++)if(f(s+r))for(let c=0;c<w-1;c++){const k=r*w+c;ix.push(k,k+1,k+w,k+1,k+w+1,k+w)}if(!ix.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(u,2));g.setIndex(ix);g.computeVertexNormals();const na=g.attributes.normal;if(na.getY(0)<0){const x=g.index.array;for(let q=0;q<x.length;q+=3){const t=x[q];x[q]=x[q+1];x[q+1]=t}g.computeVertexNormals()}const m=new T.Mesh(g,mt);m.receiveShadow=true;m.matrixAutoUpdate=false;S.add(m);this.det.push(m)}};
    strip([[-HWD,0],[0,.02],[HWD,0]],W.road);
    const earth=groundMat('earth',A.t_leafy_grass,A.n_leafy_grass,{color:'#a98f63',wetK:.3,extra:'diffuseColor.rgb*=.8+.5*big;'});earth.side=T.DoubleSide;
    strip([[-13,-.75],[-6.6,-.02],[-HWD,-.005]],earth);strip([[HWD,-.005],[6.6,-.02],[13,-.75]],earth);
    const ln=(c)=>patch(new T.MeshStandardMaterial({color:c,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,side:T.DoubleSide}),'mline',{chunks:{map_fragment:'diffuseColor.rgb*=.75+.3*vn(vWP.xz*2.);'}}),yl=ln('#e0a512'),wl=ln('#dcdcd6');
    strip([[-.2,.035],[-.07,.035]],yl);strip([[.07,.035],[.2,.035]],yl,i=>i%2==0);for(const s of[-1,1])strip([[s*4.28-.07,.03],[s*4.28+.07,.03]],wl);
    // terrace
    const[lx,lz,lr,ly]=this.look;const cg=new T.CircleGeometry(lr,56).rotateX(-Math.PI/2).translate(lx,ly-.03,lz),cu=cg.attributes.uv,cp=cg.attributes.position;for(let i=0;i<cu.count;i++)cu.setXY(i,cp.getX(i)/2.6,cp.getZ(i)/2.6);const tm=new T.Mesh(cg,groundMat('walk',A.t_square_concrete_pavers,A.n_square_concrete_pavers,{color:'#ece7de',wetK:.3}));tm.receiveShadow=true;S.add(tm);
    // guard rails: what you see is exactly what stops you
    const steel=patch(new T.MeshStandardMaterial({color:'#b4babd',metalness:.75,roughness:.42,side:T.DoubleSide}),'rail');let k=new Kit(),cnt=0;const flush=()=>{if(!cnt)return;const m=k.mesh({s:steel});m.traverse(o=>{o.castShadow=false;o.matrixAutoUpdate=false});S.add(m);this.det.push(m);k=new Kit();cnt=0};
    const rail=(a,b,nx,nz)=>{const l=Math.hypot(b[0]-a[0],b[2]-a[2]);if(l<.2)return;const ry=Math.atan2(-(b[2]-a[2]),b[0]-a[0]),rz=Math.atan2(b[1]-a[1],l),mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,mz=(a[2]+b[2])/2;for(const h of[.52,.72])k.box('s',l+.06,.13,.05,mx,my+h,mz,0,ry,rz);k.box('s',.1,.95,.12,a[0],a[1]+.3,a[2],0,ry,0);W.seg(a[0],a[2],b[0],b[2],nx,nz);if(++cnt>120)flush()};
    for(const s of[-1,1])for(let i=i0;i<i1;i++){const n1=N(i),n2_=N(i+1),a=[this.P[i][0]+n1[0]*RAIL*s,this.Y[i],this.P[i][1]+n1[1]*RAIL*s],b=[this.P[i+1][0]+n2_[0]*RAIL*s,this.Y[i+1],this.P[i+1][1]+n2_[1]*RAIL*s];if(Math.hypot((a[0]+b[0])/2-lx,(a[2]+b[2])/2-lz)<lr-.4)continue;rail(a,b,-n1[0]*s,-n1[1]*s)}
    for(let i=0;i<40;i++){const f=a=>[lx+Math.cos(a)*(lr-.5),ly,lz+Math.sin(a)*(lr-.5)],a=f(i/40*6.2832),b=f((i+1)/40*6.2832),q=this.near((a[0]+b[0])/2,(a[2]+b[2])/2);if(q&&q.d<RAIL-.2)continue;const mx=(a[0]+b[0])/2-lx,mz=(a[2]+b[2])/2-lz,l=Math.hypot(mx,mz);rail(a,b,-mx/l,-mz/l)}flush();
    // sign for the look-out and the hill road
    const sg=(t,s,x,z,y,yaw,w=4.6)=>{const c=document.createElement('canvas');c.width=1024;c.height=320;const g=c.getContext('2d');g.fillStyle='#0b5d3b';g.fillRect(0,0,1024,320);g.strokeStyle='#fff';g.lineWidth=10;g.strokeRect(14,14,996,292);g.fillStyle='#fff';g.textAlign='center';g.font='700 112px Arial';g.fillText(t,512,150,940);g.font='500 66px Arial';g.fillText(s,512,246,940);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=8;const m=new T.Mesh(new T.PlaneGeometry(w,w*.3125),patch(new T.MeshStandardMaterial({map:tx,roughness:.5,side:T.DoubleSide}),'msign'));m.position.set(x,y+3.4,z);m.rotation.y=yaw;S.add(m);const kk=new Kit();for(const o of[-1,1])kk.cyl('s',.06,.06,4.1,8,Math.cos(yaw)*o*w*.36-Math.sin(yaw)*.06,2.05,-Math.sin(yaw)*o*w*.36-Math.cos(yaw)*.06);const pm=kk.mesh({s:steel});pm.position.set(x,y,z);S.add(pm);for(const o of[-1,1])W.solid(x+Math.cos(yaw)*o*w*.36,z-Math.sin(yaw)*o*w*.36,.12,{pole:1})};
    this.ex.forEach((e,i)=>sg('Mirador del cerro',i?'Bajada y subida':'2,5 km',W.b[0]-6,e[3]-8.6,0,Math.PI/2));sg('Mirador','Medellín',lx-2,lz+lr-3,ly,Math.PI);
    this.police()}
  // closed streets: concrete, a police car across the road and two officers
  police(){const W=this.W;this.pol=[];for(const e of W.C.ex.filter(e=>e[0]=='p')){const[,,x,z,dx,dz]=e;const cx=x+dx*17,cz=z+dz*17,yaw=Math.atan2(-dx,-dz);this.pol.push({x:cx,z:cz,dx,dz,yaw});
      const tx=-dz,tz=dx;for(let i=-3;i<=3;i++)for(const p of W.propParts.barrier){const m=new T.Mesh(p.geo,p.mat);m.position.set(cx+tx*i*1.75,Math.abs(i)>2?.15:0,cz+tz*i*1.75);m.rotation.y=yaw;m.castShadow=m.receiveShadow=true;W.scene.add(m)}
      W.seg(cx+tx*6.2-dx*.45,cz+tz*6.2-dz*.45,cx-tx*6.2-dx*.45,cz-tz*6.2-dz*.45,-dx,-dz)}}
  // terrain and trees for the shared tree fields
  trees(){const o=[];let s=1;const r=()=>hash(s+=1.618);for(let i=0;i<26000&&o.length<3400;i++){const x=lerp(-3000,-1036,r()),z=lerp(R[2]+20,R[3]-20,r()),q=this.dist(x,z);if(q&&q.d<13)continue;if(!q&&r()<.72)continue;if(Math.hypot(x-this.look[0]-40,z-this.look[1]-22)<44)continue;if(n2(x/90,z/90)<.36)continue;o.push([x,z,r()<.5?0:r()<.5?1:2,.7+r()*.6,this.height(x,z,true)-.1])}return o}
  // two-way street joined to the city graph
  link(W){const[A,B]=this.ex,P=this.P.filter((p,i)=>i%2==0||i==this.n-1);const mk=(a,b,P)=>{const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const e={a,b,P,L,len:L[L.length-1],one:0,lanes:1,w:9.4,name:'Subida al cerro',cl:1,id:W.edges.length,mt:1};W.edges.push(e);W.nodes[a].out.push(e);W.nodes[b].inn.push(e);return e};const f=mk(A[1],B[1],P),r=mk(B[1],A[1],P.slice().reverse());f.rev=r;r.rev=f}
}
export{R as MR};
