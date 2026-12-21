// Coordinates stay in a 960 x 540 playfield. Time is monotonic milliseconds.
export const W=960,H=540,R=52,CURSOR=18;
const usable=p=>p&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1&&(p.visibility??0)>=.55&&(p.presence??1)>=.5;
export function pointers(pose,anchor='wrist'){
  const out=[];
  for(const [side,i] of [['left',15],['right',16]]){
    const fingers=[2,4,6].map(k=>pose?.[i+k]).filter(usable);
    const points=anchor==='fingers'&&fingers.length?fingers:[pose?.[i]].filter(usable);
    if(!points.length)continue;
    const mean=axis=>points.reduce((sum,p)=>sum+p[axis],0)/points.length;
    out.push({side,x:(1-mean('x'))*W,y:mean('y')*H,source:points===fingers?'fingers':'wrist'});
  }
  return out;
}

export function problem(op,random=Math.random){
  const roll=n=>1+Math.floor(random()*n);
  let a=roll(12),b=roll(10),value;
  if(op==='mixed')op=['+','−','×','÷'][roll(4)-1];
  if(op==='−'&&a<b)[a,b]=[b,a];
  switch(op){
    case '−':value=a-b;break;
    case '×':value=a*b;break;
    case '÷':value=a;a*=b;break;
    default:value=a+b;
  }
  const answers=[value, value+roll(3), value>=4?value-roll(4):value+4];
  for(let i=2;i>0;i--){const j=roll(i+1)-1;[answers[i],answers[j]]=[answers[j],answers[i]]}
  return {text:a+' '+op+' '+b+' = ?',value,answers};
}

// Each new question owns a distinct timeline. Drawing and collision use this same function.
export function targets(q,at,mode){
  const elapsed=at-q.born;
  const y=mode==='falling'?135+elapsed*.073:263;
  return q.answers.map((answer,i)=>({answer,x:180+300*i,y:y+(mode==='stationary'&&i===1?58:0)}));
}
export function expired(q,at,mode){
  return mode==='falling'&&targets(q,at,mode).some(b=>b.y-R>H);
}

function entry(ax,ay,bx,by){
  const r=R+CURSOR,dx=bx-ax,dy=by-ay;
  const c=ax*ax+ay*ay-r*r;
  if(c<=0)return null; // Already resting inside. Leave before selecting again.
  const a=dx*dx+dy*dy,b=ax*dx+ay*dy,d=b*b-a*c;
  if(!a||b>=0||d<0)return null;
  const t=(-b-Math.sqrt(d))/a;
  return t>=0&&t<=1?t:null;
}

export function createRound(mode,op,started,seconds=60){
  let q=null,last=null,deadline=started+seconds*1000,pausedAt=null;
  const events=[];
  function next(at){q={...problem(op),born:at};last=null}
  next(started);
  function sample(at,points){
    if(pausedAt!==null||at<q.born||at>=deadline||at<=last?.at)return;
    if(expired(q,at,mode)){finish('miss',at);return}
    const before=last;
    const bubbles=targets(q,at,mode);
    last={at,points,bubbles};
    if(at<q.born+160)return;
    let hit=null;
    for(const p of points){
      const prior=before?.points.find(h=>h.side===p.side);
      const dt=before?at-before.at:Infinity;
      const continuous=prior&&dt<=180&&Math.hypot(p.x-prior.x,p.y-prior.y)<=Math.min(W*.32,Math.max(95,dt*3.5));
      for(const [i,b] of bubbles.entries()){
        if(b.y>H+R)continue;
        const old=before?.bubbles[i];
        const t=p.side==='pointer'&&Math.hypot(p.x-b.x,p.y-b.y)<=R+CURSOR?1:
          continuous?entry(prior.x-old.x,prior.y-old.y,p.x-b.x,p.y-b.y):null;
        if(t!==null&&(!hit||t<hit.t))hit={t,p,b};
      }
    }
    if(hit)finish(hit.b.answer===q.value?'correct':'wrong',at,hit);
  }
  function finish(result,at,hit){
    events.push({result,elapsed:at-q.born,question:q.text,answer:q.value,selected:hit?.b.answer,side:hit?.p.side});
    next(at+400);
  }
  return {events,sample,get q(){return q},left(at){return Math.max(0,deadline-(pausedAt??at))},
    pause(at){if(pausedAt===null)pausedAt=at;last=null},
    resume(at){if(pausedAt===null)return;const dt=at-pausedAt;deadline+=dt;q.born+=dt;pausedAt=null;last=null},
    breakPath(){last=null}};
}

// RMS distance from each hand's own mean, in playfield pixels.
export function spread(frames,side){
  const points=frames.map(frame=>frame.find(p=>p.side===side)).filter(Boolean);
  const n=points.length;
  const mean=axis=>points.reduce((sum,p)=>sum+p[axis],0)/n;
  const x=mean('x'),y=mean('y');
  const rms=n<3?null:Math.sqrt(points.reduce((s,p)=>s+(p.x-x)**2+(p.y-y)**2,0)/n);
  return {rms,missing:frames.length-n};
}
