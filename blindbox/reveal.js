import * as T from '../vendor/three-160.module.js';

// Seconds from the moment the seal opens. The renderer and the game share the cues.
export const cues={lift:.38,land:1.82,smoke:2.16,swap:2.40,clear:3.55};
const step=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
function puffTexture(){
  const c=document.createElement('canvas');c.width=c.height=96;
  const ctx=c.getContext('2d');
  const gradient=ctx.createRadialGradient(40,34,7,48,48,47);
  for(const [offset,color] of [[0,'#fff9ec'],[.42,'#ffe9eb'],[.67,'#fad7e6ed'],[.86,'#efc2de83'],[1,'#efc2de00']])gradient.addColorStop(offset,color);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;return texture;
}
export function wandShow(scene,stick){
  const cloud=new T.Group(),trail=new T.Group();scene.add(cloud,trail);
  const map=puffTexture();
  const puffs=Array.from({length:14},(_,i)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthTest:false,depthWrite:false}));
    sprite.renderOrder=30+i;cloud.add(sprite);return sprite;
  });
  const star=new T.OctahedronGeometry(1),gold=new T.MeshBasicMaterial({color:0xffdf91}),pink=new T.MeshBasicMaterial({color:0xffbadc});
  const motes=Array.from({length:14},(_,i)=>{const m=new T.Mesh(star,i%3?gold:pink);trail.add(m);return m;});
  const orbit=new T.Vector3();
  function path(out,t,origin,head){
    const k=head.scale.x,r=Math.min(.70*k,.68),cx=head.position.x,cy=head.position.y;
    const side=cx>.12?-1:1,launch=step(t,.14,.81),spin=step(t,.80,1.80),tap=step(t,1.99,2.18);
    const a=spin*Math.PI*2;
    const x=cx+side*(r*.71+Math.cos(a)*r*.24)-side*tap*r*.70;
    const y=cy+.30*k+Math.sin(a)*r*.30-tap*.20*k;
    const rotation=side*(-.48+2*Math.PI*spin+.30*Math.sin(launch*Math.PI)+tap*1.48);
    const stickTail=.64*Math.sin(rotation);
    const safeX=T.MathUtils.clamp(x,-.90-Math.min(0,stickTail),.90-Math.max(0,stickTail));
    out.set(T.MathUtils.lerp(origin.x,safeX,launch),
      T.MathUtils.lerp(origin.y,y,launch)+.28*Math.sin(launch*Math.PI),1.6);
    return rotation;
  }
  return function draw(active,t,origin,head){
    stick.visible=active&&t>.14&&t<cues.smoke+.12;
    trail.visible=active&&t>.26&&t<cues.smoke+.24;
    cloud.visible=active&&t>=cues.smoke&&t<cues.clear;
    if(stick.visible){
      stick.rotation.z=path(stick.position,t,origin,head);
      stick.rotation.y=.30*Math.sin(t*5);
      stick.scale.setScalar((.25+1.05*step(t,.14,.48))*(1-step(t,cues.smoke,cues.smoke+.12)));
    }
    if(trail.visible)motes.forEach((m,i)=>{
      const time=t-.035*(i+1),angle=path(orbit,time,origin,head);
      m.position.set(orbit.x-.13*Math.sin(angle)+.025*Math.sin(11*time+i),orbit.y+.13*Math.cos(angle),1.61);
      const size=.030*(1-i/16)*step(time,.2,.5)*(1-step(t,cues.smoke,cues.smoke+.24));
      m.scale.set(size,size*1.65,size);m.rotation.z=t*5+i;
    });
    if(cloud.visible){
      cloud.position.set(head.position.x,head.position.y+.08*head.scale.x,2);
      cloud.scale.setScalar(head.scale.x);
      const age=t-cues.smoke;
      puffs.forEach((p,i)=>{
        const middle=i===0,angle=i*2.39996,delay=middle?0:(i%4)*.024;
        const burst=step(age,delay,.23+delay),clear=step(age,.31+delay,1.29+delay);
        const radius=middle?0:(i%2?.38:.54)*burst+clear*.69;
        p.position.set(Math.cos(angle)*radius,Math.sin(angle)*radius*.84+clear*(middle?.65:.35),0);
        const size=(middle?1.20:.64+(i%3)*.12)*burst*(1-.27*clear);
        p.scale.set(size,size*.92,1);p.material.rotation=.8*Math.sin(i)+clear*.25;
        p.material.opacity=1-step(age,middle?.31:.49+delay,middle?.66:1.31+delay);
      });
    }
  };
}
