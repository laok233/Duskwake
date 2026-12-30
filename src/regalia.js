import * as T from 'three';
import {V,tube,scale} from './geometry.js';
import {sin,cos,PI,TAU,rand} from './math.js';

const STEEL=1,GOLD=2,LEATHER=3,GLOW=6;
const ice=0xaaecfb;
const taper=(b,c,o,p,w,n=.001,id=GOLD,sides=7)=>b.rod(c,o,p,w,n,sides,1,id);
const gem=(b,c,p,w)=>b.ball(c,p.x,p.y,p.z,w,w*1.25,w,0,0,0,false,GLOW);
function feather(b,c,metal,o,tip,s,w){
  const d=tip.clone().sub(o),r=V(-s*d.y,s*d.x,0).normalize().multiplyScalar(w);
  const mid=o.clone().lerp(tip,.43),l=mid.clone().add(r),h=mid.clone().sub(r);
  const rib=mid.clone().add(V(0,0,-.021));
  const tail=tip.clone().lerp(rib,.023);
  b.quad(o,l,tail,rib,c,1,s<0,STEEL);
  b.quad(o,rib,tail,h,scale(c,1.31),1,s<0,STEEL);
  taper(b,metal,o,rib,.009,.006);
  taper(b,metal,rib,tip,.006);
}
function segment(b,pal,points,radii,mode=GOLD){
  for(let i=1;i<points.length;i++){
    taper(b,pal[i%pal.length],points[i-1],points[i],radii[i-1],radii[i],mode);
  }
}
function antler(b,s,metal){
  const p=(x,y,z)=>V(s*x,y,z);
  const trunk=[p(.112,.177,-.027),p(.181,.291,.024),p(.26,.356,.053),p(.347,.457,.059),p(.353,.553,.081),p(.321,.679,.092)];
  segment(b,[0x548398,0xb5e7ee,0x679da8],trunk,[.049,.042,.034,.027,.014,.002],STEEL);
  for(const [j,x,y,z] of [[1,.169,.489,-.057],[2,.264,.571,.096],[2,.457,.476,.066],[3,.456,.648,.117]]){
    const from=trunk[j],mid=from.clone().lerp(p(x,y,z),.46);
    mid.x+=s*.019;mid.y-=.036;
    segment(b,[ice,metal],[from,mid,p(x,y,z)],[.026,.018,.001]);
    gem(b,0x439cbe,from,.013);
  }
  for(const i of [1,3]){
    const a=trunk[i],r=i===1?.049:.032;
    taper(b,metal,a,a.clone().lerp(trunk[i+1],.165),r,r*.94);
  }
  const point=trunk[3].clone().add(p(.055,-.112,.045));
  taper(b,metal,trunk[3],point,.0035,.003);
  gem(b,0x31a7c7,point,.016);
}
function ram(b,s,metal){
  // Ridged horns curve down the cheek, then turn up and out at the tips.
  const path=new T.CatmullRomCurve3([
    V(s*.118,.186,.018),V(s*.215,.323,.053),V(s*.343,.289,.032),
    V(s*.35,.129,-.021),V(s*.257,.073,-.147),V(s*.221,.181,-.224)
  ]);
  let last=path.getPoint(0),rad=.083;
  for(let i=1;i<=27;i++){
    const u=i/27,p=path.getPoint(u),next=.003+.076*(1-u**1.37);
    const gilded=i<4||i%4===0||i>23;
    const c=gilded?metal:i%2?0x402c20:0x684838;
    taper(b,c,last,p,rad*.96,next*1.12,gilded?GOLD:LEATHER,10);
    last=p;rad=next;
  }
}
function starCrown(b,metal){
  const p=(k,r,d=.156)=>V(sin(k)*r,.154+cos(k)*r,d);
  for(const r of [.278,.325]){
    const arc=Array.from({length:27},(_,i)=>p((i/26-.5)*4.14,r));
    tube(b,metal,arc,r>.3?.007:.011,6,GOLD,39);
  }
  for(let i=-6;i<=6;i++){
    const a=i*.342,point=p(a,.302);
    const h=i===0?.493:i%2?.34:.401;
    taper(b,metal,p(a,.268),p(a,h),.017,.001);
    if(i%2===0)gem(b,0x5cbdff,point,.016);
  }
  gem(b,ice,p(0,.413),.024);
}
// The last four bells hang in a crown of small, open lancets.
function vesper(b,col,metal){
  const ring=(r,y)=>b.loft(metal,[[y-.011,r,r*1.14],[y+.011,r,r*1.14]],24,GOLD,null,false);
  ring(.168,.207);ring(.172,.253);
  for(let i=0;i<8;i++){
    const a=TAU*i/8,C=cos(a),S=sin(a);
    const p=(u,y,r=.161)=>V(u*C+r*S,y,u*S-r*C*1.13);
    const high=i%2?.39:i===0||i===4?.613:.479;
    for(let s of [-1,1]){
      const root=p(.057*s,.236),knee=p(.044*s,high-.108,.191),peak=p(0,high,.194);
      taper(b,metal,root,knee,.014,.009,GOLD,5);
      taper(b,metal,knee,peak,.009,.006,GOLD,5);
      feather(b,s>0?col:0x9a622e,metal,root,p(s*.059,high-.063,.224),s,.014);
    }
    taper(b,metal,p(0,high-.02,.192),p(0,high+.049,.217),.018);
    if(i%2)continue;
    const bead=p(0,.387,.196);
    taper(b,metal,p(0,high-.017,.193),bead,.004,.004,GOLD,4);
    b.loft(metal,[[.307,.043,.043,bead.x,bead.z],[.322,.044,.044,bead.x,bead.z],
      [.345,.029,.029,bead.x,bead.z],[.377,.019,.019,bead.x,bead.z]],9,GOLD);
    gem(b,0xf78833,p(0,.301,.196),.012);
  }
}
export function helmDetail(b,id,[col,dye,metal,glow]){
  if(id==='vigil')vesper(b,col,metal);
  if(id==='astral')starCrown(b,metal);
  for(const s of [-1,1]){
    if(id==='vigil'){
      taper(b,metal,V(.164*s,.213,-.054),V(0,.147,-.235),.022,.013);
      taper(b,metal,V(.084*s,.167,-.184),V(.021*s,-.013,-.229),.024,.003);
      gem(b,glow,V(.123*s,.178,-.141),.016);
    }else if(id==='brine'){
      for(let j=0;j<6;j++){
        const a=V(.142*s,.097+j*.011,.014-j*.012);
        const t=V(s*(.19+j*.021),.186+j*.071,.327-j*.037);
        feather(b,j%2?col:0x8db5cb,metal,a,t,s,.033);
      }
      gem(b,glow,V(s*.155,.106,-.026),.031);
      taper(b,metal,V(.164*s,.149,-.096),V(0,.159,-.24),.025,.01);
    }else if(id==='pyre'){
      ram(b,s,metal);
      for(let j=0;j<3;j++){
        const a=V(s*(.035+j*.044),.183,-.174+j*.03);
        taper(b,metal,a,V(s*(.05+j*.051),.399-j*.053,-.047+j*.014),.031);
      }
      taper(b,metal,V(0,.149,-.244),V(s*.152,.197,-.101),.015,.034);
    }else if(id==='glass'){
      antler(b,s,metal);
      taper(b,metal,V(s*.142,.14,-.098),V(0,.21,-.19),.008,.017);
      taper(b,ice,V(s*.094,.167,-.181),V(0,-.011,-.196),.028,.002,STEEL);
    }else if(id==='astral'){
      for(let j=0;j<4;j++)feather(b,j===3?metal:col,metal,V(.132*s,.099+j*.026,.057),
        V(s*(.192+j*.016),.135+j*.067,.21-j*.022),s,.029);
      taper(b,metal,V(0,.161,-.215),V(.178*s,.248,-.048),.025,.009);
    }
  }
  if(id!=='hero')gem(b,glow,V(0,.19,-.221),.022);
}
// Extra pauldrons move with the arm bone, including during rolls and parries.
export function shoulderDetail(b,id,s,[col,dye,metal,glow]){
  if(id==='vigil'){
    const face=(p,a)=>{p.x+=s*.036;p.y+=.035*s*sin(a);};
    b.loft(0xe4c589,[[-.024,.207,.232],[.038,.186,.216],[.116,.114,.159],[.157,.081,.107]],18,STEEL,face);
    b.loft(metal,[[-.026,.218,.242],[-.008,.215,.239]],18,GOLD,face,false);
    for(let i=-2;i<=2;i++){
      const z=i*.071;
      const root=V(.091*s,.115,z*.75),tip=V((.311-.019*i*i)*s,.079-.032*i*i,z*1.56);
      feather(b,i%2?dye:col,metal,root,tip,s,.062);
    }
    gem(b,glow,V(.064*s,.047,-.222),.027);
  }
  if(id==='pyre'){
    for(let i=0;i<3;i++){
      const v=.125-i*.083;
      const shape=(p,a)=>{p.x+=s*.046;p.y+=.038*s*sin(a);};
      const r=.117+.045*i;
      b.loft(col,[[v-.112,r+.051,r+.104],[v-.079,r+.047,r+.093],[v,r-.016,r+.06]],16,STEEL,shape);
      b.loft(metal,[[v-.112,r+.053,r+.106],[v-.098,r+.052,r+.104]],16,GOLD,shape,false);
    }
    for(let i=-1;i<=1;i++)taper(b,metal,V(.173*s,.086,.093*i),V(.295*s,.183+.057*(1-i*i),.151*i),.038);
    taper(b,metal,V(s*.211,-.077,0),V(s*.277,-.068,0),.046,.037);
    gem(b,glow,V(s*.28,-.068,0),.028);
  }
  if(id==='astral'||id==='brine'){
    for(let i=0;i<5;i++){
      const x=.257+(id==='astral'?.117:.056)*(1-i*.125);
      feather(b,i%2?col:scale(col,1.42),metal,V(.136*s,.097,.035*i-.071),V(x*s,.131-i*.046,.054*i+.089),s,.049);
    }
  }
  if(id==='glass'){
    const rng=rand(32);
    for(let i=0;i<52;i++){
      const a=rng(-1.95,1.96),rad=rng(.136,.194);
      const p=V(cos(a)*rad*s,.033+rng(0,.077),sin(a)*rad);
      const q=V(s*(.058+rad*cos(a)*1.13),rng(-.117,-.063),sin(a)*rad*1.24);
      taper(b,scale(0xdce9ea,rng(.64,1.31)),p,q,.032,.002,LEATHER,5);
    }
  }
}

export function mantleEmblem(c,id){
  c.save();
  c.lineWidth=5;c.strokeStyle='#fffa00';c.fillStyle='#fffa00';
  const mark=(d,fill=false)=>{const path=new Path2D(d);if(fill)c.fill(path);else c.stroke(path);};
  if(id==='vigil'){
    c.lineWidth=7;
    // Four nested bells embroidered in red, one for each watch.
    for(let i=0;i<4;i++){
      c.save();c.rotate(i*PI*.5);
      mark('M0 -39 L-57 -134 Q-24 -130 -27 -90 Q0 -135 27 -90 Q24 -130 57 -134 Z');
      mark('M0 -215 L11 -176 L0 -134 L-11 -176 Z M-21 -136 L0 -159 L21 -136 Z',true);
      c.restore();
    }
    mark('M0 -75 L20 -21 L68 0 L20 21 L0 77 L-20 21 L-68 0 L-20 -21 Z',true);
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      mark('M0 297 Q-145 188 -167 32 M0 283 Q-121 185 -137 102');c.restore();
    }
  }
  if(id==='astral'){
    for(let i=0;i<3;i++){
      c.save();c.rotate(i*PI/3);
      c.beginPath();c.ellipse(0,0,139,52,0,0,TAU);c.stroke();
      c.restore();
    }
    mark('M0 -196 L19 -18 L78 0 L19 18 L0 218 L-19 18 L-78 0 L-19 -18 Z',true);
  }
  if(id==='brine'){
    for(let i=0;i<5;i++){
      c.save();c.translate(0,i*26+46);c.scale(1-i*.124,1);
      mark('M-145 0 Q-74 -59 0 0 T145 0');c.restore();
    }
    mark('M0 22 C-100 -91 -64 -200 0 -208 C65 -200 100 -91 0 22 M0 22 L0 -207 M0 -22 Q-151 -75 -121 -163 Q-60 -166 0 -22 Q60 -166 121 -163 Q151 -75 0 -22');
  }
  if(id==='glass'||id==='pyre'){
    for(const s of [-1,1]){
      c.save();c.scale(s,1);
      if(id==='glass'){
        mark('M0 109 L-54 9 L-27 -12 L-121 -77 L-147 -197 M-121 -77 L-97 -146 L-113 -212 M-99 -97 L-61 -191 M-141 -163 L-174 -187 M-31 43 Q-122 17 -120 -8 L-51 9');
      }else{
        mark('M0 142 L-72 85 L-103 -1 C-211 -93 -97 -173 -43 -94 C-111 -127 -135 -42 -82 -35 L-51 -61 L0 -23');
        mark('M0 28 L-57 -6 L-36 32 Z',true);
        mark('M0 -31 L-36 -119 L-18 -98 L0 -194');
      }
      c.restore();
    }
    mark('M0 181 L12 132 L0 85 L-12 132 Z',true);
  }
  for(let i=0;i<18;i++){
    const a=i*TAU/18;
    c.beginPath();c.arc(sin(a)*167,cos(a)*237,i%3?2.5:5,0,TAU);c.fill();
  }
  c.restore();
}
