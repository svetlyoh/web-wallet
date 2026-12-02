import { readQuietDeskMode } from './quiet-desk-preference.ts';
import { sessionNavigationTarget } from '../lib/sessions/route-navigation.ts';
import { nextRoutineTimes } from './command-routine-preview.ts';
import { createMemo, createSignal, For, onSettled, Show } from 'solid-js';
import { useApplication } from '../lib/reactive/context.ts';
import { projectOwner } from '../lib/reactive/projection.ts';
import { ModalDialog } from '../components/modal-dialog.tsx';
import { getCommandCrewOwner } from './command-crew-owner.ts';
import { getCommandDeckNavigation } from './command-deck-navigation.ts';
import { QuickTasksOwner,type QuickDefinition } from './command-quick-tasks-owner.ts';

export function CommandQuickTasks(props:{reviewOnly?:boolean}={}){
  const context=useApplication(),owner=new QuickTasksOwner(context);
  const projection=projectOwner(owner,o=>o);const state=()=>projection.read();
  const can=()=>{projection.revision();return owner.can();};
  const crew=getCommandCrewOwner(context);const roster=projectOwner(crew,o=>o.state);
  onSettled(()=>{const a=owner.bind(),b=crew.bind();return ()=>{a();b();};});
  const [query,setQuery]=createSignal(''),[filter,setFilter]=createSignal('all');
  const [editing,setEditing]=createSignal(false),[selected,setSelected]=createSignal<QuickDefinition|null>(null);
  const [title,setTitle]=createSignal(''),[instructions,setInstructions]=createSignal('');
  const [agent,setAgent]=createSignal('helm'),[notify,setNotify]=createSignal('summary'),[format,setFormat]=createSignal('brief');
  const [thisTime,setThisTime]=createSignal(''),[history,setHistory]=createSignal<string|null>(null);
  const [favorite,setFavorite]=createSignal(false),[aliases,setAliases]=createSignal('');
  const [runSheet,setRunSheet]=createSignal(false);
  const [inbox,setInbox]=createSignal('all'),[inboxOpen,setInboxOpen]=createSignal(false);
  const [routine,setRoutine]=createSignal<QuickDefinition|null>(null),[routineTime,setRoutineTime]=createSignal('09:00');
  const [routineZone,setRoutineZone]=createSignal(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'),[weekdays,setWeekdays]=createSignal(true);
  const routinePreview=createMemo(()=>{try{return nextRoutineTimes(routineTime(),routineZone(),weekdays()).join('\n');}catch{return 'Enter a valid time and IANA timezone.';}});

  const openResult=(id:string,key?:string)=>{
    if(readQuietDeskMode(context)==='command'){getCommandDeckNavigation(context).openAgent(id,false,key);return;}
    if(!key || !['helm','jace','cruz'].includes(id) || !verified(id))return;
    context.navigate('chat',sessionNavigationTarget({context,face:'chat',sessionKey:key,agentId:id}).options);
  };
  const verified=(id:string)=>{roster.revision();return crew.verifiedAgentId(id as 'helm'|'jace'|'cruz')===id;};
  const open=(d:QuickDefinition|null,run=false)=>{
    setSelected(d);setTitle(d?.title ?? '');setInstructions(d?.instructions ?? '');setAgent(d?.defaultAgentId ?? 'helm');setNotify(d?.notificationPolicy ?? 'summary');setFormat(d?.resultFormat ?? 'brief');setFavorite(d?.favorite ?? false);setAliases(d?.aliases.join(', ') ?? '');setThisTime('');setRunSheet(run);setEditing(true);
  };
  const save=async()=>{const d=selected();if(await owner.mutate('recipes.save',{...(d ? {id:d.id,expectedRevision:d.revision} : {}),title:title(),instructions:instructions(),defaultAgentId:agent(),notificationPolicy:notify(),resultFormat:format(),favorite:favorite(),aliases:aliases().split(',').map(s=>s.trim()).filter(Boolean)}))setEditing(false);};
  const run=async(d:QuickDefinition,options=false)=>{if(await owner.mutate('recipes.run',{id:d.id,expectedRevision:d.revision,...(options ? {agentId:agent(),notificationPolicy:notify(),resultFormat:format(),thisTime:thisTime()} : {})}))setEditing(false);};
  const visible=()=>state().result?.definitions.filter(d=>(filter()!=='favorites' || d.favorite) && (d.title+' '+d.aliases.join(' ')).toLowerCase().includes(query().toLowerCase())).sort((a,b)=>filter()==='recent' ? (state().result?.runs.filter(r=>r.definitionId===b.id).at(-1)?.createdAt ?? 0)-(state().result?.runs.filter(r=>r.definitionId===a.id).at(-1)?.createdAt ?? 0) : Number(b.favorite)-Number(a.favorite)||b.updatedAt-a.updatedAt) ?? [];
  return <section class="command-quick-tasks" aria-label="Quick Tasks">
    <h3>Quick Tasks</h3>
    <Show when={can()} fallback={<p>Quick Tasks requires the matching backend and an administrator profile.</p>}>
      <button type="button" aria-expanded={inboxOpen()} onClick={()=>setInboxOpen(!inboxOpen())}>Results &amp; Attention</button>
      <Show when={inboxOpen()}><section aria-label="Results and attention inbox">
        <h4>Results &amp; Attention</h4>
        <select aria-label="Inbox filter" value={inbox()} onChange={e=>setInbox(e.currentTarget.value)}><option value="all">All</option><option value="unread">Unread</option><option value="attention">Needs attention</option></select>
        <p>Off keeps results here without proactive alerts. Filters apply to this page.</p>
        <For each={state().result?.runs.filter(r=>inbox()==='all' || (inbox()==='unread' ? r.unread : ['failed','blocked','unknown'].includes(r.state))).slice().reverse() ?? []} keyed={r=>r.id}>{r=><article class="command-deck-task">
          <strong>{r().title}</strong><p>{r().actualAgentId} · {r().state} · {new Date(r().createdAt).toLocaleString()}{r().unread ? ' · Unread' : ''}</p>
          <button type="button" onClick={()=>void owner.inspect(r().id)}>Read result</button>
          <button type="button" disabled={state().busy || state().stale || !r().unread} onClick={()=>void owner.mutate('runs.read',{id:r().id,eventRevision:r().eventRevision})}>Mark read</button>
          <Show when={state().result?.definitions.find(d=>d.id===r().definitionId)} keyed>{d=><button type="button" onClick={()=>open(d,true)}>Run again with options</button>}</Show>
        </article>}</For>
        <button type="button" disabled={owner.offset===0 || state().busy} onClick={()=>void owner.page(Math.max(0,owner.offset-100))}>Newer</button>
        <button type="button" disabled={state().result?.nextOffset==null || state().busy} onClick={()=>void owner.page(state().result!.nextOffset!)}>Older</button>
        <Show when={state().detail} keyed>{r=><section aria-label="Selected result"><h4>{r.title} · {r.actualAgentId}</h4><p>{r.state}</p><pre>{r.result || r.error || 'Result not yet observed.'}</pre><Show when={r.sessionKey}><button type="button" onClick={()=>openResult(r.actualAgentId,r.sessionKey)}>Open result conversation</button></Show></section>}</Show>
      </section></Show>
      <p>Results appear here while open. Telegram offers history and browser review.</p>
      <input aria-label="Find a saved task" placeholder="Find a task…" value={query()} onInput={e=>setQuery(e.currentTarget.value)}/>
      <select aria-label="Task filter" value={filter()} onChange={e=>setFilter(e.currentTarget.value)}><option value="all">All</option><option value="favorites">Favorites</option><option value="recent">Recent</option></select>
      <button type="button" disabled={state().busy || state().stale} onClick={()=>open(null)}>Save as task</button>
      <button type="button" disabled={state().busy} onClick={()=>void owner.refresh()}>Reconcile tasks</button>
      <Show when={state().error}><p role="alert">{state().error}</p></Show>
      <For each={visible()} keyed={d=>d.id}>{d=><article class="command-deck-task">
        <strong>{d().favorite ? '★ ' : ''}{d().title}</strong><p>{d().defaultAgentId} · {d().notificationPolicy} · Run once</p>
        <button type="button" disabled={state().busy || state().stale || !verified(d().defaultAgentId)} onClick={()=>props.reviewOnly ? open(d(),true) : void run(d())}>Run again</button>
        <button type="button" disabled={state().busy || state().stale} onClick={()=>open(d(),true)}>Options</button>
        <button type="button" onClick={()=>open(d())}>Edit defaults</button>
        <button type="button" onClick={()=>setRoutine(d())}>Schedule</button>
        <button type="button" onClick={()=>setHistory(history()===d().id ? null : d().id)}>History</button>
        <button type="button" disabled={state().busy || state().stale} onClick={()=>void owner.mutate('recipes.archive',{id:d().id,expectedRevision:d().revision})}>Archive</button>
        <p>Last run: {state().result?.runs.filter(r=>r.definitionId===d().id).at(-1)?.state ?? 'Not run'}</p>
        <Show when={history()===d().id}><p>Recent runs; long results show a preview.</p><For each={state().result?.runs.filter(r=>r.definitionId===d().id).slice(-20).reverse() ?? []} keyed={r=>r.id}>{r=><div><p>{r().actualAgentId} · {r().state}</p><pre style={{'white-space':'pre-wrap'}}>{r().result || r().error || 'Result not yet observed.'}</pre><Show when={r().resultTruncated}><small>Preview truncated.</small></Show><Show when={r().sessionKey}><button type="button" onClick={()=>openResult(r().actualAgentId,r().sessionKey)}>Open result conversation</button></Show></div>}</For></Show>
      </article>}</For>
      <div aria-live="polite"><For each={state().result?.runs.filter(r=>r.notificationReady && r.unread).slice(-3) ?? []} keyed={r=>r.id}>{r=><p>{r().title}: {r().state} — {r().result || r().error}</p>}</For></div>
      <ModalDialog open={!!routine()} label="Routine preview" onOpenChange={v=>{if(!v)setRoutine(null);}}>
        <section class="command-deck-queue command-task-sheet"><h3>Schedule {routine()?.title}</h3><p>{routine()?.defaultAgentId} · {routine()?.notificationPolicy} · {routine()?.resultFormat}</p>
          <label>Time<input type="time" value={routineTime()} onInput={e=>setRoutineTime(e.currentTarget.value)}/></label>
          <label>IANA timezone<input value={routineZone()} onInput={e=>setRoutineZone(e.currentTarget.value)}/></label>
          <label><input type="checkbox" checked={weekdays()} onChange={e=>setWeekdays(e.currentTarget.checked)}/>Weekdays only</label>
          <pre>{routinePreview()}</pre><p>Preview only. Recurring crew execution is unavailable on this build because retained owner authority has not been verified. No schedule is saved or enabled. A powered-off PC cannot run tasks.</p>
          <button type="button" disabled>Enable routine unavailable</button><button type="button" onClick={()=>setRoutine(null)}>Back to tasks</button>
        </section>
      </ModalDialog>
      <ModalDialog open={editing()} label={runSheet() ? 'Run task options' : 'Save task defaults'} onOpenChange={setEditing}>
        <section class="command-deck-queue command-task-sheet">
          <h3>{runSheet() ? title() : 'Save as task'}</h3>
          <Show when={!runSheet()}><label>Title<input maxlength={120} value={title()} onInput={e=>setTitle(e.currentTarget.value)}/></label><label>Instructions<textarea rows={5} value={instructions()} onInput={e=>setInstructions(e.currentTarget.value)}/></label><label>Aliases, separated by commas<input value={aliases()} onInput={e=>setAliases(e.currentTarget.value)}/></label><label><input type="checkbox" checked={favorite()} onChange={e=>setFavorite(e.currentTarget.checked)}/>Favorite</label></Show>
          <label>Agent<select aria-label="Agent" value={agent()} onChange={e=>setAgent(e.currentTarget.value)}><For each={['helm','jace','cruz']}>{id=><option value={id} disabled={!verified(id)}>{id}{verified(id) ? '' : ' — verify crew first'}</option>}</For></select></label>
          <label>Notify me in this panel<select aria-label="Notify me in this panel" value={notify()} onChange={e=>setNotify(e.currentTarget.value)}><option value="summary">Summary</option><option value="failures">Failures only</option><option value="off">Off</option></select></label>
          <label>Result format<select aria-label="Result format" value={format()} onChange={e=>setFormat(e.currentTarget.value)}><option value="brief">Brief</option><option value="full">Full</option></select></label>
          <Show when={runSheet()}><label>This time<textarea aria-label="This time" rows={3} value={thisTime()} onInput={e=>setThisTime(e.currentTarget.value)}/></label><p>Applies to this run. Saved defaults stay as displayed in the library. Normal approval rules apply.</p><button type="button" disabled={state().busy || state().stale || !verified(agent())} onClick={()=>void run(selected()!,true)}>Run now</button></Show>
          <Show when={!runSheet()}><button type="button" disabled={state().busy || state().stale || !title().trim() || !instructions().trim() || !verified(agent())} onClick={()=>void save()}>Save as defaults</button></Show>
          <button type="button" onClick={()=>setEditing(false)}>Cancel</button>
          <Show when={state().error}><p role="alert">{state().error}</p></Show>
        </section>
      </ModalDialog>
    </Show>
  </section>;
}
