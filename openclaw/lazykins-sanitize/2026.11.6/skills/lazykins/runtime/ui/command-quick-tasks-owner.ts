import type { ApplicationContext } from '../app/context.ts';
import { createChangeListeners } from '../../../src/shared/listeners.js';
import { canCallGatewayMethod } from '../lib/gateway-methods.ts';
import { LAZYKINS_VERSION, quietDeskStorageKey } from './quiet-desk-preference.ts';
import { getSafeLocalStorage } from '../local-storage.ts';

export type QuickDefinition={id:string;revision:number;title:string;instructions:string;defaultAgentId:string;notificationPolicy:string;resultFormat:string;favorite:boolean;aliases:string[];updatedAt:number};
export type QuickRun={id:string;definitionId:string;title:string;actualAgentId:string;state:string;createdAt:number;result:string;resultTruncated?:boolean;error?:string;sessionKey?:string;notificationPolicy:string;eventRevision:string;unread:boolean;notificationReady:boolean};
type Result={schemaVersion:1;revision:number;definitions:QuickDefinition[];runs:QuickRun[];nextOffset:number|null};
export class QuickTasksOwner {
  offset=0;detail:QuickRun|null=null;result:Result|null=null;busy=false;stale=true;error='';private live=false;private generation=0;private readEpoch=0;private detailEpoch=0;
  private readonly scope:string;
  private readonly changes=createChangeListeners({snapshot:true});readonly subscribe=this.changes.subscribe;
  constructor(readonly context:ApplicationContext){this.scope=quietDeskStorageKey(context);}
  can(method='recipes.list'):boolean {const s=this.context.gateway.snapshot;return this.scope===quietDeskStorageKey(this.context) && s.hello?.server?.version===LAZYKINS_VERSION && canCallGatewayMethod(s,`commanddesk.${method}`,'operator.admin');}
  bind():()=>void {
    this.live=true;let client=this.context.gateway.snapshot.client;let phase=this.context.gateway.snapshot.phase;
    const stop=this.context.gateway.subscribe(()=>{const s=this.context.gateway.snapshot;
      if(client!==s.client || phase!==s.phase || !this.can()){client=s.client;phase=s.phase;this.generation++;this.offset=0;this.detail=null;this.result=null;this.stale=true;this.busy=false;this.changes.publish();if(this.can())void this.refresh();}});
    const events=this.context.gateway.subscribeEvents(e=>{if(e.event==='plugin.lazykins-command-desk.changed')void this.refresh();});
    void this.refresh();return ()=>{this.live=false;this.generation++;stop();events();};
  }
  async refresh():Promise<void>{
    if(!this.live || !this.can())return;
    const client=this.context.gateway.snapshot.client!,generation=this.generation,epoch=++this.readEpoch;
    try{const result=await client.request<Result>('commanddesk.recipes.list',{offset:this.offset});
      if(!this.live || epoch!==this.readEpoch || generation!==this.generation || client!==this.context.gateway.snapshot.client || !this.can())return;
      if(result.schemaVersion!==1 || !Array.isArray(result.definitions) || !Array.isArray(result.runs))throw new Error('Unsupported Quick Tasks backend.');
      if(result.revision>=(this.result?.revision ?? -1)){this.result=result;this.stale=false;}
    }catch(error){if(epoch===this.readEpoch && generation===this.generation){this.error=String(error);this.stale=true;}}
    this.changes.publish();
  }
  async page(offset:number):Promise<void>{this.offset=offset;this.detailEpoch++;this.detail=null;await this.refresh();}
  async inspect(id:string):Promise<void>{
    if(!this.live || !this.can('runs.get'))return;
    const generation=this.generation,client=this.context.gateway.snapshot.client!,epoch=++this.detailEpoch;
    try{const run=await client.request<QuickRun>('commanddesk.runs.get',{id});
      if(this.live && epoch===this.detailEpoch && generation===this.generation && client===this.context.gateway.snapshot.client && this.can('runs.get')){this.detail=run;this.changes.publish();}
    }catch(error){if(this.live && generation===this.generation){this.error=String(error);this.changes.publish();}}
  }
  async mutate(method:string,params:Record<string,unknown>):Promise<boolean>{
    if(this.busy || this.stale || !this.can(method))return false;
    const generation=this.generation,client=this.context.gateway.snapshot.client!;
    const current=()=>this.live && generation===this.generation && client===this.context.gateway.snapshot.client && this.can(method);
    this.busy=true;this.error='';this.changes.publish();
    let intentKey:string|undefined;
    try{
      if(method==='recipes.run'){
        const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(params)));
        if(!current())return false;
        intentKey=this.scope+':quick-run:'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
        const storage=getSafeLocalStorage();if(!storage)throw new Error('Allow browser storage to retain an uncertain run receipt.');
        const id=storage.getItem(intentKey) || crypto.randomUUID();storage.setItem(intentKey,id);params={...params,idempotencyKey:id};
      }
      if(!current())return false;
      await client.request(`commanddesk.${method}`,params);
      if(!current())return false;
      if(intentKey)getSafeLocalStorage()?.removeItem(intentKey);
      await this.refresh();return current();
    }catch(error){if(current()){this.error=String(error)+' Reconcile before retrying; run request identity was retained.';this.stale=true;}return false;}
    finally{if(current()){this.busy=false;this.changes.publish();}}
  }
}
