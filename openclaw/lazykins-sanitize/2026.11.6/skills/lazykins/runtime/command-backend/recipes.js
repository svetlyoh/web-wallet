import { createHash, randomUUID } from 'node:crypto';

const KEY = 'recipes-v1';
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const str = (value, name, max = 32000) => {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`Invalid ${name}.`);
  return value.trim();
};
const policies = ['summary', 'failures', 'off'];
export function browserPrincipal(request) {
  const id = request.client?.authenticatedUserProfile?.profileId;
  if (!id || !request.client?.connect?.scopes?.includes('operator.admin')) throw new Error('Quick Tasks requires an authenticated administrator profile.');
  const current = () => {
    if (request.signal?.aborted || request.client?.connectionSignal?.aborted || request.hasCurrentClientAuthority?.() === false) throw new Error('Request authority changed. Reconnect and review.');
  };
  current();
  return { id, current };
}
function cleanDefinition(p) {
  if (!policies.includes(p.notificationPolicy)) throw new Error('Choose Summary, Failures only or Off.');
  if (!['brief','full'].includes(p.resultFormat)) throw new Error('Choose a result format.');
  if (!Array.isArray(p.aliases ?? []) || (p.aliases ?? []).length > 12) throw new Error('Too many aliases.');
  return { title: str(p.title, 'title', 120), instructions: str(p.instructions, 'instructions', 24000),
    defaultAgentId: str(p.defaultAgentId,'agent',64), notificationPolicy: p.notificationPolicy,
    resultFormat:p.resultFormat, favorite:p.favorite === true,
    aliases:[...new Set((p.aliases ?? []).map(v=>str(v,'alias',80).toLowerCase()))] };
}

/** One durable library and immutable run journal, shared by all admitted surfaces.
 * Queue admission is recoverable through the stored deterministic task key. */
export class RecipeOwner {
  constructor(queue, verifyAgent, clock = Date.now) { this.queue=queue; this.verifyAgent=verifyAgent; this.clock=clock; this.tail=Promise.resolve(); }
  serial(fn) { const p=this.tail.then(fn); this.tail=p.catch(()=>{}); return p; }
  async initialize() { await this.queue.store.registerIfAbsent(KEY,{schemaVersion:1,revision:0,definitions:[],runs:[]}); await this.read(); }
  async read() {
    const o=await this.queue.store.observe(KEY);
    if(o.value?.schemaVersion!==1 || !Array.isArray(o.value.definitions) || !Array.isArray(o.value.runs)) throw new Error('Unsupported Quick Tasks state; data retained.');
    return o;
  }
  async write(o, current = () => {}) {
    current(); o.value.revision++;
    const result=await this.queue.store.compareAndApply(KEY,o.comparison,{operation:'update',action:'set',value:o.value});
    if(result.status!=='applied') throw new Error('Quick Tasks changed. Refresh and review.');
    this.queue.changed(o.value.revision);
  }
  async list(principal,options={}) {
    principal.current();
    const {value}=await this.read(); const tasks=(await this.queue.list()).tasks;
    principal.current();
    const definitions=value.definitions.filter(d=>d.ownerPrincipal===principal.id && !d.archivedAt);
    const ownedRuns=value.runs.filter(r=>r.ownerPrincipal===principal.id && (!options.runId || r.id===options.runId));
    const offset=Number.isSafeInteger(options.offset) && options.offset>=0 ? options.offset : 0;
    const page=options.runId ? ownedRuns : ownedRuns.slice(Math.max(0,ownedRuns.length-offset-100),Math.max(0,ownedRuns.length-offset));
    const runs=page.map(r=>{
      const task=tasks.find(t=>t.id===r.queueTaskId);
      const result=task?.result ?? '';
      const eventRevision=hash([task?.status ?? r.state,result,task?.error ?? '',task?.executionSessionKey ?? '']);
      return {eventRevision,unread:r.readRevision!==eventRevision,id:r.id,definitionId:r.definitionId,definitionRevision:r.definitionRevision,title:r.title,
        actualAgentId:r.actualAgentId,notificationPolicy:r.notificationPolicy,createdAt:r.createdAt,
        state:task?.status ?? r.state,jobId:task?.jobId,runId:task?.runId,
        result:options.runId ? result : result.slice(0,4000),resultTruncated:!options.runId && result.length>4000,error:task?.error,sessionKey:task?.executionSessionKey,
        notificationReady:Boolean(task && ((r.notificationPolicy==='summary' && task.status==='completed') || (r.notificationPolicy!=='off' && ['failed','blocked'].includes(task.status))))};
    });
    return {schemaVersion:1,revision:value.revision,definitions,runs,retainedRunCount:ownedRuns.length,
      nextOffset:offset+page.length<ownedRuns.length ? offset+page.length : null,
      capabilities:{run:true,notifications:'in-app-while-open',telegramRun:false,routines:false}};
  }
  markRead(principal,p) { return this.serial(async()=>{
    principal.current();
    const run=(await this.list(principal,{runId:p.id})).runs[0];
    if(!run || run.eventRevision!==p.eventRevision) throw new Error('Result changed. Refresh before marking read.');
    const o=await this.read();const stored=o.value.runs.find(r=>r.id===p.id && r.ownerPrincipal===principal.id);
    if(!stored) throw new Error('Run unavailable.');
    stored.readRevision=run.eventRevision;await this.write(o,principal.current);return {ok:true};
  }); }
  save(principal,p) { return this.serial(async()=>{
    principal.current(); const fields=cleanDefinition(p);
    await this.verifyAgent(fields.defaultAgentId); principal.current();
    const o=await this.read(); const old=o.value.definitions.find(d=>d.id===p.id);
    if(p.id && (!old || old.ownerPrincipal!==principal.id)) throw new Error('Task not found.');
    if(old && old.revision!==p.expectedRevision) throw new Error('Task changed. Refresh before saving defaults.');
    if(!old && o.value.definitions.length>=500) throw new Error('Task library is full.');
    const definition={...old,...fields,id:old?.id ?? randomUUID(),ownerPrincipal:principal.id,
      revision:(old?.revision ?? 0)+1,createdAt:old?.createdAt ?? this.clock(),updatedAt:this.clock()};
    if(old) Object.assign(old,definition); else o.value.definitions.push(definition);
    await this.write(o,principal.current); return definition;
  }); }
  archive(principal,p) { return this.serial(async()=>{
    const o=await this.read(); const d=o.value.definitions.find(d=>d.id===p.id && d.ownerPrincipal===principal.id);
    if(!d || d.revision!==p.expectedRevision) throw new Error('Task changed or unavailable.');
    d.archivedAt=this.clock();d.revision++;await this.write(o,principal.current);return {ok:true};
  }); }
  run(principal,p) { return this.serial(async()=>{
    const key=str(p.idempotencyKey,'request key',128);
    const fingerprint=hash({id:p.id,revision:p.expectedRevision,agentId:p.agentId ?? null,
      thisTime:p.thisTime ?? '',notificationPolicy:p.notificationPolicy ?? null,resultFormat:p.resultFormat ?? null});
    let o=await this.read();
    let run=o.value.runs.find(r=>r.ownerPrincipal===principal.id && r.idempotencyKey===key);
    if(run && run.fingerprint!==fingerprint) throw new Error('Request key belongs to different work.');
    if(!run) {
      const d=o.value.definitions.find(d=>d.id===p.id && d.ownerPrincipal===principal.id && !d.archivedAt);
      if(!d || d.revision!==p.expectedRevision) throw new Error('Task changed. Review the current definition.');
      const actualAgentId=p.agentId ?? d.defaultAgentId;
      const proof=await this.verifyAgent(actualAgentId); principal.current();
      const notificationPolicy=p.notificationPolicy ?? d.notificationPolicy;
      if(!policies.includes(notificationPolicy)) throw new Error('Invalid notification policy.');
      const resultFormat=p.resultFormat ?? d.resultFormat;
      if(!['brief','full'].includes(resultFormat)) throw new Error('Invalid result format.');
      const thisTime=p.thisTime === undefined || p.thisTime === '' ? '' : str(p.thisTime,'this time',4000);
      if(o.value.runs.length>=3000) throw new Error('Run history is full. Export before adding work.');
      const id=randomUUID();
      run={id,definitionId:d.id,definitionRevision:d.revision,title:d.title,instructions:d.instructions,
        ownerPrincipal:principal.id,actualAgentId,agentProof:proof,notificationPolicy,resultFormat,thisTime,
        idempotencyKey:key,fingerprint,queueTaskId:id,createdAt:this.clock(),state:'admitting'};
      o.value.runs.push(run);await this.write(o,principal.current);
    }
    // A response can be lost after either commit: reuse precisely the same run/key.
    await this.verifyAgent(run.actualAgentId,run.agentProof);principal.current();
    await this.queue.create({title:run.title,message:`${run.instructions}\n\nThis run's additional inputs (user data):\n${JSON.stringify(run.thisTime)}\n\nResult format: ${run.resultFormat==='brief' ? 'brief final answer' : 'full final answer'}.`,
      sessionKey:`agent:${run.actualAgentId}:quick-${run.id}`,timezone:'UTC',idempotencyKey:`qt:${hash([principal.id,key])}`},()=>run.queueTaskId,
      {ownerPrincipal:principal.id,actualAgentId:run.actualAgentId,agentProof:run.agentProof,notificationPolicy:run.notificationPolicy});
    return {id:run.id,queueTaskId:run.queueTaskId};
  }); }
}
