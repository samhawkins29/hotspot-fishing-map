// Where the gas motor stays off in Florida Bay and the Keys (data/motor-zones.json, js/motor-zones.js): node dev/motor-zones-check.mjs
// Known places say the right thing, marked channels are open, nothing is called closed, every kind cites its rule, and the file works offline.
// Points were read off the park's and NOAA's own zones before they were simplified.
import { readFileSync } from 'node:fs';
import { setMotorZones, motorZoneNote } from '../js/motor-zones.js';
import { compileClosedAreas, areaIndexAt } from '../js/closed-areas.js';

const root = new URL('../', import.meta.url), T = (f) => readFileSync(new URL(f, root), 'utf8');
const D = JSON.parse(T('data/motor-zones.json')), CA = compileClosedAreas(JSON.parse(T('data/closed-areas.json')), JSON.parse(T('data/hotspot-rules.json')));
let bad = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
ok(motorZoneNote(-80.9, 25.12) === '', 'nothing is said before the file is read');
setMotorZones(D);
const PLACES = JSON.parse(T('dev/motor-zones-places.json'));
for (const [name, lon, lat, kind] of PLACES) {
  const n = motorZoneNote(lon, lat);
  ok(kind ? n.startsWith(`${D.kinds[kind].label}.`) : n === '', `${name}: ${kind || 'open'}`);
}
ok(D.areas.length > 60 && D.areas.every((a) => D.kinds[a.kind] && a.ring.length > 3), `${D.areas.length} outlines, each of a known kind`);
ok(Object.values(D.kinds).every((k) => /nps\.gov|15 CFR/.test(k.cite) && /2026/.test(k.cite)), 'every kind cites its rule and a date');
ok(Object.entries(D.kinds).every(([k, v]) => /You may fish here/.test(v.text) === ['pole', 'pole_idle', 'no_motor', 'idle'].includes(k)), 'only the zones open to fishing say you may fish');
ok(/two small islands is closed/.test(motorZoneNote(...PLACES.find((p) => /Dove/.test(p[0])).slice(1, 3))), 'Dove Key says part of it is closed');
const inside = D.areas.flatMap((a) => a.ring).every(([x, y]) => x > -82.4 && x < -80.2 && y > 24.4 && y < 25.4);
ok(inside, 'every outline is in the corner of the map the app looks for');
let both = 0, n = 0;
for (let x = -82.2; x < -80.35; x += .004) for (let y = 24.5; y < 25.25; y += .004) if (motorZoneNote(x, y)) { n++; if (areaIndexAt(CA, x, y) >= 0) both++; }
ok(both / n < .01, `zones and closed waters hardly overlap (${both} of ${n} points)`);
ok(/'js\/motor-zones\.js'/.test(T('sw.js')) && /'data\/motor-zones\.json'/.test(T('sw.js')), 'saved for no signal');
console.log(bad ? `\n${bad} FAILED` : '\nall motor zone checks passed');
process.exit(bad ? 1 : 0);
