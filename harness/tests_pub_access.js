/* Reaching and using the tracker without a mouse, on a phone, and in high contrast; and Staff entry saying
   plainly what was and wasn't saved. Real Chrome with real keys, the flow answered by the fake SharePoint
   (nothing leaves the machine). Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_pub_access.js [words from a test's name] */
"use strict";
process.env.TZ = "Europe/London";
const assert = require("assert"), fs = require("fs"), http = require("http"), path = require("path");
const {chromium} = require("playwright-core");
const E = require("./env"), AXE = require.resolve("axe-core/axe.min.js");
const tests = []; const test = (name, fn) => tests.push({name, fn});
let browser = null, srv = null; const opened = [];

async function start(){
  const F = E.files();
  srv = await new Promise((res) => { const s = http.createServer((q, r) => { r.writeHead(200, {"content-type":"text/html; charset=utf-8"}); fs.createReadStream(/staff/.test(q.url) ? F.staff : F.slt).pipe(r); }).listen(0, "127.0.0.1", () => res(s)); });
  browser = await chromium.launch({executablePath:"/usr/bin/google-chrome", args:["--no-sandbox"]});
}
/* o.staff: a staff id opens Staff entry as them. The page's `net.down` cuts the connection, `net.calls` counts flow runs */
async function open(o){
  o = o || {};
  const site = o.site || await E.seededSite(), flow = E.flowFor(site.sp), net = {down:!!o.down, calls:0, wrongPass:false}, w = o.w || 1366;
  const ctx = await browser.newContext({viewport:{width:w, height:o.h || (w < 700 ? 800 : 768)}, hasTouch:w < 700, locale:"en-GB"});
  await ctx.route("**/*", async (route) => {
    const u = route.request().url();
    if(u.startsWith("http://127.0.0.1")) return route.continue();
    if(!/powerplatform\.com/.test(u) || net.down) return route.abort();
    net.calls++;
    const r = await flow.fetch(u, {body:route.request().postData()});
    return route.fulfill({status:r.status, contentType:"application/json", body:await r.text()});
  });
  const ls = o.staff ? {"assessmentTracker.staffentry.flowPass":E.STAFF_PASS, "assessmentTracker.staffentry.staffId":o.staff}
    : {"assessmentTracker.flowPass":E.PASS, "assessmentTracker.source":"flow", "assessmentTracker.who":"SLT", "assessmentTracker.setupDone":"1", "assessmentTracker.toured":"1"};
  if(o.theme) ls[o.staff ? "assessmentTracker.staffentry.theme" : "assessmentTracker.theme"] = o.theme;
  await ctx.addInitScript((l) => { if(!sessionStorage.getItem("s")){ Object.keys(l).forEach((k) => localStorage.setItem(k, l[k])); sessionStorage.setItem("s", "1"); } }, ls);
  const pg = await ctx.newPage(), errors = [], asked = []; opened.push({ctx, errors});
  pg.on("pageerror", (e) => errors.push(e.message)); pg.on("dialog", (d) => { asked.push(d.message()); (o.dismiss ? d.dismiss() : d.accept()).catch(() => {}); });
  await pg.goto("http://127.0.0.1:" + srv.address().port + (o.staff ? "/staff.html" : "/"));
  const ev = (c) => pg.evaluate((c) => window.eval(c), c);
  await pg.waitForFunction((down) => window.eval((down ? "" : "typeof sheetReady !== 'undefined' && sheetReady === true && ") + "!document.body.classList.contains('loading')"), !!o.down, {timeout:60000});
  await pg.waitForTimeout(300);
  return {pg, ev, net, asked, sp:site.sp, site,
    go:async (t) => { await ev("switchTab(" + JSON.stringify(t) + ")"); await pg.waitForTimeout(250); },
    key:async (k) => { await pg.keyboard.press(k); await pg.waitForTimeout(120); },
    at:(attr) => pg.evaluate((a) => document.activeElement && document.activeElement.getAttribute(a), attr),
    toasts:() => pg.evaluate(() => document.getElementById("toasts").textContent),
    saved:() => pg.waitForFunction(() => !window.eval("dirty || autoInFlight"), null, {timeout:30000})};
}
async function close(){ while(opened.length){ const o = opened.pop(); await o.ctx.close(); assert.deepStrictEqual(o.errors, [], "no errors on the page"); } }
const ART = "st_104", ENGLISH = "st_115";
/* the tests this school has, made so that every kind of box can be tried */
const KINDS = `["sas", "rawmark"].forEach(function(t){ if(!byId(state.assessments, "as_" + t)) state.assessments.push({id:"as_" + t, name:"Made-up " + t, subject:"English", type:t, active:true, cfg:t === "rawmark" ? {maxMark:40, concernBelow:10, watchBelow:20} : {concernBelow:85, watchBelow:90}}); }); calcRev++; renderAll();`;
const pickTest = async (t, id) => { await t.go("entry"); await t.pg.selectOption("#entryAssessment", id); await t.pg.waitForTimeout(200); };
const rows = (t) => t.pg.$$eval("#entryTable [data-entry]", (a) => a.map((x) => x.getAttribute("data-entry")));
const stored = (t, pid, aid) => t.ev(`(function(){ const r = resultFor("${pid}", "${aid}", document.getElementById("entryDataPoint").value); return r ? r.value : ""; })()`);

for(const staff of ["", ENGLISH]) for(const w of [1366, 390]) test("Test results keep the keyboard's place: " + (staff ? "Staff entry" : "SLT") + " at " + w, async () => {
  const t = await open({staff, w}); await pickTest(t, "as_read");
  let ids = await rows(t); assert.ok(ids.length > 8);
  const box = (i) => '#entryTable [data-entry="' + ids[i] + '"]';
  await t.pg.focus(box(4)); await t.pg.fill(box(4), "9.01"); await t.key("Enter");
  assert.strictEqual(await t.at("data-entry"), ids[5], "Enter goes to the next pupil");
  await t.pg.keyboard.type("9.02"); await t.key("Tab");
  assert.ok((await t.at("data-resalt") || "").startsWith(ids[5] + "|") || await t.at("data-entry") === ids[6], "Tab goes on from there, not back to the first pupil");
  await t.pg.focus(box(6)); await t.key("Control+a"); await t.pg.keyboard.type("9.03"); await t.key("Shift+Enter"); assert.strictEqual(await t.at("data-entry"), ids[5]);
  assert.deepStrictEqual([await stored(t, ids[4], "as_read"), await stored(t, ids[5], "as_read"), await stored(t, ids[6], "as_read")], ["9.01", "9.02", "9.03"]);
  /* a pick-list, typed at speed */
  await pickTest(t, "as_ta"); ids = await rows(t);
  if(ids.length > 6 && await t.pg.$eval(box(3), (x) => x.tagName) === "SELECT"){
    await t.pg.selectOption(box(3), "Expected"); await t.pg.focus(box(3)); await t.key("Enter"); assert.strictEqual(await t.at("data-entry"), ids[4]);
    await t.pg.keyboard.type("Exp"); await t.key("Tab"); await t.pg.waitForTimeout(200);
    assert.ok((await t.at("data-resalt") || "").startsWith(ids[4] + "|") || await t.at("data-entry") === ids[5], "after a pick-list too");
    assert.strictEqual(await stored(t, ids[4], "as_ta"), "Expected");
  } else assert.ok(staff, "the pick-list was tried");
});
test("A test box takes numbers only, and no more than the test is out of, on both pages", async () => {
  const t = await open(); await t.ev(KINDS);
  await pickTest(t, "as_sas"); const ids = await rows(t), box = '#entryTable [data-entry="' + ids[2] + '"]';
  await t.pg.focus(box); await t.pg.keyboard.type("96"); await t.key("Enter"); assert.strictEqual(await stored(t, ids[2], "as_sas"), "96");
  for(const bad of ["5d", "abc", "eight", "9,5"]){
    await t.pg.focus(box); await t.key("Control+a"); await t.pg.keyboard.type(bad);
    assert.strictEqual(await stored(t, ids[2], "as_sas"), "96", bad + " is not kept, nor the part typed on the way");
    await t.key("Enter"); assert.strictEqual(await t.at("data-entry"), ids[2], "stays on the box"); assert.strictEqual(await t.at("aria-invalid"), "true");
  }
  assert.ok(/not saved\. Type a number on its own, such as 95/.test(await t.toasts()), await t.toasts());
  await t.key("Control+a"); await t.pg.keyboard.type("101.5"); await t.key("Enter"); assert.strictEqual(await stored(t, ids[2], "as_sas"), "101.5"); assert.strictEqual(await t.pg.$eval(box, (x) => x.getAttribute("aria-invalid")), null);
  await t.pg.fill(box, ""); await t.key("Enter"); assert.strictEqual(await stored(t, ids[2], "as_sas"), "", "a result can still be cleared");
  await pickTest(t, "as_rawmark"); const m = '#entryTable [data-entry="' + ids[2] + '"]';
  await t.pg.focus(m); await t.pg.keyboard.type("399"); assert.strictEqual(await stored(t, ids[2], "as_rawmark"), "", "39 is not left behind"); await t.key("Tab"); await t.pg.waitForTimeout(150);
  assert.ok(/This test is marked out of 40/.test(await t.toasts())); await t.pg.fill(m, "40"); await t.pg.focus(m); await t.key("Enter"); assert.strictEqual(await stored(t, ids[2], "as_rawmark"), "40");
  /* the same box beside the level, on Levels */
  await t.go("curentry"); await t.ev(`(function(){ const e = state.subjects.filter(function(s){ return s.name === "English"; })[0]; document.getElementById("ceSubject").value = e.id; document.getElementById("ceSubject").dispatchEvent(new Event("change", {bubbles:true})); })()`); await t.pg.waitForTimeout(300);
  const sel = '#ceTable input.resin[data-resin*="|as_rawmark|"]', key = await t.pg.$eval(sel, (x) => x.getAttribute("data-resin")), k = key.split("|"), one = '#ceTable input.resin[data-resin="' + key + '"]';
  const had = () => t.ev(`(function(){ const r = resultFor("${k[0]}", "${k[1]}", "${k[2]}"); return r ? r.value : ""; })()`), was = await had();
  await t.pg.focus(one); await t.key("Control+a"); await t.pg.keyboard.type("5d"); await t.key("Enter");
  assert.strictEqual(await had(), was); assert.strictEqual(await t.at("data-resin"), key); assert.strictEqual(await t.at("aria-invalid"), "true");
  await t.key("Control+a"); await t.pg.keyboard.type("12"); await t.key("Enter"); assert.strictEqual(await had(), "12");
});
test("Pick-lists, ages and grades are left as they are", async () => {
  const t = await open();
  assert.deepStrictEqual(JSON.parse(await t.ev(`JSON.stringify([["age","8.06"],["age","10y 2m"],["band","Above"],["grade","4+"],["level","3"],["number","-3"],["sas","abc"],["rawmark","41"],["rawmark","40"],["percentile","50"]].map(function(x){ return !resWrong({type:x[0], cfg:{maxMark:40}}, x[1]); }))`)), [true, true, true, true, true, true, false, false, true, true]);
});
test("A level that isn't accepted is said in words, with the pupil's name", async () => {
  const t = await open({staff:ART}); await t.go("curentry");
  const pid = await t.pg.$eval("#ceTable .lvlin", (x) => x.getAttribute("data-pid")), box = '#ceTable .lvlin[data-pid="' + pid + '"]', name = await t.ev(`byId(state.pupils, "${pid}").name`);
  await t.pg.focus(box); await t.pg.keyboard.type("zz"); await t.key("Tab");
  assert.ok((await t.toasts()).includes(name + ": not saved. Type a level"), await t.toasts()); assert.strictEqual(await t.pg.$eval(box, (x) => x.getAttribute("aria-invalid")), "true");
  await t.pg.fill(box, "4d"); await t.pg.focus(box); await t.key("Enter"); assert.strictEqual(await t.pg.$eval(box, (x) => x.getAttribute("aria-invalid")), null);
  assert.ok(/FLS1/.test(await t.pg.textContent("#tab-curentry")), "the guide says steps below level 1 can be typed");
});
test("Sign-off boxes say whose they are and which statement", async () => {
  const t = await open({staff:ENGLISH}); await t.go("fwentry");
  const x = JSON.parse(await t.ev(`JSON.stringify((function(){ const b = document.querySelector("#fwTable [data-fwc]"), k = b.getAttribute("data-fwc").split("|"); let s = ""; (state.frameworks || []).forEach(function(f){ JSON.stringify(f, function(q, v){ if(v && v.id === k[1] && v.text) s = v.text; return v; }); }); return {label:b.getAttribute("aria-label"), name:byId(state.pupils, k[0]).name, s:s}; })())`));
  assert.ok(x.s && x.label.startsWith(x.name + ", ") && x.label.includes(x.s), JSON.stringify(x));
});
test("On a phone the pupil's name stays in view, sign-off has room, and the page you are on shows in the strip", async () => {
  const t = await open({w:390});
  for(const [tab, host] of [["curentry", "#ceTable"], ["entry", "#entryTable"], ["qualentry", "#qeTable"]]){
    await t.go(tab);
    const r = await t.pg.evaluate((h) => { const box = document.querySelector(h), tb = box.querySelector("tbody"); [box].concat([].slice.call(box.querySelectorAll("*"))).forEach((e) => { if(/auto|scroll/.test(getComputedStyle(e).overflowX)) e.scrollLeft = 400; }); const c = tb.rows[0].cells[0].getBoundingClientRect(), b = tb.rows[0].cells[2].getBoundingClientRect(); return {left:c.left, right:c.right, moved:b.left}; }, host);
    assert.ok(r.left >= 0 && r.right > 80, tab + " name in view: " + JSON.stringify(r));
  }
  await t.go("fwentry"); assert.ok(await t.pg.$eval("#fwTable .fwst", (x) => x.getBoundingClientRect().width) <= 160);
  for(const tab of ["quality", "io", "cases", "qualentry"]){
    await t.go(tab); const r = await t.pg.evaluate(() => { const s = document.getElementById("subnav"), a = s.querySelector(".on"); if(s.hidden || !a) return null; const x = a.getBoundingClientRect(), y = s.getBoundingClientRect(); return x.left >= y.left - 1 && x.right <= y.right + 1; });
    assert.notStrictEqual(r, false, tab + " is in view in the strip");
  }
});
test("No page scrolls sideways at 320, and the header fits", async () => {
  const t = await open({w:320});
  for(const tab of ["dashboard", "govrep", "entry", "aaaprog", "compare", "assessments", "curentry", "quality"]){
    await t.go(tab); assert.ok(await t.pg.evaluate(() => document.documentElement.scrollWidth) <= 321, tab);
  }
  assert.ok(await t.pg.$eval("#whoAvatar", (x) => x.getBoundingClientRect().right) <= 320);
});
for(const theme of ["light", "dark", "contrast"]) test("Words and figures can be read, and controls have names: " + theme, async () => {
  const t = await open({theme}); await t.pg.addScriptTag({path:AXE}); assert.strictEqual(await t.pg.evaluate(() => document.documentElement.getAttribute("data-theme") || "light"), theme);
  for(const tab of ["dashboard", "core", "subjdash", "quals", "rms", "pupil", "curentry", "entry", "quality"]){
    await t.go(tab);
    const v = await t.pg.evaluate(async () => (await window.axe.run(document, {runOnly:{type:"rule", values:["color-contrast", "label", "button-name", "select-name", "aria-dialog-name", "aria-required-children", "aria-allowed-role", "aria-allowed-attr", "nested-interactive", "scrollable-region-focusable"]}, resultTypes:["violations"]})).violations.map((x) => x.id + " " + x.nodes[0].target.join(" ") + " " + ((x.nodes[0].any[0] || {}).message || "")));
    assert.deepStrictEqual(v, [], tab);
  }
  /* the edge of an empty box: 3:1 against the page */
  await t.go("curentry"); const c = await t.pg.evaluate(() => { const b = [].slice.call(document.querySelectorAll("#ceTable .lvlin")).filter((x) => !x.value && x.className === "lvlin")[0]; if(!b) return null; const l = (s) => { const n = s.match(/[\d.]+/g).slice(0, 3).map((x) => { x = x / 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * n[0] + .7152 * n[1] + .0722 * n[2]; }; const e = l(getComputedStyle(b).borderTopColor), p = l(getComputedStyle(document.querySelector("#tab-curentry .panel")).backgroundColor); return (Math.max(e, p) + .05) / (Math.min(e, p) + .05); });
  assert.ok(c === null || c >= 3, "box edge " + c);
});
test("Tables sort and Home's tiles open from the keyboard", async () => {
  const t = await open(); await t.go("flags");
  const th = "#tab-flags table.sortable thead th[tabindex='0']"; await t.pg.waitForSelector(th); await t.pg.focus(th); assert.strictEqual(await t.at("aria-sort"), "none");
  await t.key("Enter"); const first = await t.pg.$eval(th, (x) => x.getAttribute("aria-sort")); assert.ok(/ascending|descending/.test(first)); await t.pg.focus(th); await t.key("Space"); assert.notStrictEqual(await t.pg.$eval(th, (x) => x.getAttribute("aria-sort")), first);
  await t.go("dashboard"); await t.pg.evaluate(() => document.querySelectorAll("#tab-dashboard details").forEach((d) => { d.open = true; }));
  const loose = await t.pg.$$eval("#tab-dashboard [data-drill], #tab-dashboard [data-goto]", (a) => a.filter((x) => x.offsetParent && x.tabIndex < 0 && !x.querySelector("button,[tabindex]") && !x.closest("[tabindex='0'][data-drill]") && !(x.closest("tr") && x.closest("tr").querySelector("button[data-drill]"))).map((x) => x.outerHTML.slice(0, 120))); assert.deepStrictEqual(loose, [], "none is for the mouse only: a bar has its counts as buttons in the same row");
  await t.pg.focus("#tab-dashboard .stat[data-goto='gaps']"); await t.key("Enter"); assert.strictEqual(await t.ev("activeTab"), "gaps");
});
test("Changing a filter keeps the keyboard's place", async () => {
  const t = await open();
  await t.go("aaa"); await t.pg.focus("#aaaYears button:nth-child(2)"); const y = await t.at("data-aaayear"); await t.key("Enter"); assert.strictEqual(await t.at("data-aaayear"), y);
  for(const [tab, id] of [["aaaprog", "progPwSel"], ["pupil", "profChartSub"]]){
    await t.go(tab); const sel = await t.pg.$("#" + id); if(!sel || (await sel.$$("option")).length < 2) assert.fail(id + " can be tried");
    await sel.evaluate((x) => { for(let d = x.closest("details"); d; d = d.parentElement.closest("details")) d.open = true; });
    await t.pg.focus("#" + id); assert.strictEqual(await t.at("id"), id); await t.key("ArrowDown"); await t.pg.waitForTimeout(250); assert.strictEqual(await t.at("id"), id);
  }
});
test("Data checks: keeping the latest of doubles says so", async () => {
  const t = await open({dismiss:true});
  await t.ev(`state.curResults = state.curResults.concat(state.curResults.filter(function(r){ return r.kind === "level" && byId(state.pupils, r.pupilId); }).slice(0, 3).map(function(r, i){ return Object.assign({}, r, {id:"dd_" + i, value:"1E"}); })); revision++; calcRev++; switchTab("dashboard"); switchTab("quality"); renderQuality();`); await t.pg.waitForTimeout(300);
  const b = await t.pg.$$eval("[data-qall]", (a) => a.map((x) => x.textContent).filter((x) => /Keep/.test(x))); assert.ok(b.length && b.every((x) => /^Keep the latest of each \(all \d+\)$/.test(x)), JSON.stringify(b));
  await t.pg.evaluate(() => { const x = [].slice.call(document.querySelectorAll("[data-qall]")).filter((x) => /Keep/.test(x.textContent))[0]; x.closest("details").open = true; x.click(); });
  assert.ok(/^Keep the latest of each for all \d+\?/.test(t.asked[0] || ""), t.asked[0]);
});
test("The side panel has a role and a name, and each page has its own title", async () => {
  const t = await open(); await t.go("flags"); const a = await t.pg.title(); await t.go("pupils"); const b = await t.pg.title();
  assert.ok(/^Flags/.test(a) || /Flags/.test(a), a); assert.notStrictEqual(a, b); assert.ok(/Assessment Tracker/.test(b));
  assert.deepStrictEqual(await t.pg.$eval("#drawer", (d) => [d.getAttribute("role"), d.getAttribute("aria-modal"), d.getAttribute("aria-labelledby")]), ["dialog", "true", "drawerTitle"]);
  const words = await t.pg.evaluate(() => document.body.textContent); assert.ok(!/UAP/.test(words.split("function ")[0]));
});
test("On a phone, work that hasn't saved is said on the screen, and it goes by itself when the connection is back", async () => {
  const t = await open({staff:ART, w:390}); await t.go("curentry"); t.net.down = true;
  const box = await t.pg.$("#ceTable .lvlin"), pid = await box.getAttribute("data-pid"); await box.fill("5D"); await box.press("Enter");
  await t.pg.waitForFunction(() => /Not saved/i.test(document.getElementById("dirtyFlag").textContent), null, {timeout:20000});
  const r = await t.pg.$eval("#dirtyFlag", (x) => { const b = x.getBoundingClientRect(); return {shown:getComputedStyle(x).display !== "none" && b.width > 200, bottom:b.bottom}; }); assert.ok(r.shown && r.bottom <= 800, JSON.stringify(r));
  /* it has given up: no more tries are booked */
  await t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } retryCount = 6;"); t.net.down = false;
  await t.pg.evaluate(() => window.dispatchEvent(new Event("online"))); await t.saved();
  assert.ok(t.sp.lists.CurriculumResults.some((x) => x.PupilId === pid && x.CurValue === "5D"));
  assert.notStrictEqual(await t.pg.$eval("#dirtyFlag", (x) => getComputedStyle(x).position), "fixed", "the bar goes once it is saved");
});
test("Staff entry doesn't blame SLT for its own saves", async () => {
  const t = await open({staff:ART}); await t.go("curentry"); const n = Math.min(4, (await t.pg.$$("#ceTable .lvlin")).length), before = t.net.calls;
  for(let i = 0; i < n; i++){ const b = (await t.pg.$$("#ceTable .lvlin"))[i]; await b.fill(i % 2 ? "4D" : "5E"); await b.press("Enter"); await t.pg.waitForTimeout(200); await t.saved(); }
  assert.ok(!/while you were working/.test(await t.pg.textContent("#bootBanner")), await t.pg.textContent("#bootBanner")); assert.ok(t.net.calls - before <= n * 4, "flow runs " + (t.net.calls - before));
});
test("Staff entry still brings in a real save by SLT", async () => {
  const t = await open({staff:ART}); await t.go("curentry");
  const at = t.sp.lists.Settings.find((x) => x.Title === "savedAt"); t.sp.update("Settings", at.Id, {SettingValue:"2031-01-01T10:00:00.000Z"});
  const b = await t.pg.$("#ceTable .lvlin"); await b.fill("6E"); await b.press("Enter"); await t.pg.waitForTimeout(200); await t.saved();
  await t.pg.waitForFunction(() => /while you were working/.test(document.getElementById("bootBanner").textContent), null, {timeout:15000});
});
test("After Not now, Save asks for the passphrase again", async () => {
  const t = await open({staff:ART}); await t.go("curentry");
  await t.ev(`passDeclined = true; window.__asked = []; (function(){ const f = flushAutoSave; flushAutoSave = function(){ window.__asked.push(passDeclined); return f.apply(this, arguments); }; const g = saveNow; saveNow = function(){ window.__asked.push(passDeclined); return g.apply(this, arguments); }; })(); handleAction("quick-save");`);
  assert.strictEqual(await t.ev("window.__asked[0]"), false);
});
test("Staff entry: a failed load and Help say what is true for staff", async () => {
  const t = await open({staff:ART, down:true}); await t.pg.waitForFunction(() => /couldn/.test(document.getElementById("bootBanner").textContent), null, {timeout:60000});
  const say = await t.pg.textContent("#bootBanner"), page = await t.pg.evaluate(() => document.querySelector("main").innerText + document.getElementById("dirtyFlag").textContent);
  assert.ok(/Your classes couldn.t be opened\. Nothing has been lost\./.test(say) && !/copy held in this browser/.test(say), say); assert.ok(!/Loading your classes|All saved/.test(page), page.slice(0, 400));
  t.net.down = false; await t.pg.click('#bootBanner [data-act="reload-page"]'); await t.pg.waitForFunction(() => window.eval("sheetReady === true && !!entryScopeIds"), null, {timeout:30000});
  await t.ev("openHelp()"); assert.ok(!/Run set-up again|60-second tour/.test(await t.pg.textContent("#modalScrim .modal, #modalScrim")));
});
test("Ctrl+Z only undoes a level where it can be seen", async () => {
  const t = await open({staff:ENGLISH}); await t.go("curentry"); const b = await t.pg.$("#ceTable .lvlin"), was = await b.inputValue(), pid = await b.getAttribute("data-pid"), sid = await b.getAttribute("data-sid"); await b.fill(was === "4D" ? "5E" : "4D"); await b.press("Enter"); await t.pg.waitForTimeout(200);
  const now = () => t.ev(`(function(){ const r = curGet(curIndex(), "${pid}", "${sid}", document.getElementById("ceDrop").value, "level"); return r ? r.value : ""; })()`), v = await now(); assert.notStrictEqual(v, was);
  await t.go("fwentry"); await t.pg.evaluate(() => document.activeElement.blur()); await t.key("Control+z"); assert.strictEqual(await now(), v, "not from Sign off");
  await t.go("curentry"); await t.pg.evaluate(() => document.activeElement.blur()); await t.key("Control+z"); assert.strictEqual(await now(), was);
});
(async () => { let bad = 0, n = 0; const only = process.argv[2]; await start();
  for(const x of tests){ if(only && !x.name.includes(only)) continue; n++; const t0 = Date.now(); try { await x.fn(); await close(); console.log("PASS  " + x.name + " (" + Math.round((Date.now() - t0) / 1000) + "s)"); } catch(e){ bad++; console.log("FAIL  " + x.name + "\n      " + String(e && e.message || e).slice(0, 700)); while(opened.length) await opened.pop().ctx.close().catch(() => {}); } }
  console.log(n - bad + " passed, " + bad + " failed"); await browser.close(); srv.close(); process.exit(bad ? 1 : 0); })();
