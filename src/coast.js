import * as T from 'three';
import {PI,TAU,sin,cos,hypot,sqrt,min,max,rand} from './math.js';
import {WX,windEdge,windHeight} from './windland.js';
import {group,V,scale,blend,Batch} from './geometry.js';
import {switchMesh} from './detail.js';
import {U,surface,fragmentLight} from './render.js';

const islets=[
  // east, north, radius, elevation, lantern
  [-188,-127,10.48,5.36,1],[-227,-91,6.1,7.63,0],[-208,-139,6.228,7.31,0],
  [-168,-154,3.55,3.13,0],[-162,-188,4.35,12.34,0],[-90,-193,9.847,6.88,0],
  [-120,-254,14.23,9.637,1],[-119,-264,7.081,17.33,0],[-132,-242,6.11,4.12,0],
  [-49,-321,9.88,14.23,0],[-64,-315,5.22,8.35,0],[12,-354,8.33,8.63,1],
  [63,-234,10.178,6.181,1],[83,-225,6.88,10.608,0],[86,-263,5.15,9.77,0],
  [158,-246,14.371,11.02,0],[185,-119,5.92,4.31,0],[196,-135,12.341,7.23,1],
  [208,-161,7.117,17.4,0],[194,-167,3.116,9.64,0],[186,-172,3.778,5.81,0],
  [142,-56,7.73,3.619,0],[162,-37,14.16,7.86,0],[148,-42,5.33,4.88,0],
  [54,57,9.441,3.23,0],[-22,103,14.83,6.928,1],[-118,41,12.43,6.987,0]
];
const stone=[1.298,1.254,1.192],moss=[.667,.787,.366];
function pillar(b,r,x,z,y,w,height,cap){
  const sections=7,angle=r(0,2.38),px=r(-.36,.34)*w,pz=r(-.26,.23)*w;
  const tone=scale(stone,r(.724,1.221));
  const ring=[];
  for(let i=0;i<sections;i++){
    const a=angle+i*TAU/sections;
    const k=w*r(.849,1.131),t=r(.49,.816);
    const top=V(x+sin(a)*t*k+px,y+height*(1+r(-.054,.031)),z+cos(a)*t*k+pz);
    const mid=V(x+sin(a)*k,y+height*.39,z+cos(a)*k);
    const base=V(x+sin(a)*k*1.03,y,z+cos(a)*k*1.03);
    ring.push([base,mid,top]);
  }
  for(let i=0;i<sections;i++){
    const [a,c,d]=ring[i],[A,C,D]=ring[(i+1)%sections];
    b.quad(a,A,C,c,scale(tone,.762),4.97);
    b.quad(c,C,D,d,tone,4.97);
    if(i>0&&i<sections-1){
      const o=ring[0][2];
      b.quad(o,d,D,D,cap?moss:tone,5.07);
    }
  }
}
function headland(root,data,lamps){
  const b=new Batch(surface('rock_face_04',{double:true})),r=rand(2173+data.length*129);
  const c=new Batch(surface('rustic_stone_wall')),m=new Batch(surface(''));
  for(const [u,z,w,h,lantern] of data){
    const x=WX+u;
    pillar(b,r,x,z,-7.14,w*1.26,h+7.82,true);
    for(let i=0;i<9;i++){
      const a=i/9*TAU,k=r(.747,1.49);
      pillar(b,r,x+w*k*sin(a),z+w*k*cos(a),-6.5,w*r(.21,.629),h*r(.25,1.22)+4,i%5===1);
    }
    if(!lantern)continue;
    const foot=h-.56;
    c.cyl(stone,x,foot+7.41,z,2.636,1.622,18.64,12,0,0,0,4.15);
    c.cyl(stone,x,foot+1.12,z,3.11,2.617,3.914,12,0,0,0,4.15);
    for(let j=0;j<3;j++){
      const f=2.521-j*.269;
      m.cyl(0x9d301e,x,foot+3.88+j*4.97,z,f,f-.062,1.355,12);
    }
    m.cyl(0x352624,x,foot+16.316,z,2.029,2.719,.989,13);
    m.cyl(0xd0974a,x,foot+16.834,z,2.786,2.786,.168,13);
    m.cyl(0x214348,x,foot+20.356,z,2.136,.056,3.163,12);
    for(let i=0;i<6;i++)m.cyl(0x412d22,x+1.521*sin(i*TAU/6),foot+17.739,z+1.521*cos(i*TAU/6),.104,.094,2.281,6);
    m.ball(0xffe78a,x,foot+17.84,z,1.001,1.063,1.01,0,0,0,false);
    lamps.push([x,foot+17.84,z]);
  }
  b.mesh(root);
  if(c.i.length){c.mesh(root);m.mesh(root);}
}

function skiff(root,u,z,a,k,paint){
  const hull=new Batch(surface('',{double:true})),sail=0xf5dfaa;
  hull.loft(0x452a17,[[-.62,.438,3.718],[.12,.891,4.693],[.92,1.421,5.483],[1.18,1.681,5.914]],9,0,
    (v,a,j)=>{if(j>1)v.y+=.901*(Math.abs(cos(a))**4);});
  hull.cyl(0x664029,0,5.83,0,.108,.088,9.881,7);
  hull.rod(0x412919,V(0,2.43,-3.81),V(0,11.08,1.53),.086,.066,6);
  hull.rod(0x432c18,V(0,1.662,-5.538),V(0,10.529,0),.033,.033,4);
  hull.rod(0x553623,V(0,1.854,5.259),V(0,10.529,0),.036,.036,4);
  const at=(s,v)=>V(-sin(s*PI)*.666*v,2.491+8.06*s,.841*s-3.661*(1-s)+(1-s)*v*7.83);
  for(let i=0;i<6;i++)for(let j=0;j<3;j++)hull.quad(at(i/6,j/3),at(i/6,(j+1)/3),at((i+1)/6,(j+1)/3),at((i+1)/6,j/3),i===0||i===4?paint:sail);
  hull.quad(V(.03,2.673,-4.426),V(.03,6.155,-2.36),V(.03,7.839,-1.341),V(-.27,5.422,-2.129),sail);
  hull.quad(V(0,10.712,0),V(.263,10.706,2.18),V(.265,10.706,2.183),V(0,10.181,0),paint);
  const ship=hull.mesh(root);ship.scale.setScalar(k);
  return t=>{
    ship.position.set(WX+u+7.733*cos(t*.015+a),-4.82+.255*sin(t*.718+a),z+8.711*sin(t*.016+a));
    ship.rotation.set(.038*sin(t*.57+a),a+.207*cos(t*.134),.113*sin(t*.836+a),'YXZ');
  };
}

function gulls(root){
  const g=new T.BufferGeometry(),p=[],n=[];
  const r=rand(8181);
  const groups=[[-133,-119,28],[116,-141,23],[6,-207,35],[-16,-31,32],[-42,-99,12],[82,-67,27]];
  for(const [u,z,h] of groups)for(let i=0;i<10;i++){
    const x=u+r(-15,15),y=h+r(-3.9,5.67),v=z+r(-14,14);
    for(const s of [-1,1])for(const [w,d] of [[0,.23],[.447,.101],[.317,-.158],[0,.23],[.317,-.158],[0,-.319],[.447,.101],[1.116,.239],[.317,-.158]]){
      p.push(x+WX,y,v);n.push(s*w,d,x*.387+v);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('wing',new T.Float32BufferAttribute(n,3));
  const flock=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:U,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 wing;
      varying vec3 pos;
      uniform float time;
      void main(){
        float angle=time*.278+wing.z;
        float reach=sin(wing.z*1.8)*4.+15.;
        vec2 side=vec2(cos(angle),sin(angle));
        vec2 perp=vec2(-side.y,side.x);
        vec2 xz=position.xz+side*(wing.x+reach)+perp*wing.y;
        float y=position.y+sin(angle*3.1)*1.8;
        float beat=sin(time*6.28+wing.z)*smoothstep(.0,.85,sin(time*1.96+wing.z));
        y+=sin(abs(wing.x)*3.1)*.177+wing.x*.18+beat*abs(wing.x)*.39;
        pos=vec3(xz.x,y,xz.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:fragmentLight+`
      varying vec3 pos;
      void main(){
        vec3 c=gl_FrontFacing?vec3(.87,.86,.752):vec3(.143,.148,.161);
        gl_FragColor=vec4(air(c,pos),1.);
      }`
  }));
  flock.frustumCulled=false;root.add(flock);
}

export function coastline(root){
  const islands=group(root),lights=[],boats=[];
  for(let i=0;i<islets.length;i+=2)headland(islands,islets.slice(i,i+2),lights);
  for(const args of [[-176,-110,1.734,1.09,0xcc3c20],[-193,-168,2.067,1.309,0x346060],
    [179,-98,.811,1.5,0xc73114],[171,-83,1.105,.762,0x214559],[69,-253,1.796,1.199,0xc12711],
    [-16,-317,.972,1.467,0xd78f13],[25,88,-1.431,1.614,0x28616a],[-80,34,1.045,1.79,0xbe3717]]){
    boats.push(skiff(root,...args));
  }
  gulls(root);
  let last;
  return (g,t,buf,low)=>{
    for(const o of islands.children){
      if(low!==last)switchMesh(o,low,false);
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere();
      const b=o.geometry.boundingSphere;
      o.visible=!low||(g.p.x-b.center.x)**2+(g.p.z-b.center.z)**2<(168+b.radius)**2;
    }
    last=low;
    for(const [x,y,z] of lights){
      if(low&&(g.p.x-x)**2+(g.p.z-z)**2>165**2)continue;
      const intensity=.49+.876*(.5+.5*cos(t*1.36+x))**6;
      buf.dot(x,y,z,8.473,[1,.72,.36],intensity);
      buf.dot(x,y,z,3.021,[1,1,.697],1.956);
    }
    for(const update of boats)update(t);
  };
}
