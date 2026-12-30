import * as T from 'three';
import {V,tube,scale} from './geometry.js';
import {PI,TAU,sin,cos,abs} from './math.js';

const STEEL=1,GOLD=2,HIDE=3,LIGHT=6,BLADE=8;
const steel=0x46525c,black=0x171820,silver=0xccdbde,bronze=0xad733c,brass=0xe6b861;
const teal=0x387185,aqua=0x77deed,coral=0xd17450,heat=0xff4a12,spark=0xffbd3d;
// Palettes follow the terrain. The first and fourth colors are worn steel and
// the eye slits. The middle two control cloth and raised metal trim.
export const livery={
  bloom:[0x44633a,0x296352,0xf1bc52,0xc1ff98],
  sails:[0x8c4a31,0xc39853,0xefe2ad,0x45f7ff],
  castellan:[0x243543,0x9b291d,0xc99753,0xffc448],
  rooks:[0x434149,0x602717,0xac7042,0xec9841],
  roads:[0x586056,0x194446,0xdfb767,0xffeb83],
  rider:[0x735338,0x1d6864,0xeac079,0xffd288],
  smelter:[0x3c302e,0x651914,0xda8b38,0xff920e],
  ore:[0x433434,0x3d2926,0xc28846,0xff6419],
  tide:[0x306073,0x153950,0xb7bd9f,0xafe8fd],
  pearl:[0x8c9fa7,0x2d4556,0xecd794,0x67efff],
  archivist:[0x354858,0x164049,0xb8784d,0x52d3ff],
  moon:[0x535f83,0x2b2752,0xd3cce4,0xb1e5ff],
  flurry:[0x54637e,0x273b63,0xb0cccf,0xabdcff],
  cloister:[0x657677,0x2b515c,0xd4be9e,0xa2edff]
};
export const liveryFor=id=>({
  hedge:'roads',rooks:'rooks',saltwind:'roads',wold:'roads',
  moss:'bloom',rusk:'sails',talus:'castellan',dispatch:'rider',olm:'smelter',slag:'ore',smith:'ore',tutor:'tide',knell:'pearl',
  silent:'archivist',watcher:'archivist',scribe:'moon',quill:'flurry',
  helm:'flurry',cairn:'flurry',lance:'cloister',shore:'cloister',beast:'cloister'
})[id];
export const armament=look=>({bloom:'crook',sails:'sickle',castellan:'lance',smelter:'hammer',pearl:'sickle',moon:'crook',tide:'censer'})[look];

const rod=(b,c,o,p,w,n=.002,id=GOLD,sides=7)=>b.rod(c,o,p,w,n,sides,1,id);
const hoop=(b,c,o,r,w,id=GOLD,x=0,y=0,z=0)=>{
  b.add(new T.TorusGeometry(r,w,5,21),c,o.x,o.y,o.z,x,y,z,1,1,1,1,1,id);
};
const ball=(b,c,p,w,mat=GOLD)=>b.ball(c,p.x,p.y,p.z,w,w,w,0,0,0,false,mat);
const pt=(p,x,y,z)=>V(p.x+x,p.y+y,p.z+z);
function splinter(b,p,t,k,col,lit=false){
  const half=p.clone().lerp(t,.35);
  rod(b,teal,p,half,k*.61,k,STEEL,5);
  rod(b,col,half,t,k,.003,lit?LIGHT:BLADE,5);
  if(!lit)rod(b,aqua,pt(half,0,0,-.941*k),t,.18*k,.002,LIGHT,4);
}
function fringe(b,s,c,metal,i){
  const p=V(.107*s,.139+.016*i,-.039-.016*i);
  const a=pt(p,.122*s,.071,.121),tip=pt(p,s*(.168+.026*i),.111+.053*i,.216-.05*i);
  const b1=pt(a,-.045*s,.051,0),b2=pt(a,.032*s,-.035,-.028),mid=pt(a,0,0,-.043);
  b.quad(p,b1,tip,mid,scale(c,.83),1,s<0,STEEL);
  b.quad(p,mid,tip,b2,c,1,s<0,STEEL);
  rod(b,metal,p,mid,.014,.011);rod(b,metal,mid,tip,.01);
}
function shade(b,metal,dye,flame=false){
  // Riveted cheek guards frame the dark gaps of the visor.
  for(const s of [-1,1]){
    const p=(x,y,z)=>V(s*x,y,z);
    b.quad(p(0,.095,-.244),p(.15,.128,-.11),p(.111,-.051,-.131),p(.041,-.137,-.22),dye,1,s<0,STEEL);
    rod(b,metal,p(0,.094,-.25),p(.034,-.139,-.223),.013,.008);
    rod(b,metal,p(.038,-.135,-.226),p(.115,-.049,-.129),.011,.012);
    for(let i=0;i<3;i++){
      const a=i*.018,x=.048+i*.028;
      rod(b,flame?heat:aqua,p(x,.074,-.219+i*.026),p(x,-.069+a,-.207+i*.026),.008,.003,LIGHT,5);
    }
    rod(b,black,p(0,.126,-.237),p(.139,.136,-.152),.031,.029,HIDE);
    rod(b,flame?spark:aqua,p(.014,.122,-.269),p(.132,.137,-.186),.009,.006,LIGHT,5);
  }
}
function kilnHelm(b,great){
  shade(b,bronze,black,true);
  const r=great?.235:.207;
  for(let j=0;j<3;j++){
    const h=.173+j*.064;
    b.cyl(j===0?bronze:steel,0,h,0,r-j*.013,r-.031-j*.02,.067,10,0,.314,0,1,j===0?GOLD:STEEL);
    hoop(b,j===1?heat:brass,V(0,h-.023,0),r-.012-j*.012,.012,j===1?LIGHT:GOLD,PI/2);
  }
  if(!great)return;
  // Olm's mask is a small working kiln with a louvered crown.
  b.cyl(black,0,.348,0,.161,.159,.119,10,0,0,0,1,STEEL);
  for(let j=0;j<10;j++){
    const a=TAU*(j+.5)/10;
    const p=(v,y)=>V(v*sin(a),y,v*cos(a));
    rod(b,heat,p(.148,.287),p(.151,.42),.037,.031,LIGHT);
    rod(b,bronze,p(.166,.414),p(.197,.493+.071*(j%2)),.036,.011);
  }
  hoop(b,bronze,V(0,.417,0),.172,.027,GOLD,PI/2);
  for(const s of [-1,1]){
    const hinge=V(.17*s,.232,0),bend=V(.317*s,.177,.024);
    rod(b,black,hinge,bend,.085,.064,STEEL);
    rod(b,brass,bend,pt(bend,.071*s,.263,-.029),.061,.012);
    hoop(b,bronze,V(.26*s,.085,-.032),.081,.018);
  }
}
function lunarCrown(b){
  const c=V(0,.259,.126);
  hoop(b,silver,c,.314,.016,STEEL,.13);
  hoop(b,aqua,c,.277,.007,LIGHT,.13);
  for(let i=0;i<15;i++){
    const a=(i/14-.5)*PI*1.1;
    const p=r=>V(sin(a)*r,c.y+r*cos(a),.141);
    rod(b,i%2?steel:silver,p(.292),p(i===7?.566:i%2?.477:.392),.024,.003,i%2?STEEL:BLADE,5);
    if(!(i%2))ball(b,aqua,p(.427),.013,LIGHT);
  }
  for(const s of [-1,1]){
    rod(b,silver,V(s*.142,.105,-.161),V(0,.199,-.214),.022,.008,STEEL);
    splinter(b,V(.079*s,.179,-.169),V(.217*s,.439,-.096),.042,silver);
  }
  splinter(b,V(0,.241,-.173),V(0,-.077,-.243),.034,aqua,true);
}
function tideCrown(b,warrior){
  if(warrior)shade(b,brass,teal);
  for(let j=-4;j<=4;j++){
    const a=j*.331;
    const point=(r,y,z)=>V(sin(a)*r,y,z-r*cos(a));
    const k=1-abs(j)*.11;
    const root=point(.175,.245-.068*abs(a),.016);
    const d=point(.423,.311+.327*k-.09*(j%2===0?0:1),.341);
    if(warrior)splinter(b,root,d,.069*k,silver,j===0);
    else{
      const knot=point(.24,.316+.091*k,.107);
      rod(b,bronze,root,knot,.031,.023);
      rod(b,brass,knot,d,.024,.004);
      ball(b,aqua,d,.027,LIGHT);
    }
  }
  hoop(b,brass,V(0,.134,.006),.184,.015,GOLD,PI*.49);
  if(!warrior){
    const p=V(0,.146,-.197);
    hoop(b,brass,p,.093,.017);
    ball(b,teal,p,.088,STEEL);
    ball(b,aqua,pt(p,0,0,-.071),.048,LIGHT);
    for(let i=-1;i<=1;i++)rod(b,brass,V(.034*i,.051,-.189),V(.043*i,-.119,-.198),.016,.005);
  }
}
function postHat(b){
  const dye=0x184441,cork=0x77412b;
  b.loft(dye,[[.207,.346,.347],[.219,.374,.39],[.246,.182,.207],[.376,.153,.149,0,.033],[.402,.135,.137,0,.034]],26,HIDE,
    (p,a,j)=>{if(j<2)p.y+=.041*sin(a*2)+.028*cos(a);});
  b.loft(cork,[[.237,.185,.213],[.29,.184,.198,0,.01]],24,HIDE);
  b.loft(brass,[[.251,.186,.215],[.262,.187,.209]],24,GOLD);
  for(let i=0;i<3;i++){
    const a=V(.154,.262,-.031),end=V(.306+i*.022,.667-i*.104,.24+i*.047);
    const mid=a.clone().lerp(end,.51);mid.y+=.088;
    rod(b,i===0?silver:i===1?coral:brass,a,mid,.011,.043,HIDE);
    rod(b,i===0?silver:i===1?coral:brass,mid,end,.043,.001,HIDE);
    rod(b,brass,a,mid,.007,.006);
  }
  ball(b,brass,V(.173,.281,-.042),.044);
  ball(b,0x24ad8b,V(.18,.281,-.074),.021,LIGHT);
  for(let s of [-1,1]){
    hoop(b,brass,V(s*.051,.128,-.19),.041,.006);
    rod(b,brass,V(.086*s,.121,-.164),V(.143*s,.131,-.036),.005,.004);
  }
}
export function sentinelHelm(b,look){
  const [col,dye,metal]=livery[look];
  if(look==='bloom'){
    const c=V(0,.224,.17);
    hoop(b,metal,c,.373,.016);
    for(let i=0;i<12;i++){
      const a=i/12*TAU;
      const at=(d,k=0)=>pt(c,d*sin(a+k),d*cos(a+k),.0);
      rod(b,metal,at(.148),at(.391),.015,.009);
      const leaf=at(.358);
      splinter(b,at(.243),at(.477),.051,i%2?0xa8c05f:teal);
      ball(b,0x8bf6ad,leaf,.026,LIGHT);
    }
  }else if(look==='sails'){
    b.loft(dye,[[.169,.197,.224],[.208,.182,.193],[.29,.17,.188],[.343,.12,.124]],21,HIDE);
    for(let s of [-1,1]){
      const p=V(.144*s,.144,.016);
      hoop(b,metal,p,.114,.017,GOLD,0,PI/2);
      for(let j=0;j<4;j++){
        const a=.47+j*PI/2;
        rod(b,metal,p,pt(p,s*.077,sin(a)*.237,cos(a)*.237),.049,.011);
      }
    }
  }else if(look==='castellan'){
    for(let i=0;i<12;i++){
      const a=TAU*i/12;
      rod(b,metal,V(.144*sin(a),.189,.177*cos(a)),V(.207*sin(a),.383+.085*(i%2),.231*cos(a)),.044,.009);
    }
    for(let i=0;i<9;i++){
      const t=i/8;
      rod(b,i%2?0x922410:0xc6341c,V(0,.283,.15*t),V(.027*sin(i),.651-.413*t*t,.045+.364*t),.046,.028,HIDE);
    }
  }else if(look==='rider')postHat(b);
  else if(look==='smelter'||look==='ore')kilnHelm(b,look==='smelter');
  else if(look==='pearl'||look==='tide')tideCrown(b,look==='pearl');
  else if(look==='moon')lunarCrown(b);
  else{
    for(const s of [-1,1]){
      const cold=look==='flurry';
      if(cold){
        for(let i=0;i<6;i++)splinter(b,V(.094*s,.122+i*.021,.091-i*.03),
          V((.303-.011*i)*s,.228+.051*i,.232-.051*i),.041,silver);
      }else for(let i=0;i<4;i++)fringe(b,s,col,metal,i);
      if(look==='archivist'){
        hoop(b,metal,V(.179*s,.113,.016),.136,.018,GOLD,0,PI/2);
        ball(b,aqua,V(.191*s,.113,.016),.041,LIGHT);
      }
    }
    if(look==='cloister')shade(b,metal,dye);
  }
}
export function sentinelShoulder(b,s,look){
  const [col,dye,metal]=livery[look];
  if(look==='castellan'||look==='sails'){
    for(let i=0;i<4;i++)fringe(b,s,col,metal,i);
    if(look==='castellan')hoop(b,metal,V(s*.146,-.023,-.01),.121,.017,GOLD,0,PI/2);
  }else if(look==='ore'||look==='smelter'){
    const large=look==='smelter',n=large?3:2;
    for(let j=0;j<n;j++){
      const p=V((large?.211:.15)*s,-.041,.119*(j-(n-1)*.5));
      const d=pt(p,(large?.148:.099)*s,.189+.115*(j%2),.013);
      rod(b,black,p,d,.065,.044,STEEL);
      const q=p.clone().lerp(d,.73);
      rod(b,heat,q,q.clone().lerp(d,.53),.054,.054,LIGHT);
      rod(b,metal,d,d.clone().lerp(q,.53),.066,.068);
    }
  }else if(['moon','flurry','pearl'].includes(look)){
    for(let j=0;j<5;j++){
      const p=V(s*.131,.016,.076*(j-2));
      splinter(b,p,pt(p,s*(.23-.031*abs(j-2)),.086+.12*(j%2),.066*(j-2)),.063,j%2?col:silver);
    }
  }else if(look==='tide'){
    for(let j=0;j<4;j++)fringe(b,s,col,metal,j);
  }
}

export function sentinelWeapon(b,id){
  const caster=id==='crook'||id==='censer',c=V(0,0,caster?-1.587:-1.164);
  const from=(x,y,z)=>pt(c,x,y,z);
  rod(b,black,V(0,0,.342),c,.039,.043,STEEL,9);
  rod(b,bronze,V(0,0,-.091),V(0,0,-.223),.048,.056);
  rod(b,brass,V(0,0,.32),V(0,0,.38),.044,.067);
  ball(b,caster?aqua:brass,V(0,0,.38),.049,caster?LIGHT:GOLD);
  for(let i=0;i<7;i++){
    const z=.196-i*.043;
    rod(b,bronze,V(0,0,z),V(0,0,z+.011),.043,.043);
  }
  for(let i=0;i<5;i++){
    const z=.293+i*.039;
    rod(b,i%2?steel:brass,from(0,0,z),from(0,0,z+.029),.061,.061,i%2?STEEL:GOLD);
  }
  if(id==='hammer'){
    const a=from(-.164,0,0),d=from(.326,0,0);
    rod(b,black,a,d,.158,.218,STEEL,8);
    rod(b,steel,a,from(-.474,0,-.166),.143,.031,STEEL);
    for(let i=0;i<4;i++){
      const x=-.171+i*.141,r=.183+i*.013;
      rod(b,i===2?heat:bronze,from(x,0,0),from(x+.046,0,0),r,r,i===2?LIGHT:GOLD,8);
    }
    rod(b,bronze,from(.315,0,0),from(.383,0,0),.253,.253,GOLD,8);
    rod(b,heat,from(.386,0,0),from(.408,0,0),.201,.202,LIGHT,8);
    rod(b,steel,from(.41,0,0),from(.456,0,0),.227,.219,BLADE,8);
    hoop(b,brass,from(0,-.18,0),.11,.031,GOLD,PI/2);
    ball(b,heat,from(0,-.185,0),.076,LIGHT);
    return;
  }
  if(id==='sickle'){
    const h=(a,v)=>from(.468*v*sin(a)-.094,0,.457*v*cos(a));
    const spine=from(0,0,.02);
    for(let j=0;j<20;j++){
      const p=PI*(.202+j*.055),q=p+.055*PI;
      const r=t=>.92-.57*abs(t/PI-.752);
      const n=t=>r(t)-.336*sin((t/PI-.202)/1.1*PI);
      for(const s of [-1,1]){
        const mid=t=>pt(h(t,r(t)-.079),0,s*.035,0);
        b.quad(h(p,n(p)),h(q,n(q)),mid(q),mid(p),teal,1,false,STEEL);
        b.quad(mid(p),mid(q),h(q,r(q)),h(p,r(p)),silver,1,false,BLADE);
      }
      rod(b,aqua,h(p,r(p)),h(q,r(q)),.013,.012,LIGHT,5);
      if(j%4===0)rod(b,brass,spine,h(p,n(p)),.021,.013);
    }
    splinter(b,spine,from(-.24,0,.057),.091,silver);
    hoop(b,brass,c,.137,.03,GOLD,PI/2);
    ball(b,aqua,c,.089,LIGHT);
    return;
  }
  if(id==='censer'){
    ball(b,teal,c,.115,STEEL);
    for(let j=0;j<8;j++){
      const a=TAU*j/8,x=sin(a),y=cos(a);
      const at=(d,k)=>from(x*k,y*k,d);
      tube(b,j%2?bronze:brass,[at(.292,.035),at(.077,.176),at(-.108,.177),at(-.312,.022)],.021,5,GOLD,8);
      splinter(b,at(.078,.181),at(-.189,.23),.048,aqua,true);
    }
    hoop(b,bronze,c,.198,.021);hoop(b,aqua,c,.173,.009,LIGHT);
    rod(b,brass,from(0,0,-.281),from(0,0,-.424),.068,.011);
  }else{
    const p=from(0,0,.235);
    rod(b,silver,p,from(0,0,.428),.098,.043,STEEL);
    hoop(b,silver,c,.237,.034,STEEL,PI/2);
    hoop(b,aqua,c,.192,.009,LIGHT,PI/2);
    const center=from(0,0,.081);
    ball(b,aqua,center,.058,LIGHT);
    for(const s of [-1,1]){
      const root=from(.102*s,0,.197);
      tube(b,silver,[p,root,from(.143*s,0,.052),from(.048*s,0,-.116)],.039,6,STEEL,8);
      for(let j=0;j<3;j++){
        const a=.806+.334*j;
        splinter(b,from(s*.217*sin(a),0,-.218*cos(a)),from(s*(.339-.021*j),0,-.364+.127*j),.052,silver);
      }
    }
  }
}
