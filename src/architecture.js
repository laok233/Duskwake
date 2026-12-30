import * as T from 'three';
import {PI,TAU,sin,cos,hypot,sqrt,min,max,clamp,smooth,mix,noise,fbm,rand,abs,floor} from './math.js';
import {edge,rim,ground,height,paving,pathWeight,roadDist,block,canStand,blocks,shrines,bells,gate,hermit,drops} from './land.js';
import {V,Batch,scale,blend,color,group,loft,cylinder} from './geometry.js';
import {textures,U,fragmentLight,surface} from './render.js';

const limestone=[.82,.851,.9],pale=[1.11,1.08,1.006],slate=[.59,.64,.706],brass=0xb38541,patina=0x5c4c32;
const loc=(x,z,a,u,v=0)=>[x+cos(a)*u+sin(a)*v,z-sin(a)*u+cos(a)*v];
function clothTexture(){
  const cn=document.createElement('canvas');cn.width=256;cn.height=640;
  const c=cn.getContext('2d'),r=rand(45);
  c.fillStyle='#87190e';c.fillRect(0,0,256,640);
  c.strokeStyle='#e3b759';c.lineWidth=5;
  c.strokeRect(10,8,236,590);c.lineWidth=1.5;c.strokeRect(17,15,222,575);
  c.translate(128,192);
  for(const [rad,w] of [[74,3],[63,1.4],[55,4]]){
    c.lineWidth=w;c.beginPath();c.arc(0,0,rad,0,TAU);c.stroke();
  }
  c.fillStyle='#ecc374';c.beginPath();
  for(let i=0;i<16;i++){
    const a=TAU*i/16,rad=i%2?13:i%4?39:i%8?92:143;
    c.lineTo(sin(a)*rad,cos(a)*rad);
  }c.closePath();c.fill();
  c.lineWidth=2;
  for(let sign of [-1,1]){
    c.beginPath();c.moveTo(sign*98,-126);c.quadraticCurveTo(sign*90,42,sign*10,112);
    c.lineTo(0,195);c.lineTo(sign*60,92);c.stroke();
  }
  c.setTransform(1,0,0,1,0,0);
  for(let i=0;i<10000;i++){c.fillStyle=r()<.5?'#240a08a2':'#ebb77c32';c.fillRect(r(0,256),r(0,640),r(1,3),r(1,5));}
  c.globalCompositeOperation='destination-out';c.fillStyle='#000';
  for(let i=0;i<120;i++){
    const x=r(0,256),y=640-abs(x-112)*.52-r()**3*160;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-r(0,9),640);c.lineTo(x+r(0,11),640);c.fill();
  }
  for(let i=0;i<29;i++){const x=r(0,256),y=r(220,610);c.fillRect(x,y,r(1,4),r(10,87));}
  return new T.CanvasTexture(cn);
}
function pennantMat(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,uniforms:{...U,cloth:{value:clothTexture()}},
    vertexShader:`
    uniform float time;
    varying vec2 uv0;
    varying vec3 pos;
    void main(){
      vec3 p=position;
      float k=1.-uv.y;
      float ph=modelMatrix[3].x*1.751;
      p.x+=k*(.22+.16*sin(4.*uv.y+time*2.7+ph));
      p.z+=.06*sin(uv.x*15.+k*3.+time*1.96)+k*(.28*sin(k*7.-time*2.5+ph)+.23);
      p.y+=k*.07*sin(time*2.51+uv.x*6.+ph);
      uv0=uv;
      pos=(modelMatrix*vec4(p,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
    fragmentShader:fragmentLight+`
    varying vec2 uv0;varying vec3 pos;uniform sampler2D cloth;
    void main(){
      vec4 c=texture2D(cloth,uv0);if(c.a<.43)discard;
      vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
      float v=.58+abs(dot(n,sunDir))*.66;
      vec3 toPlayer=heroPos+vec3(0.,1.24,0.)-cameraPosition;
      vec3 q=pos-cameraPosition;
      float d=length(q);
      float side=length(cross(normalize(toPlayer),q));
      float fade=clamp(smoothstep(.51,1.61,side)+smoothstep(length(toPlayer)-.8,length(toPlayer)+.13,d),0.,1.);
      gl_FragColor=vec4(air(c.rgb*tint*v,pos),(.052+.948*fade)*smoothstep(.49,2.77,d));
    }`
  });
}
export function flag(env,x,y,z,h,w,a=0){
  const g=new T.PlaneGeometry(w,h,8,14).translate(0,-h/2,0),m=new T.Mesh(g,env.banner);
  m.userData.banner=[g,new T.PlaneGeometry(w,h,3,6).translate(0,-h/2,0)];
  m.position.set(x,y,z);m.rotation.y=a;env.fx.add(m);
  const metal=env.s.batch('',x,z);
  metal.box(patina,x,y+.015,z,w*1.22,.079,.077,0,a);
  for(let j of [-1,1]){
    const [X,Z]=loc(x,z,a,j*w*.64);
    metal.ball(brass,X,y,Z,.069,.069,.069,0,0,0,false);
  }
}

// Arches are assembled from separate voussoirs, with a second rib on each face.
export function arch(env,x,y,z,w,h,thick,depth,a=0,partial=1){
  const {s,r}=env;
  const b=s.pair('rock_face_04',x,z,{double:true});
  const rise=h*.41,spring=y+h-rise,rad=w*.5,sharp=.48;
  const point=(side,t,k,d)=>{
    const b=t*PI*.5;
    const u=side*((rad+k)*cos(b)+sin(PI*t)*sharp*rad*.14);
    const [X,Z]=loc(x,z,a,u,d);
    return V(X,spring+(rise+k)*(sin(b)*(1-sharp)+t*sharp),Z);
  };
  const n=9;
  for(const side of [-1,1]){
    let count=partial===1?n:side<0?floor(partial*n):floor(partial*n*.32);
    // A continuous stone ribbon follows the same arch, including its
    // broken end. Keep the two faces and reveal, dropping the narrow ribs.
    const pieces=Math.ceil(count*.61),L=b.coarse;
    for(let i=0;i<pieces;i++){
      const lo=count/n*i/pieces,hi=count/n*(i+1)/pieces,k=thick,d=depth*.5;
      const A=point(side,lo,0,d),B=point(side,hi,0,d),C=point(side,hi,k,d),D=point(side,lo,k,d);
      const E=point(side,lo,0,-d),F=point(side,hi,0,-d),G=point(side,hi,k,-d),H=point(side,lo,k,-d);
      L.quad(A,D,C,B,pale,2,side<0);L.quad(E,F,G,H,pale,2,side<0);
      L.quad(A,B,F,E,scale(pale,.83),2,side<0);L.quad(D,H,G,C,pale,2,side<0);
      if(i===pieces-1)L.quad(B,C,G,F,pale,2);
    }
    for(let i=0;i<count;i++){
      const lo=i/n,hi=(i+.985)/n,k=thick*r(.936,1.011),d=depth*.5*r(.975,1.024);
      let c=scale(pale,r(.87,1.26));
      const A=point(side,lo,0,d),B=point(side,hi,0,d),C=point(side,hi,k,d),D=point(side,lo,k,d);
      const E=point(side,lo,0,-d),F=point(side,hi,0,-d),G=point(side,hi,k,-d),H=point(side,lo,k,-d);
      b.quad(A,D,C,B,c,2,side<0);b.quad(E,F,G,H,c,2,side<0);
      b.quad(A,B,F,E,scale(c,.83),2,side<0);b.quad(D,H,G,C,c,2,side<0);
      if(i===count-1)b.quad(B,C,G,F,c,2);
      for(const front of [-1,1]){
        const v=front*d;
        b.rod(scale(c,1.18),point(side,lo,k*.16,v),point(side,hi,k*.16,v),k*.127,k*.127,6,2);
      }
    }
  }
}
export function column(env,x,y,z,radius,h,broken=false,cap=false,solid=true){
  const {s,r}=env;
  const b=s.pair('rustic_stone_wall',x,z),col=scale(limestone,r(.88,1.04)),f=radius;
  const base=y-.42;
  if(solid)block(x,z,f*1.15,h+1.25,base);
  const step=min(.58,f*.66);
  for(let j=0;j<3;j++){
    const w=f*(3.28-j*.36);
    b.box(scale(col,.95+j*.065),x,base+step*(.5+j),z,w,step+.003,w,0,0,0,2.4);
  }
  const foot=base+3*step;
  const n=max(1,Math.floor((y+h-foot)/(f*1.7))),seg=(y+h-foot)/n;
  // A single tapered shaft sits between the pedestal and its capital.
  // Keeping the real anchor points prevents a gap below banners and roofs.
  const L=b.coarse,top=y+h;
  L.box(col,x,base+step*1.5,z,f*2.85,step*3,f*2.85,0,0,0,2.4);
  L.add(cylinder(.871,7,true),col,x,(foot+top)*.5,z,0,.3,0,f,top-foot,f,2,1);
  if(broken)L.box(scale(col,.86),x,top+.036,z,f*1.74,.22,f*1.74,.036,0,-.074,2.4);
  else{
    L.box(col,x,top+.32*f,z,2.52*f,.74*f,2.52*f,0,0,0,2.4);
    if(cap)L.add(cylinder(.006,6,true),slate,x,top+2.982*f,z,0,.33,0,1.18*f,4.59*f,1.18*f,3,2);
  }
  for(let j=0;j<n;j++){
    const v=j/n,q=f*(1-v*.13);
    b.cyl(scale(col,r(.858,1.08)),x,foot+(j+.5)*seg,z,q*.973,q*.952,seg-.012,10,0,.3,0,2);
  }
  for(let j=0;j<8;j++){
    const a=TAU*j/8;
    const rad=f*.895,px=x+sin(a)*rad,pz=z+cos(a)*rad;
    b.cyl(scale(col,1.108),px,(foot+y+h)*.5,pz,.139*f,.114*f,y+h-foot,5,0,a,0,2);
  }
  for(let k=0;k<2;k++){
    const Y=k?y+h:foot;
    if(k&&broken){
      b.cyl(scale(col,.76),x,Y+.07,z,f*.82,f*.62,.36,9,r(-.23,.22),0,.19,2);continue;
    }
    for(const [offset,low,top,len] of [[0,1.017,1.07,.23],[.21,1.16,1.16,.19],[.32,1.06,1.18,.16],[.52,1.19,1.4,.28]]){
      const o=k?offset:.42-offset;
      b.cyl(col,x,Y+o*f,z,f*(k?low:top),f*(k?top:low),len*f,10,0,PI/10,0,1.6);
    }
    if(k){
      b.box(col,x,Y+.76*f,z,2.63*f,.24*f,2.63*f,0,0,0,2.4);
      if(cap){
        b.cyl(slate,x,Y+2*f,z,1.20*f,.41*f,2.36*f,8,0,.33,0,2);
        b.cyl(pale,x,Y+4.14*f,z,.5*f,.018*f,2.25*f,8,0,0,0,2);
      }
    }
  }
}
export function gateway(env,x,y,z,w,h,r,a=0,partial=1,banners=false){
  const spring=h*.59;
  for(let side of [-1,1]){
    const [X,Z]=loc(x,z,a,side*(w*.5+r*.69));
    const broken=partial<1&&side===1;
    column(env,X,y,Z,r,spring-.58*r,false,!broken);
    if(banners&&!broken){
      const [u,v]=loc(X,Z,a,0,r*1.41);
      flag(env,u,y+spring-.08,v,spring*.87,1.47*r,a);
    }
  }
  arch(env,x,y,z,w,h,1.4*r,r*1.68,a,partial);
}
function wall(env,x,z,angle,n,h,w=1.25,depth=.99,ruin=true){
  const {s,r}=env,b=s.batch('rustic_stone_wall',x,z);
  for(let j=0;j<n;j++){
    let [X,Z]=loc(x,z,angle,j*w);
    const y=height(X,Z)-.56,H=h*(ruin?.76+.26*noise(j*.36,x)+r(-.21,.19):1)+.46;
    b.box(limestone,X,y+H*.5,Z,w+.01,H,depth,0,angle,0,2.97);
    b.box(pale,X,y+H+.12,Z,w+.01,.268,depth+.2,0,angle,r(-.055,.055),2.37);
    block(X,Z,max(w,depth)*.53,H+.25,y);
  }
}
function spire(env,x,y,z,h,rad,broken=false){
  const {s,r}=env,b=s.batch('castle_brick_01',x,z);
  const top=s.batch('rock_face_04',x,z);
  const c=scale(limestone,r(.642,.91));
  b.cyl(c,x,y+h*.47,z,rad*1.02,rad*.86,h*.94,10,0,0,0,4.2);
  for(let k=0;k<8;k++){
    const a=TAU*k/8,xx=x+sin(a)*rad*.919,zz=z+cos(a)*rad*.919;
    const H=h*r(.83,.96);
    b.box(scale(c,.92),xx,y+H*.5,zz,rad*.29,H,rad*.31,0,a,0,3.8);
    if(!broken||r()<.63)top.cyl(c,xx,y+H+rad*.61,zz,rad*.23,.021,1.8*rad,6,0,0,0,2);
    const u=x+sin(a)*rad*.931,v=z+cos(a)*rad*.931;
    top.cyl([.117,.12,.117],u,y+h*.786,v,rad*.17,rad*.022,h*.19,5,0,0,0,2);
  }
  top.cyl(c,x,y+h*.89,z,rad*.943,rad,.51,10,0,0,0,1.98);
  if(!broken){
    top.cyl(slate,x,y+h*1.062,z,rad*1.084,rad*.34,h*.279,10,0,0,0,2);
    top.cyl(pale,x,y+h*1.19,z,rad*.47,rad*.5,.34,10,0,0,0,2);
    top.cyl(slate,x,y+h*1.343,z,rad*.52,.012,h*.29,8,0,0,0,2);
  }
}
// The inside of the casting, bell mouth and crown share a continuous profile.
// All three bells use the same star insignia as the banners along the high road.
function bellMetal(){
  return new T.ShaderMaterial({
    uniforms:{...U,bronze:{value:textures.rock_surface},voice:{value:0}},
    vertexShader:`
      attribute vec3 color;
      varying vec3 pos,N,col,local;
      void main(){
        local=position;col=color;N=mat3(modelMatrix)*normal;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:fragmentLight+`
      uniform sampler2D bronze;
      uniform float voice;
      varying vec3 pos,N,col,local;
      void main(){
        vec3 n=normalize(N);
        vec3 v=normalize(cameraPosition-pos);
        // Between a player and the camera the hanging bell becomes gauze.
        vec3 toHero=heroPos+vec3(0.,1.17,0.)-cameraPosition;
        vec3 ray=pos-cameraPosition;
        if(length(ray)<length(toHero)-.43){
          float fade=smoothstep(.84,1.86,length(cross(ray,normalize(toHero))))*smoothstep(.59,2.1,length(ray));
          if(fract(52.982*.01*dot(floor(gl_FragCoord.xy),vec2(.195,.791)))>fade)discard;
        }
        vec2 uv=vec2(atan(local.x,local.z)*.63661977,local.y);
        float grain=texture2D(bronze,uv*vec2(1.,.52)).g;
        float speck=texture2D(bronze,uv*vec2(2.,2.83)).r;
        vec3 r=reflect(-v,n);
        float edge=pow(1.-clamp(dot(n,v),0.,1.),2.);
        float spec=pow(max(0.,dot(n,normalize(sunDir+v))),26.);
        float cloud=max(0.,r.y*.5+.5);
        float gloss=smoothstep(.57,.87,col.r);
        float exposure=shade(pos+.028*n);
        float wear=smoothstep(.38,.66,grain*.68+speck*.32)*(1.-gloss);
        vec3 metal=mix(col,vec3(.24,.378,.324),wear*.937)*(.452+.85*grain+.51*speck);
        vec3 c=illuminate(metal,pos,n,exposure);
        c+=metal*(.16+.31*cloud+.61*pow(cloud,6.)+.47*edge);
        c+=vec3(.978,.72,.44)*(.05+.95*spec)*(.21+.79*exposure);
        c+=vec3(1.,.865,.57)*(.58*edge+.23*cloud)*(.22+.78*gloss);
        c+=vec3(1.,.544,.103)*voice*(.18+.71*gloss+.51*edge);
        if(dot(local.xz,local.xz)>.058&&dot(n,normalize(vec3(local.x,0.,local.z)))<-.69)c*=.52;
        gl_FragColor=vec4(air(c,pos),1.);
      }`
  });
}
function bellModel(env,id,x,y,z,size=1){
  const g=group(env.fx,x,y+size*1.87,z);
  const gold=0xcd9a4f,green=0x335251,body=0x765030;
  const metal=bellMetal();
  const rings=[
    [1.50,.033],[1.44,.32],[1.26,.48],[.62,.592],[.28,.74],[.04,.91],
    [.006,.926],[-.015,.973],[.006,1.016],[.055,1.035],[.102,1.018],
    [.154,.945],[.22,.877],[.373,.779],[.604,.688],[1.273,.567],
    [1.442,.496],[1.556,.369],[1.60,.159],[1.626,.018]
  ];
  const add=(b,container)=>{
    const mesh=b.mesh(container,metal);
    mesh.position.y=-1.87*size;mesh.scale.setScalar(size);
    return mesh;
  };
  for(let low of [false,true]){
    const b=new Batch(),n=low?20:48;
    b.loft(body,rings,n,0,null,false);
    // Molded trim and the raised border of the inscription.
    for(const [h,r,w,c] of [[.06,1.034,.022,gold],[.154,.951,.018,green],[.195,.91,.018,gold],
        [.33,.819,.015,gold],[.40,.778,.015,gold],[1.078,.612,.018,gold],[1.18,.603,.009,gold],
        [1.242,.597,.021,gold],[1.38,.55,.027,green],[1.538,.423,.022,gold],[1.616,.203,.041,gold]]){
      if(low&&w<.019)continue;
      b.loft(c,[[h-w,r-.018],[h-.51*w,r+.02],[h+.51*w,r+.02],[h+w,r-.022]],n,0,null,false);
    }
    b.rod(patina,V(0,1.577,0),V(0,1.99,0),.122,.094);
    if(!low){
      for(let j=0;j<8;j++){
        const a=j*TAU/8,cs=cos(a),sn=sin(a);
        const point=(u,h)=>{
          const y=.765+h,r=.67-.181*h+.24*max(0,.583-y);
          const d=sqrt(max(0,r*r-u*u));
          return V(d*sn+u*cs,y,d*cs-u*sn);
        };
        if(j%2){
          b.rod(gold,point(0,-.294),point(0,0),.006,.037,5);
          b.rod(gold,point(0,0),point(0,.26),.037,.005,5);
          continue;
        }
        let prev=point(0,.199);
        for(let i=1;i<=16;i++){
          const f=i*TAU/16,spoke=i%2?.103:i%4?.211:.3;
          const q=point(.188*sin(f),.199*cos(f));
          b.rod(gold,prev,q,.009,.009,5);prev=q;
          b.rod(gold,point(0,0),point(.8*spoke*sin(f),spoke*cos(f)),.032,.003,4);
        }
        const center=point(0,0);
        b.ball(green,center.x,center.y,center.z,.052,.055,.052,0,0,0,false);
      }
      for(let j=0;j<32;j++){
        const a=j*TAU/32;
        b.ball(gold,sin(a)*.602,1.129,cos(a)*.602,.015,.022,.015,0,0,0,false);
      }
    }
    g.userData[low?'far':'near']=add(b,g);
  }
  const outline=new Batch();
  outline.loft(body,rings.filter((_,i)=>[0,2,4,6,9,10,13,15,17,19].includes(i)),12,0,null,false);
  outline.loft(gold,[[.048,1.04],[.103,1.03]],12,0,null,false);
  outline.cyl(patina,0,1.794,0,.139,.118,.41,5);
  g.userData.outline=add(outline,g);g.userData.outline.visible=false;
  const b=new Batch();
  b.rod(patina,V(0,-.13,0),V(0,1.56,0),.047,.063);
  b.ball(body,0,-.07,0,.137,.188,.137);
  b.cyl(gold,0,-.094,0,.139,.139,.033,12);
  b.cyl(patina,0,-.283,0,.047,.061,.14,8);
  const clapper=group(g,0,-.37*size);
  add(b,clapper).position.y=-1.5*size;
  Object.assign(g.userData,{clapper,metal});
  env.ringing[id]=g;return g;
}
function tower(env,x,z,w,east=false){
  const {s,r}=env,y=height(x,z);
  const stone=s.batch('rock_face_04',x,z),iron=s.batch('',x,z);
  for(let i=0;i<3;i++)stone.cyl(pale,x,y+.013+i*.098,z,w*1.19-.26*i,w*1.19-.26*i,.131,12,0,.21,0,2);
  const span=w*.79;
  for(let a of [-1,1])for(let b of [-1,1]){
    const u=x+a*span,v=z+b*span;
    column(env,u,y,v,w*.193,w*1.97,false,true);
    if(b===1){
      flag(env,u,y+w*1.9,v+.86,w*1.8,1.14);
    }
  }
  for(let k of [-1,1]){
    arch(env,x,y,z+k*span,w*1.345,w*3.21,w*.29,w*.414,0,east&&k<0?.65:1);
    arch(env,x+k*span,y,z,w*1.345,w*3.21,w*.29,w*.414,PI/2,k===-1?.69:1);
    stone.box(limestone,x+k*span,y+w*1.96,z,w*.28,w*.31,w*1.8,0,0,0,2);
  }
  stone.box(slate,x,y+w*1.97,z,w*1.98,.49,.59,0,0,0,2);
  const H=w*1.97;
  iron.cyl(patina,x,y+(H+3.94)/2,z,.085,.085,max(.1,H-3.94),12);
  bellModel(env,east?'east':'west',x,y+1.48,z,1.47);
  block(x,z,.64,5,y+.87,'bell');
  wall(env,x-6.15,z-5,0,4,3);
  wall(env,x+2.35,z-5,0,3,2.84);
  for(let j of [-1,1]){
    const X=x+j*6.2;
    column(env,X,y,z+1,.65,r(3.9,6.1),true);
    if(east)column(env,X,y,z+6,.58,r(3.7,5.6),j===1);
  }
}
function bridge(env){
  const {s,r}=env,y=5.2;
  const b=s.batch('monastery_stone_floor',0,-76),wall=s.batch('rustic_stone_wall',0,-76);
  for(let k=0;k<13;k++){
    const z=-64-2.2*k;
    b.box(limestone,0,y-.26,z,9.52,.51,2.221,0,0,0,3.5);
    for(let j of [-1,1]){
      const x=j*4.54;
      wall.box(slate,x,y-.8,z,.8,2.1,2.22,0,0,0,2.8);
      if((j===1&&k===8)||(j===-1&&k===5)||k>10)continue;
      wall.box(limestone,x,y+.27,z,.61,.96,2.21,0,0,0,2.8);
      wall.box(pale,x,y+.79,z,.68,.197,2.21,0,0,0,2.8);
      if(k%3===1&&k<10)column(env,x,y,z,.54,r(2.48,4.03),k===4,k!==4);
    }
    if(k%4===0)wall.box(limestone,0,y-11,z,9.25,21,2.4,0,0,0,3);
  }
  gateway(env,0,y,-65,5.25,10,1.034,0,1,true);
  for(let j of [-1,1]){
    spire(env,j*7.52,y-2,-65.08,8.12,1.97);
    block(j*7.52,-65.08,2.38,15);
  }
  gateway(env,0,y,-86.5,6.47,8.05,1,0,.56,true);
}
function arena(env){
  const {s,r}=env,y=5.2,z=-105;
  const floor=s.batch('monastery_stone_floor',0,z),base=s.batch('castle_brick_01',0,z);
  const rings=s.batch('',0,z);
  base.cyl(slate,0,y-10.37,z,16.9,18.99,20,40,0,0,0,3.4);
  floor.add(new T.CylinderGeometry(19,19,.59,64),limestone,0,y-.295,z,0,0,0,1,1,1,9,9);
  for(let rad of [3.3,3.65,11.44,11.55,14.2,17.74]){
    rings.add(new T.RingGeometry(rad-.049,rad+.049,84),patina,0,y+.008,z,-PI/2);
  }
  for(let j=0;j<32;j++){
    const a=TAU*j/32,x=sin(a)*18.34,Z=z+cos(a)*18.34;
    if(j===0||j===1||j===31)continue;
    let H=r(5,16)*(j===2||j===30?.69:1);
    if(j%2===0){
      column(env,x,y,Z,1.04,H,j%6===0,true);
      if(j%4===0)flag(env,x-.95*sin(a),y+H*.82,Z-.95*cos(a),H*.724,1.94,a+PI);
    }else if(j%5!==0){
      base.box(limestone,x,y+1.45,Z,5.2,3.05,1.68,0,a,0,2.98);
      block(x,Z,1.31,3);
    }
    if(j%4===2)spire(env,x*1.64,y-19,z+(Z-z)*1.64,r(14.1,17),r(1.72,2.2));
  }
  gateway(env,0,y,-120,9.8,15.4,1.34,0,1,true);
  bellModel(env,'last',0,y+3.45,-118.5,3.33);
  for(let j of [-1,1]){
    const b=s.batch('',0,-118);
    b.rod(patina,V(j*.27,y+9.36,-118.5),V(j*5,y+10,-120),.14,.16);
  }
}
export function pyre(env,p){
  const {s}=env,{x,z}=p,y=height(x,z),rock=s.pair('rock_face_04',x,z),metal=s.pair('',x,z);
  block(x,z,.637,1.28);
  for(let j=0;j<3;j++){
    rock.cyl(j===1?limestone:pale,x,y+.078+.13*j,z,1.12-.184*j,1.067-.184*j,.133,10,0,.19,0,1.84);
  }
  const pan=metal.coarse;
  rock.coarse.cyl(limestone,x,y+.195,z,1.1,.775,.39,9);
  pan.add(cylinder(.498,8,true),patina,x,y+.493,z,0,0,0,.61,.251,.61);
  pan.add(cylinder(2.42,8,true),0x302722,x,y+.789,z,0,0,0,.315,.373,.315);
  pan.cyl(brass,x,y+.958,z,.738,.779,.081,9);
  pan.cyl(0x261815,x,y+1,z,.707,.626,.061,9);
  metal.cyl(patina,x,y+.48,z,.61,.31,.26,12);
  metal.cyl(brass,x,y+.612,z,.38,.38,.061,12);
  metal.cyl(0x34261f,x,y+.78,z,.31,.722,.35,12);
  metal.cyl(brass,x,y+.946,z,.759,.771,.06,16);
  metal.cyl(0x422516,x,y+.984,z,.69,.64,.07,24);
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    const top=V(x+.767*cos(a),y+1.098+.118*(i%2),z+.767*sin(a));
    const root=V(x+.383*cos(a),y+.69,z+.383*sin(a));
    metal.rod(patina,root,top,.06,.015,6);
    if(i%2)pan.rod(patina,root,top,.071,.016,3);
  }
  for(let i=0;i<8;i++){
    const a=TAU*i/8;
    metal.box(0x2a211e,x+.17*sin(a),y+1.054,z+.17*cos(a),.6,.11,.16,.17,a,-.17);
  }
}
export function architecture(s,fx,r){
  const env={s,fx,r,banner:pennantMat(),ringing:{}};
  // Broken processional arcade at the opening overlook.
  gateway(env,-9.29,6.44,-6.61,4.58,7.36,.743,.018,1,true);
  
  wall(env,-5.8,-7.29,PI*.49,3,1.26,1.18,1.02);
  column(env,-3.96,height(-3.96,-8.7),-8.7,.449,1.48,true);
  column(env,5.65,6,-6.48,.486,1.66,true);
  gateway(env,-3.95,height(-3.95,-22.3),-22.3,3.96,6.78,.66,.28,.458,true);
  wall(env,5.2,-16.69,.55,4,1.98);
  wall(env,-15.41,-10,.57,4,3.2);
  for(const shrine of shrines.slice(0,3))pyre(env,shrine);
  block(hermit.x,hermit.z,.445,2);
  bridge(env);arena(env);
  tower(env,bells[0].x,bells[0].z,3.28);
  tower(env,bells[1].x,bells[1].z,3.41,true);
  for(let side of [-1,1]){
    for(let i=0;i<4;i++){
      const x=side*r(27,39),z=-70-r(2.5,13);
      spire(env,x,-14,z,r(14,17),r(1.4,1.95),i===2);
    }
    for(let i=0;i<4;i++){
      const x=side*(8+i*5.2),z=-46+side*i;
      if(roadDist(x,z)<2.06)continue;
      column(env,x,height(x,z),z,r(.49,.722),r(1.7,5.73),i%3!==1);
    }
  }
  wall(env,6.84,-27,.37,4,2.31);
  gateway(env,0,-.19,-39.6,6.98,7.56,.783,-.15,.643,true);
  wall(env,-23,-51.1,.19,5,3.39);
  wall(env,15.23,-48.9,.61,6,2.73);
  gateway(env,22.94,1.91,-43,5.23,7.7,.66,-1.15,1);
  wall(env,40,-36,-.9,4,2.1);
  // A line of high aqueducts terminates in distant ruined watchtowers.
  for(let side of [-1,1]){
    for(let j=0;j<8;j++){
      const x=side*(57+r(-.26,.26)),z=-3-j*11;
      if(j%4===0)spire(env,x,-14,z,r(19,22),2.52,j!==4);
      if(j>2||side>0){
        column(env,x,-17,z,1.52,24,false,false,false);
        arch(env,x,-16,z-5.5,8.16,37,2.91,2.1,PI/2,j===3?.65:1);
      }
    }
  }
  return env;
}
