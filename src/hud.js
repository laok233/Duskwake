import * as T from 'three';
import {PI,TAU,sin,cos,min,max,hypot,abs,clamp,smooth,mix,wrap,face,dist} from './math.js';
import {stations,dispatch,waystone,letterCount} from './windland.js';
import {bells,gate,altar,keeper,shrines,blocked,areaAt,lanterns,emberFont,portcullis,bearingTarget,starwell,summit,lift,sluice,cradle,FX,PX} from './land.js';
import {movementKeys,showKey} from './bindings.js';
import {ARTS} from './techniques.js';
import {WEAPONS,SPELLS,isBoss,elapsed} from './rules.js';
export const $=s=>document.querySelector(s);
const V=new T.Vector3();
const compassLabels=['N','NE','E','SE','S','SW','W','NW'];
const smallPlate='<div class="meter"><div class="trail"></div><div class="fill"></div></div><div class="poise"></div>';
const number=x=>Math.ceil(x).toLocaleString('en-US');
const key=(id,label=id)=>'<kbd>'+label+'</kbd>';
export const MB=(n)=>'<kbd class="mb'+n+'"><i></i></kbd>';
const initialHint=keys=>'<div><span class="keys">'+movementKeys(keys).map(k=>key(k)).join('')+'</span> Move</div><i></i><div><span class="mouseIcon"></span> Drag to look</div><i></i><div>'+key(showKey(keys,'Space'))+' Roll</div>';
const controllerHint='<div><kbd>LS</kbd> Move</div><i></i><div><kbd>RS</kbd> Look</div><i></i><div><kbd>B</kbd> Roll</div>';
function put(el,html){
  if(el.__content!==html){el.innerHTML=html;el.__content=html;}
}
function txt(el,str){
  if(el.textContent!==str)el.textContent=str;
}
function setMeter(el,value,cap,reset=false,show=false){
  const n=clamp(value/cap);
  if(!el.f){el.f=el.querySelector('.fill');el.back=el.querySelector('.trail');}
  const css='scaleX('+n.toFixed(5)+')';
  if(el.value!==css){
    el.f.style.transform=css;
    if(reset||n>=el.last)el.back.style.transition='none';
    else el.back.style.transition='';
    el.back.style.transform=css;
    el.last=n;el.value=css;
  }
  if(show&&el.querySelector('span'))txt(el.querySelector('span'),number(value)+' / '+cap);
  else if(el.querySelector('span'))txt(el.querySelector('span'),'');
}
function place(el,x,y,z,camera){
  V.set(x,y,z).project(camera);
  if(V.z>1||V.z<0||abs(V.x)>1.09||abs(V.y)>1.12){
    el.hidden=true;return;
  }
  el.hidden=false;
  el.style.left=(50+50*V.x)+'%';el.style.top=(50-50*V.y)+'%';
}
function compass(canvas,yaw,g){
  const c=canvas.getContext('2d'),mid=450,y=66;
  const xpp=385;
  c.clearRect(0,0,canvas.width,canvas.height);
  c.save();
  c.shadowBlur=4;c.shadowColor='#201709';c.shadowOffsetY=1;
  c.textAlign='center';c.lineWidth=2;
  const grd=c.createLinearGradient(0,0,900,0);
  grd.addColorStop(0,'#ffecbe00');grd.addColorStop(.26,'#e2cb92cc');grd.addColorStop(.5,'#fff2cafa');grd.addColorStop(.74,'#e2cb92cc');grd.addColorStop(1,'#ffecbe00');
  c.strokeStyle=grd;c.fillStyle=grd;
  c.beginPath();c.moveTo(0,y);c.lineTo(900,y);c.stroke();
  for(let i=0;i<64;i++){
    const a=wrap(i*TAU/64-yaw),x=mid+a*xpp;
    if(x<-10||x>910)continue;
    const h=(i%8===0?17:i%4===0?12:6);
    c.beginPath();c.moveTo(x,y);c.lineTo(x,y-h);c.stroke();
    if(i%8===0){
      c.font='500 '+(i%16===0?37:26)+'px Cinzel, serif';
      c.fillText(compassLabels[i/8],x,40);
    }
  }
  c.fillStyle='#ffedb6';c.strokeStyle='#ffedb6';
  c.beginPath();c.moveTo(mid-7,y+6);c.lineTo(mid,y+15);c.lineTo(mid+7,y+6);c.fill();
  const markers=[];
  if(g.underground){
    if(!g.deepOpen)for(let o of lanterns){if(!g.save.lamps.includes(o.id))markers.push({at:o,id:'pin'});}
    if(g.deepOpen&&!g.battle&&!g.save.loot.includes('ember'))markers.push({at:g.p.z>-34?portcullis:emberFont,id:'pin'});
  }
  if(g.alpine&&!g.battle&&!g.save.slain.includes('astral')){
    if(g.p.z>-12)for(let s of [-1,1])markers.push({at:{x:PX+s*13,z:-21},id:'pin'});
    else markers.push({at:g.p.z>-42?shrines[5]:summit,id:'pin'});
  }
  if(g.kiln&&!g.battle&&!g.save.slain.includes('avara')){
    const next=!g.save.sluice?sluice:g.p.z>-26?{x:FX,z:-28}:g.p.z>-49?shrines[7]:cradle;
    markers.push({at:next,id:'goal'});
  }
  if(g.mere&&!g.save.loot.includes('delivered')){
    const count=letterCount(g.save);
    if(count===3||!g.save.loot.includes('post')&&dist(g.p,dispatch)<22)
      markers.push({at:dispatch,id:'goal'});
    if(count<3)for(const o of stations)if(!g.save.loot.includes(o.id))markers.push({at:o,id:g.save.slain.includes(o.warden)?'pin':'goal'});
  }
  if(g.valley&&g.save.loot.includes('reins')&&!g.save.loot.includes('post')&&dist(g.p,waystone)<23)markers.push({at:waystone,id:'pin'});
  if(g.valley&&g.save.bells.includes('west')&&!g.save.slain.includes('avara')&&dist(g.p,lift)<20)markers.push({at:lift,id:'bell'});
  if(g.valley&&g.save.bells.includes('east')&&!g.save.slain.includes('astral')&&dist(g.p,starwell)<21)markers.push({at:starwell,id:'pin'});
  if(g.valley&&!g.open)for(const o of bells){if(!g.save.bells.includes(o.id))markers.push({at:o,id:'bell'});}
  if(g.valley&&g.open&&!g.save.won&&!g.battle){
    const target=g.save.slain.includes('keeper')?altar:g.p.z>-65?gate:keeper;
    markers.push({id:'goal',at:target});
  }
  for(let {at,id} of markers){
    const a=wrap(face(g.p,at)-yaw),x=mid+a*xpp;
    if(x<22||x>878)continue;
    c.save();c.translate(x,y+21);
    c.fillStyle=id==='pin'?'#86e5e8':id==='amber'?'#ffa543':'#ffe6a4';c.strokeStyle=c.fillStyle;
    c.lineWidth=2.7;
    c.beginPath();c.moveTo(0,-18);c.lineTo(13,0);c.lineTo(0,18);c.lineTo(-13,0);c.closePath();c.stroke();
    c.beginPath();c.moveTo(0,-9);c.lineTo(6,0);c.lineTo(0,9);c.lineTo(-6,0);c.fill();c.restore();
  }
  // Square the diamond out into a wide star for a placed marker. Both kinds
  // of recovery route point at the local portal until the last leg.
  let previous=null;
  for(const [point,color] of [[g.pin,'#8efaff'],[g.save.drop,'#ffb25d']]){
    if(!point||g.duel)continue;
    const at=bearingTarget(g.p,point),angle=wrap(face(g.p,at)-yaw);
    const raw=mid+angle*xpp,x=clamp(raw,26,874);
    const over=previous!==null&&abs(x-previous)<39;
    c.save();c.translate(x,over?y-24:y+20);
    c.strokeStyle='#132323';c.fillStyle=color;c.lineJoin='round';c.lineWidth=4;
    c.beginPath();
    if(x!==raw){
      const f=angle<0?-1:1;
      c.moveTo(-14*f,-17);c.lineTo(17*f,0);c.lineTo(-14*f,17);c.lineTo(-4*f,0);
    }else{
      for(let j=0;j<8;j++){
        const d=j%2?9:22;
        c.lineTo(cos(j*PI/4)*d,sin(j*PI/4)*d);
      }
    }
    c.closePath();c.stroke();c.fill();
    c.restore();
    if(previous===null){
      const meters=Math.round(dist(g.p,at));
      const info=meters+' m'+(point===at?'':' · Passage');
      c.font='500 33px Garamond, serif';
      const w=c.measureText(info).width/2+6,cx=clamp(x,w,900-w);
      c.fillStyle=color;c.strokeStyle='#0c1919bf';c.lineWidth=4.5;
      c.strokeText(info,cx,140);c.fillText(info,cx,140);
    }
    previous=x;
  }
  c.restore();
}
export class Hud{
  constructor(game,settings){
    this.g=game;this.settings=settings;this.t=0;
    this.host=$('#hud');
    this.els=Object.fromEntries([...this.host.querySelectorAll('[id]')].map(e=>[e.id,e]));
    this.meters=[this.els.hp,this.els.fp,this.els.st];
    this.names={};this.hitnums=[];this.nodes={};
    this.marker=document.createElement('div');this.marker.className='reticle';this.marker.hidden=true;
    this.els.nameplates.append(this.marker);
    this.initial=true;this.localTime=0;this.lastFlasks=NaN;
    this.showArea(game.area,Infinity);
    this.host.hidden=false;
  }
  showArea(name,duration=3){
    txt(this.els.area.firstElementChild,name);this.areaTo=this.t+duration;
  }
  event(e){
    const els=this.els;
    switch(e.type){
      case 'screen':this.drawAt=0;break;
      case 'area':this.showArea(e.area);break;
      case 'alert':
        if(!this.g.battle)this.areaTo=0;break;
      case 'damage':{
        let text=document.createElement('span');text.className='hitnum'+(e.critical?' heavy':'');
        text.textContent=e.damage;els.nameplates.append(text);
        this.hitnums.push({el:text,t:this.t,at:e.a,off:(Math.random()-.5)*.51});break;
      }
      case 'notice':put(els.notice,'<strong>'+e.text+'</strong><small>'+e.detail+'</small>');this.noticeTo=this.t+e.duration;break;
      case 'banner':els.banner.classList.toggle('compact',e.title.startsWith('The Bell of')||e.title==='Guardian fallen');put(els.banner,'<strong>'+e.title+'</strong>'+e.subtitle);this.bannerTo=this.t+e.duration;this.areaTo=0;break;
      case 'earn':txt(els.amber.querySelector('em'),'+'+e.amount);this.earnTo=this.t+2.01;break;
      case 'flash':{
        this.flashStart=this.t;this.flashStrength=e.scale;
        this.red=e.color==='red';this.blue=e.color==='blue';break;
      }
      case 'passage':case 'respawn':
        this.areaTo=0;this.hintTo=0;this.earnTo=0;
        this.noticeTo=0;this.bannerTo=0;
        this.hitnums.forEach(h=>h.el.remove());this.hitnums.length=0;
        break;
      case 'death':put(els.death,'<strong>Fallen</strong>'+(this.g.save.drop?'Your amber awaits recovery.':'The flame calls you back.'));break;
      case 'hint':this.hint=e.text;this.hintTo=this.t+4.18;break;
      case 'low':els[e.resource].classList.remove('warn');void els[e.resource].offsetWidth;els[e.resource].classList.add('warn');break;
    }
  }
  update(camera,yaw,dt,mode='mouse'){
    const g=this.g,p=g.p,s=g.save,el=this.els;
    this.t+=dt;
    const time=this.t;
    const touch=mode==='touch',pad=mode==='pad';
    if(this.hidden){this.host.classList.add('hidden');return;}
    this.host.classList.remove('hidden');
    const fighting=g.combat;
    this.host.classList.toggle('encounter',fighting||p.action?.kind==='ring');
    this.host.classList.toggle("bossfight",g.battle);
    this.host.classList.toggle('ending',p.action?.bell==='last');
    if(this.initial&&(g.hasMoved||g.started||g.battle)){
      this.areaTo=min(this.areaTo,time+1.23);this.guideTo=time+2.83;this.initial=false;
    }
    const hints=this.settings.hints;
    const hudStats=this.settings.numbers;
    setMeter(el.hp,p.hp,p.maxHp,p.dead,hudStats);setMeter(el.st,p.st,p.maxSt,false,hudStats);setMeter(el.fp,p.fp,p.maxFp,false,hudStats);
    el.ward.hidden=!p.ward||p.dead;
    if(p.ward){
      txt(el.ward,'Ward  '+number(p.ward)+'s');
      el.ward.classList.toggle('waning',p.ward<=3);
    }
    el.plumes.hidden=!g.bird||p.dead;
    if(g.bird){
      const n=g.bird.strike&&!g.bird.strike.hit?3:g.bird.charge;
      if(this.lastCharge!==n){
        [...el.plumes.children].forEach((e,i)=>e.classList.toggle('lit',i<n));
        el.plumes.setAttribute('aria-label','Tallow · '+n+' of 3 hits');
        this.lastCharge=n;
      }
    }
    txt(el.flasks,String(p.flasks));
    const weapon=WEAPONS[p.weapon],art=ARTS[p.weapon];
    const sword=el.slots.querySelector('.sword');
    const wind=p.action?.draw||0;
    if(wind||this.winding){
      const frac=p.action?.triggered?0:wind;
      sword.style.setProperty('--draw',frac);
      sword.classList.toggle('winding',frac>0);
      this.winding=frac>0;
    }
    const bindings=this.settings.bindings,changed=this.mapping!==bindings;
    const rideKey=pad?'LB + A':showKey(bindings,'KeyZ');
    el.ride.hidden=p.dead||!g.ridingAllowed||!s.loot.includes('reins');
    if(!el.ride.hidden){
      const rides=p.riding?'Dismount':p.rideWait>0?'Bracken is recovering':'Call Bracken';
      el.ride.dataset.state=p.riding?'riding':p.rideWait>0?'waiting':'ready';
      el.ride.title=rides+(touch?'':' ['+rideKey+']');
      el.ride.setAttribute('aria-label',rides);
      txt(el.ride.querySelector('kbd'),p.rideWait>0?Math.ceil(p.rideWait)+'s':rideKey);
    }
    if(changed){
      this.mapping=bindings;this.initialHint=initialHint(bindings);
      el.slots.querySelector('.heal').title='Ruby draught ['+showKey(bindings,'KeyR')+']';
    }
    if(this.gear!==p.weapon||this.lastMode!==mode||changed){
      this.gear=p.weapon;
      sword.dataset.gear=p.weapon;
      sword.dataset.do=touch?'technique':'light';
      const desc=art.name+' · '+art.fp+' focus · '+art.st+' stamina';
      sword.title=touch?desc:weapon.name+' · Light attack [Left click / '+showKey(bindings,'KeyJ')+']';
      sword.setAttribute('aria-label',touch?'Weapon technique '+desc:'Light attack');
      txt(el.technique.querySelector('span'),art.name);
      txt(el.technique.querySelector('kbd'),pad?'LB + Y':showKey(bindings,'KeyT'));
      el.technique.title=desc+'. '+art.description;
      for(let [i,k] of [...el.slots.querySelectorAll('kbd')].entries()){
        k.className=!pad&&i===0?'mb1':'';
        k.innerHTML=pad?['RB','Y','X'][i]:['<i></i>',showKey(bindings,'KeyC'),showKey(bindings,'KeyR')][i];
      }
    }
    const exhausted=p.fp<art.fp||p.st<art.st;
    el.technique.hidden=touch||(!fighting&&!g.started)||!hints&&!fighting;
    el.technique.classList.toggle('empty',exhausted);
    el.technique.classList.toggle('striking',!!p.action?.tech);
    sword.classList.toggle('empty',touch&&exhausted);
    el.slots.querySelector('.heal').classList.toggle('empty',p.flasks<1);
    const spell=el.slots.querySelector('.spell');
    if(spell.dataset.spell!==s.spell||changed){
      spell.dataset.spell=s.spell;
      spell.title=SPELLS[s.spell].name+' ['+showKey(bindings,'KeyC')+']';
      spell.setAttribute('aria-label','Cast '+SPELLS[s.spell].name.toLowerCase());
    }
    const warded=p.ward>0&&s.spell==='mantle';
    spell.classList.toggle('warded',warded);
    spell.classList.toggle('empty',!warded&&(p.fp<SPELLS[s.spell].cost||p.st<12));
    el.slots.querySelectorAll('.slot').forEach((e,i)=>e.classList.toggle('selected',p.action?.kind==='heal'?i===2:p.action?.kind==='cast'?i===1:i===0));
    const leg=g.duel?.vigil?g.duel.round:0;
    if(this.trial!==!!g.duel||this.leg!==leg){
      this.trial=!!g.duel;this.leg=leg;
      el.amber.querySelector('span').dataset.event=leg?'Vigil '+leg+'/4':'Rematch';
      el.amber.classList.toggle('rematch',this.trial);
      el.amber.title=leg?'The Long Vigil · Total combat time':this.trial?'Rematch time':'Amber · Spend at a brazier';
    }
    txt(el.amber.querySelector('span'),g.duel?elapsed(g.duel.offset+Math.round(g.duel.time*1000)).slice(0,-1):number(s.amber));
    el.amber.querySelector('em').style.opacity=clamp((this.earnTo-time)*3)||0;
    const b=g.boss;
    if(g.battle&&b&&!b.dead){
      el.boss.style.display='block';txt(el.boss.querySelector('span'),b.name);txt(el.boss.querySelector('i'),b.phase===2?'II':'I');
      setMeter(el.boss.querySelector('.meter'),b.hp,b.maxHp);
    }else el.boss.style.display='none';
    el.area.style.opacity=this.areaTo>time&&!fighting&&!p.dead?1:0;
    const showGuide=(this.initial||this.guideTo>time)&&!fighting&&!g.prompt&&!p.dead;
    put(el.guidance,hints&&showGuide&&!touch?(pad?controllerHint:this.initialHint):'');
    const action=g.prompt;
    let hint=hints&&this.hintTo>time&&!p.dead?this.hint:'';
    if(hint&&hint.startsWith('Lock on')){
      if(g.lock)hint=touch?'Tap the sword to strike. Hold the shield to guard.':pad?'RB  ·  Strike     /     LB  ·  Guard':'Left click to strike   ·   Hold right click to guard';
      else hint=touch?'Tap the target to lock on':pad?'Lock on with the right stick button':showKey(bindings,'KeyQ')+'  ·  Lock on to keep your opponent in view.';
    }
    if(hint==='Bracken')hint=touch?'Fox button  ·  Call or dismount':rideKey+'  ·  Call or dismount     /     '+(pad?'Left stick press':showKey(bindings,'ShiftLeft'))+'  ·  Gallop';
    if(hint&&hint.startsWith('Use a ruby')&&!touch)hint=(pad?'X':showKey(bindings,'KeyR'))+'  ·  '+hint;
    if(hint&&hint.startsWith('Rest at a brazier')&&!touch&&!pad)hint+='  ['+showKey(bindings,'KeyE')+']';
    if(action&&p.action?.kind!=='roll'&&(!fighting||['loot','vane','recover','bell','passage'].includes(action.kind))){
      put(el.interact,'<button data-do="use">'+(touch?'':key(pad?'A':showKey(bindings,'KeyE')))+action.label+'</button>'+(action.detail?'<small>'+action.detail+'</small>':''));
    }else put(el.interact,'');
    if(p.counter>0&&!p.dead){
      put(el.counter,'<div>'+(pad?key('RB'):touch?'':MB(1))+'Counterattack</div>');
    }else put(el.counter,'');
    put(el.hint,!el.interact.innerHTML&&!p.counter&&!showGuide&&!(this.bannerTo>time)?hint:'');
    for(let id of ['notice','banner']){
      const delta=this[id+'To']-time;
      el[id].style.opacity=p.dead?0:clamp(delta*2.7)||0;
      if(delta<-.2)put(el[id],'');
    }
    let flash=(this.flashStrength||0)*clamp(1-(time-(this.flashStart??-1))/.53);
    const low=p.hp/p.maxHp<.24&&!p.dead?(.221+.09*sin(time*4.77)):0;
    const red=this.red||low>0;
    el.blush.style.background='radial-gradient(ellipse,transparent 37%,'+(red?'#8f1709':this.blue?'#8ce9ff':'#ffe9ac')+' 100%)';
    el.blush.style.opacity=String(max(flash,low));
    el.death.style.opacity=!g.duel&&p.dead&&p.deathT>.26&&p.deathT<2.86?1:0;
    this.plates(camera);
    if(this.previousYaw===undefined||abs(yaw-this.previousYaw)>.0005||time>=this.drawAt){
      compass(el.compass,yaw,g);this.previousYaw=yaw;this.drawAt=time+.25;
    }
    if(this.lastMode!==mode){this.host.dataset.mode=mode;this.lastMode=mode;}
  }
  plates(camera){
    const g=this.g;
    this.marker.hidden=true;
    for(const a of g.foes){
      const lock=g.lock===a.id;
      let el=this.names[a.id];
      const d=dist(g.p,a);
      const visible=(lock||a.highlight>0||a.alert&&d<8.24)&&!a.dead&&!g.p.dead&&!a.returning&&d<25;
      if(!visible){if(el)el.hidden=true;continue;}
      if(lock)place(this.marker,a.x,a.y+(a.type==='drake'?2.72:a.type==='boss'?2.17:a.type==='hart'?2.47:a.type==='owl'?2.06:1.266),a.z,camera);
      if(isBoss(a))continue;
      if(!el){
        el=document.createElement('div');el.className='nameplate';
        el.innerHTML='<span class="name">'+a.name+'</span>'+smallPlate;
        this.names[a.id]=el;this.els.nameplates.append(el);
      }
      place(el,a.x,a.y+(a.unique?2.97:2.31),a.z,camera);
      setMeter(el.querySelector('.meter'),a.hp,a.maxHp);
      el.querySelector('.poise').style.transform='scaleX('+clamp(a.poise/a.maxPoise)+')';
      el.querySelector('.name').style.opacity=lock||a.unique?1:0;
      el.style.opacity=clamp((24-d)*.27);
    }
    this.hitnums=this.hitnums.filter(n=>{
      let t=this.t-n.t;
      if(t>.92){n.el.remove();return false;}
      let a=n.at;
      place(n.el,a.x+n.off,a.y+(a.type==='drake'?3.44:a.type==='boss'?3.1:a.type==='hart'||a.type==='owl'?3.25:2.19)+t*1.27,a.z,camera);
      n.el.style.opacity=clamp((.9-t)*2.8);
      return true;
    });
  }
}
