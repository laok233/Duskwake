import * as T from 'three';
import {PI,TAU,sin,cos,hypot,sqrt,min,max,clamp,smooth,mix,noise,fbm,rand,abs,floor} from './math.js';
import {edge,rim,ground,height,paving,pathWeight,roadDist,block,canStand,blocks} from './land.js';
import {V,Batch,scale,blend,color,align,cylinder} from './geometry.js';
import {textures,U,fragmentLight,Renderer} from './render.js';

const size=384;
function foliageAtlas(){
  const cn=document.createElement('canvas');
  cn.width=4*size;cn.height=size*2;
  const c=cn.getContext('2d'),r=rand(682);
  function blade(x,y,dx,h,w,shade,tip){
    c.fillStyle=shade;
    c.beginPath();c.moveTo(x-w,y);
    c.quadraticCurveTo(x+dx*.33,y-h*.8,x+dx,y-h);
    c.quadraticCurveTo(x+dx*.32+w,y-h*.68,x+w,y);
    c.closePath();c.fill();
    if(tip){
      for(let j=0;j<8;j++){
        c.beginPath();c.ellipse(x+dx+dx*.009*j+r(-2,2),y-h-j*3.1,r(1,2.1),5,dx*.005+r(-.2,.2),0,TAU);c.fill();
      }
    }
  }
  function leaf(x,y,a,l,w,v){
    c.fillStyle='rgb('+v+','+v+','+v+')';
    c.save();c.translate(x,y);c.rotate(a);
    c.beginPath();c.moveTo(0,0);c.lineTo(w*.68,-l*.46);c.lineTo(w*.53,-l*.65);c.lineTo(0,-l);c.lineTo(-w*.74,-l*.48);c.closePath();c.fill();
    c.restore();
  }
  for(let id=0;id<8;id++){
    c.save();c.translate((id%4)*size,Math.floor(id*.25)*size);
    c.beginPath();c.rect(4,4,size-8,size-8);c.clip();
    if(id===4||id===5){
      const count=id===4?66:34;
      for(let j=0;j<count;j++){
        const a=r(0,TAU),dis=sqrt(r()),x=size*.5+cos(a)*dis*126,y=size*.5+sin(a)*dis*124;
        const light=r(88,225);
        for(let l=0;l<24;l++){
          const ang=r(0,TAU),k=sqrt(r())*33;
          leaf(x+cos(ang)*k,y+sin(ang)*k,ang+PI*.5+r(-.85,.85),r(8,27),r(3.2,12),floor(light*r(.75,1.3)));
        }
      }
    }else if(id===7){
      for(let j=0;j<9;j++){
        const x=184+r(-31,31),a=(j/8-.5)*2.1,dx=145*sin(a),h=r(220,361)*cos(a);
        for(let l=1;l<25;l++){
          let t=l/25;
          for(let side of [-1,1])leaf(x+dx*t,381-h*(t*1.6-.6*t*t),a+side*(1.55-t*.6),sin(t*PI)**.46*42,6.65,floor(r(118,232)));
        }
        blade(x,381,dx,h,1.75,'#adadad');
      }
    }else{
      const flower=id===3||id===6, count=flower?38:id===1?145:253;
      for(let j=0;j<count;j++){
        const x=192+r(-145,145),d=(x-192)/145,k=sqrt(1-d*d*.84);
        const h=r(.12,1)*(id===1?320:297)*k;
        const dx=(d*r(0,65)+r(-43,47)+16)*h/230;
        const v=floor(r(119,255));
        const shade='rgb('+v+','+v+','+v+')';
        blade(x,390,dx,h,r(.9,id===2?6.1:2.7),shade,id===1&&j%3===0);
        if(flower&&j<24){
          const X=x+dx,Y=390-h;
          // Encode the flower separately from the stem so both survive mipmapping.
          c.fillStyle='#ff280d';
          for(let i=0;i<5;i++){
            const a=i/5*TAU;
            c.beginPath();c.ellipse(X+sin(a)*7,Y+cos(a)*4,6,r(4,9),-a,0,TAU);c.fill();
          }
          c.fillStyle='#542723';c.beginPath();c.arc(X,Y,4,0,TAU);c.fill();
        }
      }
    }
    c.restore();
  }
  const tex=new T.CanvasTexture(cn);
  tex.anisotropy=1;
  if(Renderer.software)tex.minFilter=T.LinearMipmapNearestFilter;
  return tex;
}

// Clusters are crossed planes for shrubs and camera-facing cards for thin stems.
const cardLayout=`
      attribute vec3 color;
      attribute vec4 spec;
      varying vec3 pos,col;
      varying vec2 uv0;
      varying float vl,id;
`;
const cardPosition=`
        id=spec.w;
        vl=uv.y;col=color;
        bool leaf=id==4.||id==5.;
        float t=time*1.75+position.x*1.2+position.z*.57;
        float wind=sin(t)+.38*sin(t*2.35+position.x)+.62*sin(time*1.25+position.z*.84);
        float dis=length(position.xz-cameraPosition.xz);
        float fade=leaf?1.:1.-smoothstep(27.+spec.y*12.,38.+spec.y*20.,dis);
        if(!leaf)fade*=smoothstep(.864,2.14,dis);
        vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
        vec3 up=vec3(0.,1.,0.);
        float base=0.;
        if(leaf){
          vec3 vy=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
          up=vy*cos(spec.z)-right*sin(spec.z);
          right=right*cos(spec.z)+vy*sin(spec.z);
          base=.5;
          if(position.x>1350.)fade*=smoothstep(.963,2.638,distance(position,cameraPosition));
        }else if(spec.z>0.)right=normalize(right+vec3(cos(spec.z),0.,sin(spec.z))*.72);
        pos=position+(uv.x-.5)*right*spec.x*fade+(vl-base)*up*spec.y*fade;
        if(!leaf){
          pos.x+=(wind*.084+.09)*vl*vl*spec.y;
          float ratio=1.-smoothstep(.0,.48,length(position.xz-heroPos.xz));
          pos.xz+=(position.xz-heroPos.xz)*ratio*vl*1.4;
          pos.y-=vl*spec.y*ratio*.83;
        }else pos.x+=wind*.063*vl;
        uv0=(vec2(mod(id,4.),1.-floor(id*.25))+uv)*vec2(.25,.5);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
`;
const cardVertex=`uniform float time;uniform vec3 heroPos;${cardLayout}void main(){${cardPosition}}`;
let atlas;
export class Garden{
  constructor(parent,span=13){
    this.parent=parent;this.span=span;this.batches={};
    this.material=new T.ShaderMaterial({
      uniforms:{...U,atlas:{value:atlas??=foliageAtlas()}},
      side:T.DoubleSide,
      vertexShader:fragmentLight+cardLayout+`
      varying vec3 direct,scatter;
      void main(){
        ${cardPosition}
        // Calculate illumination once per card corner. Foliage often occupies
        // eight or more layers of the same pixels at the edge of a path.
        vec3 v=normalize(cameraPosition-pos);
        float glow=pow(max(0.,dot(v,-sunDir)),3.);
        vec3 sc=(lightMatrix*vec4(pos+vec3(.0,.10,.0),1.)).xyz*.5+.5;
        float f=step(sc.z-.0005,texture2D(shadeMap,sc.xy).r);
        if(length(pos.xz-heroPos.xz)<9.){
          vec3 ac=(actorMatrix*vec4(pos,1.)).xyz*.5+.5;
          f*=step(ac.z-.0008,texture2D(actorMap,ac.xy).r);
        }
        vec3 lit=vec3(.54,.6,.62)+vec3(.84,.72,.47)*f*(.67+glow*.52);
        vec3 lamp=localLight(pos,vec3(0.,1.,0.));
        scatter=air(vec3(0.),pos);
        direct=air((lit+lamp)*tint,pos)-scatter;
      }`,
      fragmentShader:`
      uniform sampler2D atlas;
      varying vec3 col,direct,scatter;
      varying vec2 uv0;
      varying float vl,id;
      void main(){
        vec4 mask=texture2D(atlas,uv0);
        vec2 cell=abs(fract(uv0*vec2(4.,2.))-.5);
        if(mask.a<.32||max(cell.x,cell.y)>.486)discard;
        float occlusion=(id>3.5&&id<5.5)?.92:(.39+.95*vl);
        vec3 base=col*occlusion*(.46+.76*mask.r);
        if(abs(id-3.)<.1||abs(id-6.)<.1)
          base=mix(vec3(.179,.221,.079)*occlusion,base,smoothstep(.04,.237,mask.r-mask.g));
        gl_FragColor=vec4(base*direct+scatter,1.);
      }`
    });
    this.material.userData.cardVertex=cardVertex;
  }
  card(x,y,z,w,h,ang,id,c){
    const leaf=id===4||id===5;
    const k=[floor((x+4)/this.span),floor((z+4)/this.span),leaf?1:0].join();
    const b=this.batches[k]||(this.batches[k]={p:[],uv:[],col:[],d:[],i:[],leaf});
    const i=b.p.length/3,cl=color(c);
    for(let j=0;j<4;j++){
      b.p.push(x,y,z);b.col.push(...cl);b.d.push(w,h,ang,id);
    }
    b.uv.push(0,0,1,0,1,1,0,1);
    b.i.push(i,i+1,i+2,i,i+2,i+3);
  }
  done(){
    for(const b of Object.values(this.batches)){
      const g=new T.BufferGeometry();
      for(const [name,n,array] of [['position',3,b.p],['color',3,b.col],['uv',2,b.uv],['spec',4,b.d]])
        g.setAttribute(name,new T.Float32BufferAttribute(array,n));
      g.setIndex(b.i);g.computeBoundingSphere();g.boundingSphere.radius+=2.9;
      const o=new T.Mesh(g,this.material);
      o.userData.grass=!b.leaf;this.parent.add(o);
    }
    this.batches={};
  }
}
function tree(s,g,r,x,z,h,kind){
  const y=height(x,z)-.23;
  const b=s.pair('bark_brown_02',x,z,{kind:'wood'});
  // Preserve the fork positions that support the foliage cards. Trunks
  // retain both bends. Smaller limbs taper in a single open segment.
  function branch(a,c,r,ratio,sides){
    b.coarse.add(cylinder(ratio,sides,true),tone,(a.x+c.x)*.5,(a.y+c.y)*.5,(a.z+c.z)*.5,
      align(a,c),0,0,r,a.distanceTo(c),r,1,1.4);
  }
  const girth=h*r(.047,.075);
  block(x,z,girth*.97,h*.8,y,'tree');
  const lean=r(-1.6,1.6),dead=kind===2;
  const tone=dead?[.54,.55,.57]:[.57,.51,.51];
  const tint=kind===0?blend(0xab2610,0xe37215,r(0,.54)):blend(0x5c501e,0xb78a36,r());
  function limb(start,end,radius,n,ang){
    const vec=end.clone().sub(start),mid=vec.clone().multiplyScalar(.52).add(start);
    mid.x+=r(-.15,.15)*vec.length();mid.z+=r(-.13,.13)*vec.length();
    b.rod(tone,start,mid,radius,radius*.76,n>1?8:5,1.8);
    b.rod(tone,mid,end,radius*.83,radius*.33,n>1?8:5,1.8);
    if(n>=2){
      const sides=n===3?6:4;
      // Overlap the two open ends so the sky cannot shine through a bend.
      const bend=mid.clone().lerp(end,.087);
      branch(start,bend,radius*1.03,.82,sides);
      branch(mid.clone().lerp(start,.071),end,radius*.89,.41,sides);
    }else if(n===1)branch(start,end,radius*1.14,.19,3);
    if(n>0){
      const count=n===3?5:n===2?3:2;
      for(let j=0;j<count;j++){
        const dir=ang+(n===3?j*TAU/count:r(-1.42,1.42)),reach=h*r(.124,.236)*(n===3?1.18:n===1?.59:1);
        const root=mid.clone().lerp(end,n===3?j*.24:r(0,1));
        const dest=root.clone().add(V(cos(dir)*reach+lean*.119,h*r(n===3?.18:.018,n===3?.39:.188),sin(dir)*reach));
        if(n===3&&j===count-1)dest.y+=.105*h;
        limb(root,dest,radius*(n===3?.47:.54),n-1,dir);
      }
    }else if(!dead){
      for(let i=0;i<3;i++){
        const w=r(.22,.401)*h;
        const X=end.x+r(-.07,.07)*h,Y=end.y+r(-.066,.066)*h,Z=end.z+r(-.08,.08)*h;
        const light=clamp(.65+(Y-y-h*.65)/h*.9+(x-X)/h*.6+(z-Z)/h*.82,.42,1.52)*r(.74,1.17);
        g.card(X,Y,Z,w,w*r(.58,.93),r(-1,1),i===2?5:4,scale(tint,light));
      }
    }
  }
  const trunk=V(x,y,z);
  for(let j=0;j<7;j++){
    const a=TAU*j/7;
    const base=V(x+girth*2.9*sin(a),y+.08,z+girth*2.9*cos(a)),end=V(x,y+girth*3.8,z);
    b.rod(tone,base,end,girth*.26,girth*.61,6,1.7);
    if(j%2===0)branch(base,end,girth*.26,2.38,3);
  }
  limb(trunk,V(x+lean*.23,y+h*.54,z-.27),girth,3,r(0,TAU));
}
export function grow(s,parent,r){
  const g=new Garden(parent);
  for(const [x,z,h,k] of [[8.48,-7.25,8.31,0],[-13,-11,6.5,2],[-8.75,-19,7,0],[12,-12,6,1],[7,-24,8,2],[-13,-31,10,0],[-20,-44,8,0],[13,-51,9,0],[10,-59,7,2],[-5,7,7,2],[8,3,7,0],[38,-42,6,1],[-40.5,-60.4,8,2]]){
    tree(s,g,r,x,z,h,k);
  }
  for(let i=0;i<148;i++){
    const x=r(-46,46),z=r(-61,-19);
    if(x>15&&r()<.55||roadDist(x,z)<4.4||!canStand(x,z,2.3)||paving(x,z)>.04)continue;
    if(abs(x)<6&&z<-28)continue;
    tree(s,g,r,x,z,r(4.1,9.3),r()<.32?2:x<0?0:1);
  }
  for(let i=0;i<49000;i++){
    const near=i<5300,x=near?r(-12,12):r(-50,50),z=near?r(-19,7):r(-69,8);
    if(rim(x,z)<.18)continue;
    const w=pathWeight(x,z);
    if(w>.83||w>r(.18,1))continue;
    const b=fbm(x*.28,z*.29),a=noise(x*.81,z*.81),k=clamp(b*.67+.5+a*.21);
    const y=height(x,z)-.065;
    const h=(.42+k*.52)*(1.-w*.76)*r(.62,1.19);
    const c=scale(blend(0x57562d,0xc0a354,k),r(.74,1.08));
    const id=r()<.29?1:r()<.78?0:2;
    g.card(x,y,z,h*r(1.34,2.32),h*(id===1?1.28:1),r(0,TAU),id,c);
    if(r()<.1&&a<.32)g.card(x+.14,y,z,r(.9,1.7),r(.44,1),r(0,TAU),7,scale(0x67742d,r(.65,1.09)));
    const patch=fbm(x*.54+3,z*.55);
    if((patch>.29&&r()<.69||r()<.07)&&w<.46){
      const scarlet=b<.17;
      g.card(x,y,z,r(.48,.97),h*r(1.06,1.34),r(0,TAU),scarlet?3:6,scale(scarlet?0xf12f18:0xffe6bb,r(.71,1.1)));
    }
  }
  g.done();
}
