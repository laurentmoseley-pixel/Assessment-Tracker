/* V42.6: Tidy duplicate statements, and imports that don't add the copies back.
   Run: TRACKER_DIR=../out/current node tests_fwdups.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
/* a made-up English framework with the problems seen in real EfL imports, and a Maths one that must be left alone */
const SETUP = `(function(){
  const st = function(id, strand, text){ return {id:id, strand:strand, ref:"", text:text, key:false, ht:"", retired:false}; };
  state.frameworks.push({id:"fw_te", name:"Test English", subjectId:"", kind:"levels", version:"", active:true, levels:[
    {id:"lv8", name:"FLS 8", map:"FLS8", equiv:"", statements:[
      st("a", "Reading", "Retell a familiar story"), st("b", "Writing", "Write my name"), st("c", "Speaking and Listening", "Listen to a story and answer a question"),
      st("a2", "Reading", "Reading - Retell a familiar story"), st("b2", "Wrting", "Write my name"), st("c2", "Speaking and Listen", "Speaking and Listen - Listen to a story and answer a question"),
      st("d", "Reading", "Read words"), st("e", "Reading", "Read words with -ing endings")]},
    {id:"lv8b", name:"FLS Level 8", map:"", equiv:"", statements:[st("a3", "Reading", "Reading - Retell a familiar story"), st("f", "Writing", "Use a full stop")]},
    {id:"lv9", name:"FLS 9", map:"FLS9", equiv:"", statements:[st("g", "Reading", "Answer who and where questions")]}]});
  state.frameworks.push({id:"fw_tm", name:"Test Maths", subjectId:"", kind:"levels", version:"", active:true, levels:[
    {id:"m1", name:"Level 1", map:"1", equiv:"", statements:[st("m_a", "Shape", "Name 2D shapes"), st("m_b", "Space", "Name 2D shapes"), st("m_c", "", "25. Physics - Light - shadows.")]}]});
  const ps = state.pupils.slice(0, 5).map(function(p){ return p.id; });
  const mk = function(pid, fw, marks){ state.fwMarks.push({id:uid("fm"), pupilId:pid, fwId:fw, marks:marks, reasons:{}}); };
  mk(ps[0], "fw_te", {a2:[3, "2026-10-05", "AB"]});                                          /* only the copy */
  mk(ps[1], "fw_te", {a:[2, "2026-10-01", "AB", "note on clean"], a2:[3, "2026-11-01", "CD"]});   /* both, the copy later: a clash */
  mk(ps[2], "fw_te", {a:[3, "2026-10-01", "AB"], b2:[1, "2026-09-01", "EF"], c2:[2, "2026-09-02", "EF"], f:[3, "2026-09-03", "EF"]});
  mk(ps[3], "fw_te", {a:[3, "2026-11-02", "AB"], a2:[3, "2026-09-01", "AB"], a3:[2, "2026-08-01", "GH"]});
  mk(ps[4], "fw_tm", {m_a:[3, "2026-10-01", "AB"], m_b:[1, "2026-10-01", "AB"]});
  calcRev++; markDirty();
  return JSON.stringify(ps);
})()`;
const fwJson = (t) => t.ev(`JSON.stringify({f:frameworks().filter(function(f){ return /^fw_t/.test(f.id); }), m:state.fwMarks.filter(function(r){ return /^fw_t/.test(r.fwId); })})`);

test("The preview lists the copies, the sign-offs to move, the clashes, the doubled level and the misspelt strands, and changes nothing", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(SETUP);
  const was = fwJson(t);
  const body = t.ev(`(function(){ openFwDups(); return document.getElementById("modalBody").textContent; })()`);
  assert.ok(/Test English/.test(body) && !/Test Maths/.test(body), "only the framework with problems: " + body.slice(0, 400));
  const row = t.ev(`(function(){ const tr = document.querySelector('[data-fwdup="0"]').closest("tr"); return Array.prototype.map.call(tr.children, function(td){ return td.textContent; }).slice(2).join("|"); })()`);
  assert.ok(/^4\|6\|2\|/.test(row), "4 copies, 6 sign-offs to move, 2 clashes: " + row);
  assert.ok(/“FLS Level 8” join “FLS 8”/.test(row) && /“Wrting” → “Writing”/.test(row) && /“Speaking and Listen” → “Speaking and Listening”/.test(row), row);
  assert.strictEqual(fwJson(t), was, "nothing changed");
  t.close();
});

test("Tidy: backup first, sign-offs moved (later judgement wins, earlier kept as history), copies gone, strands and levels fixed, counts never lower; lasts after reopening", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const P = JSON.parse(t.ev(SETUP));
  assert.ok(await saveAll(t));
  t.ev(`(function(){ window.__dl = []; downloadBlob = function(n, b){ window.__dl.push([n, b]); }; openFwDups(); document.getElementById("fwDupGo").click(); })()`);
  await L.until(() => t.ev("window.__dl.length === 1 && !!document.getElementById('modalTitle') && document.getElementById('modalTitle').textContent === 'Tidied: the check'"), 20000);
  const check = t.ev(`document.getElementById("modalBody").textContent`);
  assert.ok(/Every pupil has the same number of statements signed off as before/.test(check), check);
  assert.strictEqual(t.ev("document.querySelectorAll('#modalBody .fwprev tbody tr').length"), 1, "one row per framework tidied");
  assert.ok(/Test English7 → 75 → 5/.test(check.replace(/\s+/g, "")) || /7 → 7/.test(check), check);
  t.ev(`(function(){ const rd = new FileReader(); rd.onload = function(){ window.__bk = rd.result; }; rd.readAsText(window.__dl[0][1]); })()`);
  await L.until(() => t.ev("!!window.__bk"), 10000);
  const bk = JSON.parse(t.ev("window.__bk"));
  assert.ok(/^framework_backup_\d{4}-\d\d-\d\d\.json$/.test(t.ev("window.__dl[0][0]")));
  assert.deepStrictEqual(bk.frameworks.map((f) => f.id), ["fw_te"]);
  assert.strictEqual(bk.fwMarks.length, 4, "every sign-off row for it is in the backup");
  assert.ok(bk.frameworks[0].levels[0].statements.some((s) => s.id === "a2"), "the backup is from before");
  assert.ok(await saveAll(t));
  t.close();
  t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){ const f = fwById("fw_te"), m = fwById("fw_tm"); const marks = {};
    state.fwMarks.forEach(function(x){ if(x.fwId === "fw_te" || x.fwId === "fw_tm") marks[x.pupilId + "|" + x.fwId] = x.marks; });
    return JSON.stringify({levels:f.levels.map(function(L){ return L.name + ":" + L.statements.map(function(s){ return s.id + "/" + s.strand; }).join(","); }),
      maths:m.levels[0].statements.map(function(s){ return s.id + "/" + s.strand; }), marks:marks}); })()`));
  assert.deepStrictEqual(r.levels, ["FLS 8:a/Reading,b/Writing,c/Speaking and Listening,d/Reading,e/Reading,f/Writing", "FLS 9:g/Reading"]);
  assert.deepStrictEqual(r.maths, ["m_a/Shape", "m_b/Space", "m_c/"], "Shape and Space, and a numbered statement, are left alone");
  const M = (i) => r.marks[P[i] + "|fw_te"];
  assert.deepStrictEqual(M(0), {a:[3, "2026-10-05", "AB"]}, "a sign-off only on the copy moves across");
  assert.deepStrictEqual(M(1).a.slice(0, 4), [3, "2026-11-01", "CD", "note on clean"], "the later judgement counts; the note is kept");
  assert.deepStrictEqual(M(1).a[5], [[2, "2026-10-01", "AB"]], "the earlier one is its history");
  assert.deepStrictEqual(Object.keys(M(2)).sort(), ["a", "b", "c", "f"]);
  assert.deepStrictEqual(M(3).a.slice(0, 3), [3, "2026-11-02", "AB"]);
  assert.deepStrictEqual(M(3).a[5], [[3, "2026-09-01", "AB"], [2, "2026-08-01", "GH"]]);
  assert.deepStrictEqual(r.marks[P[4] + "|fw_tm"], {m_a:[3, "2026-10-01", "AB"], m_b:[1, "2026-10-01", "AB"]}, "the Maths framework untouched");
  t.close();
});

test("Restore puts a backup back exactly", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(SETUP);
  const was = fwJson(t);
  t.ev(`(function(){ window.__dl = []; downloadBlob = function(n, b){ window.__dl.push(b); }; openFwDups(); document.getElementById("fwDupGo").click(); })()`);
  await L.until(() => t.ev("window.__dl.length === 1"), 20000);
  t.ev(`(function(){ const rd = new FileReader(); rd.onload = function(){ window.__bk = rd.result; }; rd.readAsText(window.__dl[0]); })()`);
  await L.until(() => t.ev("!!window.__bk"), 10000);
  assert.notStrictEqual(fwJson(t), was);
  t.ev(`(function(){ closeModal(true); fwDupRestore(window.__bk); Array.prototype.filter.call(document.querySelectorAll("#modalFoot button"), function(b){ return b.textContent === "Restore"; })[0].click(); })()`);
  const norm = (j) => { const o = JSON.parse(j.replace(/,"desc":""/g, "")); o.f.sort((a, b) => a.id < b.id ? -1 : 1); o.m.sort((a, b) => a.id < b.id ? -1 : 1); return o; };
  const A = norm(fwJson(t)), W = norm(was);
  assert.deepStrictEqual(A, W);
  t.close();
});

test("Importing the framework again doesn't add the copies back; a new framework's copies come in once", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(SETUP);
  t.ev(`(function(){ window.__dl = []; downloadBlob = function(n, b){ window.__dl.push(b); }; openFwDups(); document.getElementById("fwDupGo").click(); closeModal(true); })()`);
  const r = JSON.parse(t.ev(`(function(){
    const again = fwMerge({name:"Test English", kind:"levels", file:"efl-data", noRetire:true, issues:[], levels:[
      {name:"FLS 8", statements:[{strand:"Reading", ref:"", text:"Reading - Retell a familiar story"}, {strand:"Wrting", ref:"", text:"Write my name"}, {strand:"Writing", ref:"", text:"Write a list"}]},
      {name:"FLS Level 8", statements:[{strand:"Writing", ref:"", text:"Use a full stop"}]}]});
    fwMerge({name:"Fresh English", kind:"levels", file:"efl-data", noRetire:true, issues:[], levels:[{name:"FLS 3", statements:[
      {strand:"Reading", ref:"", text:"Reading - Point to pictures"}, {strand:"Reading", ref:"", text:"Point to pictures"}, {strand:"Reading", ref:"", text:"Turn pages"}]}]});
    const f = fwById("fw_te"), n = frameworks().filter(function(x){ return x.name === "Fresh English"; })[0];
    return JSON.stringify({again:again, levels:f.levels.map(function(L){ return L.name + ":" + L.statements.length; }), fresh:n.levels[0].statements.map(function(s){ return s.text; })}); })()`));
  assert.deepStrictEqual(r.again, {added:1, kept:3, retired:0}, "only the new statement is added");
  assert.deepStrictEqual(r.levels, ["FLS 8:7", "FLS 9:1"], "no level made under the old label");
  assert.deepStrictEqual(r.fresh, ["Point to pictures", "Turn pages"]);
  t.close();
});

test("EfL sign-offs on a copy land on the statement kept", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  t.ev(SETUP);
  t.ev(`(function(){ window.__dl = []; downloadBlob = function(n, b){ window.__dl.push(b); }; openFwDups(); document.getElementById("fwDupGo").click(); closeModal(true); })()`);
  const p = JSON.parse(t.ev(`JSON.stringify((function(){ const cnt = {}; state.pupils.forEach(function(x){ cnt[x.name] = (cnt[x.name] || 0) + 1; }); const p = state.pupils.filter(function(x){ return cnt[x.name] === 1 && String(x.name).split(' ').length === 2; })[3]; const parts = String(p.name).split(" "); return {id:p.id, first:parts[0], last:parts.slice(1).join(" ")}; })())`));
  const csv = ["Assessment Transaction ID,Assessment Framework,Assessment Date,Learner First Name,Learner Last Name,Framework Path,Framework Item,Aspect1 Name,Aspect1 Value Name,Educator First Name,Educator Last Name",
    `1,Test English,2026-11-20 10:00:00,${p.first},${p.last},Test English > FLS 8 > Reading,Reading - Retell a familiar story,EDS,Secure,Ann,Teacher`,
    `2,Test English,2026-11-20 10:01:00,${p.first},${p.last},Test English > FLS Level 8 > Writing,Use a full stop,EDS,Developing,Ann,Teacher`].join("\n");
  t.w.__csv = csv;
  t.ev(`(function(){ openEflDataImport(); eflLoad([eflRowsFromLog(window.__csv, "log.csv")]); })()`);
  await L.until(() => t.ev("!!(eflImp && document.getElementById('eflGo') && !document.getElementById('eflGo').disabled)"), 20000);
  t.ev(`eflCommit(); closeModal(true);`);
  const r = JSON.parse(t.ev(`(function(){ const f = fwById("fw_te"), row = state.fwMarks.filter(function(x){ return x.fwId === "fw_te" && x.pupilId === ${JSON.stringify(p.id)}; })[0];
    return JSON.stringify({n:f.levels.reduce(function(a, L){ return a + L.statements.length; }, 0), lv:f.levels.length, marks:row ? Object.keys(row.marks).sort() : [], a:row && row.marks.a ? row.marks.a[0] : null}); })()`));
  assert.deepStrictEqual(r, {n:7, lv:2, marks:["a", "f"], a:3}, JSON.stringify(r));
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const tc of tests){
    const t0 = Date.now();
    try { await tc.fn(); pass++; console.log("PASS  " + tc.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + tc.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 10).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
