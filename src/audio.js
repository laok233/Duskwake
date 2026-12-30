import {asset} from './render.js';
import {min,max,clamp,dist,sin,face} from './math.js';

const clips=['wind','bell','steel','march','keeper','archive','north','kiln','drake','windmere'];
const masterLevel=.9;
export class AudioEngine{
  constructor(options){
    this.options=options;this.buffers={};this.loops={};this.battle=false;this.paused=false;
  }
  async start(){
    if(this.ctx){
      if(this.ctx.state==='suspended'&&!document.hidden)await this.ctx.resume().catch(()=>{});
      return;
    }
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    const c=this.ctx=new AC();
    const limiter=c.createDynamicsCompressor();limiter.threshold.value=-13;limiter.ratio.value=5;limiter.connect(c.destination);
    this.master=c.createGain();this.master.connect(limiter);
    this.sfx=c.createGain();this.sfx.connect(this.master);
    this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
    const data=this.noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    this.mix();
    await c.resume().catch(()=>{});
    await Promise.all(clips.map(async id=>{
      try{
        const res=await fetch(asset('audio/'+id+'.mp3'));
        const buf=await c.decodeAudioData(await res.arrayBuffer());
        this.buffers[id]=buf;
        if(id==='wind'||id==='march'||id==='keeper'||id==='archive'||id==='north'||id==='kiln'||id==='windmere')this.loop(id,buf);
      }catch(e){console.warn('Audio clip unavailable',id,e.message);}
    }));
  }
  loop(id,b){
    const c=this.ctx,secs=id==='keeper'?.125:id==='march'?3.4:id==='kiln'?1.81:id==='windmere'?3.907:2.1;
    const overlap=Math.floor(secs*b.sampleRate),num=b.length-overlap;
    // Crossfade the last seconds onto the beginning. An overlap is rendered once.
    const dest=c.createBuffer(b.numberOfChannels,num,b.sampleRate);
    for(let i=0;i<b.numberOfChannels;i++){
      const src=b.getChannelData(i),out=dest.getChannelData(i);
      out.set(src.subarray(0,num));
      for(let j=0;j<overlap;j++){
        const a=j/overlap;
        out[j]=src[j]*Math.sin(a*1.57079633)+src[num+j]*Math.cos(a*1.57079633);
      }
    }
    const gain=c.createGain();gain.gain.value=0;gain.connect(this.master);
    // Keep only the crossfaded copy. A second decoded copy can occupy tens of megabytes.
    this.loops[id]={gain,buffer:dest};this.buffers[id]=dest;
    if(id!=='keeper'||this.battle)this.playLoop(id);
    this.mix();
  }
  playLoop(id){
    const c=this.ctx,loop=this.loops[id];if(!loop)return;
    loop.src?.stop();
    const src=c.createBufferSource();src.loop=true;src.buffer=loop.buffer;src.connect(loop.gain);src.start();
    loop.src=src;
  }
  mix(battle=this.battle,paused=this.paused,archive=this.archive,north=this.north,kiln=this.kiln,mere=this.mere){
    this.archive=archive;this.north=north;this.kiln=kiln;this.mere=mere;
    const c=this.ctx;if(!c)return;
    if(battle&&!this.battle)this.playLoop('keeper');
    this.battle=battle;this.paused=paused;
    const time=c.currentTime;
    const set=(node,val,rate)=>{if(node)node.gain.setTargetAtTime(val,time,rate);};
    const o=this.options;
    set(this.master,o.mute?0:masterLevel*(paused?.587:1),.064);
    set(this.sfx,o.effects*.01,.05);
    set(this.loops.wind?.gain,o.effects*.01*(archive?.25:battle?.48:1.75),.7);
    set(this.loops.north?.gain,!battle&&north?o.music*.01*1.12:0,.74);
    set(this.loops.kiln?.gain,!battle&&kiln?o.music*.01*.914:0,.74);
    set(this.loops.windmere?.gain,!battle&&mere?o.music*.01*.907:0,.74);
    set(this.loops.march?.gain,battle||archive||north||kiln||mere?0:o.music*.01*1.68,.67);
    set(this.loops.archive?.gain,!battle&&archive?o.music*.01*.82:0,.79);
    set(this.loops.keeper?.gain,battle?o.music*.01*.62:0,.42);
  }
  fx({id,at,rate=1,volume=1},p,yaw){
    const c=this.ctx;
    if(!c||!this.sfx||this.options.mute)return;
    let vol=volume*min(1,7.23/max(1,dist(at,p)));
    if(vol<.05)return;
    const gain=c.createGain(),now=c.currentTime;
    gain.gain.value=vol;
    if(c.createStereoPanner){
      const pan=c.createStereoPanner();
      pan.pan.value=clamp(sin(face(p,at)-yaw)*.66*dist(p,at)/6,-.87,.87);
      gain.connect(pan);pan.connect(this.sfx);
    }else gain.connect(this.sfx);
    const envelope=(node,peak,duration,delay=0,attack=.006)=>{
      const g=c.createGain(),t=now+delay;
      g.gain.setValueAtTime(.0001,t);
      g.gain.linearRampToValueAtTime(peak,t+attack);
      g.gain.exponentialRampToValueAtTime(.0001,t+duration);
      node.connect(g);g.connect(gain);return g;
    };
    const sample=(name,speed=1,loud=1,offset=0,duration,delay=0)=>{
      if(!this.buffers[name])return;
      const src=c.createBufferSource(),g=c.createGain();
      src.buffer=this.buffers[name];src.playbackRate.value=rate*speed;
      g.gain.value=loud;src.connect(g);g.connect(gain);src.start(now+delay,offset,duration);
    };
    const clang=(loud=.57,speed=.88)=>sample('steel',speed,loud,[.073,2.185,4.986][Math.floor(Math.random()*3)],.538);
    const thud=(from,to,amount,duration,delay=0)=>{
      const t=now+delay,o=c.createOscillator();o.frequency.setValueAtTime(rate*from,t);o.frequency.exponentialRampToValueAtTime(to*rate,t+duration*.62);
      envelope(o,amount,duration,delay);o.start(t);o.stop(t+duration);
    };
    const swish=(high,low,amount,duration,q=.76,delay=0,rise=.01)=>{
      const n=c.createBufferSource(),f=c.createBiquadFilter();n.buffer=this.noise;n.loop=true;n.connect(f);
      f.type='bandpass';f.Q.value=q;
      f.frequency.setValueAtTime(high*rate,now+delay);
      f.frequency.exponentialRampToValueAtTime(low*rate,now+delay+duration*.73);
      envelope(f,amount,duration,delay,rise);n.start(now+delay,Math.random()*.23);n.stop(now+delay+duration);
    };
    switch(id){
      case 'roar':sample('drake',.945,.84);break;
      case 'vent':swish(217,85,1.66,1.26,.78,0,.131);swish(1441,828,.85,1.17,.86,.041,.092);thud(103,32,.39,.682);break;
      case 'bell':sample('bell',1,1.42);break;
      case 'paws':thud(104,46,.191,.116);thud(158,58,.103,.119,.052);swish(693,174,.468,.145);break;
      case 'call':swish(921,2631,.247,.302,24,0,.112);swish(2369,1241,.184,.284,24,.141,.04);clang(.238,1.882);break;
      case 'foot':thud(109,42,.13,.115);swish(650,270,.49,.15);swish(2301,1800,.139,.151,1.31,.04);break;
      case 'swing':swish(1370,160,.95,.37,1.6,0,.074);swish(3700,230,.32,.334,1.2,.051,.041);break;
      case 'impact':clang(.48,.782);swish(2030,237,.71,.22);thud(170,38,.51,.223);break;
      case 'hurt':thud(106,25,.654,.51);swish(637,135,1,.43);clang(.37,.54);break;
      case 'parry':clang(.85,1.14);sample('bell',2.4,.74);swish(2680,100,.37,.31);break;
      case 'equip':case 'shield':clang(.26,1);break;
      case 'guard':clang(.83,.73);thud(142,41,.37,.25);break;
      case 'break':clang(.72,.567);sample('bell',1.72,.49);break;
      case 'roll':swish(640,170,.82,.42,1.37,0,.059);swish(1159,432,.64,.27,.68,.236);thud(128,49,.24,.221,.243);break;
      case 'cry':
        thud(2463,1733,.071,.138);thud(2891,1837,.053,.172,.137);
        swish(2834,1776,.26,.179,4.2);swish(3041,2337,.18,.148,3.8,.117);break;
      case 'evade':swish(3100,109,.62,.48,2.4,0,.082);break;
      case 'slam':thud(133,29,.68,.76);swish(941,81,1,.74);clang(.37,.388);break;
      case 'fall':sample('bell',.51,1.21);thud(74,21,.51,1.83);break;
      case 'vial':clang(.183,1.41);swish(138,572,.32,.557);break;
      case 'temper':clang(.63,1.26);swish(2700,460,.39,.254);break;
      case 'charge':swish(201,2103,.67,.644,5,.02,.289);break;
      case 'magic':swish(2809,319,.93,.557,3.8,.01,.054);thud(192,45,.28,.298);break;
      case 'magicHit':swish(3600,209,.68,.34,1.83);thud(166,50,.323,.34);break;
      case 'collect':case 'upgrade':case 'heal':sample('bell',id==='heal'?2.37:2.92,.56);swish(678,2382,.23,.48,2);break;
      case 'vanish':swish(2570,90,.52,.73,1.6,.01,.069);break;
      case 'shrine':sample('bell',1.58,.81);swish(1342,317,.38,.619);break;
      case 'target':case 'click':swish(2860,430,.278,.113);thud(201,85,.111,.113);break;
      case 'denied':thud(120,51,.224,.343);break;
    }
  }
}
