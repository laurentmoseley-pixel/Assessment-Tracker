/* Saving and loading for a school that isn't the maker's: Local Excel workbooks (which file is written, big
   files, long cells, two people), backups, a SharePoint read that fails, long subject lists, results left for a
   deleted pupil, and what is typed as the page closes. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_pub_saving.js [words from a test's name] */
"use strict";
const E = require("./env"), assert = require("assert"), awkward = require("./awkward"), L = E.L;
const {FakeSharePoint, FakeFlow} = require("./fakesp");
const tests = []; const test = (name, fn) => tests.push({name, fn});
const J = (t, c) => JSON.parse(t.ev(`(function(){ ${c} })()`));
const text = (t, id) => { const e = t.w.document.getElementById(id); return e ? e.textContent : ""; };
const booted = (t) => L.until(() => t.ev("state") && !t.ev("document.body.classList.contains('loading')"), 30000);
const opened = []; const keep = (t) => { opened.push(t); return t; };

/* ---- a stand-in for a workbook on disk, and for Chrome's file boxes ---- */
const FILES = `window.__disk = {mod:1, bytes:new Uint8Array([1,2,3]), writes:0, delay:0};
  window.__bytesOf = function(b){ return new Promise(function(r){ const f = new FileReader(); f.onload = function(){ r(new Uint8Array(f.result)); }; f.readAsArrayBuffer(b); }); };
  window.__handle = function(name){ return {name:name, queryPermission:function(){ return Promise.resolve("granted"); }, requestPermission:function(){ return Promise.resolve("granted"); },
    getFile:function(){ const d = window.__disk; return Promise.resolve({name:name, lastModified:d.mod, arrayBuffer:function(){ return Promise.resolve(d.bytes.slice().buffer); }}); },
    createWritable:function(){ let p; return Promise.resolve({write:function(b){ return window.__bytesOf(b).then(function(x){ p = x; return new Promise(function(r){ setTimeout(r, window.__disk.delay); }); }); }, close:function(){ const d = window.__disk; d.bytes = p; d.writes++; d.mod++; return Promise.resolve(); }}); }}; };
  window.showOpenFilePicker = function(){ return Promise.resolve([window.__handle("School.xlsx")]); };
  window.showSaveFilePicker = function(o){ window.__asked = (window.__asked || 0) + 1; return Promise.resolve(window.__handle(o.suggestedName)); };`;
async function excel(pupils){
  const t = keep(L.open(E.files().slt, new FakeFlow(new FakeSharePoint({}, {lists:[]})), {localStorage:{"assessmentTracker.source":"excel", "assessmentTracker.setupDone":"1"}, before(w){ w.showOpenFilePicker = () => {}; w.showSaveFilePicker = () => {}; }}));
  await booted(t); t.ev(FILES);
  if(pupils){ t.w.__m = require("./fixture").make({pupils}); t.ev("state = migrate(window.__m); calcRev++; revision++; renderAll();"); }
  return t;
}
const onDisk = (t) => J(t, `const r = readWorkbookBytes(window.__disk.bytes); return JSON.stringify({pupils:r.state.pupils.length, first:(r.state.pupils[0] || {}).notes || ""});`);
/* the workbook on disk opened the way a person opens it */
async function openFromDisk(t){
  t.ev("window.__disk.bytes = new Uint8Array(workbookBytes(state)); dirty = false; openWorkbook();");
  await L.until(() => t.ev("!!document.getElementById('modalScrim')"), 10000);
  const b = [].slice.call(t.w.document.querySelectorAll("#modalScrim button")).filter((x) => /^(Load|Open|Use)/.test(x.textContent.trim())).pop();
  assert.ok(b, "a button to open it: " + text(t, "modalScrim").slice(0, 300)); b.click();
  await L.until(() => t.ev("fileHandle && fileHandle.name === 'School.xlsx'"), 10000);
}

test("Start empty never writes over the workbook used last time", async () => {
  const t = await excel();
  t.ev(`idbDo = function(m, fn){ return Promise.resolve(fn({get:function(k){ return k === "fileHandle" ? {handle:window.__handle("School.xlsx"), name:"School.xlsx", key:"k1"} : undefined; }, put:function(){}, delete:function(){}})); }; localStartLoad(null);`);
  await t.settle(300);
  assert.ok(/Reopen School\.xlsx/.test(text(t, "bootBanner")), "still offered: " + text(t, "bootBanner").slice(0, 200));
  t.w.document.querySelector('#bootBanner [data-act="dismiss-banner"]').click();
  t.ev(`state.pupils.push({id:"pu_x", name:"Ola Testwick", year:7}); markDirty(); renderAll();`);
  await t.settle(3800);
  assert.strictEqual(t.ev("window.__disk.writes"), 0, "nothing written by itself");
  t.ev(`handleAction("wb-save")`); await t.settle(800);
  assert.strictEqual(t.ev("window.__asked"), 1, "Save asks where to put a new file");
});
test("Unsaved work kept in this browser goes back to the workbook it came from, and only that one", async () => {
  const t = await excel(12);
  t.ev(`window.__k = "k1"; idbDo = function(m, fn){ return Promise.resolve(fn({get:function(k){ return k === "fileHandle" ? {handle:window.__handle("School.xlsx"), name:"School.xlsx", key:window.__k} : undefined; }, put:function(){}, delete:function(){}})); };
    window.__local = function(){ return {state:state, dirty:true, file:{k:"k1", sig:null}}; }; localStartLoad(window.__local());`);
  await t.settle(300); assert.strictEqual(t.ev("fileHandle && fileHandle.name"), "School.xlsx");
  t.ev(`window.__k = "other"; localStartLoad(window.__local());`); await t.settle(300);
  assert.strictEqual(t.ev("fileHandle"), null);
});
test("Something typed while the workbook is being written is saved too, and not called saved until it is", async () => {
  const t = await excel(12); await openFromDisk(t);
  t.ev(`window.__disk.delay = 1500; state.pupils[0].notes = "first"; markDirty();`);
  await L.until(() => t.ev("localSaving"), 8000); await t.settle(200);
  t.ev(`state.pupils[0].notes = "typed while saving"; markDirty();`);
  await L.until(() => t.ev("window.__disk.writes") === 1, 8000); await t.settle(100);
  assert.strictEqual(t.ev("dirty"), true); assert.ok(!/^Saved/.test(text(t, "dirtyFlag")), text(t, "dirtyFlag"));
  await L.until(() => t.ev("window.__disk.writes") === 2 && !t.ev("dirty"), 12000);
  assert.strictEqual(onDisk(t).first, "typed while saving"); assert.ok(/^Saved/.test(text(t, "dirtyFlag")));
});
test("A workbook someone else has changed is not written over; a new date alone is not a change", async () => {
  const t = await excel(12); await openFromDisk(t);
  t.ev(`state.pupils[0].notes = "a"; markDirty();`); await L.until(() => t.ev("window.__disk.writes") === 1 && !t.ev("dirty"), 8000);
  t.ev(`window.__disk.mod = 500; state.pupils[0].notes = "b"; markDirty();`); await L.until(() => t.ev("window.__disk.writes") === 2 && !t.ev("dirty"), 8000);
  t.ev(`window.__mine = state.pupils[0].notes; const s2 = JSON.parse(JSON.stringify(state)); s2.pupils[0].notes = "theirs"; window.__disk.bytes = new Uint8Array(workbookBytes(s2)); window.__disk.mod = 900; state.pupils[0].notes = "mine"; markDirty();`);
  await t.settle(4500);
  assert.strictEqual(t.ev("window.__disk.writes"), 2, "their work is still there"); assert.strictEqual(onDisk(t).first, "theirs");
  assert.strictEqual(t.ev("dirty"), true); assert.ok(/has been changed since you opened it/.test(text(t, "bootBanner")), text(t, "bootBanner"));
  t.ev(`handleAction("wb-saveas")`); await L.until(() => t.ev("window.__disk.writes") === 3, 8000); await t.settle(100);
  assert.strictEqual(t.ev("dirty"), false); assert.ok(!/has been changed since/.test(text(t, "bootBanner")));
});
test("A big school's workbook opens again: saved compressed, older uncompressed ones too, other files still held to the limit", async () => {
  const t = await excel(20);
  const r = J(t, `const b = workbookBytes(state), old = XLSX.write(tablesToWorkbook(stateToTables(state), state.meta), {bookType:"xlsx", type:"array"}), n = function(x){ return readWorkbookBytes(new Uint8Array(x)).state.pupils.length; };
    const o = {small:b.byteLength < old.byteLength / 2, now:n(b), old:n(old)}, real = XLSX.read; XLSX.read = function(){ return "read"; };
    o.wb68 = (function(){ let got = ""; const w = workbookToRaw; try { readWorkbookBytes(new Uint8Array(68 * 1048576)); } catch(e){ got = e.message; } return /MB/.test(got) ? got : "tried"; })();
    o.wb130 = (function(){ try { readWorkbookBytes(new Uint8Array(130 * 1048576)); return "tried"; } catch(e){ return e.message; } })();
    o.list30 = (function(){ try { readSheetFile(new Uint8Array(30 * 1048576), {type:"array"}); return "tried"; } catch(e){ return e.message; } })(); XLSX.read = real; return JSON.stringify(o);`);
  assert.ok(r.small); assert.strictEqual(r.now, 20); assert.strictEqual(r.old, 20); assert.strictEqual(r.wb68, "tried"); assert.ok(/over 100 MB/.test(r.wb130), r.wb130); assert.ok(/over 25 MB/.test(r.list30), r.list30);
});
test("A record too long for one Excel cell is split and joined again, exactly", async () => {
  const t = await excel(12);
  const r = J(t, `const long = Array(5000).join("Ab\\ud83d\\ude42 c,\\n") + "end"; state.pupils[1].notes = long; state.pupils[2].notes = "short"; const b = readWorkbookBytes(new Uint8Array(workbookBytes(state)));
    const by = {}; b.state.pupils.forEach(function(p){ by[p.id] = p.notes; }); return JSON.stringify({n:long.length, same:by[state.pupils[1].id] === long, other:by[state.pupils[2].id], none:by[state.pupils[3].id] || "", msgs:b.check.warnings.concat(b.check.errors || []).filter(function(m){ return /part/.test(m.msg); }).length});`);
  assert.ok(r.n > 33000); assert.ok(r.same); assert.strictEqual(r.other, "short"); assert.strictEqual(r.none, ""); assert.strictEqual(r.msgs, 0);
});
test("A backup that can't be made says so", async () => {
  const t = await excel(12);
  assert.strictEqual(t.ev(`tablesToWorkbook = function(){ throw new Error("too long"); }; handleAction("backup-xlsx"); 1`), 1);
  assert.ok(/backup couldn.t be made/.test(t.w.document.body.textContent));
});
test("Unit names with commas keep their ticks; units typed with commas between them still read", async () => {
  const s = await E.seededSite({model:awkward(2)}), t = keep(await E.openSlt(s.sp));
  const r = J(t, `const q = state.quals.filter(function(q){ return q.units.length > 2 && state.qualResults.some(function(r){ return r.qualId === q.id; }); })[0]; q.units[0].name = "Food safety, hygiene"; q.units[1].name = "Hygiene"; q.units[2].name = "Knives; tools";
    const rows = state.qualResults.filter(function(r){ return r.qualId === q.id; }); rows.forEach(function(r){ r.units = [q.units[0].id, q.units[2].id]; });
    const back = function(tb){ const o = readWorkbookBytes(new Uint8Array(XLSX.write(tablesToWorkbook(tb, state.meta), {bookType:"xlsx", type:"array"}))); return o.state.qualResults.filter(function(r){ return r.qualId === q.id; }).map(function(r){ return r.units.slice().sort().join(); }); };
    const tb = stateToTables(state), a = back(tb); tb.QualResults.forEach(function(r){ if(r.QualId === q.id) r.UnitsDone = q.units[1].name + ", " + q.units[0].name; });
    return JSON.stringify({n:rows.length, a:a, wa:[q.units[0].id, q.units[2].id].sort().join(), b:back(tb), wb:[q.units[0].id, q.units[1].id].sort().join()});`);
  assert.ok(r.n > 0); assert.deepStrictEqual(r.a, Array(r.n).fill(r.wa)); assert.deepStrictEqual(r.b, Array(r.n).fill(r.wb));
});
test("The wrong .json changes nothing; the right one shows the counts now and in the file first", async () => {
  const s = await E.seededSite(), said = []; let yes = false; const t = keep(await E.openSlt(s.sp, {confirm:(m) => { said.push(m); return yes; }}));
  const load = async (body) => { t.w.__b = body; t.ev(`handleFile(new File([window.__b], "file.json"))`); await t.settle(400); };
  const n = t.ev("state.pupils.length");
  for(const bad of ["{}", "[]", '{"foo":1}', '{"pupils":[]}', '{"kind":"framework","levels":[]}']){ await load(bad); assert.strictEqual(t.ev("state.pupils.length"), n, bad); }
  await load('{"pupils":[],"settings":{}}'); assert.strictEqual(t.ev("state.pupils.length"), n, "no pupils in it");
  assert.strictEqual(said.length, 0); assert.strictEqual(t.ev("dirty"), false);
  const good = t.ev(`(function(){ const c = JSON.parse(JSON.stringify(state)); c.pupils = c.pupils.slice(0, 3); return JSON.stringify(c); })()`);
  await load(good); assert.strictEqual(said.length, 1); assert.ok(said[0].includes("Now: " + n + " pupils") && said[0].includes("In the file: 3 pupils"), said[0]); assert.strictEqual(t.ev("state.pupils.length"), n);
  yes = true; await load(good); assert.strictEqual(t.ev("state.pupils.length"), 3);
});
/* a flow that carries on after a failure and replies 200 */
const roster = (sp) => sp.lists.Settings.filter((x) => /^roster/.test(x.Title)).map((x) => x.Title + "=" + x.SettingValue).sort().join("|");
const breakRead = (sp, list) => { const q = sp.request.bind(sp); sp.request = (c) => { if(c.method === "GET" && String(c.uri).includes("'" + list + "'")){ const e = new Error("throttled"); e.status = 429; throw e; } return q(c); }; return () => { sp.request = q; }; };
for(const list of ["Pupils", "CurriculumResults"]) test("A failed read of " + list + " answered with status 200 is a failed load, and the class list is left alone", async () => {
  const s = await E.seededSite(), a = await E.openSlt(s.sp); a.ev("markDirty(); flushAutoSave()"); await L.until(() => roster(s.sp) && !a.ev("dirty || autoInFlight"), 15000); a.close();
  const was = roster(s.sp), n = s.sp.counts(), mend = breakRead(s.sp, list);
  const t = keep(await E.openSlt(s.sp, {flowOpts:{swallow:true}})); await t.settle(3000);
  assert.ok(/Could not load/.test(text(t, "bootBanner")), text(t, "bootBanner").slice(0, 200)); assert.strictEqual(t.ev("sheetReady"), false);
  assert.strictEqual(roster(s.sp), was); assert.deepStrictEqual(s.sp.counts(), n); t.close(); mend();
  const u = keep(await E.openSlt(s.sp, {flowOpts:{swallow:true}})); assert.strictEqual(u.ev("sheetReady"), true, "a site that reads properly opens as usual"); assert.ok(u.ev("state.curResults.length") > 0);
});
test("With no pupils on screen the class list is never written as empty", async () => {
  const s = await E.seededSite(), t = keep(await E.openSlt(s.sp));
  const r = J(t, `const st = migrate(JSON.parse(JSON.stringify(state))); const a = Object.keys(spRecords(st).Settings).filter(function(k){ return /^roster/.test(k); }).length; st.pupils = []; return JSON.stringify([a, Object.keys(spRecords(st).Settings).filter(function(k){ return /^roster/.test(k); }).length]);`);
  assert.ok(r[0] > 1); assert.strictEqual(r[1], 0);
});
test("Staff entry says the load failed too, rather than showing no levels", async () => {
  const s = await E.seededSite(); const a = await E.openSlt(s.sp); a.ev("markDirty(); flushAutoSave()"); await L.until(() => roster(s.sp) && !a.ev("dirty || autoInFlight"), 15000); const id = a.ev("state.staff[0].id"); a.close();
  breakRead(s.sp, "CurriculumResults"); const t = keep(await E.openStaff(s.sp, id, {flowOpts:{swallow:true}, noWait:true}));
  await L.until(() => /could ?n.t load|could not load|could not be read|couldn.t be read/i.test(t.w.document.body.textContent.replace(/<script[\s\S]*/, "")) && !t.ev("document.body.classList.contains('loading')"), 30000);
  assert.strictEqual(t.ev("sheetReady"), false);
});
test("A long list of GCSE and core subjects is saved in pieces and read back; short lists stay in their usual row", async () => {
  const s = await E.seededSite(), t = await E.openSlt(s.sp), rows = (re) => s.sp.lists.Settings.filter((x) => re.test(x.Title)), idle = () => L.until(() => !t.ev("dirty || autoInFlight"), 20000);
  const set = async (n) => { t.ev(`for(let i = state.subjects.length; i < 40; i++) state.subjects.push({id:"subj_made_up_" + i, name:"Made-up " + i, active:true}); state.settings.cur = Object.assign({}, CUR_DEFAULTS, state.settings.cur, {gcseSubs:state.subjects.slice(0, ${n}).map(function(x){ return x.id; }), core:state.subjects.slice(0, ${n}).map(function(x){ return x.id; })}); markDirty(); flushAutoSave();`); await t.settle(100); await idle(); };
  await set(4); assert.strictEqual(rows(/^(gcseSubs|coreSubs)_/).length, 0); assert.strictEqual(rows(/^gcseSubjects$/)[0].SettingValue.split(",").length, 4);
  await set(40); assert.strictEqual(t.ev("Object.keys(spStuck || {}).length"), 0); assert.ok(rows(/^gcseSubs_\d{3}$/).length > 1); assert.ok(!rows(/^gcseSubjects$/)[0].SettingValue, "an older copy sees nothing chosen, not half a list");
  const u = await E.openSlt(s.sp); assert.deepStrictEqual(J(u, "return JSON.stringify([state.settings.cur.gcseSubs.length, state.settings.cur.core.length])"), [40, 40]); await u.settle(2500); assert.strictEqual(u.ev("dirty"), false, "nothing to save after opening"); u.close();
  /* an older copy saves its own short choice into the usual row: that wins, and the old pieces are cleared */
  s.sp.update("Settings", rows(/^gcseSubjects$/)[0].Id, {SettingValue:"en,ma"}); const v = await E.openSlt(s.sp); assert.deepStrictEqual(J(v, "return JSON.stringify(state.settings.cur.gcseSubs)"), ["en", "ma"]);
  v.ev("markDirty(); flushAutoSave()"); await v.settle(200); await L.until(() => rows(/^gcseSubs_/).length === 0, 15000); v.close();
  t.close();
});
test("An error in a button gives one calm message, with no pupil's name in it, and not again", async () => {
  const t = await excel(12); const n = () => (t.w.document.body.textContent.match(/Something went wrong there/g) || []).length;
  const boom = `window.dispatchEvent(new ErrorEvent("error", {message:"Cannot read Ola Testwick", lineno:12, filename:"x"}))`, before = n();
  t.ev(boom); t.ev(boom); assert.strictEqual(n() - before, 1); t.ev(boom.replace("12", "14")); assert.strictEqual(n() - before, 1);
  const m = [].slice.call(t.w.document.querySelectorAll("div")).map((x) => x.textContent).filter((x) => /^Something went wrong there/.test(x))[0]; assert.ok(!/Testwick/.test(m) && /Your work is still here/.test(m) && /line 12/.test(m), m);
});
test("Results left in SharePoint for a deleted pupil are counted in Data checks and can be removed; nobody else's are", async () => {
  const s = await E.seededSite({model:awkward(2)}), one = s.sp.lists.CurriculumResults[0], mk = s.sp.lists.StatementMarks[0], sub = one.SubjectId;
  const copy = (o, x) => { const c = Object.assign({}, o, x); delete c.Id; delete c.ID; return c; };
  s.sp.create("CurriculumResults", copy(one, {Title:"cr_gone", PupilId:"pu_gone", CurKey:"pu_gone~" + sub + "~x"}));
  s.sp.create("StatementMarks", copy(mk, {Title:"fm_gone", PupilId:"pu_gone", MarkKey:"pu_gone~fw"}));
  const t = keep(await E.openSlt(s.sp)), c = s.sp.counts(), left = () => J(t, `const x = qualityChecks().filter(function(q){ return q.id === "leftover"; })[0]; return JSON.stringify(x.items.map(function(i){ return i.cells.join(" ") + " " + i.fix[0].join(); }));`);
  await t.settle(1800); await L.until(() => !t.ev("dirty || autoInFlight"), 15000);
  assert.strictEqual(left().length, 1); assert.ok(/2 records for 1 pupil/.test(left()[0]), left()[0]);
  t.ev(`qualityFix("leftover-del", "all")`); await L.until(() => s.sp.lists.CurriculumResults.length === c.CurriculumResults - 1 && !t.ev("dirty || autoInFlight"), 15000); await t.settle(1500);
  assert.strictEqual(s.sp.lists.StatementMarks.length, c.StatementMarks - 1); assert.ok(!s.sp.lists.CurriculumResults.some((x) => x.PupilId === "pu_gone")); assert.strictEqual(s.sp.lists.Results.length, c.Results); assert.strictEqual(left().length, 0);
});
test("The set-up answers survive choosing SharePoint, for an empty site only", async () => {
  const kept = JSON.stringify({name:"Oakfield School", school:{short:"Oakfield", brand:"#225533", preset:"primary", aaa:false}, gcseFrom:9, rate:0.8}), schema = await E.schemaFrom(E.files().slt);
  const a = keep(await excel()); a.ev(`openSetupWizard(); wiz.name = "Oakfield School"; wiz.short = "Oakfield"; wiz.gcseFrom = 9; wiz.rate = 0.8; wiz.source = "flow"; wizFinish();`); await a.settle(100);
  a.w.document.getElementById("ufLink").value = "https://made-up.example/flow"; [].slice.call(a.w.document.querySelectorAll("#modalScrim button")).pop().click();
  const k = JSON.parse(a.lsDump()["assessmentTracker.setupKeep"] || "null"); assert.ok(k, "kept"); assert.deepStrictEqual([k.name, k.school.short, k.gcseFrom, k.rate], ["Oakfield School", "Oakfield", 9, 0.8]);
  const sp = new FakeSharePoint(schema), t = keep(await E.openSlt(sp, {localStorage:{"assessmentTracker.setupKeep":kept}})); await t.settle(300);
  await L.until(() => sp.lists.Settings.some((x) => x.Title === "school" && x.SettingValue === "Oakfield School"), 15000); await L.until(() => !t.ev("dirty || autoInFlight"), 15000);
  const u = keep(await E.openSlt(sp)); assert.deepStrictEqual(J(u, "return JSON.stringify([state.meta.school, state.settings.school.short, state.settings.cur.gcseFrom, state.settings.cur.rate])"), ["Oakfield School", "Oakfield", 9, 0.8]);
  const s = await E.seededSite(), v = keep(await E.openSlt(s.sp, {localStorage:{"assessmentTracker.setupKeep":kept}})); assert.strictEqual(v.ev("state.meta.school"), s.model.meta.school, "a school already there keeps its name");
});
test("A margin and a rate of 0 are kept; numbers out of range are held to the box's limits", async () => {
  const s = await E.seededSite(), t = await E.openSlt(s.sp), D = t.w.document; t.ev(`switchTab("data"); renderAll();`);
  const type = (id, v) => { const b = D.getElementById(id); b.value = v; b.dispatchEvent(new t.w.Event("input", {bubbles:true})); b.dispatchEvent(new t.w.Event("change", {bubbles:true})); return b.value; };
  assert.strictEqual(type("curRate", "-5"), "0"); assert.strictEqual(t.ev("state.settings.cur.rate"), 0); assert.strictEqual(type("curRate", "999"), "3"); assert.strictEqual(type("curGcseFrom", "99"), "14"); assert.strictEqual(type("curGcseFrom", "0"), "1"); assert.strictEqual(type("curGcseFrom", "10"), "10");
  assert.strictEqual(type("curRate", "0.9"), "0.9"); assert.strictEqual(type("curTol", "0"), "0"); t.ev("flushAutoSave()"); await t.settle(200); await L.until(() => !t.ev("dirty || autoInFlight"), 15000); t.close();
  const u = keep(await E.openSlt(s.sp)); assert.deepStrictEqual(J(u, "return JSON.stringify([state.settings.cur.tolSteps, state.settings.cur.rate, state.settings.cur.gcseFrom])"), [0, 0.9, 10]);
});
for(const staff of [false, true]) test("A level still being typed when the page closes is taken, with a warning (" + (staff ? "Staff entry" : "SLT") + ")", async () => {
  const s = await E.seededSite(); let id = "";
  if(staff){ const a = await E.openSlt(s.sp); a.ev("markDirty(); flushAutoSave()"); await L.until(() => roster(s.sp) && !a.ev("dirty || autoInFlight"), 15000); id = a.ev("state.staff[0].id"); a.close(); }
  const t = keep(staff ? await E.openStaff(s.sp, id) : await E.openSlt(s.sp)), D = t.w.document; t.ev(`switchTab("curentry")`); await t.settle(300);
  const leave = () => { const e = new t.w.Event("beforeunload", {cancelable:true}); t.w.dispatchEvent(e); return e.defaultPrevented; };
  const box = [].slice.call(D.querySelectorAll("#ceTable .lvlin")).filter((x) => !x.disabled)[0]; assert.ok(box, "a box to type in"); box.focus(); assert.strictEqual(leave(), false, "nothing typed, no warning");
  const v = box.value === "5D" ? "4D" : "5D"; box.value = v; const pid = box.getAttribute("data-pid"), sid = box.getAttribute("data-sid");
  assert.strictEqual(leave(), true); assert.ok(J(t, `return JSON.stringify(state.curResults.some(function(r){ return r.pupilId === "${pid}" && r.subjectId === "${sid}" && r.value === "${v}"; }))`));
  await L.until(() => s.sp.lists.CurriculumResults.some((r) => r.PupilId === pid && r.SubjectId === sid && r.CurValue === v), 15000);
});
test("Two people, one box: the later is kept and is told what it replaced; other saves say nothing", async () => {
  const s = await E.seededSite(), t = keep(await E.openSlt(s.sp)), row = J(t, `const r = state.curResults.filter(function(r){ return r.kind === "level" && r.value !== "2S" && r.value !== "7S"; })[0]; return JSON.stringify([r.id, r.pupilId]);`);
  const put = async (v) => { t.ev(`state.curResults.filter(function(r){ return r.id === "${row[0]}"; })[0].value = "${v}"; markDirty(); flushAutoSave();`); await t.settle(300); await L.until(() => !t.ev("dirty || autoInFlight"), 15000); };
  await put("6D"); assert.ok(!/has replaced it/.test(text(t, "bootBanner")));
  const it = s.sp.lists.CurriculumResults.find((x) => x.Title === row[0]); s.sp.update("CurriculumResults", it.Id, {CurValue:"2S"}); await put("7S");
  assert.strictEqual(s.sp.lists.CurriculumResults.find((x) => x.Title === row[0]).CurValue, "7S"); assert.ok(/changed to 2S in SharePoint since you opened the tracker\. Your 7S has replaced it/.test(t.w.document.body.textContent), text(t, "bootBanner"));
});
test("What the app says about saving is what it does", async () => {
  const t = await excel(12), words = t.w.document.body.textContent;
  assert.ok(!/you choose whose version to keep|Nothing is overwritten without asking/.test(words)); assert.ok(/If two people change the same box, the later one is kept/.test(words)); assert.ok(/typed in Staff entry, click Reload from SharePoint/.test(words));
  t.ev("openSetupWizard(); wiz.step = 2; drawWizard();"); assert.ok(/for one person at a time/.test(text(t, "modalScrim")));
  assert.ok(!/copy couldn\\\\u2019t/.test(t.ev("unlockForFlow.toString()")), "an apostrophe, not its code");
});
(async () => { let bad = 0, n = 0; const only = process.argv[2]; for(const x of tests){ if(only && !x.name.includes(only)) continue; n++; const t0 = Date.now(); try { await x.fn(); console.log("PASS  " + x.name + " (" + Math.round((Date.now() - t0) / 1000) + "s)"); } catch(e){ bad++; console.log("FAIL  " + x.name + "\n" + (e && e.stack || e)); } opened.splice(0).forEach((t) => t.close()); }
  console.log(n - bad + " passed, " + bad + " failed"); process.exit(bad ? 1 : 0); })();
