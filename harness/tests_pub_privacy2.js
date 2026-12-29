/* Looking after pupils' information, a second look: care markers in files from earlier versions, names in anything
   shared, everything held on a pupil, and the flow's address check. Made-up pupils only.
   Run: TRACKER_DIR=../out/next node tests_pub_privacy2.js [part of a test's name] */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert"), fs = require("fs"), path = require("path");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
const J = JSON.stringify;
const saveAll = async (t) => { for(let i = 0; i < 6; i++){ t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } bigSaveOK = true; window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000); await L.settle(30); if(!t.ev("dirty")) return true; } return false; };
const catchDl = (t) => t.ev("window.__dl = []; downloadBlob = function(n, b, k){ window.__dl.push({n:n, b:b}); }");
/* every saved result carries the markers, as V43.17 and earlier wrote them */
const OLD = {y:7, pw:"", m:["sen","cp","lac"], at:"2026-01-05", t:"2026-01-05T09:00", by:"AB"};
const marked = (t) => t.ev(`state.results.concat(state.curResults).forEach(function(r){ r.ctx = ${J(OLD)}; }); calcRev++;`);
const left = (t) => t.ev(`state.results.concat(state.curResults).filter(function(r){ return r.ctx && (r.ctx.m || []).some(function(k){ return !notSensitive(k); }); }).length`);
const inLists = (sp) => ["Results","CurriculumResults"].reduce((n, l) => n + sp.lists[l].filter((x) => /"(cp|lac)"/.test(x.ContextJson || "")).length, 0);

test("Restoring a backup from an earlier version leaves the care markers out of the lists, and keeps everything else", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp);
  marked(t); const text = t.ev("JSON.stringify(state)"), n = t.ev("state.results.length + state.curResults.length"); assert.ok(n > 20 && left(t) === n);
  t.ev(`state.results.concat(state.curResults).forEach(function(r){ r.ctx = null; });`);
  t.w.__file = new t.w.File([text], "backup.json"); t.ev("handleFile(window.__file)");
  for(let i = 0; i < 40 && !/Replace everything/.test(t.logs.join(" ")); i++) await t.settle(250); await t.settle(1000); assert.deepStrictEqual(t.errors, []); assert.ok(/Replace everything/.test(t.logs.join(' ')));
  assert.strictEqual(left(t), 0); assert.strictEqual(t.ev("state.results.length + state.curResults.length"), n);
  assert.deepStrictEqual(JSON.parse(t.ev("JSON.stringify(state.results[0].ctx)")), Object.assign({}, OLD, {m:["sen"]}));
  assert.ok(await saveAll(t)); t.close(); assert.strictEqual(inLists(site.sp), 0); assert.ok(site.sp.lists.Results.some((x) => /"sen"/.test(x.ContextJson || "")));
});
test("Opening a workbook or a set of CSV files from an earlier version leaves them out too, and so does the copy kept for local files", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp); marked(t);
  const n = JSON.parse(t.ev(`(function(){ const c = function(st){ const r = st.results.concat(st.curResults); return [r.length, r.filter(function(x){ return x.ctx && x.ctx.m.indexOf("sen") >= 0; }).length, r.filter(function(x){ return x.ctx && x.ctx.m.some(function(k){ return !notSensitive(k); }); }).length]; };
    return JSON.stringify([c(state), c(readWorkbookBytes(workbookBytes(state)).state), c(readCsvFiles([{name:"a.zip", bytes:csvZipBytes(state)}]).state)]); })()`));
  assert.ok(n[0][2] > 20); n.slice(1).forEach((x) => assert.deepStrictEqual(x, [n[0][0], n[0][0], 0]));
  const st = t.ev("JSON.stringify(Object.assign({}, state, {results:state.results.slice(0, 20), curResults:state.curResults.slice(0, 20), fwMarks:[], frameworks:[]}))"); t.close();
  const x = L.open(E.files().slt, E.flowFor(site.sp), {localStorage:{"assessmentTracker.source":"excel", "assessmentTracker.setupDone":"1"}}); await L.until(() => !x.ev("document.body.classList.contains('loading')"));
  x.w.__raw = st; x.ev(`window.__k = null; localStorage.setItem(LS_KEY, JSON.stringify({state:JSON.parse(window.__raw), dirty:true, touched:new Date().toISOString()})); localInit().then(function(){ window.__k = localMirror.state.results.concat(localMirror.state.curResults); })`);
  await L.until(() => x.ev("!!window.__k")); assert.strictEqual(x.ev("window.__k.length"), 40); assert.strictEqual(x.ev("window.__k.filter(function(r){ return r.ctx.m.indexOf('cp') >= 0; }).length"), 0); x.close();
});
test("Rows loaded from SharePoint are left for Data checks to count and take off, as before", async () => {
  const site = await E.seededSite(); site.sp.lists.Results.slice(0, 5).forEach((x) => { x.ContextJson = J(OLD); });
  const t = await E.openSlt(site.sp); assert.strictEqual(left(t), 5); assert.ok(!t.ev("dirty")); t.close();
});
test("The flagged pupils file asks first, and has no care or child protection columns", async () => {
  const site = await E.seededSite(); let yes = false; const t = await E.openSlt(site.sp, {confirm:() => yes}); catchDl(t);
  t.ev("state.pupils.forEach(function(p){ p.cp = p.lac = p.sw = p.sen = true; }); calcRev++; handleAction('export-flags-csv')");
  assert.strictEqual(t.ev("window.__dl.length"), 0, "refused"); assert.ok(/not encrypted/.test(t.logs.join(" ")));
  yes = true; t.ev("handleAction('export-flags-csv')"); const rows = t.ev("window.__dl[0].b").split("\n");
  assert.ok(rows.length > 1 && /SEN/.test(rows[0])); assert.ok(!/Looked after|Child protection|Social worker|Adopted|guardian|Child in need/i.test(rows[0]), rows[0]);
  const cells = (r) => (r.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).filter((x, i, a) => x || i < a.length - 1).length; assert.strictEqual(cells(rows[1]), cells(rows[0]), "every column still under its heading"); t.close();
});

/* ---- names ---- */
let N = null; const names = async () => { if(!N){ N = await E.openSlt((await E.seededSite()).sp); N.ev("autoSaves = function(){ return false; }"); } return N; };
const hide = async (p, text, others) => { const t = await names(); t.w.__a = J([Object.assign({id:"n0"}, p), text, (others || []).map((x, i) => Object.assign({id:"n" + (i + 1)}, x))]);
  return t.ev("(function(){ const a = JSON.parse(window.__a); state.pupils = [a[0]].concat(a[2].filter(function(p){ return !p.left; })); state.leavers = a[2].filter(function(p){ return p.left; }); calcRev++; return caseHide(a[1], a[0], 'Pupil A'); })()"); };
test("Leave the name out: the name a pupil is known by goes too", async () => {
  const jon = {name:"Jonny Smith", firstName:"Jonathan", surname:"Smith"}, jack = {name:"John (Jack) Smythe"};
  assert.strictEqual(await hide(jon, "We met Jonny today. Jonathan Smith, jonny smith and Mr Smith were there."), "We met Pupil A today. Pupil A, Pupil A and a named adult were there.");
  assert.strictEqual(await hide(jack, "We met Jack today. John Smythe came. Jack Smythe’s mum rang. John (Jack) Smythe left."), "We met Pupil A today. Pupil A came. Pupil A’s mum rang. Pupil A left.");
  assert.strictEqual(await hide({name:"Smythe, Orlagh \"Orly\"", firstName:"Orlagh", surname:"Smythe"}, "Orly helped."), "Pupil A helped.");
  assert.strictEqual(await hide({name:"Jo Brindlewick", firstName:"Joanne", surname:"Brindlewick"}, "Then Jo read a job card."), "Then Pupil A read a job card.");
  assert.strictEqual(await hide({name:"Zed Brindle (known as Will)", firstName:"Zed", surname:"Brindle"}, "It is known as hard. Will tried; he will try again."), "It is known as hard. Pupil A tried; he will try again.");
});
test("Leave the name out: accents and apostrophes typed another way", async () => {
  const zoe = {name:"Zoë O'Neill", firstName:"Zoë", surname:"O'Neill"};
  assert.strictEqual(await hide(zoe, "Zoe\u0308 came. Zoe came. ZOË came.".normalize("NFD")), "Pupil A came. Pupil A came. Pupil A came.");
  for(const v of ["O'Neill", "O’Neill", "ONeill", "O Neill", "O' Neill", "Oneill", "O`Neill"]) assert.strictEqual(await hide(zoe, "We rang Zoë " + v + " today, then " + v + "."), "We rang Pupil A today, then Pupil A.", v);
  for(const s of ["ONeill", "Oneill", "O’Neill"]) assert.strictEqual(await hide({name:"Kit " + s}, "Then Kit O'Neill came."), "Then Pupil A came.", s);
  assert.strictEqual(await hide({name:"Zoe\u0308 Quill"}, "Then Zoë spoke."), "Then Pupil A spoke.", "stored in pieces");
  assert.strictEqual(await hide({name:"Anne-Marie Nguyễn"}, "Anne Marie and Nguyen, but not Mariella or Annex."), "Pupil A and Pupil A, but not Mariella or Annex.");
});
test("Another pupil's full name comes out, but never a first name or an ordinary phrase", async () => {
  const p = {name:"Zedekiah Brackwater"}, others = [{name:"Otterline Brackwater"}, {name:"Fenn, Marlow", left:true}, {name:"Will Read"}, {name:"A Smith"}, {name:"Mary Ann Fell", firstName:"Mary Ann", surname:"Fell"}, {name:"Cher"}, {name:"Ann Zedekiah Brackwater"}];
  assert.strictEqual(await hide(p, "He works with Otterline Brackwater. Marlow Fenn’s group helped. OTTERLINE BRACKWATER sat with Mary Fell.", others), "He works with another pupil. Another pupil’s group helped. Another pupil sat with another pupil.");
  const same = "Otterline, Marlow, Mary and Cher did well. He will read more and became a smith. Otterliney Brackwaters is a place.";
  assert.strictEqual(await hide(p, same, others), same);
  assert.strictEqual(await hide(p, "Then Will Read and Zedekiah Brackwater met.", others), "Then another pupil and Pupil A met.");
  assert.strictEqual(await hide({name:"Kit Fell"}, "Kit met Kit Fell.", [{name:"Kit Fell"}]), "Pupil A met Pupil A.", "two of the same name");
});
test("900 pupils: a page of commentary is still quick", async () => {
  const t = await names(); const ms = t.ev(`(function(){ state.pupils = []; for(let i = 0; i < 900; i++) state.pupils.push({id:"b" + i, name:"Name" + i + " Surname" + (i * 7), firstName:"", surname:""}); const x = new Array(200).join("A few words about progress and attendance. ") + "Name5 Surname35.", t0 = performance.now(); let o = ""; for(let i = 0; i < 40; i++) o = caseNames(x, []); window.__o = o.slice(-20); return performance.now() - t0; })()`);
  assert.ok(/another pupil\.$/i.test(t.ev("window.__o"))); console.log("       40 boxes in " + Math.round(ms) + "ms"); assert.ok(ms < 4000, ms + "ms");
});
test("The nameless case study and the governors report hold no typed name, with AAA pathways on or off", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp); t.ev("autoSaves = function(){ return false; }");
  const q = t.ev(`(function(){ const a = state.pupils[0], b = state.pupils[1]; Object.assign(a, {name:"Zedekiah Quennell", firstName:"Zedekiah", surname:"Quennell"}); Object.assign(b, {name:"Otterline Brackwater", firstName:"Otterline", surname:"Brackwater"});
    state.quals = [{id:"qz", name:"BTEC Art", type:"btec", board:"", level:"", subjectId:"", units:[], active:true}]; const d = orderedDataPoints().pop(); state.qualResults = [{id:"qrz", pupilId:a.id, qualId:"qz", dataPointId:d.id, status:"atrisk", units:[], grade:"Zedekiah resit", cert:false, due:"", note:""}];
    state.pctx = [{id:"cz", pupilId:a.id, kind:"case", year:"", period:"", num:null, data:{from:"2025-09-01", s:{start:"Zedekiah works with Otterline Brackwater"}}}]; calcRev++; casePid = a.id; caseAnon = false; switchTab("cases"); renderCases(); return document.getElementById("tab-cases").textContent; })()`);
  assert.ok(/Zedekiah resit/.test(q), "shown to leaders as typed");
  const body = () => t.ev(`(function(){ const e = document.getElementById("tab-cases").cloneNode(true); e.querySelectorAll("select, .noprint").forEach(function(x){ x.remove(); }); return e.textContent; })()`);
  t.ev("caseAnon = true; renderCases()"); let b = body(); assert.ok(/This pupil resit/i.test(b), "the grade"); assert.ok(!/Zedekiah|Quennell|Otterline|Brackwater/.test(b), b.slice(0, 300));
  for(const on of [true, false]){
    const g = t.ev(`(function(){ aaaOn = function(){ return ${on}; }; return govSay("Otterline Brackwater did well. Attendance is up."); })()`); assert.strictEqual(g, "Another pupil did well. Attendance is up.", "AAA " + on);
  }
  t.close();
});
test("Print for governors: the name comes back when printing has finished, not on a timer", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp);
  t.ev(`state.pctx = [{id:"cz", pupilId:state.pupils[0].id, kind:"case", year:"", period:"", num:null, data:{from:"2025-09-01", s:{}}}]; calcRev++; casePid = state.pupils[0].id; caseAnon = false; switchTab("cases"); if(!("onafterprint" in window)) window.onafterprint = null; window.print = function(){ window.__p = (window.__p || 0) + 1; }; handleAction("print-case-gov")`);
  await L.settle(2600); const now = () => JSON.parse(t.ev("JSON.stringify([window.__p, caseAnon, document.body.classList.contains('print-gov')])"));
  assert.deepStrictEqual(now(), [1, true, true]); t.ev("window.dispatchEvent(new Event('afterprint'))"); assert.deepStrictEqual(now(), [1, false, false]);
  t.ev("window.print = function(){ throw new Error('no'); }; handleAction('print-case-gov')"); assert.deepStrictEqual(now(), [1, false, false], "no printing here"); t.close();
});
test("Everything held on a pupil includes rows SharePoint has that the tracker doesn't use", async () => {
  const site = await E.seededSite(), sp = site.sp, p = sp.lists.Pupils[0].Title, r = sp.lists.Results.find((x) => x.PupilId === p), other = sp.lists.Pupils[1].Title;
  const old = Object.assign({}, r); ["Id", "ID"].forEach((k) => delete old[k]); let id = 9e6; const put = (l, o) => { sp.lists[l].push(Object.assign({Id:++id}, o)); };   /* straight in: the pretend SharePoint refuses a second row for one result */
  r.ResultValue = "OLDER-COPY"; put("Results", old);
  put("Results", {Title:"re_bad", PupilId:p, ResultValue:"NO-TEST", PupilName:"x"}); put("PupilContext", {Title:"cx_new", PupilId:p, CtxKind:"future", CtxKey:"future~" + p, CtxJson:J({t:"UNKNOWN-KIND"})});
  put("Results", {Title:"re_other", PupilId:other, ResultValue:"SOMEBODY-ELSE"});
  const t = await E.openSlt(sp), S = JSON.parse(t.ev(`JSON.stringify(heldSheets(${J(p)}))`)), x = S.find((s) => s.name === "Other rows in SharePoint");
  assert.ok(x, S.map((s) => s.name).join()); const all = J(x.rows); ["OLDER-COPY", "NO-TEST", "UNKNOWN-KIND"].forEach((w) => assert.ok(all.indexOf(w) >= 0, w + " " + all)); assert.ok(!/SOMEBODY-ELSE/.test(all)); assert.strictEqual(x.rows.length, 4, all); assert.ok(x.rows.some((y) => /older copy/i.test(y[1])));
  const Q = JSON.parse(t.ev(`JSON.stringify(heldSheets(${J(sp.lists.Pupils[2].Title)}).map(function(s){ return s.name; }))`)); assert.ok(Q.indexOf("Other rows in SharePoint") < 0, "no empty sheet"); t.close();
});

test("Words on screen: a level a year, last school year's figure, and no GCSE columns in a school with no GCSE pupils", async () => {
  const site = await E.seededSite(), t = await E.openSlt(site.sp); t.ev("autoSaves = function(){ return false; }");
  const gov = () => t.ev("switchTab('govrep'), document.getElementById('govBody').textContent"); t.ev("state.settings.cur.rate = 1; calcRev++"); assert.ok(/at least a level a year/.test(gov()) && !/1 of a level/.test(gov()));
  const head = async () => { t.ev("document.getElementById('homeHero').innerHTML = ''; switchTab('dashboard'); renderAll()"); await L.until(() => t.ev("!!document.querySelector('#homeHero .povheadline') && document.querySelectorAll('#homeHero .kpi').length > 1")); return t.ev("document.getElementById('homeHero').textContent"); };
  let H = await head(); assert.ok(/% on track this year/.test(H), H.slice(0, 300));
  const ay = t.ev("(function(){ const d = shownDrops().filter(function(x){ return state.curResults.some(function(r){ return r.dataPointId === x.id; }); }).pop(), a = acYearOf(d.date); state.meta.academicYear = (+a.slice(0, 4) + 1) + '-' + String(+a.slice(0, 4) + 2).slice(2); currentAY = function(){ return state.meta.academicYear; }; calcRev++; return a; })()");
  H = await head(); assert.ok(new RegExp("% on track in " + ay).test(H) && !/on track this year|result this year/i.test(H), H.slice(0, 900));
  t.ev("switchTab('cur'); renderAll()"); const th = "Array.from(document.querySelectorAll('#tab-cur th, #tab-subjdash th, #tab-pupil th')).filter(function(x){ return /^Likely GCSE( .*target)?$/.test(x.textContent.trim()); })";
  t.ev("switchTab('subjdash'); switchTab('pupil')"); assert.ok(t.ev(th + ".length") > 0 && t.ev(th + ".every(function(x){ return x.classList.contains('gcse-only'); })"));
  assert.ok(t.ev(th + ".every(function(x){ const i = x.cellIndex, r = x.closest('table').tBodies[0].rows[0]; return !r || r.cells.length < 3 || r.cells[i].classList.contains('gcse-only'); })"), "the cells go with the heading"); t.close();
});

/* ---- the flow's address check, and the documents ---- */
const X = require("./flowexpr"), DOCS = path.join(__dirname, "../docs/"), doc = (n) => fs.readFileSync(DOCS + n, "utf8");
const EXPR = {"SETUP-GUIDE.md":/<!-- expr:uri -->\s*```\n([\s\S]*?)\n```/, "UPDATE-LIVE-FLOW.md":/```\n(if\(and[\s\S]*?)\n```/, "TRACKER-V42.7-ATTENDANCE-RPI-CASE-STUDIES.md":/```\n(if\(and[\s\S]*?)\n```/};
test("Either passphrase gets the site's name and the list names by the tracker's own two addresses, and nothing added to them", async () => {
  const SITE = "_api/web?$select=Title,Url", LISTS = "_api/web/lists?$select=Title&$filter=Hidden eq false&$top=500";
  const src = fs.readFileSync(path.join(__dirname, "../src/parts/d_app.js"), "utf8"); assert.ok(src.indexOf('"' + SITE + '"') > 0 && src.indexOf('"' + LISTS + '"') > 0, "what the files send");
  Object.keys(EXPR).forEach((n) => { const e = EXPR[n].exec(doc(n))[1].trim();
    ["SLT", "Teacher/TA"].forEach((role) => { const go = (uri, m) => X(e, {item:() => ({uri, method:m || "GET"}), outputs:() => role === "SLT" ? "SLT" : "STAFF", body:() => [{Role:role}]});
      [SITE, LISTS].forEach((u) => assert.strictEqual(go(u), u, n + " " + role));
      [SITE + ",CurrentUser/Email,SiteUsers", "_api/web?$select=Title,CurrentUser/Email,SiteUsers", "_api/web?$select=Title", SITE + "&x=1", SITE + " ", "_api/web?$select=title,url", "_api/web/lists?$select=Title&$select=Items", LISTS + "&$orderby=Id", "_api/web/lists?$select=Title&$filter=Items/Count gt 5"].forEach((u) => assert.ok(/Blocked/.test(go(u)), n + " " + role + " " + u));
      ["POST", "PATCH", "DELETE"].forEach((m) => assert.ok(/Blocked/.test(go(SITE, m)) && /Blocked/.test(go(LISTS, m)))); }); });
});
test("Links between the documents go somewhere, headings included", async () => {
  const root = path.join(__dirname, ".."), slug = (h) => h.trim().toLowerCase().replace(/[`*]/g, "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-"), bad = []; let n = 0;
  const heads = (f) => (fs.readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "").match(/^#{1,6} .*$/gm) || []).map((x) => slug(x.replace(/^#+ /, "")));
  const look = (from, to) => { if(/^(https?:|mailto:)/.test(to)){ const m = /^https:\/\/github\.com\/laurentmoseley-pixel\/Assessment-Tracker\/blob\/main\/(.+)$/.exec(to); if(!m) return; to = "/" + m[1]; } n++;
    const [f, h] = to.split("#"), file = !f ? from : f[0] === "/" ? path.join(root, f) : path.join(path.dirname(from), f); if(!fs.existsSync(file)){ bad.push(from + " -> " + to); return; }
    if(h && /\.md$/.test(file) && heads(file).indexOf(h) < 0) bad.push(path.basename(from) + " -> " + to); if(h && /\.html$/.test(file) && fs.readFileSync(file, "utf8").indexOf('id="' + h + '"') < 0) bad.push(path.basename(from) + " -> " + to); };
  [path.join(root, "README.md")].concat(["SETUP-GUIDE", "DATA-PROTECTION-PACK", "PUBLISH-CHECKLIST", "UPDATE-LIVE-FLOW"].map((x) => DOCS + x + ".md")).forEach((f) => { fs.readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "").replace(/\]\(([^)\s]+)\)/g, (_, u) => look(f, u)); });
  fs.readFileSync(path.join(root, "index.html"), "utf8").replace(/href="([^"]+)"/g, (_, u) => look(path.join(root, "index.html"), u.replace(/^\.\/$/, "index.html").replace(/\/$/, "/index.html")));
  assert.ok(n > 25, n + " links"); assert.deepStrictEqual(bad, []);
});

(async () => {
  let pass = 0, fail = 0;
  for(const tc of tests.filter((x) => !process.argv[2] || x.name.indexOf(process.argv[2]) >= 0)){
    const t0 = Date.now();
    try { await tc.fn(); pass++; console.log("PASS  " + tc.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + tc.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 40).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
