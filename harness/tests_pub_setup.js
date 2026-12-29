/* Setting up and running the tracker at any school: the new school year, the flow guide's allow-list, the guides
   themselves, blank copies, names of files and the search box. Made-up pupils only.
   Run: TRACKER_DIR=../out/next node tests_pub_setup.js [part of a test's name] */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert"), awkward = require("./awkward"), fs = require("fs"), path = require("path");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const J = JSON.stringify;
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
const open = async (site) => { const t = await E.openSlt(site.sp); t.j = (c) => JSON.parse(t.ev(`(function(){ ${c} })()`)); t.ev(`window.__files = []; downloadBlob = function(n, d){ window.__files.push([n, String(d).slice(0, 200000)]); };`); return t; };
const day = (t, d) => t.ev(`todayIso = function(){ return ${J(d)}; }; calcRev++; qualityCache.st = null; renderAll();`);

/* ---- the new school year ---- */
/* leavers are judged as if brought back, since the pages leave them out. Everything already entered, read back pupil by pupil: year group at every drop, against-age judgement, age-related level */
const PAST = `(function(){ const out = {}, on = state.pupils, all = on.concat(state.leavers || []); state.pupils = all; calcRev++; revision++; const idx = curIndex(), dps = orderedDataPoints(); 
  all.forEach(function(p){ out[p.id] = dps.map(function(d){ const ay = acYearOf(d.date); return [yearAt(p, ay), areAt(p, d.date), usesGcse(p, ay, "su_maths"), (state.subjects || []).map(function(su){ const s = subjStatus(p, su, idx, d); return s && typeof s === "object" ? [s.st, s.st !== "none" && s.gc, s.stale] : s; })]; }).concat([endOfYear9(p)]); });
  state.pupils = on; calcRev++; revision++; return JSON.stringify(out); })()`;
/* the first difference only: a full comparison of this much text is slow */
const same = (a, b, m) => { const d = Object.keys(b).filter((k) => J(a[k]) !== J(b[k])); assert.ok(!d.length && Object.keys(a).length === Object.keys(b).length, (m || "past figures") + ": " + d.length + " differ, first " + d[0] + "\n" + J(a[d[0]]) + "\n" + J(b[d[0]])); };
const compareText = (t) => { const g = {}; ["ay", "yg"].forEach((m) => { g[m] = t.ev(`cmpMode = ${J(m)}; switchTab("compare"); renderCompare(); document.getElementById("cmpMain").textContent`); }); return g; };

test("Home and Data checks say when the calendar has moved on, and nothing changes by itself", async () => {
  const site = await E.seededSite(), t = await open(site);
  day(t, "2027-08-31"); assert.strictEqual(t.ev(`document.getElementById("homeYear").textContent`), "");
  const before = t.ev(PAST), ay = t.ev("state.meta.academicYear"); day(t, "2027-09-06");
  assert.ok(/It is 2027-28 now, but the tracker is still on 2026-27/.test(t.ev(`document.getElementById("homeYear").textContent`)));
  assert.strictEqual(t.ev(`qualityChecks().filter(function(s){ return s.id === "newyear"; })[0].items.length`), 1);
  assert.ok(/still on 2026-27/.test(t.ev(`switchTab("data"); document.getElementById("yearNote").textContent`)));
  assert.strictEqual(t.ev("state.meta.academicYear"), ay); assert.strictEqual(t.ev(PAST), before); assert.strictEqual(t.ev("dirty"), false);
  assert.strictEqual(t.ev(`document.getElementById("metaYear").readOnly`), true, "the year can't be typed over by accident");
  t.close();
});

test("Starting the year: a backup first, everyone moves up, the top year leaves, and every past figure reads as it did", async () => {
  const site = await E.seededSite(), t = await open(site); day(t, "2027-09-06");
  t.ev(`(function(){ const p = Object.assign({}, state.pupils[0], {id:"lv_1", name:"Old Leaver", year:14}); state.leavers = [p, Object.assign({}, p, {id:"lv_2", name:"Rae Leaver", year:0})]; calcRev++; })()`);
  const before = JSON.parse(t.ev(PAST)), n = t.j(`const o = {}; state.pupils.forEach(function(p){ o[p.id] = p.year; }); return JSON.stringify({y:o, top:Math.max.apply(null, state.pupils.map(function(p){ return +p.year || 0; })), len:state.pupils.length});`);
  t.ev(`handleAction("year-start")`);
  const box = t.ev(`document.getElementById("modalScrim").textContent`);
  assert.ok(/from 2026-27 to 2027-28/.test(box)); assert.strictEqual(t.ev("dirty"), false, "looking changes nothing");
  const top = Object.values(n.y).filter((y) => +y === n.top).length;
  assert.ok(new RegExp(`${top} (goes|go) to Leavers`).test(t.ev(`document.getElementById("yrTotals").textContent`)));
  assert.strictEqual(t.ev(`document.querySelectorAll("[data-yr-pupil]").length`), 0, "pupils are a click away");
  t.ev(`const d1 = document.querySelector('[data-yr-group="${n.top}"]'); d1.open = true; d1.dispatchEvent(new Event("toggle"));`);
  assert.strictEqual(t.ev(`document.querySelectorAll("[data-yr-pupil]").length`), top);
  t.ev(`document.getElementById("yrGo").click()`); await L.settle(20);
  const files = t.j(`return JSON.stringify(window.__files);`);
  assert.strictEqual(files[0][0], "assessment_tracker_backup_before_2027-28.json");
  const bk = JSON.parse(t.ev(`(function(){ const f = window.__files[0][1]; return f.length < 200000 ? f : '{"meta":{"academicYear":' + JSON.stringify((/"academicYear":\\s*"([^"]*)"/.exec(f) || [])[1]) + '}}'; })()`));
  assert.strictEqual(bk.meta.academicYear, "2026-27", "the backup is of the tracker before the change");
  assert.strictEqual(t.ev("state.meta.academicYear"), "2027-28");
  const after = t.j(`const o = {}; state.pupils.forEach(function(p){ o[p.id] = p.year; }); return JSON.stringify({y:o, lv:state.leavers.map(function(p){ return [p.id, p.year]; })});`);
  assert.strictEqual(Object.keys(after.y).length, n.len - top); Object.keys(after.y).forEach((k) => assert.strictEqual(+after.y[k], +n.y[k] + 1));
  assert.deepStrictEqual(after.lv.slice(0, 2), [["lv_1", 15], ["lv_2", 1]]); assert.strictEqual(after.lv.length, top + 2);
  same(JSON.parse(t.ev(PAST)), before, "year at the time, age-related level and judgement at every earlier drop, for pupils and leavers");
  assert.strictEqual(t.ev(`document.getElementById("homeYear").textContent`), "", "the notice has gone");
  t.ev(`document.getElementById("yrUndo").click()`);
  const undone = t.j(`const o = {}; state.pupils.forEach(function(p){ o[p.id] = p.year; }); return JSON.stringify({y:o, ay:state.meta.academicYear, lv:state.leavers.map(function(p){ return p.year; })});`);
  assert.deepStrictEqual(undone, {y:n.y, ay:"2026-27", lv:[14, 0]});
  t.close();
});

test("With nobody leaving, Compare for earlier years is the same to the last word", async () => {
  const site = await E.seededSite({model:awkward(2)}), t = await open(site); day(t, "2027-09-06");
  const before = compareText(t), past = t.ev(PAST); assert.ok(before.ay.length > 200);
  t.ev(`(function(){ const P = newYearPlan(); P.moved = false; P.top = null; yearApply(P); })()`);
  same(compareText(t), before); same(JSON.parse(t.ev(PAST)), JSON.parse(past)); t.close();
});

test("One pupil can repeat the year, stay on or leave; a repeated year keeps their past right too; it all saves and reloads", async () => {
  const site = await E.seededSite(), t = await open(site); day(t, "2027-09-06");
  const ids = t.j(`const top = Math.max.apply(null, state.pupils.map(function(p){ return +p.year || 0; })), a = state.pupils.filter(function(p){ return +p.year === top; }), b = state.pupils.filter(function(p){ return +p.year === top - 2; }); return JSON.stringify([a[0].id, a[1].id, b[0].id, top]);`);
  const before = JSON.parse(t.ev(PAST));
  t.ev(`openYearStart(); document.querySelectorAll("[data-yr-group]").forEach(function(d){ d.open = true; d.dispatchEvent(new Event("toggle")); });
    [[${J(ids[0])}, "back"], [${J(ids[1])}, "up"], [${J(ids[2])}, "leave"]].forEach(function(x){ const s = document.querySelector('[data-yr-pupil="' + x[0] + '"]'); s.value = x[1]; s.dispatchEvent(new Event("change", {bubbles:true})); });`);
  assert.ok(/1 repeats the year/.test(t.ev(`document.getElementById("yrTotals").textContent`)));
  t.ev(`document.getElementById("yrGo").click()`); await L.settle(20);
  const got = (x) => x.j(`return JSON.stringify([byId(state.pupils, ${J(ids[0])}).year, byId(state.pupils, ${J(ids[1])}).year, !!byId(state.pupils, ${J(ids[2])}), !!byId(state.leavers, ${J(ids[2])})]);`).map((v) => typeof v === "boolean" ? v : +v);
  assert.deepStrictEqual(got(t), [ids[3], ids[3] + 1, false, true]); same(JSON.parse(t.ev(PAST)), before);
  t.ev("closeModal(true); if(typeof bigOk !== 'undefined') bigOk = true;"); await saveAll(t); assert.strictEqual(t.ev("dirty"), false, "saved"); t.close();
  const u = await open(site); assert.strictEqual(u.ev("state.meta.academicYear"), "2027-28"); assert.deepStrictEqual(got(u), [ids[3], ids[3] + 1, false, true]);
  same(JSON.parse(u.ev(PAST)), before, "after saving and opening again"); u.close();
});

test("If the September list was imported first, year groups aren't moved twice; Reception and Nursery move up", async () => {
  const site = await E.seededSite(), t = await open(site); day(t, "2027-09-06");
  t.ev(`(function(){ state.pupils.forEach(function(p, i){ p.year = i % 12; p.dob = (2027 - p.year - 5) + "-11-10"; }); state.pupils[0].dob = (2027 - 1 - 5) + "-11-10"; state.pupils[0].year = 0; calcRev++; })()`);
  assert.strictEqual(t.ev("newYearPlan().moved"), true);
  const r = t.j(`const was = state.pupils.map(function(p){ return [p.id, p.year]; }); yearApply(newYearPlan()); return JSON.stringify(was.map(function(x){ const p = byId(state.pupils, x[0]); return p ? p.year - x[1] : "left"; }));`);
  assert.strictEqual(r[0], 1, "the one pupil the import missed"); assert.ok(r.slice(1).every((x) => x === 0)); t.close();
  const u = await open(await E.seededSite()); day(u, "2027-09-06");
  assert.deepStrictEqual(u.j(`state.pupils[0].year = -1; state.pupils[1].year = 0; state.pupils[2].year = "R"; state.pupils.slice(0, 3).forEach(function(p){ p.dob = ""; }); const P = newYearPlan(); P.moved = false; yearApply(P); return JSON.stringify(state.pupils.slice(0, 3).map(function(p){ return pupilYearLabel(p); }));`), ["Reception", "Year 1", "Year 1"]); u.close();
});

test("Starting early has to be ticked, a second start in the same year is refused, and Staff entry has none of it", async () => {
  const site = await E.seededSite(), t = await open(site); day(t, "2027-07-10");
  t.ev(`openYearStart(); document.getElementById("yrGo").click();`); assert.strictEqual(t.ev("state.meta.academicYear"), "2026-27"); assert.strictEqual(t.ev("window.__files.length"), 0);
  t.ev(`const e1 = document.getElementById("yrEarly"); e1.checked = true; e1.dispatchEvent(new Event("change", {bubbles:true})); document.getElementById("yrGo").click();`); assert.strictEqual(t.ev("state.meta.academicYear"), "2027-28");
  await L.settle(20); t.ev("closeModal(true); openYearStart();"); assert.strictEqual(t.ev(`!!document.getElementById("yrGo")`), false); assert.ok(/nothing to start/.test(t.ev(`document.getElementById("modalScrim").textContent`))); t.close();
  const s = await E.openStaff(site.sp, "st_104"); s.ev(`todayIso = function(){ return "2027-09-06"; }; renderAll(); openYearStart();`); assert.strictEqual(s.ev(`(document.getElementById("homeYear") || {}).textContent || ""`), ""); assert.strictEqual(s.ev(`!!document.getElementById("modalScrim")`), false); s.close();
});

/*NEXT*/
(async () => {
  let pass = 0, fail = 0;
  for(const tc of tests.filter((x) => !process.argv[2] || x.name.indexOf(process.argv[2]) >= 0)){
    const t0 = Date.now();
    try { await tc.fn(); pass++; console.log("PASS  " + tc.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + tc.name + "\n      " + String(e && e.stack || e).split("\n").slice(0, 30).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
