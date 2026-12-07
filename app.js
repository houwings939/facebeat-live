import {moves,beat as lessonBeat,lessonChart,signals,activations} from './moves.js';
import {songs,playSong} from './songs.js';
import {makeBursts} from './effects.js';
const $ = id => document.getElementById(id);
const live=document.body.dataset.room==='live';
let song=songs[0],chart=live?song.chart:lessonChart,beat=live?song.beat:lessonBeat,musicBus,firstAudioBeat;
const good=235, perfect=105;

const available=live?moves:moves.slice(0,4);
const notify=(name,detail)=>document.dispatchEvent(new CustomEvent('facebeat:'+name,{detail}));
const video=$('cam'), stage=$('stage'), cover=$('cover'), cue=$('livecue');
const bursts=makeBursts(document.getElementById('bursts'),video);
let state='idle', mode='practice', generation=0, worker, stream, raf, audio, muted=false;
let notes=[], photos=[], score=0, combo=0, maxCombo=0, startTime=0, lastBeat=-1, cueUntil=0;
const rounds=[];
let wallIndex=0,wallTimer;
let nextSubdivision=-8;
let busy=false, lastFrame=-1, lastSend=0, lastFace=0, baseline=[], neutral=[], gate=[], phaseSince=0;
const icon=i=>'assets/'+moves[i].id+'.png';
const pressed=new Map(), trackingGrace=140, cameraDelay=135;
let holding=null;
available.forEach((m,i)=>{
  const button=document.createElement('button');
  button.className='move';button.disabled=true;
  button.innerHTML='<img src="'+icon(i)+'" alt=""><b>'+m.title+'<small>'+m.help+' · '+(i+1)+'</small></b>';
  button.onpointerdown=e=>{
    if(e.button!==0)return;
    button.setPointerCapture(e.pointerId);beginPress('p'+e.pointerId,i);
  };
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>endPress('p'+e.pointerId);
  button.onkeydown=e=>{
    if(e.key===' '||e.key==='Enter'){e.preventDefault();if(!e.repeat)beginPress(e.code,i);}
  };
  button.onclick=e=>{if(e.detail===0&&mode==='practice'){hit(i,performance.now());}};
  $('moves').append(button);
});
function resetGates(){gate=moves.map(()=>({first:0,held:false}));}
function sound(at,freq,duration=.08,type='sine',volume=.12){
  if(!audio||muted)return;
  const o=audio.createOscillator(),g=audio.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,at);o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*.42),at+duration);
  g.gain.setValueAtTime(.001,at);g.gain.exponentialRampToValueAtTime(volume,at+.005);
  g.gain.exponentialRampToValueAtTime(.001,at+duration);o.connect(g).connect(audio.destination);o.start(at);o.stop(at+duration+.01);
}
function wakeAudio(){try{audio??=new AudioContext();audio.resume().catch(()=>{});}catch{}}
$('sound').onclick=()=>{wakeAudio();muted=!muted;if(musicBus)musicBus.gain.value=muted?0:1;$('sound').textContent='声音 '+(muted?'关':'开');$('sound').setAttribute('aria-pressed',String(!muted));};
function controls(active){
  if(live){
    $('lobby').hidden=active;$('playingtools').hidden=!active;
    $('pads').hidden=!(active&&mode==='practice');
    $('inputLabel').textContent=mode==='practice'?'按 1–'+available.length+' 或点下方动作':'镜头挑战进行中';
  }
  $('start').disabled=active;$('practice').disabled=active;$('exit').hidden=!active;
  [...$('moves').children].forEach(b=>b.disabled=!(active&&mode==='practice'));
}
function stop(keepCamera=false){
  holding=null;pressed.clear();$('target').classList.remove('holding');
  musicBus?.disconnect();musicBus=null;bursts.reset();generation++;cancelAnimationFrame(raf);worker?.terminate();worker=null;
  if(!keepCamera){
    stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;stage.classList.remove('camera');
  }
  stage.classList.remove('play');controls(false);busy=false;cue.hidden=true;state=keepCamera?'onair':'idle';
  if(live){$('closeCamera').hidden=!keepCamera;$('phone').classList.remove('round-ended');}
}
function idle(message='摄像头画面与照片仅在本机处理。'){
  stop();$('source').textContent='● 待开镜';$('status').textContent=message;
  $('stagehint').textContent='脸部进入画面，跟着谱面做表情';drawPreview();
}
const hitNumber=document.createElement('b'),hitWord=document.createElement('em'),hitGrade=document.createElement('small');
const hitStamp=document.createElement('span');
hitStamp.className='hit-stamp';hitWord.textContent='Hit';
hitStamp.append(hitNumber,hitWord,hitGrade);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let hitPulse;
function showCue(text,until,streak=0){
  cue.hidden=false;cueUntil=until;
  hitPulse?.cancel();
  if(!live||streak<2){
    delete cue.dataset.streak;cue.textContent=text;return;
  }
  cue.dataset.streak=streak>=20?'peak':streak>=10?'hot':streak>=5?'warm':'start';
  hitNumber.textContent=String(streak);hitGrade.textContent=text;
  if(hitStamp.parentNode!==cue)cue.replaceChildren(hitStamp);
  if(reducedMotion.matches)return;
  const peak=streak>=10?1.16:1.10;
  hitPulse=hitStamp.animate([
    {transform:'scale(.89)',color:'#fff'},
    {transform:'scale('+peak+')',color:'#fff',offset:.22},
    {transform:'scale(.99)',color:'var(--hit-ink)',offset:.72},
    {transform:'scale(1)',color:'var(--hit-ink)'}
  ],{duration:210,easing:'ease-out'});
}
function noteImage(i){const img=new Image();img.className='note';img.alt=moves[i].title;img.src=icon(i);return img;}
// On the live lane, equal intervals of music always occupy equal screen distances.
function lanePosition(remainingMs){return 15+85*remainingMs/(live?1650:3*beat);}
function makeNote(container,m,at,duration=0){
  const img=noteImage(m),bar=duration?document.createElement('span'):null;
  if(bar){
    bar.className='hold-bar';bar.setAttribute('aria-hidden','true');container.append(bar);
    for(const accent of song.accents){
      const toTail=at+duration-accent.atMs;
      if(toTail<=.01||toTail>=duration-.01)continue;
      const tick=document.createElement('i');
      tick.style.right=(lanePosition(toTail)-lanePosition(0))+'cqw';
      bar.append(tick);
    }
    img.alt+=' · 保持到条尾';
  }
  container.append(img);
  return {m,at,duration,img,bar,grade:null};
}
function positionNote(n,elapsed){
  const remaining=n.at-elapsed;
  const head=n===holding?Math.max(0,remaining):remaining;
  const x=lanePosition(head);
  n.img.style.left=x+'%';
  if(n.bar){
    n.bar.style.left=x+'%';
    n.bar.style.width=Math.max(0,lanePosition(remaining+n.duration)-x)+'%';
  }
}
function drawPreview(){
  const c=$('notes');c.replaceChildren();
  if(live)$('speedlabel').textContent=song.title+' · '+song.bpm+' BPM';
  const entries=live?song.chart.slice(0,8):[0,1,2,3];
  entries.forEach((entry,i)=>{
    const n=makeNote(c,live?entry.move:entry,live?entry.atMs:0,entry.durationMs);
    if(live)positionNote(n,0);else n.img.style.left=(15+23*i)+'%';
  });
}
function setStats(){
  $('score').textContent=String(score).padStart(4,'0');$('combo').textContent=combo>=2?combo+' Hit':String(combo);
  $('combo').classList.toggle('streak',combo>=2);
  $('progress').textContent=String(notes.filter(n=>n.grade).length).padStart(2,'0')+' / '+String(chart.length).padStart(2,'0');
}
function play(){
  state='playing';startTime=performance.now()+4*beat+60;lastBeat=-5;nextSubdivision=-8;stage.classList.add('play');
  const c=$('notes');c.replaceChildren();
  notes=chart.map((entry,i)=>makeNote(c,live?entry.move:entry,live?entry.atMs:i*2*beat,entry.durationMs));
  if(live&&audio){
    firstAudioBeat=audio.currentTime+(startTime-performance.now())/1000;
    musicBus=playSong(audio,song,firstAudioBeat,muted);
    startTime+=1000*(audio.outputLatency||0);
  }
  resetGates();setStats();notify('round',{song:song.title});
  $('stagehint').textContent=mode==='practice'?'点击表情卡或按对应数字键':'图标到圆环时做表情，打完记得放松';
  $('status').textContent=mode==='practice'?'按键试玩 · 四格使用对应表情图标。':'镜头已开启 · 照片只留在本页。';
}
function picture(index){
  if(mode!=='camera'||!video.videoWidth)return icon(index);
  const cv=document.createElement('canvas');cv.width=320;cv.height=240;const ctx=cv.getContext('2d');
  const s=Math.min(video.videoWidth/4,video.videoHeight/3);
  ctx.translate(320,0);ctx.scale(-1,1);ctx.drawImage(video,(video.videoWidth-4*s)/2,(video.videoHeight-3*s)/2,4*s,3*s,0,0,320,240);
  return cv.toDataURL('image/jpeg',.8);
}
function resolveNote(n,grade){
  if(n.grade)return;
  n.grade=grade;n.img.hidden=true;
  if(n.bar)n.bar.hidden=true;
  if(holding===n){holding=null;$('target').classList.remove('holding');}
  if(grade==='MISS')combo=0;else{
    bursts.hit(mode);combo++;maxCombo=Math.max(combo,maxCombo);score+=grade==='PERFECT'?150:100;
    const target=$('target');target.classList.remove('hit');void target.offsetWidth;target.classList.add('hit');
    if(!live&&audio)sound(audio.currentTime+.005,grade==='PERFECT'?500:300,.11,'triangle',.17);
  }
  showCue(grade,performance.now()+435,combo);
  notify('grade',{grade,combo,title:moves[n.m].title});
  const index=notes.indexOf(n);const slot=live?[0,1,2,3].map(i=>Math.round((notes.length-1)*i/3)).indexOf(index):index;
  if(slot>=0&&slot<4)photos[slot]={url:picture(n.m),m:n.m,grade};
  setStats();
}
function hit(index,stamp){
  if(state!=='playing')return;
  const elapsed=stamp-startTime;
  const n=notes.filter(n=>!n.grade&&n!==holding&&n.m===index&&Math.abs(elapsed-n.at)<=good).sort((a,b)=>Math.abs(a.at-elapsed)-Math.abs(b.at-elapsed))[0];
  if(!n)return;
  const grade=Math.abs(elapsed-n.at)<=perfect?'PERFECT':'GOOD';
  if(!n.duration){resolveNote(n,grade);return;}
  if(holding)return;
  holding=n;n.headGrade=grade;n.lastValid=stamp;
  n.bar.classList.add('active');$('target').classList.add('holding');
}
function beginPress(source,i){
  if(mode!=='practice'||state!=='playing'||pressed.has(source))return;
  pressed.set(source,i);hit(i,performance.now());
}
function endPress(source){
  const i=pressed.get(source);pressed.delete(source);
  if(holding&&holding.m===i&&![...pressed.values()].includes(i)){
    resolveNote(holding,performance.now()-startTime>=holding.at+holding.duration?holding.headGrade:'MISS');
  }
}
window.addEventListener('keydown',e=>{if(!e.repeat&&state==='playing'&&mode==='practice'&&!document.querySelector('dialog[open]')&&/^[1-9]$/.test(e.key)&&Number(e.key)<=available.length&&e.target.tagName!=='INPUT'&&e.target.tagName!=='TEXTAREA'){e.preventDefault();beginPress(e.code||e.key,Number(e.key)-1);}});
window.addEventListener('keyup',e=>endPress(e.code||e.key));
window.addEventListener('blur',()=>{for(const source of pressed.keys())endPress(source);});
function onScores(s,t,pose){
  if(!s){
    if(t-lastFace>180)resetGates();
    if(state==='calibrating')neutral=[];
    return;
  }
  lastFace=t;const values=signals(s,pose);
  if(state==='calibrating'){
    neutral.push(values);
    if(neutral.length>=12){
      baseline=values.map((_,i)=>neutral.map(v=>v[i]).sort((a,b)=>a-b)[Math.floor(neutral.length/2)]);
      play();
    }
    return;
  }
  if(state!=='playing')return;
  const levels=activations(values,baseline);
  if(holding){
    const tail=startTime+holding.at+holding.duration;
    if(t-holding.lastValid>trackingGrace)resolveNote(holding,'MISS');
    else if(t>=tail&&holding.lastValid>=tail-55)resolveNote(holding,holding.headGrade);
    else if(levels[holding.m]>=.60){
      holding.lastValid=t;
      if(t-startTime>=holding.at+holding.duration)resolveNote(holding,holding.headGrade);
    }
  }
  levels.forEach((delta,i)=>{
    const g=gate[i],threshold=1;
    if(delta<threshold*.60){g.held=false;g.first=0;return;}
    if(g.held||delta<threshold){if(!g.held)g.first=0;return;}
    if(!g.first||t-g.first>175){g.first=t;return;}
    g.held=true;hit(i,g.first);
  });
}
async function sendFrame(t){
  if(busy||!worker||video.readyState<2||t-lastSend<31||video.currentTime===lastFrame)return;
  busy=true;lastSend=t;lastFrame=video.currentTime;
  const token=generation;
  try{
    const frame=await createImageBitmap(video);
    if(token!==generation){frame.close();return;}
    worker.postMessage({frame,t},[frame]);
  }catch{if(token===generation)idle('浏览器无法读取视频帧，可使用新版 Chrome / Edge 或按键试玩。');}
}
function backing(now){
  if(!audio||audio.state!=='running')return;
  const halfBeat=beat/2,elapsed=now-startTime;
  while(nextSubdivision*halfBeat<=elapsed+100){
    const step=nextSubdivision++,delta=step*halfBeat-elapsed;
    if(delta < -45 || step>notes.at(-1).at/halfBeat+1)continue;
    const at=audio.currentTime+Math.max(.003,delta/1000);
    if(step<0){if(step%2===0)sound(at,200,.07,'triangle',.10);continue;}
    if(step%4===0)sound(at,145,.14,'sine',.20);
    if(step%4===2)sound(at,285,.075,'triangle',.14);
    if(step%2===1)sound(at,2200,.035,'triangle',.035);
    if(step%4===0)sound(at,[262,311,349,294][Math.floor(step/4)%4],.18,'triangle',.06);
  }
}
function tick(now){bursts.draw(now);
  if(state==='calibrating'){
    if(now-phaseSince>20000){idle('未能校准人脸。请正对光源，重新开启摄像头。');return;}
    sendFrame(now);
  } else if(state==='playing'){
    if(!live)backing(now);
    if(mode==='camera')sendFrame(now);
    // During the count-in map the scheduled beat to audible output time, including device latency.
    // Freeze the mapping for play so changes in timestamp estimates cannot change scroll speed.
    if(musicBus&&now<startTime-beat){
      const stamp=audio.getOutputTimestamp?.();
      if(stamp?.contextTime>0&&Math.abs(stamp.performanceTime-now)<150){
        startTime=stamp.performanceTime+(firstAudioBeat-stamp.contextTime)*1000;
      }
    }
    const elapsed=now-startTime, beatNo=Math.floor(elapsed/beat);
    if(beatNo!==lastBeat){
      lastBeat=beatNo;

      if(beatNo<0)showCue(String(-beatNo),now+beat*.75);
    }
    if(now>cueUntil)cue.hidden=true;
    const deferred=mode==='camera'?cameraDelay:0;
    for(const n of notes){
      if(n.grade)continue;
      const remain=n.at-elapsed;
      positionNote(n,elapsed);
      if(n===holding){
        if(mode==='camera'){
          if(now-n.lastValid>trackingGrace+cameraDelay)resolveNote(n,'MISS');
        }else if(![...pressed.values()].includes(n.m))resolveNote(n,'MISS');
        else if(elapsed>=n.at+n.duration)resolveNote(n,n.headGrade);
      }else if(remain < -good-deferred)resolveNote(n,'MISS');
    }
    const current=notes.find(n=>!n.grade);
    if(elapsed>=-beat&&current){
      const action=current===holding?'保持到条尾 · ':current.duration?'长条 · ':'下一拍 · ';
      const help=current.duration?(mode==='practice'?'按住 '+(current.m+1)+' 到条尾':moves[current.m].help+'并保持'):moves[current.m].help;
      $('stagehint').textContent=mode==='camera'&&now-lastFace>600?'暂时没看到脸 · 请回到画面中央':action+moves[current.m].title+' / '+help;
    }
    if(!current&&elapsed>(live?song.bars.length*4*beat:notes.at(-1).at+700)){finish();return;}
  } else return;
  raf=requestAnimationFrame(tick);
}
async function start(which){
  stop(Boolean(live&&which==='camera'&&stream?.active));const token=generation;mode=which;score=0;combo=0;maxCombo=0;photos=[];neutral=[];baseline=[];notes=[];
  lastFace=0;lastFrame=-1;lastSend=0;cueUntil=0;
  if(live){if($('results').open)$('results').close();$('closeCamera').hidden=true;}
  else{$('results').hidden=true;$('album').replaceChildren();}
  controls(true);setStats();wakeAudio();
  if(audio?.state==='suspended'){try{await audio.resume();}catch{} if(token!==generation)return;}
  if(which==='practice'){ $('source').textContent='● 按键试玩';play();raf=requestAnimationFrame(tick);return;}
  state='loading';$('source').textContent='● 正在开镜';$('status').textContent='请允许摄像头访问，正在加载本地识别模型…';
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw Error('请通过 localhost 或 HTTPS 打开，再允许使用摄像头。');
    const st=stream?.active?stream:await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}},audio:false});
    if(token!==generation){st.getTracks().forEach(t=>t.stop());return;}
    stream=st;video.srcObject=st;await video.play();if(token!==generation)return;
    stage.classList.add('camera');worker=new Worker('./tracker.js');
    const timer=setTimeout(()=>{if(token===generation&&state==='loading')idle('模型加载超时，请重新开启摄像头。');},120000);
    worker.onerror=e=>{clearTimeout(timer);if(token===generation)idle('识别线程启动失败：'+e.message);};
    worker.onmessage=({data})=>{
      if(token!==generation)return;busy=false;
      if(data.error){clearTimeout(timer);idle('识别失败：'+data.error);return;}
      if(data.ready){
        clearTimeout(timer);state='calibrating';phaseSince=performance.now();$('source').textContent='● 摄像头';
        $('stagehint').textContent='保持自然表情，正视镜头';$('status').textContent='正在校准你的自然表情…';raf=requestAnimationFrame(tick);
      }else {bursts.locate(data.pose);onScores(data.scores,data.t,data.pose);}
    };
    worker.postMessage({init:true});
  }catch(e){if(token===generation)idle(e.name==='NotAllowedError'?'摄像头授权未开启。可调整浏览器权限后重试，或先用按键试玩。':e.name==='NotFoundError'?'未找到摄像头，可先用按键试玩。':String(e.message||e));}
}
function finish(){
  const practice=mode==='practice',onAir=live&&!practice&&stream?.active;
  stop(onAir);$('source').textContent=onAir?'● 镜头直播':live?'● 直播间':'● 本局结束';drawPreview();
  $('stagehint').textContent='本局已完成';
  const result={photos:[...photos],title:practice?'试玩表情四格':'我的鬼脸四格',song:song.title,
    summary:'得分 '+score+'　/　最高连击 '+maxCombo+'　/　命中 '+notes.filter(n=>n.grade!=='MISS').length+' 拍'};
  if(live){
    $('phone').classList.add('round-ended');
    rounds.unshift(result);if(rounds.length>8)rounds.pop();
    const wall=$('wallButton');clearTimeout(wallTimer);
    const thumbs=result.photos.map(p=>{const im=new Image();im.alt='';im.src=p.url;return im;});
    $('wallThumb').replaceChildren(...thumbs);
    wall.querySelector('b').textContent='本局四格';wall.hidden=false;wall.classList.add('presenting');wall.setAttribute('aria-label','打开照片墙，共 '+rounds.length+' 组四格');
    wallTimer=setTimeout(()=>{wall.classList.remove('presenting');wall.querySelector('b').textContent='照片墙';},4000);
    if($('results').open){wallIndex=Math.min(wallIndex+1,rounds.length-1);showWallRound();}
    $('status').textContent='本局四格已收入照片墙。';notify('finish',{combo:maxCombo});return;
  }
  $('status').textContent='可以重新挑战，或保存这一局的四格。';
  displayRound(result);$('results').hidden=false;$('results').scrollIntoView({behavior:'smooth',block:'nearest'});
}
function displayRound(result){
  $('albumTitle').textContent=result.title;
  $('album').replaceChildren();
  result.photos.forEach(p=>{const f=document.createElement('figure');const im=new Image();im.src=p.url;im.alt=moves[p.m].title;const cap=document.createElement('figcaption');cap.textContent=moves[p.m].title+' · '+p.grade;f.append(im,cap);$('album').append(f);});
  $('summary').textContent=result.summary;
}
function showWallRound(){
  const result=rounds[wallIndex];displayRound(result);
  $('albumTitle').textContent=result.song+' · 四格';
  $('position').textContent=(rounds.length-wallIndex)+' / '+rounds.length;
  $('older').disabled=wallIndex===rounds.length-1;$('newer').disabled=wallIndex===0;
}
$('save').onclick=async()=>{
  const result=live?rounds[wallIndex]:{photos,title:$('albumTitle').textContent,summary:$('summary').textContent};
  const canvas=document.createElement('canvas');canvas.width=760;canvas.height=700;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#251d31';ctx.fillRect(0,0,760,700);
  ctx.fillStyle='#d8ff6b';ctx.font='bold 36px sans-serif';ctx.fillText('FACEBEAT / '+result.title,24,52);
  await Promise.all(result.photos.map(async(p,i)=>{
    const img=new Image();img.src=p.url;await img.decode();const x=24+(i%2)*360,y=76+Math.floor(i/2)*285;
    ctx.fillStyle='#f5eadb';ctx.fillRect(x,y,346,270);ctx.fillStyle='#b79bde';ctx.fillRect(x+8,y+8,330,224);
    const scale=Math.min(330/img.width,224/img.height);ctx.drawImage(img,x+173-img.width*scale/2,y+120-img.height*scale/2,img.width*scale,img.height*scale);
    ctx.fillStyle='#251d31';ctx.font='bold 18px sans-serif';ctx.fillText(moves[p.m].title+' / '+p.grade,x+10,y+255);
  }));
  ctx.fillStyle='#fff';ctx.fillText(result.summary,24,671);
  canvas.toBlob(blob=>{if(!blob)return;const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='facebeat-four-shots.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);});
};
$('start').onclick=()=>start('camera');$('practice').onclick=()=>start('practice');$('exit').onclick=()=>idle('已退出，可重新开始。');
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state!=='idle')idle('页面已切换，本局已结束。');});
window.addEventListener('pagehide',()=>stop());drawPreview();
if(live){
  const picker=$('song');
  songs.forEach((s,i)=>picker.add(new Option(s.title,String(i))));
  function selectSong(){
    song=songs[Number(picker.value)];beat=song.beat;chart=song.chart;
    $('speedlabel').textContent=song.title+' · '+song.bpm+' BPM';
    $('progress').textContent='00 / '+chart.length;
    drawPreview();
  }
  picker.onchange=selectSong;selectSong();
  const gallery=$('results');
  $('wallButton').onclick=()=>{wallIndex=0;showWallRound();gallery.hidden=false;gallery.showModal();};
  $('backroom').onclick=()=>gallery.close();
  gallery.onclose=()=>{gallery.hidden=true;};
  $('older').onclick=()=>{wallIndex++;showWallRound();};
  $('newer').onclick=()=>{wallIndex--;showWallRound();};
  $('closeCamera').onclick=()=>idle('镜头已关闭。');
}
