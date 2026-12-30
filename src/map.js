import {TAU,sin,cos,hypot,dist,max,min,clamp,noise,fbm,rand,abs,floor} from './math.js';
import {areaAt,edge,height,roadDist,routes,shrines,bells,altar,hermit,vanes,AX,PX,FX,lift,cage,sluice,cradle,vents,drops,inKiln,kilnEdge,above,peakEdge,starwell,homeward,summit,below,descent,ascent,emberFont,lanterns,realm} from './land.js';
import {WX,waystone,ford,windFires,stations,dispatch,windPaths,mills,windHeight,windEdge} from './windland.js';
const W=900,scale=6.13;
export const mx=x=>W*.5+x*scale,mz=z=>W*.5+(z+56)*scale;
let base,archiveBase;
function path(c,draw,stroke,fill,width=1){
  c.beginPath();draw();
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke();}
}
function star(c,x,y,size,fill){
  path(c,()=>{
    for(let i=0;i<16;i++){
      const a=i/16*TAU,r=(i%2?.319:i%4?.666:1)*size;
      c.lineTo(x+r*cos(a),y+r*sin(a));
    }
    c.closePath();
  },'#150f0b',fill,1.9);
}
function makeBase(){
  const cn=document.createElement('canvas');
  cn.width=W;cn.height=W;
  const c=cn.getContext('2d'),img=c.createImageData(W,W),r=rand(123);
  const relief=new Float32Array(W*W),margin=new Float32Array(W*W);
  for(let j=0;j<W;j+=2)for(let i=0;i<W;i+=2){
    let x=(i-W*.5)/scale,z=(j-W*.5)/scale-56;
    const h=height(x,z),d=edge(x,z);
    for(let n of [j*W+i,j*W+i+1,j*W+i+W,j*W+i+W+1]){
      relief[n]=h;margin[n]=d;
    }
  }
  for(let j=0;j<W;j++)for(let i=0;i<W;i++){
    const n=j*W+i,k=n*4,x=i/W-.5,y=j/W-.5;
    const d=margin[n],h=relief[n];
    const v=noise(i*.018,j*.018)*13+noise(i*.19,j*.19)*6+r(-8,8);
    const fall=1-.986*(x*x+y*y)**1.37;
    let a,b,f;
    if(d>0){
      const slope=(relief[n-W*3]-h)*21+(relief[n-3]-h)*29;
      const hatch=((i+floor(j*1.54)+floor(v*.11))%7===0)?26:0;
      const line=((h+.13)*1.31)%1<.136?15:0;
      const val=clamp(137+22*sin(h*.349)-.87*slope+v-line-(d<2.4?36+hatch:slope>5?hatch*.76:0),54,193);
      a=val*1.123;b=val*.96;f=val*.68;
    }else{
      const k=eased(d),line=((d+v*.013)%1.54)>-.122&&d>-6.2?23:0;
      a=29+v*.41+k*31+line;
      b=38+v*.45+k*28+line;
      f=38+v*.37+k*17+line*.89;
    }
    img.data[k]=a*fall;img.data[k+1]=b*fall;img.data[k+2]=f*fall;img.data[k+3]=255;
  }
  c.putImageData(img,0,0);
  c.save();
  c.lineCap='round';c.lineJoin='round';
  for(let j=0;j<25;j++)path(c,()=>{
    c.moveTo(j*40,0);c.lineTo(j*40,W);c.moveTo(0,j*40);c.lineTo(W,j*40);
  },'#e3d09c12');
  for(let road of routes){
    for(let [color,line] of [['#46331ec9',6],['#edd598cd',2.4]])path(c,()=>road.forEach(([x,z])=>c.lineTo(mx(x),mz(z))),color,null,line);
  }
  // Woodcuts on the slopes, kept clear of the walking trails.
  for(let i=0;i<387;i++){
    const x=r(-49,48),z=r(-67,5);
    if(edge(x,z)<2||roadDist(x,z)<3.2||noise(x*.16,z*.165)<-.172)continue;
    const a=mx(x),b=mz(z),d=r(6,16);
    path(c,()=>{
      c.moveTo(a,b);c.lineTo(a,b-d*.34);c.lineTo(a-d*.32,b-d*.28);c.lineTo(a,b-d);c.lineTo(a+d*.32,b-d*.28);c.lineTo(a,b-d*.34);
    },'#513c24ca','#5546297c',1.42);
  }
  c.strokeStyle='#4b361e';c.lineWidth=3.1;
  for(let [x,z,r0] of [[0,-105,17.4],[0,-105,14],[-37,-53,4.6],[36,-56,4.6]]){
    c.beginPath();c.arc(mx(x),mz(z),r0*scale,0,TAU);c.stroke();
  }
  for(let i of [-1,1]){
    c.strokeRect(mx(i*4.2),mz(-88),i*2,24*scale);
    c.strokeRect(mx(i*4.2)-9,mz(-65)-9,18,18);
  }
  const X=125,Y=129;
  path(c,()=>c.arc(X,Y,48,0,TAU),'#e1ba7ca8',null,1.862);
  path(c,()=>c.arc(X,Y,42,0,TAU),'#c9a9749b',null,1.22);
  star(c,X,Y,64,'#e1c38a');
  c.font='500 23px Cinzel';c.fillStyle='#ffdd9c';c.textAlign='center';c.fillText('N',X,Y-71);
  c.restore();
  return cn;
}
function eased(d){return Math.exp(d*.29);}
function label(c,text,x,y,size=23,align='center'){
  size*=c.canvas.getBoundingClientRect().width<460?1.24:1.12;
  c.textAlign=align;
  c.lineJoin='round';c.font='500 '+size+'px Garamond, serif';
  c.strokeStyle='#0f1111e6';c.lineWidth=5.28;c.strokeText(text,x,y);
  c.fillStyle='#ffebc5';c.fillText(text,x,y);
}
function token(c,o,icon,light='#f7db96',outline='#e3c484',sz=18){
  const {x,y}=chartPoint(realm(o.x),o);
  path(c,()=>c.arc(x,y,sz,0,TAU),outline,'#1a1d1b',2.32);
  if(icon==='bell'){
    path(c,()=>{c.moveTo(x-9,y+6);c.quadraticCurveTo(x-6,y+3,x-6,y-2);c.bezierCurveTo(x-6,y-13,x+6,y-13,x+6,y-2);c.quadraticCurveTo(x+6,y+3,x+9,y+6);c.closePath();},light,light,1.5);
    path(c,()=>c.arc(x,y+9,1.741,0,TAU),light,light,1);
  }else if(icon==='letter'){
    c.fillStyle=light;c.fillRect(x-12,y-8,24,16);
    path(c,()=>{c.moveTo(x-12,y-7);c.lineTo(x,y+3);c.lineTo(x+12,y-7);},'#311f10',null,2.4);
    path(c,()=>c.arc(x,y+3,3.54,0,TAU),null,'#a33111');
  }else if(icon==='rotor'){
    c.save();c.translate(x,y);
    for(let i=0;i<4;i++){
      c.rotate(TAU/4);
      path(c,()=>{c.moveTo(0,-1);c.lineTo(1,-13);c.lineTo(7,-10);c.lineTo(3,-2);c.closePath();},light,light,1.08);
    }
    path(c,()=>c.arc(0,0,3.54,0,TAU),'#ffeab1','#aa6626',1.33);
    c.restore();
  }else if(icon==='pin'){
    c.save();c.translate(x,y);
    path(c,()=>{c.moveTo(0,-16);c.lineTo(5,-5);c.lineTo(16,0);c.lineTo(5,5);
      c.lineTo(0,16);c.lineTo(-5,5);c.lineTo(-16,0);c.lineTo(-5,-5);c.closePath();},light,light,2.4);
    path(c,()=>c.arc(0,0,4.7,0,TAU),null,'#09373d');
    c.restore();
  }else if(icon==='portal'){
    path(c,()=>{c.moveTo(x,y-12);c.lineTo(x+7,y);c.lineTo(x,y+12);c.lineTo(x-7,y);c.closePath();},light,'#256877',2.4);
  }else if(icon==='shrine'){
    path(c,()=>{c.moveTo(x-2,y+9);c.quadraticCurveTo(x-11,y+4,x-2,y-6);c.lineTo(x-1,y-12);c.bezierCurveTo(x+1,y-7,x+7,y-4,x+7,y+1);c.quadraticCurveTo(x+7,y+7,x-2,y+9);},light,light,2);
  }else star(c,x,y,sz*.91,light);
}
function paintMarch(cn,g){
  if(!base)base=makeBase();
  const c=cn.getContext('2d');c.drawImage(base,0,0);
  const s=g.save;
  for(let o of bells){
    let done=s.bells.includes(o.id);
    token(c,o,'bell',done?'#a1c9bf':'#ffce5f',done?'#9acdc3':'#ffdb86',20);
    const rising=s.bells.includes(o.id);
    label(c,o.id==='east'?'Salt Cloister':'Cinderwood',mx(o.x),mz(o.z)+(rising?71:-32),25);
  }
  for(let o of shrines.slice(0,3)){
    const found=s.shrines.includes(o.id);
    token(c,o,'shrine',found?'#ffa342':'#a79c86',found?'#ffd282':'#92856d',17.42);
    if(o.id==='fork')label(c,o.name,mx(o.x),mz(o.z)-32,24);
    else label(c,o.name,mx(o.x)+29,mz(o.z)+9,24,'left');
  }
  label(c,'Choir of Silence',mx(0),mz(-103.61),24);
  label(c,g.open?'High Crossing':'Sealed bridge',mx(-7.8),mz(-69.8),22,'right');
  if(s.met||s.visited||hypot(g.p.x-descent.x,g.p.z-descent.z)<14){
    token(c,descent,'portal','#7de5fc','#9bd7d4',15);
    label(c,'Archive',mx(descent.x)-24,mz(descent.z)+26,21,'right');
  }
  if(s.bells.includes('west')){
    token(c,lift,'portal','#ffa859','#ffca78',16);
    label(c,'Sunless Kiln',mx(lift.x)-27,mz(lift.z)-21,22,'right');
  }
  if(s.bells.includes('east')){
    token(c,starwell,'portal','#a9fbfb','#afc6ff',16);
    label(c,'Rimewatch',mx(starwell.x)+24,mz(starwell.z)-23,23,'left');
  }
  if(s.courier||vanes.some(v=>s.loot.includes(v.id))){
    for(const [i,v] of vanes.entries())if(!s.loot.includes(v.id)){
      const color=i?'#77dcff':'#ff9672';
      token(c,v,'rotor',color,color,18);
    }
  }
  if(s.loot.includes('reins')||dist(g.p,waystone)<12){
    token(c,waystone,'portal','#8af0dd','#bfe9aa',15);
    label(c,'Windmere',mx(waystone.x)+23,mz(waystone.z)+8,22,'left');
  }
  if(s.met)token(c,hermit,'star','#e0e0d5','#e7d5ab',12);
}

const depthScale=9.68,ax=x=>W*.5+(x-AX)*depthScale,az=z=>W*.5+(z+36)*depthScale;
function makeArchiveBase(){
  const cn=document.createElement('canvas');cn.width=W;cn.height=W;
  const c=cn.getContext('2d'),img=c.createImageData(W,W),r=rand(682);
  for(let j=0;j<W;j++)for(let i=0;i<W;i++){
    const u=(i-W*.5)/depthScale,v=(j-W*.5)/depthScale;
    const d=edge(AX+u,v-36);
    const grain=r(-6,6)+17*noise(i*.043,j*.041)+13*noise(i*.014,j*.021);
    const tile=abs(v%2)<.09||abs(u%2)<.092?14:0;
    const frame=d>0&&d<.315||d<0&&d>-.5||d<-1&&d>-1.21;
    const k=4*(i+j*W);
    const x=frame?189:d>0?117+grain-tile:21+grain*.58+max(0,20+d*2.7)+(abs(d%1.7)<.127&&d>-7?19:0);
    const f=1-.00017*(u*u+v*v);
    img.data[k]=x*f;img.data[k+1]=(frame?167:x*1.12+9)*f;
    img.data[k+2]=(frame?113:x*1.18+13)*f;img.data[k+3]=255;
  }
  c.putImageData(img,0,0);
  for(let i=0;i<24;i++){
    path(c,()=>{c.moveTo(i*40,0);c.lineTo(i*40,W);c.moveTo(0,i*40);c.lineTo(W,i*40);},'#d8edff18');
  }
  for(let radius of [5,8,14.2,15.2]){
    path(c,()=>c.arc(ax(AX),az(-60),radius*depthScale,0,TAU),'#12222b78',null,2.4);
  }
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    const x=ax(AX+16.45*sin(a)),y=az(-60+16.45*cos(a));
    if(i>0)path(c,()=>c.arc(x,y,7,0,TAU),'#b89454','#1b2931',2);
  }
  for(let side of [-1,1])for(let [x,z] of [[7.65,3.8],[7.65,-4.27],[7.65,-12.3],[7.65,-30.45],[7.88,-17],[7.88,-26.91],[14.4,-17],[14.4,-26.91],[20.95,-17],[20.95,-26.91]]){
    path(c,()=>c.arc(ax(AX+side*x),az(z),6.87,0,TAU),'#af945d','#182a31',2);
  }
  path(c,()=>c.arc(117,129,46,0,TAU),'#d0b17076',null,2);
  star(c,117,129,58,'#e1c38a');
  c.font='500 23px Cinzel';c.fillStyle='#ffdd9c';c.textAlign='center';c.fillText('N',117,60);
  return cn;
}
function paintArchive(cn,g){
  if(!archiveBase)archiveBase=makeArchiveBase();
  const c=cn.getContext('2d'),s=g.save;
  c.drawImage(archiveBase,0,0);
  const x=ax(AX);
  label(c,'Glass Sanctuary',x,az(-60)+8,26);
  if(!s.loot.includes('ember'))token(c,emberFont,'star','#ff9843');
  if(!g.deepOpen){
    path(c,()=>{c.moveTo(x-45,az(-34.5));c.lineTo(x+45,az(-34.5));},'#ffa469',null,5.6);
    label(c,'Sealed',x-73,az(-36.4)+9,24,'right');
  }
  for(let o of lanterns){
    const lit=s.lamps.includes(o.id);
    token(c,o,'shrine',lit?'#83feff':'#f6da9a',lit?'#84e3e1':'#cfa876',20);
    label(c,o.name,ax(o.x),az(-31.47),22);
  }
  token(c,shrines[3],'shrine',s.shrines.includes('deep')?'#ff9b43':'#c7bab0');
  label(c,'Archive brazier',x+109,az(shrines[3].z)+7,24,'left');
  token(c,ascent,'portal','#7de5fc','#9bd7d4');
  label(c,'Valley',x-107,az(ascent.z)+3,24,'right');
}

const peakScale=8.05,sx=x=>450+(x-PX)*peakScale,szmap=z=>450+(z+42)*peakScale;
let peakMap;
function peakChart(){
  const cn=document.createElement('canvas');cn.width=W;cn.height=W;
  const c=cn.getContext('2d'),image=c.createImageData(W,W),r=rand(483);
  for(let j=0;j<W;j+=2)for(let i=0;i<W;i+=2){
    const x=(i-450)/peakScale,z=(j-450)/peakScale-42;
    const d=peakEdge(x+PX,z),grain=fbm(x*.248,z*.218)*.13+r(-.06,.06);
    const land=d>0,relief=land?(.51+.39*(1-Math.exp(-d*.36))):(.89+.41*Math.exp(d*.071));
    let value=relief+grain;
    if(abs(d)<.18)value=1.36;
    if(d<-.49&&Math.abs((d-.06)%1.3)<.142)value+=.173;
    const k=land?[119,165,181]:[18,38,53];
    for(const n of [0,1,W,W+1]){
      const l=(i+j*W+n)*4;
      for(let f=0;f<3;f++)image.data[l+f]=k[f]*value;
      image.data[l+3]=255;
    }
  }
  c.putImageData(image,0,0);
  c.save();c.translate(450,szmap(-75));c.lineWidth=1.62;c.strokeStyle='#1f4059a4';
  for(let j of [16,54,104,121,134]){c.beginPath();c.arc(0,0,j,0,TAU);c.stroke();}
  for(let k=0;k<32;k++){
    c.rotate(TAU/32);c.beginPath();c.moveTo(0,k%4===0?44:122);c.lineTo(0,134);c.stroke();
  }
  c.restore();
  c.strokeStyle='#82a3b43b';c.lineWidth=1.34;
  for(let i=0;i<48;i++){
    const x=r(20,880),z=r(25,878);
    if(abs(x-450)<223)continue;
    for(let n=0;n<3;n++){
      const u=x+r(-20,20),v=z+r(-18,20),h=r(21,51);
      c.beginPath();c.moveTo(u-h*.72,v);c.lineTo(u,v-h);c.lineTo(u+h*.72,v);c.stroke();
      c.beginPath();c.moveTo(u,v-h);c.lineTo(u-h*.32,v-h*.19);c.stroke();
    }
  }
  return cn;
}
function paintPeak(cn,g){
  const c=cn.getContext('2d'),s=g.save;
  if(!peakMap)peakMap=peakChart();
  c.drawImage(peakMap,0,0);
  label(c,'The Observatory',450,szmap(-83.5),27);
  if(!s.slain.includes('astral'))token(c,summit,'star','#e3ffff','#8ed8eb',19);
  for(const o of shrines.slice(4,6)){
    token(c,o,'shrine',s.shrines.includes(o.id)?'#ffab54':'#c7c0b9');
    label(c,o.name,sx(o.x)+63,szmap(o.z)+9,24,'left');
  }
  token(c,homeward,'portal','#8be7fa','#ade8ff');
  label(c,'Salt Cloister',397,szmap(homeward.z)+7,24,'right');
  label(c,'Moon Pass',280,szmap(-22),23,'right');label(c,'Sun Pass',624,szmap(-22),23,'left');
}

const fireScale=7.24,fx=x=>W*.5+(x-FX)*fireScale,fz=z=>W*.5+(z+49)*fireScale;
let foundry;
function makeFoundry(){
  const cn=document.createElement('canvas');cn.width=W;cn.height=W;
  const c=cn.getContext('2d'),img=c.createImageData(W,W),r=rand(6433);
  for(let j=0;j<W;j+=2)for(let i=0;i<W;i+=2){
    const u=(i-450)/fireScale,v=(j-450)/fireScale-49;
    const edge=kilnEdge(FX+u,v),frame=min(i,j,W-i,W-j);
    const d=.49+.47*clamp(frame*.008);
    const n=fbm(u*.28,v*.28),h=noise(u*.26+n,v*.18+n*.71);
    const l=abs(h)<.066?.88:.26*n+.15*h+.024;
    const block=abs(u%3.37)<.15||abs(v%2.25)<.12;
    const grain=r(-11,11)+33*n+(block?-24:0);
    const colors=edge>0?(edge<.46?[217,181,125]:[163+grain,131+grain,98+grain]):
      edge>-.57?[44,27,24]:[83+101*l,47+43*l,47+6*l];
    for(const n of [0,1,W,W+1]){
      const k=(j*W+i+n)*4;
      for(let f=0;f<3;f++)img.data[k+f]=colors[f]*d;
      img.data[k+3]=255;
    }
  }
  c.putImageData(img,0,0);
  for(let i=0;i<20;i++)path(c,()=>{
    c.moveTo(i*45,0);c.lineTo(i*45,900);c.moveTo(0,i*45);c.lineTo(900,i*45);
  },'#ffcfaa23');
  for(const [u,z,d] of [[0,-84.81,20],[0,-53.86,8.5],[0,-18.12,8.7],[-17.8,-19.6,5.6],[17.8,-19.6,5.6],[0,-1,8.8]]){
    const x=fx(FX+u),y=fz(z);
    for(const width of [.91,1])path(c,()=>c.arc(x,y,d*fireScale*width,0,TAU),'#4a2d21',null,2.1);
    c.save();c.translate(x,y);
    for(let i=0;i<18;i++){
      c.rotate(TAU/18);
      path(c,()=>{c.moveTo(d*fireScale*.935,0);c.lineTo(d*fireScale*1.08,0);},'#613a23',null,3.8);
    }
    c.restore();
  }
  for(const z of vents)path(c,()=>{
    c.moveTo(423,fz(z));c.lineTo(477,fz(z));
  },'#762d16',null,6);
  path(c,()=>c.arc(118,126,49,0,TAU),'#dfab71ad',null,2);
  star(c,118,126,60,'#ffce87');
  c.font='500 23px Cinzel';c.fillStyle='#ffdd9c';c.textAlign='center';c.fillText('N',118,61);
  return cn;
}
function paintKiln(cn,g){
  const c=cn.getContext('2d'),s=g.save;
  if(!foundry)foundry=makeFoundry();
  c.drawImage(foundry,0,0);
  const gold='#ffbe56';
  label(c,'Cradle of Brass',450,fz(-93),25);
  if(!s.slain.includes('avara'))token(c,cradle,'star','#ff8050',gold,22);
  for(const o of shrines.slice(6,8)){
    const right=o.id==='forge';
    token(c,o,'shrine',s.shrines.includes(o.id)?'#ffae50':'#bba181');
    label(c,o.name,fx(o.x)+(right?32:-32),fz(o.z)+9,24,right?'left':'right');
  }
  if(!s.sluice){
    c.fillStyle='#371f19e8';c.fillRect(419,fz(-45),62,126);
    for(let i=0;i<7;i++)path(c,()=>{
      const y=fz(-45)+9+i*18;c.moveTo(421,y-6);c.lineTo(479,y+6);
    },'#db926956',null,2);
  }
  label(c,s.sluice?'Firewalk':'Bridge lowered',505,fz(-37)+7,21,'left');
  token(c,sluice,'rotor',s.sluice?'#7fcdb7':'#ffc979');
  label(c,'Sluice',fx(sluice.x)+33,fz(sluice.z)+9,22,'left');
  label(c,'Bellows Hall',450,fz(-22.8),22);
  const vial=drops.find(o=>o.id==='temper');
  if(!s.loot.includes(vial.id))token(c,vial,'star','#ffd290');
  label(c,'Smithy',fx(vial.x)-31,fz(vial.z)+8,22,'right');
  token(c,cage,'portal','#ff965c','#ffc488',16);
  label(c,'Cinderwood',410,fz(cage.z)+9,22,'right');
}

const mereScale=2.383,wx=u=>450+u*mereScale,wz=z=>450+(z+122)*mereScale;
let windChart;
function makeWindChart(){
  const cn=document.createElement('canvas');cn.width=W;cn.height=W;
  const c=cn.getContext('2d'),img=c.createImageData(W,W),r=rand(8249);
  // Relief etching from the same world coordinates used by the riding mesh.
  const relief=new Float32Array(W*W),margin=new Float32Array(W*W);
  for(let j=0;j<W;j+=2)for(let i=0;i<W;i+=2){
    const x=WX+(i-450)/mereScale,z=(j-450)/mereScale-122;
    const h=windHeight(x,z),d=windEdge(x,z);
    for(let n of [j*W+i,j*W+i+1,j*W+i+W,j*W+i+W+1]){
      relief[n]=h;margin[n]=d;
    }
  }
  for(let j=0;j<W;j++)for(let i=0;i<W;i++){
    const n=j*W+i,k=n*4,x=i/W-.5,y=j/W-.5,h=relief[n];
    const u=(i-450)/mereScale,z=(j-450)/mereScale-122;
    const v=noise(i*.02,j*.016)*12+noise(i*.19,j*.19)*7+r(-9,9);
    const fall=1-.946*(x*x+y*y)**1.39;
    const d=min(margin[n],(h-4.836)*4+max(0,hypot(u+31,z+101)-28));
    let a,b,f;
    if(d>0){
      const slope=(relief[n-W*3]-h)*37+(relief[n-3]-h)*36;
      const hatch=((i+floor(j*1.54)+floor(v*.11))%7===0)?24:0;
      const line=((h+.13)*.56)%1<.118?16:0;
      const value=clamp(147+11*sin(h*.496)-.83*slope+v-line-(d<2.6?38+hatch:slope>5?hatch*.76:0),57,207);
      a=value*1.087;b=value*.963;f=value*.676;
    }else{
      const k=eased(d*.741),line=((d+v*.013)%2.74)>-.286&&d>-10.4?28:0;
      a=28+v*.39+k*39+line;
      b=60+v*.52+k*44+line;
      f=66+v*.58+k*23+line;
    }
    img.data[k]=a*fall;img.data[k+1]=b*fall;img.data[k+2]=f*fall;img.data[k+3]=255;
  }
  c.putImageData(img,0,0);c.save();c.lineCap='round';c.lineJoin='round';
  for(let j=0;j<20;j++)path(c,()=>{
    c.moveTo(j*50,0);c.lineTo(j*50,W);c.moveTo(0,j*50);c.lineTo(W,j*50);
  },'#f1dea217');
  for(const painter of [['#352619b6',6.26],['#fbe7a9c9',2.734]])for(const course of windPaths)
    path(c,()=>{for(const [x,z] of course)c.lineTo(wx(x),wz(z));},painter[0],null,painter[1]);
  // Engraved roofs, dark cypress stands and a compass rose.
  for(const [a,b,n] of [[-89,-66,12],[-59,-44,8],[91,-79,9],[-74,-166,7],[-34,-170,6],[9,-149,6],[32,-23,8],[105,-126,6],[2,-221,5],[64,-155,6],[-50,-230,6]]){
    for(let i=0;i<n;i++){
      const x=wx(a)+r(-23,23),y=wz(b)+r(-16,16);
      path(c,()=>{c.moveTo(x-3,y);c.lineTo(x,y-r(8,16));c.lineTo(x+3,y);c.closePath();},'#2c2823a8','#3a442ba3',1.31);
    }
  }
  for(const [u,z] of mills){
    const x=wx(u),y=wz(z);
    path(c,()=>{c.moveTo(x-5,y+7);c.lineTo(x-2,y-5);c.lineTo(x+2,y-5);c.lineTo(x+5,y+7);c.closePath();},'#3b2b1f','#654327',2);
    path(c,()=>{for(const i of [-1,1]){c.moveTo(x+9*i,y-13);c.lineTo(x-9*i,y+4);}},'#493225',null,3.3);
  }
  for(let i of [-1,1])for(let j of [-1,1]){
    const x=wx(-18+18*i),y=wz(-248+16*j);
    path(c,()=>{c.moveTo(x,y);c.lineTo(wx(-18-18*i),y);c.lineTo(wx(-18-18*i),wz(-248-16*j));},'#382a21a3',null,4);
    path(c,()=>c.arc(x,y,7,0,TAU),'#2d241d','#956032',2.42);
  }
  path(c,()=>c.arc(115,119,51,0,TAU),'#e9c48399',null,2);
  star(c,115,119,61,'#ffe7ac');
  c.font='500 23px Cinzel';c.fillStyle='#ffdd9c';c.textAlign='center';c.fillText('N',115,54);
  c.restore();return cn;
}
function paintMere(cn,g){
  const c=cn.getContext('2d'),s=g.save;
  windChart??=makeWindChart();c.drawImage(windChart,0,0);
  for(const o of stations){
    const done=s.loot.includes(o.id);
    token(c,o,'letter',done?'#71bdb7':'#ffce65',done?'#71bdb7':'#ffdb98',21);
    label(c,o.name,wx(o.x-WX),wz(o.z)+(o.id==='mill'?55:-34),24);
  }
  for(const o of windFires){
    const lit=s.shrines.includes(o.id),last=o.id==='mantlet';
    token(c,o,'shrine',lit?'#ffa342':'#baa991',lit?'#ffd282':'#92856d',17.42);
    label(c,o.name,wx(o.x-WX)+(last?-30:31),wz(o.z)+(o.id==='village'?29:9),22,last?'right':'left');
  }
  label(c,'Mirror Pool',wx(-31),wz(-101)+6,21);
  label(c,'Amber Fields',wx(-30),wz(-43),21);
  label(c,'Siv',wx(-13),wz(-8)-11,23,'right');
  label(c,'Fox gate',wx(0),wz(ford.z)+55,22);
  if(!s.loot.includes('delivered'))token(c,dispatch,'star','#e3ffff','#9fd8cb',11);
  token(c,ford,'portal','#d4fff8','#96e2dc',14);
}

export const charts={
  march:{name:'The March',short:'March',cx:0,cz:-56,k:scale,paint:paintMarch},
  vault:{name:'Drowned Archive',short:'Archive',cx:AX,cz:-36,k:depthScale,paint:paintArchive},
  rime:{name:'Rimewatch',short:'Rimewatch',cx:PX,cz:-42,k:peakScale,paint:paintPeak},
  kiln:{name:'Sunless Kiln',short:'Kiln',cx:FX,cz:-49,k:fireScale,paint:paintKiln},
  mere:{name:'Windmere',short:'Windmere',cx:WX,cz:-122,k:mereScale,paint:paintMere}
};
export function regions(g){
  return Object.keys(charts).filter(key=>key==='march'||key===realm(g.p.x)||
    (key==='mere'?g.save.loot.includes('reins'):key==='rime'?g.save.bells.includes('east'):key==='kiln'?g.save.bells.includes('west'):g.save.visited));
}
// Coordinates are in the same 900-unit reference frame at every screen size.
// This allows an exact round trip for pointer, keyboard, and controller pins.
export function chartPoint(zone,{x,z}){
  const {cx,cz,k}=charts[zone];
  return {x:W*.5+(x-cx)*k,y:W*.5+(z-cz)*k};
}
export function chartWorld(zone,{x,y}){
  const {cx,cz,k}=charts[zone];
  return {x:cx+(x-W*.5)/k,z:cz+(y-W*.5)/k};
}
export function mapMark(g,zone,at){
  const target=chartWorld(zone,at);
  if(g.pin&&dist(g.pin,target)*charts[zone].k<23)g.pin=null;
  else if(edge(target.x,target.z)>0)g.pin=target;
  else return false;
  return true;
}
export class Atlas{
  constructor(el,g,zone,layout){
    this.g=g;this.zone=zone;this.el=el;this.layout=layout;
    this.caption=el.querySelector('#pin-info');this.clear=el.querySelector('[data-do="unpin"]');
    this.aim=el.querySelector('.map-aim');
    const cn=this.cn=el.querySelector('#atlas');
    const {cx,cz}=charts[zone];
    const start=this.local(g.pin)?g.pin:this.local(g.p)?g.p:{x:cx,z:cz};
    this.at=chartPoint(zone,start);
    cn.addEventListener('blur',()=>this.hide());
    cn.addEventListener('click',e=>{
      if(!e.detail){this.place();return;}
      const rect=cn.getBoundingClientRect();
      this.at={x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*W/rect.height};
      this.hide();this.place();
    });
    this.draw();
  }
  local(o){return !!o&&realm(o.x)===this.zone;}
  note(){
    const pin=this.g.pin;
    this.clear.hidden=!pin;
    this.caption.className=pin?'marked':'';
    if(pin){
      const meters=Math.round(dist(pin,this.g.p));
      this.caption.textContent=realm(this.g.p.x)===realm(pin.x)?areaAt(pin.x,pin.z)+'  ·  '+meters+' m':
        'Pinned in '+({march:'the March',vault:'the Archive',rime:'Rimewatch',kiln:'the Kiln',mere:'Windmere'})[realm(pin.x)];
    }else{
      this.caption.textContent=this.layout==='pad'?'Left stick to aim  ·  A to pin':this.layout==='touch'?'Tap land to mark a destination':'Click to pin  ·  Or use WASD and Enter';
    }
  }
  draw(){
    const {cn,g,zone}=this;
    charts[zone].paint(cn,g);
    const c=cn.getContext('2d');
    if(this.local(g.save.drop))token(c,g.save.drop,'pin','#ffac54','#ff964c',22);
    if(this.local(g.pin)){
      const {x,y}=chartPoint(zone,g.pin);
      c.save();c.shadowColor='#75edf1';c.shadowBlur=15;
      path(c,()=>c.arc(x,y,27,0,TAU),'#8bf7ff',null,2.8);
      c.restore();
      token(c,g.pin,'pin','#87fbff','#9be6fc',21);
    }
    if(this.local(g.p)){
      const {x,y}=chartPoint(zone,g.p);
      c.save();c.translate(x,y);c.rotate(g.p.dir);
      path(c,()=>{c.moveTo(0,-19);c.lineTo(13,14);c.lineTo(0,8);c.lineTo(-13,14);c.closePath();},'#153435','#baffff',3.4);
      c.restore();
    }
    c.strokeStyle='#efcf8e87';c.lineWidth=2;c.strokeRect(9,9,882,882);
    c.strokeStyle='#efcf8e46';c.lineWidth=1.5;c.strokeRect(14,14,872,872);
    this.note();
  }
  place(){
    if(mapMark(this.g,this.zone,this.at)){
      this.g.sound('click');this.draw();
    }else{
      this.caption.textContent='Choose a spot on solid ground.';
      this.g.sound('denied');
    }
  }
  remove(){
    this.g.pin=null;this.draw();this.cn.focus({preventScroll:true});
  }
  hide(){this.aim.hidden=true;this.note();}
  move(x,y){
    if(document.activeElement!==this.cn){
      this.cn.focus({preventScroll:true});this.cn.scrollIntoView({block:'nearest'});
    }
    const a=this.at;
    a.x=clamp(a.x+x,22,W-22);a.y=clamp(a.y+y,22,W-22);
    this.aim.style.left=(100*a.x/W)+'%';this.aim.style.top=(100*a.y/W)+'%';
    this.aim.hidden=false;
    const dest=chartWorld(this.zone,a);
    const ok=edge(dest.x,dest.z)>0;
    this.aim.classList.toggle('outside',!ok);
    this.caption.className='';
    this.caption.textContent=!ok?'Beyond the path':areaAt(dest.x,dest.z)+'  ·  '+
      (this.layout==='pad'?'A':'Enter')+(this.g.pin&&dist(this.g.pin,dest)*charts[this.zone].k<23?' to clear':' to pin');
  }
}

