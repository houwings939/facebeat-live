// Holds are measured in seconds of recognised input, independent of display frame rate.
// One held action per box: about 2.5 s builds suspense without stalling the stream.
export const rituals={
  wish:{title:'闭眼许个愿',hint:'闭上双眼默默许愿，听到礼物揭晓的提示音再睁眼。',seconds:2.5},
  peek:{title:'凑近盒缝，偷偷看一眼',hint:'脸往镜头靠近一点，保持到盒盖被顶开。',seconds:2.5},
  pull:{title:'噘嘴叼住蝴蝶结',hint:'把嘴唇噘起来对准丝带，保持到蝴蝶结松开。',seconds:2.5}
};
export function signals(scores,pose){
  return {eyes:Math.min(scores.eyeBlinkLeft,scores.eyeBlinkRight),
    pout:Math.max(scores.mouthPucker,scores.mouthFunnel*.9),width:pose.width3};
}
export function strength(action,v,base,origin){
  const delta=(key,threshold)=>(v[key]-base[key])/(Math.max(.24,1-base[key])*threshold);
  if(action==='wish')return delta('eyes',.52);
  if(action==='peek')return (v.width/origin-1)/.115;
  return delta('pout',.34);
}
