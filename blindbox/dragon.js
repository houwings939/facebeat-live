import * as T from '../vendor/three-160.module.js';

const columns=96;
const smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp, tau=2*Math.PI;
const signedPow=(n,p)=>Math.sign(n)*Math.abs(n)**p;

function outline(a,h){
  const sn=Math.sin(a),cs=Math.cos(a),ring=Math.max(0,1-h*h);
  const cheek=Math.exp(-((h+.25)**2)/.22);
  const width=.745*ring**.38*(1-.026*h+.028*cheek);
  const front=.615*ring**.48+.110*cheek*ring,back=.64*ring**.48;
  return [width*sn,(h>=0?.77:.69)*h,
    cs*(cs>0?front:back)-.033*h];
}

// One continuous lip loop blends from a resting mouth to a small semicircular smile.
function lip(t,smile){
  const x=Math.cos(t),y=Math.sin(t);
  const width=mix(.14,.35,smile);
  const top=mix(.006,.014,smile);
  const bottom=mix(.009,.214,smile);
  const corner=-.198+.050*smile;
  const wave=.011*(1-smile)*Math.cos(x*Math.PI*1.20+.40);
  const height=corner+wave+(y>0?top*y**.48:-bottom*(-y)**.76);
  return [Math.asin(width*signedPow(x,.85)),height/.69];
}
function skinPoint(t,v,smile){
  t=-t;
  const [a,h]=lip(t,smile);
  const edge=(1-v)**2;
  const tilt=-.21,ct=Math.cos(tilt),st=Math.sin(tilt);
  const polar=mix(.18,Math.PI,v),s=Math.sin(polar);
  let x=s*Math.cos(t),y=st*Math.cos(polar)+ct*s*Math.sin(t);
  let z=ct*Math.cos(polar)-st*s*Math.sin(t);
  const weight=1-smooth(v,0,.32);
  const radius=Math.sqrt(1-h*h),baseS=Math.sin(.18),baseC=Math.cos(.18);
  x+=weight*(radius*Math.sin(a)-baseS*Math.cos(t));
  y+=weight*(h-st*baseC-ct*baseS*Math.sin(t));
  z+=weight*(radius*Math.cos(a)-ct*baseC+st*baseS*Math.sin(t));
  const length=Math.hypot(x,y,z);
  const p=outline(Math.atan2(x,z),Math.min(1,Math.max(-1,y/length)));
  // A softly rolled skin edge catches light just outside an open mouth.
  p[2]+=(.003+.004*smile)*edge*Math.exp(-((v-.014)**2)/.00020);
  return p;
}
function mouthWall(t,v,smile){
  const p=skinPoint(-t,0,smile);
  const [,upper]=lip(Math.PI/2,smile),[,lower]=lip(3*Math.PI/2,smile);
  const gap=(upper-lower)*.69,center=(upper+lower)*.345;
  const shrink=1-v**1.45;
  return [p[0]*shrink,center+(p[1]-center)*shrink,
    mix(p[2],outline(0,center/.69)[2]-.014-gap*.64,v)];
}
function surface(rows,minA,maxA,point,material,segments=columns){
  const geo=new T.BufferGeometry(),uv=[],indices=[],variants=[];
  for(const amount of [0,1]){
    const positions=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=segments;i++){
      const u=i/segments,v=j/rows;
      positions.push(...point(mix(minA,maxA,u),v,amount));
      if(!amount){
        uv.push(u,v);
        if(j<rows&&i<segments){const k=j*(segments+1)+i;indices.push(k,k+1,k+segments+1,k+1,k+segments+2,k+segments+1);}
      }
    }
    const shape=new T.BufferGeometry();shape.setIndex(indices);shape.setAttribute('position',new T.Float32BufferAttribute(positions,3));shape.computeVertexNormals();
    if(Math.abs(maxA-minA-tau)<1e-6){
      const normals=shape.getAttribute('normal'),a=new T.Vector3(),b=new T.Vector3();
      for(let row=0;row<=rows;row++){
        const left=row*(segments+1),right=left+segments;
        a.fromBufferAttribute(normals,left).add(b.fromBufferAttribute(normals,right)).normalize();
        normals.setXYZ(left,a.x,a.y,a.z);normals.setXYZ(right,a.x,a.y,a.z);
      }
    }
    variants.push(shape);
  }
  const base=variants.shift();geo.setIndex(base.index);
  for(const attr of ['position','normal']){
    geo.setAttribute(attr,base.getAttribute(attr));geo.morphAttributes[attr]=variants.map(v=>v.getAttribute(attr));
  }
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return new T.Mesh(geo,material);
}
function mouthLining(){
  const rows=16;
  const wall=surface(rows,0,tau,mouthWall,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),columns);
  const colors=[],red=new T.Color(),rim=new T.Color(0x3c2023),throat=new T.Color(0x160d12);
  for(let row=0;row<=rows;row++)for(let i=0;i<=columns;i++){
    red.copy(rim).lerp(throat,smooth(row/rows,0,.88));
    colors.push(red.r,red.g,red.b);
  }
  wall.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return wall;
}
// Build the visible eye directly on the forehead. The iris is clipped by
// the eyelid outline, including along the bottom edge when looking down.
function eyeTexture(side){
  const c=document.createElement('canvas');c.width=c.height=256;
  const ctx=c.getContext('2d'),white=ctx.createRadialGradient(116,103,35,128,128,129);
  white.addColorStop(0,'#fffdf2');white.addColorStop(.88,'#f1e9d2');white.addColorStop(1,'#b69a62');
  ctx.fillStyle=white;ctx.fillRect(0,0,256,256);
  ctx.translate(-side*21,-12);
  const iris=ctx.createRadialGradient(122,157,61,124,156,99);
  iris.addColorStop(0,'#334225');iris.addColorStop(.8,'#486034');iris.addColorStop(1,'#28321d');
  ctx.fillStyle=iris;ctx.beginPath();ctx.ellipse(125,153,99,105,0,0,tau);ctx.fill();
  ctx.fillStyle='#171915';ctx.beginPath();ctx.ellipse(124,157,81,87,0,0,tau);ctx.fill();
  ctx.fillStyle='#fffdf3';ctx.beginPath();ctx.arc(148,102,9,0,tau);ctx.fill();
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
function eyePoint(side,x,y,blink){
  const a=side*.51+x*.235,h=.258+y*.206*(1-blink)+.027*(1-x*x)*blink;
  const p=outline(a,h);
  const dome=Math.max(0,1-x*x-y*y);
  const lift=.003+.043*dome*(1-blink);
  p[0]+=lift*Math.sin(a);p[2]+=lift*Math.cos(a);
  return p;
}
function insetEye(side,material){
  const eye=surface(12,0,tau,(t,r,blink)=>{
    const x=r*Math.cos(t),y=-r*Math.sin(t);
    return eyePoint(side,x,y,blink*.96);
  },material,48);
  const uv=eye.geometry.getAttribute('uv');
  for(let j=0;j<=12;j++)for(let i=0;i<=48;i++){
    const t=i/48*tau,r=j/12;
    uv.setXY(j*49+i,.5+.5*r*Math.cos(t),.5-.5*r*Math.sin(t));
  }
  const points=[];
  for(let i=0;i<=16;i++)points.push(new T.Vector3(...eyePoint(side,mix(-.97,.97,i/16),0,1)));
  const crease=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),20,.006,6,false),
    new T.MeshStandardMaterial({color:0xa37330,roughness:.85}));
  return {eye,crease};
}
export function milkDragon(g=new T.Group()){
  const skin=new T.MeshStandardMaterial({color:0xfac737,roughness:.81});
  const surfaces=[surface(64,0,tau,skinPoint,skin),mouthLining()];
  g.add(...surfaces);
  const ball=new T.SphereGeometry(1,30,22);
  function oval(parent,x,y,z,rx,ry,rz,color){
    const obj=new T.Mesh(ball,new T.MeshStandardMaterial({color,roughness:.43}));
    obj.position.set(x,y,z);obj.scale.set(rx,ry,rz);parent.add(obj);return obj;
  }
  // Small rounded dorsal scutes read from the side and remain behind the forehead.
  for(const [h,r] of [[.54,.065],[.19,.082],[-.19,.074]]){
    const [,y,z]=outline(Math.PI,h);
    const scute=oval(g,0,y,z+.012,.092,r,r*.91,0xcb8950);scute.rotation.x=-.42;
  }
  const eyes=[-1,1].map(side=>insetEye(side,new T.MeshStandardMaterial({map:eyeTexture(side),roughness:.67})));
  for(const {eye,crease} of eyes)g.add(eye,crease);
  function animate(_jaw,left,right,smile=0){
    smile=smooth(smile,.065,.98);
    for(const part of surfaces)part.morphTargetInfluences[0]=smile;
    eyes.forEach(({eye,crease},i)=>{
      const lid=Math.max(i===0?right:left,smile*.045);
      eye.visible=lid<.91;eye.morphTargetInfluences[0]=lid;crease.visible=!eye.visible;
    });
  }
  animate(0,0,0);return {g,animate};
}
