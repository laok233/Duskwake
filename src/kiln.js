import * as T from 'three';
import {PI,TAU,sin,cos,min,max,abs,hypot,smooth,clamp,mix,floor,rand,dist} from './math.js';
import {FX,lift,cage,sluice,shrines,vents,block,height,kilnDeck as Y} from './land.js';
import {Batch,Scenery,group,V,color,scale,cylinder} from './geometry.js';
import {pyre} from './architecture.js';
import {U,surface} from './render.js';
import {configureProps} from './detail.js';
import {ventState,fireAngle} from './furnace.js';

const iron=0x26222c,slate=0x434051,rust=0x6a3726,bronze=0xad6e3a,brass=0xdc9951,
  gold=0xf5c76d,basalt=0x605265,soot=0x16131e,heat=[1.43,.307,.034],hot=[1.987,.839,.164];
const hoop=(b,c,x,y,z,r,w=.045,rx=PI/2,ry=0,rz=0,n=28)=>{
  b.add(new T.TorusGeometry(r,w,5,n),c,x,y,z,rx,ry,rz);
};
const to=(x,y,z,dir,r)=>V(x+sin(dir)*r,y,z+cos(dir)*r);

// Two octaves of animated flow read a repeating, prefiltered turbulence field.
// Building the tile on first entry avoids noise loops on every molten pixel.
function turbulence(){
  const n=384,r=rand(718),data=new Uint8Array(n*n*4);
  const a=new Float32Array(n*n),q=new Float32Array(n*n);
  for(let f=4;f<=256;f*=2){
    const val=Float32Array.from({length:f*f},()=>r(-1,1));
    const amp=.56*Math.pow(4/f,.69);
    for(let j=0;j<n;j++){
      const v=j*f/n,y=floor(v),y0=y*f,y1=(y+1)%f*f,t=smooth(0,1,v-y);
      for(let i=0;i<n;i++){
        const u=i*f/n,x=floor(u),x1=(x+1)%f,k=j*n+i,s=smooth(0,1,u-x);
        const w=mix(mix(val[x+y0],val[x1+y0],s),mix(val[x+y1],val[x1+y1],s),t);
        a[k]+=w*amp;
        if(f>=16)q[k]+=w*amp;
      }
    }
  }
  for(let k=0;k<a.length;k++){
    data[k*4]=clamp(a[k]*.64+.5)*255;
    data[k*4+1]=clamp(q[k]*1.62+.5)*255;
    data[k*4+2]=clamp(.24+1.24*abs(q[k])+abs(a[k])*.341)*255;
    data[k*4+3]=255;
  }
  const tex=new T.DataTexture(data,n,n,T.RGBAFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
function skyAndSea(root,tile){
  const sky=new T.ShaderMaterial({
    uniforms:{...U,noiseMap:{value:tile}},
    side:T.BackSide,depthWrite:false,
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
      uniform sampler2D noiseMap;
      void main(){
        vec3 v=normalize(ray);
        float a=atan(v.x,-v.z)*.15915494+.5;
        float h=asin(clamp(v.y,-1.,1.));
        vec2 uv=vec2(4.*a,h*.813);
        vec3 d=texture2D(noiseMap,uv+vec2(time*.0041,-time*.0077)).rgb;
        vec3 wisps=texture2D(noiseMap,uv*2.+vec2(.17*d.g+time*.008,-time*.009)).rgb;
        float thick=d.r*.78+wisps.g*.45;
        float red=smoothstep(.22,.85,thick+.12*h);
        float smoke=smoothstep(.161,.89,thick-.17+h*.84);
        vec3 sunset=mix(vec3(1.,.51,.086),vec3(.959,.204,.069),red);
        vec3 carbon=mix(vec3(.495,.196,.181),vec3(.196,.154,.231),smoke);
        vec3 base=mix(sunset,carbon,smoothstep(.04,.51,h+.21*thick-.028));
        base=mix(base,vec3(.043,.047,.094),smoothstep(.07,.88,h*.65+smoke*.4));
        float vein=smoothstep(.63,.9,1.-abs(thick-.42)*2.)*(1.-smoothstep(.21,.5,h));
        base+=vein*vec3(.31,.105,.021);
        // A bank of ochre light under the ash cloud where the valley used to be.
        float glow=pow(max(0.,dot(v,normalize(vec3(-.57,.14,-1.)))),13.);
        base+=glow*vec3(.58,.278,.078)*(1.-smoke*.62);
        base*=1.-storm*vec3(.06,.232,.19);
        gl_FragColor=vec4(base,1.);
      }`
  });
  const heavens=new T.Mesh(new T.SphereGeometry(3,40,26),sky);
  heavens.renderOrder=9900;heavens.frustumCulled=false;root.add(heavens);
  const molten=new T.ShaderMaterial({
    uniforms:{...U,noiseMap:{value:tile}},
    vertexShader:`
      varying vec3 point;
      uniform float time;
      void main(){
        point=position;
        point.y+=.113*sin(position.x*1.07+time)*cos(position.z+time*.79);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
      }`,
    fragmentShader:`
      varying vec3 point;
      uniform sampler2D noiseMap;
      uniform float time;
      void main(){
        vec2 p=point.xz;
        vec2 uv=p*.039;
        vec3 a=texture2D(noiseMap,uv*.63+vec2(time*.008,time*.010)).rgb;
        vec3 b=texture2D(noiseMap,uv*1.3+vec2(a.g*.124-time*.0062,a.r*.137+time*.0095)).rgb;
        vec3 c=texture2D(noiseMap,uv*3.1+a.gr*.175).rgb;
        float line=abs(.52-(a.r*.38+b.r*.52+c.g*.1));
        float l=1.-smoothstep(.01,.159,line);
        vec3 r=mix(vec3(.125,.053,.077),vec3(.477,.063,.071),l+.286*c.g);
        r=mix(r,vec3(1.48,.232,.005),smoothstep(.33,.87,l));
        r+=vec3(.825,.576,.117)*pow(l,6.)+vec3(.233,.175,.057)*c.b*l;
        float d=distance(point,cameraPosition);
        r=mix(r,vec3(.832,.247,.097),smoothstep(25.,103.,d));
        gl_FragColor=vec4(r,1.);
      }`
  });
  const plane=new T.PlaneGeometry(403,403,40,40);
  plane.rotateX(-PI/2);plane.translate(FX,-3.3,-50);
  root.add(new T.Mesh(plane,molten));
}

// The kiln contains long chains, catwalks and extremely thin inlaid rings.
// Simplifying these as one mesh can weld a railing to the deck and erase the
// warning grates. Build a second, cheaper version from the same primitives.
class Ironwork extends Batch{
  constructor(){
    super(surface('',{double:true}));
    this.light=new Batch();
  }
  add(g,...args){
    if(!g.userData.link){
      let proxy=g;
      const p=g.parameters;
      if(g.type==='CylinderGeometry'){
        const sides=p.radialSegments;
        proxy=cylinder(p.radiusTop,sides<=8?5:min(18,Math.ceil(sides*.62)));
      }else if(g.type==='TorusGeometry'){
        const {radius:r,tube:w,tubularSegments:n}=p;
        if(r>2){
          // A flat strip of bronze retains the floor pattern at low resolution.
          proxy=new T.RingGeometry(r-w,r+w,max(24,Math.round(n*.55)));
          this.light.add(proxy,...args.slice(0,4),-PI/2);
          return super.add(g,...args);
        }
        proxy=new T.TorusGeometry(r,w,3,max(9,Math.ceil(n*.48)));
      }else if(g.type==='SphereGeometry'){
        proxy=new T.OctahedronGeometry(1);
      }
      this.light.add(proxy,...args);
    }
    return super.add(g,...args);
  }
  mesh(parent){
    const o=super.mesh(parent);
    o.userData.performance=this.light.geo();
    return o;
  }
}
function metal(){return new Ironwork();}
function fireMaterial(noiseMap){
  return new T.ShaderMaterial({
    uniforms:{...U,noiseMap:{value:noiseMap}},side:T.DoubleSide,
    vertexShader:`
      attribute vec3 color;
      varying vec3 world,C;
      varying vec2 st;
      void main(){
        C=color;st=uv;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D noiseMap;
      uniform float time;
      varying vec3 world,C;
      varying vec2 st;
      void main(){
        vec3 c=texture2D(noiseMap,st*vec2(.31,.028)+vec2(0.,time*.13)).rgb;
        float d=distance(world,cameraPosition);
        float v=.23+c.g*.8+c.r*.74;
        vec3 base=mix(vec3(.71,.091,.03),C,clamp(v-.217,0.,1.));
        base+=vec3(.332,.465,.235)*smoothstep(1.09,1.33,v);
        gl_FragColor=vec4(mix(base,vec3(.913,.274,.14),smoothstep(11.,144.,d)),1.);
      }`
  });
}

// Each link follows the derivative of the sagging chain.
function chain(b,a,t,gauge=.082,sag=0){
  const n=max(3,floor(hypot(a.distanceTo(t),2*sag)/(gauge*4.32)));
  const angle=Math.atan2(t.x-a.x,t.z-a.z);
  const q=new T.TorusGeometry(1,.294,4,7);
  if(b.light){
    q.userData.link=true;
    const steps=sag?min(n,10):1;
    let prev=a;
    for(let i=1;i<=steps;i++){
      const end=a.clone().lerp(t,i/steps);
      end.y-=sin(i/steps*PI)*sag;
      b.light.rod(i%2?iron:rust,prev,end,gauge*.986,gauge*.986,4);
      prev=end;
    }
  }
  for(let j=0;j<n;j++){
    const u=(j+.5)/n;
    const c=a.clone().lerp(t,u);
    c.y-=sin(u*PI)*sag;
    const tilt=Math.atan2(hypot(t.x-a.x,t.z-a.z),t.y-a.y-PI*sag*cos(u*PI));
    const dir=V(sin(tilt)*sin(angle),cos(tilt),sin(tilt)*cos(angle));
    const rot=new T.Quaternion().setFromUnitVectors(V(0,1,0),dir);
    rot.multiply(new T.Quaternion().setFromAxisAngle(V(0,1,0),j%2?PI*.5:0));
    b.add(q,j%2?iron:rust,c.x,c.y,c.z,rot,0,0,gauge*1.62,gauge*2.71,gauge*1.3);
  }
}
function disk(b,c,x,y,z,r,repeat,segments=56){
  const col=color(c);
  const vertex=(x,z)=>b.vert(x,y,z,0,1,0,x/repeat,z/repeat,col);
  const base=b.p.length/3;
  vertex(x,z);
  for(let i=0;i<=segments;i++){
    const u=TAU*i/segments;
    vertex(x+r*sin(u),z+r*cos(u));
    if(i>0)b.i.push(base,base+i,base+i+1);
  }
}

function deck(env,u,z,r){
  const {s}=env,x=FX+u;
  const rock=s.batch('rustic_stone_wall',x,z),pave=s.batch('monastery_stone_floor',x,z,{kind:'fire-deck'});
  const b=metal();
  const n=r>14?48:r>8?32:24;
  rock.cyl(0x958074,x,-2.61,z,r*.839,r*.969,7.36,n,0,0,0,3.8);
  b.cyl(iron,x,Y-.389,z,r*.975,r+.03,.61,n);
  b.cyl(bronze,x,Y-.26,z,r+.046,r+.046,.11,n);
  b.cyl(slate,x,Y-.11,z,r,r,.204,n);
  disk(pave,0xcac0b9,x,Y+.001,z,r,5.91,n);
  for(const [k,w,c] of [[.989,.061,bronze],[.931,.042,brass],[.879,.021,bronze],[.493,.051,r>13?brass:bronze]]){
    hoop(b,c,x,Y-.001,z,r*k,w,PI/2,0,0,n*2);
  }
  for(let j=0;j<n;j++){
    const a=TAU*j/n;
    const mark=(rad,width,len,col)=>{
      const p=to(x,Y+.019,z,a,r*rad);
      b.box(col,p.x,p.y,p.z,width,.033,len,0,a);
    };
    mark(.957,.108,r*.066,brass);
    if(!(j%2))mark(.721,.041,r*.443,bronze);
    if(j%4===0){
      const o=to(x,0,z,a,r*.947);
      b.cyl(iron,o.x,-2.24,o.z,.97,.53,6.32,8);
      b.cyl(rust,o.x,.74,o.z,.834,.871,.235,8);
    }
    const p=to(x,Y+.042,z,a,r*.91);
    b.ball(gold,p.x,p.y,p.z,.066,.049,.066,0,0,0,false);
  }
  b.mesh(env.props);
}
function catwalk(parent,x,z,w,d,grates=false){
  const b=metal(),pave=new Batch(surface('grey_stone_path'));
  const cross=w>d,r=cross?w:d;
  b.box(iron,x,Y-.571,z,w,.918,d);
  b.box(slate,x,Y-.136,z,w,.15,d);
  pave.box(0xb69c91,x,Y-.058,z,w-.25,.108,d-.21,0,0,0,3.3);
  for(const sign of [-1,1]){
    const x0=x+(cross?0:sign*(w*.5-.219)),z0=z+(cross?sign*(d*.5-.219):0);
    b.box(bronze,x0,Y-.058,z0,cross?r:.257,.19,cross?.257:r);
    b.box(brass,x0,Y+.04,z0,cross?r:.067,.033,cross?.067:r);
    for(let i=0;i<floor(r/2);i++){
      const q=2*i-r/2+.63;
      const xx=x0+(cross?q:0),zz=z0+(cross?0:q);
      b.cyl(iron,xx,Y-.027,zz,.268,.213,.238,8);
      b.cyl(brass,xx,Y+.119,zz,.141,.095,.074,8);
    }
  }
  if(grates){
    for(let j=0;j<21;j++){
      const zz=z-d/2+.6+j*(d-1.2)/20;
      b.box(j%5?iron:bronze,x,Y+.008,zz,w-.6,.053,.123);
    }
    for(const zz of vents){
      b.box(iron,x,Y+.032,zz,w-.44,.072,1.46);
      for(let i=-12;i<=12;i++){
        const xx=x+i*.294;
        b.box(rust,xx,Y+.097,zz,.079,.085,1.39);
      }
    }
  }
  b.mesh(parent);pave.mesh(parent);
}

// In the valley the ore lift is a shallow recessed platform with two uprights.
// The cage uses a matching motif at the bottom of the shaft.
function oreLift(parent,site,inside){
  const root=group(parent,site.x,height(site.x,site.z)+.032,site.z);
  const c=metal(),b=metal(),ill=metal();
  const rx=inside?2.08:1.689;
  root.rotation.y=inside?PI:0;
  b.cyl(slate,0,-.116,0,rx,rx,.261,24);
  for(const [r,w] of [[rx,.083],[rx-.291,.032],[.68,.048],[.37,.03]])hoop(b,bronze,0,.033,0,r,w);
  for(const s of [-1,1]){
    const x=s*rx;
    b.cyl(iron,x,2.156,0,.139,.118,4.23,9);
    for(const dy of [.127,.324,1.96,2.29,3.98,4.126]){
      b.cyl(brass,x,dy,0,.193,.189,.092,8);
    }
    b.rod(iron,V(x,.32,-1),V(x,2.1,0),.084,.067,7);
    c.cyl(rust,x,4.16,0,.396,.396,.221,16,PI/2);
    hoop(c,brass,x,4.16,.124,.343,.066,0);
    for(let i=0;i<6;i++){
      const a=i*TAU/6;
      c.rod(brass,V(x,4.16,.134),V(x+.325*sin(a),4.16+.325*cos(a),.134),.028,.028,5);
    }
    chain(b,V(x*.949,.24,.167),V(x*.949,4.11,.167),.042);
    chain(b,V(x,4.16,-.116),V(0,4.34,-.116),.041,.41);
    for(let n=0;n<6;n++){
      const u=n*PI/6;
      const pos=to(0,.039,0,u*s,rx*.837);
      b.box(brass,pos.x,pos.y,pos.z,.07,.063,.331,0,u*s);
    }
  }
  b.box(iron,0,4.098,-.098,rx*2,.193,.182);
  b.box(brass,0,4.235,-.098,rx*2,.065,.201);
  hoop(b,bronze,0,3.522,0,.662,.093,0);
  hoop(ill,heat,0,3.522,.045,.528,.037,0);
  for(let i=-1;i<=1;i++){
    const dx=i*.259;
    const y=3.41-Math.abs(i)*.041;
    ill.rod(i?heat:hot,V(dx,y,0),V(dx,y+.451,0),.079,.012,6);
    ill.rod(i?heat:hot,V(dx,y,0),V(dx,y-.234,0),.079,.012,6);
  }
  hoop(ill,heat,0,.061,0,rx-.186,.046);
  b.mesh(root);c.mesh(root);const runes=ill.mesh(root);
  return (g,t,buf,cam)=>{
    const open=inside||g.save.bells.includes('west');
    root.visible=dist(g.p,site)<35&&dist(cam.position,site)>2.49;
    if(!root.visible)return;
    runes.visible=open;
    if(open)for(let i=0;i<44;i++){
      const u=(i*.417+t*.43)%1,a=i*11.87+t*.75;
      buf.dot(site.x+(rx-.22)*sin(a),root.position.y+.13+u*3.114,site.z+(rx-.22)*cos(a),.078,hot,.892*(1-u));
    }
  };
}
function wheel(parent){
  const root=group(parent,sluice.x,Y,sluice.z);
  root.rotation.y=-PI/2;
  const rotor=group(root,0,1.46,.21);
  const b=metal(),c=metal();
  b.cyl(iron,0,.188,0,1.051,.863,.389,10);
  b.cyl(rust,0,.419,0,.881,.736,.075,10);
  b.box(bronze,0,.966,-.28,.445,1.33,.23);
  b.cyl(iron,0,1.46,-.07,.222,.222,.791,12,PI/2);
  for(let i=0;i<8;i++){
    const a=TAU*i/8,point=r=>V(sin(a)*r,cos(a)*r,0);
    c.rod(brass,point(.167),point(1.298),.084,.048);
    c.rod(rust,point(.974),point(1.246),.102,.092);
    c.ball(gold,1.285*sin(a),1.285*cos(a),0,.085,.085,.103,0,0,0,false);
  }
  c.cyl(brass,0,0,.028,.312,.219,.246,14,PI/2);
  c.cyl(soot,0,0,.144,.139,.139,.073,12,PI/2);
  hoop(c,brass,0,0,0,.915,.082,0);
  hoop(c,brass,0,0,0,.675,.046,0);
  hoop(c,heat,0,0,.077,.914,.025,0);
  b.mesh(root);c.mesh(rotor);
  return (g,t,buf)=>{
    const k=g.save.sluice?smooth(0,1.188,g.time-g.raiseTime):0;
    rotor.rotation.z=3.773*PI*k;
    if(!g.save.sluice){
      for(let j=0;j<20;j++){
        const a=t+j/20*TAU;
        buf.dot(sluice.x-.41,Y+1.46+.76*sin(a),sluice.z+.76*cos(a),.13,[1,.725,.196],.68);
      }
      buf.dot(sluice.x-.43,Y+1.49,sluice.z,1.45,[1,.529,.134],.84);
    }
  };
}
function anvil(s,u,z,angle){
  const x=FX+u,b=s.batch('',x,z);
  const q=(dx,y,dz)=>V(x+cos(angle)*dx+sin(angle)*dz,Y+y,z-sin(angle)*dx+cos(angle)*dz);
  const box=(c,xx,yy,zz,w,h,d)=>{const a=q(xx,yy,zz);b.box(c,a.x,a.y,a.z,w,h,d,0,angle);};
  b.cyl(slate,x,Y+.336,z,.691,.625,.78,11);
  for(let y of [.186,.59])b.cyl(bronze,x,Y+y,z,.718,.718,.097,12);
  box(soot,0,.781,0,1.29,.21,.64);
  box(slate,0,1.019,0,.72,.44,.459);
  box(iron,.096,1.28,0,1.42,.235,.63);
  b.rod(iron,q(-.48,1.21,0),q(-1.33,1.36,0),.23,.022,10);
  box(bronze,.064,1.25,0,1.36,.044,.651);
  box(rust,.313,1.43,0,.091,.073,1.15);
  box(iron,.313,1.521,-.37,.613,.221,.208);
}

// Masonry furnaces are hollow at the mouth, with an iron crucible held below
// the chimney by a chain sling. The orange material flows down into the basin.
function foundryStack(env,u,z,k=1,dir=0){
  const x=FX+u,{s,stream,lights}=env;
  const b=s.batch('',x,z),wall=s.batch('castle_brick_01',x,z);
  const local=(i,y,j)=>V(x+k*(i*cos(dir)+j*sin(dir)),k*y,z+k*(-i*sin(dir)+j*cos(dir)));
  const box=(c,i,y,j,w,h,d)=>{const a=local(i,y,j);b.box(c,a.x,a.y,a.z,w*k,h*k,d*k,0,dir);};
  const cone=(layer,c,y,r,h,rt=r)=>layer.cyl(c,x,y*k,z,r*k,rt*k,h*k,10,0,dir+PI*.1,0,k*2.7);
  cone(wall,0x806566,1.97,4.13,15.2,3.54);
  cone(wall,0x887575,12.77,3.66,6.42,2.29);
  cone(wall,0x726368,20.23,2.25,8.64,1.83);
  for(const [h,r,w,c] of [[.5,4.14,.36,rust],[6.68,3.841,.73,iron],[7.2,3.81,.12,brass],
    [9.47,3.864,.33,bronze],[15,2.79,1,iron],[15.655,2.73,.21,bronze],[19.85,2.24,.79,iron],
    [23.68,2.36,.196,bronze],[24.078,2.412,.549,iron]]){
    cone(b,c,h,r,w);
  }
  for(let i=0;i<10;i++){
    const a=dir+TAU*i/10;
    const P=(d,y)=>to(x,y*k,z,a,d*k);
    const pt=P(3.64,8.49),cap=P(1.967,23.78);
    b.box(iron,pt.x,pt.y,pt.z,.723*k,2.314*k,.343*k,0,a);
    stream.box(heat,pt.x+sin(a)*.177*k,pt.y,pt.z+cos(a)*.177*k,.29*k,1.87*k,.124*k,0,a);
    b.rod(iron,P(3.941,-3.3),P(3.83,6.84),.477*k,.25*k,7);
    b.rod(rust,P(3.778,9.52),P(2.627,15.59),.276*k,.154*k,7);
    b.rod(bronze,cap,P(2.663,26.67),.334*k,.057*k,5);
    if(i%2===0)b.rod(iron,P(2.33,15.45),P(1.958,24.32),.251*k,.143*k,7);
  }
  box(iron,0,4.28,3.81,3.26,3.35,.76);
  box(soot,0,4.33,4.336,2.71,2.75,.71);
  for(let sign of [-1,1]){
    box(rust,sign*1.536,4.42,4.51,.45,3.457,.551);
    box(brass,sign*1.536,5.47,4.615,.53,.144,.51);
    box(iron,sign*1.292,3.08,5.34,.4,.79,2.21);
  }
  box(bronze,0,6.075,4.39,3.45,.29,1.23);
  box(iron,0,2.782,5.44,2.681,.514,2.33);
  for(let j=0;j<5;j++){
    const a=j*.136;
    const p=(s,v)=>local(s*(1.027-.057*j),5.41-8.8*v+a,4.82+1.123*smooth(.0,.248,v)+v*1.63-.097*j);
    for(let i=0;i<16;i++){
      const lo=i/16,hi=(i+1)/16;
      stream.quad(p(-1,hi),p(1,hi),p(1,lo),p(-1,lo),j===0?hot:heat,2.1);
    }
    const l=local(0,3.29,5.64);
    if(j===0)lights.push(l);
  }
  lights.push(local(0,25.276,0));
  cone(stream,heat,24.354,1.797,.09);
}
function skylines(env){
  const {s,r,root,stream}=env;
  const basaltRock=s.batch('rock_face_04',FX,-40,{kind:'basalt'}),ironwork=metal();
  for(let i=0;i<104;i++){
    const a=i/104*TAU;
    const d=r(48,85),x=FX+d*sin(a),z=-46+cos(a)*(d+39);
    const y=8+25*Math.pow(r(),2)+12*sin(a*7)**2;
    const size=r(3.6,8.3),jitter=r(-.129,.129);
    basaltRock.cyl(scale(0x594958,r(.75,1.11)),x,y/2-6,z,size*1.27,size*r(.34,.79),y+5,6,jitter,a,r(-.26,.26),5.5);
    const n=r(2.68,5.1);
    basaltRock.cyl(basalt,x+n,y*.36-3,z-n,size*.75,size*.36,y*.84,6,0,a,jitter,5.5);
  }
  for(let i=0;i<98;i++){
    const s=i%2?1:-1,z=r(-124,19),u=r(24,56)*s;
    if(abs(z+19.6)<12&&abs(u)<32)continue;
    const h=r(2.01,13.7)+smooth(32,56,abs(u))*r(5,14);
    const size=r(.98,3.66);
    basaltRock.cyl(scale(0x6a5560,r(.73,1.12)),FX+u,h*.5-5.31,z,size,size*r(.57,.936),h+3.54,6,0,r(0,2),r(-.19,.19),3.93);
  }
  for(const sgn of [-1,1]){
    for(let i=0;i<8;i++){
      const z=8-i*16,x=FX+(i%2?39:45)*sgn;
      const toZ=z-16,x2=FX+(i%2?45:39)*sgn;
      for(let f of [-1,1]){
        const a=V(x,14.6,z+f*1.33),b=V(x2,14.6,toZ+f*1.33);
        ironwork.rod(iron,a,b,.37,.37,6);
      }
      for(let n=0;n<7;n++){
        const u=(n+.5)/7;
        ironwork.box(rust,mix(x,x2,u),14.7,z-16*u,.27,.39,3.19);
      }
      ironwork.cyl(iron,x,4.978,z,1.166,.829,21,8);
      ironwork.cyl(rust,x,13.71,z,1.54,1.66,1.68,8);
      if(i===7)ironwork.cyl(iron,x2,4.978,toZ,1.166,.829,21,8);
    }
    for(let j=0;j<5;j++){
      const z=-10-j*25,pos=to(FX,0,z,PI*.5*sgn,sgn===1?32:34);
      foundryStack(env,pos.x-FX,z,r(.74,1.49),-sgn*PI*.38);
    }
  }
  for(const [x,z,k,dir] of [[-13,-32,1.064,.98],[13,-32,1.13,-.98],[-15,-52,.796,1.4],[15,-52,.983,-1.44],
    [-13.66,-3.95,.774,2.37],[13.66,-3.95,.781,-2.36],[-11.41,-112,1.46,.354],[11.41,-112,1.464,-.354]]){
    foundryStack(env,x,z,k,dir);
  }
  for(let sign of [-1,1]){
    const x=FX+17.01*sign;
    for(const z of [-8,-34,-59,-91]){
      const near=Math.abs(z+91)<8;
      const a=V(x+sign*(near?9:0),16.01,z-4),t=V(x+sign*24,23,z-27);
      for(const post of [a,t]){
        ironwork.cyl(iron,post.x,post.y*.5-2.117,post.z,.771,.376,post.y+4.77,8);
        ironwork.cyl(bronze,post.x,post.y,post.z,.671,.688,.469,8);
        ironwork.cyl(iron,post.x,post.y+1.107,post.z,.582,.023,1.76,8);
        ironwork.rod(rust,V(post.x+sign*3.22,-4,post.z),V(post.x,post.y-2,post.z),.673,.251,7);
      }
      chain(ironwork,a,t,.147,6.44);
    }
  }
  ironwork.mesh(root);
  stream.mesh(root);
}

function spindle(b,x,z,h,top=true){
  const u=h-1.09;
  b.cyl(slate,x,Y+.137,z,.51,.413,.264,8);
  b.cyl(iron,x,Y+h*.5,z,.29,.208,h,8);
  for(const [dy,w,c] of [[.217,.46,rust],[.397,.376,bronze],[u,.358,bronze],[u+.277,.393,brass],[h-.247,.311,bronze]]){
    b.cyl(c,x,Y+dy,z,w,w*.93,.118,8);
  }
  if(top){
    b.cyl(iron,x,Y+h+.157,z,.37,.075,.691,6);
    b.cyl(heat,x,Y+u+.509,z,.221,.214,.407,8);
  }
}
function gantries(env){
  const {s,lights,root}=env;
  const b=metal();
  for(let side of [-1,1]){
    for(const z of [-8.52,-27.6,-47.47,-62.37]){
      const x=FX+side*4.86;
      const h=z===-62.37?10:6.42;
      spindle(b,x,z,h);
      b.cyl(soot,x,-.89,z,.531,.57,6,9);
      b.cyl(rust,x,1.05,z,.747,.67,.794,9);
      b.rod(iron,V(x,Y+2,z),V(x+side*2,Y+h,z),.168,.094,6);
      lights.push(V(x,Y+h-.69,z));
      if(z===-62.37||z===-27.6){
        const truss=V(x-side*2.35,Y+h+.79,z);
        const tip=V(x+side*4.94,Y+h+1.945,z+.38);
        b.rod(rust,truss,tip,.174,.144,8);
        b.rod(iron,V(x,Y+h-2.565,z),truss,.236,.127,8);
        b.rod(bronze,V(x,Y+h-1.09,z),tip,.157,.096,6);
        for(let i=0;i<2;i++){
          const y=Y+h-1.979+i*.465;
          b.rod(brass,V(x,Y+h+.53,z+.255),V(truss.x,y,z+.155),.069,.113,6);
        }
        chain(b,truss,V(truss.x,Y+h-1.73,z),.062);
        hoop(b,bronze,truss.x,Y+h-1.83,z,.356,.072,0);
        lights.push(V(truss.x,Y+h-1.85,z));
        b.add(new T.OctahedronGeometry(.273),hot,truss.x,Y+h-1.85,z,0,0,0,.62,1.36,.62);
      }
    }
    for(const x0 of [10.35,14.93,19.61]){
      const x=FX+x0*side;
      for(const z of [-15.79,-23.28]){
        const h=x0===14.93?2.36:1.75;
        spindle(b,x,z,h);
        lights.push(V(x,Y+h-.69,z));
        if(x0<19)chain(b,V(x,Y+1.364,z),V(x+4.58*side,Y+1.364,z),.048,.621);
      }
    }
    const a=V(FX+side*4.84,Y+6.01,-27.6);
    const t=V(FX+side*4.84,Y+6.01,-47.47);
    chain(b,a,t,.106,4.2);
    for(let i=1;i<8;i++){
      const n=i/8,z=mix(a.z,t.z,n),y=Y+6.01-sin(PI*n)*4.2;
      b.rod(iron,V(a.x,Y-.67,z),V(a.x,y,z),.058,.056,6);
      b.rod(bronze,V(a.x,Y+.46,z),V(FX+3.89*side,Y-.17,z),.108,.152,6);
    }
  }
  // The cradle is a casting mold, bounded by ribs of black iron.
  const cz=-84.81;
  for(let j=1;j<32;j++){
    const a=TAU*j/32,h=j%4===0?13.62:j%2===0?6.86:3.85;
    const pos=(d,y)=>to(FX,y,cz,a,d),t=pos(21.928,0);
    spindle(b,t.x,t.z,h);
    b.cyl(iron,t.x,-.74,t.z,1.378,.969,5.61,8);
    b.rod(iron,pos(21.36,Y+.14),pos(22.88,Y+h*.8),.418,.185,7);
    b.rod(bronze,pos(21.36,Y+.826),pos(22.21,Y+h*.64),.106,.084,6);
    if(j%2===0){
      const o=pos(21.3,Y+1.78);
      b.cyl(soot,o.x,o.y,o.z,.883,.72,3.54,8);
      b.cyl(heat,o.x,o.y+1.52,o.z,.816,.684,.89,8);
      b.cyl(rust,o.x,o.y+1.932,o.z,.861,.92,.19,8);
      lights.push(o.add(V(0,2.1,0)));
    }
    if(j>2&&j<29&&j%4===0)chain(b,pos(21.93,Y+12),to(FX,Y+12,cz,a+TAU/8,21.93),.116,5.11);
  }
  for(const r of [6.82,7.23,9.17,14.8,15.08,19.31])hoop(b,r===14.8?brass:rust,FX,Y+.037,cz,r,.034,PI/2,0,0,96);
  for(let j=0;j<12;j++){
    const a=j*TAU/12;
    const P=(d,add=0)=>to(FX,Y+.052,cz,a+add,d);
    for(const sign of [-1,1]){
      b.rod(brass,P(7.23),P(9.17,.169*sign),.058,.044,5);
      b.rod(bronze,P(9.17,.169*sign),P(14.8),.041,.103,5);
    }
  }
  anvil(s,-19.58,-21.767,.412);
  anvil(s,4.37,-54.39,.72);
  for(let j=0;j<2;j++){
    const x=FX-21.75+j*6.28,z=-21.71;
    b.cyl(soot,x,Y+.639,z,.693,.795,1.25,8);
    b.cyl(heat,x,Y+1.3,z,.744,.663,.07,8);
    hoop(b,brass,x,Y+1.29,z,.787,.093);
    lights.push(V(x,Y+1.38,z));
  }
  b.mesh(root);
}

function steamGrates(root,tile){
  const hotGrates=[],flames=[];
  const mat=new T.ShaderMaterial({
    uniforms:{...U,noiseMap:{value:tile}},side:T.DoubleSide,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true,
    vertexShader:`
      varying vec2 uv0;
      varying vec3 world;
      void main(){
        uv0=uv;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D noiseMap;
      uniform float time;
      varying vec2 uv0;
      varying vec3 world;
      uniform vec3 heroPos;
      void main(){
        vec2 uv=uv0;
        vec2 q=vec2(uv.x*3.,uv.y*.37-time*.914);
        float n=texture2D(noiseMap,q).g;
        float fire=clamp(1.4-uv.y*1.93+(n-.53)*1.43,0.,1.);
        // A jet that just came up behind the player must not fill the lens.
        float behind=(world.z-heroPos.z)*sign(cameraPosition.z-heroPos.z);
        float visible=1.-.815*smoothstep(.22,1.74,behind);
        float fade=smoothstep(.12,1.61,distance(world,cameraPosition));
        gl_FragColor=vec4(mix(vec3(1.,.112,.018),vec3(1.,.754,.218),fire),fire*visible*fade*.91);
      }`
  });
  const flame=new T.PlaneGeometry(7.35,2.93,32,1);flame.translate(0,1.465,0);
  for(let z of vents){
    const glow=new T.Mesh(new T.PlaneGeometry(7.33,1.32),new T.MeshBasicMaterial({color:0}));
    glow.position.set(FX,Y+.081,z);glow.rotation.x=-PI/2;
    root.add(glow);hotGrates.push(glow);
    const bank=group(root,FX,Y+.139,z);
    for(const sign of [-1,1]){
      const flameMesh=new T.Mesh(flame,mat);flameMesh.rotation.x=.195*sign;
      flameMesh.position.z=-.37*sign;
      bank.add(flameMesh);
    }
    flames.push(bank);
  }
  return (g,t,buf)=>{
    for(let j=0;j<3;j++){
      const {power,heat,live}=ventState(g.time,j);
      hotGrates[j].material.color.setRGB(.13+heat,.033+heat*heat*.449+power*.4,.031+power*.09);
      const f=flames[j];
      f.visible=live;f.scale.y=max(.002,power);
      if(heat<.02)continue;
      for(let n=0;n<41;n++){
        const s=(t*2+n*.8192)%1,h=.26+power*2.53;
        buf.dot(FX-3.48+6.96*n/40,Y+.18+s*h,vents[j]+sin(n*33)*.487,.105+.274*power,hot,(1-s)*heat);
      }
    }
  };
}

function modelFoundry(env,renderer){
  const {root,props}=env;
  const tile=turbulence();
  skyAndSea(root,tile);
  env.stream=new Batch(fireMaterial(tile));
  for(const [x,z,r] of [[0,-1,9.69],[0,-18.12,9.64],[-17.8,-19.6,6.62],[17.8,-19.6,6.62],[0,-53.86,9.39],[0,-84.81,21.64]]){
    deck(env,x,z,r);
  }
  catwalk(root,FX,-10.07,7.36,8.35);
  catwalk(root,FX,-19.525,40.6,7.89);
  catwalk(root,FX,-63,7.88,11.06);
  const raise=group(root);
  catwalk(raise,FX,-36.14,7.88,22.54,true);
  const grates=steamGrates(raise,tile),breath=dragonFire(root,tile);
  skylines(env);
  gantries(env);
  const wheelUpdate=wheel(root),leave=oreLift(root,cage,true);
  env.s.done();
  // Arrival can happen after the renderer selected Performance mode. Install
  // detail on both trees immediately, including the still-submerged bridge.
  configureProps(props,renderer.lightweight);
  configureProps(root,renderer.lightweight);
  const embers=Array.from({length:381},()=>({
    x:env.r(0,39),z:env.r(0,39),size:env.r(.016,.109),v:env.r(.12,.49),offset:env.r(0,10)
  }));
  return (g,t,buf,models)=>{
    const {p}=g;
    breath(g,t,buf,models);
    leave(g,t,buf,renderer.cam);
    raise.position.y=g.save.sluice?-7.43*(1-smooth(.16,2.13,g.time-g.raiseTime)):-7.43;
    if(g.save.sluice)grates(g,t,buf);
    wheelUpdate(g,t,buf);
    for(const l of env.lights){
      if(dist(p,l)>63)continue;
      const scale=l.y>13?5.56:1.474;
      buf.dot(l.x,l.y,l.z,scale*(.89+.098*sin(t*4.12+l.x)),[1,.319,.081],.876);
      buf.dot(l.x,l.y,l.z,.364*scale,hot,.76);
    }
    for(const e of embers){
      const x=p.x+(e.x-p.x+t*.47+1248)%39-19.5;
      const z=p.z+(e.z-p.z+.68*cos(e.x+t*e.v)+390)%39-19.5;
      const q=(e.offset+t*e.v*.48)%1;
      const rise=-.5+q*12;
      const w=smooth(19,13,hypot(x-p.x,z-p.z))*sin(q*PI);
      buf.dot(x+.446*sin(e.offset+rise),rise,z,e.size,heat,w*.97);
    }
  };
}
export function createKiln(scene,renderer){
  const props=group(scene.fx),root=group(scene.fx),s=new Scenery(props);
  const env={root,props,s,r:rand(385),lights:[]};
  const entrance=oreLift(scene.fx,lift,false);
  root.userData.scenery=true;
  renderer.furnaceProps=props;
  props.visible=root.visible=false;
  // Install collisions at startup even though all heavy art is lazy. Both the
  // simulation and the minimap can then inspect the full level without a visit.
  pyre(env,shrines[6]);pyre(env,shrines[7]);
  block(sluice.x,sluice.z,.88,2.98,Y,'wheel');
  for(const side of [-1,1])for(const x of [10.35,14.93,19.61])for(const z of [-15.79,-23.28]){
    block(FX+side*x,z,.347,2.35,Y,'post');
  }
  for(const [x,z] of [[-19.58,-21.767],[4.37,-54.39],[-21.75,-21.71],[-15.47,-21.71]]){
    block(FX+x,z,.702,1.58,Y,'anvil');
  }
  let update;
  return (g,t,buf,models)=>{
    entrance(g,t,buf,renderer.cam);
    root.visible=props.visible=g.kiln;
    if(!g.kiln)return;
    if(!update)update=modelFoundry(env,renderer);
    update(g,t,buf,models);
  };
}

// A dark wedge anticipates the breath. The hot edge and the advancing strip
// use the collision function's angle, while the near end follows the jaw.
function dragonFire(parent,noiseMap){
  const root=group(parent),mouth=V();
  const uniforms={...U,noiseMap:{value:noiseMap},origin:{value:V()},lip:{value:mouth},dir:{value:0},
    sweep:{value:0},range:{value:0},side:{value:1},age:{value:0},intensity:{value:0}};
  const transparent={uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true};
  const sector=new T.ShaderMaterial({...transparent,
    vertexShader:`
      uniform vec3 origin;
      uniform float dir,range;
      varying vec2 st;
      void main(){
        st=uv;
        float a=dir+range*(2.*uv.x-1.);
        float d=mix(3.36,16.33,uv.y);
        vec3 p=origin+vec3(sin(a)*d,.118,-cos(a)*d);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 st;
      uniform float sweep,range,side,age,time;
      void main(){
        float s=(st.x*2.-1.)*range;
        float d=abs(st.y-.5);
        float edge=smoothstep(.487,.497,d)+smoothstep(.493,.497,abs(st.x-.5));
        float hot=1.-smoothstep(.01,.136,abs(s-sweep));
        float ahead=smoothstep(-.046,.012,(s-sweep)*side);
        float r=.67+.26*cos(time*6.-st.y*19.);
        vec3 base=mix(vec3(.69,.051,.003),vec3(1.,.452,.028),.87*edge+.36*r);
        float opacity=ahead*(.171+.437*edge)*r;
        gl_FragColor=vec4(mix(base,vec3(1.,.828,.114),hot),(.7*hot+opacity)*age);
      }`
  });
  const fan=new T.Mesh(new T.PlaneGeometry(1,1,71,2),sector);
  fan.frustumCulled=false;root.add(fan);
  const trail=new T.ShaderMaterial({...transparent,
    vertexShader:`
      uniform vec3 origin,lip;
      uniform float time,dir,sweep;
      varying vec2 st;
      varying vec3 world;
      void main(){
        float u=uv.x;
        float a=dir+sweep;
        vec3 heading=vec3(sin(a),0.,-cos(a));
        vec3 side=vec3(cos(a),0.,sin(a));
        vec3 b=origin+heading*16.33;
        b.y+=.59;
        vec3 p=mix(lip,b,u);
        p.y-=sin(u*3.141593)*.416;
        vec3 span=side*position.y+vec3(0.,position.z,0.);
        float power=.37+1.79*pow(u,.814);
        float jitter=sin(time*17.-u*32.+position.y*1.1)*cos(position.z+time*8.-u*13.);
        p+=power*span*(1.+jitter*.148);
        p.y+=.186*jitter;
        world=p;st=vec2(u,uv.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D noiseMap;
      uniform float time,intensity;
      varying vec2 st;
      varying vec3 world;
      void main(){
        vec2 uv=vec2(st.x*1.275-time*.989,st.y);
        vec2 haze=texture2D(noiseMap,uv).rg;
        float n=texture2D(noiseMap,uv*vec2(1.59,1.)+haze*.127).g;
        float h=clamp(.24+haze.r*.626+.211*n+.337*haze.g-.457*st.x,0.,1.);
        float f=smoothstep(.187,.974,h);
        vec3 c=mix(vec3(1.,.119,.012),vec3(1.23,.968,.454),f);
        float alpha=intensity*smoothstep(.149,.471,h)*(.66+f*.23);
        float edges=texture2D(noiseMap,uv*vec2(4.,2.)+haze*.127).g;
        alpha*=1.-smoothstep(.702,.967,st.x+.127*(.81-haze.g-edges*.58));
        alpha*=smoothstep(.14,.41,h+.28*edges-.17);
        alpha*=smoothstep(.39,3.8,distance(cameraPosition,world));
        gl_FragColor=vec4(c,alpha);
      }`
  });
  const geo=new T.BufferGeometry(),pts=[],idx=[],uv=[];
  for(let i=0;i<36;i++)for(let j=0;j<=12;j++){
    const a=TAU*j/12,w=pts.length/3;
    pts.push(i/35,sin(a),cos(a));uv.push(i/35,j/12);
    if(i>0&&j>0)idx.push(w-14,w-13,w-1,w-1,w-13,w);
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  const flame=new T.Mesh(geo,trail);
  flame.frustumCulled=false;flame.renderOrder=8;root.add(flame);
  return (g,t,buf,models)=>{
    const a=g.boss,ac=a?.action,m=models.get('avara');
    root.visible=!!(ac?.breath&&m?.unit.visible);
    if(!root.visible)return;
    const power=smooth(0,ac.wind*.816,ac.t)*smooth(ac.wind+ac.active+.206,ac.wind+ac.active,ac.t);
    const fire=smooth(ac.wind-.057,ac.wind+.026,ac.t)*smooth(ac.wind+ac.active+.123,ac.wind+ac.active,ac.t);
    const angle=fireAngle(ac),az=a.dir+angle;
    m.mouth.getWorldPosition(mouth);
    uniforms.origin.value.set(a.x,a.y,a.z);
    uniforms.dir.value=a.dir;
    uniforms.sweep.value=angle;
    uniforms.range.value=ac.spread;
    uniforms.side.value=ac.sign;
    uniforms.age.value=power;
    uniforms.intensity.value=fire;
    flame.visible=fire>.01;
    buf.dot(mouth.x,mouth.y,mouth.z,2.1,heat,power*.94);
    buf.dot(mouth.x,mouth.y,mouth.z,.772,hot,power*1.18);
    for(let i=0;i<55;i++){
      const u=(i*.421+t*1.047)%1,r=(1-u)*1.39;
      buf.dot(mouth.x+r*sin(i*2.319),mouth.y+r*cos(i*7.891),mouth.z+r*sin(i*3.445),.116,hot,u*power);
    }
    if(!flame.visible)return;
    const dx=sin(az),dz=-cos(az);
    for(let i=0;i<117;i++){
      const u=(i*.10973+t*1.609)%1,v=(.48+u*1.86),s=cos(i*5.709+t)*v;
      const x=mix(mouth.x,a.x+dx*16.3,u)-s*dz;
      const z=mix(mouth.z,a.z+dz*16.3,u)+s*dx;
      const y=mix(mouth.y,a.y+.68,u)+v*sin(i*3.097+t*6);
      buf.dot(x,y,z,.171+i%5*.028,hot,fire*.893);
      if(i%4===0)buf.dot(x,y,z,1.56,heat,fire*.487);
      if(u>.75)buf.dot(x,y,z,1.647,heat,fire*.58*(1-u)*4);
    }
  };
}
