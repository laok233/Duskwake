import * as T from 'three';
import {MeshoptSimplifier as simplify} from 'meshoptimizer/simplifier';
import {min,max,clamp} from './math.js';

const lowGeo=new WeakMap(),distantGeo=new WeakMap(),lowMaterial=new WeakMap();
let ready=false;
export async function prepareDetail(){
  if(!simplify.supported)return;
  try{await simplify.ready;ready=true;}catch{}
}
function reduced(geo,kind,focus=0,distant=false){
  const cache=distant?distantGeo:lowGeo;
  if(cache.has(geo))return cache.get(geo);
  const a=geo.attributes,pos=a.position;
  if(!geo.index||!ready||!pos||geo.index.count<240)return geo;
  const g=new T.BufferGeometry();
  for(let name in a)g.setAttribute(name,a[name]);
  let idx=geo.index.array;
  if(kind==='plant'){
    const filtered=[];
    for(let i=0;i<idx.length;i+=6){
      const offset=idx[i]*4;
      const foliage=a.spec.array[offset+3];
      const isLeaf=foliage===4||foliage===5;
      // Preserve color accents. Thin the many grass clusters before drawing
      // any pixels, especially where the camera looks along a slope.
      const period=isLeaf?5:foliage===3||foliage===6?3:7;
      if(i%(6*period)===0){
        filtered.push(idx[i],idx[i+1],idx[i+2],idx[i+3],idx[i+4],idx[i+5]);
      }
    }
    g.setIndex(filtered);
  }else{
    const frac=kind==='snow'?.233:kind==='glacier'?.19:kind==='ground'?(distant?.078:.199):kind==='actor'?(focus===2?.335:focus?.291:.132):.148;
    let target=max(18,Math.floor(idx.length/3*frac)*3);
    const original=new Uint32Array(idx);
    const tiled=kind==='ground'||kind==='snow'||kind==='glacier';
    // Connected edge collapses keep eyes, ornaments, scales and the weapon
    // separate. Grid welding here blended metal into fire and cape fabric.
    const [indices]=kind==='actor'?
      simplify.simplify(original,pos.array,3,target,focus?.035:.08,['Permissive']):kind==='ground'?
      // Preserve the path and paving weights on the dirt tiles. Borders
      // remain identical even where adjacent tiles use different levels.
      simplify.simplifyWithAttributes(original,pos.array,3,a.color.array,3,
        [.022,.017,0],null,target,distant?.028:.006,['LockBorder']):tiled?
      simplify.simplify(original,pos.array,3,target,kind==='snow'?.009:.03,['LockBorder']):
      simplify.simplifySloppy(original,pos.array,3,null,target,.042);
    if(indices.length<15)return geo;
    g.setIndex(new T.BufferAttribute(indices,1));
  }
  g.boundingSphere=geo.boundingSphere;
  cache.set(geo,g);cache.set(g,g);
  return g;
}

const lowShared=`
  uniform vec3 sunDir,tint,firePos,fireColor;
  uniform float storm,stars;
  uniform mat4 lightMatrix;
  uniform highp sampler2D shadeMap;
  varying vec2 uv0;varying vec3 C;
  varying float fog;
  vec3 simple(vec3 p,vec3 n){
    if(p.x< -270.){
      vec3 d=firePos-p;
      return vec3(.401,.585,.754)*(.79+n.y*.348+.924*max(0.,dot(n,sunDir)))+fireColor*max(0.,2./(1.+dot(d,d))-.076);
    }
    if(p.x>1350.){
      vec3 proj=(lightMatrix*vec4(p,1.)).xyz*.5+.5;
      float shade=step(proj.z-.00097,texture2D(shadeMap,proj.xy).r);
      vec3 d=firePos-p;
      return vec3(.46,.547,.66)+n.y*.159+vec3(1.09,.947,.733)*max(0.,dot(n,sunDir))*shade+fireColor*max(0.,2./(1.+dot(d,d))-.074);
    }
    if(p.x>810.){
      return vec3(.405,.391,.49)*(.95+n.y*.38)+vec3(1.28,.783,.5)*max(0.,dot(n,sunDir))+
        vec3(.664,.165,.046)*(1.-n.y*.76)*(1.-n.y*.76);
    }
    if(p.x>270.){
      vec3 d=firePos-p;
      return vec3(.32,.54,.73)*(.749+n.y*.43+.37*max(0.,dot(n,sunDir)))+fireColor*max(0.,2./(1.+dot(d,d))-.076);
    }
    vec3 proj=(lightMatrix*vec4(p,1.)).xyz*.5+.5;
    float f=step(proj.z-.00073,texture2D(shadeMap,proj.xy).r);
    float dir=max(dot(n,sunDir),0.);
    vec3 d=firePos-p;
    vec3 lamp=fireColor*max(0.,2./(1.+dot(d,d))-.076);
    return (vec3(.454,.521,.56)+n.y*.18+vec3(1.11,.902,.614)*f*(.084+dir)+lamp)*tint;
  }
`;
const lowFrag=`
  varying vec2 uv0;varying vec3 C;varying float fog;uniform float storm,stars;
  vec4 light(vec3 col){
    if(cameraPosition.x< -270.)return vec4(mix(col,mix(vec3(.256,.433,.571),vec3(.19,.179,.41),storm),fog*.91),1.);
    if(cameraPosition.x>1350.)return vec4(mix(col,vec3(.62,.752,.808),fog*.74),1.);
    if(cameraPosition.x>810.)return vec4(mix(col,vec3(.648,.253,.203),fog*.75),1.);
    if(cameraPosition.x>270.)return vec4(mix(col,vec3(.105,.235,.32),fog*.91),1.);
    return vec4(mix(col,mix(mix(vec3(.836,.735,.558),vec3(.291,.223,.267),storm),vec3(.161,.258,.401),stars),fog*.844),1.);
  }`;
function material(m,type){
  if(lowMaterial.has(m))return lowMaterial.get(m);
  const opts={side:m.side,uniforms:m.uniforms};
  if(type==='pool'){
    opts.vertexShader=`
      varying vec3 p;
      void main(){
        p=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`;
    opts.fragmentShader=`
      uniform float time;
      uniform sampler2D stone,rough;
      uniform vec3 lanternLight[5],heroPos,contactPos;
      varying vec3 p;
      void main(){
        vec2 st=p.xz*vec2(1.,-1.)*.243;
        vec3 tile=texture2D(stone,st).rgb;
        vec2 ripple=texture2D(rough,p.xz*.19+time*.029).rg-.5;
        vec3 v=cameraPosition-p;
        float mist=clamp(.015*(length(v)-3.),0.,.93);
        v=normalize(v);
        vec3 r=reflect(-v,normalize(vec3(.26*ripple.x,1.,.32*ripple.y)));
        float fresnel=(1.-v.y)*(1.-v.y);
        vec3 lit=tile*vec3(.373,.655,.791);
        vec2 wet=p.xz+8.*r.xz/max(.06,r.y);
        vec2 shine=.5+.5*cos(wet*vec2(.714,.645));
        float glimmer=shine.y*shine.y*shine.x*shine.x;
        vec3 water=vec3(.088,.219,.31)+glimmer*glimmer*vec3(.122,.506,.72);
        for(int j=0;j<3;j++){
          vec3 dst=lanternLight[j]-p;
          float d2=dot(dst,dst);
          float power=max(0.,dot(dst,r)*inversesqrt(d2+.001));
          power*=power;power*=power;power*=power;power*=power;
          vec3 flame=vec3(1.,.472,.119);
          water+=flame*power*min(1.43,74./d2);
          lit+=tile*flame*max(0.,8.5/(d2+2.)-.047);
        }
        vec3 sum=mix(lit,water,.093+.49*fresnel);
        float radius=distance(p.xz,vec2(540.,-60.));
        if(radius<16.25){
          float arc=1.-smoothstep(.007,.032,abs(fract(radius*.435)-.5));
          sum+=arc*vec3(.11,.38,.45);
        }
        vec2 a=p.xz-heroPos.xz,b=p.xz-contactPos.xz;
        sum*=1.-.633*max(exp(-dot(a,a)*1.76),exp(-dot(b,b)*1.32));
        gl_FragColor=vec4(mix(sum,vec3(.109,.251,.337),mist),1.);
      }`;
  }else if(type==='snow'){
    // Keep the paving mask per pixel. Simplification can turn a whole plaza
    // into two flat triangles, with all four corners outside the pavement.
    opts.vertexShader=lowShared+`
      attribute float rim;varying float bank;
      void main(){
        float d=distance(position,cameraPosition);
        vec3 p=(lightMatrix*vec4(position,1.)).xyz*.5+.5;
        float direct=step(p.z-.0017,texture2D(shadeMap,p.xy).r);
        vec3 N=normalize(normal);
        float s=max(0.,dot(N,sunDir));
        C=vec3(.373,.489,.707)*(.94+.371*N.y)+vec3(.49,.65,.76)*direct*s;
        vec3 lamp=firePos-position;
        C+=fireColor*max(0.,2./(1.+dot(lamp,lamp))-.063);
        C*=mix(vec3(1.),vec3(.91,.814,1.04),storm);
        bank=rim;uv0=position.xz;
        fog=clamp(.013*(d-3.),0.,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`;
    opts.fragmentShader=lowFrag+`
      uniform sampler2D stone,grain;
      uniform vec3 heroPos,contactPos;
      varying float bank;
      void main(){
        vec2 q=uv0,u=q+vec2(540.,0.);
        float plaza=min(length(u+vec2(0.,42.))-7.,length(u+vec2(0.,2.))-4.);
        float path=max(-u.y-57.,max(u.y+38.,abs(u.x)-2.87));
        float paveWeight=min(length(u+vec2(0.,75.))-16.6,min(plaza,path));
        float ice=texture2D(grain,q*.217).r;
        vec3 tile=texture2D(stone,q*.13053).rgb*vec3(.743,.932,1.232);
        vec3 frost=vec3(.466,.535,.656)+vec3(.47)*(ice-.245);
        float road=1.-smoothstep(-.416,.32,paveWeight+ice*2.7-1.);
        vec3 c=mix(frost,tile,road*(.63+.37*smoothstep(.15,.43,ice)));
        c=mix(vec3(.267,.344,.447)*(.5+ice),c,smoothstep(-.39,.19,bank));
        vec2 a=q-heroPos.xz,b=q-contactPos.xz;
        c*=1.-.633*max(exp(-dot(a,a)*1.76),exp(-dot(b,b)*1.32));
        gl_FragColor=light(c*C);
      }`;
  }else if(type==='plant'){
    opts.vertexShader=m.userData.cardVertex
      .replace('38.+spec.y*20.','19.+spec.y*9.').replace('27.+spec.y*12.','12.+spec.y*6.')
      .replace('void main(){',`varying float haze;uniform mat4 lightMatrix;
        uniform highp sampler2D shadeMap;void main(){`)
      .replace('gl_Position=',`
        vec3 uvw=(lightMatrix*vec4(pos+vec3(0.,.094,0.),1.)).xyz*.5+.5;
        float light=step(uvw.z-.0005,texture2D(shadeMap,uvw.xy).r);
        col*=vec3(.628,.647,.716)+light*vec3(.714,.611,.43);
        haze=clamp((pos.x>1350.?.0038:.013)*(dis-4.),0.,.812);
        gl_Position=`);
    opts.fragmentShader=`
      uniform sampler2D atlas;uniform vec3 tint;uniform float stars;
      varying vec3 pos,col;
      varying vec2 uv0;varying float vl,id,haze;
      void main(){
       vec4 leaf=texture2D(atlas,uv0);
       vec2 cell=abs(fract(uv0*vec2(4.,2.))-.5);
       if(leaf.a<.32||max(cell.x,cell.y)>.476)discard;
       vec3 c=col*(.46+.76*leaf.r)*(id>3.5&&id<5.5?1.08:.436+1.103*vl);
       if(abs(id-3.)<.1||abs(id-6.)<.1)
         c=mix(vec3(.176,.219,.079)*(.42+vl),c,smoothstep(.04,.237,leaf.r-leaf.g));
       vec3 sky=pos.x>1350.?vec3(.593,.742,.817):mix(vec3(.826,.716,.535),vec3(.161,.258,.401),stars);
       gl_FragColor=vec4(mix(c*tint,sky,haze),1.);
      }`;
  }else if(type==='ground'){
    opts.vertexShader=lowShared+`
      attribute vec3 color;varying vec2 mixUV;
      void main(){
        C=simple(position,normal)*color.z;
        uv0=position.xz*vec2(1.,-1.);
        mixUV=color.xy;
        fog=clamp(.015*(distance(position,cameraPosition)-3.),0.,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`;
    opts.fragmentShader=lowFrag+`
      uniform sampler2D trail,meadow,pave;
      uniform vec3 heroPos,contactPos;
      varying vec2 mixUV;
      void main(){
        vec3 c=mix(texture2D(meadow,(uv0+2.)*.205).rgb*vec3(.876,.827,.681),
          texture2D(trail,uv0*.327).rgb*1.287,mixUV.x);
        c=mix(c,texture2D(pave,uv0*.19).rgb,mixUV.y);
        vec2 a=uv0-heroPos.xz*vec2(1.,-1.);
        vec2 b=uv0-contactPos.xz*vec2(1.,-1.);
        float dark=1.-.656*max(exp(-dot(a,a)*1.76),exp(-dot(b,b)*1.32));
        gl_FragColor=light(c*C*dark);
      }`;
  }else if(type==='actor'){
    opts.vertexShader=lowShared+`
      attribute vec3 color;attribute float materialId;
      varying float id;
      uniform float flash,threat,phase;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        vec3 n=normalize(mat3(modelMatrix)*normal);
        vec3 v=normalize(cameraPosition-p);
        vec3 l=color*(vec3(.55,.617,.683)+n.y*.2+max(0.,dot(n,sunDir))*vec3(1.,.865,.61));
        if(materialId==1.||materialId==2.||materialId==8.){
          l+=vec3(.84,.868,.88)*(.226*max(reflect(-v,n).y,0.)+.69*pow(max(0.,dot(n,normalize(sunDir+v))),18.)+.31*pow(1.-clamp(dot(n,v),0.,1.),2.));
        }
        if(p.x>810.&&p.x<=1350.)l=l*vec3(1.,.839,.77)+vec3(.48,.12,.028)*color*(1.-n.y);
        if(materialId==6.||materialId==7.)l=color*1.68;
        C=l*mix(vec3(1.),vec3(.71,.81,1.),stars)+flash*.72+vec3(.73,.18,.03)*(threat+phase*.21);
        uv0=uv;id=materialId;
        fog=clamp((p.x>1350.?.0048:.015)*(distance(p,cameraPosition)-3.),0.,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`;
    opts.fragmentShader=lowFrag+`
      varying float id;
      uniform sampler2D textile;
      uniform vec3 thread;
      uniform float fade;
      void main(){
        if(fade<.999 && fract(52.982*.01*dot(floor(gl_FragCoord.xy),vec2(.195,.791)))>fade)discard;
        vec3 c=C;
        if(abs(id-5.)<.1){vec4 mask=texture2D(textile,uv0);if(mask.a<.47)discard;c=mix(C*mask.r*1.33,thread,mask.g*.9);}
        gl_FragColor=light(c);
      }`;
  }else{
    const albedo=m.uniforms.albedo.value;
    const masonry=albedo&&albedo.name!=='bark_brown_02';
    opts.vertexShader=lowShared+`
      attribute vec3 color;varying vec3 eye;
      void main(){
        vec3 p=(modelMatrix*vec4(position,1.)).xyz;
        eye=p-cameraPosition;
        uv0=uv;C=color*simple(p,normalize(mat3(modelMatrix)*normal));
        fog=clamp((p.x>1350.?.0048:.011)*(distance(p,cameraPosition)-3.),0.,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`;
    opts.fragmentShader=lowFrag+`
      uniform sampler2D albedo;varying vec3 eye;
      uniform vec3 heroPos;
      void main(){
        ${m.fragmentShader.includes('vec3 toHero=')?`
          vec3 toHero=heroPos+vec3(0.,1.21,0.)-cameraPosition;
          if(length(eye)<length(toHero)+.18&&(length(eye)<1.76||length(cross(eye,normalize(toHero)))<1.38))discard;`:''}
        // Welding UV seams in the distant stonework must not stretch a
        // single texel across a column. Project against the dominant plane.
        ${masonry?`
        vec3 n=abs(cross(dFdx(eye),dFdy(eye)));
        vec3 world=eye+cameraPosition;
        vec2 st=n.y>max(n.x,n.z)?world.xz*vec2(1.,-1.):n.z>n.x?world.xy:world.zy;
        gl_FragColor=light(C*texture2D(albedo,st*.316).rgb);
        `:'gl_FragColor=light(C'+(albedo?'*texture2D(albedo,uv0).rgb':'')+');'}

      }`;
  }
  const low=new T.ShaderMaterial(opts);
  lowMaterial.set(m,low);return low;
}
function typeOf(obj){
  if(obj.userData.landscape)return obj.userData.landscape;
  if(obj.geometry.attributes.spec)return 'plant';
  const u=obj.material.uniforms;
  if(!u)return;
  if(u.meadow)return 'ground';
  if(u.albedo)return 'prop';
  if(u.textile)return 'actor';
}
export function switchMesh(obj,low,reduce=low,focus=0){
  if(!obj.isMesh)return;
  const kind=typeOf(obj);
  if(!kind)return;
  const data=obj.userData;
  if(!data.qualityMat)data.qualityMat=obj.material;
  if(obj.geometry!==data.active&&obj.geometry!==data.base)data.base=obj.geometry;
  obj.material=low&&kind!=='glacier'?material(data.qualityMat,kind):data.qualityMat;
  obj.geometry=data.active=reduce&&!data.cloak?(data.performance||reduced(data.base,kind,focus)):data.base;
}
function insideCutoff(obj,p,cutoff){
  const g=obj.geometry;
  if(!g.boundingSphere)g.computeBoundingSphere();
  const b=g.boundingSphere;
  return (b.center.x-p.x)**2+(b.center.z-p.z)**2<(cutoff+b.radius)**2;
}
export function configureProps(g,low){
  // Some moving scenery (e.g. the sluice bridge) has several parent groups.
  // Limit recursion to the dedicated scenery trees, never live actor rigs.
  g.traverse(o=>switchMesh(o,low));
}
export function setDetail(r,low){
  if(r.lightweight===low)return;
  r.lightweight=low;
  for(let obj of r.world.children)if(obj.userData.kind!=='scree')switchMesh(obj,low);
  for(const obj of r.fx.children){
    if(obj.userData.banner)obj.geometry=obj.userData.banner[+low];
    if(!obj.isGroup)continue;
    if(obj.userData.scenery)configureProps(obj,low);
    else for(const child of obj.children)switchMesh(child,low);
  }
  for(let obj of r.plants.children)switchMesh(obj,low);
}
function importance(model,obj){
  if(model.hero)return 2;
  return obj===model.head||obj===model.lower||obj===model.weapon?1:0;
}
export function setActorDetail(model,low,far){
  if(model.low===low&&model.far===far&&model.savedWeapon===model.weaponId)return;
  model.low=low;model.far=far;model.savedWeapon=model.weaponId;
  model.unit.traverse(obj=>switchMesh(obj,low||far,low||far,importance(model,obj)));
}
export function cull(r,p){
  for(let obj of r.world.children){
    const kind=obj.userData.kind;
    obj.visible=!r.lightweight||kind!=='scree'&&insideCutoff(obj,p,kind==='building'?99:kind==='wood'?44:kind==='rock'?21:42);
    if(obj.visible&&r.lightweight&&obj.material.uniforms?.meadow){
      const data=obj.userData,c=obj.geometry.boundingSphere.center;
      const range=data.distant?20:23;
      data.distant=(c.x-p.x)**2+(c.z-p.z)**2>range*range;
      obj.geometry=data.active=reduced(data.base,'ground',0,data.distant);
    }
  }
  for(let obj of r.plants.children)obj.visible=insideCutoff(obj,p,obj.userData.grass?(r.lightweight?16:45):r.lightweight?36:78);
}

// Populate the same weak caches used by switchMesh without mutating visible
// scene objects. Actor meshes have priority over terrain and foliage.
export function warmDetail(r,models,stop){
  if(!ready)return;
  const jobs=[];
  function prepare(obj,focus=0){
    if(!obj.isMesh||obj.userData.cloak)return;
    const type=typeOf(obj),data=obj.userData;
    if(type)jobs.push(()=>{
      if(type!=='glacier')material(data.qualityMat||obj.material,type);
      if(!data.performance)reduced(data.base||obj.geometry,type,focus);
      if(type==='ground')reduced(data.base||obj.geometry,type,0,true);
    });
  }
  for(const model of models.values())model.unit.traverse(obj=>prepare(obj,importance(model,obj)));
  for(const o of r.world.children)if(o.userData.kind!=='scree')prepare(o);
  for(const o of r.plants.children)prepare(o);
  for(const o of r.fx.children)if(o.isGroup)for(const child of o.children)prepare(child);
  let i=0;
  const defer=cb=>window.requestIdleCallback?requestIdleCallback(cb,{timeout:100}):setTimeout(cb,16);
  function slice(){
    if(stop()||r.lightweight)return;
    const end=performance.now()+7;
    while(i<jobs.length&&performance.now()<end)jobs[i++]();
    if(i<jobs.length)defer(slice);
  }
  defer(slice);
}
