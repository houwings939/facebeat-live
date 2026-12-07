const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
// Each flexible part follows the rigid skull through a damped spring.
// Relative displacement peaks during a turn and rings down after it stops.
function follower(frequency,damping){
  let position=0,velocity=0;
  return (target,dt,reset)=>{
    if(reset){position=target;velocity=0;return 0;}
    const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps;
    for(let i=0;i<steps;i++){
      velocity+=(frequency*frequency*(target-position)-2*damping*frequency*velocity)*h;
      position+=velocity*h;
    }
    return position-target;
  };
}
export function secondaryMotion(){
  const left=follower(12,.29),right=follower(14,.32),earsForward=follower(13,.34);
  const swirl=follower(10,.27),forward=follower(11,.30),squash=follower(13,.34);
  let originX=0,originY=0;
  return (head,dt,reset)=>{
    if(reset){originX=head.position.x;originY=head.position.y;}
    const dx=(head.position.x-originX)/head.scale.x,dy=(head.position.y-originY)/head.scale.x;
    const {x:pitch,y:yaw,z:roll}=head.rotation;
    const side=roll-1.08*yaw-dx*.92,fore=pitch-.38*dy;
    return {
      left:clamp(left(side-.28*dy,dt,reset)*1.45,-.73,.73),
      right:clamp(right(side+.28*dy,dt,reset)*1.45,-.73,.73),
      earFront:clamp(earsForward(fore,dt,reset)*1.55,-.64,.64),
      bend:clamp(swirl(-side,dt,reset)*1.52,-.94,.94),
      depth:clamp(forward(fore,dt,reset)*1.35,-.75,.75),
      squash:clamp(squash(dy+.27*pitch,dt,reset)*1.16,-.35,.28)
    };
  };
}
