export function makeBursts(canvas,video){
  const ctx=canvas.getContext('2d');
  let pose,particles=[];
  return {
    locate(value){pose=value;},
    hit(mode){
      const width=canvas.clientWidth,height=canvas.clientHeight;
      let x=width*.5,y=height*.48,spread=width*.12;
      if(mode==='camera'&&pose&&video.videoWidth){
        const scale=Math.max(width/video.videoWidth,height/video.videoHeight);
        x=width/2+(.5-pose.x)*video.videoWidth*scale;
        y=height/2+(pose.y-.5)*video.videoHeight*scale;
        spread=pose.span*video.videoWidth*scale*.62;
      }
      const now=performance.now();
      for(const side of [-1,1])for(let i=0;i<5;i++)particles.push({
        x:x+side*spread,y,dx:side*(45+17*i),dy:-82-18*i,start:now,
        color:['#daff68','#ffe7fe','#ba9dff'][i%3],size:3+i*.65
      });
    },
    draw(now){
      if(!particles.length)return;
      const width=canvas.clientWidth,height=canvas.clientHeight,dpr=Math.min(2,devicePixelRatio);
      if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
      particles=particles.filter(p=>now-p.start<590);
      for(const p of particles){
        const t=(now-p.start)/1000;
        ctx.save();ctx.globalAlpha=Math.min(1,(.59-t)*5);ctx.fillStyle=p.color;
        ctx.translate(p.x+p.dx*t,p.y+p.dy*t+215*t*t);ctx.rotate(t*5);
        ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size);ctx.restore();
      }
    },
    reset(){particles=[];pose=null;ctx.clearRect(0,0,canvas.width,canvas.height);}
  };
}
