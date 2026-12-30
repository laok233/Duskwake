export const {PI,sin,cos,sqrt,abs,hypot,floor,max,min,exp,atan2,pow,sign,round}=Math;
export const TAU=PI*2;
export const clamp=(n,lo=0,hi=1)=>max(lo,min(hi,n));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)};
export const ease=x=>smooth(0,1,x);
export const decay=(rate,t)=>1-exp(-rate*t);
export const move=(v,d,step)=>v+clamp(d-v,-step,step);
export const wrap=a=>a-TAU*floor((a+PI)/TAU);
export const turn=(a,b,t)=>a+wrap(b-a)*t;
export const face=(from,to)=>atan2(to.x-from.x,from.z-to.z);
export const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
export const project=(x,z,a,r)=>({x:x+sin(a)*r,z:z-cos(a)*r});
export function rand(seed=8218){
  return (a=0,b=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)|0;
    return a+(b-a)*((seed>>>0)/4294967296);
  };
}
function hash(x,y){
  let h=(Math.imul(x,1619)^Math.imul(y,31337))|0;
  h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);
  return ((h^(h>>>16))>>>0)/2147483648-1;
}
export function noise(x,z){
  const u=floor(x),v=floor(z),a=ease(x-u),b=ease(z-v);
  return mix(mix(hash(u,v),hash(u+1,v),a),mix(hash(u,v+1),hash(u+1,v+1),a),b);
}
export const fbm=(x,z)=>noise(x,z)*.64+noise(2.07*x+10,2.1*z)*.24+noise(4.21*x,4.2*z+8)*.12;
export const ellipse=(x,z,u,v,a,b)=>sqrt(((x-u)/a)**2+((z-v)/b)**2);
export function distanceToLine(x,z,ax,az,bx,bz){
  const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1));
  return sqrt((x-ax-t*dx)**2+(z-az-t*dz)**2);
}
export function catmull(points,steps=6){
  const arr=[points[0]];
  for(let i=1;i<points.length;i++){
    const a=points[max(0,i-2)],b=points[i-1],c=points[i],d=points[min(points.length-1,i+1)];
    for(let j=1;j<=steps;j++){
      const t=j/steps;
      arr.push(b.map((v,k)=>v+.5*t*((c[k]-a[k])+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(-a[k]+3*v-3*c[k]+d[k])))));
    }
  }
  return arr;
}
