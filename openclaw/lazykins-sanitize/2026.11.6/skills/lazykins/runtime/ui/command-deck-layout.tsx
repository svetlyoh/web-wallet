import { quietDeskStorageKey } from './quiet-desk-preference.ts';
import { readDesktopPreference, writeDesktopPreference } from './command-desktop-storage.ts';
import { CommandTaskLauncher } from './command-task-launcher.tsx';
import { QuietDeskBackToChat } from './quiet-desk-back.tsx';
import { createEffect, createMemo, createSignal } from "solid-js";
import { UI_COMMAND_EVENT, type UiCommandDetail } from "../components/panel-toggle-contract.ts";
import { useApplication } from "../lib/reactive/context.ts";
import { createMediaQuery } from "../lib/reactive/platform.ts";
import { projectOwner } from "../lib/reactive/projection.ts";

export function CommandDeckHeader(props: { sessionKey: string; focused?: boolean; queueOpen: boolean | undefined; onQueueOpenChange(open: boolean | undefined): void }) {
  const context = useApplication();
  const preferenceKey=()=>{gateway.revision();return quietDeskStorageKey(context)+(props.focused ? ':quiet-inspector-open' : ':command-inspector-open');};
  const toggle=()=>{const open=!(props.queueOpen ?? !narrow());writeDesktopPreference(preferenceKey(),open ? 'yes' : 'no');props.onQueueOpenChange(open);};
  const sessions = projectOwner(context.sessions,owner => owner.state.result?.sessions ?? []);
  const gateway = projectOwner(context.gateway,owner => owner.snapshot);
  const narrow = createMediaQuery("(max-width: 1320px)");
  createEffect(preferenceKey,key=>{const saved=readDesktopPreference(key);props.onQueueOpenChange(saved==='yes' ? true : saved==='no' ? false : undefined);});
  const noSplit = createMediaQuery("(max-width: 1099px)");
  const other = createMemo(() => sessions.read().find(row => row.key !== props.sessionKey && !row.archived));
  const [error,setError] = createSignal("");
  const split = () => {
    const row = other();
    if (!row || noSplit() || context.gateway.snapshot.phase !== "connected") return;
    const detail: UiCommandDetail = { sessionKey: props.sessionKey, command: {kind:"split",sessionKey:row.key,direction:"right"} };
    if (window.dispatchEvent(new CustomEvent(UI_COMMAND_EVENT,{cancelable:true,detail}))) setError("Open a conversation before splitting.");
    else setError("");
  };
  return <div class="command-deck-header-actions"><QuietDeskBackToChat/><CommandTaskLauncher/>
    <button type="button" class="btn btn--sm command-deck-split" aria-label="Split with another conversation" title={!other() ? "Open another conversation first" : "Open another conversation beside this pane"}
      hidden={props.focused} disabled={!other() || noSplit() || gateway.read().phase !== "connected"} onClick={split}>Split</button>
    <button type="button" class="btn btn--sm" aria-label="Task queue" aria-pressed={(props.queueOpen ?? !narrow()) ? "true" : "false"}
      onClick={toggle}>Queue</button>
    <span role="status" class="sr-only">{error()}</span>
  </div>;
}

export { CommandDeckSurface } from "./command-deck-surface.tsx";
