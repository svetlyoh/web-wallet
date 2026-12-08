import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {HOST} from './install.mjs';
test('published package, manifest and direct installer target the same tested host',()=>{
 const p=JSON.parse(readFileSync(new URL('../plugin/package.json',import.meta.url)));
 const m=JSON.parse(readFileSync(new URL('../plugin/openclaw.plugin.json',import.meta.url)));
 assert.equal(p.version,m.version);assert.equal(p.version,'1.1.0');
 assert.equal(HOST,'2026.11.6');assert.equal(p.openclaw.compat.pluginApi,HOST);
 assert.equal(p.openclaw.compat.minGatewayVersion,HOST);assert.equal(p.openclaw.build.openclawVersion,HOST);
});
