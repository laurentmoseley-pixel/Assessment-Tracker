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

/* ---- the flow's allow-list, worked out exactly as it is printed in the guides ---- */
const X = require("./flowexpr"), DOCS = path.join(__dirname, "../docs/"), doc = (n) => fs.readFileSync(DOCS + n, "utf8");
const GUIDE = {}; doc("SETUP-GUIDE.md").replace(/<!-- expr:(\w+) -->\s*```\w*\n([\s\S]*?)\n```/g, (_, n, t) => { GUIDE[n] = t.trim(); });
const LIVE = (n) => /```\n(if\(and\(not[\s\S]*?)\n```/.exec(doc(n))[1];
const RULES = {"the setup guide":GUIDE.uri, "UPDATE-LIVE-FLOW":LIVE("UPDATE-LIVE-FLOW.md"), "the V42.7 document":LIVE("TRACKER-V42.7-ATTENDANCE-RPI-CASE-STUDIES.md")};
/* the address SharePoint is sent: the one asked for, or the blocked one. An expression that fails counts as refused */
const sent = (rule, role, c) => { const row = {Role:role}; try { return X(rule, {item:() => c, body:(n) => { assert.strictEqual(n, "Filter_array"); return [row]; }, outputs:(n) => { assert.strictEqual(n, "Role"); return X(GUIDE.role, {body:() => [row]}); }}); } catch(e){ return "failed: " + e.message; } };
const passes = (rule, role, c) => sent(rule, role, c) === c.uri;
const ROLE = {[E.PASS]:"SLT", [E.STAFF_PASS]:"Teacher/TA"};
/* a flow that obeys every version of the rule, and keeps a list of what was asked and refused */
const strictFlow = (sp) => { const seen = [], no = []; const f = E.flowFor(sp, {allow:(key, c) => { const ok = Object.keys(RULES).every((k) => passes(RULES[k], ROLE[key], c)); seen.push([ROLE[key], c.method, c.uri]); if(!ok) no.push(ROLE[key] + " " + c.method + " " + c.uri); return ok; }}); f.seen = seen; f.no = no; return f; };
const L14 = ["Settings","DataDrops","Assessments","Subjects","Pupils","Results","CurriculumResults","Baselines","PathwayLog","Qualifications","QualResults","Frameworks","StatementMarks","PupilContext"];

test("The flow's rule lets through every request both files make: set-up, reading, saving, changing, removing", async () => {
  const {FakeSharePoint} = require("./fakesp"), site = await E.seededSite();
  /* Set up on a site with no lists */
  const bare = new FakeSharePoint(site.schema, {lists:[]}), f0 = strictFlow(bare), t0 = await E.openSlt(bare, {flow:f0});
  t0.ev(`handleAction("sp-setup")`); await L.until(() => t0.ev(`/Done|Stopped/.test(document.getElementById("spReport").textContent)`), 60000); await L.settle(50);
  assert.ok(/Done/.test(t0.ev(`document.getElementById("spReport").textContent`))); assert.deepStrictEqual(Object.keys(bare.lists).sort(), L14.slice().sort()); t0.close();
  /* the shapes the made-up site can't ask for by itself */
  const P = "_api/web/lists/getbytitle('Results')";
  f0.seen.push(["SLT", "POST", P + "/fields/createfieldasxml"], ["SLT", "PATCH", P + "/fields/getbyinternalnameortitle('Title')"], ["SLT", "GET", P + "/items?%24skiptoken=Paged%3dTRUE%26p_ID%3d5000&%24top=5000"], ["Teacher/TA", "GET", P + "/items?%24skiptoken=Paged%3dTRUE%26p_ID%3d5000&%24top=5000"]);
  /* leaders */
  const f1 = strictFlow(site.sp), t = await E.openSlt(site.sp, {flow:f1});
  t.ev(`flowRun([{method:"GET", uri:"_api/web?$select=Title,Url"}])`);
  t.ev(`(function(){ const p = state.pupils[0], q = state.pupils[1]; p.group = "Zed / 1?"; state.pupils.push(Object.assign({}, p, {id:"pu_new", name:"Nell O'Brien (new) 100%"})); setCurResult(q.id, state.subjects[0].id, orderedDataPoints()[0].id, "level", "4D"); state.settings.dataPoints[0].name = "Autumn & co"; byId(state.staff, "st_104").subjects.push(frameworks().filter(function(f){ return !fwIsCov(f) && f.subjectId; })[0].subjectId); setHidden("d:zz'1", true); state.pctx = (state.pctx || []).concat([{id:"cs_z", pupilId:q.id, kind:"case", year:"", period:"", num:null, data:{start:"2026-09-01"}}]); markDirty(); })()`);
  assert.ok(await saveAll(t)); t.ev(`(function(){ const id = "pu_new"; state.pupils = state.pupils.filter(function(p){ return p.id !== id; }); state.curResults.splice(0, 2); markDirty(); })()`); assert.ok(await saveAll(t)); assert.ok(!site.sp.lists.Pupils.some((x) => x.Title === "pu_new"));
  t.close();
  /* a lost answer: the tracker asks SharePoint what arrived before sending again */
  let lost = 0; const f2 = strictFlow(site.sp); f2.faults = (run) => run.calls.some((c) => c.method === "PATCH" || c.method === "POST") && lost++ < 2 ? {when:"after", status:502} : null;
  const u = await E.openSlt(site.sp, {flow:f2}); u.ev(`(function(){ state.pupils[2].group = "Lost"; setCurResult(state.pupils[2].id, state.subjects[1].id, orderedDataPoints()[0].id, "level", "3S"); markDirty(); })()`); assert.ok(await saveAll(u)); u.close();
  /* a teacher: every kind of thing Staff entry saves, then taken back */
  const f3 = strictFlow(site.sp), s = await E.openStaff(site.sp, "st_104", {flow:f3}); assert.ok(s.ev("state.pupils.length") > 0, "the class loads");
  const w = s.ev(`(function(){ const S = entryScopeIds, p = state.pupils[0].id, d = Object.keys(S.drops)[0], o = [];
    const f0 = frameworks().filter(function(f){ return S.fws[f.id] && !fwIsCov(f); })[0], su = Object.keys(S.pairs[p]).filter(function(x){ return x !== f0.subjectId; })[0], fw = frameworks().filter(function(f){ return S.fws[f.id] && !fwIsCov(f); })[0], st = fwLive(fw.levels[0])[0].id, a = Object.keys(S.assessments || {})[0], q = quals()[0];
    setCurResult(p, su, d, "level", "5D"); setResult(p, a, d, "7"); setQualResult(p, q.id, d, {status:"ontrack"}); fwSet(p, fw.id, st, (fwGet(p, fw.id, st) || {}).s === 3 ? 1 : 3);
    state.pathwayLogs = (state.pathwayLogs || []).concat([{id:"pl_zz", pupilId:p, ts:"2026-12-01T10:00:00.000Z", from:"attain", to:"attain", type:"update", reason:"", notes:"n", action:"", by:"T"}]); window.__z = [p, su, d]; markDirty(); return spDiff(spBaseFor(entryScope(spForSite(spRecords(state)))), entryScope(spForSite(spRecords(state)))).map(function(x){ return x.list; }).join(); })()`);
  assert.ok(await saveAll(s), "saved: " + w); s.ev(`setCurResult(window.__z[0], window.__z[1], window.__z[2], "level", ""); markDirty();`); assert.ok(await saveAll(s)); s.close();
  const all = f0.seen.concat(f1.seen, f2.seen, f3.seen), extra = [];
  Object.keys(RULES).forEach((k) => all.forEach((x) => { const c = {method:x[1], uri:x[2]}; if(!passes(RULES[k], x[0], c)) extra.push(k + ": " + x.join(" ") + " -> " + sent(RULES[k], x[0], c)); }));
  assert.deepStrictEqual([...new Set(extra)].slice(0, 5), []); assert.deepStrictEqual(f0.no.concat(f1.no, f2.no, f3.no), []);
  const kinds = [...new Set(all.map((x) => x[0].slice(0, 3) + " " + x[1] + " " + x[2].split("?")[0].replace(/\(\d+\)/, "(n)").replace("_api/web/lists/getbytitle", "")))]; console.log("       " + all.length + " requests of " + kinds.length + " kinds");
  ["Tea GET ('Settings')/items", "SLT DELETE ('Pupils')/items(n)", "SLT PATCH ('Pupils')/items(n)", "SLT GET _api/web", "SLT POST _api/web/lists", "SLT GET ('Results')/fields"].concat(["Results", "CurriculumResults", "QualResults", "StatementMarks", "PathwayLog"].map((n) => "Tea W " + n)).forEach((k) => {
    const m = /^Tea W (.*)/.exec(k); assert.ok(kinds.some((x) => m ? /^Tea (POST|PATCH)/.test(x) && x.indexOf("('" + m[1] + "')") > 0 : x === k), "seen: " + k + "\n" + kinds.filter((x) => /^Tea/.test(x)).join("\n")); });
  assert.ok(!kinds.some((x) => /^Tea .*'(Pupils|PupilContext|FlowKeys)'/.test(x)), "Staff entry never asks for the pupil lists");
});

test("The flow's rule refuses everything else: the pupil lists for staff, the passphrase list and side doors for everyone", async () => {
  const P = (n) => "_api/web/lists/getbytitle('" + n + "')", no = [], all = ["GET", "POST", "PATCH", "DELETE", "MERGE", "PUT", "get", " GET"];
  const refuse = (role, method, uri) => Object.keys(RULES).forEach((k) => { const got = sent(RULES[k], role, {method, uri}); if(got === uri || !/^failed|Blocked by TrackerAPI/.test(got)) no.push(k + ": " + role + " " + method + " " + uri); });
  const both = (m, u) => { refuse("SLT", m, u); refuse("Teacher/TA", m, u); refuse("Staff", m, u); refuse(null, m, u); };
  all.forEach((m) => {
    ["Pupils", "PupilContext"].forEach((n) => ["", "/items", "/items(1)", "/fields", "/items?$select=Id,PupilName,UPN&$top=1"].forEach((x) => { refuse("Teacher/TA", m, P(n) + x); refuse("Staff", m, P(n) + x); refuse(null, m, P(n) + x); }));
    ["FlowKeys", "flowkeys", "Documents", "pupils"].forEach((n) => both(m, P(n) + "/items"));
    ["", "/", "/RoleAssignments", "/items/", "/items(1)/ParentList", "/ParentWeb/lists/getbytitle('FlowKeys')/items", "/parentweb/siteusers/items", "/items(1)/ParentList/ParentWeb/Lists/GetByTitle('FlowKeys')/items", "/items(1)/FieldValuesAsText", "/%70arentweb/lists", "/items/../../getbytitle('FlowKeys')/items", "/items%2f..%2f", "/items(1)/AttachmentFiles", "/views", "/ParentWeb/items",
      "/items?$expand=ParentList", "/items?$select=Id&$EXPAND=ParentList/ParentWeb", "/items?$select=Id&%24expand=ParentList", "/items?$select=Id&$%65xpand=x", "/items?$select=ParentList/Title", "/items?$filter=ParentWeb/Title eq 'x'", "/items?$select=%50arentList/Id", "/items?x=%zz"].forEach((x) => ["Settings", "Results"].forEach((n) => both(m, P(n) + x)));
    ["_api/web/siteusers", "_api/web/currentuser", "_api/web", "_api/web/lists/getbyid('1')/items", "_api/web/lists/getbytitle(@v)/items?@v='Results'", "_api/web/GetFolderByServerRelativeUrl('x')/Files", "_api/site", "https://example.test/_api/web/lists", "/_api/web/lists", "_api/web/lists?$expand=Items&$select=Title&", "_api/web/lists?$select=Title&$expand=Items", "_api/web?$select=Title&$expand=SiteUsers", "_api/web/webs", "", " _api/web/lists"].forEach((u) => both(m, u));
    if(m !== "GET" && m !== "get"){ both(m, "_api/web?$select=Title,Url"); both(m, "_api/web/lists?$select=Title&$top=5"); }
  });
  ["POST", "PATCH", "DELETE", "MERGE", "PUT", " GET"].forEach((m) => { ["Settings", "DataDrops", "Assessments", "Subjects", "Baselines", "Qualifications", "Frameworks"].forEach((n) => { refuse("Teacher/TA", m, P(n) + "/items"); refuse("Teacher/TA", m, P(n) + "/items(3)"); }); refuse("Teacher/TA", m, "_api/web/lists"); });
  ["Results", "Settings"].forEach((n) => all.forEach((m) => { refuse("Teacher/TA", m, P(n) + "/fields"); refuse("Teacher/TA", m, P(n) + "/fields/createfieldasxml"); }));
  assert.deepStrictEqual(no.slice(0, 8), []);
  Object.keys(RULES).forEach((k) => { assert.ok(RULES[k].length < 8000, k + " fits the designer's limit"); assert.ok(RULES[k].indexOf("\n") < 0, k + " is one line"); });
  assert.strictEqual(RULES["UPDATE-LIVE-FLOW"], RULES["the V42.7 document"]); assert.ok(!/outputs\(/.test(RULES["UPDATE-LIVE-FLOW"]), "needs no new step in a flow already in use");
});

test("The rest of the guide's flow: a wrong passphrase, the answers, and a failure answered with 502", async () => {
  const keys = [{Title:"slt words", Role:"SLT"}, {Title:"staff words", Role:"Staff"}, {Title:null, Role:"SLT"}], run = (key) => { const req = X(GUIDE.request, {triggerBody:() => J({key, calls:[{i:4, method:"PATCH", uri:"x", body:{a:1}}]})}), f = keys.filter((k) => X(GUIDE.filter, {item:() => k, outputs:() => req})); return [X(GUIDE.known, {body:() => f}), f.length ? X(GUIDE.role, {body:() => f}) : null]; };
  assert.deepStrictEqual([run("slt words"), run("staff words"), run("SLT words"), run(""), run(null)], [[true, "SLT"], [true, "STAFF"], [false, null], [false, null], [false, null]]);
  const h = (m) => X(GUIDE.headers, {item:() => ({method:m})}); assert.strictEqual(h("PATCH")["IF-MATCH"], "*"); assert.ok(!("IF-MATCH" in h("POST")));
  assert.strictEqual(X(GUIDE.body, {item:() => ({method:"GET"})}), ""); assert.strictEqual(X(GUIDE.body, {item:() => ({body:{a:1}})}), '{"a":1}');
  const ans = (st, b) => X(GUIDE.answer, {item:() => ({i:4}), actions:() => ({status:st}), body:() => b}); const good = ans("Succeeded", null), bad = ans("Failed", {message:"no"});
  assert.deepStrictEqual([good, bad], [{i:4, ok:true, b:""}, {i:4, ok:false, b:{message:"no"}}]); const ref = [good, bad].filter((a) => X(GUIDE.refused, {item:() => a})); assert.deepStrictEqual(ref, [bad]);
  assert.deepStrictEqual(X(GUIDE.error, {body:() => ref}), {error:{code:"SharePointRefused", message:'{"message":"no"}'}});
});

test("With the guide's flow: a new school's answers reach its new lists, and the leaders' file won't open on the staff passphrase", async () => {
  const {FakeSharePoint} = require("./fakesp"), site = await E.seededSite(), bare = new FakeSharePoint(site.schema, {lists:[]});
  const was = bare.request.bind(bare); bare.request = (c) => { const m = /getbytitle\('([^']+)'\)/.exec(c.uri); if(m && !bare.lists[m[1]]){ const e = new Error("List '" + m[1] + "' does not exist at site with URL 'https://example.test'."); e.status = 404; throw e; } return was(c); };
  const t = L.open(E.files().slt, strictFlow(bare), {localStorage:{"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"excel"}}), $ = (i) => `document.getElementById(${J(i)})`;
  await L.until(() => t.ev(`!!${$("wzName")}`), 20000);
  t.ev(`${$("wzName")}.value = "Testwood School"; ${$("wzNext")}.click(); const f1 = document.querySelector('input[name="wzSrc"][value="flow"]'); f1.checked = true; ${$("wzNext")}.click(); ${$("wzNext")}.click(); document.querySelector('[data-wz="flow"]').click();`);
  await L.until(() => t.ev(`!!${$("ufLink")}`), 5000); t.ev(`${$("ufLink")}.value = "https://fake.environment.api.powerplatform.com/tests-only"; [].filter.call(document.querySelectorAll("#modalFoot button"), function(b){ return b.textContent === "Switch to SharePoint"; })[0].click();`);
  await L.until(() => t.ev(`/Could not load from SharePoint/.test(${$("bootBanner")}.textContent)`), 60000); assert.ok(/does not exist/.test(t.ev(`${$("bootBanner")}.textContent`)));
  t.ev(`handleAction("sp-setup")`); await L.until(() => t.ev(`sheetReady === true && /Done/.test(${$("spReport")}.textContent)`), 60000); assert.strictEqual(t.ev("state.meta.school"), "Testwood School"); assert.ok(await saveAll(t));
  assert.ok(bare.lists.Settings.some((x) => x.Title === "school" && x.SettingValue === "Testwood School")); assert.strictEqual(bare.lists.Subjects.length, 14); t.close();
  const before = J(site.sp.lists), s = await E.openSlt(site.sp, {flow:strictFlow(site.sp), localStorage:{"assessmentTracker.flowPass":E.STAFF_PASS}}); await L.settle(3000);
  assert.strictEqual(s.ev("sheetReady"), false); assert.ok(/Could not load/.test(s.ev(`${$("bootBanner")}.textContent`))); assert.strictEqual(s.ev("state.pupils.length"), 0); assert.strictEqual(J(site.sp.lists), before, "nothing was written"); s.close();
});

/* ---- the guides match the app ---- */
test("The setup guide's lists, columns and button names are the app's own, and every link between documents works", async () => {
  const site = await E.seededSite(), g = doc("SETUP-GUIDE.md"), rows = {};
  g.split("\n").forEach((l) => { const m = /^\| \*\*(\w+)\*\* \| (\w+) \| (.*?) \| (.*?) \| (.*?) \|$/.exec(l); if(m) rows[m[1]] = m.slice(2); });
  assert.deepStrictEqual(Object.keys(rows).sort(), L14.slice().sort()); let cols = 0;
  const KIND = {"*text:*":"text", "*note:*":"note", "*number:*":"num", "*date:*":"date", "*yes/no (Yes):*":"bool1", "*yes/no (No):*":"bool0"};
  Object.keys(rows).forEach((n) => { const sc = site.schema[n], r = rows[n], got = {}; r[1].split(";").forEach((p) => { const m = /^\s*(\*[^*]+\*) (.*)$/.exec(p); m[2].split(",").forEach((c) => { got[c.trim()] = KIND[m[1]]; }); });
    const want = {}; sc.fields.forEach((f) => { want[f[0]] = f[1]; cols++; }); assert.deepStrictEqual(got, want, n); assert.strictEqual(r[0], sc.title, n);
    const names = (x) => x === "\u2013" ? [] : x.split(",").map((y) => y.trim()).sort(); assert.deepStrictEqual(names(r[2]), ["Title"].concat(sc.unique || []).sort(), n + " unique"); assert.deepStrictEqual(names(r[3]), (sc.indexed || []).slice().sort(), n + " indexed"); });
  assert.ok(g.indexOf("makes " + L14.length + " lists and " + cols + " columns") > 0, cols + " columns");
  const src = ["b_body.html", "d_app.js"].map((f) => fs.readFileSync(path.join(__dirname, "../src/parts/", f), "utf8")).join("").replace(/\\u2019|\u2019/g, "'").replace(/\\u2026/g, "\u2026").replace(/&amp;/g, "&");
  ["Set up the tracker", "SharePoint (Power Automate)", "Connect to SharePoint", "Switch to SharePoint", "Use the data in SharePoint\u2026", "2. Set up the SharePoint lists", "Subjects & qualifications", "Data & connection", "Download my copy with the link built in", "Download staff entry file", "Reload from SharePoint", "Move my data here\u2026", "Import a tracker_data.js or backup file\u2026", "Download a dated backup (.json)", "Export a backup to Excel", "Start the new school year\u2026", "Sign out of this computer", "All rows are one drop", "Big save waiting", "Staff entry window", "Everything held on this pupil", "Take the markers off"].forEach((x) => { assert.ok(src.indexOf(x) >= 0, "in the app: " + x); assert.ok((g + doc("DATA-PROTECTION-PACK.md")).replace(/\u2019/g, "'").indexOf(x) >= 0, "in the guides: " + x); });
  assert.ok(!/Rebuild Guide|Download staff copy/.test(src + g), "one name for the guide, and no button that has gone");
  const root = path.join(__dirname, "../"), bad = [];
  ["README.md", "docs/SETUP-GUIDE.md", "docs/UPDATE-LIVE-FLOW.md", "docs/DATA-PROTECTION-PACK.md", "docs/PUBLISH-CHECKLIST.md", "docs/TRACKER-V42.7-ATTENDANCE-RPI-CASE-STUDIES.md"].forEach((f) => { const s = fs.readFileSync(root + f, "utf8"); s.replace(/\]\((?!https?:)([^)#]*)(#[^)]*)?\)/g, (_, p, h) => { const at = p ? path.join(root, path.dirname(f), p) : root + f; if(!fs.existsSync(at)) bad.push(f + " -> " + p); else if(h && !fs.readFileSync(at, "utf8").split("\n").some((l) => /^#/.test(l) && "#" + l.replace(/^#+ /, "").toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-") === h)) bad.push(f + " -> " + p + h); }); });
  (fs.readFileSync(root + "index.html", "utf8") + src).replace(/Assessment-Tracker\/blob\/main\/([\w./-]+)/g, (_, p) => { if(!fs.existsSync(root + p)) bad.push("missing " + p); });
  assert.deepStrictEqual(bad, []);
  ["README.md", "index.html", "docs/SETUP-GUIDE.md", "docs/UPDATE-LIVE-FLOW.md", "docs/DATA-PROTECTION-PACK.md", "docs/PUBLISH-CHECKLIST.md"].forEach((f) => { const s = fs.readFileSync(root + f, "utf8"); assert.ok(!/Phonics Shed|Red Moor|\u2014.*\u2014|sig=/i.test(s), f); });
  const t = await open(site); assert.ok(/SETUP-GUIDE\.md/.test(t.ev(`openHelp(); document.getElementById("helpGuide").innerHTML`))); t.close();
});

/* ---- another school's names ---- */
const pristineCopy = (t, answers) => { t.ev(`window.__a = ${J(answers)}; window.prompt = function(m, d){ return window.__a.length ? window.__a.shift() : d; }; window.__html = ""; downloadBlob = function(n, h){ window.__name = n; window.__html = h; }; downloadBlankCopy();`); return t.ev("window.__html"); };
test("A blank copy opens whatever is in the school's name, and its set-up starts with that name", async () => {
  const site = await E.seededSite(), t = await open(site);
  for(const [full, short, want] of [["Hope/Bridge (North School", "Hope/Bridge", ["Hope Bridge North School", "Hope Bridge"]], ["St John's C.E. Academy", "St John's", ["St John\u2019s C.E. Academy", "St John\u2019s"]], ["Q+A [1] $& School", "Testwood", ["Q A 1 & School", "Testwood"]]]){
    const html = pristineCopy(t, [full, short]), f = path.join(require("os").tmpdir(), "blank_" + process.pid + "_" + want[1].replace(/\W/g, "") + ".html"); fs.writeFileSync(f, html);
    try { const b = L.open(f, E.flowFor(site.sp), {localStorage:{}}); await L.until(() => b.ev("typeof state") === "object" && b.ev(`!!document.getElementById("wzName")`), 20000);
      assert.deepStrictEqual(JSON.parse(b.ev(`JSON.stringify([document.getElementById("wzName").value, document.getElementById("wzShort").value, FLOW_URL, state.pupils.length])`)), want.concat(["", 0])); b.close(); } finally { fs.unlinkSync(f); } }
  t.close();
});
test("A school with no name, and one that isn't the maker's, never see the maker's: pages, search, file names", async () => {
  const site = await E.seededSite(), t = await open(site);
  t.ev(`state.meta.school = "Testwood School"; state.settings.school = {short:""}; renderAll();`); assert.strictEqual(t.ev("schoolShort()"), "Testwood");
  assert.ok(!/Red Moor|\bRMS\b/.test(t.ev(`cmdItems().map(function(x){ return x.label; }).join("|")`))); assert.ok(/Before vs at Testwood/.test(t.ev(`cmdItems().map(function(x){ return x.label; }).join("|")`)));
  t.ev(`handleAction("export-rms-csv")`); assert.strictEqual(t.ev("window.__files[0][0]"), "before_vs_at_testwood.csv");
  t.ev(`state.meta.school = ""; renderAll(); switchTab("rms");`); assert.strictEqual(t.ev("schoolShort()"), "school"); assert.ok(!/at Your\b/.test(t.ev("document.body.textContent"))); t.close();
});
test("Search finds pages by the names they used to have, and GCSE", async () => {
  const site = await E.seededSite(), t = await open(site), find = (q) => t.j(`openCmdK(); const i = document.getElementById("cmdkInput"); i.value = ${J(q)}; i.dispatchEvent(new Event("input")); const r = [].map.call(document.querySelectorAll("#cmdkList li[data-i]"), function(x){ return x.children[1].textContent; }); closeModal(true); return JSON.stringify(r);`);
  assert.ok(find("summative").some((x) => /^Tests/.test(x))); assert.ok(find("my classes").length); assert.ok(find("log aaa").some((x) => /AAA|Board/.test(x))); assert.ok(find("gcse").includes("Qualifications")); assert.ok(find("subject dashboard").includes("Subjects: One subject")); assert.ok(find("new school year").length);
  assert.strictEqual(find("zzqq").length, 0); t.close();
});
test("Set up asks before it adds columns to a list that belongs to something else, and never asks about its own", async () => {
  const site = await E.seededSite(), {FakeSharePoint} = require("./fakesp"); let asked = [], say = false;
  const go = async (sp) => { const t = await E.openSlt(sp, {confirm:(m) => { asked.push(m); return say; }}); asked = []; t.ev(`handleAction("sp-setup")`); await L.until(() => t.ev(`/Done|Stopped/.test(document.getElementById("spReport").textContent)`), 60000); const r = t.ev(`document.getElementById("spReport").textContent`); t.close(); return r; };
  const other = () => { const sp = new FakeSharePoint(site.schema, {lists:["Results"]}), was = sp.request.bind(sp); sp.wrote = 0; sp.request = (c) => { if(c.method !== "GET") sp.wrote++; if(c.method === "GET" && /'Results'\)\/fields/.test(c.uri) && !sp.wrote) return {value:[{InternalName:"Title", Title:"Title"}, {InternalName:"Score", Title:"Score"}]}; return was(c); }; return sp; };
  let sp = other(), r = await go(sp); assert.ok(/called Results without the tracker/.test(asked[0])); assert.ok(/Stopped:.*belong to something else/.test(r)); assert.strictEqual(sp.wrote, 0, "nothing was changed"); assert.ok(!/setup guide, save/.test(r));
  say = true; sp = other(); r = await go(sp); assert.ok(/Done/.test(r)); say = false; r = await go(site.sp); assert.deepStrictEqual(asked, []); assert.ok(/Done/.test(r));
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
