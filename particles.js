// Smoke, fire, glass, chips, leaves and sparks. Points for soft things, short lines for sparks.
import * as T from 'three';
import {clamp,lerp,rnd,U} from './core.js';
const K={smoke:0,fire:1,leaf:2,chip:3};
export class Particles{
  constructor(scene,W){this.W=W;const N=this.N=3200,S=this.S=1100;this.p=[...Array(N)].map(()=>({l:0,m:1}));this.i=0;this.s=[...Array(S)].map(()=>({l:0,m:1}));this.j=0;
    const g=this.g=new T.BufferGeometry();for(const[k,n]of[['position',3],['aA',4],['aC',3]])g.setAttribute(k,new T.BufferAttribute(new Float32Array(N*n),n).setUsage(T.DynamicDrawUsage));
    this.mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{H:{value:900},amb:{value:1}},vertexShader:'attribute vec4 aA;attribute vec3 aC;varying vec4 a;varying vec3 c;uniform float H;void main(){a=aA;c=aC;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(aA.x*H/max(-p.z,.3),aA.z>1.5?90.:900.);a.y*=aA.z<1.5?smoothstep(.4,2.2,-p.z):1.;}',
      fragmentShader:`varying vec4 a;varying vec3 c;uniform float amb;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 q=gl_PointCoord-.5;float r=length(q),an=a.w;vec2 z=vec2(q.x*cos(an)-q.y*sin(an),q.x*sin(an)+q.y*cos(an));
if(a.z<.5){float k=n(z*4.5+an*7.)*.6+n(z*10.+an*3.)*.4;float e=smoothstep(.5,.12,r+(k-.5)*.34)*a.y;vec3 col=c*(.62+.55*k-.35*q.y)*amb;gl_FragColor=vec4(col*e,e);}
else if(a.z<1.5){float k=n(z*5.+an*9.);float e=smoothstep(.5,.06,r+(k-.5)*.42)*a.y;gl_FragColor=vec4(c*e*(.6+k),e*.22);}
else if(a.z<2.5){if(abs(z.y)>.5*(.25-z.x*z.x)*2.2)discard;gl_FragColor=vec4(c*amb,1.);}
else{float w=fract(an*3.7);if(abs(z.y)>.12+.3*w-z.x*(w-.5)||abs(z.x)>.46)discard;float gl=pow(abs(sin(an*2.3)),18.);gl_FragColor=vec4((c+gl*1.6)*amb,1.)*a.y;}}`});
    this.pts=new T.Points(g,this.mat);this.pts.frustumCulled=false;this.pts.renderOrder=5;scene.add(this.pts);
    const l=this.lg=new T.BufferGeometry();l.setAttribute('position',new T.BufferAttribute(new Float32Array(S*6),3).setUsage(T.DynamicDrawUsage));l.setAttribute('a',new T.BufferAttribute(new Float32Array(S*2),1).setUsage(T.DynamicDrawUsage));this.ln=new T.LineSegments(l,new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float v;void main(){gl_FragColor=vec4(mix(vec3(5.,.9,.12),vec3(14.,9.,4.),v)*v,v);}'}));this.ln.frustumCulled=false;this.ln.renderOrder=6;scene.add(this.ln)}
  add(k,x,y,z,s,a,life,c,vx=0,vy=0,vz=0,o={}){Object.assign(this.p[this.i++%this.N],{k,l:life,m:life,x,y,z,vx,vy,vz,s,a,c,r:rnd()*40,sp:0,gr:1.6,rise:0,rest:0,in:0,...o})}
  smoke(x,y,z,s,a,life,g=.92,vx=0,vy=0,vz=0,o){const j=.9;this.add(0,x,y,z,s,a,life,typeof g=='number'?[g,g,g]:g,vx+(rnd()-.5)*j,vy+.4+rnd()*.5,vz+(rnd()-.5)*j,{sp:(rnd()-.5)*1.4,...o})}
  fire(x,y,z,s,life=.55,vx=0,vy=0,vz=0){this.add(1,x+(rnd()-.5)*s*.5,y,z+(rnd()-.5)*s*.5,s*(.7+rnd()*.6),.9,life*(.6+rnd()*.7),null,vx+(rnd()-.5)*.7,vy+1.3+rnd()*1.6,vz+(rnd()-.5)*.7,{sp:(rnd()-.5)*5})}
  chip(x,y,z,c,s,f,vx=0,vy=0,vz=0,n=1){for(let i=0;i<n;i++){const a=rnd()*6.283,v=f*(.25+rnd()*.9);this.add(3,x+(rnd()-.5)*.4,y+(rnd()-.5)*.4,z+(rnd()-.5)*.4,s*(.4+rnd()*1.1),1,3.5+rnd()*5,c,vx+Math.cos(a)*v,vy+rnd()*f*.85+.6,vz+Math.sin(a)*v,{sp:(rnd()-.5)*28})}}
  leaf(x,y,z){this.add(2,x,y,z,.11+rnd()*.09,1,2.4+rnd()*2,[lerp(.1,.3,rnd()),lerp(.18,.28,rnd()),.05],(rnd()-.5)*1.6,-1.1-rnd(),(rnd()-.5)*1.6,{sp:3})}
  spark(x,y,z,n,f,vx=0,vy=0,vz=0){for(let i=0;i<n;i++){const a=rnd()*6.283,v=f*(.2+rnd());Object.assign(this.s[this.j++%this.S],{l:.35+rnd()*.75,m:.9,x,y,z,vx:vx+Math.cos(a)*v,vy:vy+rnd()*f*.8,vz:vz+Math.sin(a)*v})}}
  update(dt){const W=this.W,P=this.g.attributes.position.array,A=this.g.attributes.aA.array,C=this.g.attributes.aC.array;this.mat.uniforms.amb.value=lerp(.95,.16,clamp(U.uNight.value,0,1));let n=0;
    for(const p of this.p){if(p.l<=0)continue;p.l-=dt;const f=Math.max(0,p.l/p.m);p.r+=p.sp*dt;let s=p.s,a=p.a,c=p.c;
      if(p.k==0){const d=Math.exp(-dt*1.5);p.vx=p.vx*d+dt*.35;p.vz*=d;p.vy=p.vy*Math.exp(-dt*.7)+p.rise*dt;s*=1+p.gr*(1-f);a*=f*Math.min(1,(1-f)*(p.in||9))}
      else if(p.k==1){s*=.5+1.1*Math.sin(Math.min(1,(1-f)*1.25)*2.4);a*=Math.min(1,f*2.2);const h=f;c=[7*h+.8,3.2*h*h+.08,.8*h*h*h];p.vy+=dt*2}
      else if(p.k==2){p.vx+=Math.sin(p.l*5+p.r)*dt*3;if(p.y<W.height(p.x,p.z)+.05){p.vx=p.vy=p.vz=p.sp=0}}
      else{if(!p.rest){p.vy-=11*dt;const g=W.height(p.x,p.z)+.025;if(p.y<g&&p.vy<0){p.y=g;if(p.vy>-1){p.rest=1;p.vx=p.vy=p.vz=p.sp=0}else{p.vy*=-.32;p.vx*=.55;p.vz*=.55;p.sp*=.5}}}a=Math.min(1,f*5)}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;P[n*3]=p.x;P[n*3+1]=p.y;P[n*3+2]=p.z;A[n*4]=s;A[n*4+1]=a;A[n*4+2]=p.k;A[n*4+3]=p.r;C[n*3]=c[0];C[n*3+1]=c[1];C[n*3+2]=c[2];n++}
    this.g.setDrawRange(0,n);for(const k in this.g.attributes)this.g.attributes[k].needsUpdate=true;
    const L=this.lg.attributes.position.array,V=this.lg.attributes.a.array;let m=0;for(const p of this.s){if(p.l<=0)continue;p.l-=dt;p.vy-=9.8*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const g=W.height(p.x,p.z)+.02;if(p.y<g){p.y=g;p.vy*=-.42;p.vx*=.7;p.vz*=.7}const t=.032,f=clamp(p.l/p.m,0,1);L.set([p.x,p.y,p.z,p.x-p.vx*t,p.y-p.vy*t,p.z-p.vz*t],m*6);V[m*2]=f;V[m*2+1]=f*.15;m++}
    this.lg.setDrawRange(0,m*2);this.lg.attributes.position.needsUpdate=this.lg.attributes.a.needsUpdate=true}
}
