// Solo raw cursor mapping and startup checks from ReactionTimeCV.
// Use its reference coordinates, then normalize once for MathReact's canvas.
export function createReactionTracker(){
const W=960,H=540;
let cameraReadyAt=0;
const HAND_IDS={left:[15,17,19,21],right:[16,18,20,22]};
const usable=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility??0)>=.55&&(p.presence??1)>=.5&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
function handsFromPose(poseResults){
  const pts=poseResults?.landmarks?.[0];if(!pts||pts.length<33)return [];
  const output=[];
  for(const [hand,ids] of Object.entries(HAND_IDS)){
    const [wrist,...fingers]=ids.map(i=>pts[i]);
    const points=fingers.filter(usable);
    if(!points.length&&usable(wrist))points.push(wrist);
    if(!points.length)continue;
    const center={x:points.reduce((n,p)=>n+(1-p.x)*W,0)/points.length,y:points.reduce((n,p)=>n+p.y*H,0)/points.length};
    output.push({hand,points:[{...center,id:'center'}],x:center.x,y:center.y});
  }
  return output;
}
const STARTUP_SETTLE_MS=800,STARTUP_STABLE_FRAMES=4;
let trackingReady=false,startupCount=0,startupPrevious=null;
function clearStartup(){trackingReady=false;startupCount=0;startupPrevious=null}
function startupAnchor(pts){
  const a=pts?.[11],b=pts?.[12];
  if(!usable(a)||!usable(b))return null;
  const hands={};
  for(const [side,ids] of Object.entries(HAND_IDS)){
    const i=ids.find(i=>usable(pts[i]));
    if(i!==undefined)hands[side]={x:pts[i].x,y:pts[i].y};
  }
  if(!Object.keys(hands).length)return null;
  const span=Math.hypot(a.x-b.x,a.y-b.y);
  if(span<.035)return null;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span,hands};
}
function stabilizeStartup(result){
  if(trackingReady)return true;
  const anchor=startupAnchor(result.landmarks?.[0]);
  if(!anchor){startupCount=0;startupPrevious=null;return false}
  const prev=startupPrevious;
  const steadyHands=prev&&Object.keys(anchor.hands).length===Object.keys(prev.hands).length&&Object.entries(anchor.hands).every(([side,p])=>prev.hands[side]&&Math.hypot(p.x-prev.hands[side].x,p.y-prev.hands[side].y)<=.09);
  const consistent=prev&&steadyHands&&result.at>prev.at&&result.at-prev.at<=300&&Math.hypot(anchor.x-prev.x,anchor.y-prev.y)<=.065&&Math.abs(anchor.span-prev.span)<=Math.max(.035,prev.span*.25);
  startupCount=consistent?startupCount+1:1;
  startupPrevious={...anchor,at:result.at};
  if(result.at-cameraReadyAt<STARTUP_SETTLE_MS||startupCount<STARTUP_STABLE_FRAMES)return false;
  trackingReady=true;
  return true;
}
function reset(){
  clearStartup();
  cameraReadyAt=performance.now();
}
function update(landmarks,at,options){
  const result={landmarks,at};
  const ready=stabilizeStartup(result);
  const hands=ready?handsFromPose(result)
    .filter(p=>options.hand==='both'||p.hand===options.hand)
    .map(p=>({player:0,side:p.hand,x:p.x/W,y:p.y/H})):[];
  return {at,ready,hands,consecutive:startupCount};
}
reset();
return {reset,update};
}
