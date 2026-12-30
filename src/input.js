import {clamp,hypot,min,max} from './math.js';
import {$} from './hud.js';
import {slotFor,menuKeys as navigation} from './bindings.js';
const actionKeys={Space:'roll',KeyQ:'lock',KeyJ:'light',KeyK:'heavy',KeyF:'heavy',KeyE:'use',KeyR:'heal',KeyC:'cast',KeyT:'technique',KeyV:'jump',KeyZ:'ride',Digit1:'swap',Digit2:'incantation'};
const touches={
  roll:['Roll','<circle cx="13" cy="12" r="8"/><path d="M3 8h6M2 14h6m-2 5h4M10 15l6-6m-5 0h5v5"/>'],
  light:['Strike','<path d="M4 20l5-5m0 1-3-3m3 3 3 3M8 13 18 3l3-.2-.3 3L11 16zm-3 5 1 1"/>'],
  heavy:['Heavy','<path d="M3 21 17 7M7 6l4-4 11 11-4 4L7 6zm3-1 9 9"/>'],
  lock:['Lock on','<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5M12 11v2"/>'],
  guard:['Guard','<path d="m12 2 8 3v6q-1 7-8 11Q5 18 4 11V5zM12 3v18"/>'],
  jump:['Jump','<path d="M12 20V4m-6 7 6-7 6 7M4 21h16"/>'],
  run:['Sprint','<path d="m6 11 5-4 5 4 4-2m-7 0-3 6 5 2 2 4M10 15l-4 5H3"/><circle cx="14" cy="4" r="1.7"/>']
};
const deadzone=value=>Math.abs(value)<.165?0:Math.sign(value)*(Math.abs(value)-.165)/.835;
export class Input{
  constructor(g,view,menu,hud,sound,options){
    this.g=g;this.cam=view;this.menu=menu;this.hud=hud;this.sound=sound;this.o=options;
    this.mode=matchMedia('(pointer:coarse)').matches||options.touch?'touch':'mouse';
    this.canvas=$('#world');this.keys=new Set();this.physical=new Set();this.stick={x:0,z:0};
    this.drags=new Map();this.run=false;this.guard=false;this.gamepadButtons=[];this.seenPad=false;
    this.bind();this.touchBar();
  }
  get active(){return this.g.screen==='play';}
  get displayMode(){return this.o.touch?'touch':this.mode;}
  clear(){
    this.keys.clear();this.physical.clear();this.drags.clear();this.guard=false;this.run=false;
    this.stick.x=0;this.stick.z=0;this.touchId=null;
    this.updatePad();
    document.querySelectorAll('#touch .pressed').forEach(e=>e.classList.remove('pressed'));
    if(!this.active&&document.pointerLockElement)document.exitPointerLock();
  }
  press(key){
    if(!this.active)return;
    this.g.press(key,this.cam.yaw);
  }
  touchBar(){
    $('#touch').innerHTML='<div id="stick"><i></i></div>'+Object.entries(touches).map(([id,[label,path]])=>`<button id="pad-${id}" data-touch="${id}" class="round" aria-label="${label}"><svg viewBox="0 0 24 24">${path}</svg></button>`).join('');
  }
  updatePad(){
    const dot=$('#stick i');if(dot)dot.style.transform='translate('+this.stick.x*84+'%,'+this.stick.z*84+'%)';
  }
  setStick(x,z){
    const len=max(hypot(x,z),1);this.stick.x=x/len;this.stick.z=z/len;this.updatePad();
  }
  nav(id){
    if(this.g.p.dead)return;
    if(id==='help'||id==='satchel'||id==='map')this.menu.layout=this.displayMode;
    this.menu.action(id);this.clear();
  }
  toggleCapture(){
    if(document.pointerLockElement){document.exitPointerLock();return;}
    try{
      const p=this.canvas.requestPointerLock();
      p?.catch(()=>this.g.msg('Mouse capture unavailable','Drag to rotate the view instead.'));
    }catch{this.g.msg('Mouse capture unavailable','Drag to rotate the view instead.');}
  }
  bind(){
    window.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
      if(this.g.screen==='keys'&&this.menu.keyboard?.pick){
        if(!e.repeat)this.menu.captureKey(e.code);
        e.preventDefault();return;
      }
      // Menus, the atlas and guide keep their own shortcuts even when a
      // physical key has a different purpose in the world.
      const k=this.active&&!navigation[e.code]?slotFor(this.o.bindings,e.code):e.code;
      if(!k&&e.code!=='Enter'){
        if(e.code==='Tab')e.preventDefault();
        return;
      }
      if(e.target.matches('input[type="range"]')&&!navigation[k]&&!(e.target.id==='tempo'&&['KeyQ','KeyE','Space'].includes(k)))return;
      if(!['F5','F11','F12'].includes(k))this.sound.start();
      if(this.g.p.dead&&!this.g.duel&&e.code==='Enter'){this.g.spawn();return;}
      this.mode='mouse';
      if(navigation[k]){
        if(!e.repeat){
          if(k==='Escape'&&document.pointerLockElement){document.exitPointerLock();return;}
          if(k==='Escape'&&this.g.screen==='confirm')this.nav('pause');
          else if((k==='Escape'||k==='KeyP')&&!this.active)this.nav('play');
          else this.nav(navigation[k]);
        }
        e.preventDefault();return;
      }
      if(!this.active){
        if(this.g.screen==='guide'&&['KeyQ','KeyE','Space'].includes(k)){
          if(!e.repeat)this.menu.action(k==='Space'?'rehearse':k==='KeyQ'?'leaf-prev':'leaf-next');
          e.preventDefault();return;
        }
        const atlas=this.menu.atlas;
        if(atlas){
          const n=e.shiftKey?6:23;
          const dirs={KeyW:[0,-n],KeyS:[0,n],KeyA:[-n,0],KeyD:[n,0]};
          if(dirs[k]){
            atlas.layout='mouse';atlas.move(...dirs[k]);e.preventDefault();return;
          }
          if(k==='KeyQ'||k==='KeyE'){
            if(!e.repeat)this.menu.cycleChart(k==='KeyQ'?-1:1);
            e.preventDefault();return;
          }
          if(e.target===atlas.cn&&(k==='Enter'||k==='Space')){
            if(!e.repeat)atlas.place();
            e.preventDefault();return;
          }
        }
        if(k==='ArrowDown'||k==='ArrowRight'){this.menu.navigate(1);e.preventDefault();}
        if(k==='ArrowUp'||k==='ArrowLeft'){this.menu.navigate(-1);e.preventDefault();}
        if(k==='Enter'&&e.target===document.body)this.nav('play');
        return;
      }
      if(!k)return;
      e.preventDefault();
      if(e.repeat)return;
      this.physical.add(e.code);this.keys.add(k);
      if(actionKeys[k])this.press(actionKeys[k]);
      if(k==='Tab')this.g.cycleLock(e.shiftKey?-1:1,this.cam.yaw);
      if(k==='KeyX')this.toggleCapture();
      if(k==='KeyG')this.hud.hidden=!this.hud.hidden;
    });
    window.addEventListener('keyup',e=>{
      this.physical.delete(e.code);
      if(e.code.startsWith('Shift')&&(this.physical.has('ShiftLeft')||this.physical.has('ShiftRight')))return;
      this.keys.delete(slotFor(this.o.bindings,e.code));
    });
    window.addEventListener('contextmenu',e=>e.preventDefault());
    window.addEventListener('pointerdown',e=>{
      this.sound.start();
      if(e.pointerType==='touch')this.mode='touch';
      else if(this.mode!=='pad')this.mode='mouse';
      const btn=e.target.closest('button');
      if(e.pointerType==='touch'&&btn?.dataset.do&&!btn.disabled){
        this.drags.set(e.pointerId,{command:btn,x:e.clientX,y:e.clientY});
        return;
      }
      if(!this.active)return;
      if(btn){
        const id=btn.dataset.touch;
        if(!id)return;
        btn.setPointerCapture(e.pointerId);btn.classList.add('pressed');
        this.drags.set(e.pointerId,{id,btn});
        if(id==='guard')this.guard=true;
        else if(id==='run')this.run=true;
        else this.press(id);
        return;
      }
      if(e.target.closest('#stick')||e.pointerType==='touch'&&e.clientX<innerWidth*.377&&e.clientY>innerHeight*.44){
        this.touchId=e.pointerId;
        const bounds=$('#stick').getBoundingClientRect();
        this.stickBase={x:bounds.x+bounds.width/2,z:bounds.y+bounds.height/2,r:max(24,bounds.width*.36)};
        if(!e.target.closest('#stick')){this.stickBase.x=e.clientX;this.stickBase.z=e.clientY;}
        this.setStick((e.clientX-this.stickBase.x)/this.stickBase.r,(e.clientY-this.stickBase.z)/this.stickBase.r);
        return;
      }
      if(e.target!==this.canvas&&!document.pointerLockElement)return;
      e.preventDefault();
      if(e.button===1){this.press('lock');return;}
      if(e.button===2)this.guard=true;
      if(document.pointerLockElement){
        if(e.button===0)this.press('light');return;
      }
      const touch=e.pointerType==='touch';
      this.canvas.setPointerCapture(e.pointerId);
      this.drags.set(e.pointerId,{button:e.button,touch,x:e.clientX,y:e.clientY,moved:0,stamp:performance.now()});
    });
    window.addEventListener('pointermove',e=>{
      if(!this.active)return;
      if(document.pointerLockElement){this.cam.look(e.movementX,e.movementY);return;}
      if(this.touchId===e.pointerId){
        this.setStick((e.clientX-this.stickBase.x)/this.stickBase.r,(e.clientY-this.stickBase.z)/this.stickBase.r);
        return;
      }
      const d=this.drags.get(e.pointerId);if(!d||d.id||d.command)return;
      const dx=e.clientX-d.x,dy=e.clientY-d.y;
      d.x=e.clientX;d.y=e.clientY;d.moved+=hypot(dx,dy);
      if(d.moved>3){
        const f=d.touch?2.12:1.55;
        this.cam.look(dx*f,dy*f);
      }
    });
    const up=e=>{
      if(e.button===2)this.guard=false;
      if(e.pointerId===this.touchId){this.touchId=null;this.setStick(0,0);}
      const d=this.drags.get(e.pointerId);if(!d)return;
      if(d.command){
        // Some mobile browsers discard the next synthesized click after a
        // thumbstick swipe. Dispatch taps on release, excluding scroll gestures.
        if(e.type==='pointerup'&&d.command.isConnected&&hypot(e.clientX-d.x,e.clientY-d.y)<13){
          this.lastTap=performance.now();
          d.command.click();
        }
      }else if(d.id){
        d.btn.classList.remove('pressed');
        if(d.id==='guard')this.guard=false;
        if(d.id==='run')this.run=false;
      }else if(d.button===0&&d.moved<7&&e.type!=='pointercancel'){
        if(!d.touch)this.press('light');
        else if(performance.now()-d.stamp<310){
          if(this.g.prompt)this.press('use');
          else this.press('lock');
        }
      }
      this.drags.delete(e.pointerId);
    };
    window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
    window.addEventListener('wheel',e=>{
      if(!this.active)return;
      this.cam.scroll(Math.sign(e.deltaY));e.preventDefault();
    },{passive:false});
    window.addEventListener('click',e=>{
      if(e.isTrusted&&(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents)&&performance.now()-this.lastTap<440)return;
      const btn=e.target.closest('button[data-do]');
      if(!btn||btn.disabled)return;
      const id=btn.dataset.do;
      if(btn.hasAttribute('aria-current'))return;
      if(['light','use','cast','heal','technique','ride'].includes(id)){
        btn.blur();this.press(id);
      }else this.nav(id);
    });
    window.addEventListener('blur',()=>this.clear());
    document.addEventListener('visibilitychange',()=>{
      this.clear();
      if(document.hidden&&this.active&&this.g.started&&!this.g.p.dead)this.nav('pause');
      if(document.hidden)this.sound.ctx?.suspend().catch(()=>{});
      else if(this.sound.ctx)this.sound.start();
    });
    document.addEventListener('fullscreenchange',()=>{if(!this.active)this.menu.show();});
    window.addEventListener('gamepadconnected',()=>{this.seenPad=true;this.mode='pad';});
  }
  pollGamepad(dt){
    if(!navigator.getGamepads||this.padDenied)return;
    let pad;try{pad=[...navigator.getGamepads()].find(Boolean);}catch{this.padDenied=true;}
    if(!pad){this.stickPad=null;return;}
    const b=pad.buttons.map(x=>x.pressed),newPress=i=>b[i]&&!this.gamepadButtons[i];
    const x=deadzone(pad.axes[0]||0),z=deadzone(pad.axes[1]||0),rx=deadzone(pad.axes[2]||0),ry=deadzone(pad.axes[3]||0);
    if(b.some(Boolean)||x||z||rx||ry){this.mode='pad';this.sound.start();}
    if(this.active){
      const ids=[b[4]?'ride':'use','roll','heal',b[4]?'technique':'cast',null,'light','incantation','heavy',null,null,null,'lock','jump','swap'];
      for(let i=0;i<ids.length;i++)if(ids[i]&&newPress(i))this.press(ids[i]);
      if(newPress(14)||newPress(15))this.g.cycleLock(newPress(14)?-1:1,this.cam.yaw);
      if(newPress(8))this.nav('map');
      if(newPress(9))this.nav('pause');
      if(rx||ry)this.cam.look(rx*dt*860,ry*dt*649);
    }else{
      if(newPress(1)||newPress(9)||this.menu.atlas&&newPress(8))this.nav('play');
      else if(this.g.screen==='guide'||this.g.screen==='armory'){
        if(this.g.screen==='guide'){
          if(newPress(4)||newPress(5))this.menu.action(newPress(4)?'leaf-prev':'leaf-next');
          else if(newPress(2))this.menu.action('rehearse');
        }
        if(rx)this.menu.studio.turn(rx*dt*3.86);
      }else if(this.menu.atlas){
        if(newPress(4)||newPress(5))this.menu.cycleChart(newPress(4)?-1:1);
        else if(x||z){
          const speed=min(.05,dt)*398;
          this.menu.atlas.layout='pad';this.menu.atlas.move(x*speed,z*speed);
        }
      }
      const slider=document.activeElement;
      if(slider?.type==='range'&&(newPress(14)||newPress(15))){
        slider.valueAsNumber+=newPress(15)?5:-5;
        slider.dispatchEvent(new Event('input',{bubbles:true}));
      }else{
        if(newPress(12)||newPress(14))this.menu.navigate(-1);
        if(newPress(13)||newPress(15))this.menu.navigate(1);
      }
      if(newPress(0)&&this.menu.el.contains(document.activeElement))document.activeElement.click();
    }
    this.gamepadButtons=b;this.stickPad={x,z,guard:b[4],run:b[10],heavy:b[7]};
  }
  sample(dt){
    this.pollGamepad(dt);
    if(!this.active)return {};
    const k=code=>this.keys.has(code)?1:0;
    const dx=k('ArrowRight')-k('ArrowLeft'),dy=k('ArrowDown')-k('ArrowUp');
    if(dx||dy)this.cam.look(dx*dt*832,dy*dt*529);
    const gp=this.stickPad||{};
    const x=k('KeyD')-k('KeyA')+this.stick.x+(gp.x||0),z=k('KeyS')-k('KeyW')+this.stick.z+(gp.z||0);
    if(x||z||this.guard||gp.guard)this.g.started=true;
    const heavy=!!(k('KeyF')||k('KeyK')||gp.heavy||Array.from(this.drags.values()).some(d=>d.id==='heavy'));
    return {x,z,heavy,run:!!(this.run||gp.run||k('ShiftLeft')||k('ShiftRight')),guard:!!(this.guard||gp.guard||k('KeyL')),yaw:this.cam.yaw};
  }
}
