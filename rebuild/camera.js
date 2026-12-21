// Drop frames while busy. Each result owns the exact bitmap that went through inference.
export function openCamera(video,receive,status,fail){
  let closed=false,stream,worker,detector,busy=false,callback,timeout,previous=-1,serial=0;
  const native=!!video.requestVideoFrameCallback;
  function cancelWorker(){clearTimeout(timeout);worker?.terminate();worker=null}
  function stop(){
    closed=true;serial++;cancelWorker();
    if(callback!=null){
      if(native)video.cancelVideoFrameCallback(callback);else cancelAnimationFrame(callback);
    }
    stream?.getTracks().forEach(t=>t.stop());
    if(video.srcObject===stream)video.srcObject=null;
    detector?.close();
  }
  function error(e){if(!closed){stop();fail(String(e.message||e))}}
  async function cpu(){
    if(closed||detector)return;
    cancelWorker();serial++;busy=true;
    status('Switching to CPU…');
    try{
      const {detector:load}=await import('../vendor/oss/vision/model.js');
      const model=await load({model:'full',processor:'CPU',players:1,confidence:.5});
      if(closed){model.close();return}
      detector=model;busy=false;status('CPU');
    }catch(e){error(e)}
  }
  function result({frame,pose,ms}){
    clearTimeout(timeout);busy=false;
    if(closed){frame.image.close();return}
    try{receive(frame,pose,ms)}finally{frame.image.close()}
  }
  async function submit(now,meta){
    if(closed)return;
    schedule();
    if(busy||video.readyState<2||video.currentTime===previous)return;
    previous=video.currentTime;
    const at=meta?.presentationTime??now;
    const version=serial;
    busy=true;
    let image;
    try{
      if(typeof createImageBitmap==='function')image=await createImageBitmap(video);
      else{
        const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
        canvas.getContext('2d').drawImage(video,0,0);canvas.close=()=>{};image=canvas;
      }
      if(closed||version!==serial){image.close();return}
      const frame={image,at};
      if(worker){
        timeout=setTimeout(cpu,3000);
        worker.postMessage({frame},[image]);
      }else{
        const r=await detector.detect(image,at,false);
        result({frame,pose:r.landmarks[0],ms:r.inference});
      }
    }catch(e){image?.close();if(worker)cpu();else error(e)}
  }
  function schedule(){
    if(closed)return;
    callback=native?video.requestVideoFrameCallback(submit):requestAnimationFrame(submit);
  }
  async function start(){
    stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:960},height:{ideal:540},frameRate:{ideal:30}}});
    if(closed){stream.getTracks().forEach(t=>t.stop());return}
    stream.getVideoTracks()[0].onended=()=>error('Camera disconnected');
    video.srcObject=stream;await video.play();if(closed)return;
    status('Loading Pose Full…');busy=true;
    if(globalThis.Worker&&globalThis.OffscreenCanvas&&globalThis.createImageBitmap){
      try{
        worker=new Worker('./pose-worker.js');
        worker.onerror=()=>cpu();
        worker.onmessage=({data})=>{
          if(data.error){console.warn(data.error);cpu();return}
          if(data.processor){clearTimeout(timeout);busy=false;status(data.processor+' worker');return}
          result(data);
        };
        timeout=setTimeout(cpu,18000);worker.postMessage({});
      }catch{await cpu()}
    }else await cpu();
    schedule();
  }
  start().catch(error);
  return {stop};
}
