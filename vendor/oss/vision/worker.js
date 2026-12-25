// Classic worker supports the MediaPipe WASM loader's importScripts call.
let model;
self.onmessage=async ({data:{options,bitmap,at,boost}})=>{
  try{
    if(options){
      const {detector,cdn,isMoveNet}=await import('./model.js');
      let api=null;
      if(!isMoveNet(options.model)){
        importScripts(cdn+'/vision_bundle.js');
        api=typeof Vision!=='undefined'?Vision:self.Vision;
        if(!api)throw Error('MediaPipe classic bundle did not expose Vision');
      }
      model=await detector(options,api);
      self.postMessage({processor:model.processor});
    }else self.postMessage(await model.detect(bitmap,at,boost));
  }catch(e){self.postMessage({error:String(e)})}
  finally{bitmap?.close()}
};
