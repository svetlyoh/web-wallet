import test from 'node:test';
import assert from 'node:assert/strict';
import {nextRoutineTimes} from '../../ui/command-routine-preview.ts';
test('routine preview skips nonexistent local times and uses first repeated time',()=>{
 const spring=nextRoutineTimes('02:30','America/Los_Angeles',false,Date.parse('2026-03-08T08:00:00Z'));
 assert.match(spring[0],/2026-03-09T09:30:00/);
 const fall=nextRoutineTimes('01:30','America/Los_Angeles',false,Date.parse('2026-11-01T07:00:00Z'));
 assert.match(fall[0],/2026-11-01T08:30:00/);assert.match(fall[1],/2026-11-02T09:30:00/);
 assert.match(nextRoutineTimes('01:30','America/Los_Angeles',false,Date.parse('2026-11-01T08:45:00Z'))[0],/2026-11-02T09:30:00/);
 assert.throws(()=>nextRoutineTimes('25:00','UTC',false),/valid time/);
 assert.throws(()=>nextRoutineTimes('09:00','fake-zone',false));
});
test('weekday preview excludes weekends and never emits elapsed minutes',()=>{
 const times=nextRoutineTimes('09:00','UTC',true,Date.parse('2026-12-04T10:00:00Z'));
 assert.equal(times.length,3);assert.match(times[0],/2026-12-07T09:00:00/);
});
