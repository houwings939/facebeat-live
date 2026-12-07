// Coordinates use image width as the length unit. X matches the mirrored preview,
// Y points up, and positive Z points toward the camera.
function unit(v){
  const length=Math.hypot(...v);
  return length>1e-6?v.map(n=>n/length):null;
}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
function dot(a,b){return a.reduce((sum,n,i)=>sum+n*b[i],0);}
export function skull(points,width,height){
  const aspect=height/width;
  const diff=(a,b)=>[b.x-a.x,(b.y-a.y)*aspect,b.z-a.z];
  const l=points[234],r=points[454],top=points[10],chin=points[152];
  const side=diff(l,r),face=diff(top,chin),width3=Math.hypot(...side);
  const x=unit(side),faceUp=unit(face);
  if(!x||!faceUp)return null;
  const z=unit(cross(x,faceUp));if(!z)return null;
  const y=cross(z,x),mid={x:(l.x+r.x)/2,y:(l.y+r.y)/2,z:(l.z+r.z)/2};
  // Landmark 10 is on the forehead. Extend above it by a fraction of the
  // person's observed face height, measured along the head-local up axis.
  const scalp=(dot(diff(top,mid),y)+.30*dot(face,y))/width3;
  return {cx:mid.x,cy:mid.y,width3,scalp:Math.max(.73,Math.min(.99,scalp)),
    basis:[...x,...y,...z],roll:Math.atan2(x[1],x[0])};
}
const W=112, radius=3,search=5;
function median(a){return a.sort((u,v)=>u-v)[a.length>>1];}
// Short loss of facial landmarks during a turn: continue translating the last
// head pose using consistent, textured patches. Never infer expression events.
export function makePatchTracker(){
  if(typeof OffscreenCanvas==='undefined')return ()=>null;
  const canvas=new OffscreenCanvas(W,84),ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(!ctx)return ()=>null;
  let prev,lastPose,points=[],lastSeen=0;
  return function track(frame,pose,t){
    if(!pose&&(!prev||!lastPose||t-lastSeen>2500))return null;
    const h=Math.round(W*frame.height/frame.width);
    if(h<12||h>256){prev=null;return null;}
    if(canvas.height!==h){canvas.height=h;prev=null;points=[];}
    ctx.drawImage(frame,0,0,W,h);const rgba=ctx.getImageData(0,0,W,h).data;
    const curr=new Uint8Array(W*h);for(let i=0;i<curr.length;i++){const j=i*4;curr[i]=(rgba[j]+2*rgba[j+1]+rgba[j+2])>>2;}
    if(pose){
      lastPose={...pose};lastSeen=t;const spread=pose.width3*W;
      points=[[-.28,-.16],[.28,-.16],[-.24,.12],[.24,.12],[0,-.28],[0,.1]].map(([x,y])=>[Math.round(pose.cx*W+x*spread),Math.round(pose.cy*h+y*spread)]);
      prev=curr;return null;
    }
    const matches=[];
    for(const [x,y] of points){
      const m=radius+search;if(x<m||y<m||x>=W-m||y>=h-m)continue;
      let sum=0,ss=0;
      for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){const a=prev[(y+j)*W+x+i];sum+=a;ss+=a*a;}
      if(ss/49-(sum/49)**2<70)continue;
      let best=Infinity,bx=0,by=0;
      for(let dy=-search;dy<=search;dy++)for(let dx=-search;dx<=search;dx++){
        let err=0;for(let j=-radius;j<=radius;j++)for(let i=-radius;i<=radius;i++){
          const index=(y+j)*W+x+i;err+=Math.abs(prev[index]-curr[index+dy*W+dx]);
        }
        err+=.35*(dx*dx+dy*dy);if(err<best){best=err;bx=dx;by=dy;}
      }
      if(best/49<13)matches.push([bx,by]);
    }
    if(matches.length<3){prev=null;return null;}
    const dx=median(matches.map(p=>p[0])),dy=median(matches.map(p=>p[1]));
    if(matches.filter(p=>Math.abs(p[0]-dx)<=1&&Math.abs(p[1]-dy)<=1).length<3){prev=null;return null;}
    points=points.map(([x,y])=>[x+dx,y+dy]);prev=curr;
    lastPose={...lastPose,cx:lastPose.cx+dx/W,cy:lastPose.cy+dy/h,estimated:true};return lastPose;
  };
}
