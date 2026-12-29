/* What is typed stays with the pupil it was typed for; scores that can't be right are refused; moving a school's data can
   really be cancelled; and what another school's lists and tests bring in is read as they mean it. The entry tests are in
   real Chrome with a real mouse and keys, the flow answered by the fake SharePoint (nothing leaves the machine).
   Made-up pupils only.
   Run: TRACKER_DIR=../out/next node tests_pub_entry2.js [part of a test's name] */
"use strict";
process.env.TZ = "Europe/London";
const assert = require("assert"), fs = require("fs"), http = require("http");
const {chromium} = require("playwright-core");
const E = require("./env"), L = E.L, J = JSON.stringify;
const tests = []; const test = (name, fn) => tests.push({name, fn});
let browser = null, srv = null; const opened = [], pages = [];

/* ---- real Chrome ---- */
async function start(){
  const F = E.files();
  srv = await new Promise((res) => { const s = http.createServer((q, r) => { r.writeHead(200, {"content-type":"text/html; charset=utf-8"}); fs.createReadStream(/staff/.test(q.url) ? F.staff : F.slt).pipe(r); }).listen(0, "127.0.0.1", () => res(s)); });
  browser = await chromium.launch({executablePath:"/usr/bin/google-chrome", args:["--no-sandbox", "--lang=en-GB"], env:Object.assign({}, process.env, {LANGUAGE:"en_GB", LANG:"en_GB.UTF-8"})});
}
async function chrome(o){
  o = o || {}; if(!browser) await start();
  const site = o.site || await E.seededSite({model:o.model}), flow = E.flowFor(site.sp), writes = [];
  const ctx = await browser.newContext({viewport:{width:o.w || 1366, height:768}, locale:"en-GB"});
  await ctx.route("**/*", async (route) => {
    const u = route.request().url(); if(u.startsWith("http://127.0.0.1")) return route.continue();
    if(!/powerplatform\.com/.test(u)) return route.abort();
    const body = route.request().postData(); JSON.parse(body).calls.forEach((c) => { if(c.method !== "GET") writes.push(c.uri); });
    const r = await flow.fetch(u, {body}); return route.fulfill({status:r.status, contentType:"application/json", body:await r.text()});
  });
  const ls = o.ls || (o.staff ? {"assessmentTracker.staffentry.flowPass":E.STAFF_PASS, "assessmentTracker.staffentry.staffId":o.staff}
    : {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1"});
  await ctx.addInitScript((l) => { if(!sessionStorage.getItem("s")){ Object.keys(l).forEach((k) => localStorage.setItem(k, l[k])); sessionStorage.setItem("s", "1"); } }, ls);
  const pg = await ctx.newPage(), errors = []; opened.push({ctx, errors});
  pg.on("pageerror", (e) => errors.push(e.message)); pg.on("dialog", (d) => d.accept().catch(() => {}));
  await pg.goto("http://127.0.0.1:" + srv.address().port + (o.staff ? "/staff.html" : "/"));
  const ev = (c) => pg.evaluate((c) => window.eval(c), c);
  await pg.waitForFunction((local) => window.eval((local ? "" : "sheetReady === true && ") + "!document.body.classList.contains('loading')"), !!o.local, {timeout:60000});
  await pg.waitForTimeout(400);
  return {pg, ev, sp:site.sp, writes, wait:(n) => pg.waitForTimeout(n), key:(k) => pg.keyboard.press(k), type:(s, d) => pg.keyboard.type(s, {delay:d == null ? 40 : d}),
    go:async (t) => { await ev(`switchTab(${J(t)})`); await pg.waitForTimeout(300); },
    /* a press as a person makes it: down, a moment, up. `far`: how far along the box, 0 to 1 */
    click:async (loc, far) => { await loc.scrollIntoViewIfNeeded(); const b = await loc.boundingBox(); await pg.mouse.move(b.x + b.width * (far || 0.4), b.y + b.height / 2); await pg.mouse.down(); await pg.waitForTimeout(70); await pg.mouse.up(); await pg.waitForTimeout(60); }};
}
/* ---- jsdom ---- */
async function page(site){
  site = site || await E.seededSite(); const t = await E.openSlt(site.sp); pages.push(t); t.site = site;
  t.j = (c) => JSON.parse(t.ev(`(function(){ ${c} })()`)); t.ev(`window.__files = []; downloadBlob = function(n, d){ window.__files.push([n, d]); };`); return t;
}
async function close(){ while(pages.length) pages.pop().close(); while(opened.length){ const o = opened.pop(); await o.ctx.close(); assert.deepStrictEqual(o.errors, [], "no errors on the page"); } }
const saveAll = async (t) => { for(let i = 0; i < 8; i++){ t.ev("bigSaveOK = true; if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });"); await L.until(() => t.ev("window.__d && !autoInFlight"), 60000); if(!t.ev("dirty")) return; } throw new Error("never finished saving"); };
const day = (t, d) => t.ev(`todayIso = function(){ return ${J(d)}; }; calcRev++; qualityCache.st = null; renderAll();`);
const imp = (t, kind, rows) => t.j(`io.kind = ${J(kind)}; io.sheets = null; io.rows = ioParseText(${J(rows.map((r) => r.join("\t")).join("\n"))}); io.headRow = 0; ioGuess(); switchTab("data"); renderIo(); return JSON.stringify(document.getElementById("ioBody").textContent);`);

/* ---- qualifications ---- */
const quals = async (t, id) => { await t.go("qualentry"); await t.pg.selectOption("#qeQual", id); await t.wait(300);
  const box = (f, pid) => t.pg.locator(`#qeTable [data-qe="${f}"][data-qp="${pid}"]`);
  const ids = await t.pg.$$eval('#qeTable [data-qe="note"]', (a) => a.map((x) => x.getAttribute("data-qp"))); assert.ok(ids.length > 5);
  const got = (pid) => t.ev(`(function(){ const r = qualOwnAt("${pid}", "${id}", document.getElementById("qeDrop").value); return JSON.stringify(r ? [r.status, r.grade, r.note, r.due, r.units.length] : null); })()`).then(JSON.parse);
  return {box, ids, got}; };
for(const staff of ["", "st_101"]) test("Qualifications: what is typed goes to the pupil whose box was clicked: " + (staff ? "Staff entry" : "SLT"), async () => {
  const m = E.fixture.make(); Object.assign(m.staff[1], {subjects:["su_science"], years:"10, 11", groups:""});
  const t = await chrome({staff, model:m}), q = await quals(t, "q_btecsci"), I = q.ids;
  for(const [i, s] of [[0, "AAA"], [1, "BBB"], [2, "CCC"]]){ await t.click(q.box("note", I[i])); await t.type(s); }
  /* note, then the next pupil's date, then that pupil's note: nothing is lost on the way */
  await t.click(q.box("due", I[3]), 0.12); await t.type("16062027", 60); await t.click(q.box("due", I[4]), 0.12); await t.type("17062027", 60);
  await t.click(q.box("note", I[4])); await t.type("DDD"); await t.key("Tab"); await t.wait(150);
  assert.notStrictEqual(await t.pg.evaluate(() => (document.activeElement.getAttribute("data-qe") || "") + document.activeElement.getAttribute("data-qp")), "note" + I[4], "Tab leaves the box the first time");
  const r = []; for(const i of [0, 1, 2, 3, 4]) r.push(await q.got(I[i]));
  assert.deepStrictEqual(r.map((x) => x[2]), ["AAA", "BBB", "CCC", "", "DDD"]);
  assert.deepStrictEqual([r[3][3], r[4][3]], ["2027-06-16", "2027-06-17"]);
  /* a note, then straight to the next pupil's status, units and a tick in the list */
  await t.click(q.box("note", I[5])); await t.type("EEE"); await t.pg.selectOption(`#qeTable [data-qe="status"][data-qp="${I[4]}"]`, "atrisk"); await t.wait(200);
  await t.click(q.box("note", I[0])); await t.type("F"); await t.click(t.pg.locator(`#qeTable [data-qe-units="${I[1]}"]`)); await t.wait(200);
  assert.strictEqual(await t.ev("qeOpenUnits"), I[1], "one press opens the units, though a note had just been typed");
  const units = (await q.got(I[1]))[4]; await t.click(q.box("note", I[2])); await t.type("G"); await t.click(t.pg.locator("#qeTable .uitem").nth(2)); await t.wait(200);
  assert.strictEqual((await q.got(I[1]))[4], units + 1);
  assert.deepStrictEqual([(await q.got(I[5]))[2], (await q.got(I[4]))[0], (await q.got(I[4]))[2], (await q.got(I[0]))[2].length, (await q.got(I[2]))[2].length], ["EEE", "atrisk", "DDD", 4, 4]);
  /* a real pick-list, opened by mouse straight after a note */
  await t.click(q.box("note", I[1])); await t.type("H"); await t.click(q.box("status", I[3])); await t.wait(250); await t.type("Achieved"); await t.key("Enter"); await t.wait(250);
  assert.strictEqual((await q.got(I[3]))[0], "achieved"); assert.strictEqual((await q.got(I[1]))[2].length, 4);
  await t.pg.waitForFunction(() => !window.eval("dirty || autoInFlight"), null, {timeout:30000});
  assert.deepStrictEqual(I.slice(0, 3).map((id) => (t.sp.lists.QualResults.filter((x) => x.PupilId === id && x.QualId === "q_btecsci" && x.QualNote)[0] || {QualNote:""}).QualNote.replace(/[^ABC]/g, "")), ["AAA", "BBB", "CCC"], "and so it is saved");
});
test("Qualifications: typed grades stay apart, and a date with half a year is refused, not kept", async () => {
  const t = await chrome(); let q = await quals(t, "q_cater"); const I = q.ids;
  await t.ev(`setQualResult("${I[0]}", "q_cater", document.getElementById("qeDrop").value, {status:"achieved"}); setQualResult("${I[1]}", "q_cater", document.getElementById("qeDrop").value, {status:"achieved", due:"2027-05-01"}); renderQualEntry()`);
  await t.click(q.box("grade", I[0])); await t.key("Control+a"); await t.type("Pass"); await t.click(q.box("grade", I[1])); await t.key("Control+a"); await t.type("Merit"); await t.key("Tab"); await t.wait(150);
  assert.deepStrictEqual([(await q.got(I[0]))[1], (await q.got(I[1]))[1]], ["Pass", "Merit"]);
  await t.click(q.box("due", I[1]), 0.12); await t.type("160620", 60); await t.click(q.box("note", I[0])); await t.wait(200);
  assert.strictEqual((await q.got(I[1]))[3], "2027-05-01"); assert.ok(/wrong year/.test(await t.pg.textContent("#toasts")));
  assert.strictEqual(await q.box("due", I[1]).inputValue(), "2027-05-01", "and the box shows what is kept");
});

/* ---- test results ---- */
const KINDS = `[["as_sas","sas",{concernBelow:85,watchBelow:95}],["as_pct","percentile",{concernBelow:20,watchBelow:40}],["as_raw","rawmark",{maxMark:40,passMark:20}]].forEach(function(x){ if(!byId(state.assessments, x[0])) state.assessments.push({id:x[0], name:"Made-up " + x[1], subject:"English", type:x[1], active:true, cfg:x[2]}); });`;
const testsModel = () => { const m = E.fixture.make(); [["as_sas","sas",{concernBelow:85,watchBelow:95,years:"7, 8, 9, 10, 11"}],["as_pct","percentile",{concernBelow:20,watchBelow:40}],["as_raw","rawmark",{maxMark:40,passMark:20}]].forEach((x) => m.assessments.push({id:x[0], name:"Made-up " + x[1], subject:"English", type:x[1], active:true, cfg:x[2]}));
  const by = {}; m.pupils.forEach((p, i) => { if(p.year < 7 || p.year > 11 || by[p.year]) return; by[p.year] = 1; m.results.push({id:"rs_" + i, pupilId:p.id, assessmentId:"as_sas", dataPointId:"dp_2026_1", value:"101"}); }); return m; };
for(const staff of ["", "st_101"]) test("Test results with Missing only ticked: a score is never split between two pupils: " + (staff ? "Staff entry" : "SLT"), async () => {
  const t = await chrome({staff, model:testsModel()}); await t.go("entry"); await t.pg.selectOption("#entryAssessment", "as_sas"); await t.pg.selectOption("#entryDataPoint", "dp_2026_1"); await t.pg.check("#entryMissingOnly"); await t.wait(200);
  const ids = await t.pg.$$eval("#entryTable [data-entry]", (a) => a.slice(0, 5).map((x) => x.getAttribute("data-entry"))); assert.strictEqual(ids.length, 5);
  const cdp = await t.pg.context().newCDPSession(t.pg), send = (ch) => ch === "Enter" ? [cdp.send("Input.dispatchKeyEvent", {type:"keyDown", key:ch, windowsVirtualKeyCode:13, text:"\r"}), cdp.send("Input.dispatchKeyEvent", {type:"keyUp", key:ch})] : [cdp.send("Input.dispatchKeyEvent", {type:"keyDown", key:ch, text:ch}), cdp.send("Input.dispatchKeyEvent", {type:"keyUp", key:ch})];
  await t.pg.focus(`#entryTable [data-entry="${ids[0]}"]`);
  /* a page busy for a moment, as on a slow laptop: 95, Enter and the next score's first figure all arrive before it draws */
  await t.pg.evaluate(() => { setTimeout(() => { const t0 = performance.now(); while(performance.now() - t0 < 500); }, 30); }); await t.wait(60);
  await Promise.all(["9", "5", "Enter", "1"].map(send).flat()); await t.wait(150); await t.type("02"); await t.key("Enter"); await t.wait(100);
  /* and by mouse, typing straight after the click */
  await t.click(t.pg.locator(`#entryTable [data-entry="${ids[2]}"]`)); await t.type("91", 0); await t.click(t.pg.locator(`#entryTable [data-entry="${ids[3]}"]`)); await t.type("112", 0); await t.key("Tab"); await t.wait(200);
  assert.deepStrictEqual(JSON.parse(await t.ev(`JSON.stringify(${J(ids)}.map(function(id){ const r = resultFor(id, "as_sas", "dp_2026_1"); return r ? r.value : ""; }))`)), ["95", "102", "91", "112", ""]);
  assert.strictEqual(await t.pg.locator(`#entryTable [data-entry="${ids[0]}"]`).count(), 0, "done pupils still leave the list");
});
test("Staff entry refuses a score that can't be right, says why, and keeps the real one", async () => {
  const m = testsModel(), t = await chrome({staff:"st_101", model:m}); await t.go("entry");
  const put = async (aid, was, typed) => { await t.pg.selectOption("#entryAssessment", aid); await t.pg.selectOption("#entryDataPoint", "dp_2026_1"); const b = t.pg.locator("#entryTable input[data-entry]").first(), id = await b.getAttribute("data-entry");
    await t.ev(`setResult("${id}", "${aid}", "dp_2026_1", "${was}"); renderEntry(); document.getElementById("toasts") && (document.getElementById("toasts").innerHTML = "")`); const c = t.pg.locator(`#entryTable [data-entry="${id}"]`);
    await t.click(c); await t.key("Control+a"); await t.type(typed, 10); await t.key("Tab"); await t.wait(120);
    const o = JSON.parse(await t.ev(`JSON.stringify([(resultFor("${id}", "${aid}", "dp_2026_1") || {value:""}).value, document.getElementById("toasts") ? document.getElementById("toasts").textContent : "", document.querySelector('#entryTable [data-entry="${id}"]').closest("tr").textContent])`));
    await t.ev(`(function(){ const b = document.querySelector('#entryTable [data-entry="${id}"]'); b.value = "${was}"; b.dispatchEvent(new Event("change", {bubbles:true})); })()`); await t.wait(80); return o; };
  let r = await put("as_sas", "101", "999"); assert.strictEqual(r[0], "101"); assert.ok(/not saved.*isn.t possible/i.test(r[1]), r[1]);
  r = await put("as_pct", "50", "150"); assert.strictEqual(r[0], "50"); assert.ok(/0 to 100/.test(r[1]), r[1]);
  r = await put("as_raw", "30", "41"); assert.strictEqual(r[0], "30");
  r = await put("as_read", "8.06", "abc"); assert.strictEqual(r[0], "8.06"); assert.ok(/such as 8\.06/.test(r[1]), r[1]);
  r = await put("as_read", "8.06", "banana"); assert.strictEqual(r[0], "8.06");
  /* unusual, but it happens: taken, with a caution */
  r = await put("as_sas", "101", "165"); assert.strictEqual(r[0], "165"); assert.strictEqual(r[1], ""); assert.ok(/Check this/.test(r[2]), r[2]);
  r = await put("as_read", "8.06", "16.11"); assert.strictEqual(r[0], "16.11");
});
test("The record of what a result replaced is what was there before the edit", async () => {
  const t = await page(await E.seededSite({model:testsModel()}));
  t.ev(`switchTab("entry"); document.getElementById("entryAssessment").value = "as_sas"; document.getElementById("entryDataPoint").value = "dp_2026_1"; renderEntry();`);
  const type = async (id, steps) => { for(const v of steps) t.ev(`(function(){ const b = document.querySelector('#entryTable [data-entry="${id}"]'); b.focus(); b.value = "${v}"; b.dispatchEvent(new Event("input", {bubbles:true})); })()`);
    t.ev(`(function(){ const b = document.querySelector('#entryTable [data-entry="${id}"]'); b.dispatchEvent(new Event("change", {bubbles:true})); })()`); await L.settle(20); return t.j(`const r = resultFor("${id}", "as_sas", "dp_2026_1"); return JSON.stringify([r.value, r.ctx && r.ctx.prev || ""]);`); };
  const has = t.ev(`state.results.filter(function(r){ return r.assessmentId === "as_sas"; })[0].pupilId`), not = t.ev(`state.pupils.filter(function(p){ return !resultFor(p.id, "as_sas", "dp_2026_1"); })[0].id`);
  assert.deepStrictEqual(await type(has, ["1", "11", "112"]), ["112", "101"]);
  assert.deepStrictEqual(await type(has, ["", "9", "95"]), ["95", "112"], "cleared first");
  assert.deepStrictEqual(await type(not, ["1", "10", "101"]), ["101", ""], "a new score replaced nothing");
  assert.deepStrictEqual(await type(not, ["1", "10", "101"]), ["101", ""], "typed again the same: nothing changed");
});
test("Paste from a spreadsheet saves only what the boxes would take, and lists the rest", async () => {
  const site = await E.seededSite({model:testsModel()});
  for(const who of ["slt", "staff"]){
    const t = who === "slt" ? await page(site) : await E.openStaff(site.sp, "st_101"); if(who === "staff") pages.push(t);
    const paste = (aid, lines) => { t.ev(`switchTab("entry"); document.getElementById("entryAssessment").value = "${aid}"; document.getElementById("entryDataPoint").value = "dp_2026_1"; renderEntry(); document.getElementById("pasteText").value = ${J(lines)}; applyPaste();`); return t.ev(`document.getElementById("pasteReport").textContent`); };
    const P = JSON.parse(t.ev(`JSON.stringify(state.pupils.filter(function(p){ return pupilsByName(p.name).length === 1; }).slice(0, 4).map(function(p){ setResult(p.id, "as_raw", "dp_2026_1", "20"); return [p.id, p.name]; }))`));
    const val = (i, a) => t.ev(`(resultFor("${P[i][0]}", "${a}", "dp_2026_1") || {value:""}).value`);
    let r = paste("as_raw", [P[0][1] + "\t41", P[1][1] + "\tabc", P[2][1] + "\t", P[3][1] + "\t39"].join("\n"));
    assert.deepStrictEqual([0, 1, 2, 3].map((i) => val(i, "as_raw")), ["20", "20", "20", "39"], who); assert.ok(/1 result applied/.test(r) && /Not saved/.test(r) && /marked out of 40/.test(r) && /abc/.test(r) && /1 blank left/.test(r), r);
    r = paste("as_sas", P[0][1] + "\t39"); assert.strictEqual(val(0, "as_sas"), "39"); assert.ok(/outside 40 to 160/.test(r), "a doubt is shown to " + who + ": " + r);
    r = paste("as_ta", P[0][1] + "\texpected\n" + P[1][1] + "\tbanana"); assert.strictEqual(val(0, "as_ta"), "Expected"); assert.notStrictEqual(val(1, "as_ta"), "banana"); assert.ok(/isn.t one of the choices/.test(r));
  }
});
test("Printing a case study has the story just typed", async () => {
  const t = await page(), id = t.ev("state.pupils.filter(function(p){ return !pctxCase(p.id); })[0].id");
  t.ev(`switchTab("cases"); casePid = "${id}"; renderCases(); document.querySelector("[data-case-start]").click();`); await L.settle(20);
  t.ev(`window.print = function(){ window.__paper = document.getElementById("caseBody").textContent; }; (function(){ const b = document.querySelector("[data-case-sec]"); b.focus(); b.value = "Came to us after a long gap"; b.dispatchEvent(new Event("input", {bubbles:true})); b.dispatchEvent(new Event("change", {bubbles:true})); })(); ctxOnAction("print-case");`);
  assert.ok(/Came to us after a long gap/.test(t.ev("window.__paper")));
});

/* ---- moving a school's data into SharePoint ---- */
const LOCAL = {"assessmentTracker.source":"excel", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1", "assessmentTracker.who":"SLT"};
const count = (sp) => ["Pupils", "Results", "CurriculumResults", "Baselines"].map((k) => sp.lists[k].length);
test("Move my data here: the passphrase box is on top, and stopping stops it before anything is written", async () => {
  const site = await E.seededSite(), was = J(count(site.sp)), t = await chrome({site, local:true, ls:LOCAL});
  await t.ev(`state.pupils = [{id:"pu_only", name:"Solo Fernbank", year:"7"}]; markDirty(); renderAll(); downloadBackupWorkbook = function(){ return true; }; openSwitch("flow")`);
  const pass = t.pg.locator("#passInput");      /* this file knows the link, so it asks as the window opens, to count what is there */
  const onTop = () => t.pg.evaluate(() => { const i = document.getElementById("passInput"), b = i.getBoundingClientRect(); return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === i; });
  await pass.waitFor(); await t.wait(100); assert.ok(await onTop(), "the passphrase box can be reached");
  await t.pg.click("#passCancel"); await t.wait(400); assert.strictEqual(J(count(site.sp)), was); assert.deepStrictEqual(t.writes, []);
  /* asked again, the window closed under it, then the passphrase given */
  await t.pg.click("#swBackup"); await t.pg.click("#swGo"); await pass.waitFor(); await t.wait(100); assert.ok(await onTop());
  await t.ev("closeModal()"); await t.pg.fill("#passInput", E.PASS); await t.key("Enter"); await t.wait(1500);
  assert.strictEqual(J(count(site.sp)), was, "nothing was replaced"); assert.deepStrictEqual(t.writes, [], "nothing was written at all"); assert.strictEqual(await t.ev("activeSourceId()"), "excel");
  /* the whole way: it says what is there and asks again */
  await t.ev(`openSwitch("flow")`); await t.pg.click("#swBackup"); await t.pg.click("#swGo"); await t.pg.waitForFunction(() => /already hold data/.test(document.getElementById("swResult").textContent), null, {timeout:40000});
  const say = await t.pg.textContent("#swResult"); assert.ok(new RegExp("\\b" + site.sp.lists.Pupils.length + " pupils").test(say) && /1 pupil,/.test(say), say); assert.strictEqual(J(count(site.sp)), was); assert.strictEqual(await t.pg.textContent("#swGo"), "Replace what is there");
  await t.pg.click("#modalFoot .btn.ghost"); await t.wait(500); assert.strictEqual(J(count(site.sp)), was);
});
test("Move my data here still moves everything, checks the counts, and asks nothing of an empty site", async () => {
  const full = await E.seededSite(), a = await page(full), back = a.ev("serialise()"), n = a.j("return JSON.stringify(tableCounts(state))");
  const {FakeSharePoint} = require("./fakesp"), sp = new FakeSharePoint(await E.schemaFrom(E.files().slt));
  const go = async (sp, agree) => {
    const t = L.open(E.files().slt, E.flowFor(sp), {localStorage:Object.assign({"assessmentTracker.flowPass":E.PASS}, LOCAL)}); pages.push(t); await L.until(() => !t.ev("document.body.classList.contains('loading')"));
    t.w.__b = back; t.ev(`state = parsePayload(window.__b); renderAll(); downloadBackupWorkbook = function(){ return true; }; localStorage.setItem(LS_FLOW, "https://fake.environment.api.powerplatform.com/tests-only"); openSwitch("flow"); document.getElementById("swBackup").click(); document.getElementById("swGo").click();`);
    const done = () => t.ev(`document.getElementById("swResult").textContent`); await L.until(() => /Moved and checked|already hold|Stopped|don.t match/.test(done()), 90000);
    if(agree){ assert.ok(/already hold data/.test(done()), done()); await L.until(() => !t.ev(`document.getElementById("swGo").disabled`)); t.ev(`document.getElementById("swGo").click()`); await L.until(() => /Moved and checked|Stopped|don.t match/.test(done()), 90000); }
    assert.ok(/Moved and checked/.test(done()), done().slice(0, 300)); assert.deepStrictEqual(JSON.parse(t.ev("JSON.stringify(tableCounts(state))")), n); };
  await go(sp, false); await go(sp, true);
});

/* ---- the new school year ---- */
test("A year already started on another computer is not started again from a window left open", async () => {
  const site = await E.seededSite(), a = await page(site), b = await page(site); day(a, "2027-09-06"); day(b, "2027-09-06");
  b.ev("openYearStart()"); a.ev(`openYearStart(); document.getElementById("yrGo").click()`); await L.settle(20); await saveAll(a); await L.settle(1500); await saveAll(a);
  b.ev("window.__r = false; Promise.resolve(gs('loadState')).then(function(r){ state = migrate(r.state); adoptLoaded(r); calcRev++; renderAll(); window.__r = true; })"); await L.until(() => b.ev("window.__r"), 30000); day(b, "2027-09-06");
  const ys = b.ev("JSON.stringify(state.pupils.map(function(p){ return p.year; }))"); assert.strictEqual(b.ev("currentAY()"), "2027-28");
  b.ev(`document.getElementById("yrGo").click()`); await L.settle(20);
  assert.strictEqual(b.ev("JSON.stringify(state.pupils.map(function(p){ return p.year; }))"), ys); assert.ok(/already been started on another computer/.test(b.ev(`document.getElementById("toasts").textContent`))); assert.strictEqual(b.ev("window.__files.length"), 0);
});
test("The count after starting the year is the count the window showed; and a restored backup has nothing to undo", async () => {
  const t = await page(); day(t, "2027-09-06"); const bk = t.ev("serialise()");
  t.ev("openYearStart()"); const said = +/(\d+) pupils? moves? up/.exec(t.ev(`document.getElementById("yrTotals").textContent`))[1]; t.ev(`document.getElementById("yrGo").click()`); await L.settle(30);
  assert.ok(new RegExp("^" + said + " pupils moved up").test(t.ev(`document.querySelector("#modalBody p").textContent`)), t.ev(`document.querySelector("#modalBody p").textContent`));
  t.ev("closeModal(true)"); assert.ok(/was started on this page/.test(t.ev(`switchTab("data"); drawYearPanel(); document.getElementById("yearNote").textContent`)));
  t.w.__b = bk; t.ev(`window.confirm = function(){ return true; }; handleFile(new File([window.__b], "b.json"))`); await L.until(() => t.ev("currentAY()") === "2026-27", 20000);
  assert.ok(!/was started on this page/.test(t.ev(`drawYearPanel(); document.getElementById("yearNote").textContent`))); assert.strictEqual(t.ev("yearMoved"), null);
});
test("While a new year is still being saved, other computers are told; the note goes when it is all in", async () => {
  const site = await E.seededSite(), flow = E.flowFor(site.sp), a = await E.openSlt(site.sp, {flow}); pages.push(a); a.ev("downloadBlob = function(){};"); day(a, "2027-09-06");
  let w = 0; flow.faults = (r) => r.calls.some((c) => c.method !== "GET") && ++w > 2 ? {when:"network"} : null;
  a.ev(`openYearStart(); document.getElementById("yrGo").click(); bigSaveOK = true; flushAutoSave()`); await L.until(() => a.ev("!autoInFlight && !!retryTimer"), 60000);
  const note = (t) => t.ev(`switchTab("home"); renderHomeYear(); document.getElementById("homeYear").textContent`);
  const b = await page(site); day(b, "2027-09-06"); assert.strictEqual(b.ev("currentAY()"), "2027-28"); assert.ok(/started on another computer and is still being saved/.test(note(b)), note(b)); assert.strictEqual(note(a), "", "not on the computer that is doing it");
  flow.faults = null; await saveAll(a); await L.settle(1200); await saveAll(a);
  assert.strictEqual(site.sp.lists.Settings.filter((x) => /yearsaving/.test(x.Title)).length, 0); const c = await page(site); day(c, "2027-09-06"); assert.strictEqual(note(c), "");
  assert.strictEqual(c.ev(`state.pupils.filter(function(p){ return +p.year !== +byId(state.pupils, p.id).year; }).length`), 0);
});
test("A leaver past Year 14 keeps their year group in a workbook and in CSV files; a pupil on roll can't be in Year 55", async () => {
  const t = await page(); t.ev(`(function(){ const p = state.pupils.pop(); p.year = 15; state.leavers = [p]; window.__id = p.id; state.pupils[0].year = "55"; })()`);
  for(const read of ["readWorkbookBytes(workbookBytes(state))", `readCsvFiles([{name:"c.zip", bytes:csvZipBytes(state)}])`]) assert.deepStrictEqual(t.j(`const r = ${read}; return JSON.stringify([+byId(r.state.leavers, window.__id).year, String(byId(r.state.pupils, state.pupils[0].id).year || "")]);`), [15, ""]);
});

/* ---- what other schools' lists and tests bring ---- */
test("Attendance: a pupil with the same name and another UPN is a problem row, not a match", async () => {
  const t = await page(); t.ev(`state.pupils[0].name = "Kwame Fernlee"; state.pupils[0].upn = "Z100"; state.pupils[1].name = "James, Thomas"; state.pupils[1].upn = ""; state.pupils[2].name = "Ada Holt"; state.pupils[2].upn = "Z300"; markDirty(); renderAll();`);
  t.w.__rows = [["Pupil name","UPN","School year","Period","Attendance"], ["Kwame Fernlee","Z999","2026-27","Year",12.3], ["Kwame Fernlee","Z100","2026-27","Year",95], ["Thomas, James","","2026-27","Year",80], ["Somebody Else","Z300","2026-27","Year",70]];
  t.ev(`window.__wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(window.__wb, XLSX.utils.aoa_to_sheet(window.__rows.map(function(r){ return Array.from(r); })), "Attendance");`);
  const r = t.j(`const x = ctxParse(window.__wb); return JSON.stringify(x.people.map(function(L){ return [L.state, L.pid ? byId(state.pupils, L.pid).name : ""]; }));`);
  assert.deepStrictEqual(r[0], ["upn", ""]); assert.deepStrictEqual(r[1], ["matched", "Kwame Fernlee"]); assert.notStrictEqual(r[2][0], "matched", "Thomas, James is not James, Thomas"); assert.deepStrictEqual(r[3], ["matched", "Ada Holt"], "the UPN wins over the name");
});
test("Bands and reading ages with no meanings set are never called secure; WTS, EXS and GDS mean what schools mean", async () => {
  const t = await page(), st = (type, cfg, v) => t.j(`const e = evaluate({id:"x", dob:"2012-01-01"}, {type:${J(type)}, cfg:${J(cfg)}}, {value:${J(v)}}, {date:"2026-12-01"}); return JSON.stringify([e.status, e.detail]);`);
  const ta = t.j(`return JSON.stringify(seedAssessments().filter(function(a){ return a.name === "Teacher assessment"; })[0].cfg);`);
  assert.deepStrictEqual(["BLW", "PKS", "WTS", "EXS", "GDS"].map((v) => st("band", ta, v)[0]), ["concern", "concern", "watch", "secure", "secure"]);
  assert.deepStrictEqual(["wts", "Exs"].map((v) => st("band", ta, v)[0]), ["watch", "secure"]);
  assert.deepStrictEqual(st("band", {options:"One, Two"}, "One"), ["na", "No thresholds set"]); assert.deepStrictEqual(st("band", {}, "One"), ["na", "No thresholds set"]);
  assert.strictEqual(st("band", {concernValues:"Low"}, "High")[0], "secure", "with a meaning and no scale, the rest are secure as before");
  const old = {options:"Well below, Below, Working towards, Expected, Above", concernValues:"Well below, Below", watchValues:"Working towards"};
  assert.deepStrictEqual(["Below", "Working towards", "Expected", "WTS"].map((v) => st("band", old, v)[0]), ["concern", "watch", "secure", "na"]);
  assert.strictEqual(t.ev(`byId(state.assessments, "as_ta").cfg.options`), old.options, "a school's own scale is left alone");
  for(const c of [{}, {concernMonths:"", watchMonths:""}]){ const r = st("age", c, "8.00"); assert.strictEqual(r[0], "na"); assert.ok(/No thresholds set/.test(r[1])); }
  assert.deepStrictEqual([st("age", {watchMonths:9}, "8.00")[0], st("age", {concernMonths:18}, "14.06")[0]], ["watch", "secure"]);
  const D = ["Name", "Assessment", "Result"], nm = t.ev("state.pupils.filter(function(p){ return pupilsByName(p.name).length === 1; })[0].name"); assert.ok(/1 result to check/.test(imp(t, "results", [D, [nm, "Teacher assessment", "WTS"]])), "the import says a band isn't on the scale");
});
test("Levels for pupils of GCSE age that are plainly levels stay levels, and the preview says how many", async () => {
  const t = await page(), M = "su_maths", dp = t.ev("entryStartDrop().id");
  const P = t.j(`const l = state.pupils.filter(function(p){ return +p.year === 11 && usesGcse(p, currentAY(), "${M}") && pupilsByName(p.name).length === 1; }).slice(0, 4); state.curResults = state.curResults.filter(function(r){ return !l.some(function(p){ return p.id === r.pupilId; }); }); setCurResult(l[2].id, "${M}", "${dp}", "predicted", "4"); markDirty(); renderAll(); return JSON.stringify(l.map(function(p){ return [p.id, p.name]; }));`);
  assert.strictEqual(P.length, 4);
  const rows = [["Name", "Maths"], [P[0][1], "2D"], [P[1][1], "FLS4"], [P[2][1], "5D"], [P[3][1], "2"]], say = imp(t, "levels", rows);
  assert.ok(/2 pupils of GCSE age have levels here/.test(say) && /1 pupil already on GCSE grades here stays/.test(say), say.slice(0, 1500));
  const how = () => t.j(`calcRev++; return JSON.stringify(${J(P)}.map(function(p){ const r = curGet(curIndex(), p[0], "${M}", "${dp}", "level"); return [r ? r.value : "", usesGcse(byId(state.pupils, p[0]), currentAY(), "${M}"), r ? isGradeResult(r) : null]; }));`);
  const site2 = t.ev("serialise()"); t.ev("ioApply()");
  assert.deepStrictEqual(how(), [["2D", false, false], ["FLS4", false, false], ["5D", true, true], ["2E", true, true]], "2D and FLS4 are levels, a bare 2 is a grade, and a GCSE grade already there still counts");
  assert.strictEqual(t.ev(`dropRec(curIndex(), "${P[2][0]}", "${M}", "${dp}").value`), "4", "the GCSE grade beats the level at the same drop"); assert.ok(/Kept 2 pupils on levels/.test(t.ev(`document.getElementById("ioReport").textContent`)));
  assert.strictEqual(t.ev(`subjStatus(byId(state.pupils, "${P[0][0]}"), byId(state.subjects, "${M}"), curIndex()).gc`), false);
  /* unticked: read as before. And a school that imported before this can put it right by importing again */
  t.w.__b = site2; t.ev("state = parsePayload(window.__b); io.keepLevels = false; revision++; renderAll()"); imp(t, "levels", rows); t.ev("ioApply()"); assert.deepStrictEqual(how()[0], ["2D", true, true]);
  t.ev("io.keepLevels = true"); imp(t, "levels", rows); assert.strictEqual(t.ev(`document.querySelector('[data-act="io-apply"]').disabled`), false); t.ev("ioApply()"); assert.deepStrictEqual(how()[0], ["2D", false, false]);
  /* and from Data checks, one at a time */
  t.ev("state = parsePayload(window.__b); io.keepLevels = false; revision++; renderAll()"); imp(t, "levels", rows); t.ev("ioApply(); io.keepLevels = true; window.confirm = function(){ return true; };");
  assert.ok(t.j(`qualityCache.st = null; return JSON.stringify(qualityChecks().filter(function(s){ return s.id === "levelgcse"; })[0].items.some(function(i){ return i.fix.some(function(f){ return f[0] === "level-keep" && f[1] === "${P[0][0]}|${M}"; }); }));`));
});
test("A pupil list: the real UPN column wins, usual headings are read, unused ones named, and an ended EHC plan comes off", async () => {
  const t = await page(); t.ev("state.pupils = []; state.leavers = []; state.results = []; state.curResults = []; state.baselines = []; markDirty(); renderAll();");
  const list = (rows) => t.j(`const plan = imp0(); applyPupilCsv(); return JSON.stringify({say:document.getElementById("pupilCsvReport").textContent, plan:plan, p:state.pupils}); function imp0(){ document.getElementById("pupilCsvText").value = ${J(rows.map((r) => r.join("\t")).join("\n"))}; const p = pupilCsvPlan(document.getElementById("pupilCsvText").value); return [p.adds.length, p.updates.length, p.unused, p.skipped]; }`);
  let r = list([["Admission Number", "Legal Surname", "Legal Forename", "UPN", "Year", "Reg Group", "EAL Status", "FSM Eligible", "In Care", "SEN", "House"], ["005678", "Fernbank", "Ola", "H801", "5", "5B", "T", "Y", "F", "E", "Oak"]]);
  assert.deepStrictEqual(r.plan, [1, 0, ["Admission Number", "House"], 0]); const p = r.p[0]; assert.deepStrictEqual([p.name, p.upn, p.form, p.eal, p.fsm6, p.lac, p.sen, p.ehcp], ["Fernbank, Ola", "H801", "5B", true, true, false, true, true]); assert.ok(/not used: Admission Number, House/.test(r.say), r.say);
  assert.deepStrictEqual(t.j(`io.kind = "levels"; io.sheets = null; io.rows = ioParseText("Student ID\\tUPN\\tEnglish\\n77\\tH801\\t4D"); io.headRow = 0; ioGuess(); return JSON.stringify([io.map.upn, ioRecords().recs.length]);`), [1, 1]);
  r = list([["UPN", "Name"], ["H801", "Fernbank, Ola"]]); assert.deepStrictEqual(r.plan.slice(0, 2), [0, 1]);
  /* E to K with an EHCP column that still says yes: that column decides. With none: the plan has ended */
  r = list([["UPN", "Name", "SEN", "EHCP"], ["H801", "Fernbank, Ola", "K", "Y"]]); assert.strictEqual(r.p[0].ehcp, true);
  r = list([["UPN", "Name", "SEN"], ["H801", "Fernbank, Ola", ""]]); assert.strictEqual(r.p[0].ehcp, true, "a blank changes nothing");
  r = list([["UPN", "Name", "SEN"], ["H801", "Fernbank, Ola", "K"]]); assert.deepStrictEqual([r.p[0].sen, r.p[0].ehcp], [true, false]); assert.ok(/EHC plan taken off 1 pupil/.test(r.say));
  t.ev("state.pupils[0].ehcp = true"); r = list([["UPN", "Name", "SEN"], ["H801", "Fernbank, Ola", "N"]]); assert.deepStrictEqual([r.p[0].sen, r.p[0].ehcp], [false, false]);
  r = list([["UPN", "Name", "EHCP"], ["H801", "Fernbank, Ola", "Y"]]); r = list([["UPN", "Name", "SEN"], ["H801", "Fernbank, Ola", "Yes"]]); assert.strictEqual(r.p[0].ehcp, true, "a plain Yes says nothing about a plan");
});
test("Two columns never feed one subject unasked, and Local Excel isn't told its data goes to SharePoint", async () => {
  const t = await page(), nm = t.ev("state.pupils.filter(function(p){ return pupilsByName(p.name).length === 1 && +p.year < 10; })[0].name");
  let say = imp(t, "levels", [["Name", "English Reading", "English Writing", "Maths"], [nm, "3D", "2D", "4D"]]);
  assert.deepStrictEqual(t.j("return JSON.stringify(io.colSubj)"), {1:"su_english", 3:"su_maths"}); assert.ok(/“English Writing” looks like English too/.test(say), say.slice(0, 900));
  imp(t, "levels", [["Name", "English Reading", "English"], [nm, "3D", "2D"]]); assert.deepStrictEqual(t.j("return JSON.stringify(io.colSubj)"), {2:"su_english"}, "the subject's own name wins");
  t.ev(`io.colSubj[1] = "su_english"; renderIo()`); assert.ok(/are both set to English/.test(t.ev(`document.getElementById("ioBody").textContent`)));
  t.ev("delete io.colSubj[1]; renderIo(); ioApply()"); assert.ok(/SharePoint/.test(t.ev(`document.getElementById("ioReport").textContent`)));
  t.ev(`isLocalSource = function(){ return true; }`); imp(t, "levels", [["Name", "English"], [nm, "5D"]]); t.ev("ioApply()"); assert.ok(!/SharePoint/.test(t.ev(`document.getElementById("ioReport").textContent`)) && /on this computer/.test(t.ev(`document.getElementById("ioReport").textContent`)));
});
test("A result the import took is still there when the tracker's own workbook is opened, with a note", async () => {
  const t = await page(); t.ev(`${KINDS} state.results.push({id:"re_abs", pupilId:state.pupils[0].id, assessmentId:"as_sas", dataPointId:state.settings.dataPoints[0].id, value:"abs"}); markDirty();`);
  const r = t.j(`const r = readWorkbookBytes(workbookBytes(state)); return JSON.stringify([r.state.results.filter(function(x){ return x.value === "abs"; }).length, r.state.results.length === state.results.length, r.check.errors.length, r.check.warnings.filter(function(w){ return /abs/.test(w.msg); }).length]);`);
  assert.deepStrictEqual(r, [1, true, 0, 1]);
});
test("On the narrowest phone every button of the new year window can be reached", async () => {
  const t = await chrome({w:320}); await t.ev(`todayIso = function(){ return "2027-09-06"; }; openYearStart()`); await t.wait(200);
  const b = await t.pg.$$eval("#modalFoot .btn", (a) => a.map((x) => { const r = x.getBoundingClientRect(); return [r.left, r.right]; })); assert.ok(b.length === 2 && b.every((x) => x[0] >= 0 && x[1] <= 320), J(b));
});
(async () => { let bad = 0, n = 0; const only = process.argv[2];
  for(const x of tests){ if(only && !x.name.includes(only)) continue; n++; const t0 = Date.now(); try { await x.fn(); await close(); console.log("PASS  " + x.name + " (" + Math.round((Date.now() - t0) / 1000) + "s)"); } catch(e){ bad++; console.log("FAIL  " + x.name + "\n      " + String(e && e.stack || e).slice(0, 900)); try { await close(); } catch(z){} } }
  console.log(n - bad + " passed, " + bad + " failed"); if(browser) await browser.close(); if(srv) srv.close(); process.exit(bad ? 1 : 0); })();
