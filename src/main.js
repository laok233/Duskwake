import {Renderer,preload,asset,U} from './render.js';
import {Scenery} from './geometry.js';
import {terrain,ridge} from './terrain.js';
import {makeFox,poseFox,foxMotion} from './fox.js';
import {height,areaAt,blocks,hermit,hitch} from './land.js';
import {makeActor,poseActor} from './rig.js';
import {makeKnight} from './armour.js';
import {dispatch} from './windland.js';
import {createWindmere} from './windmere.js';
import {createKiln} from './kiln.js';
import {createRime} from './rime.js';
import {archive} from './archive.js';
import {architecture} from './architecture.js';
import {grow} from './botany.js';
import {installIcons} from './icons.js';
import {Game} from './game.js';
import {courierScene} from './falcon.js';
import {Hud,$} from './hud.js';
import {AudioEngine} from './audio.js';
import {Menu} from './menu.js';
import {Orbit} from './camera.js';
import {Input} from './input.js';
import {defaultKeys,normalizeKeys} from './bindings.js';
import {prepareDetail,setDetail,setActorDetail,cull,warmDetail} from './detail.js';
import {Effects} from './effects.js';
import {rand,dist,min,max,clamp,sin,cos} from './math.js';
import {SAVE_ID,readSave,objective} from './rules.js';

const OPTIONS='duskwake-options-1';
const defaults={bindings:defaultKeys(),quality:'auto',music:61,effects:79,mute:false,sensitivity:49,shake:!matchMedia('(prefers-reduced-motion: reduce)').matches,invert:false,difficulty:'standard',hints:true,numbers:false,touch:false};

function settings(){
  const o={...defaults};
  try{
    const v=JSON.parse(localStorage.getItem(OPTIONS)||'{}');
    for(let k in o)if(typeof o[k]===typeof v[k])o[k]=v[k];
  }catch{}
  o.bindings=normalizeKeys(o.bindings);
  if(!['auto','high','balanced','light'].includes(o.quality))o.quality='auto';
  if(!['standard','story'].includes(o.difficulty))o.difficulty='standard';
  for(let key of ['music','effects','sensitivity']){
    o[key]=Number.isFinite(o[key])?clamp(Math.round(o[key]),0,100):defaults[key];
  }
  return o;
}
function noGpu(){
  const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl2');
  if(!gl)throw Error('To enter the March, open this game in a browser with WebGL 2 and hardware acceleration enabled.');
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  const device=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /swiftshader|llvmpipe|software raster|microsoft basic render/i.test(device);
}
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function run(){
  installIcons();
  const o=settings();
  Renderer.software=noGpu();
  const software=Renderer.software;
  const r=new Renderer($('#world'));
  const loader=$('#loading');
  let save,unavailable=false;
  try{
    // Storage access itself may throw on a local file or in a restricted frame.
    save=readSave(localStorage);
    const check=SAVE_ID+'-check';
    localStorage.setItem(check,'1');localStorage.removeItem(check);
  }catch{unavailable=true;}
  if(['snow','spire'].includes(save?.checkpoint))loader.querySelector('p').textContent=save.slain.includes('astral')?'The stars are moving once more.':'Climb to the Observatory.';
  else if(['meadow','village','mantlet'].includes(save?.checkpoint))loader.querySelector('p').textContent=save.loot.includes('delivered')?'The fox gate in the south leads back to the March.':'Postmaster Siv waits beside the southern fox gate.';
  else if(['forge','anvil'].includes(save?.checkpoint))loader.querySelector('p').textContent=save.slain.includes('avara')?'The forge is silent.':save.sluice?'The Kiln Drake waits in the north.':'Raise the bridge at the eastern wheel.';
  else if(save?.checkpoint==='deep')loader.querySelector('p').textContent=save.loot.includes('ember')?'Return to the valley through the southern door.':'Light the two lamps in the side aisles.';
  else if(save?.bells.length)loader.querySelector('p').textContent=objective(save)+'.';
  const progress=k=>loader.querySelector('i').style.width=(k*100)+'%';
  await Promise.all([preload(k=>progress(k*.54)),prepareDetail(),document.fonts.load('500 27px Cinzel'),document.fonts.load('23px Garamond')]);
  const s=new Scenery(r.world),random=rand(109);
  terrain(r.world);
  const env=architecture(s,r.fx,rand(32));
  progress(.65);await nextFrame();
  ridge(s,random);
  grow(s,r.plants,rand(567));
  env.archive=archive(env,rand(684));
  env.courier=courierScene(env);
  s.done();env.snowfield=createRime(env,r);
  env.foundry=createKiln(env,r);env.windmere=createWindmere(env,r);progress(.78);
  await nextFrame();
  r.bake();
  const g=new Game(save,o);g.noSave=unavailable;
  const orbit=new Orbit(r.cam,g,o);
  const sound=new AudioEngine(o),fx=new Effects(r,env);
  const hud=new Hud(g,o);sound.archive=g.underground;sound.north=g.alpine||g.night;sound.kiln=g.kiln;sound.mere=g.mere;
  const models=new Map();
  const laine={...hermit,type:'monk',dir:4.29,y:height(hermit.x,hermit.z)};
  const siv={...dispatch,type:'monk',dir:2.459,y:height(dispatch.x,dispatch.z)};
  const postFox={...hitch,y:height(hitch.x,hitch.z),speed:0};
  let fox;
  const outfits=new Map();
  function dress(id){
    const previous=models.get('hero');
    if(previous?.armor===id)return;
    if(previous)previous.unit.visible=false;
    if(!outfits.has(id))outfits.set(id,makeKnight(r.actors,'hero',id));
    models.set('hero',outfits.get(id));
  }
  dress(g.p.armor);
  let frameRequired=true,lost=false,hold=false,perf=false,highScale=1,med=0,frames=0;
  let previousT=0,restFor=0,fullStill=false,lastTime=0;
  let activeBudget=182000,slowSum=0,slowFrames=0,lastActive=false;
  function tuneSoftware(real){
    // Sample only actual gameplay frames. Idle HUD ticks, the first vista,
    // a resize and tab restores should never set the gameplay resolution.
    if(real<.001||real>.54||!lastActive)return;
    slowSum+=real;slowFrames++;
    if(slowFrames<8)return;
    const mean=slowSum/slowFrames;
    const next=mean>.133?max(104000,Math.round(activeBudget*.71)):
      mean<.054?min(288000,Math.round(activeBudget*1.14)):activeBudget;
    activeBudget=next;
    slowSum=slowFrames=0;
  }
  const store=()=>{
    if(g.noSave)return;
    try{localStorage.setItem(SAVE_ID,JSON.stringify(g.save));}
    catch{g.noSave=true;g.msg('Local storage unavailable','Export your save from Settings.');}
  };
  window.addEventListener('pagehide',store);
  const changed=key=>{
    try{localStorage.setItem(OPTIONS,JSON.stringify(o));}catch{}
    sound.mix();frameRequired=true;
    if(key==='quality'){highScale=1;frames=med=0;fullStill=lastActive=false;activeBudget=182000;slowFrames=slowSum=0;}
  };
  const menu=new Menu(g,o,changed,r);
  const input=new Input(g,orbit,menu,hud,sound,o);
  const flush=()=>{
    for(const ev of g.drain()){
      switch(ev.type){
        case 'screen':
          // Menu navigation already cleared the old keys synchronously. A
          // movement key pressed since resume belongs to the new play frame.
          if((g.screen==='play')!==menu.el.hidden){input.clear();menu.show();}
          frameRequired=true;
          sound.mix(g.battle,g.screen!=='play',g.underground,g.alpine||g.night,g.kiln,g.mere);
          break;
        case 'save':store();break;
        case 'sfx':sound.fx(ev,g.p,orbit.yaw);break;
        case 'ring':case 'passage':case 'boss':case 'respawn':sound.mix(g.battle,g.screen!=='play',g.underground,g.alpine||g.night,g.kiln,g.mere);break;
      }
      orbit.event(ev);hud.event(ev);fx.event(ev,g.time+2);
    }
  };
  function render(dt,light=perf,resting=false){
    const t=g.time+2;
    const maxPixels=light?(software?(resting?690000:activeBudget):910000):software?1300000:2350000;
    const area=max(1,innerWidth*innerHeight);
    const base=Math.min(1.65,devicePixelRatio||1,Math.sqrt(2350000/area));
    const q=Math.min(1,Math.sqrt(maxPixels/area)/base)*(light?1:o.quality==='balanced'?.797:highScale);
    if(Math.abs(r.quality-q)>.01||frameRequired)r.resize(q);
    setDetail(r,light);cull(r,g.p);
    orbit.update(dt,t);
    dress(g.p.armor);
    const rider=g.p.saddle>0;
    const showFox=rider||!g.save.loot.includes('reins')&&dist(g.p,hitch)<(light?21:34);
    const ride=rider?foxMotion(g.p,t):null;
    if(showFox){
      if(!fox)fox=makeFox(r.actors);
      if(rider)poseFox(fox,g.p,t,g.p.saddle*orbit.visibility,ride);
      else poseFox(fox,postFox,t,dist(g.p,hitch)<1.02?.53:1);
      setActorDetail(fox,light&&!resting,!rider&&dist(g.p,hitch)>10);
    }else if(fox)fox.unit.visible=false;
    const actors=[g.p,...g.foes,laine,siv];
    U.contactPos.value.set(-999,-99,-999);
    let next=13;
    for(let a of actors){
      const d=dist(g.p,a);
      if(a!==g.p&&!a.dead&&d<next){
        next=d;U.contactPos.value.set(a.x,a.y,a.z);
      }
      let model=models.get(a.id);
      if(a.dead&&a.deathT>1.05||d>(light?22:34)&&a.id!==g.lock){
        if(model)model.unit.visible=false;
        continue;
      }
      if(!model){model=makeActor(r.actors,a);models.set(a.id,model);}
      if((a===laine||a===siv)&&d<4)a.dir=Math.atan2(g.p.x-a.x,a.z-g.p.z);
      const visibility=a===g.p?orbit.visibility:d<10?orbit.actorVisibility(a):1;
      const far=d>(light?3.5:12.5),simple=light&&!resting;
      if(model.cloth)model.cloak.geometry=model.cloth[+(simple||far)];
      poseActor(model,a,t,visibility,a===g.p?ride:null);
      setActorDetail(model,simple,far);
    }
    fx.update(g,models,t,dt);
    r.render(g.p,t);
    hud.update(r.cam,orbit.yaw,dt,input.displayMode);
    frameRequired=false;
  }
  const fixed=1/120;
  let acc=0;
  function simulate(dt,controls){
    acc+=dt;
    while(acc>=fixed){g.step(fixed,controls);acc-=fixed;}
    flush();
  }
  function frame(ms){
    requestAnimationFrame(frame);
    const real=(ms-lastTime)*.001;lastTime=ms;
    if(hold||lost||document.hidden)return;
    const dt=min(software?.15:.112,max(.001,real));
    const controls=input.sample(dt);
    flush();
    if(g.screen!=='play'){lastActive=false;return;}
    if(controls.x||controls.z||controls.run||controls.guard||g.buffer||g.p.action||g.p.speed>.05||
       g.combat||g.p.dead||g.p.ward>0||g.projectiles.length||g.hazards.length||input.drags.size||input.keys.size||
       orbit.noInput<.38&&g.started||frameRequired||Math.abs(orbit.aimYaw-orbit.yaw)>.012||
       Math.abs(orbit.aimPitch-orbit.pitch)>.012||previousT!==orbit.zoom){
      restFor=0;fullStill=false;
    }else restFor+=dt;
    previousT=orbit.zoom;
    const onGrate=g.kiln&&g.save.sluice&&g.p.z<-24&&g.p.z>-48;
    const resting=software&&!onGrate&&o.quality==='auto'&&restFor>1.23&&!g.foes.some(a=>a.alert&&!a.dead);
    perf=o.quality==='light'||(o.quality==='auto'&&(software?(!resting||g.started):highScale<.64));
    simulate(dt,controls);
    if(g.screen!=='play'){lastActive=false;return;}
    const drawing=software&&perf&&!resting&&!frameRequired;
    if(drawing)tuneSoftware(real);
    lastActive=drawing;
    if(resting&&fullStill&&!frameRequired){
      hud.update(r.cam,orbit.yaw,dt,input.displayMode);return;
    }
    if(!software&&o.quality==='auto'&&real<.5){
      frames++;med+=real;
      if(frames>=60){
        if(med/frames>.033&&highScale>.63)highScale*=.82;
        med=0;frames=0;
      }
    }
    render(dt,perf,resting);
    if(resting)fullStill=true;
  }
  progress(.92);
  previousT=1;restFor=2;
  await nextFrame();
  render(.016,o.quality==='light');
  fullStill=true;progress(1);
  // Flush the initial scene before revealing the canvas on software renderers.
  await nextFrame();
  loader.style.opacity=0;
  setTimeout(()=>loader.hidden=true,490);
  $('#world').focus({preventScroll:true});
  document.body.dataset.ready='true';
  window.addEventListener('resize',()=>{frameRequired=true;});
  r.canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    lost=true;$('#device').hidden=false;
    if(g.screen==='play'&&!g.p.dead)g.setScreen('pause');
    input.clear();flush();store();
  });
  r.canvas.addEventListener('webglcontextrestored',()=>{
    setDetail(r,false);r.bake();
    frameRequired=true;fullStill=false;lost=false;$('#device').hidden=true;
    lastTime=performance.now();
  });
  // Prepare reduced meshes while a software renderer is showing the opening
  // vista. Yield between batches so the first press can take priority.
  if(software&&o.quality==='auto')warmDetail(r,models,()=>g.started||o.quality!=='auto');
  if(__TEST__){
    window.qa={
      r,g,hud,orbit,menu,models,blocks,controls:input,fx,sound,o,postFox,get fox(){return fox;},
      pause(value=true){hold=value;},
      update(sec=0,controls={},light=true){
        while(sec>.00001){const dt=Math.min(sec,1/30);simulate(dt,controls);orbit.update(dt,g.time+2);sec-=dt;}
        flush();render(.016,light);
      },
      warp(x,z,yaw=0){
        Object.assign(g.p,{x,z,y:height(x,z),dir:yaw,action:null,speed:0,air:false});
        g.lock=null;g.battle=false;g.area=areaAt(x,z);g.updatePrompt();
        orbit.reset();orbit.aimYaw=yaw;orbit.yaw=yaw;
      },
      flush,render
    };
  }
  lastTime=performance.now();requestAnimationFrame(frame);
}
run().catch(e=>{
  console.error(e);
  const el=document.getElementById('loading');
  el.hidden=false;el.style.opacity=1;
  el.innerHTML='<img src="'+asset('art/crest.webp')+'" alt=""><h1>Duskwake</h1><p></p><button class="round" onclick="location.reload()" aria-label="Reload">↻</button>';
  el.style.pointerEvents='all';el.querySelector('p').textContent=e.message;
});
