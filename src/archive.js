import * as T from 'three';
import {PI,TAU,min,max,sin,cos,hypot,clamp,smooth,rand,mix,dist} from './math.js';
import {Batch,V,group,scale,blend,color,tube} from './geometry.js';
import {AX,below,bookcases,descent,ascent,portcullis,cryptHeart,emberFont,shrines,lanterns,height,block} from './land.js';
import {U,fragmentLight,textures,surface} from './render.js';
import {gateway,arch,column,pyre} from './architecture.js';
import {sprite,flame,aura} from './effects.js';

const slate=[.69,.728,.846],trim=[1.077,1.034,.956],bronze=0xad7e49,verdigris=0x456565,iron=0x263336;
const sky=0x61e8ff,fire=0xff952f;
function wetFloor(parent){
  const b=new Batch();
  const tile=(x1,x2,z1,z2)=>b.quad(V(AX+x1,0,z1),V(AX+x2,0,z1),V(AX+x2,0,z2),V(AX+x1,0,z2),0xeeeeee);
  tile(-9,9,5.5,-35);tile(-23,-9,-14.9,-29.3);tile(9,23,-14.9,-29.3);tile(-4.25,4.25,-35,-43.27);
  b.add(new T.CircleGeometry(18.47,96),0xffffff,AX,-.004,-60,-PI/2);
  const m=new T.ShaderMaterial({
    uniforms:{...U,stone:{value:textures.monastery_stone_floor},rough:{value:textures['monastery_stone_floor-n']}},
    vertexShader:`
      varying vec3 pos;
      void main(){
       pos=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:fragmentLight+`
      uniform sampler2D stone,rough;
      varying vec3 pos;
      void main(){
        vec2 p=pos.xz;
        vec2 q=vec2(p.x-540.,p.y+60.);
        vec3 view=normalize(cameraPosition-pos);
        float d=distance(pos,cameraPosition);
        vec2 uv=vec2(p.x,-p.y)*.243;
        float t=time*.029;
        vec3 tile=texture2D(stone,uv).rgb;
        vec3 n=texture2D(rough,uv).rgb*2.-1.;
        vec2 ripple=texture2D(rough,p*.19+t).rg+texture2D(rough,p.yx*.37-t*.68).rg-1.;
        vec3 N=normalize(vec3(n.x*.27+ripple.x*.106,1.,n.y*.27+ripple.y*.119));
        float w=clamp(.65+.45*sin(q.y*.86)*sin(q.x*.74),.17,1.);
        float f=pow(1.-clamp(dot(view,N),0.,1.),2.);
        vec3 sum=illuminate(tile*.69,pos,N,1.);
        vec3 ref=reflect(-view,N);
        vec2 reflected=p+ref.xz/max(.01,ref.y)*8.;
        float glimmer=pow(.5+.5*cos(reflected.y*.645),5.)*pow(.5+.5*cos(reflected.x*.714),3.);
        vec3 water=vec3(.087,.245,.31)+vec3(.129,.57,.79)*glimmer;
        for(int j=0;j<5;j++){
          vec3 toLamp=lanternLight[j]-pos;
          float s=pow(max(0.,dot(normalize(toLamp),ref)),34.);
          water+=vec3(1.,.51,.13)*s*min(1.7,85./dot(toLamp,toLamp));
        }
        sum=mix(sum,water,w*(.082+.67*f));
        float rad=length(q);
        float rings=abs(fract(rad*.435)-.5);
        if(rad<16.25){
          float petal=abs(sin(atan(q.x,q.y)*8.)-sin(rad*.43));
          float lines=1.-smoothstep(.006,.026,min(rings,petal*.17));
          sum+=lines*vec3(.116,.38,.45)*(.758+.184*sin(time+rad));
        }
        gl_FragColor=vec4(air(sum*contactShade(pos),pos),1.);
      }`
  });
  const floor=b.mesh(parent,m);floor.userData.kind='building';floor.userData.landscape='pool';floor.renderOrder=10;
}
function doorway(parent,x,y,z,yaw,wide=3.46,h=5.39){
  const mat=sprite(parent,x,y+h*.5,z,wide,h,`
    void main(){
      vec2 uv=(uv0-.5)*vec2(2.,3.);
      float u=abs(uv.x);
      float roof=1.48-.287*u-.847*u*u;
      float edge=min(roof-uv.y,1.-u);
      if(edge<0.)discard;
      vec2 a=uv;
      a.y-=.036;
      float r=length(a);
      float angle=atan(a.y,a.x);
      float arc=sin(angle*12.+time*.13);
      float wave=sin(uv0.y*19.-time+sin(uv0.x*13.+time*.24)*2.);
      float sheen=pow(max(0.,1.-r),2.);
      float sigil=min(abs(r-.49),abs(r-.556));
      sigil=min(sigil,abs(min(abs(a.x)+abs(a.y)*.59,.78)-.227));
      sigil+=step(.64,r);
      float glint=.58+.42*sin(time*1.643+angle*5.);
      vec3 c=vec3(.023,.037,.063)+vec3(.064,.229,.27)*wave*.155;
      c+=vec3(.16,.705,.9)*(.064/(edge+.095)+sheen*.36);
      c+=vec3(.392,.913,1.)*(exp(-sigil*84.)*(.54+.33*glint)+.32*exp(-abs(r-.531-arc*.055)*121.));
      gl_FragColor=vec4(c,.964);
    }`,{},false,false);
  mat.rotation.y=yaw;
  return mat;
}
function shaft(parent,x,y,z,width,hue=sky){
  return sprite(parent,x,y*.5,z,width,y,`
   uniform vec3 beam;
   void main(){
    float u=uv0.x+uv0.y*.12;
    float t=time*.241;
    float k=sin(u*59.+t)*.162+sin(u*94.+t*.73)*.13+.73;
    float a=pow(max(0.,1.-abs(2.*u-1.08)),2.)*k;
    float v=.58+uv0.y*.41;
    gl_FragColor=vec4(beam,a*v*.224*smoothstep(.0,.08,uv0.y));
   }`,{beam:{value:V(...color(hue))}});
}
function bookcase(env,x,z,rotation,w=4,h=5.8){
  const {s,r}=env,stone=s.batch('rustic_stone_wall',x,z),books=s.batch('',x,z);
  const tones=[0x5d331c,0x413730,0x644331,0x2a343a,0x714037,0x3f4440];
  const plank=(b,c,u,y,d,a,h,k)=>{
    b.box(c,x+u*cos(rotation)+d*sin(rotation),y,z-u*sin(rotation)+d*cos(rotation),a,h,k,0,rotation,0,1.8);
  };
  plank(stone,slate,0,h*.5,-.35,w,h,.58);
  for(let sign of [-1,1])plank(stone,trim,sign*w*.5,h*.5,0,.224,h,.96);
  for(let i=0;i<7;i++){
    const y=.32+i*h/7;
    plank(books,0x624730,0,y,0,w,.121,.94);
    plank(books,bronze,0,y+.045,.51,w,.043,.071);
    for(let u=-w*.5+.19;u<w*.5-.26;){
      const size=r(.104,.243),high=r(.36,.688),depth=r(.186,.259);
      if(r()>.167){
        plank(books,tones[Math.floor(r(0,tones.length))],u,y+high*.5+.05,depth,size,high,.435);
        if(r()>.46)plank(books,bronze,u,y+high*.72,depth+.231,size,.024,.027);
      }
      u+=size+.018;
    }
  }
}
function lampBase(env,o){
  const {x,z}=o,b=env.s.batch('',x,z),s=env.s.batch('rock_face_04',x,z);
  s.cyl(slate,x,.128,z,1.25,1.1,.26,12);
  s.cyl(trim,x,.31,z,1.01,.71,.12,12);
  s.cyl(slate,x,.79,z,.553,.411,.96,12);
  b.cyl(verdigris,x,1.311,z,.404,.728,.34,12);
  b.cyl(bronze,x,1.48,z,.75,.75,.104,16);
  for(let i=0;i<6;i++){
    const a=TAU*i/6,u=cos(a),v=sin(a);
    b.rod(iron,V(x+u*.44,1.24,z+v*.44),V(x+u*.53,2.52,z+v*.53),.041,.035,6);
    b.rod(bronze,V(x+u*.53,2.47,z+v*.53),V(x,2.96,z),.053,.066,6);
  }
  b.cyl(bronze,x,2.469,z,.61,.618,.069,12);
  b.cyl(bronze,x,3.015,z,.125,.01,.545,8);
  block(x,z,.85,3.15);
}


export function archive(env,r){
  const {s,fx}=env;
  const room=group(fx);
  const a={...env,r,fx:room};
  const b=s.batch('castle_brick_01',AX,-17);
  const metal=s.batch('',AX,-16);
  const mouth=descent;
  gateway(a,mouth.x,-.89,mouth.z,3.389,5.25,.567,PI*.5);
  block(mouth.x,mouth.z,.852,5.46);
  const threshold=doorway(fx,mouth.x,-.85,mouth.z,PI/2);
  const glow=aura(fx,mouth.x+.42,1.52,mouth.z,6,6,sky,.327);
  const crown=s.batch('',mouth.x,mouth.z);
  for(let side of [-1,1]){
    const x=mouth.x+.53,z=mouth.z+side*2.15;
    for(let i=0;i<2;i++){
      crown.cyl(bronze,x,.79+i*2.29,z,.39,.39,.085,10);
    }
    crown.cyl(verdigris,x,1.925,z,.312,.202,2.38,8);
    for(let i=0;i<8;i++){
      const a=i*TAU/8,dx=cos(a),dz=sin(a);
      crown.rod(bronze,V(x+dx*.33,.78,z+dz*.33),V(x+dx*.219,3.11,z+dz*.219),.027,.023,6);
    }
  }
  pyre(a,shrines[3]);
  wetFloor(s.parent);
  const archAt=(z,w=15.67,h=11)=>arch(a,AX,-.21,z,w,h,1.03,1.16);
  const wall=(x,z,w,h,d,az=0)=>{
    b.box(slate,x+AX,h/2-.16,z,w,h,d,0,az,0,3.29);
    for(let y of [.23,.76,5.94,6.42,11.02]){
      if(y>h)continue;
      b.box(trim,x+AX,y,z,w+.19,.269,d+.3,0,az,0,2.39);
    }
  };
  for(let side of [-1,1]){
    wall(side*9.39,-4.85,1.046,13,20.06);
    wall(side*9.39,-32.23,1.046,13,6.39);
    wall(side*15.966,-14.5,13.93,13,.997);
    wall(side*15.966,-29.52,13.93,13,.997);
    wall(side*22.96,-22,.99,13,15.46);
    wall(side*6.79,-35.28,5.34,13,.95);
    wall(side*4.68,-39.55,.97,12,8.52);
    for(let z of [3.65,-4.27,-12.32,-30.45]){
      column(a,AX+side*7.66,0,z,.862,6.13);
      if(side>0)archAt(z);
    }
    for(let z of [-17,-26.91]){
      for(let offset of [7.89,14.4,20.95]){
        column(a,AX+side*offset,0,z,.633,5.91);
      }
    }
    for(let offset of [7.89,14.4,20.95]){
      arch(a,AX+side*offset,0,-22,8.96,10.22,.84,1,PI/2);
    }
    for(const shelf of bookcases){
      bookcase(a,AX+side*shelf.x,shelf.z,side*shelf.a,shelf.w,shelf.h);
    }
    for(let z of [-35.46,-39.39,-43]){
      column(a,AX+side*3.925,0,z,.659,5.298);
      if(side===1)archAt(z,7.48,9.42);
    }
    const post=AX+side*6.05;
    for(let i=0;i<5;i++){
      const chainZ=-2-i*7.32;
      for(let j=0;j<12;j++)metal.cyl(verdigris,post,6.58+j*.412,chainZ,.0376,.035,.416,4);
      metal.cyl(0x826749,post,6.21,chainZ,.36,.063,.819,8);
      metal.cyl(bronze,post,5.894,chainZ,.412,.397,.088,12);
    }
  }
  wall(0,5.68,19.74,13.79,1.12);
  b.box(slate,AX,13,-15,49,1.474,49,0,0,0,3.34);
  b.box(slate,AX,11,-39,14,1.474,10,0,0,0,3.34);
  gateway(a,AX,0,4.87,3.4,5.3,.57);
  const exit=doorway(room,AX,0,4.27,0);
  // Only draw the portal from inside the room. The rear face crosses the
  // starting camera's near plane when the player walks through the door.
  exit.material.side=T.BackSide;
  glow.renderOrder=12;
  for(let z of [-7,-17,-26,-35])shaft(room,AX,12,z,9.6);
  for(let sign of [-1,1])shaft(room,AX+sign*17,12,-22,8.73);
  // A narrow grille made of interlocking spears rises when both lamps are lit.
  const gate=new Batch();
  for(let j=-9;j<=9;j++){
    const u=j*.414;
    gate.cyl(j%2?verdigris:bronze,u,5.183,0,.045,.046,10.32,7);
    gate.cyl(bronze,u,1.66,0,.154,.011,.743,6);
    for(let k=0;k<4;k++)gate.box(bronze,u,3.7+k*1.29,.047,.399,.399,.074,0,0,PI/4);
  }
  gate.box(iron,0,.89,0,8.2,.19,.24);
  gate.box(iron,0,3.71,0,8.2,.19,.24);
  const lattice=gate.mesh(room,surface(''));
  lattice.position.set(portcullis.x,0,portcullis.z);
  const crystal=s.batch('',AX,-58);
  const inner=s.batch('rock_face_04',AX,-61);
  for(let j=1;j<24;j++){
    const theta=j*TAU/24,cosine=cos(theta),sine=sin(theta);
    const x=sine*18.18,z=cosine*18.18-60;
    wall(x,z,5.11,18,1.32,theta);
    if(j%2===0){
      column(a,AX+sine*16.72,-.15,-60+cosine*16.72,.81,9.32);
      for(let k=-1;k<=1;k++){
        const X=AX+x+cosine*k*.69,Z=z-sine*k*.69;
        inner.rod(trim,V(X-sine*.73,2,Z-cosine*.73),V(X-sine*.73,10.65-k*k*1.28,Z-cosine*.73),.15,.095,6,2);
        crystal.rod(0x64e3ff,V(X-sine*.925,3.9,Z-cosine*.925),V(X-sine*.925,9.9-k*k*1.28,Z-cosine*.925),.069,.055,6);
        crystal.cyl(bronze,X-sine*.99,3.38,Z-cosine*.99,.03,.288,1.13,7);
      }
    }
  }
  for(let j=0;j<6;j++){
    arch(a,AX,0,-60,32.77,16.79,1,1.17,j*PI/6);
    const t=j*TAU/6;
    shaft(room,AX+sin(t)*10.68,15.11,-60+cos(t)*10.68,12.76);
  }
  const ceiling=s.batch('rustic_stone_wall',AX,-63);
  ceiling.cyl(slate,AX,18.424,-60,20,20,1.12,40,0,0,0,2.7);
  for(let rad of [2.4,3.13,3.4,5.55,7.31,9.44]){
    crystal.add(new T.TorusGeometry(rad,.057,5,56),bronze,AX,15.71+rad*.051,-60,-PI/2);
  }
  const eye=aura(room,AX,14.8,-60,24,24,sky,1.845);
  for(let l of [...lanterns,emberFont])lampBase(a,l);
  const source=[...lanterns,emberFont].map(o=>{
    const f=group(room,o.x,1.76,o.z);
    const orb=aura(f,0,.18,0,1.38,1.92,o===emberFont?fire:sky,1.54);
    aura(f,0,.19,0,5,5,o===emberFont?fire:sky,.66);
    return {f,orb};
  });
  const fixtures=[[-6,1.4],[6,1.4],[-6,-11.89],[6,-11.89],[-6,-29.67],[6,-29.67],
    [-12,-27.92],[12,-27.92],[-20.84,-17.85],[20.84,-17.85],[-3.23,-39.49],[3.23,-39.49]];
  for(let j=0;j<10;j++){
    const a=TAU*(j+.5)/10;
    fixtures.push([sin(a)*15.85,-60+cos(a)*15.85]);
  }
  const flames=fixtures.map(([x,z])=>{
    x+=AX;
    const c=s.batch('',x,z);
    c.cyl(iron,x,.111,z,.42,.31,.22,10);
    c.cyl(verdigris,x,.68,z,.149,.112,1.17,10);
    c.cyl(iron,x,1.239,z,.29,.533,.368,9);
    c.cyl(bronze,x,1.44,z,.561,.571,.093,10);
    const container=group(room,x,1.52,z);
    const f=flame(container,0,-.091,0);
    f.scale.multiplyScalar(.716);
    aura(container,0,.43,0,3.47,3.61,fire,.813);
    const glow=aura(container,0,.4,0,1.7,1.9,0xff7214,1.65);
    block(x,z,.311,1.46);
    return {x,z,container,glow};
  });
  return function update(g,t,dt,buf){
    const under=g.underground;
    threshold.visible=glow.visible=!under;
    room.visible=under;
    if(!under)return;
    const {p,save}=g;
    lattice.position.y=mix(lattice.position.y,g.deepOpen?10:0,1-Math.exp(-dt*2.91));
    lattice.visible=lattice.position.y<9.5;
    eye.material.uniforms.amp.value=1.6+.17*cos(t*1.38);
    for(let j=0;j<3;j++){
      const {f,orb}=source[j];
      f.visible=j===2?save.slain.includes('hart')&&!save.loot.includes('ember'):save.lamps.includes(lanterns[j].id)||save.slain.includes(lanterns[j].warden);
      orb.material.uniforms.amp.value=j===2||save.lamps.includes(lanterns[j].id)?2.84:1.04+.63*sin(t*4);
      if(!f.visible)continue;
      for(let k=0;k<28;k++){
        const h=(k*.61+t*.43)%1,A=k*12+t;
        buf.dot(f.position.x+.29*sin(A),1.69+h*1.87,f.position.z+.29*cos(A),.094,j===2?[1,.49,.09]:[.13,.731,1],1.-h);
      }
    }
    flames.sort((a,b)=>dist(p,a)-dist(p,b));
    for(let j=0;j<flames.length;j++){
      const o=flames[j];
      o.container.visible=dist(o,p)<32.21;
      if(j<5)U.lanternLight.value[j].set(o.x,2.14+.178*cos(t*11.87+j),o.z);
      if(o.container.visible)o.glow.material.uniforms.amp.value=1.27+.182*cos(t*9.77+j);
    }
  };
}

