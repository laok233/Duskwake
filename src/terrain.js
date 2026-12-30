import * as T from 'three';
import {PI,TAU,sin,cos,hypot,sqrt,min,max,clamp,smooth,mix,noise,fbm,rand,abs,floor} from './math.js';
import {edge,rim,ground,height,paving,pathWeight,roadDist,block,canStand} from './land.js';
import {V,Batch,scale,blend} from './geometry.js';
import {textures,U,fragmentLight} from './render.js';

function landMat(){
  let maps={};
  for(let [key,id] of Object.entries({trail:'stony_dirt_path',meadow:'grass_path_3',pave:'grey_stone_path',cliff:'rock_face_04'})){
    maps[key]={value:textures[id]};maps[key+'N']={value:textures[id+'-n']};
  }
  return new T.ShaderMaterial({
    uniforms:{...U,...maps},
    vertexShader:`
    varying vec3 pos,N,weights;
    attribute vec3 color;
    void main(){
      weights=color;pos=position;N=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:fragmentLight+`
      uniform sampler2D trail,trailN,meadow,meadowN,pave,paveN,cliff,cliffN;
      varying vec3 pos,N,weights;
      void main(){
        vec2 q=pos.xz*vec2(1.,-1.);
        vec3 n=normalize(N);
        vec2 u=(q+2.)*.205,v=q*.327,t=q*.19;
        vec3 m=texture2D(meadow,u).rgb;
        vec3 d=texture2D(trail,v).rgb;
        vec3 st=texture2D(pave,t).rgb;
        float path=smoothstep(.15,.83,weights.x+(m.r-d.r)*.65-.035);
        float tile=smoothstep(.05,.95,weights.y+(st.r-.39)*.67);
        vec3 c=mix(m*vec3(.88,.81,.65),d*vec3(1.38,1.36,1.28),path);
        c=mix(c,st*vec3(1.,1.,.97),tile);
        vec3 b=mix(texture2D(meadowN,u).rgb,texture2D(trailN,v).rgb,path);
        b=mix(b,texture2D(paveN,t).rgb,tile);
        b=b*2.-1.;
        vec3 normal=normalize(n+vec3(b.x,0.,-b.y)*.86);
        if(n.y<.8){
          float r=1.-smoothstep(.37,.8,n.y);
          vec3 rock=texture2D(cliff,vec2(pos.x+pos.z,pos.y)*.15).rgb;
          c=mix(c,rock*vec3(.72,.79,.87),r);
        }
        float f=shade(pos+n*.012);
        vec3 vdir=normalize(cameraPosition-pos);
        float spec=pow(max(0.,dot(normal,normalize(sunDir+vdir))),32.);
        float grazing=pow(1.-clamp(dot(normal,vdir),0.,1.),3.);
        vec3 col=illuminate(c*weights.z,pos,normal,f);
        col+=vec3(.9,.76,.51)*spec*f*(.169+path*.24);
        col+=vec3(.098,.112,.127)*grazing*(.5+.7*path);
        gl_FragColor=vec4(air(col*mix(1.,contactShade(pos),.52),pos),1.);
      }
    `
  });
}
export function terrain(parent){
  const mat=landMat();
  // Tile the mesh so off-screen stretches of ground leave the drawing budget.
  for(let col=-3;col<3;col++)for(let row=-4;row<1;row++){
    const x0=col*20,z0=row*20;
    const nx=48,nz=48,b=new Batch();
    const step=20/nx;
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const x=x0+i*step,z=z0+j*step;
      const e=rim(x,z);
      const y=height(x,z)-14*smooth(0,-2.38,e);
      const w=pathWeight(x,z);
      const stone=max(paving(x,z),smooth(.59,.8,fbm(.45*x,.38*z)+.27)*w);
      const h=ground(x-.25,z)-ground(x+.25,z);
      const k=ground(x,z-.25)-ground(x,z+.25);
      const norm=V(h,.5,k).normalize();
      const varC=1+.22*fbm(x*.28,z*.31)+.115*noise(x*1.72,z*1.72);
      b.vert(x,y,z,norm.x,norm.y,norm.z,x,z,[w,stone,varC]);
      const a=i+(nx+1)*j;
      if(j&&i&&e>-4.5)b.indices(a-nx-2,a-1,a,a-nx-1);
    }
    if(b.i.length)b.mesh(parent,mat);
  }
}
const rocks=[];
function rockForm(i){
  if(rocks[i])return rocks[i];
  const geo=new T.IcosahedronGeometry(1,i<3?0:i<8?1:2);
  const a=geo.attributes.position;
  const r=rand(i*19+293);
  for(let j=0;j<a.count;j++){
    let x=a.getX(j),y=a.getY(j),z=a.getZ(j);
    let bump=1+noise(x*2.7+y+i*11,z*2.23-y)*.19;
    const slope=sin(i*2.1)*.24;
    a.setXYZ(j,clamp(x*bump,-.85,.85)+slope*y,clamp(y*bump,-.79,.7)+x*slope*.52+z*.13,clamp(z*bump,-.89,.8));
  }
  geo.computeVertexNormals();
  // Planar UVs per face avoid pinching on irregular surfaces.
  for(let j=0;j<a.count;j++){
    const N=geo.attributes.normal;
    let x=abs(N.getX(j)),y=abs(N.getY(j)),z=abs(N.getZ(j));
    const u=x>=max(y,z)?a.getZ(j):a.getX(j);
    const v=y>=max(x,z)?a.getZ(j):a.getY(j);
    geo.attributes.uv.setXY(j,u,v);
  }
  return rocks[i]=geo;
}
export function rock(s,r,x,y,z,w,h,d,angle=0,collision=false,light=1,id=0){
  const type=id||floor(r(0,3)+(w>1.3?8:w>.35?4:0));
  const b=s.batch('rock_face_04',x,z,{kind:w<.46?'scree':'rock'});
  const c=scale([.78,.864,.94],light*r(.76,1.26));
  b.add(rockForm(type),c,x,y,z,r(-.2,.2),angle,r(-.15,.15),w,h,d,max(.2,w*.32),max(.17,h*.32));
  if(collision)block(x,z,min(w,d)*.78,h*.74,y);
}
export function ridge(s,r){
  // Splintered cliffs ringing the island.
  for(let z=12;z>-73;z-=1.9)for(let x=-54;x<55;x+=1.9){
    const d=rim(x,z);
    if(abs(d)>1.38||z<-59&&abs(x)<6)continue;
    const y=height(x,z),w=r(1.2,3.8),h=r(6,16);
    rock(s,r,x,y-h*.8+r(-.55,.18),z,w,h,w*r(.77,1.3),r(0,PI),false,.96,6);
    if(r()<.64)rock(s,r,x,y-.56,z,r(.9,2.4),r(.7,1.9),r(.71,2),r(0,PI),false,1,7);
  }
  for(const [x,z,w,h,d,a] of [
    [-3.34,-2,1.29,.94,1.03,-.35],[-4.5,-2.7,1.32,1.47,1.06,.23],[-2.2,-4.75,.6,.54,.73,.11],
    [5.06,-3.3,1,.75,.9,.4],[6,-4.8,1.45,1.29,1.13,0],[4.3,-1.7,.5,.38,.42,0],
    [1.93,-6.87,.83,.68,.76,.1],[4.77,-8,1.65,1.7,1.42,.5],[6,-8.4,1.13,1.2,.97,.32],
    [-6,-17,1.5,1.5,1.48,.3],[-7,-18,2,2.4,1.88,.3],[-2.54,1.74,1.09,.57,.99,.3]
  ])rock(s,r,x,height(x,z)-h*.23,z,w,h,d,a,w>=.6);
  for(let i=0;i<200;i++){
    let x=r(-49,49),z=r(-64,-1),w=r(.48,2.7);
    if(roadDist(x,z)<2.06+w||!canStand(x,z,w+1)||hypot(x,z)<11||paving(x,z)>.05)continue;
    const h=w*r(.75,1.87),d=w*r(.69,1.25);
    rock(s,r,x,height(x,z)-h*.26,z,w,h,d,r(0,PI),true);
    for(let j=0;j<4;j++){
      const a=r(0,TAU),X=x+w*cos(a),Z=z+d*sin(a),W=w*r(.21,.6);
      if(roadDist(X,Z)<2.2||!canStand(X,Z,.25))continue;
      rock(s,r,X,height(X,Z)-W*.5,Z,W,W*r(.91,1.8),W,r(0,PI),W>.72);
    }
  }
  // Trail stones and scree.
  for(let i=0;i<6900;i++){
    const x=i<1800?r(-7,7):r(-48,48),z=i<1800?r(-17,5):r(-65,8);
    if(rim(x,z)<.2||paving(x,z)>.74)continue;
    const d=roadDist(x,z);
    if(d>2.65&&r()<.58)continue;
    const w=r(.021,.083)+(r()**5)*(d<1?.18:.353);
    rock(s,r,x,height(x,z)-.014,z,w,w*r(.14,d<1?.27:.64),r(.43,1.27)*w,r(0,PI),false,r(.86,1.6),floor(r(0,3))||1);
  }
  // Crags jut above the sea of mist, with isolated ruins appearing between them.
  for(let i=0;i<59;i++){
    const a=TAU*(i+r(0,.71))/59,rad=r(65,111);
    let x=rad*cos(a),z=-44+rad*sin(a)*1.32;
    const h=r(9,24);
    if(abs(x)<52&&z<-92)continue;
    for(let j=0;j<6;j++){
      const b=r(0,TAU),k=j? r(1,11):0;
      const w=r(3,10),y=-22+h*(1-k*.035);
      rock(s,r,x+k*cos(b),y-23,z+k*sin(b),w,32,w*.91,b,false,.78,5);
    }
  }
}
