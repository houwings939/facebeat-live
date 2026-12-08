import {unlockSound,toggleSound,playSound} from './sound.js';
import {rituals,signals,strength} from './rituals.js';
import {cues} from './reveal.js';
import {createTheater} from './scene.js';
import {trackCamera} from './camera.js';

const $=id=>document.getElementById(id),phone=document.querySelector('.phone'),video=$('cam');
const gifts={crown:'加冕皇冠',poop:'损友加冕',wand:'变身魔法棒'};
const formNames={pig:'猪猪',dragon:'奶龙'};
const formBag=[];
const thumb={crown:'crown',poop:'poop',wand:'wand'};
const names=['麦芽糖','半颗栗子','阿九','小竹'];
const s={phase:'idle',phaseTime:0,wear:null,form:null,showHead:false,action:'wish',step:0,gift:null,progress:0,camera:false,pose:null,sample:null,trackTime:0,visualTime:0,vw:640,vh:480,landed:0,flash:0,dropping:false,twirl:false,transformed:false};
let theater;
try{theater=createTheater($('art'));}catch(e){$('notice').textContent='3D 画布未能启动。请开启浏览器图形加速，或换用支持 WebGL 的浏览器。';$('primary').disabled=true;$('alt').disabled=true;$('pack').disabled=true;$('camera').disabled=true;throw e;}
let consumedHold=false;
let cameraState='off',baseline=null,calibration=[],calibrationStart=0,autoOpen=false,held=false,charge=0,slip=0,originWidth=0,gripWidth=0;
let lastDraw=0,frameReq=0,giftBag=[],actionBag=[],sender=0,likes=286,pair=[],before=null,liveValue=0,preview=false;
const limit=n=>Math.max(0,Math.min(1,n));
function take(bag,values){
  if(!bag.length){bag.push(...values);for(let i=bag.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}}
  return bag.pop();
}
function chat(name,msg){const row=document.createElement('div'),user=document.createElement('b');user.textContent=name;row.append(user,document.createTextNode(msg));$('chat').append(row);while($('chat').children.length>2)$('chat').firstElementChild.remove();}
function phase(name){s.phase=name;s.phaseTime=performance.now();phone.dataset.phase=name;held=false;update();}
function notice(text=''){$('notice').textContent=text;}
function update(){
  const b=$('primary'),alt=$('alt'),packable=['idle','queued','worn'].includes(s.phase);
  const loading=cameraState==='loading'||cameraState==='calibrating';
  $('camera').textContent=loading?'取消开镜':s.camera?'关闭镜头':'开启镜头';
  $('source').textContent=s.camera?'● 镜头直播':preview?'● 免开镜试玩':'礼物盲盒';
  phone.classList.toggle('is-camera',s.camera);phone.classList.toggle('actor',s.showHead);
  const bar=document.querySelector('.wearbar');bar.hidden=!s.wear&&!s.form;
  $('worn').textContent=s.form?'变身 · '+formNames[s.form]+'头套':s.wear?gifts[s.wear]:'';
  $('remove').disabled=!['idle','queued','worn'].includes(s.phase);
  $('pack').disabled=!packable||loading;$('albumBtn').hidden=pair.length!==2;
  $('meter').hidden=s.phase!=='opening';
  b.hidden=false;b.disabled=false;alt.hidden=false;alt.disabled=false;b.classList.remove('hold');
  let title,hint,tag;
  if(['idle','worn'].includes(s.phase)){
    tag='GIFT STUDIO / LIVE';title=s.phase==='idle'?'有人给你藏了份礼物':s.form?'来，看看你的新模样':s.wear=== 'poop'?'陛下，今天的王冠有点软':s.wear==='crown'?'今天由你加冕':'再拆一盒？';
    hint=s.wear?'头饰会跟着你 10 秒，然后自动消失。可以提前摘下，也可以让下一件礼物替换。':'收一个随机盲盒，或切到送礼人视角亲自装盒。';
    if(s.form)hint=(s.form==='dragon'?'微笑或眨眨眼':'张嘴或眨眨眼')+'，变身 10 秒后自动结束。';
    b.textContent='收个随机盲盒 ↗';alt.textContent='亲自装盒';
  }else if(s.phase==='queued'){
    tag='INCOMING GIFT';title=names[(sender-1)%names.length]+' 送来一个盲盒';
    hint=loading?'准备镜头中，也可以直接免开镜试玩。':'准备好再拆。盒子里的秘密已经藏好了。';
    b.textContent=loading?'正在准备镜头…':s.camera?'开始拆盒 ↗':'开镜拆盒 ↗';b.disabled=loading;
    alt.textContent=s.camera?'暂时收起':'免开镜试玩';
  }else if(s.phase==='opening'){
    const part=rituals[s.action][s.step];
    tag='UNSEAL';title=(s.step+1)+' / 2　'+part.title+' · '+part.seconds.toFixed(1)+' 秒';
    hint=part.hint+(s.camera?'':'（按住代演）');
    b.textContent=s.camera?'等待动作…':'按住模拟动作';b.disabled=s.camera;b.classList.toggle('hold',!s.camera);alt.textContent='取消';
  }else{
    tag='THE REVEAL';title=s.phase==='settle'?(s.form?'噗！变成'+formNames[s.form]+'了！':gifts[s.gift]):'盒子打开了…';
    hint=s.phase==='settle'?'看镜头，留一张开盒后的反应照。':'礼物正在揭晓';b.hidden=true;alt.hidden=true;
  }
  $('tag').textContent=tag;$('title').textContent=title;$('hint').textContent=hint;
}
function sendGift(choice){
  if(!['idle','queued','worn'].includes(s.phase))return;
  s.gift=choice||take(giftBag,Object.keys(gifts));s.action=take(actionBag,Object.keys(rituals));s.progress=0;s.dropping=false;s.twirl=false;s.transformed=false;sender++;
  notice();before=null;chat(names[(sender-1)%4],'藏好了一份礼物 🎁');phase('queued');
}
function begin(){
  autoOpen=false;s.showHead=true;s.progress=0;s.step=0;charge=0;slip=0;liveValue=0;originWidth=s.pose?.width3||baseline?.width||1;gripWidth=originWidth;
  notice();phase('opening');$('meter').querySelector('i').style.width='0';
}
function cameraOff(message=''){
  tracker.close();autoOpen=false;cameraState='off';s.camera=false;s.pose=null;s.sample=null;s.trackTime=0;s.visualTime=0;baseline=null;calibration=[];
  if(['opening','reveal','settle'].includes(s.phase)){before=null;s.progress=0;s.dropping=false;phase('queued');}
  preview=true;update();notice(message);
}
function getBaseline(samples,key){return samples.map(v=>v[key]).sort((a,b)=>a-b)[Math.floor(samples.length/2)];}
function onSample({scores,pose,t}){
  if(pose){s.pose=pose;s.visualTime=t;s.vw=video.videoWidth;s.vh=video.videoHeight;}
  if(!scores||!pose||pose.estimated){if(cameraState==='calibrating')calibration=[];liveValue=0;return;}
  s.sample=scores;s.trackTime=t;
  const v=signals(scores,pose);
  if(cameraState==='calibrating'){
    calibration.push(v);if(calibration.length<12)return;
    baseline=Object.fromEntries(Object.keys(v).map(k=>[k,getBaseline(calibration,k)]));cameraState='on';notice();update();
    if(autoOpen&&s.phase==='queued')begin();
    return;
  }
  if(!baseline||s.phase!=='opening')return;
  liveValue=strength(s.action,s.step,v,baseline,originWidth,gripWidth);
}
const tracker=trackCamera(video,onSample,(state,txt)=>{
  if(state==='error'){cameraOff(txt);return;}
  cameraState=state==='ready'?'calibrating':state;s.camera=state==='ready';preview=false;
  if(s.camera){calibrationStart=performance.now();calibration=[];s.showHead=true;}
  update();notice(txt);
});
function snap(){
  theater.draw(s,performance.now());
  const cv=document.createElement('canvas');cv.width=300;cv.height=396;const c=cv.getContext('2d');
  const art=$('art'),ratio=art.clientHeight/art.clientWidth;
  const fullH=300*ratio,offset=(fullH-396)*.34;
  if(s.camera&&video.videoWidth){
    c.save();c.translate(300,-offset);c.scale(-1,1);const fit=Math.max(300/video.videoWidth,fullH/video.videoHeight);
    const vw=video.videoWidth*fit,vh=video.videoHeight*fit;c.drawImage(video,(300-vw)/2,(fullH-vh)/2,vw,vh);c.restore();
  }else{const g=c.createLinearGradient(0,0,0,396);g.addColorStop(0,'#c8e2b4');g.addColorStop(1,'#528874');c.fillStyle=g;c.fillRect(0,0,300,396);}
  c.drawImage(art,0,-offset,300,fullH);return cv.toDataURL('image/jpeg',.87);
}
function reveal(){
  playSound('open');before=snap();s.progress=0;s.flash=performance.now();s.dropping=false;notice();phase('reveal');
}
const effectDuration=10_000;
// 头套和头饰都只停留 10 秒：各自从出现起计时，到点自动消失。
function timedEffect(key){
  let until=0,timer;
  const set=value=>{
    clearTimeout(timer);
    s[key]=value;
    until=value?performance.now()+effectDuration:0;
    if(value)timer=setTimeout(()=>expire(performance.now()),effectDuration);
  };
  const expire=now=>{
    if(!s[key]||now<until)return;
    set(null);
    update();
  };
  return {set,expire};
}
const formEffect=timedEffect('form'),wearEffect=timedEffect('wear');
const setForm=formEffect.set,setWear=wearEffect.set;
function transform(){
  playSound('poof');s.transformed=true;setForm(take(formBag,Object.keys(formNames)));s.flash=performance.now();update();
}
function tick(now){
  frameReq=requestAnimationFrame(tick);
  formEffect.expire(now);wearEffect.expire(now);
  if(now-lastDraw<1000/32)return;
  const elapsed=now-lastDraw,dt=Math.min(.08,elapsed/1000);lastDraw=now;tracker.sample(now);
  const age=now-s.phaseTime,lost=s.camera&&now-s.trackTime>420;
  if(cameraState==='calibrating'&&now-calibrationStart>18000){cameraOff('未能校准。请正对镜头重试，或免开镜试玩。');}
  if(s.phase==='opening'){
    const part=rituals[s.action][s.step];
    const performing=s.camera?(!lost&&liveValue>=.85):held;
    if(performing){charge+=dt;slip=0;}
    else if((slip+=dt)>.18){charge=Math.max(0,charge-dt*.65);}
    s.progress=(s.step+limit(charge/part.seconds))/2;
    $('meter').firstElementChild.style.width=Math.round(s.progress*100)+'%';
    if(s.camera)notice(lost?'暂时看不到脸，回到画面就能继续。':'');
    if(charge>=part.seconds){
      if(s.step===1)reveal();
      else{
        s.step=1;charge=0;slip=0;liveValue=0;gripWidth=s.pose?.width3||originWidth;
        playSound('grip');update();
      }
    }
  }else if(['reveal','settle'].includes(s.phase)&&lost){
    s.phaseTime+=elapsed;notice('请回到画面中央，礼物会接着揭晓。');
  }else if(s.phase==='reveal'){
    notice();
    if(s.gift==='wand'){
      if(!s.twirl&&age>=800){s.twirl=true;playSound('twirl');}
      if(!s.transformed&&age>=cues.swap*1000)transform();
      if(age>=cues.clear*1000){if(s.form)chat('阿九',s.form==='dragon'?'这双圆眼睛！是奶龙！':'说好的仙女呢？怎么是猪猪！');phase('settle');}
    }
    if(s.gift!=='wand'){
      if(age>=cues.lift*1000&&!s.dropping){s.dropping=true;setForm(null);setWear(s.gift);update();}
      if(age>=cues.land*1000){playSound('land');s.landed=now;s.dropping=false;setWear(s.gift);chat('小竹',s.gift==='poop'?'等等，怎么王冠底下还有一坨！':'陛下，请点个头！');phase('settle');}
    }
  }else if(s.phase==='settle'&&age>=1250&&!lost){
    notice();
    if(s.gift!=='wand'||s.form)pair=[before,snap()];
    before=null;phase('worn');
  }
  theater.draw(s,now);
}
function holdStartEvent(e){
  consumedHold=!s.camera&&s.phase==='opening';
  if(!consumedHold||held)return;
  e.preventDefault();held=true;
  if(e.pointerId!==undefined)$('primary').setPointerCapture(e.pointerId);
}
$('primary').onpointerdown=holdStartEvent;$('primary').onpointerup=$('primary').onpointercancel=()=>{held=false;};
$('primary').onkeydown=e=>{if([' ','Enter'].includes(e.key)&&!e.repeat)holdStartEvent(e);};
$('primary').onkeyup=()=>{held=false;};
$('primary').onclick=()=>{
  if(consumedHold){consumedHold=false;return;}
  if(['idle','worn'].includes(s.phase))sendGift();
  else if(s.phase==='queued'){if(s.camera&&baseline)begin();else{autoOpen=true;tracker.open();}}
};
function openDrawer(){if(!$('pack').disabled)$('drawer').showModal();}
$('alt').onclick=()=>{
  if(['idle','worn'].includes(s.phase))openDrawer();
  else if(s.phase==='queued'&&(!s.camera||cameraState==='calibrating')){cameraOff();preview=true;begin();}
  else {autoOpen=false;s.progress=0;notice();phase(s.wear||s.form?'worn':'idle');}
};
$('camera').onclick=()=>{if(cameraState!=='off')cameraOff('镜头已关闭。');else tracker.open();};
$('remove').onclick=()=>{if(s.form)setForm(null);else setWear(null);s.landed=0;update();};
$('pack').onclick=openDrawer;$('closePack').onclick=()=>$('drawer').close();
for(const k of Object.keys(gifts)){
  const b=document.createElement('button');b.innerHTML='<img alt="" src="blindbox/'+thumb[k]+'.png">'+gifts[k];b.onclick=()=>{$('drawer').close();sendGift(k);};$('gifts').append(b);
}
$('albumBtn').onclick=()=>{if(pair.length!==2)return;$('photos').replaceChildren();pair.forEach((url,i)=>{const tile=document.createElement('div'),img=new Image(),cap=document.createElement('b');img.src=url;cap.textContent=i?'开盒后':'开盒前';tile.append(img,cap);$('photos').append(tile);});$('gallery').showModal();};
$('closeAlbum').onclick=()=>$('gallery').close();
$('save').onclick=async()=>{
  const cv=document.createElement('canvas');cv.width=654;cv.height=505;const c=cv.getContext('2d');c.fillStyle='#f8edd7';c.fillRect(0,0,654,505);
  c.fillStyle='#244737';c.font='bold 24px sans-serif';c.fillText('开盒有戏  /  REACTION STRIP',18,37);
  await Promise.all(pair.map(async(url,i)=>{const im=new Image();im.src=url;await im.decode();const x=18+318*i;c.drawImage(im,x,55,300,396);c.fillText(i?'开盒后':'开盒前',x,485);}));
  cv.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='开盒有戏-反应照.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);});
};
$('follow').onclick=()=>{const v=$('follow').getAttribute('aria-pressed')!=='true';$('follow').setAttribute('aria-pressed',v);$('follow').textContent=v?'已关注':'＋关注';};
$('audience').onclick=()=>$('people').showModal();$('closePeople').onclick=()=>$('people').close();
$('like').onclick=()=>{$('like').querySelector('small').textContent=++likes;};
$('bar').onsubmit=e=>{e.preventDefault();const box=$('comment');if(box.value.trim())chat('我',box.value.trim());box.value='';box.blur();};
chat('麦芽糖','今天是谁给主播准备的惊喜？');
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frameReq);if(cameraState!=='off')cameraOff('切回后可重新开启镜头。');held=false;}else{lastDraw=performance.now();cancelAnimationFrame(frameReq);frameReq=requestAnimationFrame(tick);}});
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frameReq);tracker.close();});
window.addEventListener('pageshow',e=>{if(e.persisted){cameraOff();cancelAnimationFrame(frameReq);frameReq=requestAnimationFrame(tick);}});
update();frameReq=requestAnimationFrame(tick);

document.addEventListener('pointerdown',unlockSound,{once:true});
document.addEventListener('keydown',unlockSound,{once:true});

$('sound').onclick=()=>{const enabled=toggleSound();$('sound').setAttribute('aria-pressed',String(enabled));$('sound').textContent=enabled?'声音 开':'声音 关';};
