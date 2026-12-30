import * as T from 'three';
import {PI,TAU,wrap,clamp} from './math.js';
import {makeActor,poseActor} from './rig.js';
import {seekMove} from './guide.js';
import {silhouette,shot} from './framing.js';

// Both the armory and the field guide use the game's existing WebGL context.
// The offscreen buffer is shared. Only the model currently shown is drawn.
export class Armory{
  constructor(renderer){
    this.gl=renderer.gl;
    this.scene=new T.Scene();
    this.portrait=new T.PerspectiveCamera(20,490/620,.1,18);
    this.portrait.position.set(0,1.33,-7.16);this.portrait.lookAt(0,1.096,0);
    this.ortho=new T.OrthographicCamera(-1,1,1,-1,.1,96);
    this.target=new T.WebGLRenderTarget(1,1,{depthBuffer:true});
    this.bounds=new Map();this.roster=new Map();this.angle=-.324;this.clear=new T.Color();
  }
  resize(canvas,w,h){
    this.canvas=canvas;canvas.width=w;canvas.height=h;
    this.ctx=canvas.getContext('2d');
    if(this.target.width===w&&this.target.height===h)return;
    this.target.setSize(w,h);
    this.pixels=new Uint8Array(w*h*4);
    this.buffer=new ImageData(new Uint8ClampedArray(this.pixels.buffer),w,h);
  }
  stop(){
    cancelAnimationFrame(this.queued);this.queued=0;
    this.playing=false;
  }
  show(canvas,id,study=null){
    this.stop();
    this.resize(canvas,study?580:490,study?580:620);
    if(this.current)this.current.unit.visible=false;
    const actor=study?.actor||{id:'hero',type:'hero',armor:id,x:0,y:0,z:0,dir:0,stride:0,guardPose:.217};
    const key=(study?'foe-':'kit-')+id;
    if(!this.roster.has(key)){
      const model=makeActor(this.scene,actor);
      model.m.uniforms.studio.value=1;
      if(!study){
        // A relaxed pose with the sword sheathed exposes the armor.
        poseActor(model,actor,1.654);
        model.weapon.visible=false;
        model.arms[1].a.rotation.z=.257;
        model.arms[1].elbow.rotation.x=.279;
      }
      this.roster.set(key,model);
    }
    this.current=this.roster.get(key);
    this.current.unit.visible=true;
    if(!!this.study!==!!study)this.angle=study?-.473:-.324;
    this.study=study;
    this.cam=study?this.ortho:this.portrait;
    if(study){
      this.slider=document.getElementById('tempo');
      this.phase=document.getElementById('motion-phase');
      this.play=document.getElementById('rehearse');
      this.slider.addEventListener('input',()=>{
        this.playing=false;this.seek(Number(this.slider.value)/100);this.queue();
      });
      this.fraction=0;this.lastAngle=null;this.seek(0);
    }
    this.draw();
    let pointer=null,x=0;
    canvas.addEventListener('pointerdown',e=>{
      if(pointer!==null||e.button!==0)return;
      pointer=e.pointerId;x=e.clientX;
      canvas.setPointerCapture(pointer);
    });
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==pointer)return;
      this.turn((e.clientX-x)*TAU/canvas.clientWidth);x=e.clientX;
    });
    canvas.addEventListener('lostpointercapture',()=>pointer=null);
    canvas.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.code))return;
      e.stopPropagation();e.preventDefault();this.turn(e.code==='ArrowLeft'?-PI/6:PI/6);
    });
  }
  turn(by){this.angle=wrap(this.angle+by);this.queue();}
  seek(fraction){
    const {move}=this.study;
    this.fraction=clamp(fraction);
    const stage=seekMove(move,this.fraction);
    const time=move.t.toFixed(2)+' s';
    this.phase.textContent=stage+'  ·  '+time;
    this.phase.dataset.stage=stage;
    this.slider.value=100*this.fraction;
    this.slider.setAttribute('aria-valuetext',stage+', '+time);
    this.play.textContent=this.playing?'Pause':'Play at ½×';
  }
  toggle(){
    this.playing=!this.playing;
    this.startTime=performance.now();
    this.seek(this.fraction>=1?0:this.fraction);
    this.queue();
  }
  queue(){
    if(this.queued)return;
    this.queued=requestAnimationFrame(now=>{
      this.queued=0;
      if(!this.canvas.isConnected||this.gl.getContext().isContextLost())return;
      if(this.playing){
        const dt=clamp(now-this.startTime,0,180);
        if(dt>=32){
          this.startTime=now;
          const next=this.fraction+dt/(2000*this.study.move.duration);
          if(next>=1)this.playing=false;
          this.seek(next);
        }else{this.queue();return;}
      }
      this.draw();
      if(this.playing)this.queue();
    });
  }
  pose(t){
    const {move,actor}=this.study;
    move.t=t;
    poseActor(this.current,actor,1.654+t);
    this.current.unit.rotation.y+=this.angle;
  }
  frameStudy(){
    const {move,actor,index}=this.study,cam=this.ortho;
    const key=[actor.id,index,move.wind].join('/');
    if(!this.bounds.has(key)){
      const yaw=this.angle;
      this.angle=0;
      this.bounds.set(key,silhouette(this.current,move,t=>this.pose(t)));
      this.angle=yaw;
    }
    const {x,y,half}=shot(this.bounds.get(key),this.angle);
    cam.left=cam.bottom=-half;cam.top=cam.right=half;
    cam.position.set(x,y,-32);
    cam.lookAt(x,y,0);cam.updateProjectionMatrix();this.lastAngle=this.angle;
  }
  draw(){
    const {gl,cam,scene,target,current}=this;
    if(!current||gl.getContext().isContextLost())return;
    if(this.study){
      if(this.lastAngle!==this.angle)this.frameStudy();
      this.pose(this.fraction*this.study.move.duration);
    }else current.unit.rotation.y=this.angle;
    const saved=gl.getRenderTarget(),alpha=gl.getClearAlpha();
    gl.getClearColor(this.clear);
    try{
      gl.setRenderTarget(target);gl.setClearColor(0,0);gl.clear();
      gl.render(scene,cam);
      gl.readRenderTargetPixels(target,0,0,target.width,target.height,this.pixels);
      this.ctx.putImageData(this.buffer,0,0);
    }finally{
      gl.setRenderTarget(saved);gl.setClearColor(this.clear,alpha);
    }
  }
}
