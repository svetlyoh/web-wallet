import { createSignal, onSettled } from 'solid-js';
import { useApplication } from '../lib/reactive/context.ts';
import { readQuietDeskMode, quietDeskStorageKey } from './quiet-desk-preference.ts';
import { readDesktopPreference, writeDesktopPreference } from './command-desktop-storage.ts';

export function CommandInspectorResize(){
  const context=useApplication(),key=quietDeskStorageKey(context)+':'+readQuietDeskMode(context)+':inspector-ratio';
  const saved=Number(readDesktopPreference(key));
  const [ratio,setRatio]=createSignal(saved>=.2 && saved<=.45 ? saved : .25);
  let handle!:HTMLDivElement;
  const shell=()=>handle?.closest<HTMLElement>('.shell--lazykins-installed');
  const apply=(value:number,persist=false)=>{const v=Math.min(.45,Math.max(.2,value));setRatio(v);shell()?.style.setProperty('--command-inspector-width',`clamp(280px, ${v*100}vw, 45vw)`);if(persist)writeDesktopPreference(key,String(v));};
  onSettled(()=>{apply(ratio());return ()=>shell()?.style.removeProperty('--command-inspector-width');});
  return <><div ref={handle} class="command-inspector-resizer" role="separator" aria-label="Resize results panel" aria-orientation="vertical" tabindex={0} aria-valuemin={20} aria-valuemax={45} aria-valuenow={Math.round(ratio()*100)}
    onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);e.preventDefault();}}
    onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))apply((window.innerWidth-e.clientX)/window.innerWidth);}}
    onPointerUp={e=>{apply(ratio(),true);e.currentTarget.releasePointerCapture(e.pointerId);}}
    onKeyDown={e=>{if(['ArrowLeft','ArrowRight','Home'].includes(e.key)){e.preventDefault();apply(e.key==='Home' ? .25 : ratio()+(e.key==='ArrowLeft' ? .02 : -.02),true);}}}/>
    <button type="button" onClick={()=>apply(.25,true)}>Reset layout</button></>;
}
