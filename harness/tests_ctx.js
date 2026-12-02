/* V42.7: attendance, RPI and case studies (SLT only). Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_ctx.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
/* three made-up pupils with unique names, and a UPN on the third */
const pick = (t) => JSON.parse(t.ev(`(function(){ const cnt = {}; state.pupils.forEach(function(x){ cnt[x.name] = (cnt[x.name] || 0) + 1; });
  const ps = state.pupils.filter(function(x){ return cnt[x.name] === 1 && String(x.name).split(" ").length === 2; }).slice(0, 3);
  ps[2].upn = "Z999999999999"; markDirty();
  return JSON.stringify(ps.map(function(p){ const s = p.name.split(" "); return {id:p.id, name:p.name, first:s[0], last:s[1]}; })); })()`));
/* run a workbook through Import attendance and RPIs; returns the preview text */
const importBook = async (t, sheets) => {
  t.ev(`(function(){ openCtxImport(); const S = ${JSON.stringify(sheets)};
    withXlsx(function(){ const wb = XLSX.utils.book_new();
      Object.keys(S).forEach(function(n){ const ws = XLSX.utils.aoa_to_sheet(S[n]);
        if(n === "Attendance"){ for(let r = 1; r < S[n].length; r++){ const c = ws[XLSX.utils.encode_cell({r:r, c:4})]; if(c && typeof c.v === "number" && c.v <= 1) c.z = "0.0%"; } }
        XLSX.utils.book_append_sheet(wb, ws, n); });
      ctxRead(new File([XLSX.write(wb, {bookType:"xlsx", type:"array"})], "attendance.xlsx")); }); })()`);
  await L.until(() => t.ev("!!(document.getElementById('ctxPreview') && document.getElementById('ctxPreview').textContent)"), 20000);
  return t.ev("document.getElementById('ctxPreview').textContent");
};
const ctxOf = (t, pid) => JSON.parse(t.ev(`JSON.stringify((state.pctx || []).filter(function(r){ return r.pupilId === ${JSON.stringify(pid)}; }).map(function(r){ return [r.kind, r.year, r.period, r.num, r.data || null]; }).sort())`));

test("Import: names either way round, UPN, fractions and sessions, problems listed, a pupil picked by hand; saved to PupilContext and back after reopening", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const P = pick(t);
  const sheets = {
    "Attendance": [["Pupil name", "UPN", "School year", "Period", "Attendance %", "Possible sessions", "Sessions attended", "Authorised absence", "Unauthorised absence"],
      ["Example Pupil", "", "2026-27", "Aut1", 0.9, "", "", "", ""],
      [P[0].name, "", "2026-27", "Aut1", 0.885, 70, "", "", ""],
      [P[1].last + ", " + P[1].first, "", "2026/2027", "Autumn 1", 0.96, "", "", "", ""],
      ["Someone Else", "Z999999999999", "26-27", "HT1", "", 70, 63, 4, 3],
      ["Nobody Known", "", "2026-27", "Aut1", 0.7, "", "", "", ""],
      [P[0].name, "", "2026-27", "Half term 9", 0.9, "", "", "", ""],
      [P[0].name, "", "last year", "Aut1", 0.9, "", "", "", ""]],
    "RPI": [["Pupil name", "UPN", "School year", "Term", "Number of RPIs"],
      [P[0].name, "", "2025-26", "Autumn", 4], [P[0].name, "", "2026-27", "Autumn term", 2], [P[1].name, "", "2026-27", "Spring", 1.5]]};
  const pv = await importBook(t, sheets);
  assert.ok(/Attendance figures: 3 new, 0 changed, 0 already the same/.test(pv), pv);
  assert.ok(/RPI figures: 2 new/.test(pv), pv);
  assert.ok(/1 example row skipped/.test(pv), pv);
  assert.ok(/3 rows left out/.test(pv) && /Half term 9/.test(pv) && /last year/.test(pv) && /isn’t a whole number/.test(pv), pv);
  assert.ok(/3 of 4 pupils matched/.test(pv), pv);
  /* the unknown name is put to a pupil by hand */
  t.ev(`(function(){ const s = document.querySelector('[data-ctxwho]'); s.value = ${JSON.stringify(P[1].id)}; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  assert.ok(/Attendance figures: 3 new, 1 changed/.test(t.ev("document.getElementById('ctxPreview').textContent")) || /Attendance figures: 4 new/.test(t.ev("document.getElementById('ctxPreview').textContent")));
  t.ev(`document.getElementById("ctxGo").click();`);
  assert.ok(await saveAll(t));
  t.close();
  assert.ok(site.sp.lists.PupilContext.length >= 5, "in the PupilContext list");
  const one = site.sp.lists.PupilContext.find((x) => x.CtxKind === "rpi" && x.PupilId === P[0].id && x.AcademicYear === "2025-26");
  assert.strictEqual(one.CtxKey, "rpi~" + P[0].id + "~2025-26~Autumn"); assert.strictEqual(one.CtxNum, 4); assert.strictEqual(one.PupilName, P[0].name);
  t = await E.openSlt(site.sp);
  assert.deepStrictEqual(ctxOf(t, P[0].id), [["att", "2026-27", "Aut1", 88.5, {possible:70}], ["rpi", "2025-26", "Autumn", 4, null], ["rpi", "2026-27", "Autumn", 2, null]]);
  assert.deepStrictEqual(ctxOf(t, P[2].id), [["att", "2026-27", "Aut1", 90, {possible:70, present:63, auth:4, unauth:3}]], "matched by UPN; % from sessions");
  const p1 = ctxOf(t, P[1].id);
  assert.strictEqual(p1.length, 1, "Nobody Known's 70% went to the pupil picked, replacing nothing else wrongly: " + JSON.stringify(p1));
  assert.strictEqual(p1[0][2], "Aut1");
  t.close();
});

test("Importing again updates the same pupil, year and period, and says so", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const P = pick(t);
  const S = (v) => ({"RPI": [["Pupil name", "School year", "Term", "Number of RPIs"], [P[0].name, "2026-27", "Autumn", v], [P[1].name, "2026-27", "Autumn", 0]]});
  await importBook(t, S(3)); t.ev(`document.getElementById("ctxGo").click();`);
  const pv = await importBook(t, S(5));
  assert.ok(/RPI figures: 0 new, 1 changed, 1 already the same/.test(pv), pv);
  t.ev(`document.getElementById("ctxGo").click();`);
  assert.deepStrictEqual(ctxOf(t, P[0].id), [["rpi", "2026-27", "Autumn", 5, null]]);
  assert.deepStrictEqual(ctxOf(t, P[1].id), [["rpi", "2026-27", "Autumn", 0, null]], "0 is a real figure");
  t.close();
});

test("Pupil page: attendance by year (from half-terms by sessions), RPIs with change on last year, case study sections and updates; summary on Pupils", async () => {
  const site = await E.seededSite();
  let t = await E.openSlt(site.sp);
  const P = pick(t);
  t.ev(`(function(){ const id = ${JSON.stringify(P[0].id)};
    pctxSet(id, "att", "2026-27", "Aut1", 80, {possible:60, present:48}); pctxSet(id, "att", "2026-27", "Aut2", 100, {possible:40, present:40});
    pctxSet(id, "att", "2025-26", "Year", 91.2, null);
    pctxSet(id, "rpi", "2025-26", "Autumn", 6, null); pctxSet(id, "rpi", "2026-27", "Autumn", 2, null); markDirty(); })()`);
  const html = t.ev(`(function(){ switchTab("pupil"); const sel = document.getElementById("profilePupil"); sel.value = ${JSON.stringify(P[0].id)}; renderProfile(); return document.getElementById("profilePupil").value === ${JSON.stringify(P[0].id)} ? document.getElementById("profileBody").innerHTML : "WRONG PUPIL " + document.getElementById("profilePupil").value; })()`);
  assert.ok(/<strong>88%<\/strong> <span class="muted small">from 2 half-terms<\/span>/.test(html), "80% of 60 and 100% of 40 sessions is 88%, not 90%: " + (html.match(/Year so far[\s\S]{0,900}/) || [""])[0]);
  assert.ok(/t-concern">80%/.test(html) && /t-secure">100%/.test(html) && /t-watch">91.2%/.test(html), "bands");
  assert.ok(/2 <span class="small ctxup" title="Same term last year: 6">▼<\/span>/.test(html), "fewer RPIs than the same term last year");
  /* case study: type into a section, add an update, remove nothing */
  t.ev(`(function(){ const ta = document.querySelector('[data-case-sec="start|' + ${JSON.stringify(P[0].id)} + '"]'); ta.value = "Joined in Year 7 after a managed move."; ta.dispatchEvent(new Event("input", {bubbles:true}));
    document.getElementById("caseNoteDate").value = "2026-11-20"; document.getElementById("caseNoteText").value = "Reintegration plan agreed with family.";
    document.querySelector('[data-case-add]').click(); })()`);
  assert.ok(await saveAll(t));
  t.close();
  t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){ const id = ${JSON.stringify(P[0].id)}; const c = pctxCase(id), n = pctxNotes(id);
    return JSON.stringify({s:c.data.s.start, by:c.data.by, n:n.map(function(x){ return [x.data.d, x.data.t, x.data.by]; })}); })()`));
  assert.deepStrictEqual(r, {s:"Joined in Year 7 after a managed move.", by:"SLT tester", n:[["2026-11-20", "Reintegration plan agreed with family.", "SLT tester"]]});
  const sum = t.ev(`(function(){ switchTab("pupils"); renderPupils(); return document.getElementById("ctxSummary").textContent; })()`);
  assert.ok(sum.indexOf(P[0].name) >= 0 && /88%/.test(sum), sum.slice(0, 300));
  t.ev(`(function(){ const s = document.getElementById("ctxShow"); s.value = "pa"; s.dispatchEvent(new Event("change", {bubbles:true})); })()`);
  const rows = t.ev(`document.querySelectorAll("#ctxSummary tbody tr").length`);
  assert.strictEqual(rows, 1, "below 90% this year: just this pupil");
  t.close();
});

test("Staff entry never asks for PupilContext, and has none of it", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const P = pick(t);
  t.ev(`(function(){ pctxSet(${JSON.stringify(P[0].id)}, "rpi", "2026-27", "Autumn", 3, null); markDirty(); })()`);
  assert.ok(await saveAll(t));
  t.close();
  const seen = [], orig = site.sp.request.bind(site.sp);
  site.sp.request = function(c){ seen.push(String(c.uri || "")); return orig(c); };
  const s = await E.openStaff(site.sp, "st_101");
  await L.settle(200);
  site.sp.request = orig;
  assert.ok(seen.length > 0);
  assert.strictEqual(seen.filter((u) => /PupilContext/i.test(u)).length, 0, "no request touches the list");
  assert.strictEqual(s.ev("(state.pctx || []).length"), 0);
  assert.strictEqual(s.ev("typeof profileContextHtml === 'function' ? profileContextHtml(state.pupils[0] || {id:'x'}) : ''"), "");
  s.close();
});

test("A site without the list (or a flow that blocks it) opens and saves everything else, and says why figures won't save", async () => {
  const site = await E.seededSite();
  delete site.sp.lists.PupilContext;
  const t = await E.openSlt(site.sp);
  assert.strictEqual(t.ev("!!spOptMissing.PupilContext"), true);
  const note = t.ev(`(function(){ switchTab("pupils"); renderPupils(); return document.getElementById("ctxSummary").textContent; })()`);
  assert.ok(/Not saved to SharePoint yet/.test(note), note.slice(0, 200));
  t.ev(`(function(){ state.pupils[0].group = "Changed"; markDirty(); })()`);
  assert.ok(await saveAll(t));
  assert.ok(!site.sp.lists.PupilContext);
  assert.ok(site.sp.lists.Pupils.some((p) => p.TeachingGroup === "Changed"), "the rest saved");
  t.close();
});

test("Deleting a pupil for good removes their attendance, RPIs, case study, qualification records and sign-offs", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp, {confirm:() => true});
  const pid = t.ev(`(function(){ const p = state.pupils.filter(function(p){ return (state.fwMarks || []).some(function(r){ return r.pupilId === p.id; }); })[0];
    pctxSet(p.id, "rpi", "2026-27", "Autumn", 1, null); state.pctx.push({id:uid("cx"), pupilId:p.id, kind:"cnote", year:"2026-27", period:"", num:null, data:{d:"2026-11-01", t:"x"}});
    state.qualResults.push({id:uid("qr"), pupilId:p.id, qualId:"q1", dataPointId:state.settings.dataPoints[0].id, status:"started", units:[]}); markDirty(); return p.id; })()`);
  assert.ok(await saveAll(t));
  t.ev(`(function(){ switchTab("pupils"); renderPupils(); const b = document.querySelector('[data-del-pupil="' + ${JSON.stringify(pid)} + '"]'); if(b) b.click(); else { const p = byId(state.pupils, ${JSON.stringify(pid)}); state.pupils = state.pupils.filter(function(x){ return x !== p; }); state.leavers = (state.leavers || []).concat([p]); renderAll(); document.querySelector('[data-del-leaver="' + ${JSON.stringify(pid)} + '"]').click(); } })()`);
  const left = JSON.parse(t.ev(`JSON.stringify({c:(state.pctx || []).filter(function(r){ return r.pupilId === ${JSON.stringify(pid)}; }).length, q:state.qualResults.filter(function(r){ return r.pupilId === ${JSON.stringify(pid)}; }).length, f:state.fwMarks.filter(function(r){ return r.pupilId === ${JSON.stringify(pid)}; }).length})`));
  assert.deepStrictEqual(left, {c:0, q:0, f:0});
  assert.ok(await saveAll(t));
  assert.strictEqual(site.sp.lists.PupilContext.filter((x) => x.PupilId === pid).length, 0, "gone from SharePoint too");
  assert.strictEqual(site.sp.lists.StatementMarks.filter((x) => x.PupilId === pid && x.MarksJson && x.MarksJson !== "{}").length, 0);
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const tc of tests){
    const t0 = Date.now();
    try { await tc.fn(); pass++; console.log("PASS  " + tc.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + tc.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 12).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
