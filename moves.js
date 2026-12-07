export const moves = [
  {id:'smile', title:'假笑营业', help:'咧开嘴角'},
  {id:'kiss', title:'金鱼嘟嘴', help:'收拢双唇'},
  {id:'wow', title:'掉下巴', help:'抬眉张嘴'},
  {id:'wink', title:'电眼放送', help:'眨任意单眼'},
  {id:'brow', title:'真的假的', help:'抬起双眉'},
  {id:'tilt', title:'歪头问号', help:'向任一侧歪头'}
];
export const lessonChart=[0,1,2,3,1,0,3,2];
export const beat=625;
export function signals(s, pose){
  const brow=Math.max(s.browInnerUp,(s.browOuterUpLeft+s.browOuterUpRight)/2);
  return [(s.mouthSmileLeft+s.mouthSmileRight)/2,Math.max(s.mouthPucker,.88*s.mouthFunnel),
    Math.min(s.jawOpen*1.35,brow*1.8),Math.abs(s.eyeBlinkLeft-s.eyeBlinkRight),brow,pose?.roll||0];
}
export function activations(values,base){
  const limits=[.34,.31,.24,.38,.32];
  const a=limits.map((limit,i)=>(values[i]-base[i])/(Math.max(.22,1-base[i])*limit));
  const tilt=Math.abs(values[5]-base[5])/(15*Math.PI/180);
  return [...a,tilt];
}
