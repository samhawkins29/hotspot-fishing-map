// Before you go checks: float plan message and links, boat checklist lists and editing.
// node dev/trip-check.mjs
import assert from 'node:assert/strict';

const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const fp = await import('../js/floatplan.js');
const ck = await import('../js/checklist.js');

// ---- float plan ----
const d = fp.tripDefaults(new Date(2026, 11, 22, 5, 7));
assert.equal(d.leave, '2026-12-22T05:15');
assert.equal(d.back, '2026-12-22T14:15');
assert.equal(fp.toLocalInput(fp.fromLocalInput(d.leave)), d.leave);
assert.equal(fp.fromLocalInput(''), null);

const plan = {
  toName: 'Sarah', toEmail: 'sarah@example.com', toPhone: '(904) 555-0123',
  leave: '2026-12-22T06:00', back: '2026-12-22T16:30', from: 'Mayport boat ramp',
  where: 'Trolling the ledge about 55 nm east of Mayport', target: 'Wahoo, Blackfin tuna',
  boatName: 'Reel Time', boatDesc: '23 ft Contender, white hull', boatReg: 'FL 1234 AB', engines: 'Twin 200', gear: 'VHF 16, EPIRB',
  skipper: 'Samuel', skipperPhone: '904 555 0100', crew: 'Ben\nJoe, Mike',
};
const m = fp.buildMessage(plan, { position: { lat: 30.4, lon: -81.4 } });
{ // a position from hours ago must carry its own time
  const now = new Date(2026, 11, 26, 12, 0), at = (min) => fp.buildMessage(plan, { now, position: { lat: 30.4, lon: -81.4, t: now - min * 60e3 } }).body;
  assert.match(at(2), /Our position when I sent this: /);
  assert.match(at(300), /Our position at Sat, Dec 26, 7:00 AM: /);
  assert.doesNotMatch(at(300), /when I sent this/);
}
assert.match(m.subject, /^Float plan: Reel Time, back by /);
for (const s of ['Sarah, here', 'LEAVING:', 'BACK BY:', 'Mayport boat ramp', '55 nm east', 'Wahoo, Blackfin tuna',
  'PEOPLE ABOARD (4)', '- Samuel (captain, cell 904 555 0100)', '- Ben', '- Joe', '- Mike', 'FL 1234 AB', 'Coast Guard', '30°']) {
  assert.ok(m.body.includes(s), `float plan body is missing "${s}"\n${m.body}`);
}
// overdue time is an hour after back-by (4:30 PM -> 5:30 PM)
assert.match(m.body, /heard from us by [^,]*,? ?Dec 22,? 5:30\s?PM/);
// empty plan still makes a readable message
const e = fp.buildMessage({});
assert.ok(e.body.includes('(time not set)') && e.body.includes('Coast Guard'));
const back = fp.buildMessage(plan, { back: true, now: new Date(2026, 11, 22, 15, 5) });
assert.match(back.subject, /^Back safe: Reel Time/);
assert.ok(back.body.includes('stand down'));

const mail = fp.mailtoURL(plan.toEmail, m);
assert.ok(mail.startsWith('mailto:sarah@example.com?subject='), mail.slice(0, 60));
assert.equal(decodeURIComponent(mail.split('&body=')[1]), m.body);
const sms = fp.smsURL(plan.toPhone, m);
assert.ok(sms.startsWith('sms:9045550123?&body='), sms.slice(0, 40));
assert.equal(decodeURIComponent(sms.split('&body=')[1]), m.body);

const w = fp.describeWhere({ route: { points: [{ lon: -80.4, lat: 30.3, name: '1' }, { lon: -80.3, lat: 30.1, name: '2' }], totalNm: 18.4 } });
assert.ok(w.where.startsWith('Trolling line') && w.where.includes('18 nm') && w.where.includes('2 stops'), w.where);
const c = fp.describeWhere({ center: { lon: -81.0, lat: 30.4 } });
assert.ok(c.where.includes('Mayport'), c.where);
assert.equal(fp.describeWhere({}).where, '');
assert.match(fp.inletNear({ lon: -81.4, lat: 30.39 }), /Mayport|St\. Johns/);

// ---- checklist ----
const quick = ck.defaultItems('quick');
const steps = ck.defaultItems('steps');
assert.ok(quick.length >= 10 && quick.length <= 18, 'quick list stays short');
assert.ok(steps.length > quick.length && steps.every((it) => it.stage), 'every step has a stage');
for (const list of [quick, steps]) {
  assert.equal(new Set(list.map((it) => it.id)).size, list.length, 'ids are unique');
  const txt = list.map((it) => it.text.toLowerCase()).join(' | ');
  for (const must of ['plug', 'life jacket', 'extinguisher', 'flares', 'kill switch', 'first aid', 'trim', 'float plan']) assert.ok(txt.includes(must), `${must} missing`);
}
// stages stay together, in order
const order = [...new Set(steps.map((it) => it.stage))];
assert.deepEqual(order, ['At home', 'Trailer', 'At the ramp (staging area)', 'Launch', 'Before you run out', 'Coming home']);

const now = Date.now();
let st = ck.normalize({ mode: 'steps', checked: { plug: true }, touched: now - 1000 }, now);
assert.equal(st.mode, 'steps');
assert.ok(st.checked.plug);
st = ck.normalize({ checked: { plug: true }, touched: now - 20 * 3600e3 }, now);
assert.deepEqual(st.checked, {}, 'last trip ticks are cleared');
assert.equal(st.mode, 'quick');
assert.equal(ck.normalize(null).mode, 'quick');

let list = ck.addItem(quick, '  Spare prop  ');
assert.equal(list.length, quick.length + 1);
assert.equal(list.at(-1).text, 'Spare prop');
assert.equal(ck.addItem(quick, '   '), quick);
let sl = ck.addItem(steps, 'Spare trailer tire', 'Trailer');
const iNew = sl.findIndex((it) => it.text === 'Spare trailer tire');
assert.equal(sl[iNew].stage, 'Trailer');
assert.equal(sl[iNew + 1].stage, 'At the ramp (staging area)', 'added at the end of its stage');
// moving across a stage edge changes the stage first, then the order
const firstRamp = sl.findIndex((it) => it.stage === 'At the ramp (staging area)');
let moved = ck.moveItem(sl, sl[firstRamp].id, -1);
assert.equal(moved[firstRamp].stage, 'Trailer');
assert.equal(moved[firstRamp].id, sl[firstRamp].id);
moved = ck.moveItem(moved, sl[firstRamp].id, -1);
assert.equal(moved[firstRamp - 1].id, sl[firstRamp].id);
assert.equal(ck.moveItem(quick, quick[0].id, -1), quick);
list = ck.removeItem(quick, 'plug');
assert.equal(list.length, quick.length - 1);
assert.deepEqual(ck.progress(quick, { plug: true, pfd: true }), { done: 2, total: quick.length });

console.log(`trip checks passed (float plan, ${quick.length} quick items, ${steps.length} steps)`);
