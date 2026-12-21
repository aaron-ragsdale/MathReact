import {W,H,CURSOR,R,pointers,targets,spread,createRound} from './core.mjs';
import {openCamera} from './camera.js';
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const video=document.querySelector('video'),buttons=document.querySelectorAll('nav button');
function layer(){
  const c=document.createElement('canvas');c.width=W;c.height=H;return c.getContext('2d');
}
const hills=layer(),photo=layer();
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
for(let i=0;i<85;i++)circle(hills,Math.random()*W,Math.random()*250,Math.random()*1.6,'#fff9');
circle(hills,740,250,78,'#fff2c6');
for(const [i,color] of ['#877397','#565e82','#284862','#123447'].entries()){
  hills.beginPath();hills.moveTo(0,H);
  for(let x=0;x<=W;x+=8){
    const y=305+i*54+46*Math.sin(x/113+i*2)+24*Math.cos(x/55+i)+Math.random()*10;
    hills.lineTo(x,y);
    if(i>=2){
      const size=Math.random()*32+9;
      hills.lineTo(x+5,y-size);hills.lineTo(x+10,y);
    }
  }
  hills.lineTo(W,H);hills.fillStyle=color;hills.fill();
}
let mode='track',input='',camera,ready=false,round,countdown=0,paused=null,summary='';
let lateFrames=0,points=[],stamp=0,minTime=0,losses=0,updates=[],processor='',stalled=false;
const guidance=()=>mode==='track'?'Hold both hands still, then reach from side to side. Try the same movement with each marker setting.':
  'Move into the correct circle. If you’re already inside, move out and back in.';
let test;
$('hold').onclick=()=>{
  test={start:performance.now()+2000,wrist:[],fingers:[]};
  $('report').textContent='Raise both hands and hold still.';
};
function compare(at,pose){
  if(!test||at<test.start)return;
  for(const key of ['wrist','fingers'])test[key].push(pointers(pose,key));
  if(at-test.start<3000)return;
  const describe=key=>['left','right'].map(side=>{
    const {rms,missing}=spread(test[key],side);
    return (rms===null?'–':rms.toFixed(1)+' px')+' ('+missing+')';
  }).join(' / ');
  $('report').textContent=[
    test.wrist.length+' frames · left / right',
    'Wrist '+describe('wrist'),
    'Fingers¹ '+describe('fingers'),
    'Spread around average position, with missing frames in parentheses. ¹Includes wrist fallback.'
  ].join('\n');
  test=null;
}
function controls(){
  $('compare').hidden=mode!=='track'||input!=='camera'||!ready||stalled;
  $('game').hidden=mode==='track';
  $('play').disabled=!ready||!!countdown||stalled;
  $('play').textContent=countdown?'Get ready…':paused!==null?'Resume':round?'Pause':'Start 60s round';
  $('op').disabled=$('anchor').disabled=!!round||!!countdown;
  $('guide').textContent=stalled?'Waiting for a fresh camera frame.':guidance();
  $('reset').hidden=!input;
  $('stats').hidden=$('anchor').parentElement.hidden=$('opacity').parentElement.hidden=input==='pointer';
  for(const b of buttons)b.setAttribute('aria-pressed',b.dataset.mode===mode);
}
function clearStats(){updates=[];losses=0;$('loss').textContent='0'}
$('clear').onclick=clearStats;
function change(next){
  test=null;$('report').textContent='';mode=next;round=null;paused=null;countdown=0;summary='';clearStats();controls();
}
for(const b of buttons)b.onclick=()=>{if(mode!==b.dataset.mode)change(b.dataset.mode)};
$('opacity').oninput=()=>$('percent').value=$('opacity').value+'%';
$('anchor').onchange=()=>{points=[];clearStats()};
function reset(message){
  camera?.stop();camera=null;ready=false;stalled=false;stamp=0;points=[];input='';processor='';
  $('intro').hidden=false;$('status').textContent='Camera off';$('start').disabled=false;
  $('message').textContent=message||'Step back until both wrists are in view.';change(mode);
}
$('reset').onclick=()=>reset();
window.addEventListener('pagehide',()=>reset());
function pause(){
  paused=performance.now();round.pause(paused);controls();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    test=null;$('report').textContent='';
    countdown=0;if(round&&paused===null)pause();controls();
  }
});
function receive({image,at},pose){
  const now=performance.now();
  if(now-at>300||at<=stamp){
    round?.breakPath();
    if(!ready&&++lateFrames>=5)$('message').textContent='Frames are arriving over 300 ms late. Close other apps or try mouse mode.';
    return;
  }
  photo.setTransform(-1,0,0,1,W,0);photo.drawImage(image,0,0,W,H);
  compare(at,pose);
  const next=pointers(pose,$('anchor').value);
  for(const p of points)if(!next.some(n=>n.side===p.side))losses++;
  points=next;stamp=at;updates.push({now,delay:now-at});
  if(!ready||stalled){
    ready=true;stalled=false;$('intro').hidden=true;controls();
  }
  if(round&&paused===null&&at>=minTime)round.sample(at,points);
}
$('start').onclick=()=>{
  lateFrames=0;input='camera';$('start').disabled=true;controls();
  camera=openCamera(video,receive,s=>{
    processor=s;$('status').textContent=s;if(!ready)$('message').textContent=s;
  },e=>reset('Camera unavailable. '+e));
};
$('mouse').onclick=()=>{
  reset();input='pointer';ready=true;$('intro').hidden=true;$('status').textContent='Mouse or touch';controls();
};
function move(e){
  if(input!=='pointer')return;
  const r=canvas.getBoundingClientRect();
  points=[{side:'pointer',x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}];
  round?.sample(performance.now(),points);
}
canvas.onpointerdown=canvas.onpointermove=move;
canvas.onpointerleave=canvas.onpointercancel=()=>{if(input==='pointer')points=[]};
$('play').onclick=()=>{
  const now=performance.now();
  if(paused!==null){minTime=now;round.resume(now);paused=null}
  else if(round)pause();
  else{summary='';countdown=now+3000}
  controls();
};
setInterval(()=>{
  const now=performance.now();
  updates=updates.filter(u=>now-u.now<1000);
  $('fps').textContent=updates.length;
  $('delay').textContent=updates.length?Math.round(updates.reduce((s,u)=>s+u.delay,0)/updates.length)+' ms':'–';
  for(const side of ['left','right'])$(side).textContent=points.find(p=>p.side===side)?.source||'–';
  $('loss').textContent=losses;
  if(input==='camera'&&ready)$('status').textContent='Pose Full · '+processor+' · '+video.videoWidth+'×'+video.videoHeight;
},250);
function text(str,x,y,size,color='#fff'){
  ctx.font='bold '+size+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(str,x,y);
}
function badge(str,x,y,w,size,color){
  ctx.fillStyle='#0e1d2bf0';ctx.beginPath();ctx.roundRect(x-w/2,y-34,w,68,23);ctx.fill();
  text(str,x,y,size,color);
}
function draw(){
  const now=performance.now();
  if(input==='camera'&&ready&&!stalled&&now-stamp>300){
    test=null;losses+=points.length;stalled=true;points=[];countdown=0;if(round&&paused===null)pause();controls();
  }
  ctx.clearRect(0,0,W,H);ctx.drawImage(hills.canvas,0,0);
  if(input==='camera'&&ready&&!stalled){
    ctx.globalAlpha=Number($('opacity').value)/100;ctx.drawImage(photo.canvas,0,0);ctx.globalAlpha=1;
  }
  const at=input==='camera'?stamp:now;
  if(countdown&&now>=countdown){
    minTime=countdown;round=createRound(mode,$('op').value,minTime);countdown=0;controls();
  }
  if(round){
    if(input==='pointer')round.sample(at,[]);
    const score=round.events.filter(e=>e.result==='correct').length;
    if(!round.left(at)){
      summary=score+' correct / '+round.events.length+' attempts';round=null;controls();
    }else if(paused!==null)badge('Paused',480,270,240,38);
    else{
      badge(score+' correct',120,53,198,27);
      badge(Math.ceil(round.left(at)/1000)+'s',873,53,124,29);
      if(at>=round.q.born){
        badge(round.q.text,480,53,320,40);
        for(const b of targets(round.q,at,mode)){
          circle(ctx,b.x,b.y,R,'#f8fcff');ctx.lineWidth=5;ctx.strokeStyle='#17394b';ctx.stroke();
          text(b.answer,b.x,b.y,37,'#102431');
        }
      }else if(round.events.length){
        const e=round.events.at(-1);
        badge(e.result==='correct'?'Correct!':'Answer was '+e.answer,480,240,350,38,'#cbf870');
      }
    }
  }
  if(countdown)badge(Math.ceil((countdown-now)/1000),480,260,122,56);
  if(test)badge(now<test.start?'Get ready…':'Hold still · '+Math.max(1,Math.ceil((test.start+3000-now)/1000)),480,55,320,32);
  if(summary)badge(summary,480,260,540,35);
  for(const p of points){
    circle(ctx,p.x,p.y,CURSOR,p.side==='right'?'#67edff':'#cbf870');
    ctx.lineWidth=4;ctx.strokeStyle='#092031';ctx.stroke();
    circle(ctx,p.x,p.y,4,'#092031');
  }
  requestAnimationFrame(draw);
}
controls();draw();
