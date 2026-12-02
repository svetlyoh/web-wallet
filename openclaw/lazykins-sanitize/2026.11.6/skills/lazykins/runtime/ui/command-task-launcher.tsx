import { projectOwner } from '../lib/reactive/projection.ts';
import { createSignal, onSettled, Show } from 'solid-js';
import { ModalDialog } from '../components/modal-dialog.tsx';
import { CommandQuickTasks } from './command-quick-tasks.tsx';
import { useApplication } from '../lib/reactive/context.ts';
import { quietDeskStorageKey } from './quiet-desk-preference.ts';
import { readDesktopPreference, writeDesktopPreference } from './command-desktop-storage.ts';

export function CommandTaskLauncher(){
  const context=useApplication(),gateway=projectOwner(context.gateway,o=>o.snapshot);
  const scope=()=>{gateway.revision();return quietDeskStorageKey(context);};
  return <Show when={scope()} keyed>{()=> <LauncherBody/>}</Show>;
}
function LauncherBody(){
  const context=useApplication(),key=quietDeskStorageKey(context)+':task-shortcut';
  const [open,setOpen]=createSignal(false),[enabled,setEnabled]=createSignal(readDesktopPreference(key)!=='off');
  onSettled(()=>{
    const handler=(e:KeyboardEvent)=>{
      const path=e.composedPath();
      if(!enabled() || e.isComposing || e.repeat || e.altKey || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase()!=='k' || path.some(n=>n instanceof HTMLElement && (n.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(n.tagName))) || document.openClawModalLayers?.size)return;
      e.preventDefault();e.stopPropagation();setOpen(true);
    };
    window.addEventListener('keydown',handler,true);return ()=>window.removeEventListener('keydown',handler,true);
  });
  return <><button type="button" class="btn btn--sm" onClick={()=>setOpen(true)}>Search tasks</button>
    <ModalDialog open={open()} label="Search tasks and navigate" onOpenChange={setOpen}>
      <section class="command-deck-queue command-task-sheet"><h3>Tasks and navigation</h3>
        <button type="button" onClick={()=>{setOpen(false);context.navigate('chat');}}>Back to chat</button>
        <button type="button" onClick={()=>{setOpen(false);context.navigate('activity');}}>Native activity</button>
        <label><input type="checkbox" checked={enabled()} onChange={e=>{setEnabled(e.currentTarget.checked);writeDesktopPreference(key,e.currentTarget.checked ? 'on' : 'off');}}/>Enable Ctrl/Cmd+K outside text fields</label>
        <CommandQuickTasks reviewOnly/><button type="button" onClick={()=>setOpen(false)}>Close search</button>
      </section>
    </ModalDialog></>;
}
