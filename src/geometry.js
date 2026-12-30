import * as T from 'three';
import {PI,TAU,sin,cos,min,max,sqrt,abs,mix,noise,rand,clamp} from './math.js';
import {surface} from './render.js';

export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export function color(c){
  if(typeof c==='number')return [(c>>16)/255,((c>>8)&255)/255,(c&255)/255];
  return c;
}
export function scale(c,v){c=color(c);return [c[0]*v,c[1]*v,c[2]*v];}
export function blend(a,b,t){a=color(a);b=color(b);return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];}
export const unitBox=new T.BoxGeometry(1,1,1);
const sphere=new T.SphereGeometry(1,16,12),smallBall=new T.SphereGeometry(1,8,6);
export const mats=new Map();
const m=new T.Matrix4(),n=new T.Matrix3(),q=new T.Quaternion(),e=new T.Euler(),t=new T.Vector3(),w=new T.Vector3();
const axis=V(0,1,0);
export function transform(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
  if(rx?.isQuaternion)q.copy(rx);else q.setFromEuler(e.set(rx,ry,rz,'YXZ'));
  return m.compose(t.set(x,y,z),q,w.set(sx,sy,sz));
}
export function align(a,b){
  return new T.Quaternion().setFromUnitVectors(axis,V().subVectors(b,a).normalize());
}
const shapeCache=new Map();
export function cylinder(ratio=1,sides=12,open=false){
  const k=[ratio,sides,open].join();
  if(!shapeCache.has(k))shapeCache.set(k,new T.CylinderGeometry(ratio,1,1,sides,1,open));
  return shapeCache.get(k);
}
// Each batch shares one material and one draw call. Local transforms are baked in.
export class Batch{
  constructor(material=null){
    this.mat=material;
    this.p=[];this.n=[];this.c=[];this.uv=[];this.i=[];this.custom=[];
  }
  vert(x,y,z,nx,ny,nz,u,v,c,attr=0){
    this.p.push(x,y,z);this.n.push(nx,ny,nz);this.c.push(c[0],c[1],c[2]);this.uv.push(u,v);this.custom.push(attr);
  }
  add(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1,ux=1,uy=1,mode=0){
    const matrix=transform(x,y,z,rx,ry,rz,sx,sy,sz);
    n.getNormalMatrix(matrix);
    const p=g.attributes.position,norm=g.attributes.normal,uv=g.attributes.uv;
    const base=this.p.length/3,idx=g.index;
    const col=color(c);
    for(let i=0;i<p.count;i++){
      t.fromBufferAttribute(p,i).applyMatrix4(matrix);
      w.fromBufferAttribute(norm,i).applyMatrix3(n).normalize();
      let u=uv?uv.getX(i):0,v=uv?uv.getY(i):0;
      if(mode==='stone'){
        const vertical=abs(w.y)>.68;
        u=(vertical||abs(w.z)>abs(w.x))?t.x:t.z;
        v=vertical?-t.z:t.y;
      }
      this.vert(t.x,t.y,t.z,w.x,w.y,w.z,u*ux+.379,v*uy+.171,col,typeof mode==='number'?mode:0);
    }
    if(idx)for(let i=0;i<idx.count;i++)this.i.push(base+idx.array[i]);
    else for(let i=0;i<p.count;i++)this.i.push(base+i);
    return this;
  }
  box(c,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0,tile=1){
    return this.add(unitBox,c,x,y,z,rx,ry,rz,sx,sy,sz,1/tile,1/tile,'stone');
  }
  ball(c,x,y,z,sx,sy=sx,sz=sx,rx=0,ry=0,rz=0,detail=true,mat=0){
    return this.add(detail?sphere:smallBall,c,x,y,z,rx,ry,rz,sx,sy,sz,1,1,mat);
  }
  cyl(c,x,y,z,rb,rt,h,sides=12,rx=0,ry=0,rz=0,tile=1,mode=0){
    return this.add(cylinder(rt/rb,sides),c,x,y,z,rx,ry,rz,rb,h,rb,TAU*rb/tile,h/tile,mode);
  }
  rod(c,a,b,r1,r2=r1,sides=8,tile=1,mode=0){
    return this.cyl(c,(a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5,r1,r2,a.distanceTo(b),sides,align(a,b),0,0,tile,mode);
  }
  // Ring lofts, [y, half-width, half-depth, x offset, z offset].
  loft(c,rings,steps=16,mode=0,func,closed=true,st=0,end=TAU,tile=1){
    const g=loft(rings,steps,func,closed,st,end);
    this.add(g,c,0,0,0,0,0,0,1,1,1,tile,tile,mode);
    return this;
  }
  quad(a,b,c,d,col,uv=1,flip=false,mat=0){
    const norm=V().subVectors(b,a).cross(V().subVectors(c,a)).normalize();
    if(flip)norm.negate();
    const base=this.p.length/3;
    let j=0;
    for(const p of [a,b,c,d]){
      const u=j===0||j===3?0:a.distanceTo(b)/uv,v=j<2?0:a.distanceTo(d)/uv;
      this.vert(p.x,p.y,p.z,norm.x,norm.y,norm.z,u,v,color(col),mat);j++;
    }
    this.indices(base,base+1,base+2,base+3,flip);return this;
  }
  indices(a,b,c,d,flip=false){
    if(flip)this.i.push(a,d,b,b,d,c);else this.i.push(a,b,d,b,c,d);
  }
  geo(extra=false){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    if(extra)g.setAttribute('materialId',new T.Float32BufferAttribute(this.custom,1));
    g.setIndex(this.i);
    return g;
  }
  mesh(parent,material=this.mat,extra=false){
    const mesh=new T.Mesh(this.geo(extra),material);
    if(parent)parent.add(mesh);
    return mesh;
  }
}
export function loft(rings,steps=16,func,closed=true,st=0,end=TAU){
  const g=new T.BufferGeometry(),p=[],uv=[],idx=[],w=steps+1,h=rings.length;
  for(let j=0;j<h;j++){
    const [y,rx,rz=rx,ox=0,oz=0]=rings[j];
    for(let i=0;i<=steps;i++){
      const u=i/steps,v=j/(h-1),a=st+(end-st)*u;
      const point=V(ox+rx*sin(a),y,oz+rz*cos(a));
      if(func)func(point,a,j,u,v);
      p.push(point.x,point.y,point.z);uv.push(u,v);
      if(j&&i){
        const k=i+j*w;
        idx.push(k-w-1,k-w,k-1,k-1,k-w,k);
      }
    }
  }
  if(closed)for(let i=2;i<steps;i++){
    const k=w*(h-1);
    idx.push(0,i,i-1,k,k+i-1,k+i);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();
  // Smooth the UV seam while leaving cut edges intact.
  if(end-st>=TAU){
    const n=g.attributes.normal;
    for(let j=0;j<h;j++){
      const a=j*w,b=a+steps,t=V().fromBufferAttribute(n,a).add(V().fromBufferAttribute(n,b)).normalize();
      n.setXYZ(a,t.x,t.y,t.z);n.setXYZ(b,t.x,t.y,t.z);
    }
  }
  return g;
}
export class Scenery{
  constructor(parent,span=24){this.parent=parent;this.span=span;this.map={};this.count=0;}
  // Some props have a hand-built second silhouette for the light renderer.
  // Keep these out of the batches that are simplified by the mesh reducer.
  pair(name,x,z,opts){
    return this.batch(name,x,z,opts,true);
  }
  batch(name,x=0,z=0,opts,paired=false){
    const key=[name,Math.floor(x/this.span+.5),Math.floor(z/this.span+.5),JSON.stringify(opts),paired].join('/');
    if(!this.map[key]){
      this.map[key]=new Batch(surface(name,opts));
      this.map[key].kind=opts?.kind||'building';
      if(paired)this.map[key].coarse=new Batch();
    }
    return this.map[key];
  }
  done(){
    for(const b of Object.values(this.map)){
      if(!b.i.length)continue;
      this.count+=b.i.length/3;
      const obj=b.mesh(this.parent);
      obj.userData.kind=b.kind;
      if(b.coarse?.i.length)obj.userData.performance=b.coarse.geo();
    }
    this.map={};
  }
}
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
export function tube(b,c,points,r,n=5,mode=0,segments=points.length*2){
  b.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),segments,r,n,false),c,0,0,0,0,0,0,1,1,1,1,1,mode);
}
