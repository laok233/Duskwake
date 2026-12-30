import * as T from 'three';
import {U,fragmentLight,textures} from './render.js';
import {sin,cos,hypot,PI,TAU,rand,mix,min,max,clamp,smooth,noise,fbm,abs} from './math.js';
import {WX,windEdge,windHeight,windRoad} from './windland.js';
import {V,Batch} from './geometry.js';

// The open sea wraps the island. Distant headlands are projected by view
// angle. The near water is a plane so parallax and glints follow the rider.
const vista=`
  uniform sampler2D seascape;
  vec3 horizon(vec3 dir){
    float angle=atan(dir.x,-dir.z)*.15915494;
    float a=fract(.34+angle);
    float h=asin(clamp(dir.y,-1.,1.));
    float v=.264+1.156*(h+.021);
    float edge=smoothstep(.72,.93,v);
    vec3 c=textureLod(seascape,vec2(.043+.882*a,clamp(v,.004,.954)),.24).rgb;
    if(a<.126){
      vec3 other=textureLod(seascape,vec2(.925+.46*a,clamp(v,.004,.954)),.24).rgb;
      c=mix(other,c,smoothstep(.0,.126,a));
    }
    c=mix(c,vec3(.118,.351,.627),edge);
    return c;
  }
`;
export function seaSky(parent){
  const u={...U,seascape:{value:textures.windmere},ripples:{value:textures.rock_surface}};
  const sky=new T.Mesh(new T.BoxGeometry(3,3,3),new T.ShaderMaterial({
    uniforms:u,side:T.BackSide,depthWrite:false,
    vertexShader:`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:vista+`
    varying vec3 ray;
    void main(){
      vec3 v=normalize(ray);
      vec3 c=horizon(v);
      gl_FragColor=vec4(c,1.);
    }`
  }));
  sky.frustumCulled=false;sky.renderOrder=9900;parent.add(sky);
  const sea=new T.Mesh(new T.PlaneGeometry(1012,1012,1,1),new T.ShaderMaterial({
    uniforms:u,depthWrite:true,
    vertexShader:`
    varying vec3 world;
    void main(){
      vec4 v=modelMatrix*vec4(position,1.);
      world=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;
    }`,
    fragmentShader:vista+`
    varying vec3 world;
    uniform sampler2D ripples;
    uniform float time;
    void main(){
      vec3 dir=normalize(world-cameraPosition);
      vec2 uv=world.xz*vec2(.038,.081);
      vec2 a=texture2D(ripples,uv+vec2(.012,.029)*time).rg;
      vec2 b=texture2D(ripples,uv.yx*2.7+vec2(.069,-.012)*time).rg;
      float r=a.r+b.g-.97;
      vec3 refl=normalize(vec3(dir.x,-dir.y+.21*r,dir.z));
      vec3 tint=mix(vec3(.042,.29,.45),vec3(.164,.636,.712),.48+r*.77);
      float light=dot(refl,normalize(vec3(-.532,.398,-.914)));
      float sunlight=smoothstep(.873,1.,light);
      vec3 c=tint+vec3(.98,.867,.619)*sunlight*(.138+smoothstep(.121,.268,r));
      c=mix(c,horizon(refl)*.88,.21);
      c=mix(c,horizon(dir),smoothstep(122.,322.,distance(world,cameraPosition)));
      gl_FragColor=vec4(c,1.);
    }`
  }));
  sea.rotation.x=-PI/2;sea.position.set(WX,-4.88,-111);parent.add(sea);
  const lake=new T.Mesh(new T.CircleGeometry(1,96),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:sea.material.vertexShader,
    fragmentShader:fragmentLight+vista+`
      varying vec3 world;
      uniform sampler2D ripples;
      void main(){
        vec3 dir=normalize(world-cameraPosition);
        vec2 st=(world.xz-vec2(1589.,-101.))/vec2(32.,28.);
        vec2 offset=world.xz-heroPos.xz;
        float d=length(offset),pool=length(st);
        float rip=sin(d*16.-time*9.15)*exp(-1.27*d)*smoothstep(.049,.46,d);
        vec2 uv=world.xz*vec2(.117,.181);
        vec2 n=texture2D(ripples,uv+time*vec2(-.011,.032)).rg-.51;
        n+=.61*(texture2D(ripples,uv*2.7+time*vec2(.031,.012)).gr-.49);
        n+=offset/(.015+d)*rip*2.1;
        vec3 refl=reflect(dir,normalize(vec3(.138*n.x,1.,.139*n.y)));
        float glint=pow(max(0.,dot(refl,sunDir)),128.);
        float v=pow(clamp(1.+dir.y,.0,1.),3.);
        vec3 bed=mix(vec3(.067,.39,.455),vec3(.373,.544,.348),smoothstep(.56,.998,pool));
        vec3 c=mix(bed,horizon(refl)*.903,.24+.582*v)*(.81+.19*shade(world+vec3(0.,.26,0.)));
        c*=contactShade(world);
        c+=vec3(.961,.84,.586)*glint+.84*max(.0,rip);
        float opacity=(.639+.31*v+.173*glint)*(1.-smoothstep(.878,1.129,pool+n.r*.081));
        gl_FragColor=vec4(air(c,world),opacity);
      }`
  }));
  lake.rotation.x=-PI/2;lake.scale.set(36.8,32.2,1);lake.position.set(WX-31,4.84,-101);
  lake.renderOrder=1;parent.add(lake);
}

// Store the road and meadow weights separately from the height mesh so
// ruts and wheel tracks remain continuous at coarse detail.
function paintFields(){
  const side=768,data=new Uint8Array(side*side*4);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const u=i*.5-191.75,z=j*.5-311.75,k=4*(i+j*side);
    const d=windRoad(u,z);
    const wide=1.89+.37*noise(u*.19,z*.23)+.179*noise(u*.681,z*.62);
    const clearing=max(smooth(8,3,hypot(u-44,z+108)),smooth(19,15,hypot(u+18,z+250)),smooth(9,5,hypot(u+103,z+121)));
    const rut=min(1,max(.69+.26*smooth(.52,.12,abs(d-.894)),clearing));
    const trail=max(rut*smooth(wide+.69,wide-.47,d),clearing);
    const green=clamp(.454+.616*fbm(u*.033,z*.039)+.177*noise(u*.088,z*.081));
    const patch=clamp(.49+.481*noise(u*.159,z*.177)+.112*noise(u*1.14,z*1.24));
    data[k]=trail*255;data[k+1]=green*255;data[k+2]=patch*255;data[k+3]=255;
  }
  const map=new T.DataTexture(data,side,side);
  map.needsUpdate=true;map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  return map;
}
function fieldMat(){
  return new T.ShaderMaterial({
    uniforms:{...U,soil:{value:textures.stony_dirt_path},
      turf:{value:textures.grass_path_3},fields:{value:paintFields()},crag:{value:textures.rock_face_04}},
    vertexShader:`
    varying vec3 pos,N;
    void main(){
      pos=position;N=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:fragmentLight+`
      uniform sampler2D turf,soil,fields,crag;
      varying vec3 pos,N;
      void main(){
        vec3 n=normalize(N);
        vec2 st=pos.xz*.19;
        vec3 maps=texture2D(fields,(pos.xz-vec2(1428.,-312.))/384.).rgb;
        vec3 grass=texture2D(turf,st).rgb;
        vec3 gravel=texture2D(soil,st*1.48).rgb;
        float path=smoothstep(.158,.803,maps.r+(grass.r-gravel.r)*.43);
        float grain=dot(grass,vec3(.35,.52,.13));
        vec3 color=mix(vec3(.346,.405,.148),vec3(.831,.611,.196),smoothstep(.198,.753,maps.g));
        float tintLevel=(.911+.244*maps.b);
        vec3 turfCol=color*(.276+grain*1.37)*tintLevel;
        vec3 trail=gravel*vec3(1.43,1.34,1.11);
        vec3 c=mix(turfCol,trail,path);
        if(n.y<.85){
          vec3 stone=texture2D(crag,vec2(pos.x+pos.z,pos.y)*.109).rgb;
          c=mix(stone*vec3(1.39,1.35,1.2),c,smoothstep(.369,.844,n.y));
        }
        float f=shade(pos+vec3(.0,.091,.0));
        c=illuminate(c,pos,n,f);
        c*=mix(1.,contactShade(pos),.85);
        gl_FragColor=vec4(air(c,pos),1.);
      }`
  });
}

// On software renderers, sample broad lighting at patch vertices. Keep
// paths, contact shadows and the fine grass pattern at pixel resolution.
function fastField(uniforms){
  return new T.ShaderMaterial({uniforms,
    vertexShader:`
    varying vec3 pos,L,sc;
    varying float fog;
    uniform mat4 lightMatrix;
    uniform float time;
    uniform vec3 sunDir;
    void main(){
      pos=position;
      sc=(lightMatrix*vec4(pos+vec3(0.,.177,0.),1.)).xyz*.5+.5;
      float sun=sin(dot(pos.xz,vec2(.093,.056))+time*.177)+.76*cos(dot(pos.xz,vec2(.073,-.098))+time*.143);
      L=vec3(normal.y,max(dot(normal,sunDir),0.)*(.54+.46*smoothstep(-1.65,-.62,sun)),smoothstep(.324,.87,normal.y));
      fog=clamp(.0037*(distance(pos,cameraPosition)-4.),0.,.773);
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
    fragmentShader:`
      uniform sampler2D turf,soil,fields;
      uniform highp sampler2D shadeMap;
      uniform vec3 heroPos,contactPos;
      varying vec3 pos,L,sc;
      varying float fog;
      void main(){
        vec3 maps=texture2D(fields,(pos.xz-vec2(1428.,-312.))/384.).rgb;
        vec2 st=pos.xz*.19;
        vec3 grass=texture2D(turf,st).rgb;
        vec3 gravel=texture2D(soil,st*1.48).rgb;
        float path=smoothstep(.158,.803,maps.r+(grass.r-gravel.r)*.43);
        vec3 color=mix(vec3(.346,.405,.148),vec3(.831,.611,.196),smoothstep(.198,.753,maps.g));
        float grassLight=(.276+dot(grass,vec3(.48,.71,.18)))*(.911+.244*maps.b);
        vec3 c=mix(color*grassLight,gravel*vec3(1.43,1.34,1.11),path);
        c=mix(gravel.g*vec3(1.61,1.623,1.581),c,L.z);
        vec3 ambient=vec3(.439,.52,.658)+L.x*vec3(.169,.173,.108);
        float light=step(sc.z-.00068,texture2D(shadeMap,sc.xy).r);
        vec3 a=pos-heroPos,b=pos-contactPos;
        float contact=1.-.52*max(0.,1.-1.658*min(dot(a,a),dot(b,b)));
        c*=contact*(ambient+vec3(1.09,.995,.795)*light*L.y);
        gl_FragColor=vec4(mix(c,vec3(.622,.759,.828),fog),1.);
      }`
  });
}
import {SIDE,W,H,patchIndices} from './hillgrid.js';
function surface(x,z){
  const d=windEdge(x,z);
  if(d< -4.1)return -9;
  return mix(-9,windHeight(x,z),smooth(-4.1,-.38,d));
}

export function rollingHills(parent,camera){
  const mat=fieldMat(),cheap=fastField(mat.uniforms),tiles=[],lookup=new Map();
  const x0=WX-7*SIDE,z0=-13*SIDE;
  const pos=new Float32Array(W*H*3),norm=new Float32Array(W*H*3),v=V();
  const idx=(i,j)=>(i+W*j)*3;
  for(let i=0;i<W;i++)for(let j=0;j<H;j++){
    const n=idx(i,j);
    pos[n]=x0+i;pos[n+1]=surface(x0+i,z0+j);pos[n+2]=z0+j;
  }
  for(let i=0;i<W;i++)for(let j=0;j<H;j++){
    const n=idx(i,j);
    if(i===0||j===0||i===W-1||j===H-1){norm[n+1]=1;continue;}
    v.set(pos[n-2]-pos[n+4],2,pos[n-3*W+1]-pos[n+3*W+1]).normalize().toArray(norm,n);
  }
  for(let col=0;col<14;col++)for(let row=0;row<15;row++){
    const u=col*SIDE,z=row*SIDE,x=x0+u+12,y=z0+z+12;
    const bank=windEdge(x,y);
    if(bank< -26)continue;
    const id=col*32+row,bounds=new T.Box3();
    for(let j=0;j<=SIDE;j++)for(let i=0;i<=SIDE;i++)bounds.expandByPoint(v.fromArray(pos,idx(u+i,z+j)));
    if(bounds.max.y< -6.1)continue;
    const tile={x,z:y,id,offset:u+W*z,bounds,bank:bank<15,step:1};
    tiles.push(tile);lookup.set(id,tile);
  }
  for(const tile of tiles)tile.sides=[-32,1,32,-1].map(di=>lookup.get(tile.id+di));
  // One streamed index buffer for all visible terrain. Reuse it until the
  // frustum crosses a patch boundary or a refinement actually changes.
  const geo=new T.BufferGeometry(),view=new T.Frustum(),matrix=new T.Matrix4();
  const list=new Uint32Array(tiles.length*6*SIDE*SIDE);
  const visible=new T.BufferAttribute(list,1).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.BufferAttribute(norm,3));geo.setIndex(visible);
  const land=new T.Mesh(geo,mat);
  land.frustumCulled=false;parent.add(land);
  return (g,light)=>{
    const p=g.p;
    land.material=light?cheap:mat;
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    let change=false;
    for(const tile of tiles){
      const d=(p.x-tile.x)**2+(p.z-tile.z)**2;
      tile.d=d;
      const level=light?(d<31**2?0:d<49**2?1:d<93**2?2:3):(d<75**2?0:d<138**2?1:2);
      const step=1<<(tile.bank?min(level,2):level);
      const seen=view.intersectsBox(tile.bounds);
      if(tile.seen!==seen||tile.step!==step)change=true;
      tile.step=step;tile.seen=seen;
    }
    if(!change)return;
    tiles.sort((a,b)=>a.d-b.d);
    let k=0;
    for(const {step,sides,offset,seen} of tiles){
      if(!seen)continue;
      const patch=patchIndices(step,...sides.map(side=>min(step,side?.step||8)));
      for(let j=0;j<patch.length;j++)list[k++]=patch[j]+offset;
    }
    geo.setDrawRange(0,k);
    if(k){
      visible.clearUpdateRanges();
      visible.addUpdateRange(0,k);
      visible.needsUpdate=true;
    }
  };
}

