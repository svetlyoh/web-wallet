import { randomUUID } from "node:crypto";
import { QueueOwner } from "./queue.js";
import { QueueStore } from "./store.js";
import { RecipeOwner, browserPrincipal } from './recipes.js';
import { verifyCrew } from './crew-proof.js';
import { TelegramMenu } from './telegram-menu.js';

export default {
  id: "lazykins-command-desk",
  name: "LazyKins Command Desk",
  register(api) {
    let store;
    const owner = new QueueOwner(null);
    const recipes=new RecipeOwner(owner,(id,proof)=>verifyCrew(service.config,id,proof));
    const telegram=new TelegramMenu(recipes,api.pluginConfig ?? {});
    let service;
    let scheduled;
    let stopping = true;
    const notify = (revision) => service?.gatewayEvents?.emit("changed", { revision }, { scope: "operator.admin" });
    owner.changed = notify;
    const tick = async () => {
      const current = service;
      if (stopping || !current) return;
      try {
        await owner.reconcile(current.getCron(), () => !stopping && service === current);
        if (!stopping && service === current) current.serviceHealth?.clearFailure();
      } catch {
        // getCron can throw synchronously when the host retires a retained capability.
        if (!stopping && service === current) current.serviceHealth?.reportFailure(new Error("Command Desk queue reconciliation failed; inspect plugin logs and native scheduler."));
      }
    };
    if (api.pluginConfig && ["voiceAgents", "profile", "skillRoot"].some((key) => key in api.pluginConfig)) {
      api.logger?.warn("Legacy Command Desk voice configuration is ignored. Manage voice with the separate Sanitize skill.");
    }
    api.registerService({
      id: "lazykins-command-desk-queue",
      reload:{configPrefixes:['agents','users','operator']},
      async start(ctx) {
        if (api.runtime.version !== "2026.11.6") throw new Error("LazyKins Command Desk requires its validated OpenClaw 2026.11.6 plugin build. State retained; use an available compatible view after upgrades.");
        if (typeof ctx.getCron !== "function" || ctx.scheduler?.version !== 1) throw new Error("Command Desk needs the Gateway-owned Cron and service scheduler capabilities.");
        service = ctx;
        stopping = false;
        store = new QueueStore(ctx.stateDir, (phase) => ctx.startupTrace?.detail?.("queue-worker", [["phase", phase]]));
        owner.store = store;
        const measure = (name, run) => ctx.startupTrace ? ctx.startupTrace.measure(name, run) : run();
        try {
          await measure("sqlite-initialize", () => owner.initialize());
          await recipes.initialize();
          owner.verifyQuickTask=task=>verifyCrew(ctx.config,task.actualAgentId,task.agentProof);
          // Cron can initialize after plugin startup's five-second deadline.
          // Admit initial reconciliation through the native lifetime scheduler.
          scheduled = ctx.scheduler.schedule({ id: "commanddesk-reconcile", delayMs: 0, everyMs: 2000, run: tick });
        } catch (error) {
          stopping = true;
          store.revoke();
          await recipes.tail;
          await owner.drain();
          await store.close();
          service = undefined;
          throw error;
        }
      },
      async stop() {
        stopping = true;
        await recipes.tail;
        store?.revoke();
        scheduled?.cancel();
        // Drain accepted SQLite writes and native submissions before service replacement.
        await owner.drain();
        await store?.close();
        service = undefined;
      },
    });
    api.on("cron_changed", async (event) => {
      if (!stopping) await owner.nativeEvent(event);
    });
    api.registerCommand({name:'deck',description:'Open saved Quick Tasks and history',channels:['telegram'],acceptsArgs:true,requireAuth:true,
      handler:ctx=>stopping ? {text:'Quick Tasks service is unavailable.'} : telegram.command(ctx)});
    for(const [method,invoke] of Object.entries({
      'recipes.list':(p,args)=>recipes.list(p,args),
      'recipes.get':async(p,args)=>{const result=await recipes.list(p);const d=result.definitions.find(d=>d.id===args.id);if(!d)throw new Error('Task unavailable.');return d;},
      'recipes.save':(p,args)=>recipes.save(p,args),
      'recipes.archive':(p,args)=>recipes.archive(p,args),
      'recipes.run':(p,args)=>recipes.run(p,args),
      'runs.list':async(p,args)=>{const r=await recipes.list(p,args);return {runs:r.runs,nextOffset:r.nextOffset};},
      'runs.read':(p,args)=>recipes.markRead(p,args),
      'runs.get':async(p,args)=>{const r=(await recipes.list(p,{runId:args.id})).runs.find(r=>r.id===args.id);if(!r)throw new Error('Run unavailable.');return r;},
    })) api.registerGatewayMethod(`commanddesk.${method}`,async request=>{
      try {
        if(stopping)throw new Error('Quick Tasks is unavailable.');
        const result=await invoke(browserPrincipal(request),request.params);
        request.respond(true,result);if(method==='recipes.run')void tick();
      }catch(error){request.respond(false,undefined,{code:'INVALID_REQUEST',message:error.message});}
    },{scope:'operator.admin'});
    for (const [name, invoke] of Object.entries({
      list: () => owner.list(),
      create: (params) => owner.create(params, randomUUID),
      priority: (params) => owner.priority(params),
      cancel: (params) => owner.cancel(params),
      retry: (params) => owner.retry(params, randomUUID),
    })) {
      api.registerGatewayMethod(`commanddesk.tasks.${name}`, async (request) => {
        const {params,respond}=request;
        try {
          if (stopping) throw new Error("Command Desk queue service is unavailable.");
          if(name==='create' && String(params.idempotencyKey).startsWith('qt:')) throw new Error('Reserved Quick Tasks request key.');
          if(name!=='list' && name!=='create') {
            const task=(await owner.list()).tasks.find(t=>t.id===params.id);
            if(task?.quickTask && task.quickTask.ownerPrincipal!==browserPrincipal(request).id) throw new Error('Task unavailable.');
            if(task?.quickTask && name==='retry') throw new Error('Use Quick Tasks Run again to review this work.');
          }
          const result = await invoke(params);
          if(name==='list')result.tasks=result.tasks.filter(t=>!t.quickTask || t.quickTask.ownerPrincipal===request.client?.authenticatedUserProfile?.profileId);
          respond(true, result);
          // List/create acknowledgements own the state. Background dispatch never blocks RPC.
          if (name !== "list") void tick();
        } catch (error) {
          respond(false, undefined, { code: "INVALID_REQUEST", message: error instanceof Error ? error.message : "Command Desk operation failed." });
        }
      }, { scope: "operator.admin" });
    }
  },
};
