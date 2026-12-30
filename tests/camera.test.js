import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Vector3} from 'three';
import {Game} from '../src/game.js';
import {Orbit} from '../src/camera.js';
import {AX,block,blocks,bookcases,vaultSpace,portcullis,moveActor} from '../src/land.js';
import {face,dist} from '../src/math.js';

function setup(x,z,aspect=16/9){
  const g=new Game();
  Object.assign(g.p,{x:AX+x,y:0,z});
  const cam=new PerspectiveCamera(54,aspect,.065,400);
  const orbit=new Orbit(cam,g,{shake:false,sensitivity:50});
  return {g,p:g.p,cam,orbit};
}
function focus({g,orbit,cam}){
  g.lock='knell';
  const t=g.target;
  orbit.yaw=orbit.aimYaw=face(g.p,t);
  orbit.zoom=.942;
  orbit.update(1,1);
  const q=new Vector3(t.x,t.y+1.265,t.z).project(cam);
  assert(Math.abs(q.x)<.75&&Math.abs(q.y)<.8&&Math.abs(q.z)<1);
}
test('all eight shelves share their footprint with the camera and actors',()=>{
  for(const s of [-1,1])for(const shelf of bookcases){
    const angled=shelf.a===-Math.PI/2;
    const dx=angled?s:0,dz=angled?0:shelf.a===0?-1:1;
    const {p,cam,orbit}=setup(s*shelf.x-2.7*dx,shelf.z-2.7*dz);
    orbit.yaw=orbit.aimYaw=Math.atan2(-dx,dz);
    for(let i=0;i<60;i++){
      moveActor(p,.063*dx,.063*dz);orbit.update(1/60,i/60);
      assert(vaultSpace(p.x,p.z)>=p.radius,'actor at '+[p.x,p.z]);
      assert(vaultSpace(cam.position.x,cam.position.z)>.1,'lens at '+[cam.position.x,cam.position.z]);
    }
    assert(vaultSpace(p.x,p.z)<.56);
    assert(orbit.visibility<.01);
  }
});
test('lock-on keeps the Custodian in frame while retreating into an aisle',()=>{
  for(const aspect of [16/9,9/16]){
    const setup1=setup(15.8,-17.618,aspect);focus(setup1);
    const eye=setup1.cam.position;
    assert(vaultSpace(eye.x,eye.z)>.16);
    assert(eye.z<-16.06);
  }
});
test('a column can retract the arm to eye level and clears smoothly',()=>{
  const scene=setup(14,-18.1),{p,cam,orbit}=scene;
  block(AX+14.4,-17,.72795,7.16,-.42);
  try{
    focus(scene);
    assert(dist(cam.position,blocks.at(-1))>.856);
    assert(orbit.visibility<.01);
    p.x-=3;
    orbit.update(1/60,1/60);
    assert(orbit.arm<.32);
    for(let j=0;j<90;j++)orbit.update(1/60,j/60);
    assert(orbit.visibility>.88);
  }finally{blocks.pop();}
});
test('the iron grille stops the lens until both lamps are lit',()=>{
  const {g,orbit,cam}=setup(0,-33.5);
  orbit.yaw=orbit.aimYaw=Math.PI;
  orbit.update(1,1);
  assert(cam.position.z>portcullis.z+.15);
  g.save.lamps.push('tide','glass');
  orbit.update(1,2);
  assert(cam.position.z<portcullis.z-2);
});
