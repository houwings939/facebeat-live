import {cues,wandShow} from './reveal.js';
import {secondaryMotion} from './secondary-motion.js';
import * as T from '../vendor/three-160.module.js';
import {pig,milkDragon,crown,softServe,wand,present,standIn} from './models.js';

const clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp;
export function createTheater(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.setClearColor(0,0);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,30);
  camera.position.z=8;
  scene.add(new T.HemisphereLight(0xfff1dd,0xa287a7,2.2));
  for(const [color,intensity,x,y,z] of [[0xffebd0,2.25,-4,6,5],[0xb7fff1,1.3,4,2,2],[0xffa4c0,1,1,3,-4]]){
    const light=new T.DirectionalLight(color,intensity);light.position.set(x,y,z);scene.add(light);
  }
  const head=new T.Group(),mount=new T.Group(),maskRoot=new T.Group(),pigMask=pig(),dragonMask=milkDragon(),hat=crown(),soft=softServe(),stick=wand(),box=present(),actor=standIn();
  scene.add(head,stick,box.g);head.add(actor,maskRoot,mount);maskRoot.add(pigMask.g,dragonMask.g);mount.add(hat,soft.g);
  mount.position.y=.68;
  const rotation=new T.Matrix4(),angles=new T.Euler(0,0,0,'YXZ');
  const sparkGeo=new T.OctahedronGeometry(.026),sparkMat=new T.MeshBasicMaterial({color:0xffeaaa});
  const sparks=Array.from({length:16},(_,i)=>{const s=new T.Mesh(sparkGeo,sparkMat);s.visible=false;scene.add(s);return s;});
  const itemOrigin=new T.Vector3(),desiredHead=new T.Vector3(),launch=new T.Vector3();
  const motion=secondaryMotion(),drawSpell=wandShow(scene,stick);
  let last=0,w=0,h=0,lastTrack=false,lastMode,previousState='';
  function draw(s,now){
    const cw=canvas.clientWidth,ch=canvas.clientHeight;if(!cw||!ch)return;
    if(cw!==w||ch!==h){w=cw;h=ch;renderer.setSize(w,h,false);camera.top=h/w;camera.bottom=-h/w;camera.updateProjectionMatrix();}
    const dt=clamp((now-last)/1000,0,.05),t=now/1000;last=now;
    const demo=!s.camera,tracking=demo||Boolean(s.pose&&now-(s.visualTime||s.trackTime)<1300),p=s.pose;
    const sample=s.sample||{};
    let x=0,y=.20,scale=.99,yaw=.22*Math.sin(t*.8),pitch=.06*Math.cos(t*.95),roll=.085*Math.sin(t*1.1);
    if(!demo&&p){
      const fit=Math.max(w/s.vw,h/s.vh);
      x=(.5-p.cx)*s.vw*fit*2/w;y=(.5-p.cy)*s.vh*fit*2/w;scale=clamp(p.width3*s.vw*fit*2/w,.12,3.5);
      roll=p.roll;yaw=0;pitch=0;
      if(p.basis?.length===9){
        const b=p.basis;
        rotation.set(b[0],b[3],b[6],0,b[1],b[4],b[7],0,b[2],b[5],b[8],0,0,0,0,1);
        angles.setFromRotationMatrix(rotation,'YXZ');
        yaw=angles.y;pitch=angles.x;roll=angles.z;
      }else if(p.matrix?.length===16){
        rotation.fromArray(p.matrix);angles.setFromRotationMatrix(rotation,'YXZ');
        yaw=clamp(-angles.y,-1.45,1.45);pitch=clamp(angles.x,-1,1);
      }
    }else if(demo&&s.phase==='opening'){
      if(s.action==='peek'){scale+=.18*s.progress;pitch-=.12*s.progress;}
      if(s.action==='pull')scale-=.19*Math.max(0,2*s.progress-1);
    }
    if(demo)actor.demonstrate(s.action,s.step,s.phase==='opening'?Math.min(1,s.progress*3):0);
    const fresh=tracking&&(!lastTrack||lastMode!==demo),alpha=fresh?1:1-Math.exp(-dt*26);lastTrack=tracking;lastMode=demo;
    head.position.lerp(desiredHead.set(x,y,0),alpha);head.scale.setScalar(mix(head.scale.x,scale,alpha));
    head.rotation.order='YXZ';head.rotation.set(mix(head.rotation.x,pitch,alpha),mix(head.rotation.y,yaw,alpha),mix(head.rotation.z,roll,alpha),'YXZ');
    const flex=motion(head,dt,fresh||!tracking);
    const age=(now-s.phaseTime)/1000;
    const scalp=demo?.50:(p?.scalp??.84);
    // The live root is between the cheek arches, close to the ear plane.
    // Offsets are in local skull coordinates, so they rotate with the skull.
    maskRoot.position.set(0,demo?.04:.095,demo?0:-.095);
    maskRoot.scale.set(demo?.90:.94,demo?.96:(scalp+.012)/.735,demo?.92:1.16);
    const mask=s.form==='dragon'?dragonMask:pigMask;
    head.visible=tracking&&s.showHead;actor.visible=demo&&!s.form;maskRoot.visible=Boolean(s.form);
    dragonMask.g.visible=mask===dragonMask;pigMask.g.visible=mask===pigMask;
    const blink=demo?Math.pow(Math.max(0,Math.cos(t*2)),72):0;
    const left=demo?blink:sample.eyeBlinkLeft||0,right=demo?blink:sample.eyeBlinkRight||0;
    if(s.form==='dragon'){
      const grin=demo?.34+.66*Math.max(0,Math.sin(t*2.2)):clamp(((sample.mouthSmileLeft||0)+(sample.mouthSmileRight||0))*.80,0,1);
      dragonMask.animate(0,left,right,grin);
    }else if(s.form==='pig'){
      const jaw=demo?.12+.30*Math.max(0,Math.sin(t*6.3)):clamp((sample.jawOpen||0)*1.8,0,1);
      pigMask.animate(jaw,left,right,flex,s.phase==='reveal'&&s.transformed?Math.max(0,age-cues.swap):Infinity);
    }
    hat.visible=!s.form&&s.wear==='crown';soft.g.visible=!s.form&&s.wear==='poop';
    hat.rotation.z=0;
    const landing=s.landed?Math.max(0,(now-s.landed)/1000):99;
    const bounce=landing<.8?Math.exp(-7*landing)*Math.sin(16*landing):0;
    const mountY=scalp,mountZ=demo?0:-.13;
    soft.deform(flex,bounce);
    mount.position.set(0,mountY+Math.max(0,.055*bounce),mountZ);
    if(s.phase==='reveal'&&previousState!=='reveal')itemOrigin.copy(box.g.position);
    mount.scale.set(1+.09*bounce,1-(s.wear==='poop'?.40:.13)*bounce,1+.09*bounce);
    const dropping=s.phase==='reveal'&&s.gift!=='wand';
    if(dropping&&s.dropping&&tracking){
      const u=clamp((age-cues.lift)/(cues.land-cues.lift),0,1);
      const rise=T.MathUtils.smootherstep(u,0,.73),fall=T.MathUtils.smootherstep(u,.64,1);
      head.updateWorldMatrix(true,false);
      launch.copy(itemOrigin);head.worldToLocal(launch);
      mount.position.set(mix(launch.x,0,rise),mix(launch.y,mountY+.36,rise)-.36*fall,mix(launch.z,mountZ,rise));
      mount.scale.multiplyScalar(.16+.84*T.MathUtils.smoothstep(u,0,.39));
      mount.rotation.set(0,Math.PI*2*rise,(s.gift==='poop'?.24:.12)*Math.sin(u*Math.PI*3)*(1-fall));
    }else mount.rotation.set(0,0,0);
    const hero=s.phase==='idle'&&!s.showHead;
    box.g.visible=hero||['queued','opening','reveal'].includes(s.phase);
    if(box.g.visible){
      const active=s.phase==='opening',reveal=s.phase==='reveal',amount=active?s.progress:reveal?1:0;
      let bx=hero?0:.03,by=hero?.27:s.showHead?-.58:.27;
      box.g.scale.setScalar(hero?1.68:s.showHead?.83:1.40);
      if(reveal){const shrink=clamp(1-(age-.27)*3,0,1);box.g.scale.multiplyScalar(shrink);if(!shrink)box.g.visible=false;}
      box.g.position.set(bx,by+.04*Math.sin(t*1.9),.9);
      const tension=active?amount:0,second=Math.max(0,2*amount-1);
      const tremor=.018*tension*tension*Math.sin(t*(14+tension*9));
      box.g.rotation.set(.14+.04*Math.sin(t),-.36+.14*Math.sin(t*1.3),-.08+tremor);
      const pulling=s.action==='pull',blowing=s.action==='wish';
      box.lid.position.set(pulling?-.11*second:0,.20+amount*(s.action==='peek'?.34:.12)+(reveal?age*.64:0),0);
      box.lid.rotation.z=(blowing?-.40:pulling?.35:.23)*amount+tremor;
      box.ribbon.scale.set(1+(pulling?.68:.12)*amount,1-(pulling?.42:.05)*amount,1);
      box.seal.position.set(blowing?.28*second:0,-.04+(blowing?.38*second:0),.314);
      box.seal.rotation.z=blowing?second*1.7:0;
      box.glow.visible=active||reveal;box.glow.material.opacity=amount*(.65+.26*Math.sin(t*9));
      box.breeze.visible=active&&blowing&&second>.02;
      box.breeze.scale.setScalar(.7+.3*second);box.breeze.position.y=.035*Math.sin(t*12);
    }
    drawSpell(s.gift==='wand'&&s.phase==='reveal'&&tracking,age,itemOrigin,head);
    if(s.phase==='reveal'&&s.gift==='wand'&&s.transformed){
      const after=Math.max(0,age-cues.swap),pop=Math.sin(after*15)*Math.exp(-5*after);
      maskRoot.scale.x*=1+.075*pop;maskRoot.scale.y*=1-.09*pop;
    }
    let flash=s.flash?(now-s.flash)/1000:2;
    sparks.forEach((sp,i)=>{sp.visible=flash>=0&&flash<.74&&tracking;if(!sp.visible)return;
      const a=i*2.4,r=(.12+flash*.87)*(i%3*.13+.75);
      sp.position.set(head.position.x+Math.cos(a)*r,head.position.y+.38+Math.sin(a)*r-.40*flash*flash,1.4);
      sp.scale.setScalar(1.4*(1-flash/.74));sp.rotation.z=t*3+i;
    });
    previousState=s.phase;renderer.render(scene,camera);
  }
  return {draw,dispose(){renderer.dispose();}};
}
