// Holds are measured in seconds of recognised input, independent of display frame rate.
export const rituals={
  wish:[
    {title:'闭眼许个愿',hint:'闭上双眼默数约一秒，听到叮声就睁眼。',seconds:1.15},
    {title:'睁眼，朝金封条吹气',hint:'看向盒子，保持吹气的嘴型，把封条吹起来。',seconds:1.65}
  ],
  peek:[
    {title:'靠近盒缝，偷偷看一眼',hint:'脸往镜头靠近一点，保持到盒盖透光。',seconds:1.20},
    {title:'保持靠近，挑眉顶开盒盖',hint:'抬起双眉别松，看看盖子能撑多久。',seconds:1.55}
  ],
  pull:[
    {title:'用嘴叼住蝴蝶结',hint:'把嘴唇噘起来对准丝带，保持到它绷紧。',seconds:1.05},
    {title:'叼紧丝带，往后拉',hint:'保持噘嘴，头往后撤一点，等丝带松开。',seconds:1.75}
  ]
};
export function signals(scores,pose){
  return {eyes:Math.min(scores.eyeBlinkLeft,scores.eyeBlinkRight),
    brow:Math.max(scores.browInnerUp,(scores.browOuterUpLeft+scores.browOuterUpRight)/2),
    pout:Math.max(scores.mouthPucker,scores.mouthFunnel*.9),width:pose.width3};
}
export function strength(action,step,v,base,origin,grip){
  const delta=(key,threshold)=>(v[key]-base[key])/(Math.max(.24,1-base[key])*threshold);
  const close=delta('eyes',.52),pout=delta('pout',.34),near=(v.width/origin-1)/.115;
  if(action==='wish')return step?Math.min(pout,(1-close)/.65):close;
  if(action==='peek')return step?Math.min(near,delta('brow',.32)):near;
  return step?Math.min(pout,(1-v.width/grip)/.105):pout;
}
