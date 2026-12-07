let detector,headTracking=false,headGeometry,trackPatches;
self.onmessage = async ({data}) => {
  try {
    if (data.init) {
      headTracking=Boolean(data.headTracking);
      if(headTracking){
        const tracking=await import('./blindbox/head-tracking.js');
        headGeometry=tracking.skull;trackPatches=tracking.makePatchTracker();
      }
      const {FaceLandmarker, FilesetResolver} = await import('./vendor/package/vision_bundle.mjs');
      const files = await FilesetResolver.forVisionTasks(new URL('./vendor/package/wasm/', self.location.href).href);
      detector = await FaceLandmarker.createFromOptions(files, {
        baseOptions: {modelAssetPath: new URL('./vendor/face-v1.task',self.location.href).href, delegate:'CPU'},
        runningMode:'VIDEO', numFaces:1, outputFaceBlendshapes:true,outputFacialTransformationMatrixes:headTracking
      });
      self.postMessage({ready:true});
      return;
    }
    const frame=data.frame;
    try {
      const result=detector.detectForVideo(frame,data.t);
      const categories=result.faceBlendshapes?.[0]?.categories;
      const scores=categories ? Object.fromEntries(categories.map(c=>[c.categoryName,c.score])) : null;
      const p=result.faceLandmarks?.[0];
      let pose=p?{x:p[1].x,y:p[1].y,span:Math.abs(p[454].x-p[234].x),
        roll:Math.atan2((p[263].y-p[33].y)*frame.height,(p[263].x-p[33].x)*frame.width)}:null;
      if(headTracking){
        if(pose){
          const skull=headGeometry(p,frame.width,frame.height);
          pose=skull?{...pose,...skull,matrix:result.facialTransformationMatrixes?.[0]?.data}:null;
        }
        const estimated=trackPatches(frame,pose,data.t);
        if(!pose)pose=estimated;
      }
      self.postMessage({scores,pose,t:data.t});
    } finally { frame.close(); }
  } catch(error) { self.postMessage({error:String(error.message || error)}); }
};
