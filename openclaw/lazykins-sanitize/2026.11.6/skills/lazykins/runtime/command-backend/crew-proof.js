import { createHash } from 'node:crypto';
import { readFile, lstat, realpath } from 'node:fs/promises';
import path from 'node:path';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
/** Accept only canonical registered crew and exact authored files. No Main fallback. */
export async function verifyCrew(config,id,expected) {
  const catalog=JSON.parse(await readFile(new URL('./crew-catalog.json',import.meta.url),'utf8'));
  const metadata=catalog.agents.find(a=>a.id===id);
  const entry=config.agents?.entries?.[id];
  if(!metadata || !entry?.workspace || !path.isAbsolute(entry.workspace)) throw new Error('Worker is not a configured canonical crew agent. Verify crew setup.');
  const workspace=await realpath(entry.workspace);
  if((await lstat(entry.workspace)).isSymbolicLink()) throw new Error('Aliased crew workspace requires review.');
  const hashes={...metadata.bootstrapHashes,[`avatars/${id}.png`]:metadata.avatarSha256};
  for(const [name,sha] of Object.entries(hashes)) {
    const file=path.join(workspace,name);
    if((await lstat(file)).isSymbolicLink() || !(await realpath(file)).startsWith(workspace+path.sep) || digest(await readFile(file))!==sha) throw new Error('Crew files changed. Verify the worker before running a saved task.');
  }
  const proof=digest(JSON.stringify({id,workspace,entry,hashes}));
  if(expected && proof!==expected) throw new Error('Worker configuration changed since admission. Review before rerunning.');
  return proof;
}
