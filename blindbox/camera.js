export function trackCamera(video,onSample,onState){
  let token=0,stream,worker,ready=false,pending=false,lastSend=0,lastVideo=-1,timeout;
  function close(){
    token++;clearTimeout(timeout);worker?.terminate();worker=null;
    stream?.getTracks().forEach(t=>{t.onended=null;t.stop();});stream=null;video.srcObject=null;ready=false;pending=false;lastVideo=-1;
  }
  function fail(message){close();onState('error',message);}
  async function open(){
    close();const current=token;onState('loading','请允许使用摄像头…');
    try{
      if(!navigator.mediaDevices?.getUserMedia)throw Error('请通过 localhost 或 HTTPS 打开摄像头。');
      const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}},audio:false});
      if(current!==token){s.getTracks().forEach(t=>t.stop());return;}
      stream=s;s.getVideoTracks()[0].onended=()=>fail('摄像头已断开，可重试或免开镜试玩。');
      video.srcObject=s;await video.play();if(current!==token)return;
      onState('loading','正在加载本地识别模型…');
      worker=new Worker(new URL('../tracker.js',import.meta.url));timeout=setTimeout(()=>fail('识别模型加载超时，可重试。'),120000);
      worker.onmessage=({data})=>{
        if(current!==token)return;pending=false;
        if(data.error){fail('识别失败，请重试或免开镜试玩。');return;}
        if(data.ready){clearTimeout(timeout);ready=true;onState('ready','正视镜头，放松表情完成校准。');return;}
        onSample(data);
      };
      worker.onerror=()=>fail('识别线程不可用，可切换到免开镜试玩。');
      worker.postMessage({init:true,headTracking:true});
    }catch(e){if(current===token)fail(e.name==='NotAllowedError'?'摄像头权限未开启，可重试或免开镜试玩。':e.name==='NotFoundError'?'未找到摄像头，可免开镜试玩。':String(e.message||e));}
  }
  async function sample(now){
    if(!ready||pending||video.readyState<2||now-lastSend<40||video.currentTime===lastVideo)return;
    pending=true;lastSend=now;lastVideo=video.currentTime;const current=token;
    try{const frame=await createImageBitmap(video);
      if(current!==token){frame.close();return;}
      worker.postMessage({frame,t:now},[frame]);
    }catch{if(current===token)fail('读取视频帧失败，请重新开镜。');}
  }
  return {open,close,sample};
}
