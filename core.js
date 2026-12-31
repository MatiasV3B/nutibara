// Shared pieces: loaders, uniforms, material patching, instanced fields.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

export const V3=(x,y,z)=>new T.Vector3(x,y,z);
export const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
export const rnd=(s=>()=>((s=Math.imul(s^s>>>15,1|s)+0x6D2B79F5|0),((s^s>>>14)>>>0)/4294967296))(12345);
export const hash=n=>{const s=Math.sin(n*127.1)*43758.5453;return s-Math.floor(s)};
export const angDiff=(a,b)=>{let d=(a-b)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d};

// one uniform object shared by every patched material
export const U={uLamp:{value:null},uNight:{value:0},uWet:{value:0},uTime:{value:0},uB0:{value:new T.Vector2()},uBS:{value:new T.Vector2(1,1)},uSunD:{value:V3(0,1,0)},uSunC:{value:new T.Color()},uFogTop:{value:new T.Color()},uRain:{value:0}};
export const env={csm:null,mats:new Set()};

const NOISE=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
const HEAD=`varying vec3 vWP;uniform sampler2D uLamp;uniform float uNight,uWet,uTime,uRain;uniform vec2 uB0,uBS;uniform vec3 uSunD,uSunC,uFogTop;
${NOISE}
vec3 lampLight(vec3 p){vec2 q=(p.xz-uB0)/uBS;float l=texture2D(uLamp,q).r;return vec3(1.,.72,.4)*l*(1.-smoothstep(4.5,11.,p.y))*uNight*5.;}
`;
// kind must be unique per variation; hooks replace shader chunks
export function patch(mat,kind='std',hooks={}){
  if(mat.userData.patched)return mat;mat.userData.patched=true;env.mats.add(mat);
  const lit=mat.isMeshStandardMaterial;
  if(lit&&env.csm)env.csm.setupMaterial(mat);
  const base=mat.onBeforeCompile;
  mat.onBeforeCompile=(s,r)=>{
    base.call(mat,s,r);Object.assign(s.uniforms,U,hooks.uniforms||{});
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWP;'+(hooks.vhead||''))
      .replace('#include <begin_vertex>','#include <begin_vertex>\n'+(hooks.vert||''))
      .replace('#include <project_vertex>',`#include <project_vertex>
{vec4 wp_=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp_=instanceMatrix*wp_;
#endif
vWP=(modelMatrix*wp_).xyz;}`);
    let f=s.fragmentShader.replace('#include <common>','#include <common>\n'+HEAD+(hooks.fhead||''));
    for(const k in hooks.chunks||{})f=f.replace(`#include <${k}>`,hooks.chunks[k]);
    if(lit)f=f.replace('#include <opaque_fragment>',`outgoingLight+=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),.35)*lampLight(vWP)*${(hooks.lamp??1).toFixed(2)};${hooks.end||''}\n#include <opaque_fragment>`);
    f=f.replace('#include <fog_fragment>',`#ifdef USE_FOG
{vec3 dv=vWP-cameraPosition;float d_=length(dv);dv/=d_;float ff=1.-exp(-pow(d_*fogDensity*${(hooks.fog??1).toFixed(2)},1.35));ff*=mix(1.,.55,smoothstep(0.,.35,dv.y));
vec3 fc=mix(fogColor,uSunC,pow(max(dot(dv,uSunD),0.),5.)*.65);gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,clamp(ff,0.,1.));}
#endif`);
    s.fragmentShader=f};
  mat.customProgramCacheKey=()=>kind+(env.csm&&lit?'c':'');
  return mat}

// Textured ground: world-space tiling, normal map holds roughness in blue
export function groundMat(kind,map,nmap,{color='#fff',ns=1,rough=1,extra='',wetK=1}={}){
  const m=new T.MeshStandardMaterial({map,normalMap:nmap,color,roughness:rough,metalness:0});m.normalScale.set(ns,ns);
  return patch(m,'gr_'+kind,{chunks:{
    map_fragment:`vec4 tx=texture2D(map,vMapUv);vec4 tx2=texture2D(map,vMapUv*.231+.37);diffuseColor.rgb*=mix(tx.rgb,tx.rgb*tx2.rgb*2.1,.45);
float big=vn(vWP.xz*.045)*.6+vn(vWP.xz*.21)*.4;float pud=0.;${extra}`,
    roughnessmap_fragment:`float roughnessFactor=roughness*texture2D(normalMap,vNormalMapUv).b;
float wet_=uWet*(.55+.45*smoothstep(.3,.62,big));diffuseColor.rgb*=mix(1.,.5,wet_);roughnessFactor=mix(roughnessFactor,.34,wet_*${wetK.toFixed(2)});
pud=uWet*${wetK<1?'0.':'1.'}*smoothstep(.56,.66,big);roughnessFactor=mix(roughnessFactor,.03,pud);diffuseColor.rgb*=mix(1.,.6,pud);`,
    normal_fragment_maps:`{vec3 mapN=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;mapN.xy*=normalScale*(1.-pud)*(1.-.5*uWet);
#ifdef USE_RIPPLE
#endif
if(uRain>0.){vec2 rp=vWP.xz*3.;vec2 ip=floor(rp),fp=fract(rp)-.5;float h=h21(ip);float t=fract(uTime*(1.2+h)+h*7.);float r=length(fp-(.3*(vec2(h,h21(ip+7.))-.5)));mapN.xy+=normalize(fp+.001)*sin((r-t*.45)*50.)*exp(-abs(r-t*.45)*26.)*(1.-t)*.55*uRain*(.25+pud);}
mapN.z=sqrt(max(0.,1.-dot(mapN.xy,mapN.xy)));normal=normalize(tbn*mapN);}`}})}

// ---------- loading with real progress ----------
let done=0,total=0;const cb=[];export const onProgress=f=>cb.push(f);
const tick=(n,l)=>{done+=n;cb.forEach(f=>f(done/Math.max(total,1),l))};
// models, textures and map data travel in a few pack files; pack.json says where each one is
let idx=null;const packs={};
async function pull(url,size){const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);const rd=r.body?.getReader();if(!rd){const b=new Uint8Array(await r.arrayBuffer());tick(size);return b}const o=new Uint8Array(size);let k=0;for(;;){const{done:d,value}=await rd.read();if(d)break;o.set(value,k);k+=value.length;tick(value.length)}return o}
async function grab(name,size,label){idx??=fetch('pack.json').then(r=>r.json()).then(j=>{total=j.sizes.reduce((a,b)=>a+b);return j});const j=await idx,[p,o,n]=j.files[name];const u=await(packs[p]??=pull(`pack${p}.bin`,j.sizes[p]));if(label)cb.forEach(f=>f(done/total,label));return u.buffer.slice(o,o+n)}
const gl=new GLTFLoader();gl.setMeshoptDecoder(MeshoptDecoder);
gl.register(p=>{p.textureLoader=new T.TextureLoader(p.options.manager);return{name:'plainTextures'}}); // <img> decoding works in every sandbox
export const loadGLB=async(u,s,l)=>gl.parseAsync(await grab(u,s,l),'');
export const loadJSON=async(u,s,l)=>JSON.parse(new TextDecoder().decode(await grab(u,s,l)));
export const loadBin=grab;
export async function loadImg(u,s,l){const b=await grab(u,s,l);const i=new Image();i.src=URL.createObjectURL(new Blob([b],{type:u.endsWith('png')?'image/png':u.endsWith('webp')?'image/webp':'image/jpeg'}));await i.decode();return i}
export async function loadTex(u,s,l,{srgb=true,repeat=true,aniso=8}={}){const i=await loadImg(u,s,l);const t=new T.Texture(i);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=aniso;t.needsUpdate=true;return t}

// ---------- instanced field with distance levels ----------
// items: {x,z,m:Matrix4,c?:Color}; levels: [{max,parts:[{geo,mat,cast,receive,shadowOnly}]}]
export class Field{
  constructor(scene,items,levels,{cell=50,cap=0,step=6}={}){this.items=items;this.levels=levels;this.cell=cell;this.step=step;this.grid=new Map();this.last=V3(1e9,0,0);this.scene=scene;this.scale=1;
    items.forEach((it,i)=>{it.field=this;const k=this.key(it.x,it.z);(this.grid.get(k)||this.grid.set(k,[]).get(k)).push(i)});
    const hasC=items.some(i=>i.c);
    for(const L of levels){const n=Math.min(items.length,L.cap||cap||items.length);L.n=n;L.meshes=L.parts.map(p=>{const m=new T.InstancedMesh(p.geo,p.mat,n);m.frustumCulled=false;m.matrixAutoUpdate=false;m.castShadow=!!p.cast;m.receiveShadow=p.receive!==false;m.count=0;if(hasC&&p.tint){m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(n*3),3)}if(p.order)m.renderOrder=p.order;if(p.dep)m.customDepthMaterial=p.dep;m.onBeforeShadow=()=>{m._n=m.count;m.count=Math.min(m.count,L.near??m.count)};m.onAfterShadow=()=>{m.count=m._n};scene.add(m);return m})}}
  key(x,z){return Math.floor(x/this.cell)+','+Math.floor(z/this.cell)}
  update(p,force){if(!force&&Math.hypot(p.x-this.last.x,p.z-this.last.z)<this.step)return false;this.last.copy(p);const V=this.view||1e9;
    const far=k=>Math.min(this.levels[k].max*this.scale,V),K=this.levels.length,R=far(K-1),c=this.cell,n=this.levels.map(()=>0),B=this.levels.map((_,k)=>this.bk?.[k]||[]);this.bk=B;B.forEach(b=>b.length=0);
    const mx=this.levels.map((l,k)=>far(k)**2),mn=this.levels.map(l=>((l.min||0)*this.scale)**2);
    for(let i=Math.floor((p.x-R)/c);i<=Math.floor((p.x+R)/c);i++)for(let j=Math.floor((p.z-R)/c);j<=Math.floor((p.z+R)/c);j++){const l=this.grid.get(i+','+j);if(!l)continue;
      for(const q of l){const it=this.items[q];if(it.off)continue;const d=(it.x-p.x)**2+(it.z-p.z)**2;for(let k=0;k<K;k++)if(d<mx[k]&&d>=mn[k])B[k].push(it),it.d=d}}
    // when there are more than fit, the nearest ones win: nothing solid is ever left undrawn next to the car
    for(let k=0;k<K;k++){const b=B[k],L=this.levels[k];if(b.length>L.n)b.sort((a,c)=>a.d-c.d);const N=n[k]=Math.min(b.length,L.n);{let j=0;const S=(this.shade||60)**2;for(let i=0;i<N;i++)if(b[i].d<S){if(i!==j){const t=b[i];b[i]=b[j];b[j]=t}j++}L.near=j}for(const m of L.meshes){const A=m.instanceMatrix.array,C=m.instanceColor?.array;for(let i=0;i<N;i++){A.set(b[i].m.elements,i*16);if(C&&b[i].c){const c=b[i].c;C[i*3]=c.r;C[i*3+1]=c.g;C[i*3+2]=c.b}}}}
    this.levels.forEach((L,k)=>L.meshes.forEach(m=>{m.count=n[k];m.visible=n[k]>0;m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,n[k]*16);m.instanceMatrix.needsUpdate=true;if(m.instanceColor){m.instanceColor.needsUpdate=true}}));return true}
}
export const M4=(x,y,z,ry=0,s=1,sy=s)=>new T.Matrix4().compose(V3(x,y,z),new T.Quaternion().setFromAxisAngle(V3(0,1,0),ry),V3(s,sy,s));

export const ghost=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
// small geometry builder used for hand-made models: merges boxes/cylinders/etc by material name
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export class Kit{constructor(){this.g={}}
  add(mat,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){geo=geo.index?geo.toNonIndexed():geo.clone();geo.applyMatrix4(new T.Matrix4().compose(V3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz)),V3(sx,sy,sz)));for(const k of Object.keys(geo.attributes))if(!['position','normal','uv'].includes(k))geo.deleteAttribute(k);(this.g[mat]??=[]).push(geo);return this}
  box(m,w,h,d,...r){return this.add(m,new T.BoxGeometry(w,h,d),...r)}
  cyl(m,a,b,h,n,...r){return this.add(m,new T.CylinderGeometry(a,b,h,n),...r)}
  parts(mats,opt={}){return Object.keys(this.g).map(k=>({name:k,geo:mergeGeometries(this.g[k]),mat:mats[k],cast:true,...opt[k]}))}
  mesh(mats){const o=new T.Group();for(const p of this.parts(mats)){const m=new T.Mesh(p.geo,p.mat);m.castShadow=m.receiveShadow=true;m.name=p.name;o.add(m)}return o}}
export {mergeGeometries};
