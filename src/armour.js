import * as T from 'three';
import {PI,TAU,sin,cos,hypot,sqrt,min,max,clamp,smooth,mix,noise,fbm,rand,abs,floor} from './math.js';
import {V,Batch,scale,blend,color,group,loft,align,tube} from './geometry.js';
import {helmDetail,shoulderDetail,mantleEmblem} from './regalia.js';
import {livery,liveryFor,armament,sentinelWeapon,sentinelShoulder,sentinelHelm} from './sentinels.js';
import {textures,U,fragmentLight} from './render.js';

const STEEL=1,GOLD=2,LEATHER=3,MAIL=4,CLOTH=5,GLOW=6,GEM=7,EDGE=8;
const black=0x141519,leather=0x3c271c,copper=0x977044,gold=0xd0a457,iron=0x454951,light=0xa7acb4,dark=0x242931;
const white=0xe6cf9e;
const cache=new Map();
const capes=new Map();
function textile(set){
  if(capes.has(set))return capes.get(set);
  const canvas=document.createElement('canvas'),r=rand(661);
  const W=512,H=768;
  canvas.width=W;canvas.height=H;
  const c=canvas.getContext('2d');
  // The channels encode fibre brightness, gold thread, and weathering at the hem.
  c.fillStyle='#ed0000';c.fillRect(0,0,W,H);
  c.save();
  c.strokeStyle='#fffa00';c.fillStyle='#fffa00';
  for(let j=0;j<2;j++){
    c.save();if(j){c.translate(W,0);c.scale(-1,1);}
    for(let [x,w] of [[11,5],[19,1],[37,2]]){
      c.lineWidth=w;c.beginPath();c.moveTo(x,0);c.lineTo(x,585);
      c.quadraticCurveTo(x,654,158,701);c.stroke();
    }
    for(let i=0;i<32;i++){
      const y=19*i;
      c.beginPath();c.moveTo(28,y-7);c.lineTo(32,y);c.lineTo(28,y+7);c.lineTo(24,y);c.fill();
    }
    c.restore();
  }
  c.translate(256,279);
  c.lineWidth=3.5;
  if(set!=='oath')mantleEmblem(c,set);
  else{
  for(let r0 of [69,94,105]){
    c.beginPath();c.arc(0,0,r0,0,TAU);c.stroke();
  }
  for(let side of [-1,1]){
    c.save();c.scale(side,1);
    c.beginPath();c.moveTo(4,163);c.bezierCurveTo(57,75,129,68,124,-9);
    c.quadraticCurveTo(133,-86,64,-146);c.stroke();
    for(let k=0;k<8;k++){
      c.save();c.rotate((k-3.5)*.24);
      c.beginPath();c.moveTo(123,1);c.quadraticCurveTo(152,-3,151,-30);c.quadraticCurveTo(132,-15,123,1);c.fill();
      c.restore();
    }
    c.beginPath();c.moveTo(0,286);c.lineTo(28,175);c.lineTo(74,118);c.lineTo(13,174);c.lineTo(0,286);c.stroke();
    c.restore();
  }
  c.beginPath();
  for(let j=0;j<16;j++){
    const a=TAU*j/16,rad=j%2?14:j%4?56:j===0?228:j===8?154:112;
    c.lineTo(sin(a)*rad,cos(a)*rad);
  }c.closePath();c.fill();
  c.fillStyle='#cc1000';c.beginPath();c.moveTo(0,-50);c.lineTo(11,0);c.lineTo(0,50);c.lineTo(-11,0);c.fill();
  }
  c.restore();
  for(let i=0;i<26500;i++){c.fillStyle=r()<.45?'#3e00004a':'#81100061';c.fillRect(r(0,512),r(0,768),r(.3,2),r(1,5));}
  c.fillStyle='#260000';
  for(let i=0;i<300;i++){
    const x=r(0,W),y=r(440,800);
    c.fillRect(x,y,r(1,5),r(1,36));
  }
  c.globalCompositeOperation='destination-out';c.fillStyle='#000';
  for(let i=0;i<174;i++){
    const x=r(0,W),y=H-22-r()**3*109-abs(x-306)*.08;
    c.beginPath();c.moveTo(x,y);c.lineTo(x-r(0,9),H);c.lineTo(x+r(0,8),H);c.fill();
  }
  for(let i=0;i<65;i++)c.fillRect(r(0,W),H-r(15,236),r(1,5),r(5,45));
  const tex=new T.CanvasTexture(canvas);capes.set(set,tex);
  return tex;
}
export function armMat(set='oath'){
  const thread=new T.Vector3(...(set==='glass'?[.105,.346,.445]:set==='vigil'?[.405,.063,.047]:[.887,.626,.296]));
  return new T.ShaderMaterial({
    uniforms:{...U,thread:{value:thread},details:{value:textures.rock_surface},textile:{value:textile(set)},studio:{value:0},flash:{value:0},threat:{value:0},phase:{value:0},fade:{value:1}},
    side:T.DoubleSide,
    vertexShader:`
    attribute float materialId;
    attribute vec3 color;
    varying float surfaceType;
    varying vec3 pos,N,col,local;
    varying vec2 uv0;
    void main(){
      surfaceType=materialId;col=color;local=position;
      pos=(modelMatrix*vec4(position,1.)).xyz;
      N=mat3(modelMatrix)*normal;
      uv0=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
    fragmentShader:fragmentLight+`
      uniform sampler2D details,textile;
      uniform vec3 thread;
      uniform float flash,threat,phase,fade,studio;
      varying vec3 pos,N,col,local;
      varying vec2 uv0;
      varying float surfaceType;
      void main(){
        float id=floor(surfaceType+.5);
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(cameraPosition-pos);
        float grain=texture2D(details,(local.xy+local.z*vec2(.49,.53))*.8).r;
        vec3 base=col*clamp(.24+1.6*grain,.57,1.39);
        float f=studio>.5?1.:shade(pos+n*.018);
        float rim=1.-clamp(dot(n,v),0.,1.);
        float metal=0.;
        float glint=0.;
        if(id==1.||id==2.||id==8.){
          metal=1.;glint=id==8.?1.248:.846;
        }else if(id==4.){
          vec2 uv=uv0*vec2(44.,31.);
          float row=mod(floor(uv.y),2.);uv.x+=.5*row;
          float d=length((fract(uv)-.5)*vec2(.86,1.23));
          base*=.43+.75*smoothstep(.22,.37,d)*(1.-smoothstep(.42,.52,d));
          metal=.56;glint=.4;
        }else if(id==5.){
          vec4 tex=texture2D(textile,uv0);
          if(tex.a<.42)discard;
          base=mix(base*tex.r,thread,tex.g*.98);
          base*=.77+.53*smoothstep(.0,.82,uv0.y);
          metal=tex.g*.5;
        }else if(id==6.||id==7.){
          base*=1.6+sin(time*2.7)*.29+phase*.6;
        }
        float gloss=pow(max(0.,dot(normalize(v+sunDir),n)),32.);
        vec3 l;
        if(studio>.5){
          float key=clamp(dot(n,normalize(vec3(-.54,.46,-.73))),0.,1.);
          float rimLight=clamp(dot(n,normalize(vec3(.78,.32,.71))),0.,1.);
          l=base*(vec3(.437,.516,.63)+n.y*.154+vec3(1.11,1.,.823)*key+vec3(.51,.682,1.)*rimLight);
        }else l=illuminate(base,pos,n,f);
        if(metal>0.){
          vec3 reflected=reflect(-v,n);
          vec3 gold=id==2.?vec3(1.,.727,.319):vec3(.895,.918,.961);
          float line=pow(max(0.,1.-abs(reflected.y-.16)),8.);
          float refl=smoothstep(-.2,.4,reflected.y)*.65+line*.35;
          float shine=pow(max(0.,dot(reflected,normalize(vec3(.69,.37,.31)))),12.);
          l*=.67+refl*.58;
          l+=metal*gold*(refl*.182+shine*.49+gloss*(1.39*f+.112)+.47*pow(rim,2.4))*glint;
          if(id==8.)l+=vec3(.12,.15,.18)+vec3(1.,.7,.32)*threat;
        }
        if(id==6.||id==7.)l=base;
        l+=vec3(1.,.718,.388)*f*pow(rim,2.)*.38;
        if(id==5.)l*=1.22;
        l=l/(1.+max(0.,max(l.r,max(l.g,l.b))-.79)*.68);
        l+=vec3(1.,.22,.034)*threat*(.08+rim*.55);
        l+=vec3(.97,.14,.037)*phase*rim*.31;
        l+=vec3(.97,.89,.73)*flash;
        if(fade<.999 && fract(52.982*.01*dot(floor(gl_FragCoord.xy),vec2(.195,.791)))>fade)discard;
        gl_FragColor=vec4(studio>.5?l:air(l,pos),1.);
      }
    `
  });
}
function ell(b,c,id,x,y,z,w,h,d,rx=0,ry=0,rz=0,hi=false){
  b.ball(c,x,y,z,w,h,d,rx,ry,rz,hi,id);
}
function rod(b,c,id,x,y,z,u,v,w,r0,r1=r0,n=8){
  b.rod(c,V(x,y,z),V(u,v,w),r0,r1,n,1,id);
}
function trim(b,c,x,y,z,w,d,h=.01,n=16,fn){
  b.loft(c,[[y-h*.5,w,d,x,z],[y+h*.5,w,d,x,z]],n,GOLD,fn,false);
}
function plate(b,c,rings,n=16,fn){
  b.loft(c,rings,n,STEEL,fn);
}
function blade(b,type,hero){
  if(['crook','censer','hammer','sickle'].includes(type))return sentinelWeapon(b,type);
  const great=type==='maul'||type==='axe',swift=type==='wing',staff=type==='wand',pike=type==='pike',lance=type==='lance'||pike;
  const h=pike?2.16:staff?1.83:great?1.52:swift?1.09:lance?1.82:1.425;
  const handle=pike?.56:staff?.7:lance?.43:.235;
  rod(b,leather,LEATHER,0,0,handle,0,0,-.183,.029,.03,10);
  rod(b,gold,GOLD,0,0,handle+.046,0,0,handle,.038,.045);
  ell(b,gold,GOLD,0,0,handle+.071,.051,.056,.067,0,0,0,true);
  ell(b,0x405a71,GEM,0,.048,handle+.07,.018,.009,.021);
  for(let j=0;j<9;j++)rod(b,copper,GOLD,0,0,.19-j*.04,0,0,.181-j*.04,.032,.032);
  if(staff||lance||great){
    rod(b,pike?0x2d5361:0x573a21,pike?STEEL:LEATHER,0,0,-.1,0,0,-h+.38,.038,.031,10);
    for(let j=0;j<4;j++)rod(b,gold,GOLD,0,0,-h+.4+j*.056,0,0,-h+.38+j*.056,.054,.054);
    if(staff){
      ell(b,0x4abde6,GEM,0,0,-h+.21,.09,.09,.134);
      for(let j=0;j<6;j++){
        const a=TAU*j/6,s=sin(a),c=cos(a);
        tube(b,gold,[V(0,0,-h+.39),V(s*.115,c*.115,-h+.22),V(s*.037,c*.037,-h)],.021,5,GOLD,6);
      }
    }else if(pike){
      for(let j=0;j<7;j++){
        const d=-.21-.163*j;
        rod(b,j%3?copper:gold,GOLD,0,0,d,0,0,d-.034,.045,.045,8);
      }
      rod(b,light,EDGE,0,0,-h+.573,0,0,-h+.334,.038,.102,5);
      rod(b,0xc3ebf5,EDGE,0,0,-h+.334,0,0,-h,.102,.002,5);
      for(const s of [-1,1]){
        const base=V(0,0,-h+.586);
        tube(b,gold,[base,V(.132*s,0,-h+.467),V(.163*s,0,-h+.33),V(.111*s,0,-h+.306)],.026,5,GOLD,9);
        for(let j=0;j<3;j++){
          const x=s*(.084+.025*j),z=-h+.527-j*.051;
          rod(b,j===1?gold:light,j===1?GOLD:EDGE,x,0,z,x+s*(.171-.044*j),0,z-.161,.037,.001,5);
        }
        rod(b,0x71e3fa,GLOW,0,.087*s,-h+.347,0,.016*s,-h+.073,.023,.003,6);
        ell(b,0x70e2ff,GLOW,0,.061*s,-h+.472,.048,.049,.107);
        rod(b,light,STEEL,s*.03,0,.287,s*.069,0,.574,.013,.024,5);
      }
      rod(b,0xb7e8f6,EDGE,0,0,.59,0,0,.848,.071,.003,6);
    }else if(lance){
      rod(b,light,EDGE,0,0,-h+.51,0,0,-h,.114,.004);
      for(let i of [-1,1])rod(b,gold,GOLD,0,0,-h+.49,i*.16,0,-h+.36,.048,.009);
    }else if(type==='maul'){
      rod(b,iron,STEEL,-.315,0,-h+.282,.315,0,-h+.282,.22,.22,10);
      for(let j of [-1,1])for(let x of [.13,.26,.33])
        rod(b,x===.13?copper:gold,GOLD,j*x,0,-h+.282,j*(x+.032),0,-h+.282,.241,.241,10);
      rod(b,gold,GOLD,0,0,-h+.17,0,0,-h-.06,.119,.022);
    }else{
      const cen=-h+.295;
      rod(b,iron,STEEL,0,0,-.12,0,0,cen-.072,.036,.058);
      for(let s of [-1,1]){
        const face=(x,z)=>new T.Vector3(s*x,0,cen+z);
        const p=V(.07*s,.065,cen),q=V(.07*s,-.065,cen);
        for(let j=0;j<8;j++){
          const a=j/8-.5,d=a+.125;
          const f=(t,r)=>face(r*(1.-t*t*.59),t*.595);
          b.quad(p,f(a,.3),f(d,.3),p,iron,1,s<0,STEEL);
          b.quad(q,f(a,.3),f(d,.3),q,iron,1,s>0,STEEL);
          b.quad(f(a,.3),f(d,.3),f(d,.351),f(a,.351),light,1,false,EDGE);
        }
      }
      rod(b,gold,GOLD,0,0,cen+.085,0,0,cen-.112,.09,.076);
    }
    return;
  }
  const w=swift?.042:.065;
  for(let s of [-1,1]){
    const a=s*.243;
    tube(b,gold,[V(0,0,-.163),V(a*.55,0,-.173),V(a*.87,0,-.135),V(a,0,-.151)],.026,7,GOLD,8);
    rod(b,gold,GOLD,a*.98,0,-.143,a*1.12,0,-.199,.035,.005);
    rod(b,copper,GOLD,0,.01,-.173,a*.38,.01,-.293,.035,.005);
  }
  ell(b,gold,GOLD,0,0,-.173,.078,.061,.099,0,0,0,true);
  ell(b,0x61251a,GEM,0,.053,-.166,.027,.014,.034);
  const rows=[[.185,.77],[.266,1.12],[.36,.98],[h-.211,.62],[h-.088,.36],[h,.012]];
  for(let k=0;k<rows.length-1;k++){
    const p=(n,dx,dy)=>{
      let [d,t]=rows[n];
      return V(t*w*dx+(swift?.19*((d-.2)/h)**3:0),t*.019*dy,-d);
    };
    for(let s of [-1,1])for(let j of [-1,1]){
      const flip=s*j<0;
      b.quad(p(k,0,j*.63),p(k,s*.224,j),p(k+1,s*.224,j),p(k+1,0,j*.63),0x445363,1,flip,STEEL);
      b.quad(p(k,s*.224,j),p(k,s*.813,j*.64),p(k+1,s*.813,j*.64),p(k+1,s*.224,j),s>0?0x9ea8b1:0x727d86,1,flip,STEEL);
      b.quad(p(k,s*.813,j*.64),p(k,s,0),p(k+1,s,0),p(k+1,s*.813,j*.64),0xc7d1d6,1,flip,EDGE);
    }
  }
  if(hero)for(let k=0;k<5;k++){
    const z=-.34-k*.085;
    for(let side of [-1,1])rod(b,gold,GOLD,side*.014,.019,z,0,.019,z-.031,.003,.003,4);
  }
}
function buckler(b,plateColor){
  // The shield lies on the X/Y plane, its convex boss faces -Z.
  for(const [d,r,h,c] of [[0,.354,.058,dark],[-.045,.355,.039,copper],[-.069,.318,.028,plateColor],[-.089,.255,.02,gold],[-.105,.239,.023,plateColor]]){
    rod(b,c,c===gold||c===copper?GOLD:STEEL,0,0,d+h*.5,0,0,d-h*.5,r,r,32);
  }
  ell(b,copper,GOLD,0,0,-.114,.122,.122,.082,0,0,0,true);
  ell(b,iron,STEEL,0,0,-.153,.086,.086,.076,0,0,0,true);
  for(let j=0;j<16;j++){
    const a=TAU*j/16,x=sin(a),y=cos(a);
    ell(b,white,GOLD,x*.336,y*.336,-.067,.012,.012,.008);
    if(j%2===0)rod(b,gold,GOLD,x*.104,y*.104,-.123,x*.27,y*.27,-.11,.023,.003,6);
  }
}
export function equipment(mesh,type,hero){
  const key='equipment'+type+(hero?'1':'0');
  if(!cache.has(key)){
    const b=new Batch();blade(b,type,hero);cache.set(key,b.geo(true));
  }
  mesh.geometry=cache.get(key);
}

const themes={
  ...livery,
  hero:[0x515966,0x801d16,gold,0xffb259],
  pyre:[0x30292b,0x531711,0xc57836,0xe3490e],
  brine:[0x7192a6,0x1a587a,0xc6d8d9,0x5bddff],
  glass:[0x2d4d60,0x374969,0xb4966d,0x47c3e6],
  astral:[0x333152,0x382557,0xe3ad54,0x44adf2],
  vigil:[0x382f2e,0x692023,0xe3a746,0xffc672],
  guard:[0x57534c,0x51362b,0x947544,0xff511e],
  lancer:[0x46454d,0x38313d,0xb99860,0xf43b22],
  raider:[0x504237,0x563120,copper,0xfa4521],
  mage:[0x515667,0x262b3c,copper,0x89e2ff],
  warden:[0x373136,0x972d12,0xb58851,0xff4b11],
  oracle:[0x5c7585,0x204551,0xeed190,0x67daff],
  boss:[0x383336,0x331633,0xd19346,0xff4c11],
  monk:[0x5c492a,0x63503c,copper,0xe9b872]
};
function meshPart(parent,m,key,build,x=0,y=0,z=0){
  if(!cache.has(key)){const b=new Batch();build(b);cache.set(key,b.geo(true));}
  const a=new T.Mesh(cache.get(key),m);parent.add(a);a.position.set(x,y,z);return a;
}
function makeBody(b,type,hero,royal,robe){
  const [col,dye,trimColor,eye]=themes[type];
  b.loft(dark,[[0,.174,.133],[.264,.185,.155],[.45,.249,.16],[.58,.22,.141],[.64,.12,.1]],16,MAIL);
  const keels=(p,a,j)=>{if(cos(a)<0)p.z-=.043*powAbs(cos(a),12);};
  plate(b,col,[[.096,.18,.146],[.25,.182,.151],[.381,.238,.185],[.485,.25,.175],[.544,.249,.141],[.618,.122,.123]],24,keels);
  for(let i=0;i<3;i++){
    const y=.098+.058*i,w=.211-.01*i;
    const fn=(p,a)=>{p.y+=.043*abs(sin(a));};
    plate(b,scale(col,.95+i*.09),[[y,w,w*.815],[y+.068,w-.016,w*.76]],18,fn);
    trim(b,trimColor,0,y+.004,0,w+.003,w*.83,.009,18,fn);
  }
  for(let side of [-1,1]){
    tube(b,trimColor,[V(.204*side,.487,-.112),V(.143*side,.39,-.159),V(0,.274,-.193)],.0082,5,GOLD,8);
    tube(b,trimColor,[V(.19*side,.551,-.118),V(.1*side,.51,-.17),V(0,.492,-.207)],.012,5,GOLD,8);
  }
  ell(b,trimColor,GOLD,0,.419,-.224,.033,.075,.016);
  trim(b,trimColor,0,.567,0,.212,.154,.023);
  b.loft(black,[[.54,.139,.11],[.71,.105,.096]],16,MAIL);
  const fn=(p,a)=>{p.y+=.028*sin(3*a)+.014*sin(a*7);};
  b.loft(dye,[[.551,.261,.195],[.602,.246,.186],[.657,.137,.14]],22,0,fn);
  if(hero||royal){
    const r=rand(3599);
    // Layered fur mantle and feathered ends.
    for(let i=0;i<155;i++){
      const a=r(-2.268,2.268),x=sin(a)*.219,z=cos(a)*.161;
      const t=r(-.03,.044),len=r(.072,.204);
      const fur=({pyre:0x321f18,brine:0x737e85,glass:0xb4ccd6,astral:0x302639,vigil:0x62372c})[type];
      const c=scale(fur||(hero?0x4c4036:0x5b5652),r(.51,1.53));
      rod(b,c,LEATHER,x,.616+t,z,x*1.35+r(-.026,.018),.658-len+t,z*1.39+.026,r(.021,.055),.002,4);
    }
    for(let j of [-1,1]){
      ell(b,trimColor,GOLD,.217*j,.542,-.123,.059,.059,.03,.18,-j*.41,0,true);
      ell(b,dye,GEM,.217*j,.55,-.149,.028,.03,.016);
    }
  }
}
function powAbs(v,p){return Math.pow(abs(v),p);}
function makeWaist(b,type,hero,robe){
  const [col,dye,metal]=themes[type];
  b.loft(dark,[[-.217,.271,.19],[-.056,.219,.145],[.148,.163,.137]],20,MAIL);
  if(robe){
    b.loft(dye,[[-.88,.37,.354],[-.66,.301,.277],[-.31,.284,.258],[.12,.182,.143]],30,0,(p,a,j)=>{
      const v=.994+.063*cos(a*11);
      p.x*=v;p.z*=v;p.y+=.04*cos(a*5)*(1-j*.333);
    });
  }
  for(let k=0;k<3;k++){
    const y=-.2+k*.08,r=.288-k*.02;
    const fn=(p,a)=>{p.y+=abs(cos(a))*.086;};
    plate(b,scale(col,.94+k*.13),[[y,r,.201-k*.009],[y+.09,r-.032,.188-k*.014]],20,fn);
    trim(b,k===0?metal:iron,0,y,0,r+.01,.206-k*.009,.009,20,fn);
  }
  for(let i=0;i<2;i++){
    let y=.037+i*.079;
    const fn=(p,a)=>{p.y+=sin(a)*.037*(i===0?1:-1);};
    b.loft(leather,[[y-.052,.234,.188],[y+.024,.221,.173]],22,LEATHER,fn);
    trim(b,copper,0,y+.021,0,.225,.178,.009,22,fn);
  }
  ell(b,metal,GOLD,0,.044,-.185,.071,.061,.019);
  ell(b,black,LEATHER,0,.044,-.196,.042,.032,.014);
  for(let i of [-1,1]){
    const x=i*.225;
    ell(b,leather,LEATHER,x,.032,.083,.061,.112,.084);
    ell(b,copper,GOLD,x*1.228,.043,.083,.012,.013,.012);
  }
  const flap=(p,a,j)=>{const k=(1-j/5);p.z-=.039*abs(sin(a*6))*k;p.y-=cos(a-PI)*k*.056;};
  b.loft(dye,[[-.449,.23,.184],[-.4,.223,.201],[-.28,.196,.219],[-.173,.253,.215],[-.081,.249,.219],[.033,.202,.191]],16,0,flap,false,PI-.641,PI+.641);
  if(hero)for(let j of [-1,1]){
    rod(b,metal,GOLD,j*.148,-.06,-.192,j*.118,-.486,-.213,.009,.006,5);
  }
}
function helm(b,type,hero,royal,robe){
  const [col,dye,metal,glow]=themes[type];
  // Bascinet and articulated neck lames. The front is local -Z.
  if(robe){
    b.loft(dye,[[-.056,.184,.174],[.076,.164,.174],[.18,.16,.19],[.286,.106,.129,0,.021],[.34,.031,.024,0,.04]],19,0,(p,a)=>{p.x*=1+.04*cos(a*7);});
    ell(b,0x110e12,0,0,.105,-.121,.103,.155,.076,.24,0,0,true);
    for(let side of [-1,1])tube(b,metal,[V(.127*side,-.06,-.106),V(.111*side,.179,-.132),V(.048*side,.222,-.166),V(0,.234,-.163)],.008,5,GOLD,9);
  }else{
    plate(b,col,[[.012,.12,.145],[.104,.137,.162],[.176,.139,.162],[.244,.107,.115],[.288,.057,.076,0,.016],[.302,.02,.025,0,.023]],22,(p,a)=>{p.z-=.009*powAbs(cos(a),10);});
    for(let i=0;i<3;i++){
      const y=-.044+.044*i,r=.16-i*.01;
      const neck=(p,a)=>{p.y-=.036*cos(a);};
      plate(b,scale(col,1+i*.014),[[y,r,r*1.104],[y+.048,r-.013,r*1.029]],18,neck);
      trim(b,i===0?metal:dark,0,y+.006,0,r+.002,r*1.12,.009,18,neck);
    }
    for(let [y,mat] of [[.098,metal],[.175,metal]])trim(b,mat,0,y,0,.145,.176,.014,24);
    const vshape=(p,a,j)=>{p.z-=.045*powAbs(cos(a),12);p.y+=.009*cos(a*2);};
    b.loft(black,[[.087,.142,.176],[.169,.145,.18]],16,0,vshape,false,PI*.56,PI*1.44);
    const visor=(p,a,j)=>{p.y+=.024*sin(a)**2;p.z-=.049*powAbs(cos(a),13);};
    b.loft(scale(col,1.03),[[-.033,.115,.149],[.053,.145,.168],[.109,.147,.187]],16,STEEL,visor,false,PI*.55,PI*1.45);
    b.loft(col,[[.141,.163,.188],[.187,.147,.176],[.215,.127,.148]],16,STEEL,visor,false,PI*.55,PI*1.45);
    rod(b,metal,GOLD,0,.192,-.224,0,.016,-.207,.014,.006);
    for(let side of [-1,1]){
      ell(b,metal,GOLD,.147*side,.149,-.038,.017,.041,.046);
      ell(b,black,STEEL,.16*side,.149,-.038,.009,.028,.026);
      for(let j=0;j<4;j++){
        const a=.235+j*.167;
        rod(b,black,0,.147*sin(a)*side,.045,-.183*cos(a)-.026*cos(a)**16,.147*sin(a)*side,.089,-.197*cos(a)-.033*cos(a)**16,.006,.003,5);
      }
    }
    tube(b,metal,[V(0,.186,-.177),V(0,.284,-.085),V(0,.321,.031),V(0,.239,.136),V(0,.095,.173)],hero?.015:.011,6,GOLD,14);
    for(let j=0;j<10;j++){
      const a=j*TAU/10;
      ell(b,metal,GOLD,.142*sin(a),.128,.168*cos(a),.008,.008,.008);
    }
  }
  for(let j of [-1,1])ell(b,glow,GLOW,j*.048,.128,-.19,.031,.007,.012,0,-.39*j,.12*j);
  if(hero&&type!=='hero')helmDetail(b,type,themes[type]);
  if(hero&&type==='hero'){
    // Gilded swept fins on the sides of the helmet.
    for(let s of [-1,1]){
      for(let i=0;i<4;i++){
        const p=V(.134*s,.108+i*.019,.029),q=V((.15+i*.007)*s,.204+i*.041,.193-i*.037);
        b.rod(i===3?metal:col,p,q,.029,.0006,7,1,i===3?GOLD:STEEL);
      }
    }
  }
  if(livery[type])sentinelHelm(b,type);
  else if(royal||type==='lancer'){
    for(let j=0;j<10;j++){
      const a=TAU*j/10+PI*.1;
      const l=type==='boss'?.175+abs(sin(a))*.36:.12+abs(sin(a))*.14;
      rod(b,metal,GOLD,.139*sin(a),.167,.16*cos(a),.267*sin(a),.162+l,.239*cos(a),.036,.003,6);
      if(type==='boss')ell(b,glow,GLOW,.165*sin(a),.21,.182*cos(a),.01,.026,.014);
    }
    trim(b,metal,0,.17,0,.166,.183,.022,18);
  }
}
function arm(b,type,side,hero,royal){
  const [col,dye,metal]=themes[type];
  b.loft(dark,[[-.367,.066,.071],[-.16,.093,.091],[0,.09,.092]],12,MAIL);
  for(let k=0;k<3;k++){
    const w=.103+.015*k,y=-.263+k*.06;
    const shape=(p,a)=>{p.y-=.025*side*sin(a);};
    plate(b,col,[[y,w,.121], [y+.09,w-.01,.103]],12,shape);
    trim(b,k===2?metal:iron,0,y,0,w+.002,.124,.009,12,shape);
  }
  const big=royal?1.39:1;
  const fn=(p,a,j)=>{p.x*=big;p.y-=sin(a)*side*.037*(1-j/5);p.x+=.028*side;};
  plate(b,scale(col,1.1),[[-.111,.177,.196],[-.053,.166,.184],[.034,.149,.174],[.111,.102,.107],[.148,.033,.053]],20,fn);
  for(let [y,w,d] of [[-.101,.18,.196],[-.077,.177,.193],[.014,.156,.178]])trim(b,metal,0,y,0,w,d,.012,20,fn);
  for(let j=0;j<9;j++){
    const a=TAU*j/9;
    ell(b,metal,GOLD,big*sin(a)*.172+.027*side,-.056-.035*sin(a)*side,.192*cos(a),.011,.011,.011);
  }
  if(hero&&type!=='hero')shoulderDetail(b,type,side,themes[type]);
  if(livery[type])sentinelShoulder(b,side,type);
  else if(royal)for(let i=0;i<3;i++){
    rod(b,metal,GOLD,.17*side,-.006,.11*(i-1),.316*side,.118+.11*(i%2),.162*(i-1),.053,.002,7);
  }
}
function forearm(b,type,side){
  const [col,dye,metal]=themes[type];
  ell(b,iron,STEEL,0,.002,0,.093,.083,.095);
  plate(b,col,[[-.298,.062,.059],[-.232,.08,.08],[-.081,.089,.092],[-.062,.087,.089],[-.032,.073,.07]],13);
  trim(b,metal,0,-.066,0,.093,.098,.019,13);
  trim(b,metal,0,-.272,0,.074,.071,.015,13);
  rod(b,metal,GOLD,.093*side,-.063,0,.074*side,-.253,-.009,.008,.012,5);
  ell(b,leather,LEATHER,0,-.344,0,.062,.087,.067);
  for(let j=0;j<4;j++){
    ell(b,col,STEEL,side*.024,-.359,.048-j*.032,.048,.057,.021);
  }
  ell(b,col,STEEL,side*-.033,-.316,-.035,.037,.048,.053);
}
function thigh(b,type,s){
  const [col,dye,metal]=themes[type];
  b.loft(leather,[[-.448,.086,.091],[-.303,.092,.098],[-.062,.123,.131],[.046,.09,.125]],12,LEATHER);
  plate(b,col,[[-.387,.103,.108],[-.286,.111,.117],[-.109,.125,.139]],12);
  for(let i=0;i<2;i++)trim(b,i?metal:dark,0,-.32+.063*i,0,.112,.121,.023,12);
}
function shin(b,type,s){
  const [col,dye,metal]=themes[type];
  ell(b,dark,MAIL,0,0,0,.099,.098,.092);
  ell(b,col,STEEL,0,.011,-.066,.099,.111,.08);
  ell(b,metal,GOLD,s*.073,.018,-.127,.019,.018,.012);
  plate(b,col,[[-.449,.072,.089],[-.329,.074,.083],[-.207,.089,.101],[-.087,.097,.097],[.018,.085,.081]],14,(p,a)=>p.z-=.019*powAbs(cos(a),10));
  trim(b,metal,0,-.096,0,.102,.11,.015,12);
  trim(b,copper,0,-.37,0,.08,.095,.017,12);
  rod(b,metal,GOLD,0,-.071,-.125,0,-.401,-.11,.009,.005,5);
  ell(b,leather,LEATHER,0,-.438,-.053,.08,.072,.152);
  ell(b,black,0,0,-.498,-.061,.088,.023,.174);
  for(let i=0;i<4;i++)ell(b,col,STEEL,0,-.478+i*.017,-.188+i*.045,.084,.037,.081,-.25);
}


export const weaponFor=type=>({boss:'maul',mage:'wand',oracle:'wand',warden:'axe',raider:'wing',monk:'wand',lancer:'lance'}[type]||'sword');
export function makeKnight(parent,type='hero',armor='oath',id){
  const hero=type==='hero',royal=type==='boss'||type==='warden'||type==='oracle',robe=['monk','mage','oracle'].includes(type);
  const suit=hero&&armor!=='oath'?armor:liveryFor(id)||type;
  const theme=themes[suit];
  const m=armMat(armor),key=suit+'-';
  const unit=group(parent),body=group(unit,0,.965,0),chest=group(body);
  const waist=meshPart(body,m,key+'waist',b=>makeWaist(b,suit,hero,robe));
  const torso=meshPart(chest,m,key+'body',b=>makeBody(b,suit,hero,royal,robe));
  const head=meshPart(chest,m,key+'helm',b=>helm(b,suit,hero,royal,robe||armor==='glass'),0,.611,-.021);
  const sizes={hero:1,boss:1.824,raider:.964,warden:1.226,oracle:1.174,lancer:1.126,guard:1.04,mage:1.02,monk:.953};
  const sc=suit==='smelter'?1.335:sizes[type]||1;
  unit.scale.setScalar(sc);
  const arms=[],legs=[];
  for(let i=0;i<2;i++){
    const s=i?1:-1;
    const a=meshPart(chest,m,key+'arm'+i,b=>arm(b,suit,s,hero,royal),s*.278,.486,0);
    const elbow=meshPart(a,m,key+'elbow'+i,b=>forearm(b,suit,s),0,-.331,0);
    const hand=group(elbow,0,-.35,0);
    const thighMesh=meshPart(body,m,key+'hip'+i,b=>thigh(b,suit,s),.116*s,0,0);
    const calf=meshPart(thighMesh,m,key+'knee'+i,b=>shin(b,suit,s),0,-.445,0);
    arms.push({a,elbow,hand});legs.push({thigh:thighMesh,calf});
  }
  const weapon=new T.Mesh(undefined,m);arms[1].hand.add(weapon);
  const weaponId=armament(suit)||weaponFor(type);
  equipment(weapon,weaponId,hero);
  let shield;
  if(['hero','guard','lancer','warden'].includes(type)){
    shield=meshPart(arms[0].hand,m,key+'shield',b=>buckler(b,suit==='hero'?0x2d3e4c:theme[0]),-.098,.123,-.053);
  }
  const model={type,armor,hero,unit,m,body,chest,head,arms,legs,waist,weapon,weaponId,shield,sc,robe,defaultWeapon:weaponId};
  if(hero||royal||type==='lancer'||type==='guard'){
    // Each grid animates from the same continuous cloth function. Pick
    // the grid before posing so a quality change never shows a flat cape.
    const dye=color(hero?({oath:0xa72a19,pyre:0x32171b,brine:0x135e80,glass:0xc2cbd8,astral:0x40337a,vigil:0xe8d6a9})[armor]:theme[1]);
    function grid(w,h){
      const g=new T.PlaneGeometry(1,1,w,h),v=g.attributes.position;
      const col=new T.Float32BufferAttribute(new Float32Array(v.count*3),3),ids=new T.Float32BufferAttribute(new Float32Array(v.count),1);
      for(let i=0;i<v.count;i++){col.setXYZ(i,...dye);ids.setX(i,5);}
      g.setAttribute('color',col);g.setAttribute('materialId',ids);
      v.setUsage(T.DynamicDrawUsage);g.attributes.normal.setUsage(T.DynamicDrawUsage);
      return g;
    }
    model.cloth=[hero?grid(36,31):grid(20,16),hero?grid(18,16):grid(10,9)];
    const cloak=new T.Mesh(model.cloth[0],m);body.add(cloak);model.cloak=cloak;
    cloak.userData.cloak=true;
    cloak.frustumCulled=false;
  }
  if(hero){
    const vial=meshPart(arms[0].hand,m,'ruby',b=>{
      ell(b,0xe7390c,GEM,0,0,0,.072,.089,.073,0,0,0,true);
      rod(b,gold,GOLD,0,.079,0,0,.127,0,.036,.03);
      trim(b,gold,0,-.037,0,.074,.073,.018);
      trim(b,gold,0,.136,0,.052,.049,.016);
    });
    model.vial=vial;
  }
  return model;
}

