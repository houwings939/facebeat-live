let audio,enabled=true;
export function unlockSound(){
  if(!enabled)return;
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}
}
export function toggleSound(){enabled=!enabled;if(enabled)unlockSound();return enabled;}
export function playSound(event){
  if(!enabled||!audio||audio.state!=='running')return;
  if(event==='poof'){
    const duration=.24,buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*duration),audio.sampleRate);
    const values=buffer.getChannelData(0);
    for(let i=0;i<values.length;i++)values[i]=Math.random()*2-1;
    const puff=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain(),t=audio.currentTime;
    puff.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(1800,t);filter.frequency.exponentialRampToValueAtTime(220,t+duration);
    gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(.16,t+.02);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    puff.connect(filter).connect(gain).connect(audio.destination);puff.start();
  }
  const notes=event==='grip'?[[0,784,.12],[.11,1046,.18]]:event==='open'?[[0,440,.13],[.095,554,.14],[.19,659,.25]]:
    event==='twirl'?[[0,659,.18],[.19,831,.14],[.33,988,.15],[.45,1319,.20]]:event==='poof'?[[.10,190,.15],[.24,137,.13]]:[[0,170,.13]];
  for(const [offset,hz,duration] of notes){
    const t=audio.currentTime+offset,o=audio.createOscillator(),amp=audio.createGain();
    o.type=event==='twirl'||event==='open'?'triangle':'sine';o.frequency.setValueAtTime(hz,t);
    if(event==='land')o.frequency.exponentialRampToValueAtTime(55,t+duration);
    amp.gain.setValueAtTime(.001,t);amp.gain.exponentialRampToValueAtTime(.065,t+.012);amp.gain.exponentialRampToValueAtTime(.001,t+duration);
    o.connect(amp).connect(audio.destination);o.start(t);o.stop(t+duration+.01);
  }
}
