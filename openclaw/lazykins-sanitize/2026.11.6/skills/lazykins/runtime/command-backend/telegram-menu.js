import { randomBytes,createHash } from 'node:crypto';
const hash=v=>createHash('sha256').update(v).digest('hex');
/** Native command callbacks stay inside OpenClaw's authenticated command path.
 * This pinned command API cannot select an arbitrary crew agent for a child;
 * menus therefore expose history/options and browser review, never service-admin dispatch. */
export class TelegramMenu {
  constructor(recipes,config) { this.recipes=recipes;this.config=config; }
  principal(ctx) {
    const binding=this.config.telegramOwners?.find(b=>b.senderId===ctx.senderId && b.accountId===ctx.accountId);
    if(ctx.channel!=='telegram' || !ctx.isAuthorizedSender || !binding || !ctx.from || !/^\d+$/.test(ctx.senderId ?? '') || ctx.messageThreadId || ![ctx.senderId,`telegram:${ctx.senderId}`].includes(ctx.from)) throw new Error('Use an authorized private chat linked by your Gateway owner.');
    return {id:binding.profileId,current:()=>{if(!ctx.isAuthorizedSender) throw new Error('Authorization changed.');}};
  }
  async token(ctx,principal,action) {
    const token=randomBytes(12).toString('hex');
    await this.recipes.serial(async()=>{
      const o=await this.recipes.read();o.value.actions ??=[];
      o.value.actions=o.value.actions.filter(a=>a.expiresAt>Date.now()).slice(-500);
      o.value.actions.push({digest:hash(token),senderId:ctx.senderId,accountId:ctx.accountId,from:ctx.from,owner:principal.id,expiresAt:Date.now()+15*60000,action});
      await this.recipes.write(o,principal.current);
    });
    return `tgcmd:/deck ${token}`;
  }
  async command(ctx) {
    try {
      const p=this.principal(ctx);const result=await this.recipes.list(p);
      let action={kind:'list'};
      if(ctx.args?.trim()) {
        const input=ctx.args.trim();const o=await this.recipes.read();
        const saved=o.value.actions?.find(a=>a.digest===hash(input) && a.senderId===ctx.senderId && a.accountId===ctx.accountId && a.from===ctx.from && a.owner===p.id && a.expiresAt>Date.now());
        if(saved) action=saved.action;
        else {
          const alias=input.replace(/^again\s+/i,'').toLowerCase();
          const matches=result.definitions.filter(d=>d.title.toLowerCase()===alias || d.aliases.includes(alias));
          if(matches.length===1) action={kind:'card',id:matches[0].id,revision:matches[0].revision};
          else if(/^[a-f0-9]{24}$/.test(input)) throw new Error('Menu expired. Send /deck for current tasks.');
        }
      }
      const buttons=[];
      const button=async(text,next)=>({text,callback_data:await this.token(ctx,p,next)});
      let text='Quick Tasks — choose a task. Run work from your authorized browser; Telegram execution is unavailable on this build.';
      if(action.kind==='list') {
        for(const d of result.definitions.slice().sort((a,b)=>Number(b.favorite)-Number(a.favorite)||b.updatedAt-a.updatedAt).slice(0,8)) buttons.push([await button(d.title,{kind:'card',id:d.id,revision:d.revision})]);
        if(!buttons.length) text+=' No saved tasks yet.';
      } else {
        const d=result.definitions.find(d=>d.id===action.id && d.revision===action.revision);
        if(!d) throw new Error('Task changed. Send /deck to review it again.');
        text=`${d.title}\nAgent: ${d.defaultAgentId} · Notify: ${d.notificationPolicy}\nRun again, agent changes and input changes require browser review on OpenClaw 2026.11.6.`;
        if(action.kind==='history') text+='\n'+result.runs.filter(r=>r.definitionId===d.id).slice(-5).reverse().map(r=>`${r.actualAgentId}: ${r.state}${r.error ? ' — inspect browser details' : ''}`).join('\n');
        buttons.push([await button('History',{kind:'history',id:d.id,revision:d.revision}),await button('Back',{kind:'list'})]);
      }
      try { const url=new URL(this.config.dashboardUrl);if(url.protocol==='https:' && !url.username && !url.password && !url.search && !url.hash) buttons.push([{text:'Open Command Deck',url:url.href}]); } catch {}
      return {text,channelData:{telegram:{buttons}}};
    } catch(error) { return {text:error.message}; }
  }
}
