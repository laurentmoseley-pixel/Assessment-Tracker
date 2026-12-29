/* Looking after pupils' information: stored text can't run as code, care flags stay with leaders, signing out,
   erasing and exporting one pupil. Made-up pupils only.
   Run: TRACKER_DIR=../out/next node tests_pub_privacy.js [part of a test's name] */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert"), awkward = require("./awkward");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const J = JSON.stringify;
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };

/* ---- stored text on every page ---- */
const P = (path) => "\"'><xpwn data-p=\"" + path + "\">";
const KEEP = /^(id|.*Id|kind|type|status|from|to|pathway|ts|value|subs|map|ht|level|date|dob|startDate|winFrom|winTo|due|year|period|subjects|years|units|options|mode|gcseSubs|gcseMap|core|judgeFrom|ks4.*|logo|brand|preset)$/;
/* every typed word in the tracker, with markup added */
function spoil(o, path){
  if(Array.isArray(o)) return o.map((x) => x && typeof x === "object" ? spoil(x, path + "[]") : x);
  const r = {};
  Object.keys(o).forEach((k) => {
    const v = o[k], at = path + "." + k;
    if(k === "marks" && v){ r[k] = {}; Object.keys(v).forEach((s) => { r[k][s] = [v[s][0], v[s][1], "T" + P("mark.by"), "n" + P("mark.note"), "javascript:window.__bad=1", [[2, "d" + P("mark.was.date"), "x" + P("mark.was.by")]]]; }); }
    else if(v && typeof v === "object") r[k] = spoil(v, at);
    else if(typeof v === "string" && !KEEP.test(k)) r[k] = v + P(at);
    else r[k] = v;
  });
  return r;
}
/* opens every page of a tracker holding this data; says which stored values came out as markup */
async function walk(t, model, clicks){
  t.w.__m = J(model);
  t.ev("autoSaves = function(){ return false; }; state = parsePayload(window.__m); dirty = false; calcRev++; revision++; undoStack = [];");
  const found = {};
  const look = (where) => { t.w.document.querySelectorAll("xpwn").forEach((x) => { found[(x.getAttribute("data-p") || "?") + " on " + where] = ((x.parentElement || {}).outerHTML || "").slice(0, 160); x.remove(); });
    t.w.document.querySelectorAll('a[href^="javascript"]').forEach((a) => { found["javascript link on " + where] = a.outerHTML.slice(0, 160); }); };
  const tabs = JSON.parse(t.ev("JSON.stringify(Array.from(document.querySelectorAll('[id^=tab-]')).map(function(x){ return x.id.slice(4); }))"));
  for(const tab of tabs){
    t.ev(`try{ switchTab(${J(tab)}); }catch(e){} document.querySelectorAll("details").forEach(function(d){ d.open = true; });`);
    look(tab);
    if(clicks){ t.ev(`(function(){ const el = document.getElementById(${J("tab-" + tab)}), n = {}; Array.from(el.querySelectorAll("[data-who],[data-goto-pupil],[data-fw-edit],[data-qual-edit],[data-act*=edit],[data-view],[data-case-open],.seg button")).filter(function(x){ const k = Array.from(x.attributes).map(function(a){ return a.name; }).join(); n[k] = (n[k] || 0) + 1; return n[k] < 3; }).slice(0, 14).forEach(function(x){ try{ x.click(); }catch(e){} }); })()`); look(tab + ", after clicking"); t.ev("try{ closeModal(true); }catch(e){}"); }
    await L.settle(1);
  }
  t.ev("(function(){ const f = frameworks()[0]; state.pupils.slice(0, 8).forEach(function(p){ (f.levels[0].statements || []).slice(0, 3).forEach(function(s){ try{ fwNoteModal(p.id, f.id, s.id); }catch(e){} }); }); })()"); look("a sign-off's note box");
  return found;
}
test("Words typed or stored anywhere (names, notes, the school, sign-offs) come out as words on every page", async () => {
  const site = await E.seededSite({model:awkward(2)}), t = await E.openSlt(site.sp);
  const f = await walk(t, spoil(awkward(2), ""), true);
  t.close(); assert.deepStrictEqual(f, {});
});
test("Dates, the school year, the rules and the details kept with a result can't carry markup either", async () => {
  const site = await E.seededSite({model:awkward(2)}), t = await E.openSlt(site.sp);
  const m = awkward(2);
  m.meta.academicYear = "2026-27" + P("academicYear"); m.meta.saved = "2026-10-01" + P("saved"); m.meta.appVersion = "2" + P("appVersion");
  Object.keys(Object.assign({rate:1, tolSteps:1, wellSteps:3, gcseFrom:10, staleDays:28, judgeFrom:"join", minYears:0.4, paceCap:1.25, paceMinDrops:3, gcseProjFrom:7, ks4Judge:"expected", ks4Grades:"working", ks4Rate:1, flsDev:"", gradeLevel:"", gcseMap:"", newer:"a"}, m.settings.cur)).forEach((k) => { const v = m.settings.cur[k]; if(!Array.isArray(v)) m.settings.cur[k] = String(v == null ? "1" : v) + P("cur." + k); });
  m.settings.cur.core = ["su_maths", "su_english" + P("core")];
  m.settings.rules = {minConcerns:"2" + P("minConcerns"), declineCounts:"x" + P("declineCounts")};
  m.settings.dataPoints.forEach((d) => { d.date += P("drop.date"); d.winFrom = "2026-10-01" + P("winFrom"); d.winTo = "2026-10-20" + P("winTo"); });
  m.pupils.forEach((p) => { p.dob = "2012-01-01" + P("dob"); p.startDate = "2024-09-01" + P("startDate"); p.year = p.year % 2 ? p.year : p.year + P("pupil.year"); });
  m.baselines.forEach((b) => { b.date += P("baseline.date"); b.value += P("baseline.value"); b.source += P("baseline.source"); });
  const ctx = (n) => ({y:"9" + P(n + ".y"), pw:"attain" + P(n + ".pw"), m:["sen" + P(n + ".m")], at:"2026-10-01" + P(n + ".at"), t:"2026-10-01T10:00" + P(n + ".t"), by:"T" + P(n + ".by"), prev:"1D" + P(n + ".prev")});
  m.results.forEach((r, i) => { r.ctx = ctx("result"); if(i % 5 === 0) r.value += P("result.value"); }); m.curResults.forEach((r, i) => { r.ctx = ctx("level"); if(i % 5 === 0) r.value += P("level.value"); });
  m.pathwayLogs.forEach((l) => { l.ts += P("log.ts"); l.type = "update" + P("log.type"); l.reason = "x" + P("log.reason"); });
  m.fwMarks.forEach((r) => Object.keys(r.marks).forEach((k) => { r.marks[k] = [2, "zz" + P("mark.date"), "T"]; }));
  m.pctx.forEach((r) => { r.year += P("pctx.year"); r.data = {possible:"9" + P("pctx.possible"), present:"8" + P("pctx.present"), auth:"1" + P("pctx.auth"), unauth:"1" + P("pctx.unauth"), at:P("pctx.at"), by:P("pctx.by")}; });
  m.pupils.slice(0, 20).forEach((p, i) => m.pctx.push({id:"cs" + i, pupilId:p.id, kind:"case", year:"", period:"", num:null, data:{start:"x" + P("case.start"), at:"y" + P("case.at"), by:P("case.by"), sec:{why:P("case.why")}, notes:[["z" + P("case.note.date"), P("case.note"), P("case.note.by")]]}}));
  m.qualResults.forEach((r) => { r.due = "2027-01-01" + P("due"); });
  m.gcseEarly = {}; m.pupils.slice(0, 5).forEach((p) => { m.gcseEarly[p.id] = {from:"9" + P("early.from"), mode:"" , subs:[]}; });
  m.gcseBySub = {}; m.pupils.slice(5, 9).forEach((p) => { m.gcseBySub[p.id + "|su_maths"] = "9" + P("bysub"); });
  const f = await walk(t, m, true);
  t.close(); assert.deepStrictEqual(f, {});
});

test("A school name or sign-off date changed in SharePoint with the staff passphrase runs nothing, for leaders or staff", async () => {
  const site = await E.seededSite({model:awkward(2)}), bad = (n) => "zz<xpwn data-p=\"" + n + "\">";
  site.sp.lists.Settings.find((x) => x.Title === "school").SettingValue = "Hill Top " + bad("school"); site.sp.lists.Settings.find((x) => x.Title === "academicYear").SettingValue = "2026-27" + bad("year");
  site.sp.lists.StatementMarks.forEach((x) => { const m = JSON.parse(x.MarksJson); Object.keys(m).forEach((k) => { m[k] = [2, bad("date"), "T", "", "", [[1, bad("before"), "T"]]]; }); x.MarksJson = J(m); });
  for(const who of ["slt", "staff"]){
    const t = who === "slt" ? await E.openSlt(site.sp) : await E.openStaff(site.sp, "st_104"), out = [];
    ["curentry", "cur", "fwentry", "pupil", "classview", "entry", "qualentry", "data"].forEach((k) => { t.ev(`try{ switchTab(${J(k)}); }catch(e){}`); out.push(t.w.document.querySelectorAll("xpwn").length); });
    const boxes = t.ev("(function(){ let n = 0; state.fwMarks.slice(0, 5).forEach(function(r){ const f = fwById(r.fwId), k = Object.keys(r.marks)[0]; if(!f || !k || !byId(state.pupils, r.pupilId)) return; fwNoteModal(r.pupilId, f.id, k); if(document.getElementById('modalScrim')) n++; }); return n; })()"); out.push(t.w.document.querySelectorAll("xpwn").length); t.close();
    assert.ok(boxes > 0, "a note box opened for " + who); assert.deepStrictEqual(out.filter(Boolean), [], who);
  }
});

test("Cleaning the rules on the way in loses and changes no real setting", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp);
  const cur = {rate:0.75, tolSteps:1, wellSteps:4, gcseFrom:9, staleDays:42, gcseMap:"9:-3.5,7:-1.67,6:-1,1:3.5", judgeFrom:"year", minYears:0, paceCap:1.5, paceMinDrops:4, gcseProjFrom:8, gcseSubs:["su_maths","su_english"], ks4Judge:"target", ks4Grades:"predicted", ks4Rate:0.5, core:["su_maths"], flsDev:"1,1.4,1.8,2.2,2.6,3,3.4,3.8,4.2,4.6", gradeLevel:"3,4,5,6,7,8,9,10,11,12", newer:"a rule from a newer copy", newerOn:true, newerN:3};
  const go = (o) => { t.w.__m = o; return JSON.parse(t.ev("(function(){ const s = migrate(JSON.parse(JSON.stringify(window.__m))); return JSON.stringify({cur:s.settings.cur, rules:s.settings.rules, ay:s.meta.academicYear, now:(function(){ const k = state; state = s; try { return currentAY(); } finally { state = k; } })()}); })()")); };
  const out = go({meta:{academicYear:"2026/27"}, settings:{cur, rules:{minConcerns:3, declineCounts:false}}, pupils:[]});
  assert.deepStrictEqual(out, {cur, rules:{minConcerns:3, declineCounts:false}, ay:"2026/27", now:"2026/27"});
  ["2026-27", "2026\u201327", "2026 to 2027", ""].forEach((y) => assert.strictEqual(go({meta:{academicYear:y}, pupils:[]}).ay, y));
  assert.strictEqual(go({settings:{cur:{judgeFrom:"join", gcseSubs:"su_a,su_b"}}, pupils:[]}).cur.gcseSubs.join(), "su_a,su_b"); assert.strictEqual(go({settings:{cur:{judgeFrom:"join", gcseSubs:null}}, pupils:[]}).cur.gcseSubs, null); t.close();
});

/* catches what a press would have downloaded: {name, text} or {name, book} */
const catchDl = (t) => t.ev(`(function(){ window.__dl = []; downloadBlob = function(n, b){ window.__dl.push({n:n, b:b}); }; })()`);
const lastBook = async (t) => { await L.until(() => t.ev("window.__dl.length > 0"), 20000); t.ev("window.__wb = null; withXlsx(function(){ const b = window.__dl[window.__dl.length - 1].b; b.arrayBuffer ? 0 : 0; const fr = new FileReader(); fr.onload = function(){ window.__wb = XLSX.read(new Uint8Array(fr.result), {type:'array', cellFormula:true}); }; fr.readAsArrayBuffer(b); })"); await L.until(() => t.ev("!!window.__wb"), 20000);
  return JSON.parse(t.ev("(function(){ const o = {}, live = []; __wb.SheetNames.forEach(function(n){ const ws = __wb.Sheets[n]; Object.keys(ws).forEach(function(c){ if(c[0] !== '!' && ws[c].f) live.push(n + ' ' + c); }); o[n] = XLSX.utils.sheet_to_json(ws, {header:1, defval:''}); }); return JSON.stringify({name:window.__dl[window.__dl.length - 1].n, sheets:o, live:live}); })()")); };
test("The list of what's waiting to send has no live formulas", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp);
  t.ev("autoSaves = function(){ return false; }; state.pupils.slice(0, 6).forEach(function(p){ p.name = '=1+1 ' + p.name; p.notes = 'x'; }); markDirty();");
  t.ev("window.__txt = null; Blob = (function(B){ return function(parts, o){ if(/csv/.test((o || {}).type)) window.__txt = parts.join(''); return new B(parts, o); }; })(Blob); openSendPanel();");
  t.ev("document.querySelector('[data-send-csv]').click()");
  const csv = t.ev("window.__txt"); t.close();
  assert.ok(/=1\+1/.test(csv), "the changed pupils are in it: " + csv.slice(0, 200));
  assert.strictEqual((csv.match(/(^|,|\n)"?[=+@]/g) || []).length, 0, csv.slice(0, 300));
});
test("Download for checking: the codes are shuffled, a typed grade stays out, and it says to treat it as pupil data", async () => {
  const site = await E.seededSite({model:awkward(2)}), t = await E.openSlt(site.sp); catchDl(t);
  t.ev("(function(){ const r = state.qualResults.filter(function(x){ return x.grade; }); r[0].grade = 'Dex Applewood resit'; state.curResults[0].value = '5 Dex Applewood'; calcRev++; revision++; })()");
  const get = async () => { t.ev("window.__dl = []; exportNoNames()"); return lastBook(t); };
  const a = await get(), b = await get(); t.close();
  assert.ok(!/Applewood/.test(J(a)), "typed words stay out"); assert.ok(/typed text, left out/.test(J(a)));
  assert.ok(a.sheets.Qualifications.filter((r) => /^(U|Pass|Achieved|Merit|[1-9])$/.test(r[6])).length > 3, "real grades stay in");
  assert.notDeepStrictEqual(a.sheets.Pupils, b.sheets.Pupils, "different codes the second time");
  assert.deepStrictEqual(a.sheets.Pupils.map((r) => r.slice(1).join()).sort(), b.sheets.Pupils.map((r) => r.slice(1).join()).sort(), "the same pupils");
  assert.strictEqual(a.sheets.Results.length, b.sheets.Results.length);
  assert.ok(/could still work out who a pupil is, so treat it as pupil data/.test(J(a.sheets["Read me"])));
  const c = a.sheets.Results.slice(1).map((r) => r[0]); assert.deepStrictEqual(c, c.slice().sort(), "in order of code");
});

/* ---- care and child protection markers ---- */
const CARE = ["lac","prevLac","cp","cin","tac","sw","sgo","adopted"];
const careIn = (sp) => Object.keys(sp.lists).filter((n) => ["Pupils","PupilContext"].indexOf(n) < 0).map((n) => [n, sp.lists[n].filter((x) => new RegExp('\\\\?"(' + CARE.join("|") + ')\\\\?"').test(J(x))).length]).filter((x) => x[1]);
const setUp = (t) => JSON.parse(t.ev(`(function(){ const r = state.curResults.filter(function(x){ return x.kind === "level"; })[0], p = byId(state.pupils, r.pupilId);
  ["lac","cp","sw","sen"].forEach(function(k){ p[k] = true; }); const v = r.value === "1D" ? "1S" : "1D"; setCurResult(r.pupilId, r.subjectId, r.dataPointId, "level", v); const q = state.results.filter(function(x){ return x.pupilId === p.id; })[0]; setResult(p.id, q.assessmentId, q.dataPointId, String(q.value) === "91" ? "92" : "91"); return JSON.stringify({pid:p.id, sid:r.subjectId, dp:r.dataPointId, v:v}); })()`));
test("A result or level SLT enter doesn't put care or child protection markers where Staff entry can read them", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp), w = setUp(t);
  assert.ok(await saveAll(t));
  const row = site.sp.lists.CurriculumResults.find((x) => x.PupilId === w.pid && x.SubjectId === w.sid && x.DataDropId === w.dp && x.Kind === "level");
  assert.deepStrictEqual(careIn(site.sp), [], "no list but Pupils and PupilContext names them");
  const c = JSON.parse(row.ContextJson); assert.ok(c.m.indexOf("sen") >= 0 && c.by && c.t, "everything else is still kept: " + row.ContextJson);
  /* leaders can still pick these pupils out, as they are now */
  const f = JSON.parse(t.ev(`(function(){ const r = state.curResults.filter(function(x){ return x.pupilId === ${J(w.pid)}; })[0], p = byId(state.pupils, r.pupilId), a = contextOf(r, p, null).m.slice(); p.cp = false; const b = contextOf(r, p, null).m.slice(); p.cp = true; switchTab("cur");
    return JSON.stringify({a:a, b:b, opts:Array.from(document.getElementById("curMarker").options).map(function(o){ return o.text; })}); })()`));
  t.close();
  assert.ok(f.a.indexOf("cp") >= 0 && f.b.indexOf("cp") < 0, "today's markers"); assert.ok(f.opts.some((x) => /Child protection.*\(now\)/.test(x)), J(f.opts)); assert.ok(f.opts.some((x) => /SEN/.test(x) && !/now/.test(x)), J(f.opts));
});
/* rows as V43.17 and earlier saved them */
const oldRows = (site, n) => { const out = []; ["CurriculumResults","Results"].forEach((l) => site.sp.lists[l].slice(0, n).forEach((x) => { const c = JSON.parse(x.ContextJson || "{}"); x.ContextJson = J(Object.assign({y:7, pw:"", at:"2026-01-05", t:"2026-01-05T09:00", by:"AB"}, c, {m:["sen","cp","lac"]})); out.push([l, x.Id]); })); return out; };
test("Data checks takes care markers off rows already saved, says how many, and changes nothing else", async () => {
  const site = await E.seededSite(), n = oldRows(site, 20), t = await E.openSlt(site.sp);
  const strip = () => J(["CurriculumResults","Results"].map((l) => site.sp.lists[l].map((x) => { const y = Object.assign({}, x); delete y.ContextJson; return y; })));
  const was = strip(), ctxWas = JSON.parse(site.sp.lists.Results[0].ContextJson), dg = E.stateDigest(t);
  t.ev("switchTab('quality')");
  assert.ok(/40 results and levels/.test(t.ev("document.getElementById('qsec-careflags').textContent")));
  t.ev("document.querySelector('#qsec-careflags [data-qfix]').click()");
  assert.ok(/40 saved results and levels/.test(t.logs.join(" ")), "asks first, with the number");
  assert.ok(await saveAll(t)); assert.deepStrictEqual(E.stateDigest(t), dg); t.close();
  assert.deepStrictEqual(careIn(site.sp), []); assert.strictEqual(strip(), was, "no level, grade or date moved");
  assert.deepStrictEqual(JSON.parse(site.sp.lists.Results[0].ContextJson), Object.assign(ctxWas, {m:["sen"]})); assert.strictEqual(n.length, 40);
});
test("Taking off more than 300 waits for a person to press Send all", async () => {
  const site = await E.seededSite(); oldRows(site, 200); const t = await E.openSlt(site.sp);
  t.ev("switchTab('quality'); document.querySelector('#qsec-careflags [data-qfix]').click()"); await L.settle(300);
  t.ev("flushAutoSave().catch(function(){})"); await L.settle(300);
  assert.ok(t.ev("document.getElementById('sendDlg').open"), "the list of changes is open"); assert.ok(careIn(site.sp).length, "nothing sent yet");
  t.ev("document.querySelector('[data-send-retry]').click()"); assert.ok(await saveAll(t)); t.close();
  assert.deepStrictEqual(careIn(site.sp), []);
});
test("Staff entry opens rows with and without the markers, and a level saved there says who entered it", async () => {
  const site = await E.seededSite(); oldRows(site, 30);
  const t = await E.openStaff(site.sp, "st_101"); assert.ok(t.ev("state.pupils.length") > 0, "classes shown");
  const w = JSON.parse(t.ev(`(function(){ let out = null; const ds = state.settings.dataPoints.filter(function(d){ return dropOpen(d, todayIso()); }); state.pupils.some(function(p){ return state.subjects.some(function(s){ return ds.some(function(d){ if(!entryMay("cur", p.id, s.id, d.id)) return false; const r = curGet(curIndex(), p.id, s.id, d.id, "level"), v = r && r.value === "2D" ? "2S" : "2D"; setCurResult(p.id, s.id, d.id, "level", v); const x = curGet(curIndex(), p.id, s.id, d.id, "level"); if(!x || x.value !== v) return false; out = {p:p.id, s:s.id, d:d.id, v:v, who:fwWho()}; return true; }); }); }); return JSON.stringify(out); })()`));
  assert.ok(w && w.who, "a level could be entered"); assert.ok(await saveAll(t)); t.close();
  const c = JSON.parse(site.sp.lists.CurriculumResults.find((x) => x.PupilId === w.p && x.SubjectId === w.s && x.DataDropId === w.d && x.Kind === "level").ContextJson);
  assert.strictEqual(c.by, w.who); assert.ok(!c.m);
});

/* ---- one pupil: everything held, and deleting them ---- */
const busy = (t) => t.ev(`(function(){ const p = state.pupils.filter(function(x){ return state.qualResults.some(function(q){ return q.pupilId === x.id; }) && state.fwMarks.some(function(q){ return q.pupilId === x.id; }) && state.pctx.some(function(q){ return q.pupilId === x.id && q.kind === "rpi"; }) && state.pathwayLogs.some(function(q){ return q.pupilId === x.id; }); })[0], o = state.pupils.filter(function(x){ return x !== p; })[0];
  p.name = "Zedekiah Quillfeather"; p.surname = "Quillfeather"; p.firstName = "Zedekiah"; p.cp = true; p.notes = "=HYPERLINK(1)"; p.ethnicity = "Made-up";
  const s = state.subjects[0].id, d = orderedDataPoints().slice(-1)[0].id; setHidden("ps:" + p.id + "|" + s, true); setHidden("sx:st_101|" + p.id + "|" + s, true); setHidden("phsec:" + p.id, true); setHidden("ps:" + o.id + "|" + s, true);
  state.gcseEarly[p.id] = {from:"9", mode:"", subs:[]}; state.gcseBySub[p.id + "|" + s] = "9"; state.gcseBySub[o.id + "|" + s] = "9";
  state.pctx.push({id:"cs1", pupilId:p.id, kind:"case", year:"", period:"", num:null, data:{from:"2026-09-01", s:{barriers:"Finds noise hard. " + "x".repeat(33000), start:"Joined in Year 8"}}}); state.pctx.push({id:"g1", pupilId:GOV_ID, kind:"gov", year:"2026-27", period:d, num:null, data:{picks:[{p:p.id, t:"concern"}, {p:o.id, t:"well"}]}});
  markDirty(); return JSON.stringify([p.id, o.id, s]); })()`);
test("Everything held on one pupil: a sheet for each list, words only, no other pupil, nothing in the file name", async () => {
  const site = await E.seededSite({model:awkward(2)}), t = await E.openSlt(site.sp), [id, other, sub] = JSON.parse(busy(t)); catchDl(t);
  t.ev(`openPupilSettings(${J(id)}); document.querySelector('#drawerFoot [data-held]').click()`);
  const b = await lastBook(t), S = b.sheets, all = J(S), has = JSON.parse(t.ev(`JSON.stringify([state.results, state.curResults, state.baselines, state.pathwayLogs, state.qualResults].map(function(l){ return l.filter(function(r){ return r.pupilId === ${J(id)} && r.value !== ""; }).length; }))`)), names = JSON.parse(t.ev(`JSON.stringify(state.pupils.filter(function(p){ return p.id !== ${J(id)}; }).map(function(p){ return p.name; }))`));
  assert.ok(/not encrypted/.test(t.logs.join(" ")), "asked first"); assert.ok(!/Quillfeather/i.test(b.name));
  assert.deepStrictEqual(Object.keys(S), ["Read first","Pupil record","Test results","Levels and grades","Baselines","Pathway log","Qualifications","Attendance RPIs case study","Curriculum statements","Settings","Governors report"]);
  assert.strictEqual(S["Read first"][0][0], "Review before release: may include other people and information that should be withheld");
  assert.deepStrictEqual(["Test results","Levels and grades","Baselines","Pathway log","Qualifications"].map((n) => S[n].filter((r) => r[0] !== "Nothing held").length - 1), has, "every row held");
  assert.ok(S["Pupil record"].some((r) => /Child protection/.test(r[0]) && r[1] === "Yes")); assert.ok(S["Pupil record"].some((r) => r[1] === "=HYPERLINK(1)")); assert.deepStrictEqual(b.live, [], "no live formulas");
  assert.ok(/Barriers and needs: Finds noise hard/.test(all) && /Joined in Year 8/.test(all), "the whole case study");
  assert.ok(S["Curriculum statements"].length > 3 && S["Curriculum statements"][1][3]); assert.ok(S.Settings.length - 1 >= 6, J(S.Settings)); assert.ok(/Needs more support/.test(J(S["Governors report"]))); assert.ok(!/Doing well/.test(all));
  names.forEach((n) => assert.ok(all.indexOf(n) < 0, n)); assert.ok(all.indexOf(other) < 0); assert.ok(!/undefined|\[object/.test(all));
  const n0 = t.ev("window.__dl.length"); t.ev(`document.querySelector('[data-leave-pupil=${J(id)}]').click(); switchTab("pupils");`); 
  t.ev(`renderPupils(); document.querySelector('[data-del-leaver=${J(id)}]').parentElement.querySelector('[data-held]').click()`); await L.until(() => t.ev("window.__dl.length") > n0); t.close();
});
test("Staff entry has no button for everything held on a pupil", async () => {
  const site = await E.seededSite(), t = await E.openStaff(site.sp, "st_101"); catchDl(t);
  t.ev("(function(){ const id = state.pupils[0].id; try { openPupilSettings(id); } catch(e){} exportHeld(id); })()"); await L.settle(200);
  assert.strictEqual(t.ev("document.querySelectorAll('[data-held]').length + window.__dl.length"), 0); t.close();
});
test("Deleting a pupil leaves nothing of them in the lists, keeps everybody else, and says what it can't reach", async () => {
  const site = await E.seededSite({model:awkward(2)}), t = await E.openSlt(site.sp), [id, other, sub] = JSON.parse(busy(t));
  t.ev("bigSaveOK = true"); assert.ok(await saveAll(t)); assert.ok(J(site.sp.lists.Settings).indexOf(id) >= 0 && J(site.sp.lists.PupilContext).indexOf(id) >= 0);
  t.ev(`openPupilSettings(${J(id)}); document.querySelector('#drawerFoot [data-del-pupil]').click()`);
  const ask = t.logs.filter((x) => /^confirm: Delete/.test(x)).pop();
  assert.ok(/recycle bin/.test(ask) && /backups/.test(ask) && /run history/.test(ask) && /Mark as left/.test(ask) && !/\u2014/.test(ask), ask);
  t.ev("bigSaveOK = true"); assert.ok(await saveAll(t)); t.ev("undoLast()"); assert.strictEqual(t.ev(`JSON.stringify(state).indexOf(${J(id)})`), -1); t.close();
  assert.deepStrictEqual(Object.keys(site.sp.lists).filter((n) => J(site.sp.lists[n]).indexOf(id) >= 0 || /Quillfeather/.test(J(site.sp.lists[n]))), []);
  assert.ok(site.sp.lists.Settings.some((x) => x.Title === "hide_ps:" + other + "|" + sub) && site.sp.lists.Settings.some((x) => x.Title === "gsub_" + other + "|" + sub)); assert.ok(/"well"/.test(J(site.sp.lists.PupilContext.map((x) => x.CtxJson && JSON.parse(x.CtxJson)))));
});
test("The pupil list leaves care markers out unless ticked; backups ask first and can be refused", async () => {
  const site = await E.seededSite(); let yes = false; const t = await E.openSlt(site.sp, {confirm:() => yes}); catchDl(t);
  t.ev("state.pupils[0].cp = true; state.pupils[0].sen = true; switchTab('io'); handleAction('export-pupils-csv')"); assert.strictEqual(t.ev("window.__dl.length"), 0);
  assert.ok(/not encrypted/.test(t.ev("document.getElementById('modalBody').textContent"))); t.ev("document.getElementById('pcsvGo').click()");
  const a = t.ev("window.__dl[0].b").split("\n")[0]; assert.ok(!/Child protection|Social worker|Looked after/i.test(a) && /SEN/.test(a), a);
  t.ev("handleAction('export-pupils-csv'); document.getElementById('pcsvCare').checked = true; document.getElementById('pcsvGo').click()"); assert.ok(/Child protection/.test(t.ev("window.__dl[1].b").split("\n")[0]));
  t.ev("handleAction('export-json'); handleAction('backup-xlsx')"); assert.strictEqual(t.ev("window.__dl.length"), 2, "refused");
  yes = true; t.ev("handleAction('export-json'); handleAction('backup-xlsx')"); assert.strictEqual(t.ev("window.__dl.length"), 4); t.close();
});

/* ---- the passphrase, signing out and this browser's copy ---- */
const FDB = require("fake-indexeddb"), {webcrypto} = require("crypto");
/* the copy as it sits in the browser */
const idb = (db, fn) => new Promise((ok, no) => { const q = db.open(fn.name0, fn.ver); q.onerror = () => no(q.error); q.onsuccess = () => { const d = q.result, tx = d.transaction(fn.store, "readwrite"), r = fn.run(tx.objectStore(fn.store)); tx.oncomplete = () => { d.close(); ok(r && r.result); }; tx.onerror = () => no(tx.error); }; });
const spot = async (t) => { const name0 = (await t.w.indexedDB.databases())[0], d = await new Promise((ok) => { const q = t.w.indexedDB.open(name0.name); q.onsuccess = () => ok(q.result); }), store = d.objectStoreNames[0]; d.close(); return {name0:name0.name, store, key:t.ev("IDB_KEY")}; };
const readCopy = (db, at) => idb(db, {name0:at.name0, store:at.store, run:(s) => s.get(at.key)});
const putCopy = (db, at, v) => idb(db, {name0:at.name0, store:at.store, run:(s) => s.put(v, at.key)});
/* a copy as V43.17 wrote it: 200,000 rounds, and nothing outside the encryption about rounds or unsent work */
async function oldCopy(rec, pass){
  const salt = webcrypto.getRandomValues(new Uint8Array(16)), iv = webcrypto.getRandomValues(new Uint8Array(12)), b = (u) => Buffer.from(u).toString("base64");
  const k = await webcrypto.subtle.importKey("raw", Buffer.from(pass), "PBKDF2", false, ["deriveKey"]), key = await webcrypto.subtle.deriveKey({name:"PBKDF2", salt, iterations:200000, hash:"SHA-256"}, k, {name:"AES-GCM", length:256}, false, ["encrypt"]);
  return {enc:1, salt:b(salt), iv:b(iv), data:await webcrypto.subtle.encrypt({name:"AES-GCM", iv}, key, Buffer.from(J(rec))), touched:rec.touched};
}
test("Remember it: unticked for a new sign-in in the leaders' file, ticked in Staff entry; one already remembered still works", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp, {noWait:true, localStorage:{"assessmentTracker.flowPass":""}}); await L.until(() => t.ev("!document.getElementById('passScrim').hidden"));
  assert.strictEqual(t.ev("document.getElementById('passRemember').checked"), false); assert.ok(/shared computer/.test(t.ev("document.getElementById('passRememberHint').textContent")));
  t.ev(`document.getElementById("passInput").value = ${J(E.PASS)}; document.getElementById("passForm").onsubmit(new Event("submit"));`);
  await L.until(() => t.ev("sheetReady === true"), 60000); assert.ok(!t.lsDump()["assessmentTracker.flowPass"], "not kept"); t.close();
  t = await E.openStaff(site.sp, "st_101", {noWait:true, localStorage:{"assessmentTracker.staffentry.flowPass":""}}); await L.until(() => t.ev("!document.getElementById('passScrim').hidden")); assert.strictEqual(t.ev("document.getElementById('passRemember').checked"), true); t.close();
  t = await E.openSlt(site.sp); assert.strictEqual(t.ev("document.getElementById('passScrim').hidden"), true); assert.strictEqual(t.lsDump()["assessmentTracker.flowPass"], E.PASS); t.close();
});
test("Sign out of this computer: warns about unsent work, then the passphrase and the browser's copy are gone", async () => {
  const site = await E.seededSite(); let yes = true; const db = new FDB.IDBFactory(), t = await E.openSlt(site.sp, {idb:db, confirm:() => yes});
  t.ev("persistLocal(); localWriteNow()"); const at = await spot(t); for(let i = 0; i < 80 && !(await readCopy(db, at)); i++) await L.settle(50);
  const c = await readCopy(db, at); assert.ok(c && c.enc && c.n === 600000 && c.dirty === false, "a stronger copy that says nothing is unsent");
  assert.ok(/Sign out of this computer/.test(t.ev("document.querySelector('[data-act=pass-forget]').textContent")));
  { const u = await E.openSlt(site.sp); await saveAll(u); u.ev("window.__o = null; signOut().then(function(v){ window.__o = v; })"); await L.until(() => u.ev("window.__o") === true); assert.ok(!u.logs.some((x) => /^confirm/.test(x)), "no question when everything is saved"); u.close(); }
  t.ev("autoSaves = function(){ return false; }; state.pupils[0].notes = 'typed'; markDirty(); clearTimeout(autoTimer)"); yes = false; const n0 = t.logs.length;
  t.ev("handleAction('pass-forget')"); await L.settle(100);
  assert.ok(/\d changes? ha(s|ve)n’t reached SharePoint yet/.test(t.logs.slice(n0).join(" ")), t.logs.slice(n0).join(" ")); assert.strictEqual(t.lsDump()["assessmentTracker.flowPass"], E.PASS, "Cancel changes nothing");
  yes = true; t.ev("persistLocal(); localWriteNow(); window.__o = null; signOut().then(function(v){ window.__o = v; })"); await L.until(() => t.ev("window.__o") === true); await L.settle(1500);
  assert.ok(!t.lsDump()["assessmentTracker.flowPass"]); assert.strictEqual(t.ev("storedPass()"), ""); assert.strictEqual(await readCopy(db, at), undefined, "nothing written back afterwards"); t.close();
});
test("The browser's copy: an old one with nothing unsent goes after 14 days, one with unsent changes never, and copies made by V43.17 still open", async () => {
  const site = await E.seededSite(), db = new FDB.IDBFactory(), days = (n) => new Date(Date.now() - n * 864e5).toISOString();
  let t = await E.openSlt(site.sp, {idb:db}); t.ev("persistLocal(); localWriteNow()"); const at = await spot(t); for(let i = 0; i < 80 && !(await readCopy(db, at)); i++) await L.settle(50); const good = await readCopy(db, at), st = JSON.parse(t.ev("JSON.stringify(state)")); t.close();
  /* opened far enough to have read (or dropped) the copy, but with no passphrase, so nothing is written over it */
  const open = async (v, want) => { await putCopy(db, at, v); const x = await E.openSlt(site.sp, {idb:db, noWait:true, localStorage:{"assessmentTracker.flowPass":""}}); await L.until(() => x.ev("!document.getElementById('passScrim').hidden")); const o = {locked:x.ev("!!lockedCopy"), kept:!!(await readCopy(db, at))}; x.close(); assert.deepStrictEqual(o, {locked:want, kept:want}); };
  await open(Object.assign({}, good, {touched:days(13)}), true);
  await open(Object.assign({}, good, {touched:days(15)}), false);
  await open(Object.assign({}, good, {touched:days(400), dirty:true}), true);
  const noted = Object.assign({}, good, {touched:days(400)}); delete noted.dirty; await open(noted, true);
  st.pupils[0].notes = "unsent from before";
  await putCopy(db, at, await oldCopy({touched:days(40), dirty:true, state:st, pending:null, v:2}, E.PASS));
  t = await E.openSlt(site.sp, {idb:db}); await L.until(() => t.ev("!!(bootLocal || bootLocalOps || state.pupils[0].notes === 'unsent from before')"));
  assert.ok(!/couldn’t be opened/.test(t.ev("document.body.textContent.slice(0, 0) + document.getElementById('bootBanner').textContent"))); t.close();
});
test("A staff copy downloaded before still opens, though the button has gone", async () => {
  const fs = require("fs"), os = require("os"), path = require("path"), site = await E.seededSite(), dir = fs.mkdtempSync(path.join(os.tmpdir(), "staffcopy-")), src = E.files().slt;
  const html = fs.readFileSync(src, "utf8"), made = html.replace("const STAFF_MODE = false;", "const STAFF_MODE = true;"); assert.notStrictEqual(made, html); fs.writeFileSync(path.join(dir, "assessment_tracker_V39.html"), made);
  assert.ok(html.indexOf("Download staff copy") < 0);
  const t = await E.openSlt(site.sp, {dir}); assert.ok(t.ev("document.body.classList.contains('staffmode') && state.pupils.length > 0")); t.ev("switchTab('staff')"); assert.deepStrictEqual(t.errors, []); t.close(); fs.rmSync(dir, {recursive:true});
});
test("Help and Settings say what is and isn't protected", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp), h = t.ev("HELP.filter(function(x){ return x[1] === 'Who can see the data?'; })[0][2]");
  assert.ok(/not encrypted/.test(h) && /Sign out of this computer/.test(h) && /28 days/.test(h) && !/&amp;/.test(h), h);
  assert.ok(!/keeps every earlier version/.test(t.ev("document.body.textContent")));
  t.close(); const x = L.open(E.files().slt, E.flowFor(site.sp), {localStorage:{"assessmentTracker.source":"excel"}}); await L.until(() => x.ev("!!document.getElementById('keepCopySel') || (switchTab('data'), !!document.getElementById('keepCopySel'))")); assert.ok(/It is not encrypted/.test(x.ev("document.getElementById('keepCopySel').closest('.row').textContent"))); x.close();
});

/*NEXT*/
(async () => {
  let pass = 0, fail = 0;
  for(const tc of tests.filter((x) => !process.argv[2] || x.name.indexOf(process.argv[2]) >= 0)){
    const t0 = Date.now();
    try { await tc.fn(); pass++; console.log("PASS  " + tc.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + tc.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 60).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
