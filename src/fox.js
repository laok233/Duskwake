import * as T from 'three';
import {PI,TAU,sin,cos,min,max,sqrt,abs,hypot,clamp,smooth,mix,rand} from './math.js';
import {V,Batch,group,scale,blend,tube} from './geometry.js';
import {armMat} from './armour.js';
import {height} from './land.js';

// Bracken is a hillside courier fox. His harness uses the green enamel and
// brass thread of the windmill couriers. Local forward is negative Z.
const copper=0xd75620,russet=0xb1381a,ginger=0xf1822f,pale=0xffd692;
const white=0xffefd1,cream=0xefd2a7,umber=0x602921,black=0x221925,soot=0x322330;
const sage=0x389e91,sea=0x114c51,pine=0x162937,bronze=0xad672e,gold=0xf5bd5e;
const LEATHER=3,BRASS=2,GLASS=8,LAMP=6;
const ell=(b,c,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0,m=LEATHER)=>b.ball(c,x,y,z,w,h,d,rx,ry,rz,false,m);
const rod=(b,c,a,t,r,w,mat=BRASS,n=7)=>b.rod(c,a,t,r,w,n,1,mat);
const braid=(b,c,p,r,m=BRASS)=>tube(b,c,p,r,5,m);
const pin=(b,x,y,z,r=.022)=>ell(b,gold,x,y,z,r,r,r,0,0,0,BRASS);
const ring=(b,x,y,z,r,s=.012,rot=PI/2,c=gold)=>b.add(new T.TorusGeometry(r,s,5,16),c,x,y,z,0,rot,0,1,1,1,1,1,BRASS);
// Longitudinal loft with independent centres in the cross-section, good for
// the bridge of the nose, barrel and tail. Rows are z, half width, height, y.
function barrel(b,c,rows,n=16,material=LEATHER,ruffle=0){
  b.loft(c,rows.map(([z,w,r,y,x=0])=>[z,w,r,x,-y]),n,material,(q,a,j)=>{
    const u=q.y,fringe=ruffle&&j===rows.length-2?ruffle*sin(a*7):0;
    q.set(q.x,-q.z,u+fringe);
  });
}
// Tufts taper to a swept point. Varying the plane of the ridge produces
// a layered silhouette at grazing sun angles.
function tuft(b,c,p,end,side,width,depth,mat=LEATHER){
  const vec=V().subVectors(end,p);
  const con=V().crossVectors(vec,side).normalize().multiplyScalar(depth);
  const L=p.clone().addScaledVector(side,-width),R=p.clone().addScaledVector(side,width);
  const peak=p.clone().addScaledVector(vec,.39).add(con);
  const edge=end.clone().lerp(p,.08);
  b.quad(L,p,peak,edge,c,1,false,mat);
  b.quad(p,R,end,peak,scale(c,.83),1,false,mat);
}
function foxBody(b){
  barrel(b,russet,[[-.861,.149,.143,.087],[-.743,.279,.331,.038],[-.524,.347,.411,-.007],[-.214,.319,.364,-.016],[.149,.276,.317,.011],[.386,.295,.302,.038],[.582,.33,.346,.023],[.79,.265,.269,.032],[.919,.108,.104,.054]],20);
  barrel(b,cream,[[-.747,.136,.078,-.219],[-.551,.261,.15,-.285],[-.282,.24,.14,-.262],[.08,.182,.098,-.2],[.456,.09,.04,-.211]],16);
  barrel(b,copper,[[.158,.187,.252,.029],[.429,.278,.302,.058],[.643,.312,.31,.069],[.82,.239,.226,.083],[.96,.127,.106,.064]],16);
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const y=.18-i*.069;
      tuft(b,i===4?pale:ginger,V(s*.265,y,.513),V(s*.34,y-.081,.891),V(0,1,0),.074,s*.03);
    }
    // A stitched felt saddlecloth folds down on both flanks.
    const path=(x,y,z)=>V(s*x,y,z);
    const blanket=[path(.14,.323,-.343),path(.32,.23,-.33),path(.356,.079,-.286),path(.34,-.22,.011),path(.35,-.118,.514),path(.284,.259,.53),path(.139,.358,.448)];
    const center=path(.364,.091,.057);
    for(let i=0;i<blanket.length;i++){
      const a=blanket[i],z=blanket[(i+1)%blanket.length];
      const next=a.clone().lerp(z,.5);
      b.quad(a,next,z,center,i<3?sea:pine,1,s<0,LEATHER);
      rod(b,gold,a,z,.018,.018);
    }
    braid(b,sage,[path(.334,.122,-.247),path(.363,-.137,.042),path(.369,-.031,.379),path(.335,.16,.431)],.026,LEATHER);
    const bag=path(.358,.04,.45);
    ell(b,umber,...bag.toArray(),.124,.174,.179,-.33);
    ell(b,0x854328,.389*s,.073,.454,.113,.155,.166,-.38);
    rod(b,soot,path(.468,.185,.477),path(.481,-.064,.447),.033,.036,LEATHER);
    pin(b,.503*s,.014,.45,.028);
    ring(b,.414*s,.12,.275,.064);
    braid(b,black,[path(.281,.256,-.127),path(.408,-.048,-.097),path(.427,-.298,-.139)],.024,LEATHER);
    ring(b,.427*s,-.39,-.147,.104,.016,.32);
    braid(b,umber,[path(.261,.304,.317),path(.382,.199,.206),path(.378,.003,.151)],.028,LEATHER);
    for(let i=0;i<5;i++)pin(b,s*(.317+.053*sin(i*.578)),.229-i*.036,-.236+i*.128,.014);
  }
  barrel(b,soot,[[-.301,.165,.058,.372],[-.205,.287,.096,.343],[.092,.27,.078,.321],[.31,.262,.074,.353],[.392,.214,.071,.451]],16);
  barrel(b,0x7d3822,[[-.256,.19,.037,.424],[-.18,.242,.062,.386],[.084,.222,.063,.366],[.284,.229,.077,.386],[.377,.19,.06,.47]],16);
  braid(b,gold,[V(-.251,.363,.366),V(-.162,.489,.38),V(0,.543,.382),V(.162,.489,.38),V(.251,.363,.366)],.019);
  rod(b,pine,V(-.274,.373,.54),V(.274,.373,.54),.097,.097,LEATHER,13);
  for(const s of [-1,1])rod(b,gold,V(.179*s,.373,.54),V(.205*s,.373,.54),.104,.104);
}

function ruff(b){
  b.loft(copper,[[-.274,.222,.223,0,-.074],[-.12,.298,.36,0,-.117],[.11,.339,.406,0,-.178],[.26,.322,.366,0,-.233],[.424,.271,.308,0,-.322],[.582,.227,.221,0,-.392],[.673,.164,.179,0,-.37]],18,LEATHER);
  b.loft(cream,[[-.317,.026,.076,0,-.265],[-.119,.235,.167,0,-.341],[.051,.275,.232,0,-.362],[.264,.288,.221,0,-.413],[.493,.19,.102,0,-.512],[.615,.122,.103,0,-.466]],16,LEATHER);
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const v=i/5,w=.194+.107*sin(v*PI),h=.491-.631*v,z=-.314+.208*v;
      tuft(b,i%2?ginger:russet,V(s*w,h,z),V(s*(w+.085),h-.207,z+.204),V(0,0,1),.124,-s*.057);
      tuft(b,i>2?cream:white,V(s*(w-.019),h,z-.188),V(s*(w+.111),h-.195,z+.046),V(0,0,1),.123,-s*.078);
    }
    const fastener=V(s*.33,.186,-.228);
    braid(b,pine,[V(s*.243,.465,-.213),fastener,V(s*.237,.048,-.558),V(0,.01,-.63)],.067,LEATHER);
    braid(b,sage,[V(s*.271,.461,-.213),V(s*.353,.186,-.228),V(s*.245,.048,-.572),V(0,.01,-.668)],.043,LEATHER);
    ring(b,s*.391,.19,-.224,.074,.013);
    ell(b,sea,s*.402,.19,-.224,.023,.052,.052,0,0,0,GLASS);
    for(let i=0;i<3;i++)pin(b,s*(.337-.07*i),.111-.039*i,-.435-.103*i,.016);
  }
  ring(b,0,-.009,-.662,.094,.017,0);
  pin(b,0,-.013,-.696,.045);
  rod(b,bronze,V(0,-.072,-.67),V(0,-.213,-.646),.026,.092);
  ring(b,0,-.22,-.646,.091,.014,PI/2);b.cyl(gold,0,-.216,-.646,.092,.093,.027,14,0,0,0,1,BRASS);
}
function face(b){
  barrel(b,copper,[[-.546,.067,.088,-.076],[-.448,.097,.097,-.052],[-.294,.134,.139,-.016],[-.154,.218,.2,.028],[.003,.251,.24,.057],[.165,.2,.185,.049],[.209,.151,.137,.02]],20);
  barrel(b,white,[[-.579,.057,.036,-.104],[-.461,.123,.09,-.121],[-.203,.163,.096,-.09],[-.025,.236,.123,-.066],[.166,.152,.113,-.048]],16);
  barrel(b,soot,[[-.602,.039,.032,-.062],[-.586,.084,.057,-.064],[-.548,.092,.061,-.062],[-.511,.063,.045,-.055]],12);
  for(const s of [-1,1]){
    ell(b,black,s*.05,-.055,-.59,.023,.015,.017,-.2,0,s*.23);
    braid(b,black,[V(0,-.139,-.573),V(s*.078,-.142,-.544),V(s*.124,-.141,-.451),V(s*.139,-.128,-.337),V(s*.159,-.104,-.209)],.009,LEATHER);
    ell(b,cream,s*.149,-.048,-.015,.134,.124,.198,.28,0,.07);
    for(let i=0;i<6;i++){
      const h=.106-.042*i;
      tuft(b,i<2?ginger:i%2?white:cream,V(s*.198,h,-.127),V(s*(.299+.019*sin(i*2)),h-.069,.235),V(0,1,0),.067,s*.061);
    }
    // Black tear stripe, almond eyelids, golden iris, and a tiny catchlight.
    const a=-s*.667;
    ell(b,russet,s*.147,.087,-.173,.085,.071,.089,.14,a,s*.316);
    ell(b,umber,s*.147,.059,-.196,.07,.051,.056,.12,a,s*.299);
    braid(b,soot,[V(.101*s,-.01,-.361),V(s*.126,.014,-.289),V(.15*s,.055,-.23),V(.211*s,.082,-.166)],.014,LEATHER);
    ell(b,black,s*.16,.067,-.218,.069,.036,.034,.16,a,s*.293);
    ell(b,0xffad39,s*.173,.067,-.239,.028,.026,.015,.16,a,s*.28,LAMP);
    ell(b,black,s*.18,.069,-.25,.012,.02,.009,.16,a,s*.12);
    ell(b,white,s*.175,.08,-.259,.005,.006,.005,0,0,0,LAMP);
    ell(b,pale,s*.165,.119,-.177,.054,.021,.044,.22,a,s*.29);
    braid(b,black,[V(.122*s,.059,-.26),V(.161*s,.09,-.242),V(.193*s,.1,-.215),V(.217*s,.091,-.173)],.009,LEATHER);
    ell(b,gold,s*.259,.051,-.015,.035,.086,.084,.51,0,0,BRASS);
    ell(b,sea,s*.284,.058,-.017,.02,.055,.057,.51,0,0,GLASS);
    braid(b,sea,[V(.181*s,.229,.061),V(.247*s,.144,.037),V(.265*s,.038,-.023),V(.239*s,-.061,-.126),V(.167*s,-.118,-.222)],.021,LEATHER);
    braid(b,bronze,[V(.252*s,.068,-.061),V(.193*s,.2,-.08),V(.092*s,.249,-.066),V(0,.287,-.061)],.019);
    pin(b,.301*s,.064,-.021,.02);
    ring(b,.224*s,-.108,-.113,.047,.009);
  }
  // Narrow travelling diadem between the ears.
  tuft(b,gold,V(0,.271,-.054),V(0,.109,-.323),V(1,0,0),.101,-.044,BRASS);
  ell(b,sea,0,.252,-.149,.048,.025,.067,-.488,0,0,GLASS);
  pin(b,0,.269,-.157,.015);
}
function ear(b,s){
  b.loft(soot,[[-.073,.107,.079],[0,.142,.094],[.093,.146,.072,s*.011,.016],[.204,.12,.052,s*.031,.058],[.332,.061,.036,s*.049,.101],[.417,.014,.011,s*.061,.137]],12,LEATHER);
  b.loft(ginger,[[-.042,.125,.043,0,-.055],[.069,.132,.029,0,-.056],[.206,.093,.026,s*.036,.005],[.327,.029,.012,s*.052,.064]],12,LEATHER);
  b.loft(0x773b37,[[-.03,.095,.032,0,-.068],[.073,.113,.028,0,-.072],[.189,.081,.017,s*.03,-.014],[.32,.014,.01,s*.055,.043]],10,LEATHER);
  for(let i=0;i<4;i++)tuft(b,i%2?pale:cream,V(s*(.055-.032*i),.004,-.091),V(s*(.092-.042*i),.185-.021*i,-.052),V(1,0,0),.041,.039);
  if(s<0){ring(b,-.133,.118,.038,.061,.01,0);pin(b,-.162,.069,.038);}
}

function upper(b,back,s){
  if(back){
    b.loft(copper,[[-1.077,.041,.046],[-.897,.105,.115],[-.466,.143,.184,0,.041],[-.054,.161,.232,s*.01,.019],[.258,.115,.184],[.413,.027,.063]],14,LEATHER);
    ell(b,ginger,s*.063,-.188,.044,.124,.411,.189,.188);
    for(let i=0;i<5;i++){
      tuft(b,i%2?copper:ginger,V(s*.071,-i*.124,.114),V(s*.039,-i*.134-.332,.254-i*.026),V(1,0,0),.089,-.05);
    }
  }else{
    b.loft(copper,[[-1.05,.072,.089],[-.73,.099,.104],[-.279,.127,.148],[.063,.139,.189],[.278,.08,.134]],12,LEATHER);
    ell(b,cream,s*.084,-.441,-.069,.068,.299,.083);
    const guard=V(s*.139,-.143,0);
    ell(b,sea,...guard.toArray(),.067,.223,.181,-.272,0,0,GLASS);
    for(let j=0;j<3;j++){
      const y=-j*.141;
      braid(b,j===1?sage:gold,[V(.16*s,y-.049,-.152),V(.204*s,y-.066,0),V(.16*s,y-.042,.165)],.013);
    }
    pin(b,.218*s,-.175,0);
  }
}
function ankle(b,back){
  b.loft(back?russet:umber,[[-1.055,.046,.039],[-.887,.062,.066],[-.463,.066,.081],[-.172,.093,.092],[.04,.081,.086],[.143,.055,.064]],12,LEATHER);
  b.loft(soot,[[-1.18,.029,.03],[-1.036,.068,.069],[-.663,.068,.081],[-.411,.069,.081]],12,LEATHER);
  b.cyl(black,0,-.653,0,.079,.081,.208,10,0,0,0,1,LEATHER);
  for(const y of [-.559,-.754])b.cyl(gold,0,y,0,.085,.084,.041,10,0,0,0,1,BRASS);
}
function paw(b,s){
  ell(b,soot,0,.009,-.038,.102,.093,.137);
  for(let i=-1;i<2;i++){
    ell(b,black,.063*i,-.023,-.113+.018*abs(i),.047,.063,.078);
    if(!i)rod(b,umber,V(.027*s,-.032,-.157),V(.027*s,-.056,-.201),.016,.002,LEATHER);
  }
}
const brush=[.113,.154,.207,.239,.225,.186,.166,.11,.015];
function plume(b,i){
  const r=brush[i],w=brush[i+1],a=i===5?cream:i>5?white:i===4?russet:copper;
  const len=.21;
  barrel(b,a,[[-.067,r*.94,r*1.04,0],[.01,r,r*1.12,-.008],[.136,mix(r,w,.59),mix(r,w,.64)*1.12,0],[len+.047,w,w*1.05,.009]],12,LEATHER,.023);
  const rnd=rand(138+i);
  for(let j=0;j<11;j++){
    const u=j*TAU/11+i*1.636;
    const c=i>4?blend(cream,white,rnd(.1,1)):blend(russet,ginger,.31+.24*cos(u)+rnd(-.17,.23));
    const a=V(sin(u)*r*.941,cos(u)*r*1.11,.017);
    const d=w*rnd(.99,1.22);
    tuft(b,c,a,V(sin(u)*d,cos(u)*d*1.09-.023,len+rnd(.08,.207)),V(cos(u),-sin(u),0),r*.348,rnd(.035,.061));
  }
}
export function makeFox(parent){
  const unit=group(parent),body=group(unit,0,1.115,0);
  const m=armMat(),tail=[],legs=[],ears=[];
  const piece=(parent,x,y,z,create)=>{
    const b=new Batch();create(b);const obj=b.mesh(parent,m,true);
    obj.position.set(x,y,z);return obj;
  };
  piece(body,0,0,0,foxBody);
  const neck=piece(body,0,.064,-.506,ruff);
  const head=piece(neck,0,.484,-.456,face);
  // Eye rims, iris and cheek are separated by millimetres. Generic mesh
  // reduction can turn them into one rust-coloured surface.
  head.userData.performance=head.geometry;
  for(const side of [-1,1]){
    ears.push(piece(head,side*.144,.195,.054,b=>ear(b,side)));
    for(const back of [false,true]){
      const thigh=piece(unit,0,0,0,b=>upper(b,back,side));
      const shin=piece(unit,0,0,0,b=>ankle(b,back));
      const foot=piece(unit,0,0,0,b=>paw(b,side));
      const hock=piece(unit,0,0,0,b=>b.loft(soot,[[-1.08,.044,.048],[-.81,.062,.065],[-.221,.053,.063],[0,.068,.071],[.125,.047,.048]],10,LEATHER));
      const hip=V((back?.216:.243)*side,back?.009:.04,back?.546:-.559);
      legs.push({side,back,thigh,shin,hock,foot,hip,p:V(),q:V(),knee:V(),heel:V(),axis:V(),pole:V()});
    }
  }
  for(let i=0;i<8;i++)tail.push(piece(tail.at(-1)||body,0,i?0:.056,i?.21:.744,b=>plume(b,i)));
  return {type:'fox',m,unit,body,neck,head,tail,ears,legs,hero:true};
}

const down=V(0,-1,0);
function segment(bone,p,q,axis){
  bone.position.copy(p);
  axis.subVectors(q,p);
  bone.scale.y=Math.max(.018,axis.length());
  bone.quaternion.setFromUnitVectors(down,axis.normalize());
}
// The hock is a third link, angled backward on the hind legs. Move the
// planted foot over the actual terrain before solving the two longer links.
function plant(leg,a,body,motion){
  const {p,q,side,back,thigh,shin,hock,foot,hip,knee,heel,axis,pole}=leg;
  const {gait,fast,air,cycle}=motion;
  const offset=(side>0?mix(.5,.142,fast):0)+(back?mix(.5,.424,fast):0);
  const u=(cycle/TAU+offset)%1;
  const contact=mix(.53,.284,fast);
  const swing=u<contact?0:(u-contact)/(1-contact);
  const lift=sin(PI*swing)*gait;
  const travel=u<contact?(u/contact-.5):.5-smooth(0,1,swing);
  const f=travel*gait*(1.015+.391*fast);
  const front=(back?.616:-.662)+f+(back?.351:.378)*air;
  const x=side*((back?.224:.208)+.054*lift);
  const c=cos(a.dir),s=sin(a.dir);
  const floor=height(a.x+c*x-s*front,a.z+s*x+c*front);
  const y=clamp(floor-a.y,-.35,.35)*(1-air);
  q.set(x,.089+y+(.178+.141*fast)*lift+air*(back?.41:.52),front);
  body.localToWorld(p.copy(hip));body.parent.worldToLocal(p);
  heel.copy(q);
  const lower=back?.255:.183;
  const slope=(back?.164:.057)+.186*lift-.235*f+(back?.037:-.162)*air;
  heel.z+=slope;
  heel.y+=sqrt(max(.006,lower*lower-.61*slope*slope));
  const len=axis.subVectors(heel,p).length();
  axis.normalize();pole.set(.122*side,0,back?-1:1);
  pole.addScaledVector(axis,-axis.dot(pole)).normalize();
  const r=back?.491:.472,k=back?.51:.456;
  const reach=clamp((r*r-k*k+len*len)/(2*len||1),.124,len-.093);
  const bend=sqrt(max(.009,r*r-reach*reach));
  knee.copy(p).addScaledVector(axis,reach).addScaledVector(pole,bend);
  segment(thigh,p,knee,axis);segment(shin,knee,heel,axis);segment(hock,heel,q,axis);
  foot.position.copy(q);
  foot.rotation.set((swing-.614)*1.78*lift-.391*air,-side*.065,-.044*f,'YXZ');
}
export function foxMotion(a,t){
  const gait=smooth(.03,3.8,a.speed),fast=smooth(7.7,13.4,a.speed);
  const cycle=a.pace||0,air=a.air?sin(PI*clamp(a.action.t/a.action.duration)):0;
  const sc=sin(a.dir)*.617,cc=cos(a.dir)*.617;
  const terrain=clamp((height(a.x+sc,a.z-cc)-height(a.x-sc,a.z+cc))*.703,-.392,.392);
  const pitch=terrain*(1-air)+gait*(.037*cos(2*cycle)+.169*fast*sin(cycle+.32))+
    (air?.37*air*cos(PI*a.action.t/a.action.duration):0);
  const roll=(a.bank||0)+.023*sin(cycle+.33)*gait;
  const y=1.105+.014*sin(t*2.1)+gait*(.048*cos(cycle*2+.52)+.088*fast*cos(cycle+.21))-.049*air;
  return {gait,fast,air,cycle,pitch,roll,y};
}
export function poseFox(model,a,t,visibility=1,motion=foxMotion(a,t)){
  const {body,unit,neck,head,tail,ears,m}=model;
  const {cycle,gait,fast,air,pitch,roll,y}=motion;
  unit.position.set(a.x,a.y,a.z);
  unit.rotation.y=-a.dir;
  body.position.set(.03*gait*sin(cycle),y,0);
  body.rotation.set(pitch,0,roll,'YXZ');
  const idle=1-gait;
  const curious=(.5+.5*sin(t*.891))**6*idle;
  neck.rotation.set(-.062-.324*fast-.083*gait*sin(cycle*2)-.367*curious-.074*air,
    .153*idle*sin(t*.852)+2.12*roll,.037*cos(t*1.7));
  head.rotation.set(.025+.221*fast-.48*pitch+.062*gait*sin(cycle*2+.35)-.035*sin(t*1.3),
    .246*idle*sin(t*1.135)+roll,.174*curious-.64*roll);
  for(let i=0;i<2;i++){
    const s=i*2-1;
    const flick=(.5+.5*sin(t*2.7+i*1.11))**19;
    ears[i].rotation.set(.101+.731*fast+.108*sin(t*1.56+i)+.191*flick+.083*gait*cos(cycle*2),
      s*(-.301+.129*sin(t*4.76+i)),-s*(.237+.176*fast+.446*flick));
  }
  for(let i=0;i<tail.length;i++){
    const o=tail[i];
    const wave=sin(t*2.41-.447*i),whip=sin(cycle+.491-.55*i);
    o.rotation.set((i?-.145:.721)*(1-.692*fast)+.077*wave+.066*whip*gait+.047*air,
      (i?.071:.239)*cos(t*1.6-.41*i)+.039*i*roll+gait*.043*cos(cycle-.39*i),
      .02*wave);
  }
  for(const leg of model.legs)plant(leg,a,body,motion);
  m.uniforms.fade.value=visibility;
  m.uniforms.flash.value=.71*clamp((a.hurt||0)*6);
  unit.visible=visibility>.013;
}

