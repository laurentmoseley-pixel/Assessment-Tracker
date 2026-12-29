/* V42.19: GCSE on Progress → Qualifications, the GCSE report, and its Excel. Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_qualsgcse.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const only = process.argv[2] || "";
const SU = (n) => "su_" + n.toLowerCase().replace(/[^a-z]+/g, "").slice(0, 12);

/* worked out here, separately from the page: who is on GCSE in a subject at a drop and how each stands.
   The status comes from gcseJudge (what every Progress page uses); the rest is counted here. */
const WANT = `function(sid, dpid, year, group){
  const su = byId(state.subjects, sid), d = byId(state.settings.dataPoints, dpid), ay = acYearOf(d.date), idx = curIndex();
  const out = {on:[], qual:[], by:{}, exams:0, graded:0, g4:0};
  state.pupils.forEach(function(p){
    if(yearAt(p, ay) > 11) return;   /* GCSE figures stop at Year 11 */
    if(year && String(p.year) !== String(year)) return;
    if(group && p.group !== group) return;
    if(isHidden("ps:" + p.id + "|" + sid) || !takesSubject(p, su, ay) || !usesGcse(p, ay, sid)) return;
    if(qualForSubject(p.id, sid, dpid)){ out.qual.push(p.id); return; }
    out.on.push(p.id);
    let act = null;
    orderedDataPoints().forEach(function(x){ if(String(x.date) <= String(d.date)){ const a = curGet(idx, p.id, sid, x.id, "actual"); if(a) act = a; } });
    const g = gcseJudge(p.id, sid, idx, d.date);
    const stale = g.pred && acYearOf(g.predDp.date) !== ay;
    const k = act ? "Exam result in" : !g.pred ? "No grade yet" : stale ? "No grade this year"
      : ({ahead:"Ahead", ontrack:"On track", behind:"Behind", well:"Well behind"})[g.status] || "No target or baseline";
    out.by[k] = (out.by[k] || 0) + 1;
    if(act) out.exams++;
    const v = gcseValue(act ? act.value : (g.pred && !stale ? g.pred.value : ""));
    if(v != null){ out.graded++; if(v >= 4) out.g4++; }
  });
  return out;
}`;
const ROW = `function(sid){
  const b = document.querySelector('#qualTable [data-gq-go="' + sid + '"]'); if(!b) return null;
  const tr = b.closest("tr");
  return {pupils:+tr.cells[1].textContent, words:tr.cells[2].querySelector(".muted").textContent, exams:+tr.cells[3].textContent, grades:tr.cells[4].textContent, sub:tr.cells[0].textContent};
}`;

test("GCSE subjects sit in By qualification, with the pupils of the GCSE grid and an independent count", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const want = ${WANT}, row = ${ROW};
    switchTab("quals");
    const dpid = fieldVal("qlDrop");
    const subs = Array.prototype.map.call(document.querySelectorAll("#qualTable [data-gq-go]"), function(b){ return b.getAttribute("data-gq-go"); });
    const bad = [];
    subs.forEach(function(sid){
      const w = want(sid, dpid), got = row(sid);
      const words = Object.keys(w.by).sort().map(function(k){ return k + " " + w.by[k]; }).join(", ");
      const gw = got.words.split(", ").sort().join(", ");
      if(got.pupils !== w.on.length || gw !== words || got.exams !== w.exams) bad.push([sid, got, w.on.length, words]);
      if(w.qual.length && got.sub.indexOf(w.qual.length + " on a course instead") < 0) bad.push([sid, "course count", got.sub, w.qual.length]);
    });
    const rep = Array.prototype.map.call(document.querySelectorAll("#gcseReport tbody tr a[data-goto-pupil]"), function(a){ return a.getAttribute("data-goto-pupil"); });
    /* the same pupils as the GCSE grid on Enter data, same drop, up to Year 11 */
    switchTab("qualentry"); renderQualEntry();
    document.getElementById("qeDrop").value = dpid; renderQualEntry();
    document.getElementById("qeQual").value = "gcse:*"; renderQualEntry();
    const grid = Array.prototype.map.call(Array.prototype.filter.call(document.querySelectorAll("#qeTable table.cegrid tbody tr"), function(tr){ return !(+tr.cells[1].textContent > 11); }), function(tr){ return tr.cells[0].textContent; });
    const repNames = rep.map(function(id){ return byId(state.pupils, id).name; });
    return JSON.stringify({subs:subs.length, bad:bad, rep:rep.length, grid:grid.length, same:grid.slice().sort().join("|") === repNames.slice().sort().join("|"),
      english:subs.indexOf("${SU("English")}") >= 0, pshe:subs.indexOf("${SU("PSHE")}") >= 0});
  })()`));
  assert.ok(r.subs >= 3 && r.english, "GCSE subjects listed: " + r.subs);
  assert.ok(!r.pshe, "PSHE isn't a GCSE subject");
  assert.deepStrictEqual(r.bad, [], "every GCSE row agrees with the independent count");
  assert.ok(r.rep > 10, "the report has a row per pupil: " + r.rep);
  assert.ok(r.same, "the report's pupils are the GCSE grid's (" + r.rep + " and " + r.grid + ")");
  t.close();
});

test("An exam result counts as achieved and in 4+; a target behind shows Behind; tiles move with them", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const want = ${WANT}, row = ${ROW}, sid = "${SU("English")}";
    switchTab("quals");
    const dpid = fieldVal("qlDrop"), d = byId(state.settings.dataPoints, dpid);
    const tiles = function(){ const o = {}; document.querySelectorAll("#qualsBody .kpi").forEach(function(k){ o[k.querySelector(".kpil").textContent] = k.querySelector(".kpin").textContent + " | " + k.querySelector(".kpisub").textContent; }); return o; };
    const t0 = tiles(), r0 = row(sid);
    /* pupil A: an exam result of 3 at this drop; pupil B: judged against the target, one below it */
    const w0 = want(sid, dpid);
    const a = w0.on[0], b = w0.on[1];
    setCurResult(a, sid, dpid, "actual", "3");
    /* the whole-grade rule against the target: predicted end-of-Year-11 grades (V42.20 default: working-at) */
    state.settings.cur = Object.assign({}, state.settings.cur, {ks4Judge:"target", ks4Grades:"predicted"}); calcRev++;
    const gb = gcseJudge(b, sid, curIndex(), d.date);
    setCurResult(b, sid, "", "target", String(Math.min(9, gcseValue(gb.pred.value) + 1)));
    renderQuals();
    const r1 = row(sid), w1 = want(sid, dpid), t1 = tiles();
    const cell = function(pid){ const a = document.querySelector('#gcseReport a[data-goto-pupil="' + pid + '"]'); const tr = a.closest("tr");
      const i = Array.prototype.findIndex.call(document.querySelectorAll("#gcseReport thead th"), function(th){ return th.textContent === "English"; });
      return {text:tr.cells[i].textContent, html:tr.cells[i].innerHTML}; };
    return JSON.stringify({r0:r0, r1:r1, w1:{exams:w1.exams, by:w1.by, graded:w1.graded, g4:w1.g4}, t0:t0, t1:t1, ca:cell(a), cb:cell(b)});
  })()`));
  assert.strictEqual(r.r1.exams, r.r0.exams + 1, "the exam result counts as achieved");
  assert.ok(/Exam result in 1/.test(r.r1.words), r.r1.words);
  assert.ok(/Exam: 3 ×1/.test(r.r1.grades), "the exam grade is listed: " + r.r1.grades);
  assert.ok(/^3★/.test(r.ca.text) && /exam result 3/.test(r.ca.text), "the report shows the exam result: " + r.ca.text);
  assert.ok(/Behind/.test(r.cb.text) && /against the target/.test(r.cb.text) && /t-watch/.test(r.cb.html), "one below the target is Behind: " + r.cb.text);
  assert.ok(/T \d/.test(r.cb.text), "the target is shown");
  const pc = (s) => parseInt(s, 10);
  assert.ok(r.t1["GCSE grade 4+"] && r.t1["GCSE on track"], "GCSE tiles are there: " + JSON.stringify(r.t1));
  assert.ok(r.t0["Working towards"] && r.t1["Working towards"] === r.t0["Working towards"], "the qualification tiles are as they were");
  assert.ok(pc(r.t1["GCSE grade 4+"]) <= pc(r.t0["GCSE grade 4+"]), "a 3 at the exam can't raise 4+");
  t.close();
});

test("A pupil on BTEC Science shows the BTEC in the report and isn't counted in GCSE Science", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const want = ${WANT}, row = ${ROW}, sid = "${SU("Science")}";
    switchTab("quals");
    const dpid = fieldVal("qlDrop"), w = want(sid, dpid);
    const pid = w.qual[0], q = qualForSubject(pid, sid, dpid);
    const a = document.querySelector('#gcseReport a[data-goto-pupil="' + pid + '"]'), tr = a.closest("tr");
    const i = Array.prototype.findIndex.call(document.querySelectorAll("#gcseReport thead th"), function(th){ return th.textContent === "Science"; });
    const other = tr.cells[tr.cells.length - 1].textContent;
    return JSON.stringify({n:w.qual.length, row:row(sid), on:w.on.length, cell:tr.cells[i].textContent, short:qualShort(q.q), grade:q.rec.grade || QUAL_STATUS_BY[q.rec.status].label, title:q.q.name, other:other});
  })()`));
  assert.ok(r.n >= 2, "some pupils are on BTEC Science: " + r.n);
  assert.strictEqual(r.row.pupils, r.on, "GCSE Science counts only the GCSE pupils");
  assert.ok(r.cell.indexOf(r.grade) === 0 && r.cell.indexOf(r.short) > 0, "the Science cell shows the BTEC: " + r.cell);
  assert.ok(r.other.indexOf(r.title) < 0, "and it isn't repeated under Other qualifications");
  t.close();
});

test("Type and Find: GCSE only, BTEC only, and Find maths", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("quals");
    const names = function(){ return Array.prototype.map.call(document.getElementById("qualTable").querySelectorAll("tbody tr td:first-child strong"), function(s){ return s.textContent; }); };
    const all = names(), opts = Array.prototype.map.call(document.getElementById("qlType").options, function(o){ return o.value; });
    document.getElementById("qlType").value = "gcse"; renderQuals(); const gcse = names(), rep1 = !!document.getElementById("gcseReport");
    document.getElementById("qlType").value = "btec"; renderQuals(); const btec = names(), rep2 = !!document.getElementById("gcseReport");
    document.getElementById("qlType").value = ""; document.getElementById("qlFind").value = "maths"; renderQuals(); const maths = names();
    const count = document.querySelector("#qualTable .panelhead .muted.small") ? document.querySelector("#qualTable .panelhead .muted.small").textContent : "";
    return JSON.stringify({all:all, opts:opts, gcse:gcse, btec:btec, maths:maths, rep1:rep1, rep2:rep2, count:count});
  })()`));
  assert.ok(r.opts.indexOf("gcse") >= 0, "GCSE is a type");
  assert.ok(r.gcse.length > 0 && r.gcse.every((n) => /^GCSE /.test(n)), "GCSE only: " + r.gcse.join(", "));
  assert.ok(r.btec.length > 0 && r.btec.every((n) => /BTEC/.test(n)), "BTEC only: " + r.btec.join(", "));
  assert.deepStrictEqual(r.maths, ["GCSE Maths"]);
  assert.ok(new RegExp("^1 of " + r.all.length + "$").test(r.count), "shows 1 of " + r.all.length + ": " + r.count);
  assert.ok(r.rep1 && !r.rep2, "the GCSE report shows for GCSE and all types, not for BTEC");
  t.close();
});

test("Year and teaching group narrow everything; Update opens GCSE entry for that subject, drop, year and group", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    const want = ${WANT}, row = ${ROW}, sid = "${SU("Maths")}";
    switchTab("quals");
    const dps = shownDrops(), dpid = dps[dps.length - 2].id;
    document.getElementById("qlDrop").value = dpid; document.getElementById("qlYear").value = "10"; renderQuals();
    document.getElementById("qlGroup").value = "10A"; renderQuals();
    const w = want(sid, dpid, "10", "10A"), got = row(sid);
    const rep = Array.prototype.map.call(document.querySelectorAll("#gcseReport tbody tr a[data-goto-pupil]"), function(a){ const p = byId(state.pupils, a.getAttribute("data-goto-pupil")); return p.year + p.group; });
    const lv = document.querySelector("#qualLeave h2").textContent;
    const lvRows = Array.prototype.map.call(document.querySelectorAll("#qualLeave tbody tr a[data-goto-pupil]"), function(a){ return byId(state.pupils, a.getAttribute("data-goto-pupil")).group; });
    const gc = document.querySelectorAll("#qualLeave .qchip").length;
    document.querySelector('#qualTable [data-gq-go="' + sid + '"]').click();
    return JSON.stringify({w:w.on.length, got:got.pupils, rep:rep, lv:lv, lvRows:lvRows, gc:gc, tab:activeTab, q:fieldVal("qeQual"), d:fieldVal("qeDrop"), dpid:dpid, y:fieldVal("qeYear"), g:fieldVal("qeGroup"),
      boxes:document.querySelectorAll('#qeTable .lvlin[data-ctx="predicted|' + dpid + '"]').length});
  })()`));
  assert.strictEqual(r.got, r.w, "GCSE Maths for 10A only");
  assert.ok(r.rep.length > 0 && r.rep.every((x) => x === "1010A"), "the report is 10A only: " + r.rep.join(","));
  assert.ok(/Year 10/.test(r.lv) && r.lvRows.length && r.lvRows.every((g) => g === "10A"), "leave-with is Year 10, 10A: " + r.lv);
  assert.ok(r.gc > 0, "with GCSE chips");
  assert.strictEqual(r.tab, "qualentry"); assert.strictEqual(r.q, "gcse:" + SU("Maths")); assert.strictEqual(r.d, r.dpid);
  assert.strictEqual(r.y, "10"); assert.strictEqual(r.g, "10A");
  assert.ok(r.boxes > 0, "grade boxes for that drop");
  t.close();
});

test("From the GCSE grid: See the report keeps drop, year and group; Excel has GCSE grid, by subject, detail and Qualifications", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const r = JSON.parse(t.ev(`(function(){
    switchTab("qualentry"); renderQualEntry();
    const dps = shownDrops(), dpid = dps[dps.length - 2].id;
    document.getElementById("qeDrop").value = dpid; renderQualEntry();
    document.getElementById("qeQual").value = "gcse:*"; document.getElementById("qeYear").value = "11"; renderQualEntry();
    const btns = Array.prototype.map.call(document.querySelectorAll("#qeTable [data-act]"), function(b){ return b.getAttribute("data-act"); });
    window.__dl = null; const keep = downloadBlob; downloadBlob = function(n, b){ window.__dl = {n:n, b:b}; };
    try { document.querySelector('#qeTable [data-act="ge-xlsx"]').click(); } finally { downloadBlob = keep; }
    document.querySelector('#qeTable [data-act="ge-report"]').click();
    const rep = Array.prototype.map.call(document.querySelectorAll("#gcseReport tbody tr a[data-goto-pupil]"), function(a){ return byId(state.pupils, a.getAttribute("data-goto-pupil")).year; });
    return JSON.stringify({btns:btns, tab:activeTab, d:fieldVal("qlDrop"), dpid:dpid, y:fieldVal("qlYear"), rep:rep, name:window.__dl ? window.__dl.n : ""});
  })()`));
  assert.ok(r.btns.indexOf("ge-report") >= 0 && r.btns.indexOf("ge-xlsx") >= 0, "See the report and Excel on the grid: " + r.btns.join(","));
  assert.strictEqual(r.tab, "quals"); assert.strictEqual(r.d, r.dpid); assert.strictEqual(r.y, "11");
  assert.ok(r.rep.length > 0 && r.rep.every((y) => String(y) === "11"), "the report is Year 11");
  assert.ok(/Year_11\.xlsx$/.test(r.name), r.name);
  t.ev(`(function(){ const rd = new FileReader(); rd.onload = function(){ const wb = XLSX.read(new Uint8Array(rd.result), {type:"array"}); const o = {names:wb.SheetNames};
    wb.SheetNames.forEach(function(n){ o[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], {header:1}); }); window.__wb = JSON.stringify(o); }; rd.readAsArrayBuffer(window.__dl.b); })()`);
  await L.until(() => t.ev("!!window.__wb"), 20000);
  const wb = JSON.parse(t.ev("window.__wb"));
  assert.deepStrictEqual(wb.names, ["GCSE grid", "GCSE by subject", "GCSE detail", "Qualifications"]);
  const grid = wb["GCSE grid"], h = grid[0];
  assert.deepStrictEqual(h.slice(0, 3), ["Pupil", "Year", "Group"]);
  assert.ok(h.indexOf("English") > 2 && h.indexOf("English and maths 4+") > 0 && h[h.length - 1] === "Other qualifications", h.join(","));
  assert.strictEqual(grid.length - 1, r.rep.length, "a row per pupil in the report");
  assert.ok(grid.slice(1).every((x) => x[1] === 11), "Year 11 only");
  /* the sheet agrees with the page, pupil by pupil, for English */
  const chk = JSON.parse(t.ev(`(function(){
    const d = byId(state.settings.dataPoints, fieldVal("qlDrop")), G = gcseQualData(d, qlPool()), sid = "${SU("English")}";
    return JSON.stringify(G.rows.map(function(r){ const c = r.cells[sid]; return [r.p.name, c ? (c.qual ? "Q" : c.value) : "", r.g4]; }));
  })()`));
  const ie = h.indexOf("English"), i4 = h.indexOf("Grade 4+");
  chk.forEach((x) => {
    const row = grid.find((g) => g[0] === x[0]);
    assert.ok(row, "row for " + x[0]);
    if(x[1] !== "Q") assert.strictEqual(String(row[ie] == null ? "" : row[ie]), String(x[1]), x[0] + " English");
    assert.strictEqual(row[i4], x[2], x[0] + " 4+");
  });
  const bs = wb["GCSE by subject"], en = bs.find((x) => x[0] === "GCSE English");
  assert.ok(en && en[1] > 0, "GCSE English in by subject");
  const det = wb["GCSE detail"];
  assert.ok(det[0].indexOf("Exam result") > 0 && det.length > grid.length, "detail has a row per pupil and subject");
  assert.ok(wb.Qualifications[0][0] === "Pupil" && wb.Qualifications.slice(1).every((x) => x[1] === 11), "qualifications for Year 11 only");
  t.close();
});

test("Staff entry: the GCSE grid has no report or Excel buttons, and nothing else changes", async () => {
  const site = await E.seededSite();
  const s = await E.openStaff(site.sp, "st_107");
  const r = JSON.parse(s.ev(`(function(){
    switchTab("qualentry"); renderQualEntry();
    staffGo({s:"${SU("Geography")}", d:"dp_2026_1", y:"", g:"10A", k:"predicted"});
    return JSON.stringify({q:fieldVal("qeQual"), rep:document.querySelectorAll('#qeTable [data-act="ge-report"], #qeTable [data-act="ge-xlsx"]').length,
      fill:document.querySelectorAll('#qeTable [data-act="ge-fill-prev"]').length, fmt:DATA_FORMAT});
  })()`));
  assert.strictEqual(r.q, "gcse:" + SU("Geography"));
  assert.strictEqual(r.rep, 0, "no report buttons for staff");
  assert.strictEqual(r.fill, 1, "the fill button is still there");
  assert.strictEqual(r.fmt, 1, "data format unchanged");
  s.close();
});

(async () => {
  let fails = 0;
  for(const tc of tests){
    if(only && tc.name.indexOf(only) < 0) continue;
    try { await tc.fn(); console.log("ok   " + tc.name); }
    catch(e){ fails++; console.log("FAIL " + tc.name + "\n     " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join("\n     ") : e)); }
  }
  console.log(fails ? fails + " failed" : "all passed");
  process.exit(fails ? 1 : 0);
})();
