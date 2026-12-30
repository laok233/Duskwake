import * as T from 'three';
import {PI,TAU,min,max,sin,cos,sqrt,abs,hypot,smooth,clamp,rand,fbm,noise,dist} from './math.js';
import {PX,starwell,homeward,summit,peakEdge,peakHeight,shrines,height,block} from './land.js';
import {V,Batch,Scenery,group,scale,blend} from './geometry.js';
import {arch,column,gateway,pyre} from './architecture.js';
import {U,fragmentLight,textures,surface} from './render.js';

const bronze=0xaa7950,bright=0xffd286,steel=0x354965,silver=0x90adbb,snow=0xd6e8ed;
const add={transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide};
const ice=0x80e9ff;
const ring=(b,c,x,y,z,r,w=.048,rx=0,ry=0,rz=0,n=48)=>{
  b.add(new T.TorusGeometry(r,w,5,n),c,x,y,z,rx,ry,rz);
};

function polarSky(root){
  const m=new T.ShaderMaterial({
    uniforms:U,side:T.BackSide,depthWrite:false,depthTest:true,
    vertexShader:`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*ray,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:`
    varying vec3 ray;
    uniform float time,storm;
    float hash(vec2 p){
      vec3 r=fract(p.xyx*vec3(.1031,.1027,.0973));
      r+=dot(r,r.yzx+33.33);
      return fract((r.x+r.y)*r.z);
    }
    void main(){
      vec3 v=normalize(ray);
      float a=atan(v.x,-v.z);
      float h=asin(v.y);
      float t=time*.12;
      vec3 sky=mix(vec3(.127,.263,.421),vec3(.012,.036,.116),smoothstep(.032,.521,h));
      vec2 uv=vec2(a,h)*143.;
      float star=hash(floor(uv));
      vec2 cell=fract(uv)-.5;
      float st=exp(-dot(cell,cell)*33.)*smoothstep(.978,1.,star)*(.72+.27*sin(star*1997.+t*7.));
      sky+=vec3(.72,.941,1.)*st;
      float m=distance(v,normalize(vec3(-.351,.249,-.909)));
      float moon=1.-smoothstep(.072,.0738,m);
      sky+=vec3(.46,.79,1.)*(.44*exp(-m*4.48)+.2*exp(-m*11.83));
      float veins=.79+.08*sin(147.*v.x+sin(62.*v.y))*sin(v.y*79.)+.137*sin(v.x*52.+v.y*36.);
      sky=mix(sky,vec3(.79,.939,1.)*veins+vec3(.16,.18,.19),moon);
      // Narrow ripples run up a broad curtain. Evaluate with the direction
      // components so the light remains continuous through a full camera turn.
      for(int i=0;i<4;i++){
        float k=float(i);
        float x=v.x*.96+v.z*.24+.014*k;
        float u=x+h*.369;
        float branch=.117+.06*k+.104*sin(u*4.3+t*.76+v.z*1.14)+.058*sin(u*8.6+t+.29*k);
        branch+=.024*sin(u*23.+v.z*3.+t*1.65)+.016*sin(u*47.-t);
        float dr=h-branch;
        float ripple=.7+.198*sin(u*119.+t*3.+sin(u*58.)*2.)+.105*sin(u*252.-2.*t);
        float field=exp(-abs(dr)*9.)*smoothstep(-.046,.009,dr);
        vec3 hue=mix(vec3(.016,.313,.232),vec3(.117,.079,.254),smoothstep(.01,.177,dr));
        sky+=hue*field*ripple;
      }
      sky=mix(sky,vec3(.289,.441,.611),1.-smoothstep(-.113,.058,h));
      sky=mix(sky,sky*vec3(1.02,.68,1.16)+vec3(.017,.0,.035),storm*.8);
      gl_FragColor=vec4(sky,1.);
    }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(3,28,20),m);
  sky.frustumCulled=false;sky.renderOrder=9900;root.add(sky);
}
function surfaceOfSnow(root){
  const g=new T.BufferGeometry(),p=[],idx=[],cliff=[];
  const w=116,l=215;
  for(let j=0;j<=l;j++)for(let i=0;i<=w;i++){
    const x=PX-29+i*.5,z=-96+j*.5;
    const edge=peakEdge(x,z),drop=smooth(.05,-2.86,edge);
    const y=peakHeight(x,z)-(16.5+noise(x*.58,z*.49)*4.3)*drop;
    p.push(x,y,z);cliff.push(edge);
    if(i>0&&j>0){
      const a=i+(w+1)*j,b=a-1,c=a-w-1,d=c-1;
      if(max(cliff[a],cliff[b],cliff[c],cliff[d])>-3.1)idx.push(d,b,c,b,a,c);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('rim',new T.Float32BufferAttribute(cliff,1));
  g.setIndex(idx);g.computeVertexNormals();
  const mat=new T.ShaderMaterial({
    uniforms:{...U,stone:{value:textures.monastery_stone_floor},grain:{value:textures.rock_surface},rock:{value:textures.rock_face_04}},
    side:T.DoubleSide,
    vertexShader:`
    attribute float rim;varying float bank;varying vec3 pos,N;
    void main(){
      pos=position;N=normal;bank=rim;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
    fragmentShader:fragmentLight+`
      uniform sampler2D stone,grain,rock;
      varying vec3 pos,N;varying float bank;
      void main(){
        vec3 n=normalize(N);
        vec2 uv=pos.xz*.19;
        vec2 local=vec2(pos.x+540.,pos.z);
        float g=texture2D(grain,uv*.84).r,rough=texture2D(grain,uv*4.2).r;
        float ice=texture2D(grain,uv*1.93+vec2(.367,.215)).r;
        vec3 frost=vec3(.466,.535,.656)+vec3(.49)*(g*.68+rough*.54+ice*.285-.391);
        vec3 tile=texture2D(stone,uv*.687).rgb*vec3(.743,.932,1.232);
        float altar=length(local+vec2(0.,75.));
        float plaza=min(length(local+vec2(0.,42.))-7.,length(local+vec2(0.,2.))-4.);
        float path=max(-pos.z-57.,max(pos.z+38.,abs(local.x)-2.87));
        float dust=1.-smoothstep(.162,.427,g*.64+rough*.22);
        float paved=1.-smoothstep(-.38,.29,min(altar-16.6,min(plaza,path))+g*2.7-1.);
        vec3 color=mix(frost,tile,paved*(1.-dust*.57));
        vec3 stoneColor=texture2D(rock,(pos.xz*.39+pos.y*vec2(.13,.21))).rgb;
        color=mix(stoneColor*vec3(.538,.681,.841),color,smoothstep(-.31,.27,bank));
        float loose=.09*pow(max(0.,rough*1.4),5.);
        float f=shade(pos+.029*n);
        vec3 lit=illuminate(color,pos,n,f);
        lit*=contactShade(pos)*(.968+.092*ice);
        float hoarfrost=smoothstep(.316,.553,g+ice*.315);
        lit*=mix(.924,1.061,hoarfrost);
        lit+=loose*vec3(.55,.79,.96)*(1.-paved);
        gl_FragColor=vec4(air(lit,pos),1.);
      }`
  });
  const shelf=new T.Mesh(g,mat);
  shelf.userData.landscape='snow';shelf.renderOrder=23;
  root.add(shelf);
}

import {aura} from './effects.js';

// A belt of glaciated peaks. Two frequency bands give each ridge a different
// silhouette. Altitude and slope together decide where the snow can cling.
function glacier(root){
  const g=new T.BufferGeometry(),p=[],idx=[];
  const w=484,l=37;
  for(let j=0;j<=l;j++)for(let i=0;i<=w;i++){
    const a=TAU*i/w,k=j/l;
    const dx=sin(a)*.79,dz=-cos(a)*1.12,d=54+k*126;
    const x=dx*d,z=dz*d-42;
    const v=fbm(x*.017,z*.017);
    let y=4.2+v*22+14.2*(1-abs(noise(x*.065,z*.065)))+fbm(x*.116,z*.116)*8.46;
    const ranges=1.5+22*abs(fbm(x*.019+5,z*.02));
    y+=ranges*smooth(0,.369,k);
    y-=11*smooth(.0,.48,-dz)*smooth(.56,.05,abs(dx));
    y=y*smooth(0,.24,k)-32*smooth(.18,0,k)-18*smooth(.67,1,k);
    p.push(PX+x,y,z);
    if(i&&j){
      const A=i+j*(w+1),B=A-1,C=A-w-1,D=C-1;
      idx.push(D,B,C,B,A,C);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...U,rock:{value:textures.rock_face_04}},
    vertexShader:`
    varying vec3 P,N;
    void main(){
      P=position;N=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    varying vec3 P,N;
    uniform sampler2D rock;
    uniform float storm;
    void main(){
      vec3 n=normalize(N);
      if(n.y<0.)n=-n;
      float fissure=texture2D(rock,(P.xz+P.yy*.389)*.054).r;
      float snow=smoothstep(.851,1.3,n.y+P.y*.017+fissure*.63);
      float sun=max(0.,dot(n,normalize(vec3(-.821,.358,-.347))));
      float d=distance(P,cameraPosition);
      vec3 c=mix(vec3(.052,.109,.212)*(.75+fissure),vec3(.431,.595,.804),snow)*(.371+sun*.895);
      float mist=clamp(.19+(d-67.)*.00327,.13,.77);
      float floorFog=1.-smoothstep(-11.,9.,P.y);
      c=mix(c,mix(vec3(.207,.346,.498),vec3(.437,.642,.749),floorFog),max(mist,floorFog));
      gl_FragColor=vec4(c*mix(vec3(1.),vec3(.971,.677,.952),storm),1.);
    }`
  });
  const glacier=new T.Mesh(g,mat);
  glacier.userData.landscape='glacier';glacier.renderOrder=8900;
  root.add(glacier);
}

// Irregular sprays of needles beneath a layer of wind-blown snow. Every branch
// has a ridgeline so the hanging tips catch the moonlight from one side.
function fir(env,u,z,h){
  const {s,r}=env,x=PX+u,y=height(x,z)-.39;
  const trunk=s.batch('bark_brown_02',x,z),b=s.batch('',x,z,{double:true,kind:'needles'});
  const lean=r(-.059,.059);
  trunk.rod(0x677381,V(x,y-.13,z),V(x+lean*h,y+h,z),h*.029,.022,8,2);
  if(peakEdge(x,z)>.09)block(x,z,.026*h+.057,h,y,'tree');
  const basal=.15+r(0,.086),layers=h>6?14:10;
  for(let j=0;j<layers;j++){
    const t=j/layers;
    const y0=y+h*(basal+t*(1-basal));
    const radius=h*(1-t*.93)*r(.152,.227);
    const top=V(x+lean*(y0-y),y0+h*.1,z);
    const n=7+Math.round(r(0,4)),angle=r(0,TAU);
    for(let i=0;i<n;i++){
      const a=TAU*i/n+angle,dx=sin(a),dz=cos(a),len=r(.54,1.13)*radius,breadth=len*r(.14,.37);
      const tip=V(top.x+dx*len,y0-len*r(.035,.41),top.z+dz*len);
      const mid=V(top.x+dx*len*.54,y0+h*.034,top.z+dz*len*.54);
      const left=V(mid.x+dz*breadth,y0-.04,mid.z-dx*breadth);
      const right=V(mid.x-dz*breadth,y0-.05,mid.z+dx*breadth);
      const base=V(top.x,y0-h*.045,top.z);
      let c=blend(0x122636,0x214350,r());
      b.quad(base,right,tip,left,c);
      const frost=scale(snow,r(.62,.95));
      const cap=tip.clone().lerp(mid,r(.076,.29));cap.y+=.039;
      if(r()<.149)c=0x203f48;else c=frost;
      b.quad(top,left,cap,mid,c);b.quad(top,mid,cap,right,scale(c,.83));
      for(let j=0;j<4;j++){
        const side=j%2?left:right;
        const lip=mid.clone().lerp(side,.36+.126*j);
        const point=tip.clone().lerp(lip,.24+.088*j);
        const needle=lip.clone().lerp(side,.43);
        needle.y-=r(.06,.21);needle.x+=dx*len*r(.167,.474);needle.z+=dz*len*r(.148,.437);
        b.quad(lip,side,needle,point,0x163542);
      }
    }
  }
}
function scree(env,u,z,r,h,crystal=false){
  const x=PX+u,y=height(x,z)-.24,shape=env.s.batch('rock_face_04',x,z),b=env.s.batch('',x,z);
  if(peakEdge(x,z)>.1&&h>.73)block(x,z,r*.776,h+.12,y);
  if(crystal){
    for(let i=0;i<6;i++){
      const a=i*2.39,bend=i===0?.12:env.r(.47,1.72),len=h*(i?env.r(.342,.84):1);
      const tip=V(x+sin(a)*bend*r,y+len,z+cos(a)*bend*r),base=V(x+sin(a)*r*.42,y,z+cos(a)*r*.42);
      const cut=tip.clone().lerp(base,.228);
      b.rod(0x4ab5cb,base,cut,r*.236,r*.251,5);
      b.rod(0xaffdff,cut,tip,r*.251,0,5);
    }
  }else{
    const c=scale(0x92a6b0,env.r(.78,1.06)),n=7;
    const dx=env.r(-.4,.4)*r,dz=env.r(-.28,.28)*r;
    const path=[[y-1,r*.97,r,x,z],[y+h*.56,r*.76,r*.71,x+dx*.5,z+dz],[y+h*.79,r*.55,r*.57,x+dx,z+dz]];
    shape.loft(c,path,n,'stone',(p,a,j)=>{if(j===1)p.y+=h*.218*sin(a*3+dx);},true,0,TAU,.42);
    b.loft(scale(snow,.873),[[y+h*.671,r*.626,r*.674,x+dx,z+dz],[y+h*.821,r*.588,r*.616,x+dx,z+dz],[y+h*.94,r*.273,r*.223,x+dx*.8,z+dz]],n);
  }
}
function forest(env){
  const {r}=env;
  for(let [x,z,h] of [
    [-6,-4.9,6.42],[-8.26,-6.8,7.6],[-7.44,-1,4.65],[8.6,-6.5,8],[6.58,-4,5.1],[9.1,-.38,4.63],[-5,4.09,4.32],[4.42,5.25,4.56],
    [-12.66,-11.6,6.1],[-19.64,-18.31,7.5],[-21.08,-20.56,6.47],[-19.29,-26.91,8],[-17,-28.43,6.67],
    [13.35,-11.65,7.58],[17.22,-14.77,6.31],[21.4,-19.11,4.99],[20.56,-27.25,5.43],[17.89,-28.9,7.841],
    [-7.44,-36.64,4.5],[7.6,-36.5,5.31],[-8.91,-43,6.2],[9.62,-41.07,8.15],[7.26,-47.33,5.21],
    [-7.49,-46.41,4.13],[19.1,-81,5.02],[-19.1,-80,6.74]
  ])fir(env,x,z,h);
  for(let [x,z,w,h,ice] of [
    [6.8,-1.7,1.83,2.1],[-7,-1.8,1.98,2.19],[-5.65,-4.1,.71,2.36,true],[6.16,-5.51,.56,1.87,true],
    [-16.86,-14.87,2.58,2.91],[-19.19,-21,1.14,3.8,true],[-16.44,-28.92,1.28,1.94],
    [18.1,-16.44,2.46,3.82],[19.77,-26.16,1.74,2.7],[-2.08,-10.9,.773,2.7,true],
    [2.4,-10.77,.6,1.86,true],[-6.93,-45.45,3.03,4.56],[6.8,-38.1,1.06,2.21,true],
    [8.4,-41,1.81,3.34],[-6.88,-37.4,.76,1.98,true],[-6.16,-44.3,.74,2.68,true],
    [-2.84,6.83,1.21,3,true],[2.99,6.51,.94,2,true]
  ])scree(env,x,z,w,h,ice);
  for(let i=0;i<1260;i++){
    const x=r(-24,24),z=r(-56,9),edge=peakEdge(PX+x,z);
    if(edge>-.65&&edge<1.46){
      let size=r(.095,.97);
      scree(env,x,z,size,size*r(.38,1.08)+.15);
    }
  }
}


function orrery(parent,x,y,z,k,small=false){
  const root=group(parent,x,y,z);
  root.scale.setScalar(k);
  const equator=group(root),orbit=group(root),face=group(root);
  const fixed=new Batch(),e=new Batch(),o=new Batch(),core=new Batch(),rays=new Batch();
  ring(fixed,bronze,0,0,0,1.34,.056);
  ring(fixed,bright,0,0,0,1.245,.02);
  ring(fixed,bright,0,0,0,1.398,.013);
  const spokes=small?20:52;
  for(let i=0;i<spokes;i++){
    const a=TAU*i/spokes,dx=sin(a),dy=cos(a),tick=i%4===0;
    const A=V(1.256*dx,1.256*dy,0),B=V(dx*(tick?1.637:1.393),dy*(tick?1.637:1.393),0);
    fixed.rod(tick?bright:bronze,A,B,tick?.059:.026,tick?.001:.025,5);
    if(tick)fixed.ball(ice,dx*1.347,dy*1.347,.041,.045,.045,.04,0,0,0,false);
  }
  ring(e,bright,0,0,0,1.12,.032,.7);
  ring(e,bronze,0,0,0,1.16,.031,.7);
  ring(o,silver,0,0,0,.878,.029,-.54);
  ring(o,bright,0,0,0,.768,.024,0,.53);
  for(let j=0;j<4;j++){
    const a=PI*j/2,sz=j===0?.12:.074;
    e.ball(j===0?bright:bronze,1.12*cos(a),1.12*sin(a)*cos(.7),1.12*sin(a)*sin(.7),sz,sz,sz,0,0,0,false);
    o.rod(silver,V(.42*cos(a),.42*sin(a),0),V(.907*cos(a),.907*sin(a),0),.018,.031,6);
  }
  ring(o,bright,0,0,0,.484,.038);
  core.add(new T.OctahedronGeometry(.309),0xbef9ff,0,0,0,0,.49,0,.91,1.49,.91);
  for(let j=0;j<8;j++){
    const a=TAU*j/8,size=j%2?.336:.56;
    rays.rod(ice,V(),V(sin(a)*size,cos(a)*size,0),j%2?.06:.11,0,5);
  }
  const m=surface('');
  fixed.mesh(root,m);e.mesh(equator,m);o.mesh(orbit,m);
  const mote=new T.MeshBasicMaterial({color:0xb5f9ff});
  core.mesh(face,mote);rays.mesh(face,mote);
  aura(face,0,0,.08,4.35,4.35,0x42caff,1.6);
  aura(face,0,.023,.24,4.21,.34,0x62feff,2);
  return {root,update(t,live){
    face.visible=live;
    orbit.rotation.y=live?t*.876:.49;
    orbit.rotation.z=live?t*.298:0;
    equator.rotation.y=live?-t*.427:0;
    face.rotation.y=t*1.16;
    face.scale.setScalar(1+.068*sin(t*3.79));
  }};
}
function starGate(parent,site,cam){
  const {x,z}=site,y=height(x,z);
  const base=group(parent,x,y,z);
  const b=new Batch();
  for(let i=0;i<3;i++)b.cyl(i===1?bronze:steel,0,.074+i*.113,0,1.32-.171*i,1.29-.165*i,.129,12);
  for(let sign of [-1,1]){
    const a=V(sign*.52,.31,0),top=V(sign*.917,1.46,0);
    b.rod(steel,a,top,.131,.071);b.rod(bright,a,top,.048,.03,6);
    b.cyl(bronze,top.x,1.46,0,.144,.139,.29,10,PI/2);
    b.cyl(bright,top.x,1.46,0,.082,.08,.314,10,PI/2);
  }
  b.mesh(base,surface(''));
  const dial=orrery(base,0,1.46,0,.681,true);
  return (g,t,buf)=>{
    const active=site===homeward||g.save.bells.includes('east');
    // Keep an astrolabe directly behind a new arrival out of the camera.
    base.visible=dist(g.p,site)<34&&dist(cam.position,site)>1.86;
    if(base.visible){
      dial.update(t,active);
      if(active)for(let i=0;i<25;i++){
        const f=(t*.373+i*.697)%1,a=TAU*f+i*13.19;
        buf.dot(x+sin(a)*.59,y+.49+f*2.52,z+cos(a)*.59,.097,[.33,.81,1],sin(PI*f));
      }
    }
  };
}
function watchLight(env,u,z,h=1.19){
  const x=PX+u,y=height(x,z),b=env.s.batch('',x,z);
  b.cyl(steel,x,y+.42*h,z,.31,.173,.954*h,8);
  b.cyl(bronze,x,y+.119,z,.436,.377,.246,8);
  b.cyl(bright,x,y+h-.085,z,.222,.329,.184,8);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    b.rod(bronze,V(x+.29*sin(a),y+h,z+.29*cos(a)),V(x+.122*sin(a),y+h+.616,z+.122*cos(a)),.03,.026,5);
  }
  b.cyl(steel,x,y+h+.671,z,.227,.072,.22,6);
  b.cyl(bright,x,y+h+.844,z,.079,0,.264,6);
  b.ball([1.88,1.45,.46],x,y+h+.233,z,.136,.301,.145,0,0,0,false);
  block(x,z,.261,h+.895,y);
  env.candles.push({x,y:y+h+.234,z});
}
function remains(env){
  const {s,r}=env;
  pyre(env,shrines[4]);pyre(env,shrines[5]);
  const b=s.batch('castle_brick_01',PX,-23),m=s.batch('',PX,-23),stone=0xafbbbf;
  b.cyl(stone,PX,-8.51,-23,3.8,2.1,22.72,12,0,.12,0,3.77);
  for(let j=0;j<4;j++)b.cyl(stone,PX,2.96+j*.349,-23,2.07+j*.287,2.44+j*.287,.371,12,0,.12,0,3.77);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    m.cyl(steel,PX+2.32*sin(a),.56,-23+2.32*cos(a),.062,.273,5.75,6);
  }
  for(let sign of [-1,1]){
    m.rod(bronze,V(PX+sign*1.57,4,-23),V(PX+sign*3.12,8.15,-23),.33,.12,8);
    m.rod(bright,V(PX+sign*2.43,4,-23),V(PX+sign*3.09,10,-23),.15,.01,8);
    m.ball(bright,PX+sign*3.02,8.09,-23,.227);
    gateway(env,PX+sign*8.46,2.01,-11.78,5.29,6.35,.405,-sign*.761,sign<0?.711:1);
    gateway(env,PX+sign*8.67,6.12,-32.18,5.04,7.36,.452,sign*.667,sign<0?1:.753);
    watchLight(env,sign*3.82,-9.6);
    watchLight(env,sign*6.79,-20.4,1.41);
    watchLight(env,sign*10.15,-25.15,.956);
    watchLight(env,sign*4.06,-35.89,1.461);
    const q=s.batch('rock_face_04',PX,-54);
    for(let i=0;i<7;i++){
      const z=-50.62-i*1.177,x=PX+sign*4.19;
      q.box(0x8597ab,x,8.787,z,.521,.836,1.19,0,0,0,1.18);
      q.box(snow,x,9.246,z,.676,.167,1.196,0,0,0,1.18);
      if(i%3===0)watchLight(env,x-PX,z,.911);
    }
  }
  gateway(env,PX,8.54,-49.7,7.41,8.42,.732,0,1);
  // A tilted gnomon points at the eastern satchel. A broken arcade and
  // a half-buried lunar dial mark the other spur.
  const pedestal=s.batch('monastery_stone_floor',PX+19,-22);
  for(let j=0;j<3;j++){
    pedestal.cyl(stone,PX+20.75,4.44+.274*j,-22.67,1.91-.17*j,1.81-.17*j,.33,12,0,.12,0,2.18);
  }
  const staff=s.batch('',PX+20,-22);
  staff.rod(bronze,V(PX+20.72,5.21,-22.66),V(PX+23.17,10.66,-22.66),.29,.031,9);
  for(let j=1;j<=4;j++)ring(staff,j%2?bright:bronze,PX+20.72,5.282,-22.66,.334*j,.022,PI/2,0,0,32);
  block(PX+20.75,-22.67,.88,2.25,4.45);
  gateway(env,PX-20.34,4.45,-22.46,4.52,6.89,.622,PI*.5,.716);
  const scope=s.batch('',PX-20,-22);
  ring(scope,bronze,PX-20.39,5.31,-22.72,2.06,.139,.42,PI*.5);
  ring(scope,bright,PX-20.39,5.31,-22.72,1.84,.041,.42,PI*.5);
  block(PX-20.32,-22.7,.67,2.42,4.43);
  return orrery(env.fx,PX,8.087,-23,2.13);
}


function observatory(env){
  const center=summit.z,y=height(PX,center),b=env.s.batch('',PX,center);
  
  for(let i=0;i<32;i++){
    const angle=i*TAU/32;
    const mark=(rad,dy=0)=>V(PX+rad*sin(angle),y+.022+dy,center+rad*cos(angle));
    b.rod(0x877345,mark(4.75),mark(i%4===0?15.7:8.51),.056,.012,4);
    b.rod(bright,mark(12.54),mark(i%4===0?10.3:11.93),.165,0,4);
    if(i%2===0&&i!==0){
      const o=mark(18.86);
      const h=i%8===0?8.47:i%4===0?6.73:4.63;
      column(env,o.x,y-.32,o.z,.691,h,i%4!==0,i%4===0,false);
      if(i%4===0){
        ring(b,bright,o.x,y+h+3.26,o.z,1.52,.066,0,angle);
        ring(b,bronze,o.x,y+h+3.26,o.z,1.696,.07,0,angle);
        env.candles.push({x:o.x,y:y+h+3.26,z:o.z,blue:true});
      }
    }
  }
  for(const [rad,w,c] of [[4.13,.061,bright],[4.4,.134,bronze],[4.71,.024,bright],[12.72,.091,bronze],[13.07,.041,bright],[15.78,.094,bright],[16.29,.223,bronze]]){
    ring(b,c,PX,y+.009,center,rad,w,PI/2,0,0,104);
  }
  const front=V(PX,8.74,-93.8);
  const z=front.z-9.78;
  const wall=env.s.batch('castle_brick_01',PX,z),trim=env.s.batch('',PX,z);
  for(let k=0;k<5;k++)wall.cyl(0xa6b8c2,PX,4.14+k*.923,z,14-.4*k,13.711-.4*k,.956,18,0,.197,0,3.8);
  wall.cyl(0x8e9ba8,PX,-6.14,z,12.58,12.13,22,18,0,.197,0,4.28);
  const h=14.76,R=11.36,roof=y+h;
  for(let i=0;i<16;i++){
    const a=TAU*(i+.5)/16,x=PX+sin(a)*R,Z=z+cos(a)*R;
    column(env,x,y-.25,Z,.787,h-.28,false,false,false);
    const v=a+PI/16;
    arch(env,PX+sin(v)*R*.981,y+.14,z+cos(v)*R*.981,3.834,15.46,.441,.82,v);
    if(i%2===0){
      trim.cyl(bronze,x,roof+2.356,Z,.491,.095,3.99,8);
      trim.cyl(bright,x,roof+5.366,Z,.112,0,2.3,8);
    }
    const p=f=>V(PX+R*cos(f)*sin(a),roof+.96+sin(f)*9.5,z+R*cos(f)*cos(a));
    for(let k=0;k<14;k++)trim.rod(k%7?bronze:bright,p(k*PI/28),p((k+1)*PI/28),.19,.152,6);
  }
  for(const t of [0,.16,.53,.962,1.37]){
    ring(trim,bronze,PX,roof+.96+sin(t)*9.5,z,R*cos(t),t?.16:.36,PI/2);
    ring(trim,bright,PX,roof+1.24+sin(t)*9.5,z,R*cos(t),.056,PI/2);
  }
  trim.cyl(bronze,PX,roof+11.52,z,1.31,.31,3.16,10);
  trim.cyl(bright,PX,roof+15.3,z,.41,.026,5.17,8);
  for(let side of [-1,1]){
    for(let i=0;i<5;i++){
      const x=PX+side*(14.3+2.153*i),z2=z+.742*i*i,H=[21,16,12,8.8,15.3][i],w=i%2?1.029:1.481;
      wall.cyl(0x9caab1,x,(H-2)*.5,z2,w*1.41,w,H+16,8,0,.32,0,3.7);
      trim.cyl(steel,x,H+9.16,z2,w*1.22,.263,4.48,8);
      trim.cyl(bright,x,H+13.19,z2,.245,0,3.75,8);
    }
  }
  return orrery(env.fx,PX,roof-1.42,z,6.11);
}

// The two arms use the combat simulation's exact angle, height and length.
// A thin stationary warning line precedes a widening, moving ribbon of light.
function makeRay(parent){
  const ray=group(parent),u={time:U.time,live:{value:0},charge:{value:0}};
  const m=new T.ShaderMaterial({
    ...add,forceSinglePass:true,uniforms:u,
    vertexShader:`
      varying vec2 uv0;
      void main(){
        uv0=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float time,live,charge;varying vec2 uv0;
      void main(){
        vec2 p=uv0-.5;
        float a=abs(p.x)*2.;
        float flow=sin(abs(p.y)*230.-time*17.);
        float core=exp(-a*45.);
        float falloff=exp(-a*a*11.);
        float heat=(.5+.2*flow)*falloff+core*2.15+exp(-a*a*127.);
        vec3 beam=mix(vec3(.157,.723,1.),vec3(.8,1.,1.),core);
        vec3 c=mix(vec3(1.,.559,.126),beam,live);
        float pre=(.24+.705*charge)*(core*2.4+.158*falloff+.189*exp(-a*a*170.));
        gl_FragColor=vec4(c,mix(pre,heat,live)*(1.-smoothstep(.48,.5,abs(p.y))));
      }`
  });
  const g=new T.PlaneGeometry(1.34,2);
  for(let j=0;j<3;j++){
    const arm=new T.Mesh(g,m);arm.rotation.order='ZXY';arm.rotation.x=PI*.5;arm.rotation.z=j*PI/3;
    arm.renderOrder=12;ray.add(arm);
  }
  return (g,t,buf)=>{
    const h=g.hazards.find(h=>h.kind==='ray');
    ray.visible=!!h;if(!h)return;
    const live=h.t>=h.delay;
    u.live.value=live?1:0;u.charge.value=clamp(h.t/h.delay);
    ray.position.set(h.x,h.y+.297,h.z);
    ray.rotation.y=-h.angle;ray.scale.z=h.radius;
    const c=live?[.31,.941,1]:[.97,.587,.145],dx=sin(h.angle),dz=-cos(h.angle);
    for(let i=0;i<84;i++){
      const q=(i*.57254+t*.447)%1,s=(i%2?1:-1)*q*h.radius;
      const len=(i*8.3514+t*.682)%1;
      buf.dot(h.x+s*dx,h.y+.24+len*(live?.61:.184),h.z+s*dz,.157*(1.-len),c,live?.92:.57);
    }
  };
}
export function createRime(env,renderer){
  const root=group(env.fx),props=group(env.fx),s=new Scenery(props);
  renderer.northProps=props;
  const local={...env,s,fx:root,r:rand(34),candles:[]};
  const rise=starGate(env.fx,starwell,renderer.cam);
  const leave=starGate(root,homeward,renderer.cam);
  polarSky(root);glacier(root);surfaceOfSnow(root);
  const clock=remains(local),sphere=observatory(local);
  forest(local);
  const ray=makeRay(root);
  const snowflakes=Array.from({length:385},()=>({
    x:local.r(0,27),z:local.r(0,27),y:local.r(0,11),v:local.r(.58,1.76),size:local.r(.022,.082)
  }));
  s.done();
  root.visible=props.visible=false;
  return (g,t,buf)=>{
    root.visible=props.visible=g.alpine;
    rise(g,t,buf);
    if(!g.alpine)return;
    ray(g,t,buf);leave(g,t,buf);
    clock.update(t,true);sphere.update(t*.572,true);
    const {p}=g;
    for(const light of local.candles){
      const {x,y,z,blue}=light;
      const d=dist(light,p);
      if(d>57)continue;
      const c=blue?[.327,.736,1]:[1,.476,.123];
      buf.dot(x,y,z,blue?4.7:2.86,c,blue?1:.797+.046*sin(t*7+x));
      buf.dot(x,y,z,blue?1.49:.704,blue?[.494,1,1]:[1,.88,.493],1.175);
    }
    for(const f of snowflakes){
      const x=p.x+(f.x-p.x+t*.593+.319*sin(f.z+t*f.v)+1080)%27-13.5;
      const z=p.z+(f.z-p.z+.316*cos(t*.483+f.x)+135)%27-13.5;
      const y=p.y+9-((t*f.v+p.y-f.y+55)%11);
      const fade=smooth(14,8,hypot(x-p.x,z-p.z))*smooth(9,7,y-p.y);
      buf.dot(x,y,z,f.size,[.771,.919,1],.876*fade);
    }
  };
}

