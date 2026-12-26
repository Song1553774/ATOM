import archive from "../checks/physics-examples.json" with {type:"json"};
import {nextPhysics,validPhysics,materialize,extract} from './physics-agent.js';
import {decision} from './physics-policy.js';
import {compare} from './guided-case.js';
export const examples=structuredClone(archive.examples);
const match=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function reviewExample(c){
 const fail=()=>{throw Error('归档条件或读数不一致，停止复验')};
 if(!match(archive.examples.find(x=>x.id===c.id),c)||c.calls.length!==3||c.history.length!==1)fail();
 const [a,b,n]=c.calls;
 if(c.calls.some(z=>z.status!==200||!validPhysics(z.request,z.reply))||a.request.text!==c.text||a.reply.model!==c.model||n.request.history.length)fail();
 const q=materialize(a.reply).spec;
 if(!match(q,b.request.spec))fail();
 const spec={...q,points:b.reply.points};
 if(!match(spec,n.request.spec)||c.history[0].point!==n.reply.point)fail();
 const before=decision(spec,[],n.reply.point),d=decision(spec,c.history);
 if(!d.result||before.probe!==n.reply.point)fail();
 return {result:d.result,read:c.history[0],spec,before,model:a.model,ms:c.calls.reduce((t,z)=>t+z.ms,0)};
}
export function verifyEvolution(m){
 if(m==="V"){const x=extract("V12 缸压诊断，传感器误差±1bar，最多2次测量。");return !!x&&x.model==="V"&&!Object.hasOwn(x.set,"cylinder")&&materialize(x).q.cylinder===1}
 const c=examples.find(z=>z.model==="M"),b=c.calls[1];return b.request.spec.budget===2&&!validPhysics(b.request,{points:[19,168]})&&validPhysics(b.request,b.reply);
}
export async function recommend(c,send,signal){
 signal?.throwIfAborted();
 const local=compare(c);
 if(local.probe===null||!send)return {...local,source:'local'};
 const d=await nextPhysics(c.spec,[c.first],send,signal);
 signal?.throwIfAborted();
 // A guided case fixes a secondary priority (earliest reliable time or widest gap).
 if(d.probe!==local.probe)return {...local,source:"fallback",rejected:d.probe};
 return d;
}
export async function cloud(body,signal){
 const r=await fetch('/api/academy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.any([signal,AbortSignal.timeout(8800)])});
 if(!r.ok)throw Error('未获取有效提案');
 return r.json();
}
