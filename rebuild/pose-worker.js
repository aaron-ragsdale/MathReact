let pose;
self.onmessage=async({data:{frame}})=>{
  try{
    if(!pose){
      const {detector}=await import('../vendor/oss/vision/model.js');
      const processor='CPU';
      pose=await detector({model:'full',processor,players:1,confidence:.5});
      self.postMessage({processor:pose.processor});
      return;
    }
    const data=await pose.detect(frame.image,frame.at,false);
    self.postMessage({frame,pose:data.landmarks[0],ms:data.inference},[frame.image]);
  }catch(error){frame?.image.close();self.postMessage({error:String(error)})}
};
