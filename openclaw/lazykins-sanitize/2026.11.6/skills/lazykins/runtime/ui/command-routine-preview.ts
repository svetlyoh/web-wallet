// Preview only: this build has no retained owner authority for recurring crew work.
export function nextRoutineTimes(time:string,timezone:string,weekdays:boolean,now=Date.now()):string[]{
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw new Error('Choose a valid time.');
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:timezone,weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const result:string[]=[],days=new Set<string>();
  for(let at=Math.floor((now-26*3600000)/60000)*60000;at<=now+9*86400000 && result.length<3;at+=60000){
    const parts=Object.fromEntries(fmt.formatToParts(at).map(p=>[p.type,p.value]));
    if(`${parts.hour}:${parts.minute}`!==time || (weekdays && ['Sat','Sun'].includes(parts.weekday)))continue;
    const day=`${parts.year}-${parts.month}-${parts.day}`;
    // Preview one occurrence per local day, first instant during a repeated DST hour.
    if(days.has(day))continue;days.add(day);if(at<=now)continue;result.push(`${fmt.format(at)} (${new Date(at).toISOString()})`);
  }
  return result;
}
