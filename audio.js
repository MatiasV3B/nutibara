// Recorded sounds under free licences (see Créditos), radio stations and street voices.
import {clamp,rnd} from './core.js';
export const RADIO=[
 {name:'Cumbia 70',sub:'Tropical',tr:[['CumbiaNoFrillsFaster','No Frills Cumbia'],['NotanicoMerengue','Notanico Merengue'],['NoFrillsSalsa','No Frills Salsa']]},
 {name:'Parche FM',sub:'Electrónica latina',tr:[['ElectroCabello','Electro Cabello'],['LatinIndustries','Latin Industries'],['Hackbeat','Hackbeat']]},
 {name:'Tinto y Bossa',sub:'Bossa nova',tr:[['BossaAntigua','Bossa Antigua'],['SambaIsobel','Samba Isobel']]},
 {name:'La Loma',sub:'Reggae y buena vibra',tr:[['Montego','Montego'],['PeppyPepe','Peppy Pepe']]}];
export class Sound{
  constructor(){this.on=true;this.B={};this.ear={x:0,z:0,yaw:0};this.st=-1;this.tk=RADIO.map(()=>0);this.L={}}
  start(){if(this.c){this.c.resume();return}const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=this.c=new C();this.m=c.createGain();this.m.gain.value=this.on?.9:0;const cp=c.createDynamicsCompressor();cp.threshold.value=-14;cp.ratio.value=5;this.m.connect(cp).connect(c.destination);
    this.fxB=c.createGain();this.fxB.connect(this.m);this.rb=c.createGain();this.rb.gain.value=0;this.rf=c.createBiquadFilter();this.rf.type='lowpass';this.rf.frequency.value=16000;this.rb.connect(this.rf).connect(this.m);
    // quiet gear whine: electric cars have no engine note to record
    this.wh=[[1,.5],[2.01,.3],[5.7,.08]].map(([k,a])=>{const o=c.createOscillator(),g=c.createGain();o.type='sine';g.gain.value=0;o.connect(g).connect(this.m);o.start();return{o,g,k,a}});this.load()}
  async load(){try{const j=await(this.pj??=fetch('pack.json').then(r=>r.json()));this.ix=j.snd;this.raw=await fetch('snd.bin').then(r=>r.arrayBuffer());
      const L=['skid','rain','rainin','wind','city','crowd','siren','birds','horn','engine','fire','scrape'];for(const k of L){const b=await this.buf(k);if(!b)continue;const s=this.c.createBufferSource(),g=this.c.createGain(),f=this.c.createBiquadFilter(),p=this.c.createStereoPanner();f.type='lowpass';f.frequency.value=18000;s.buffer=b;s.loop=true;g.gain.value=0;s.connect(f).connect(g).connect(p).connect(this.fxB);s.start(0,rnd()*b.duration*.8);this.L[k]={s,g,f,p}}
      for(const k of Object.keys(this.ix))if(!k.startsWith('v_')&&!this.B[k])await this.buf(k);this.ready=true}catch(e){console.warn('sonido',e)}}
  buf(k){return this.B[k]??=(async()=>{const e=this.ix?.[k];if(!e)return null;try{return this.B['='+k]=await this.c.decodeAudioData(this.raw.slice(e[0],e[0]+e[1]))}catch{return null}})()}
  toggle(v){this.on=v;if(this.m)this.m.gain.setTargetAtTime(v?.9:0,this.c.currentTime,.05)}
  // one shot; x,z place it in the street
  play(k,{v=1,r=1,x,z,range=9,lp,when=0}={}){const b=this.B['='+k];if(!this.c||!b)return null;const c=this.c,s=c.createBufferSource(),g=c.createGain(),p=c.createStereoPanner();let a=v;if(x!==undefined){const[d,pan]=this.at(x,z);a*=range/(range+Math.max(0,d-3));if(a<.012)return null;p.pan.value=pan;if(d>25)lp=Math.min(lp||2e4,9000-d*40)}s.buffer=b;s.playbackRate.value=r;g.gain.value=a;let n=s;if(lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=Math.max(500,lp);n.connect(f);n=f}n.connect(g).connect(p).connect(this.fxB);s.start(c.currentTime+when);return s}
  at(x,z){const e=this.ear,dx=x-e.x,dz=z-e.z,d=Math.hypot(dx,dz)||.01;return[d,clamp((dx*Math.cos(e.yaw)-dz*Math.sin(e.yaw))/d*Math.min(1,d/4)*.8,-.8,.8)]}
  pick(a){return a[Math.floor(rnd()*a.length)]}
  update(s){this.ear={x:s.x,z:s.z,yaw:s.yaw};if(!this.c)return;const t=this.c.currentTime,S=(p,v,k=.08)=>p.setTargetAtTime(v,t,k),v=Math.abs(s.v),L=this.L;const f=58+v*17,l=.2+.8*s.load,k=clamp(v/7,0,1);for(const w of this.wh){S(w.o.frequency,f*w.k);S(w.g.gain,.022*w.a*l*k)}
    if(Object.keys(L).length<12)return;const inn=s.inn?.45:1;S(L.wind.g.gain,(clamp((v-5)/42,0,1)**1.4*.75+(s.air?.2:0))*inn);S(L.wind.s.playbackRate,.8+v*.012);S(L.wind.f.frequency,900+v*130);
    const sk=s.air?0:clamp((s.slip-.15)*3,0,1)*clamp(v/7,0,1)*(1-.65*s.wet);S(L.skid.g.gain,s.off?0:sk*.42,.05);S(L.skid.s.playbackRate,.82+v*.007+sk*.12);S(L.rain.g.gain,s.rain*.5*inn);S(L.rainin.g.gain,s.rain*(s.inn?.55:.14));
    S(L.city.g.gain,(s.hill?.05:.3)*inn*(1-.4*s.rain),.8);S(L.birds.g.gain,(s.night||s.rain>.3?0:s.hill?.35:.1)*inn,.8);S(L.crowd.g.gain,clamp(s.crowd||0,0,1)*.16*inn,.6);
    // nearest passing car, and the police at a closed street
    const e=s.near;if(e){const[d,p]=this.at(e.x,e.z);S(L.engine.g.gain,clamp(1-d/34,0,1)**2*.3*inn);S(L.engine.s.playbackRate,(e.moto?1.5:.75)+Math.min(1,(e.v||0)/16)*.7);S(L.engine.p.pan,p)}else S(L.engine.g.gain,0);
    S(L.scrape.g.gain,clamp(s.scrape||0,0,1)*.6*inn,.03);S(L.scrape.s.playbackRate,.75+v*.012);const fr=s.fire;if(fr){const[d,p]=this.at(fr.x,fr.z);S(L.fire.g.gain,clamp(1-d/45,0,1)**2*.8*fr.k);S(L.fire.p.pan,p)}else S(L.fire.g.gain,0,.4);
    const q=s.cop;if(q){const[d,p]=this.at(q.x,q.z);S(L.siren.g.gain,clamp(1-d/85,0,1)**2*.22);S(L.siren.p.pan,p)}else S(L.siren.g.gain,0);S(this.rf.frequency,s.inn?16000:s.menu?900:9500)}
  crash(f,x,z){const a=clamp(f/13,.12,1.1);if(f>4.5)this.play(this.pick(['crash1','crash2','crash3']),{v:a,r:.9+rnd()*.2-a*.08,x,z,range:22});else this.play(this.pick(['bump1','bump2']),{v:.35+a,r:.9+rnd()*.25,x,z,range:14})}
  thing(kind,f,x,z,m=10){const a=clamp(f/9,.15,1),w=/table|umb|chair|bench|cart/.test(kind),g=/glass|busstop/.test(kind),me=/bin|ubox|stop|nopark|bike|moto|propane|pole/.test(kind);this.play(g?this.pick(['glass1','glass2']):me?this.pick(['metal1','metal2','metal3']):w?this.pick(['wood1','wood2']):this.pick(['plast1','plast2']),{v:a,r:clamp(1.15-m/500,.6,1.2)*(.9+rnd()*.2),x,z,range:13})}
  tone(f,d=.15,v=.2){if(!this.c)return;const c=this.c,t=c.currentTime,o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*.6,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(this.m);o.start(t);o.stop(t+d+.02)}
  seq(a,g=.09){a.forEach((f,i)=>setTimeout(()=>this.tone(f,.32,.22),i*g*1000))}
  hit(f,soft){soft?this.play('plast1',{v:.3}):this.crash(f)}
  horn(on){const h=this.L.horn;if(!h||this.hn===on)return;this.hn=on;h.g.gain.setTargetAtTime(on?.55:0,this.c.currentTime,.012)}
  otherHorn(x,z,low){this.play('hornT',{v:.5,r:low?.8:.95+rnd()*.25,x,z,range:14})}
  // spoken line; the caller shows the subtitle
  async voice(id,o){if(!this.c||!this.ix)return 0;const b=await this.buf(id);if(!b)return 0;this.play(id,{v:1.25,range:7,...o});return b.duration/(o?.r||1)}
  // ---- radio
  async setRadio(i){const my=this.rid=(this.rid||0)+1;this.st=i;if(!this.c)return;const c=this.c,t=c.currentTime;if(this.rs){const o=this.rs;this.rs=null;o.onended=null;o.g.gain.setTargetAtTime(0,t,.04);o.stop(t+.3)}if(i<0)return null;
    const S=RADIO[i],k=this.tk[i]%S.tr.length,T=S.tr[k];this.now={st:S.name,tr:T[1]};this.onRadio?.(this.now);const nb=c.createBuffer(1,c.sampleRate*.6,c.sampleRate),d=nb.getChannelData(0);let y=0;for(let q=0;q<d.length;q++){y=y*.7+(Math.random()*2-1)*.3;d[q]=y*(1-q/d.length)*(Math.random()<.996?1:3)}const ns=c.createBufferSource(),ng=c.createGain();ns.buffer=nb;ng.gain.value=.16;ns.connect(ng).connect(this.m);ns.start();
    try{const a=await fetch(`mus_${T[0]}.bin`).then(r=>r.arrayBuffer());if(my!==this.rid)return;const b=await c.decodeAudioData(a);if(my!==this.rid)return;const s=c.createBufferSource(),g=c.createGain();s.buffer=b;s.connect(g).connect(this.rb);s.g=g;this.rb.gain.value=.42;g.gain.value=0;g.gain.setTargetAtTime(1,c.currentTime,.25);s.start(0,this.first!==i&&(this.first=i,1)?rnd()*b.duration*.5:0);s.onended=()=>{if(my===this.rid){this.tk[i]++;this.setRadio(i)}};this.rs=s}catch(e){console.warn('radio',e)}}
  duck(v){if(this.rb&&this.st>=0)this.rb.gain.setTargetAtTime(v?.17:.42,this.c.currentTime,.12)}
}
