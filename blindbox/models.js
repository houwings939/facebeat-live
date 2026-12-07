import * as T from '../vendor/three-160.module.js';
import {milkDragon as buildDragon} from './dragon.js';

const palette=new Map();
function paint(color,metal=0,rough=.34){
  const key=[color,metal,rough].join('/');
  if(!palette.has(key))palette.set(key,new T.MeshStandardMaterial({color,metalness:metal,roughness:rough}));
  return palette.get(key);
}
function mesh(parent,geometry,material,x=0,y=0,z=0){
  const obj=new T.Mesh(geometry,material);obj.position.set(x,y,z);parent.add(obj);return obj;
}
function group(parent,x=0,y=0,z=0){
  const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
const sphere=new T.SphereGeometry(1,32,22);
function oval(g,x,y,z,rx,ry,rz,c,metal=0){
  const o=mesh(g,sphere,paint(c,metal),x,y,z);o.scale.set(rx,ry,rz);return o;
}
function brick(g,w,h,d,x,y,z,c){
  const r=Math.min(.025,h*.12,w*.1,d*.1);
  const geo=new T.BoxGeometry(w,h,d,12,10,12),p=geo.attributes.position,n=geo.attributes.normal;
  const v=new T.Vector3(),core=new T.Vector3(),normal=new T.Vector3();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);core.set(T.MathUtils.clamp(v.x,-w/2+r,w/2-r),T.MathUtils.clamp(v.y,-h/2+r,h/2-r),T.MathUtils.clamp(v.z,-d/2+r,d/2-r));
    normal.copy(v).sub(core).normalize();v.copy(core).addScaledVector(normal,r);p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  return mesh(g,geo,paint(c),x,y,z);
}
function bow(g,points){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const positions=[],indices=[];
  for(let i=0;i<=30;i++){
    const t=i/30,p=path.getPoint(t),width=.038+.018*Math.sin(Math.PI*t);
    positions.push(p.x,p.y-width*.24,p.z-width,p.x,p.y+width*.24,p.z+width);
    if(i<30){const k=i*2;indices.push(k,k+1,k+2,k+1,k+3,k+2);}
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const satin=paint(0xffda80,.24).clone();satin.side=T.DoubleSide;mesh(g,geometry,satin);
}
function curve(g,points,r,c,metal=0){
  const line=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  return mesh(g,new T.TubeGeometry(line,24,r,8,false),paint(c,metal));
}
function medallion(g,x,y,z,r,c){
  const s=new T.Shape();
  for(let i=0;i<10;i++){const a=Math.PI/2+i*Math.PI/5,rr=i%2?r*.49:r;const px=Math.cos(a)*rr,py=Math.sin(a)*rr;if(i)s.lineTo(px,py);else s.moveTo(px,py);}
  s.closePath();return mesh(g,new T.ExtrudeGeometry(s,{depth:.045,bevelEnabled:true,bevelThickness:.014,bevelSize:.014,bevelSegments:2}),paint(c,.25),x,y,z);
}
// Relative morphs progressively bend the upper vertices; contact points stay fixed.
function flexibleGeometry(geo,base,height,reach){
  const positions=geo.getAttribute('position');
  const morphs=[[],[],[]];
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const u=T.MathUtils.clamp((y-base)/height,0,1),bend=reach*u*u;
    morphs[0].push(bend,0,0);morphs[1].push(0,0,bend);
    morphs[2].push(-x*u*.4,(y-base)*u,-z*u*.4);
  }
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=morphs.map(values=>new T.Float32BufferAttribute(values,3));
}
const pigSkin=new T.MeshStandardMaterial({vertexColors:true,roughness:.68,emissive:0xff609c,emissiveIntensity:.085});
const rounded=(v,p)=>Math.sign(v)*Math.abs(v)**p;
function earShape(g,side){
  const ear=group(g,side*.395,.51,.105),geo=sphere.clone();
  const pos=geo.attributes.position,colors=[],bends=[],flaps=[];
  const light=new T.Color(0xffafd1),shadow=new T.Color(0xe761a3),color=new T.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),u=(1-y)/2;
    const fold=Math.sin(Math.PI*u),tip=u*u;
    // The root curls over the skull, then the thin rounded flap hangs in front.
    pos.setXYZ(i,side*(.078+.080*fold-.055*tip)+.169*rounded(x,.88),
      .203-.535*u-.080*side*x,
      .152+.34*u+.038*fold+.054*z+.025*x*x);
    color.copy(light).lerp(shadow,.22*u+.3*Math.max(0,-z));
    colors.push(color.r,color.g,color.b);
    bends.push(.22*tip,-side*.04*tip,0);flaps.push(0,.055*tip,.18*tip);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[bends,flaps].map(v=>new T.Float32BufferAttribute(v,3));
  mesh(ear,geo,pigSkin);return ear;
}
function pigFace(g){
  const geo=new T.SphereGeometry(1,64,48),pos=geo.attributes.position,colors=[];
  const light=new T.Color(0xffadc9),pink=new T.Color(0xf35097),tint=new T.Color();
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    pos.setXYZ(i,rounded(x,.89)*(1-.04*y),rounded(y,.91),rounded(z,.91));
    tint.copy(light).lerp(pink,.74*T.MathUtils.smoothstep(-y,-.55,.95));
    colors.push(tint.r,tint.g,tint.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  mesh(g,geo,pigSkin,0,.035,-.02).scale.set(.735,.70,.625);
}
function pigSnout(g){
  const geo=new T.SphereGeometry(1,96,60),pos=geo.attributes.position,colors=[];
  const skin=new T.Color(0xffa4c6),hole=new T.Color(0x970b55),tint=new T.Color();
  for(let i=0;i<pos.count;i++){
    const x=rounded(pos.getX(i),.83),y=rounded(pos.getY(i),.82),z=rounded(pos.getZ(i),.66);
    const distance=Math.hypot((Math.abs(x)-.40)/.232,y/.315);
    const pit=(1-T.MathUtils.smoothstep(distance,.64,1.12))*T.MathUtils.smoothstep(z,.45,.68);
    pos.setXYZ(i,x*.268,y*.177,z*.128-.057*pit);
    tint.copy(skin).lerp(hole,pit);colors.push(tint.r,tint.g,tint.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  mesh(g,geo,pigSkin,0,-.174,.566);
}
function headsetGroup(){
  const g=new T.Group();
  g.scale.y=.93;
  g.position.y=.025;
  return g;
}
export function pig(){
  const g=headsetGroup(),ears=[earShape(g,-1),earShape(g,1)];
  pigFace(g);pigSnout(g);
  const eyes=[];
  for(const side of [-1,1]){
    const eye=group(g,side*.249,.112,.577);eyes.push(eye);
    const iris=mesh(eye,new T.CapsuleGeometry(.038,.056,6,16),paint(0x43283a,0,.48));
    iris.scale.z=.66;eye.rotation.y=side*.26;
  }
  const mouth=group(g,0,-.338,.539);
  oval(mouth,0,-.013,.009,.084,.068,.031,0x78324e);
  oval(mouth,0,-.039,.032,.049,.023,.009,0xff99b4);
  mouth.visible=false;
  return {g,animate(jaw,left,right,flex,popAge=Infinity){
    mouth.visible=jaw>.065;mouth.scale.y=.14+jaw*1.4;
    mouth.position.y=-.338-.037*jaw;
    eyes[0].scale.y=Math.max(.09,1-right);eyes[1].scale.y=Math.max(.09,1-left);
    ears.forEach((ear,i)=>{
      const kick=popAge<1.1?Math.sin(popAge*(i===0?19:16))*Math.exp(-4.8*popAge):0;
      const bend=(i===0?flex.left:flex.right)+(i===0?-.54:.54)*kick;
      ear.rotation.z=bend*.38;ear.rotation.x=flex.earFront*.45;
      const morph=ear.children[0].morphTargetInfluences;
      morph[0]=bend;morph[1]=flex.earFront;
    });
  }};
}
export function milkDragon(){return buildDragon(headsetGroup());}
export function crown(){
  const g=new T.Group(),gold=paint(0xfbb73c,.43);
  const v=[],idx=[],n=80;
  for(let i=0;i<=n;i++){
    const a=i/n*Math.PI*2,peak=Math.pow((1+Math.cos(a*8))/2,1.65),h=.15+.27*peak;
    for(const [r,y] of [[.46,0],[.49,.12],[.50+.025*peak,h],[.47+.025*peak,h],[.43,.015]])
      v.push(Math.sin(a)*r,y,Math.cos(a)*r);
    if(i<n)for(let j=0;j<4;j++){const k=i*5+j;idx.push(k,k+1,k+5,k+1,k+6,k+5);}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();
  const two=gold.clone();two.side=T.DoubleSide;mesh(g,geo,two);
  for(const h of [.018,.082]){
    const ring=mesh(g,new T.TorusGeometry(.464+h*.19,.02,8,56),paint(0xffdc7d,.42),0,h,0);ring.rotation.x=Math.PI/2;
  }
  for(let i=0;i<8;i++){const a=i*Math.PI/4;oval(g,Math.sin(a)*.523,.427,Math.cos(a)*.523,.033,.033,.033,0xffdf89,.4);
    const gem=oval(g,Math.sin(a)*.485,.133,Math.cos(a)*.485,.048,.067,.032,i%2?0x38c7a6:0xf85886,.17);gem.rotation.y=a;}
  return g;
}
export function softServe(){
  const g=new T.Group(),tip=group(g,0,.115,0);
  oval(g,0,.103,0,.46,.14,.385,0xbd7045);
  const v=[],idx=[],steps=100,sides=14;
  function center(t){const a=t*Math.PI*5.3-1.57;return new T.Vector3(Math.cos(a)*.325*(1-t),.01+.48*t+.11*t**5,Math.sin(a)*.30*(1-t));}
  for(let i=0;i<=steps;i++){
    const t=i/steps,p=center(t),tan=center(t+.001).sub(center(t-.001)).normalize(),u=new T.Vector3().crossVectors(tan,new T.Vector3(0,1,0)).normalize(),v2=new T.Vector3().crossVectors(tan,u);
    const radius=.158*Math.pow(1-t,.48);
    for(let j=0;j<=sides;j++){const a=j*Math.PI*2/sides;const pt=p.clone().addScaledVector(u,radius*Math.cos(a)).addScaledVector(v2,radius*Math.sin(a));v.push(pt.x,pt.y,pt.z);
      if(i<steps&&j<sides){const k=i*(sides+1)+j;idx.push(k,k+1,k+sides+1,k+1,k+sides+2,k+sides+1);}}
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(idx);geo.computeVertexNormals();flexibleGeometry(geo,.035,.54,.32);const swirl=mesh(tip,geo,paint(0xce8652));
  const mini=crown();mini.scale.setScalar(.31);mini.position.set(.01,.48,.004);mini.rotation.z=-.21;tip.add(mini);
  for(const side of [-1,1])oval(g,side*.12,.166,.392,.027,.033,.022,0x4c2b30);
  curve(g,[[-.055,.125,.403],[0,.104,.408],[.055,.125,.403]],.009,0x632c36);
  return {g,deform(flex,landing){
    const stretch=flex.squash-landing*.42;
    swirl.morphTargetInfluences[0]=flex.bend;swirl.morphTargetInfluences[1]=flex.depth;swirl.morphTargetInfluences[2]=stretch;
    // The tiny crown sits on the same bending part of the swirl.
    mini.position.set(.01+.22*flex.bend,.48+.36*stretch,.004+.22*flex.depth);
    mini.rotation.z=-.21-flex.bend*.67;mini.rotation.x=flex.depth*.62;
  }};
}
export function wand(){
  const g=new T.Group();
  mesh(g,new T.CylinderGeometry(.028,.038,.54,16),paint(0xad91d9,.22),0,-.24,0);
  const ribbon=[];
  for(let i=0;i<=20;i++){
    const u=i/20,a=u*Math.PI*4,r=.035-.006*u;
    ribbon.push([r*Math.cos(a),-.45+.43*u,r*Math.sin(a)]);
  }
  curve(g,ribbon,.007,0xffdda0,.3);
  oval(g,0,-.51,0,.043,.051,.043,0xffca78,.35);
  medallion(g,0,.085,0,.165,0xffce64);
  oval(g,0,.085,.070,.052,.052,.021,0xff8ea9,.20);
  oval(g,-.013,.102,.089,.011,.010,.005,0xffefe1);
  return g;
}
export function present(){
  const g=new T.Group(),lid=group(g,0,.20,0),ribbon=group(lid);
  brick(g,.64,.43,.60,0,-.065,0,0xef769b);
  brick(g,.115,.435,.608,0,-.065,0,0xffdc82);brick(g,.648,.435,.105,0,-.065,0,0xffdb83);
  brick(lid,.70,.13,.66,0,0,0,0xfd93ac);
  brick(lid,.117,.135,.67,0,0,0,0xffe8a0);brick(lid,.71,.136,.105,0,0,0,0xffe8a0);
  for(const side of [-1,1]){
    const points=[[0,.08,0],[side*.12,.22,-.025],[side*.23,.23,.003],[side*.25,.14,.055],[side*.12,.105,.069],[0,.083,0]];
    bow(ribbon,points);
  }
  oval(ribbon,0,.104,.036,.057,.042,.054,0xffd064,.17);
  const seal=medallion(g,0,-.04,.314,.083,0xffe6ac);
  const glow=mesh(g,new T.BoxGeometry(.57,.04,.53),new T.MeshBasicMaterial({color:0xffe7a4,transparent:true,opacity:0,depthWrite:false}),0,.16,0);
  const breeze=group(g);breeze.visible=false;
  for(let i=0;i<3;i++){
    const x=.08*(i-1);
    curve(breeze,[[x,.66,.40],[x+.042,.54,.41],[x+.015,.43,.42],[x-.032,.36,.41]],.007,0xffedc9);
  }
  return {g,lid,ribbon,seal,glow,breeze};
}
export function standIn(){
  const g=new T.Group();oval(g,0,0,0,.48,.52,.37,0xffd78e);
  const eyes=[],brows=[];
  for(const side of [-1,1]){
    eyes.push(oval(g,side*.205,.085,.329,.047,.069,.029,0x392f41));
    brows.push(oval(g,side*.205,.195,.304,.060,.014,.018,0x765054));
    oval(g,side*.32,-.09,.27,.07,.034,.014,0xffa87f);
  }
  const smile=curve(g,[[-.115,-.08,.36],[0,-.135,.37],[.115,-.08,.36]],.016,0x684748);
  for(let i=0;i<4;i++){const x=(i-1.5)*.121;const o=oval(g,x,.44,.08,.145,.105,.16,0x644256);o.rotation.z=x;}
  const lips=oval(g,0,-.105,.38,.049,.042,.035,0xbb6a66);lips.visible=false;
  g.demonstrate=(action,step,amount)=>{
    const close=action==='wish'&&!step?amount:0;
    eyes.forEach(e=>e.scale.y=.069*(1-.92*close));
    brows.forEach(b=>b.position.y=.195+(action==='peek'&&step?.085*amount:0));
    lips.visible=amount>.18&&(action==='pull'||(action==='wish'&&step));
    smile.visible=!lips.visible;
  };
  return g;
}
