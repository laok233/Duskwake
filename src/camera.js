import {PI,TAU,sin,cos,min,max,sqrt,hypot,abs,clamp,smooth,mix,wrap,face,dist,turn,decay} from './math.js';
import {ground,height,nearby,below,vaultSpace,portcullis,bells} from './land.js';
import {V} from './geometry.js';

export class Orbit{
  constructor(cam,g,o){
    this.cam=cam;this.g=g;this.options=o;
    this.zoom=1;this.shock=0;this.reset();
  }
  reset(){
    this.yaw=0;this.aimYaw=0;this.pitch=.062;this.aimPitch=.062;this.aimY=1.885;
    this.baseY=this.g.p.y;this.distance=4.91;this.offset=0;this.arm=1;
    this.noInput=0;this.lastLock=null;this.first=true;
  }
  look(dx,dy){
    if(this.g.screen!=='play'||this.g.target)return;
    this.g.started=true;
    const k=.00104+this.options.sensitivity*.000041;
    this.aimYaw=wrap(this.aimYaw+k*dx);
    this.aimPitch=clamp(this.aimPitch+k*dy*(this.options.invert?-1:1),-.293,.904);
    this.noInput=0;
  }
  scroll(sign){this.g.started=true;this.zoom=clamp(this.zoom+.09*sign,.763,1.51);}
  update(dt,t){
    const g=this.g,p=g.p,tar=g.target;
    const damp=decay(10,dt),ride=smooth(0,1,p.saddle||0);
    const ending=p.action?.bell==='last',ringing=p.action?.kind==='ring';
    const bell=ringing&&!ending?bells.find(b=>b.id===p.action.bell):null;
    const danger=!tar&&!p.dead&&g.combat;
    // Keep an approaching attacker clear of the player's silhouette, especially
    // on a steep descent. Free look still owns yaw and overrides the pitch.
    const threat=danger?g.targetFor(this.yaw,10):null;
    const distTarget=tar?dist(p,tar):10;
    const boss=tar?.type==='drake'||tar?.type==='boss'||tar?.type==='hart'||tar?.type==='owl',engaged=!!tar;
    if(ending){
      this.aimYaw=face(p,{x:0,z:-118.5});
      this.aimPitch=-.221;this.noInput=0;
    }else if(ringing){
      // Align with the nearest arch so neither pillar obscures the casting.
      this.aimYaw=Math.round(p.dir/(PI*.5))*PI*.5;this.aimPitch=-.095;this.noInput=0;
    }else if(engaged){
      this.aimYaw=face(p,tar);
      const vertical=(p.y-tar.y+(boss?-.52:0)+ride*.442)/(distTarget+4.1);
      this.aimPitch=clamp(.244+(boss?.254:.162)*(1-smooth(1.33,boss?7.34:6.17,distTarget))+vertical,-.13,.77);
      this.noInput=0;
    }else{
      if(threat&&this.noInput>.72){
        const slope=(p.y-threat.y)/(dist(p,threat)+5);
        this.aimPitch=mix(this.aimPitch,clamp(.321+slope,.18,.674),decay(3.21,dt));
      }else if(p.speed>.16&&this.noInput>1.46&&!p.dead)this.aimPitch=mix(this.aimPitch,.212+ride*.032,decay(2.6,dt));
      if(this.lastLock)this.aimPitch=.191;
      this.noInput+=dt;
    }
    if(this.closing&&!ringing)this.aimPitch=.161;
    this.closing=ringing;
    if(this.first&&p.speed>.16){
      if(this.aimPitch===.062)this.aimPitch=.211;
      this.first=false;
    }
    this.lastLock=tar;
    const current=p.dead?.436:this.aimPitch;
    this.yaw=wrap(turn(this.yaw,this.aimYaw,decay(engaged?12.4:21.3,dt)));
    this.pitch=mix(this.pitch,current,decay(engaged?9.12:this.first?15:7.8,dt));
    const camera=this.cam;
    const running=p.speed>5.22;
    const aim=ending?2.945:ringing?1.786:engaged?tar.type==='drake'?2.52:tar.type==='owl'?2.24:tar.type==='hart'?2.16:boss?1.77:1.291:this.first?1.885:1.464;
    this.aimY=mix(this.aimY,p.dead?.86:aim+ride*.367,damp);
    this.baseY=mix(this.baseY,p.air?height(p.x,p.z)+.317+ride*.416:p.y,decay(13.6,dt));
    this.distance=mix(this.distance,ending?7.84:(engaged?(tar.type==='drake'?9.82:tar.type==='owl'?8.41:tar.type==='hart'?7.66:boss?6.985:5.45):this.first?4.91:running?5.83:5.029)*(1+.266*ride)*this.zoom,decay(6,dt));
    const bellOffset=bell?.79*((bell.x-p.x)*cos(this.aimYaw)+(bell.z-p.z)*sin(this.aimYaw)):0;
    this.offset=mix(this.offset,ringing?bellOffset:engaged?(1.38+.347*(1.-smooth(1,4,distTarget)))*clamp(camera.aspect*1.6,.59,1):threat?.947*clamp(camera.aspect,.47,1):this.first?0:.18,decay(6.9,dt));
    const a=this.yaw,cs=cos(a),sn=sin(a),h=this.baseY+this.aimY;
    const d=this.distance*cos(this.pitch);
    const dx=-sn*d+cs*this.offset,dz=cs*d+sn*this.offset,dy=sin(this.pitch)*this.distance;
    const total=dx*dx+dz*dz;
    let limit=1;
    // Keep the eye on the near side of any wall between it and the player.
    for(const o of nearby(p.x,p.z,max(abs(dx),abs(dz))+.266)){
      const vx=o.x-p.x,vz=o.z-p.z,rr=o.r+.266;
      if(abs(vx)>abs(dx)+rr||abs(vz)>abs(dz)+rr)continue;
      let t=(dx*vx+dz*vz)/total;
      if(t<0||t>1+rr/Math.sqrt(total))continue;
      const lateral=(vx-t*dx)**2+(vz-t*dz)**2;
      if(lateral>rr*rr)continue;
      const u=max(0,t-sqrt((rr*rr-lateral)/total));
      if(o.y+o.h>h+dy*u-.321&&o.kind!=='bell')limit=min(limit,u);
    }
    if(below(p.x)){
      for(let f=.04;f<limit;f+=.034){
        const x=p.x+dx*f,z=p.z+dz*f;
        if(vaultSpace(x,z)<.236||!g.deepOpen&&z<portcullis.z+.28){
          limit=max(.019,f-.043);break;
        }
      }
    }
    if(limit<this.arm)this.arm=limit;
    else this.arm=mix(this.arm,limit,decay(6,dt));
    // A one-metre minimum boom can go through a bookshelf or a column when
    // cornered. Pull all the way to eye level and keep the lock in frame.
    const ratio=clamp(this.arm,.019,1),x=p.x+dx*ratio,z=p.z+dz*ratio;
    const close=1-smooth(.127,.762,ratio);
    const y=max(h+dy*ratio+.382*close,ground(x,z)+(g.mere?1.282:.43));
    const shake=this.options.shake?this.shock:0;
    this.shock=max(0,this.shock-dt*1.066);
    camera.position.set(x+sin(t*168.97)*shake,y+cos(t*121.33)*shake,z);
    let angle=g.mere?Math.atan2(y-h-.382*close,d*ratio):this.pitch+clamp((y-(h+dy*ratio+.382*close))/(d*ratio),0,.538);
    if(engaged&&close){
      const lookAt=tar.y+(boss?aim:1.266);
      angle=mix(angle,Math.atan2(y-lookAt,d*ratio+distTarget),close);
    }
    const pan=engaged?Math.atan(this.offset*ratio/(d*ratio+distTarget+1.83*ratio)):0;
    camera.rotation.set(-angle,-this.yaw+pan,sin(t*137.55)*shake*.061,'YXZ');
    camera.updateMatrixWorld(true);
    this.visibility=smooth(.144,.471,ratio);
  }
  actorVisibility(a){
    // Fade a pursuer only when its body passes directly between hero and lens.
    const eye=this.cam.position,p=this.g.p;
    const dx=p.x-eye.x,dz=p.z-eye.z;
    const t=((a.x-eye.x)*dx+(a.z-eye.z)*dz)/(dx*dx+dz*dz||1);
    if(t<-.15||t>.94)return 1;
    const y=eye.y+(p.y+1.23-eye.y)*t;
    const radius=a.radius||.395;
    if(y<a.y-.29||y>a.y+radius*3+1.11)return 1;
    const reach=radius*1.16+.178;
    const side=hypot(a.x-eye.x-dx*t,a.z-eye.z-dz*t);
    return .124+.876*smooth(reach*.49,reach*1.12,side);
  }
  event(e){
    if(e.type==='shake')this.shock=max(this.shock,e.intensity);
    if(e.type==='respawn'||e.type==='passage'){
      this.reset();
      if(e.type==='passage')this.yaw=this.aimYaw=e.yaw??0;
    }
  }
}
