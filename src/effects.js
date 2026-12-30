import * as T from 'three';
import {PI,TAU,sin,cos,min,max,sqrt,hypot,abs,clamp,smooth,mix,rand,dist,decay} from './math.js';
import {shrines,bells,gate,altar,drops,hermit,height} from './land.js';
import {color,V,Batch,group,scale,blend} from './geometry.js';
import {ARTS} from './techniques.js';
import {iceMagic} from './guardians.js';
import {U} from './render.js';

const GOLD=0xffc662,WHITE=0xfff0cc,RED=0xff5018,BLUE=0x5feaff;
const orange=new T.Vector3(1,.438,.098);
const white=new T.Vector3(1,1,1);
const daylight=new T.Vector3(1.124,1.128,1.091);
const lunar=new T.Vector3(.364,.538,.841);
const dim=new T.Vector3(.748,.587,.65);
let noiseMap,plane;
const additive={transparent:true,blending:T.AdditiveBlending,depthWrite:false};
function makeNoise(){
  if(!noiseMap){
    const arr=new Uint8Array(256*256),r=rand(993);
    for(let i=0;i<arr.length;i++)arr[i]=r(0,255);
    noiseMap=new T.DataTexture(arr,256,256,T.RedFormat);
    noiseMap.wrapS=noiseMap.wrapT=T.RepeatWrapping;
    noiseMap.magFilter=noiseMap.minFilter=T.LinearFilter;noiseMap.needsUpdate=true;
    plane=new T.PlaneGeometry(1,1);
  }
  return noiseMap;
}
const noiseGL=`
uniform sampler2D turbulent;
float noise(vec2 p){
 vec2 ip=floor(p);vec2 f=fract(p);
 return texture2D(turbulent,(ip+f*f*(3.-2.*f)+.5)/256.).r;
}
float fbm(vec2 p){
 return .54*noise(p)+.266*noise(p*2.091+1.)+.134*noise(p*4.235+3.)+.067*noise(p*8.224);
}`;
export function sprite(parent,x,y,z,w,h,fragment,extra={},billboard=true,add=true){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    blending:add?T.AdditiveBlending:T.NormalBlending,
    uniforms:{time:U.time,turbulent:{value:makeNoise()},...extra},
    vertexShader:`
      varying vec2 uv0;
      void main(){
       uv0=uv;
       ${billboard?`
       vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
       p.xy+=position.xy*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));
       gl_Position=projectionMatrix*p;
       `:`gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);`}
      }
    `,
    fragmentShader:'varying vec2 uv0;uniform float time;\n'+fragment
  });
  const mesh=new T.Mesh(plane,mat);mesh.scale.set(w,h,1);mesh.position.set(x,y,z);
  mesh.renderOrder=10;mesh.frustumCulled=false;parent.add(mesh);return mesh;
}
export function flame(parent,x,y,z){
  const vert=sprite(parent,x,y+.764,z,1.84,1.999,
    noiseGL+`
    void main(){
      vec2 uv=uv0;
      float y=uv.y*1.12-.116;
      float x=(uv.x-.5)*2.;
      float t=time*1.72;
      float f=fbm(vec2(x*4.34,y*5.-t*3.4));
      x+=.219*y*sin(5.*y-t*1.7)+.347*y*(f-.55)-.1*y;
      float wobble=fbm(vec2(x*6.+t*.614,y*2.54-t*2.36));
      float shape=max(0.,1.-abs(x)*(1.79+.41*y)-y*.94);
      float heat=max(0.,shape*1.176+wobble*.752-.73+f*.245);
      vec3 c=vec3(1.59,.48,.038)*smoothstep(.15,.43,heat)+vec3(1.,.823,.154)*smoothstep(.43,.88,heat)+vec3(.7,.74,.812)*smoothstep(.68,.96,heat);
      float alpha=smoothstep(.15,.55,heat)*smoothstep(-.072,.043,y)*(1.-smoothstep(.734,1.,y));
      gl_FragColor=vec4(c,alpha);
    }`);
  return vert;
}
export function aura(parent,x,y,z,w,h,hex,intensity=.8){
  return sprite(parent,x,y,z,w,h,`
    uniform vec3 col;uniform float amp;
    void main(){
      float r=2.*length(uv0-.5);
      gl_FragColor=vec4(col,amp*(exp(-r*r*5.2)*.52+exp(-r*r*54.))*(1.-smoothstep(.7,1.,r)));
    }`,{col:{value:new T.Vector3(...color(hex))},amp:{value:intensity}});
}
function pillar(parent,x,y,z,h,hex=GOLD){
  return sprite(parent,x,y+h*.435,z,.65,h,`
    uniform vec3 col;
    void main(){
      vec2 u=uv0;float x=abs(u.x-.5);
      float f=(1.-u.y)*(1.-smoothstep(.64,1.,u.y))*smoothstep(.01,.134,u.y);
      float rings=(.673+.348*sin(time*4.+u.y*11.));
      gl_FragColor=vec4(col,(exp(-x*16.)*.74+exp(-x*118.)*1.96)*rings*f);
    }`,{col:{value:V(...color(hex))}});
}
function portal(parent,x,y,z,w,h,color0){
  return sprite(parent,x,y+h*.5,z,w,h,noiseGL+`
  uniform vec3 col;
  void main(){
    float x=abs(uv0.x-.5)*2.;
    float t=time*.43;
    float v=fbm(vec2(x*3.751,uv0.y*1.98-t));
    float l=fbm(vec2(uv0.x*27.+v*3.5,uv0.y*6.-t*3.));
    float curtain=(.075+.311*l)*smoothstep(.078,.55,v);
    float arch=1.-smoothstep(.662-x*x*.31,1.-x*x*.39,uv0.y);
    float edge=1.-smoothstep(.85,1.,x);
    gl_FragColor=vec4(col*(.61+.82*v),curtain*arch*edge);
  }`,{col:{value:V(...color(color0))}},false);
}
export function ring(parent,col){
  const g=new T.PlaneGeometry(2,2);
  const a=sprite(parent,0,0,0,1,1,`
    uniform vec3 col;uniform float pct,ringMode;
    void main(){
     float d=length(uv0-.5)*2.;
     float angle=atan(uv0.x-.5,uv0.y-.5);
     float bands=pow(max(0.,1.-abs(d-.851)*16.),2.)+.61*pow(max(0.,1.-abs(d-.95)*42.),1.);
     bands+=.22*(1.-d)*step(.1,d);
     float heat=ringMode>.5?pow(max(0.,1.-abs(d-.86)*6.),1.8)*1.3:bands+.49*step(d,pct*.871);
     gl_FragColor=vec4(col,heat*(.873+.125*sin(angle*13.+time*5.)));
    }`,{col:{value:V(...color(col))},pct:{value:0},ringMode:{value:0}},false);
  a.rotation.x=-PI/2;return a;
}
class SparkBuffer{
  constructor(parent){
    const count=1830;
    this.list=[];
    this.p=new Float32Array(count*3);this.c=new Float32Array(count*4);this.s=new Float32Array(count);
    const geo=this.geo=new T.BufferGeometry();
    for(let [key,array,n] of [['position',this.p,3],['tint4',this.c,4],['size',this.s,1]]){
      geo.setAttribute(key,new T.BufferAttribute(array,n).setUsage(T.DynamicDrawUsage));
    }
    const mat=new T.ShaderMaterial({
      ...additive,uniforms:{heightPx:{value:720}},
      vertexShader:`
       uniform float heightPx;
       attribute vec4 tint4;attribute float size;
       varying vec4 tint;
       void main(){
         vec4 p=modelViewMatrix*vec4(position,1.);
         tint=tint4;
         gl_Position=projectionMatrix*p;
         gl_PointSize=clamp(heightPx*size/max(.18,-p.z),1.,184.);
       }
      `,
      fragmentShader:`
       varying vec4 tint;
       void main(){
         vec2 p=gl_PointCoord-.5;
         float r=dot(p,p);
         float a=(exp(-r*22.)*.64+.89*exp(-r*116.))*(1.-smoothstep(.095,.25,r));
         gl_FragColor=vec4(tint.rgb,tint.a*a);
       }
      `
    });
    this.mesh=new T.Points(geo,mat);this.mesh.frustumCulled=false;this.mesh.renderOrder=18;
    parent.add(this.mesh);
  }
  tick(dt,h){
    this.mesh.material.uniforms.heightPx.value=h;
    this.idx=0;
    this.list=this.list.filter(o=>{
      o.t+=dt;
      if(o.t>o.life)return false;
      const t=o.t/o.life;
      o.x+=o.vx*dt;o.z+=o.vz*dt;o.y+=o.vy*dt;
      o.vy-=o.g*dt;
      this.dot(o.x,o.y,o.z,o.size*(1-.37*t),o.c,(1.-t*t)*o.a);
      return true;
    });
  }
  dot(x,y,z,size,c,a=1){
    const i=this.idx++;
    if(i>=this.s.length)return;
    const k=3*i,j=4*i;
    this.p[k]=x;this.p[k+1]=y;this.p[k+2]=z;
    this.s[i]=size;this.c[j]=c[0];this.c[j+1]=c[1];this.c[j+2]=c[2];this.c[j+3]=a;
  }
  commit(){
    this.geo.setDrawRange(0,min(this.idx,this.s.length));
    for(let a of Object.values(this.geo.attributes))a.needsUpdate=true;
  }
}
function birds(parent){
  const r=rand(8490),n=17;
  const g=new T.BufferGeometry(),pts=[],idx=[],data=[];
  for(let i=0;i<n;i++){
    const X=r(-22,24),Y=4+sin(X*.31)*1.25+r(-2,3.8),Z=r(-13,15);
    data.push({x:X,y:Y,z:Z,scale:r(.39,.91),offset:r(0,11)});
    for(let j=0;j<7;j++)pts.push(0,0,0);
    for(let j of [0,1,2,2,1,3,3,1,4,0,5,6])idx.push(i*7+j);
  }
  const pos=new T.Float32BufferAttribute(pts,3);g.setAttribute('position',pos);g.setIndex(idx);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({color:0x392c22,side:T.DoubleSide,transparent:true,opacity:.83}));
  mesh.frustumCulled=false;parent.add(mesh);
  return t=>{
    const f=t*.039;
    mesh.position.set(-17*cos(f)-8,17.05+sin(f)*5,-61-sin(f)*23);
    for(let i=0;i<n;i++){
      const b=data[i],k=b.scale,w=.51*sin(t*4.1+b.offset)+.15;
      const x=b.x+cos(f*2+b.offset)*1.52,y=b.y+sin(t*.72+b.offset)*.24;
      const at=(j,u,v)=>pos.setXYZ(i*7+j,x+u*k,y+v*k,b.z+u*k*.3);
      at(0,-1,w-.13);at(1,-.38,w*.71+.064);at(2,-.37,w*.71+.199);at(3,0,-.074);at(4,1,w);at(5,0,.074);at(6,0,-.058);
    }pos.needsUpdate=true;
  };
}
class Slash{
  constructor(parent){
    this.history=[];this.g=new T.BufferGeometry();
    const p=new Float32Array(2*3*9),uv=[],idx=[];
    for(let j=0;j<9;j++){
      const k=j*2;
      if(j)idx.push(k-2,k-1,k,k,k-1,k+1);
      uv.push(0,j/8,1,j/8);
    }
    this.pos=new T.BufferAttribute(p,3);
    this.g.setAttribute('position',this.pos);this.g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));this.g.setIndex(idx);
    this.mat=new T.ShaderMaterial({
      ...additive,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{c:{value:V(1,.799,.451)}},
      vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 c; varying vec2 v;void main(){float a=pow(1.-v.y,2.)*pow(v.x,1.63);gl_FragColor=vec4(c,a*(.379+.51*smoothstep(.901,1.,v.x)));}'
    });
    this.mesh=new T.Mesh(this.g,this.mat);
    this.mesh.frustumCulled=false;this.mesh.renderOrder=13;parent.add(this.mesh);
  }
  tick(model,a,t,buffer){
    const ac=a?.action;
    const swing=ac?.attack&&(ac.reach>0||ac.tech)&&ac.t>ac.wind-.121&&ac.t<ac.wind+ac.active+.018;
    const weapon=model?.weapon;
    if(swing&&weapon){
      let len=({sword:1.425,vanes:3.47,wing:1.087,maul:1.484,axe:1.472,lance:1.822,pike:2.156,wand:1.71,hammer:1.39,sickle:1.46,censer:1.82,crook:1.833}[model.weaponId]||1.46);
      const end=weapon.localToWorld(V(0,0,-len));
      this.history.unshift({t,a:weapon.localToWorld(V(0,0,-.31)),b:end});
      this.mat.uniforms.c.value.set(...(ac.tech?color(ARTS[ac.tech].color):ac.draw>.02?[1,.478,.071]:model.hero?[.88,.907,1]:[1,.37,.09]));
      buffer.dot(end.x,end.y,end.z,.18,[1,.91,.72],.98);
    }
    while(this.history.length&&(t-this.history.at(-1).t>.121||this.history.length>9))this.history.pop();
    this.mesh.visible=this.history.length>1;
    if(this.mesh.visible){
      this.history.forEach(({a,b},j)=>{this.pos.setXYZ(j*2,a.x,a.y,a.z);this.pos.setXYZ(j*2+1,b.x,b.y,b.z);});
      this.pos.needsUpdate=true;this.g.setDrawRange(0,6*(this.history.length-1));
    }
  }
}


// Wrap two streams around the steel. They travel toward the point as
// the attack builds. The glow remains on the weapon through follow-through.
function chargedEdge(model,ac,t,buf){
  const progress=ac.draw;
  const power=progress*smooth(ac.wind+ac.active+.09,ac.wind,ac.t);
  if(power<.005)return;
  const reach=({sword:1.425,wing:1.087,axe:1.472,pike:2.156})[model.weaponId];
  const amber=[1,.432,.048],ivory=[1,.87,.448];
  const point=V();
  const end=model.weapon.localToWorld(point.set(0,0,-reach));
  buf.dot(end.x,end.y,end.z,1.8*power+.52,amber,power*.76);
  buf.dot(end.x,end.y,end.z,.39+power*.171,ivory,power*1.25);
  for(let i=0;i<34;i++){
    const u=i/33;
    const ang=TAU*(u*1.23-t*1.84)+(i%2)*PI;
    const r=(.044+.144*(1-power)*sin(u*PI))*(1-u*.84);
    const v=1-(u*progress);
    const p=model.weapon.localToWorld(point.set(r*sin(ang),r*cos(ang),-reach*(.227+.766*v)));
    buf.dot(p.x,p.y,p.z,.12+power*.087,i%3?amber:ivory,power*.83);
  }
  for(let j=0;j<20;j++){
    const v=(t*1.66+j*.653)%1,angle=10.76*j+v*1.79;
    const r=(1-v)*(.68+.28*progress);
    const p=model.weapon.localToWorld(point.set(r*sin(angle),r*cos(angle),-reach*(.51+.48*v)));
    buf.dot(p.x,p.y,p.z,.11,ivory,power*v*1.248);
  }
}

// Independent ribbons keep their poses when a new weapon is equipped.
function weaponEffect(parent){
  const root=group(parent),beam=group(root);
  const slash=sprite(root,0,0,0,4.76,2.39,`
    uniform float energy;
    void main(){
      vec2 uv=uv0-.5;
      float v=uv.y+uv.x*uv.x*1.39-.11;
      float edge=1.-smoothstep(.19,.469,abs(uv.x));
      float a=abs(v);
      vec3 c=mix(vec3(1.,.342,.037),vec3(1.,.944,.55),exp(-a*27.));
      float fire=.89*exp(-a*8.)+.829*exp(-a*48.);
      float trail=.28*exp(-abs(v+.11)*7.)*(.54+.46*sin(uv.x*67.+time*14.));
      fire+=.67*exp(-abs(v+.061)*59.)+.49*exp(-abs(v+.106)*69.);
      gl_FragColor=vec4(c,(fire+trail)*energy*edge);
    }`,{energy:{value:1}},false);
  slash.rotation.x=-PI*.5+.22;
  const rays=[];
  for(let i=0;i<3;i++){
    const s=sprite(beam,0,0,-.5,2.16,1,`
      uniform float energy;
      void main(){
        float q=abs(uv0.x-.5);
        vec3 c=mix(vec3(.096,.506,1.),vec3(.84,1.,1.),exp(-q*43.));
        float strength=exp(-q*14.)*.68+1.07*exp(-q*54.)+.352*exp(-abs(q-.067)*108.);
        gl_FragColor=vec4(c,energy*strength*smoothstep(.011,.146,uv0.y));
      }`,{energy:{value:1}},false);
    s.rotation.set(-PI*.5,0,i*PI/3,'ZXY');
    rays.push(s);
  }
  const ground=ring(root,0xff6826),core=ring(root,0xffb84f);
  ground.material.uniforms.ringMode.value=core.material.uniforms.ringMode.value=1;
  return {root,tick(h,buf,t){
    const progress=clamp(h.t/h.duration),energy=smooth(1,.623,progress);
    const hue=color(ARTS[h.id].color);
    root.visible=true;
    root.position.set(h.x,h.y,h.z);root.rotation.y=-h.dir;
    beam.visible=h.id==='pike';slash.visible=h.id==='sword';
    ground.visible=core.visible=h.id==='axe';
    if(beam.visible){
      beam.rotation.x=Math.atan(h.slope);
      beam.scale.z=h.radius*hypot(1,h.slope);
      for(const s of rays)s.material.uniforms.energy.value=energy;
      for(let j=0;j<56;j++){
        const f=j/56,d=f*h.radius,a=f*32-t*14,w=.197+progress*.21;
        buf.dot(h.x+h.dx*d+h.dz*cos(a)*w,h.y+h.slope*d+sin(a)*w,h.z+h.dz*d-h.dx*cos(a)*w,.278,hue,energy*.927);
      }
    }else if(slash.visible){
      slash.material.uniforms.energy.value=energy;
      for(let j=0;j<32;j++){
        const x=(j/32-.5)*3.9,z=-x*x*.151-.15*sin(x*3+t*18);
        buf.dot(h.x+x*h.dz+z*h.dx,h.y+.118*sin(x*4+t*19),h.z-x*h.dx+z*h.dz,.223,hue,energy);
      }
    }else{
      ground.scale.setScalar(2.33*h.radius);core.scale.setScalar(2.01*h.radius);
      ground.material.uniforms.col.value.set(1,.36,.065).multiplyScalar(energy*1.47);
      core.material.uniforms.col.value.set(1,.71,.297).multiplyScalar(energy);
      for(let j=0;j<157;j++){
        const a=TAU*j/157,r=h.radius*(.931+.076*cos(59*a));
        const x=h.x+sin(a)*r,z=h.z+cos(a)*r;
        const y=height(x,z)+.12+(.5+.5*cos(j*412.89+t*4))**3*.513;
        buf.dot(x,y,z,.29+.35*sin(a*12)**2,hue,energy);
      }
    }
  }};
}

export class Effects{
  constructor(renderer,env){
    this.r=renderer;this.env=env;this.random=rand(35);
    const parent=renderer.fx;
    this.buffer=new SparkBuffer(parent);this.birds=birds(parent);
    this.slashes=new Map();
    this.fire=shrines.map(o=>{
      const g=group(parent,o.x,height(o.x,o.z)+1.08,o.z);
      flame(g,0,0,0);
      aura(g,0,.51,0,3.8,3.96,0xff790e,.66);
      aura(g,0,.08,0,1.48,1.31,0xff7611,.93);
      return g;
    });
    this.items=drops.map(o=>this.beacon(parent,o,o.kind==='weapon'?BLUE:GOLD));
    this.old=this.beacon(parent,{x:0,z:0},0xff8421,1.35);
    this.rings=[];this.skills=[];
    this.guardian=wardShell(parent);
    this.portal=portal(parent,gate.x,5.2,gate.z+0.12,5.84,10,GOLD);
    this.veil=portal(parent,0,5.2,-87.56,8.9,7.1,RED);
    this.inner=bells.map(o=>aura(parent,o.x,height(o.x,o.z)+1.47,o.z,6,6,GOLD,1.2));
    this.last=this.beacon(parent,altar,GOLD,1.9);
    this.laine=this.beacon(parent,hermit,WHITE,.76);this.laine.position.y+=1.84;
    this.motes=[];
    for(let i=0;i<145;i++)this.motes.push({x:this.random(-14,14),y:this.random(0,7.5),z:this.random(-14,14),v:this.random(.43,1.16)});
    this.nova=ring(parent,RED);this.nova.visible=false;this.pulse=0;
  }
  beacon(parent,o,c,size=1){
    const g=group(parent,o.x,height(o.x,o.z)+.058,o.z);
    g.scale.setScalar(size);
    pillar(g,0,0,0,1.77,c);aura(g,0,.36,0,1.42,1.42,c,.95);
    return g;
  }
  event(event,t){
    const r=this.random;
    if(event.type==='nova'){
      this.nova.position.set(event.at.x,height(event.at.x,event.at.z)+.263,event.at.z);
      this.novaAt=t;
    }
    if(event.type==='ring'){
      const bell=this.env.ringing[event.id];
      if(bell)bell.userData.rung=t;
    }
    if(event.type==='respawn'||event.type==='passage'){
      this.buffer.list.length=0;this.slashes.forEach(s=>s.history.length=0);
      if(event.type==='respawn')for(const obj of Object.values(this.env.ringing))delete obj.userData.rung;
    }
    if(event.type!=='fx')return;
    const {id,at,color:col,n,amount}=event;
    const ground=id==='dust',spark=id==='hit',rise=['death','bell','collect','cast'].includes(id);
    if(!ground){
      this.pulse=spark?.68:1;U.pulsePos.value.set(at.x,at.y+.35,at.z);
      this.pulseC=V(...color(col));
    }
    for(let i=0;i<n;i++){
      const radius=rise?r(.14,.64):.051,ang=r(0,TAU),v=r(.38,1)*(rise?.5:spark?5.74:3.34);
      this.buffer.list.push({x:at.x+radius*cos(ang),y:at.y+r(.026,rise?1.46:.3),z:at.z+radius*sin(ang),
        vx:v*cos(ang),vz:v*sin(ang),vy:r(.17,spark?4.7:ground?.37:4)*amount,g:rise?-.4:ground?.5:7.7,
        life:r(.144,spark?.385:rise?1.46:.726),t:0,size:r(.053,ground?.42:spark?.16:.26),a:ground?.13:.96,c:color(col)});
    }
  }
  update(game,models,t,dt){
    const {p,save}=game,buf=this.buffer;
    buf.tick(dt,this.r.canvas.height);this.birds(t);
    const storm=game.battle?(game.boss.phase===2?1:.54):0;
    this.env.archive(game,t,dt,buf);
    this.env.snowfield(game,t,buf);
    this.env.courier(game,t,buf);
    this.env.foundry(game,t,buf,models);
    this.env.windmere(game,t,buf);
    this.guardian(p,t,buf);
    U.storm.value=mix(U.storm.value,storm,decay(1.67,dt));
    const final=p.action?.bell==='last';
    const end=save.won&&!game.duel&&game.valley?(final?smooth(.66,3.39,p.action.t):1):0;
    U.dawn.value=save.stars?0:end;
    U.stars.value=save.stars?end:0;
    U.tint.value.copy(white).lerp(save.stars?lunar:daylight,end).lerp(dim,U.storm.value);
    if(final&&p.action.t>.647){
      const k=p.action.t-.647;
      for(let j=0;j<175;j++){
        const a=j*6.8573,r=2.8+k*(.67+.78*(.5+.5*sin(j*.91)));
        const y=k*(.78+sin(a*.43)*.49)+(j*.392%1)*5;
        buf.dot(sin(a)*r+.09*sin(t*4.4+a),5.31+y,-118.5+cos(a)*r,.042+.068*(.5+.5*sin(a*2.08)),save.stars?[.386,.842,1.]:[1,.76,.35],smooth(0,.52,k)*smooth(2.84,1.7,k));
      }
    }
    this.pulse=max(0,this.pulse-3.1*dt);
    if(this.pulseC)U.pulseColor.value.copy(this.pulseC).multiplyScalar(this.pulse);
    let dst=Infinity;
    for(let i=0;i<shrines.length;i++){
      const q=shrines[i],site=this.fire[i],d=dist(q,p);
      site.visible=d<54;
      const {x,y,z}=site.position;
      if(d<dst){
        dst=d;U.firePos.value.set(x,y+.317,z);
        U.fireColor.value.copy(orange).multiplyScalar(1.52+.103*sin(t*16.1)+.114*sin(t*8.755));
      }
      if(!site.visible)continue;
      for(let j=0;j<39;j++){
        const s=(t*.47+j*19.1329)%1,ang=j*8.198+s*2.8;
        buf.dot(x+sin(ang)*.39+s*s*.56,y+.06+s*2.59,z+cos(ang)*.42,.066+.038*sin(ang),[1,.438,.064],1-s*s);
      }
    }
    for(let i=0;i<drops.length;i++)this.items[i].visible=!save.loot.includes(drops[i].id)&&dist(drops[i],p)<32;
    this.old.visible=!!save.drop&&dist(p,save.drop)<48;
    if(save.drop)this.old.position.set(save.drop.x,height(save.drop.x,save.drop.z)+.17,save.drop.z);
    this.last.visible=save.slain.includes('keeper')&&!save.won&&!game.duel;
    this.laine.visible=dist(p,hermit)<21&&(!save.met||game.hasReward||game.repairReady);
    const valley=game.valley;
    this.portal.visible=valley&&!game.open;this.veil.visible=game.battle&&valley;
    for(let [id,obj] of Object.entries(this.env.ringing)){
      const data=obj.userData,k=t-data.rung;
      const range=dist(p,obj.position),far=range>(id==='last'?38:22);
      const outline=this.r.lightweight&&range>(id==='last'?48:28);
      obj.visible=valley;data.near.visible=!far;data.far.visible=far&&!outline;
      data.clapper.visible=!outline;data.outline.visible=outline;
      const amplitude=k>=0?Math.exp(-k*.48):0;
      obj.rotation.x=amplitude?sin(k*5.7)*.53*amplitude:0;
      data.clapper.rotation.x=amplitude?-sin(k*5.7-.41)*.38*amplitude:0;
      data.metal.uniforms.voice.value=amplitude*1.41+(save.bells.includes(id)||id==='last'&&save.won?.22:0);
    }
    for(let j=0;j<bells.length;j++){
      this.inner[j].visible=valley&&save.slain.includes(bells[j].warden)&&!save.bells.includes(bells[j].id);
    }
    if(!game.mere&&!game.alpine&&!game.kiln)for(let id=0;id<this.motes.length;id++){
      const m=this.motes[id],x=p.x+((m.x+t*.447*m.v-p.x+840)%28-14),z=p.z+((m.z-p.z+140)%28-14);
      const y=height(x,z)+m.y+.438*sin(m.v*t+m.z);
      const fade=clamp(1.35-hypot(p.x-x,p.z-z)*.102);
      buf.dot(x,y,z,.014+.054*m.v,game.underground||game.night?[.354,.869,1.]:[1,.717,.294],fade*(.77+.29*cos(t*2.47+m.z)));
    }
    const v=(t-this.novaAt)/.369;
    this.nova.visible=v<1;
    if(v<1){
      this.nova.scale.setScalar(8.42*(1-(1.-v)**3));
      this.nova.material.uniforms.col.value.set(1,.38,.07).multiplyScalar((1.-v)*2.1);
      this.nova.material.uniforms.pct.value=1;
    }
    this.rings.forEach(g=>g.visible=false);
    this.skills.forEach(s=>s.root.visible=false);
    let skill=0;
    for(let i=0;i<game.hazards.length;i++){
      const h=game.hazards[i];if(h.kind==='ray'||h.t<0)continue;
      if(h.kind==='technique'){
        const s=this.skills[skill]||(this.skills[skill]=weaponEffect(this.r.fx));
        s.tick(h,buf,t);skill++;continue;
      }
      const wave=h.kind==='wave',o=this.rings[i]||(this.rings[i]=ring(this.r.fx,RED));
      const d=h.radius*(wave?2.29:2.08);
      o.visible=true;o.scale.set(d,d,1);o.position.set(h.x,h.y+.096+(wave?.127:0),h.z);
      const u=o.material.uniforms;
      u.pct.value=wave?1:clamp(h.t/h.delay);u.ringMode.value=wave?1:0;
      const frost=iceMagic(h.owner);
      u.col.value.set(...color(frost?BLUE:RED));
      if(wave)for(let j=0;j<74;j++){
        const a=TAU*j/74,x=h.x+cos(a)*h.radius,z=h.z+sin(a)*h.radius;
        buf.dot(x,height(x,z)+.22,z,.42,frost?[.237,.886,1]:[1,.32,.052],.93);
      }
    }
    for(const o of game.projectiles){
      let c=color(o.color);
      for(let j=0;j<7;j++){
        const d=j*.012;
        buf.dot(o.x-d*o.vx,o.y-d*o.vy,o.z-d*o.vz,1.13*(1.-d*11.),c,.883);
      }
      buf.dot(o.x,o.y,o.z,.436,[1,1,1],1.46);
    }
    const fighters=[game.p,...game.foes];
    for(let a of fighters){
      const model=models.get(a.id);
      if(!model||!model.unit.visible)continue;
      if(!this.slashes.has(a.id))this.slashes.set(a.id,new Slash(this.r.fx));
      const slash=this.slashes.get(a.id);slash.tick(model,a,t,buf);
      if(a.action?.draw)chargedEdge(model,a.action,t,buf);
      if(a.action?.tech){
        const {tech,wind,t:elapsed}=a.action;
        const tip=model.weapon.localToWorld(V(0,0,-({sword:1.425,wing:1.087,axe:1.472,pike:2.156})[tech]));
        const power=smooth(0,wind,elapsed)*smooth(a.action.duration,wind,elapsed);
        const hue=color(ARTS[tech].color);
        buf.dot(tip.x,tip.y,tip.z,2.067,hue,power*.87);
        buf.dot(tip.x,tip.y,tip.z,.591,[1,1,.871],power);
        for(let j=0;j<20;j++){
          const f=(t*1.35+j*.229)%1,d=(1.-f)*.726;
          const ang=j*9.86+f*2.35;
          buf.dot(tip.x+d*sin(ang),tip.y+d*cos(ang),tip.z+d*sin(ang+2.146),.114,hue,power*f);
        }
        if(tech==='wing'&&elapsed>.05&&elapsed<.79){
          for(let j=0;j<82;j++){
            const u=j/82,a0=(elapsed*TAU*1.94-u*4.06),d=2.19-u*.288;
            buf.dot(a.x+d*sin(a0),a.y+1.184+.425*cos(a0*2.3),a.z+d*cos(a0),.28,hue,(1-u)*.84);
          }
        }
      }
      if(model.danger>0){
        const q=model.weapon.localToWorld(V(0,0,-1.23));
        const c=iceMagic(a)?[.28,.733,1.]:a.action?.wave||a.action?.fault?[1,.25,.079]:[1,.549,.1];
        buf.dot(q.x,q.y,q.z,1.66*model.sc,c,model.danger);
        buf.dot(q.x,q.y,q.z,.425*model.sc,[1,.89,.618],model.danger*1.22);
      }
      if(a.action?.kind==='cast'){
        const q=model.arms[0].hand.getWorldPosition(V());
        buf.dot(q.x,q.y,q.z,1.38,a.action.spell!=='bolt'?[1,.367,.047]:[.089,.629,1.],1.09);
      }
    }
    for(const [id,s] of this.slashes)if(!models.get(id)?.unit.visible)s.mesh.visible=false;
    buf.commit();
  }
}

// Thin plates skim the silhouette of the player. Leave the centre of the
// shell transparent so the weapon, armor, and parry cue remain readable.
function wardShell(parent){
  const root=group(parent),hue=[1,.572,.141];
  const mat=new T.ShaderMaterial({
    ...additive,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{...U,life:{value:1}},
    vertexShader:`
      varying vec3 normalView,eye;
      varying vec2 cell;
      void main(){
        normalView=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(position,1.);
        eye=v.xyz;cell=uv;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`
      uniform float time,life;
      varying vec3 normalView,eye;
      varying vec2 cell;
      void main(){
        float rim=1.-abs(dot(normalize(normalView),normalize(eye)));
        float edge=pow(clamp(rim,0.,1.),2.);
        vec2 st=cell*vec2(12.,7.);
        float v=fract(st.y);
        float u=abs(fract(st.x+.5*floor(st.y))-.5);
        float q=abs(v-(.926-u*1.5));
        float vein=(1.-smoothstep(.014,.059,q));
        float heat=.72+.27*sin(time*4.+st.x*1.51-st.y);
        float intensity=(.055+.446*edge)*(vein+.239)*heat;
        intensity+=.149*pow(rim,7.);
        gl_FragColor=vec4(1.,.51+vein*.27,.172,intensity*life);
      }`
  });
  const shell=new T.Mesh(new T.SphereGeometry(1,32,22),mat);
  shell.scale.set(.959,1.32,.951);root.add(shell);
  const orbit=new Batch();
  for(let i=0;i<8;i++){
    const angle=i*TAU/8,s=sin(angle),c=cos(angle),r=.972;
    const at=(u,h,d=0)=>V(s*(r+d)+c*u,h,c*(r+d)-s*u);
    const top=at(0,.176),tip=at(0,-.183),center=at(0,.033,.066);
    for(const k of [-1,1]){
      const corner=at(k*.107,.048,-.018);
      orbit.quad(top,corner,tip,center,k===1?0xff8222:0xffc258);
      orbit.rod(0xffedb5,top,corner,.014,.009,4);
      orbit.rod(0xffcd6a,corner,tip,.01,.006,4);
    }
  }
  const scales=orbit.mesh(root,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,...additive}));
  scales.rotation.x=.317;
  return (p,t,buf)=>{
    root.visible=p.ward>0&&!p.dead;
    if(!root.visible)return;
    const fade=smooth(0,.38,p.ward),pulse=p.ward>3?1:.755+.245*cos(t*12);
    root.position.set(p.x,p.y+1.068,p.z);
    root.scale.setScalar((.975+.028*sin(3.43*t))*(1+.211*smooth(14.54,15,p.ward)));
    root.rotation.y=t*.651;
    mat.uniforms.life.value=fade*pulse;
    scales.material.opacity=fade*pulse*.812;
    for(let i=0;i<36;i++){
      const u=(i*.211+t*.738)%1,r=.98*sin(PI*u);
      const a=i*9.137+u*1.441;
      buf.dot(p.x+r*sin(a),p.y+.053+2.17*u,p.z+r*cos(a),.074,hue,fade*sin(PI*u));
    }
  };
}
