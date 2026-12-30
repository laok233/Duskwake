import * as T from 'three';
import {PX,FX,above,inKiln} from './land.js';
import {WX,inMere} from './windland.js';
import {min,max,sin,cos,PI,clamp,mix} from './math.js';

export const asset=path=>window.localAssets?.[path]||path;
export const textures={};
const maps=['sky','peaks','windmere','rock_face_04','bark_brown_02','castle_brick_01','rustic_stone_wall','monastery_stone_floor','stony_dirt_path','grass_path_3','grey_stone_path','rock_surface'];
export async function preload(onProgress=()=>{}){
  const loader=new T.TextureLoader(), files=maps.concat(maps.slice(3).filter(n=>n!='bark_brown_02'&&n!='rock_surface').map(n=>n+'-n'));
  let n=0;
  await Promise.all(files.map(async name=>{
    const tex=await loader.loadAsync(asset('art/'+name+'.webp'));
    if(!['peaks','sky','windmere'].includes(name)){tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=1;}
    if(Renderer.software&&name!=='sky'&&name!=='peaks')tex.minFilter=T.LinearMipmapNearestFilter;
    tex.name=name;textures[name]=tex;onProgress(++n/files.length);
  }));
}

export const sunDir=new T.Vector3(-.43,.57,-.78).normalize();
export const U={
  time:{value:0},sunDir:{value:sunDir},lightMatrix:{value:new T.Matrix4()},shadeMap:{value:null},
  actorMatrix:{value:new T.Matrix4()},actorMap:{value:null},heroPos:{value:new T.Vector3()},
  firePos:{value:new T.Vector3(1000,-100,0)},fireColor:{value:new T.Vector3(1,.41,.095)},
  contactPos:{value:new T.Vector3()},pulsePos:{value:new T.Vector3()},pulseColor:{value:new T.Vector3()},storm:{value:0},dawn:{value:0},stars:{value:0},mist:{value:1},
  tint:{value:new T.Vector3(1,1,1)},
  lanternLight:{value:Array.from({length:5},()=>new T.Vector3(-500,0,500))}
};
export const fragmentLight=`
  uniform float time,storm,mist,dawn,stars;
  uniform vec3 lanternLight[5],contactPos;
  uniform vec3 sunDir,heroPos,firePos,fireColor,pulsePos,pulseColor,tint;
  uniform mat4 lightMatrix,actorMatrix;
  uniform highp sampler2D shadeMap,actorMap;
  float contactShade(vec3 p){
    vec3 a=p-heroPos;
    vec3 b=p-contactPos;
    return 1.-.594*max(exp(-dot(a,a)*2.71),exp(-dot(b,b)*1.899));
  }
  float shadowPCF(sampler2D tex,vec3 s,float inv,float bias){
    if(min(s.x,s.y)<.002||max(s.x,s.y)>.998)return 1.;
    vec2 d=vec2(inv*.66,inv*.45);
    float h=s.z-bias;
    float a=step(h,texture2D(tex,s.xy+d).r);
    a+=step(h,texture2D(tex,s.xy-d).r);
    a+=step(h,texture2D(tex,s.xy+vec2(-d.y,d.x)).r);
    a+=step(h,texture2D(tex,s.xy+vec2(d.y,-d.x)).r);
    return a*.25;
  }
  float shade(vec3 p){
    vec3 sc=(lightMatrix*vec4(p,1.)).xyz*.5+.5;
    float f=shadowPCF(shadeMap,sc,1./2048.,.00047);
    if(length(p.xz-heroPos.xz)<14.){
      vec3 ac=(actorMatrix*vec4(p,1.)).xyz*.5+.5;
      f=min(f,shadowPCF(actorMap,ac,1./768.,.00091));
    }
    return f;
  }
  vec3 localLight(vec3 p,vec3 n){
    vec3 d=firePos-p;
    vec3 lamp=fireColor*(.5+.5*max(dot(normalize(d),n),0.))*max(0.,2.2/(.9+dot(d,d))-.073);
    d=pulsePos-p;
    vec3 outLight=lamp+pulseColor*max(0.,2.4/(1.3+dot(d,d))-.065);
    if(p.x>270.&&p.x<810.){
      for(int j=0;j<5;j++){
        vec3 rel=lanternLight[j]-p;
        outLight+=vec3(2.42,1.04,.245)*max(0.,5./(2.+dot(rel,rel))-.042)*(.34+.66*max(dot(normalize(rel),n),0.));
      }
    }
    return outLight;
  }
  vec3 illuminate(vec3 color,vec3 p,vec3 normal,float f){
    if(p.x< -270.){
      float l=max(0.,dot(normal,sunDir));
      vec3 ambient=vec3(.373,.489,.707)*(.94+.371*normal.y);
      vec3 moonlight=vec3(.49,.65,.76)*l*f;
      vec3 rimLight=vec3(.146,.241,.322)*pow(1.-clamp(dot(normalize(cameraPosition-p),normal),0.,1.),2.);
      return color*(ambient+moonlight+rimLight+localLight(p,normal))*mix(vec3(1.),vec3(.91,.814,1.04),storm);
    }
    if(p.x>1350.){
      float a=sin(dot(p.xz,vec2(.093,.056))+time*.177)+.76*cos(dot(p.xz,vec2(.073,-.098))+time*.143);
      float sun=smoothstep(-1.65,-.62,a);
      vec3 ambient=vec3(.439,.52,.658)+normal.y*vec3(.169,.173,.108);
      vec3 beam=vec3(1.09,.995,.795)*max(0.,dot(normal,sunDir))*(.53+.47*sun)*f;
      return color*(ambient+beam+localLight(p,normal));
    }
    if(p.x>810.){
      float glow=.94+.055*cos(time*3.1+p.x*.72+p.z*.37)+storm*.42;
      float molten=pow(max(0.,1.-normal.y*.76),2.)*glow;
      vec3 heat=vec3(.69,.169,.049)*molten;
      vec3 ambient=vec3(.424,.408,.52)*(.95+.43*normal.y);
      vec3 back=vec3(1.33,.827,.527)*max(dot(sunDir,normal),0.)*f;
      vec3 v=normalize(cameraPosition-p);
      float rim=pow(1.-clamp(dot(v,normal),0.,1.),3.);
      return color*(ambient+back+heat+localLight(p,normal))+rim*vec3(.192,.117,.099);
    }
    if(p.x>270.){
      float damp=.5+.5*cos(.642*p.z+p.x*.18);
      vec3 cold=vec3(.269,.418,.59)*(.814+normal.y*.43+damp*.25);
      cold+=vec3(.192,.42,.58)*max(0.,dot(normal,normalize(vec3(.39,.91,-.19))))*(.763+.273*cos(p.z*.426));
      cold+=vec3(.404,.727,.858)*pow(max(0.,dot(normalize(cameraPosition-p),-normal)+1.),1.)*.047;
      return color*(cold+localLight(p,normal));
    }
    float lambert=max(0.,dot(normal,sunDir));
    vec3 sky=vec3(.46,.52,.57)+normal.y*vec3(.19,.16,.13);
    vec3 sun=vec3(1.12,.9,.61)*f*(lambert+.085);
    return color*((sky+sun)*tint+localLight(p,normal)*mix(tint,vec3(1.),stars));
  }
  vec3 air(vec3 color,vec3 p){
    vec3 view=p-cameraPosition;
    float d=length(view);
    if(p.x< -270.){
      float mist=1.-exp(-.0091*max(0.,d-4.)-.000061*d*d);
      float voidMist=(1.-smoothstep(-15.,.26,p.y))*smoothstep(6.,23.,d);
      vec3 cloud=mix(vec3(.255,.424,.586),vec3(.417,.63,.745),voidMist);
      cloud=mix(cloud,vec3(.19,.178,.41),storm*.7);
      return mix(color,cloud,max(mist,voidMist*.924));
    }
    if(p.x>1350.){
      float sun=pow(max(0.,dot(normalize(view),sunDir)),8.);
      float falloff=1.-exp(-.0038*max(0.,d-4.)-.0000019*d*d);
      vec3 haze=mix(vec3(.57,.735,.81),vec3(.854,.873,.823),sun);
      return mix(color,haze,falloff);
    }
    if(p.x>810.){
      float ash=1.-exp(-.009*max(0.,d-5.)-.000014*d*d);
      vec3 fog=mix(vec3(.735,.28,.18),vec3(.284,.224,.316),smoothstep(0.,32.,p.y));
      fog+=vec3(.316,.063,.01)*(1.-smoothstep(-2.,3.,p.y))*smoothstep(10.,49.,d);
      return mix(color,fog,min(ash,.908));
    }
    if(p.x>270.){
      float blue=.5+.5*normalize(view).y;
      vec3 fog=mix(vec3(.061,.108,.174),vec3(.132,.285,.363),clamp(blue*1.6,0.,1.));
      float thick=(.011+.012*exp(-abs(p.y-.05)*2.1))*max(0.,d-3.);
      return mix(color,fog,1.-exp(-thick));
    }
    float glare=pow(max(0.,dot(normalize(view),normalize(vec3(-.38,.21,-.9)))),5.);
    float f=max(0.,d-4.)*mist;
    float falloff=1.-exp(-.009*f-.000046*f*f);
    vec3 fog=mix(vec3(.48,.565,.59),vec3(.98,.82,.59),glare*.78);
    fog=mix(fog,vec3(.31,.22,.33),storm*.86);
    fog=mix(fog,mix(vec3(.823,.898,1.),vec3(1.,.945,.799),glare),dawn*.676);
    float bottom=(1.-smoothstep(-15.,2.,p.y)) * smoothstep(5.,33.,d);
    fog=mix(fog,vec3(.9,.824,.718),bottom*(1.-storm));
    vec3 nightFog=mix(vec3(.094,.166,.296),vec3(.267,.468,.604),.68*glare+.31*bottom);
    fog=mix(fog,nightFog,stars);
    vec3 c=mix(color,fog,max(falloff,bottom*.96));
    return c+mix(vec3(.10,.059,.022),vec3(.012,.065,.115),stars)*glare*glare*(1.-storm)*smoothstep(2.,40.,d);
  }
`;

function backdrop(){
  const mat=new T.ShaderMaterial({
    uniforms:{...U,north:{value:textures.sky},south:{value:textures.peaks}},
    side:T.BackSide,depthWrite:false,depthTest:true,
    vertexShader:`
    varying vec3 ray;
    void main(){
      ray=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader:`
    uniform sampler2D north,south;
    uniform float time,storm,dawn,stars;
    varying vec3 ray;
    float spark(vec2 q){
      vec3 p=fract(q.xyx*vec3(.1031,.1027,.0973));
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float lunarNoise(vec2 q){
      vec2 i=floor(q),p=fract(q);
      p=p*p*(3.-2.*p);
      return mix(mix(spark(i),spark(i+vec2(1.,0.)),p.x),
        mix(spark(i+vec2(0.,1.)),spark(i+1.),p.x),p.y);
    }
    vec3 tide(vec3 c,vec3 v,float a,float h){
      // Keep the cloud and building silhouettes from the daylight panorama.
      float l=dot(c,vec3(.32,.54,.14));
      float m=distance(v,normalize(vec3(-.353,.217,-.91)));
      float moon=1.-smoothstep(.067,.069,m);
      float sky=smoothstep(.03,.216,h);
      vec3 dark=vec3(.016,.03,.100)+c*vec3(.076,.097,.132)+vec3(.109,.251,.387)*l*l;
      dark+=vec3(.04,.088,.12)*(1.-smoothstep(.02,.42,h));
      dark+=vec3(.19,.62,.746)*exp(-m*8.);
      // Blue star trails move with the sky and end at the horizon.
      float t=time*.142;
      vec2 uv=vec2(a*159.155,h*160.);
      vec2 cell=fract(uv)-.5;
      float star=spark(floor(uv));
      float layer=smoothstep(.96,.995,star)*(.72+.28*sin(time*1.1+star*855.));
      vec2 d=abs(cell);
      float shine=exp(-dot(cell,cell)*33.)+.41*exp(-min(d.x,d.y)*38.-max(d.x,d.y)*5.);
      // Only show stars above the palace and mountains.
      float zone=smoothstep(.275,.346,h)*smoothstep(.005,.042,abs(a-.275));
      zone=max(zone,sky*smoothstep(.24,.57,abs(a-.265)));
      dark+=vec3(.72,.878,1.)*shine*layer*zone;
      for(int j=0;j<3;j++){
        float k=float(j);
        float x=v.x+.36*v.z+.31*h+.13*k;
        float bend=.253+.107*k+.134*sin(x*3.47+v.z*1.37+t)+.052*sin(x*11.-t);
        float wave=h-bend+.017*sin(28.*x+t*1.29);
        float ripple=.71+.216*sin(79.*x+1.5*sin(37.*x+t))+.12*sin(x*181.-t);
        float field=exp(-abs(wave)*13.)*smoothstep(-.021,.009,wave);
        vec3 hue=mix(vec3(.056,.241,.234),vec3(.176,.081,.257),smoothstep(.001,.144,wave));
        dark+=hue*field*ripple*zone;
      }
      if(moon>0.){
        vec2 s=vec2(a+.37,h-.219)*14.79;
        s*=1.+.13*dot(s,s);
        float terrain=lunarNoise(s*3.18+13.41)*.53+lunarNoise(s*6.32-7.3)*.255+
          lunarNoise(s*13.8-4.1)*.14+lunarNoise(s*36.6)*.075;
        float maria=smoothstep(.183,.718,terrain+.07*s.x-.06*s.y);
        float rim=smoothstep(.042,.07,m);
        dark=mix(dark,vec3(.647,.83,.965)+maria*vec3(.234,.148,.08)+rim*.106,moon);
      }
      return dark;
    }
    void main(){
      vec3 v=normalize(ray);
      if(cameraPosition.x>270.){
        gl_FragColor=vec4(mix(vec3(.059,.16,.22),vec3(.021,.031,.067),smoothstep(.0,.6,v.y)),1.);
        return;
      }
      float a=atan(v.x,-v.z);
      float h=asin(v.y);
      float x=(a/1.755)+.5;
      float y=.289+h/.572;
      vec3 c=texture2D(north,vec2(x,clamp(y,.005,.995))).rgb;
      // Project the whole range continuously around the south pole. Keep
      // the only longitude discontinuity under the north panorama.
      float u=atan(-v.x,v.z)/2.391593;
      float v2=.5+.5*u*(1.217-.217*u*u);
      vec3 back=texture2D(south,vec2(v2,clamp(.337+h/.938,.005,.995))).rgb;
      c=mix(c,back,smoothstep(.752,.876,abs(a)));
      c=mix(c,vec3(.055,.151,.196),smoothstep(.357,.57,h));
      c=mix(c,vec3(.886,.823,.732),1.-smoothstep(-.215,-.078,h));
      c=mix(c,c*vec3(.82,.5,.49)+vec3(.065,.019,.064),storm);
      vec3 morning=c*vec3(.943,1.071,1.291)+vec3(.041,.114,.166);
      float halo=pow(max(0.,dot(v,normalize(vec3(-.41,.148,-.898)))),7.);
      morning+=halo*vec3(.241,.125,.033)+.073*vec3(1.,.825,.568)*pow(1.-abs(v.y),8.);
      vec3 result=mix(c,morning,dawn);
      if(stars>.0001)result=mix(result,tide(c,v,a,h),stars);
      gl_FragColor=vec4(result,1.);
    }`
  });
  // Interpolation gives the same view ray on a cube as on a sphere.
  // Normalizing it per pixel leaves the panorama independent of tessellation.
  const mesh=new T.Mesh(new T.BoxGeometry(3,3,3),mat);
  // Place the sky at the far depth after opaque geometry. Hidden sky
  // pixels are discarded by the depth test before atmospheric shading.
  mesh.frustumCulled=false;mesh.renderOrder=9900;return mesh;
}
function makeShadow(size,width,far){
  const target=new T.WebGLRenderTarget(size,size,{depthTexture:new T.DepthTexture(size,size,T.UnsignedIntType)});
  const camera=new T.OrthographicCamera(-width/2,width/2,width/2,-width/2,.1,far);
  const position=(x,y,z,mat)=>{
    camera.position.set(x,y,z).addScaledVector(sunDir,far*.52);
    camera.lookAt(x,y,z);camera.updateMatrixWorld(true);
    mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  };
  return {target,camera,position};
}
export class Renderer{
  constructor(canvas){
    this.canvas=canvas;
    this.gl=new T.WebGLRenderer({canvas,antialias:!Renderer.software,alpha:false,powerPreference:'high-performance',stencil:false});
    this.gl.setClearColor(0x46525b);
    this.gl.autoClear=false;
    this.gl.info.autoReset=false;
    this.scene=new T.Scene();
    this.cam=new T.PerspectiveCamera(54,1,.065,400);
    this.world=new T.Group();this.actors=new T.Group();this.plants=new T.Group();this.fx=new T.Group();
    this.scene.add(this.world,this.actors,this.plants,this.fx);
    this.static=makeShadow(2048,153,220);
    this.dynamic=makeShadow(768,23,48);
    this.depth=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
    this.shadowScene=new T.Scene();
    this.shadowScene.overrideMaterial=this.depth;
    this.static.position(0,2,-54,U.lightMatrix.value);
    U.shadeMap.value=this.static.target.depthTexture;
    U.actorMap.value=this.dynamic.target.depthTexture;
    this.quality=1;
    this.count=0;this.resize();
  }
  resize(scale=this.quality){
    const w=max(1,innerWidth),h=max(1,innerHeight);
    this.quality=scale;
    const px=min(1.65,devicePixelRatio||1,Math.sqrt(2350000/(w*h)))*scale;
    this.gl.setSize(Math.round(w*px),Math.round(h*px),false);
    this.cam.aspect=w/h;
    this.cam.fov=clamp(53+max(0,1.37-w/h)*21,53,75);
    this.cam.updateProjectionMatrix();
  }
  depthDraw(group,shadow){
    const gl=this.gl;
    gl.setRenderTarget(shadow.target);
    gl.clear();
    const parent=group.parent;
    this.shadowScene.add(group);
    gl.render(this.shadowScene,shadow.camera);
    parent.add(group);
    gl.setRenderTarget(null);
  }
  bake(){
    if(!this.sky){this.sky=backdrop();this.scene.add(this.sky);}
    // GPU context restoration invalidates both shadow textures.
    this.count=0;
    this.northBaked=false;
    this.kilnBaked=false;
    this.windBaked=false;
    for(const obj of this.world.children)obj.visible=true;
    this.depthDraw(this.world,this.static);
    this.world.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false;});
  }
  lighting(north,kiln,mere){
    if(mere){
      if(!this.strand){
        this.strand=makeShadow(2048,378,567);
        this.strand.matrix=new T.Matrix4();
        this.strand.position(WX,11,-119,this.strand.matrix);
      }
      if(!this.windBaked){
        const hidden=this.windProps.children.filter(o=>!o.visible);
        for(const o of hidden)o.visible=true;
        this.depthDraw(this.windProps,this.strand);
        for(const o of hidden)o.visible=false;
        this.windBaked=true;
      }
      U.lightMatrix.value.copy(this.strand.matrix);U.shadeMap.value=this.strand.target.depthTexture;
    }else if(kiln){
      if(!this.furnace){
        this.furnace=makeShadow(1536,140,237);
        this.furnace.matrix=new T.Matrix4();
        this.furnace.position(FX,3,-50,this.furnace.matrix);
      }
      if(!this.kilnBaked){
        this.depthDraw(this.furnaceProps,this.furnace);
        this.kilnBaked=true;
      }
      U.lightMatrix.value.copy(this.furnace.matrix);U.shadeMap.value=this.furnace.target.depthTexture;
    }else if(north){
      if(!this.polar){
        this.polar=makeShadow(2048,123,238);
        this.polar.matrix=new T.Matrix4();
        this.polar.position(PX,6,-45,this.polar.matrix);
      }
      if(!this.northBaked){
        this.depthDraw(this.northProps,this.polar);
        this.northBaked=true;
      }
      U.lightMatrix.value.copy(this.polar.matrix);U.shadeMap.value=this.polar.target.depthTexture;
    }else if(U.shadeMap.value!==this.static.target.depthTexture){
      this.static.position(0,2,-54,U.lightMatrix.value);U.shadeMap.value=this.static.target.depthTexture;
    }
  }
  render(p,t,staticFrame=false){
    this.gl.info.reset();U.time.value=t;
    this.lighting(above(p.x),inKiln(p.x),inMere(p.x));this.sky.visible=!above(p.x)&&!inKiln(p.x)&&!inMere(p.x);
    U.heroPos.value.set(p.x,p.y,p.z);
    if((!staticFrame&&!this.lightweight)||!this.count){
      this.dynamic.position(p.x,p.y+1,p.z,U.actorMatrix.value);
      this.depthDraw(this.actors,this.dynamic);
    }
    this.gl.clear();this.gl.render(this.scene,this.cam);this.count++;
  }
}

// Static props use the same local light sources and fog as the actors.
const mats={};
export function surface(name,options={}){
  const key=name+JSON.stringify(options);
  if(mats[key])return mats[key];
  const normal=!!textures[name+'-n']&&!options.flat;
  return mats[key]=new T.ShaderMaterial({
    uniforms:{...U,albedo:{value:textures[name]},norm:{value:textures[name+'-n']||null}},
    side:options.double?T.DoubleSide:T.FrontSide,
    vertexShader:`
    attribute vec3 color;
    varying vec3 pos,N,col;
    varying vec2 uv0;
    void main(){
      uv0=uv;col=color;
      N=mat3(modelMatrix)*normal;
      pos=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
    }`,
    fragmentShader:fragmentLight+`
      uniform sampler2D albedo,norm;
      varying vec3 pos,N,col;
      varying vec2 uv0;
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        ${options.kind==='needles'?`
          vec3 q=pos-cameraPosition;
          vec3 toHero=heroPos+vec3(0.,1.21,0.)-cameraPosition;
          if(length(q)<length(toHero)+.18&&
             (length(q)<1.76||length(cross(q,normalize(toHero)))<1.38))discard;`:''}
        vec3 c=col;
        ${name?`c*=texture2D(albedo,uv0).rgb;`:''}
        ${normal?`
        vec3 b=texture2D(norm,uv0).rgb*2.-1.;
        vec3 dx=dFdx(pos),dy=dFdy(pos);
        vec2 tx=dFdx(uv0),ty=dFdy(uv0);
        vec3 t=normalize(dx*ty.y-dy*tx.y);
        vec3 s=normalize(dy*tx.x-dx*ty.x);
        n=normalize(n + (b.x*t+b.y*s)*.56);
        `:''}
        float s0=shade(pos+n*.018);
        vec3 color=illuminate(c,pos,n,s0);
        vec3 v=normalize(cameraPosition-pos);
        float spec=pow(max(dot(n,normalize(sunDir+v)),0.),18.);
        color+=spec*s0*vec3(.16,.134,.076);
        gl_FragColor=vec4(air(color,pos),1.);
      }
    `
  });
}
