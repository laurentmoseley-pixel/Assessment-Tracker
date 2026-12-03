/* V42.14: a background refresh that read SharePoint before your own save landed must not put the
   older value back on your screen (the randomised test caught this: a teacher's screen and
   SharePoint disagreed after a refresh overtaken by their save). Made-up pupils only.
   Run: TRACKER_DIR=../out/current node tests_reload_race.js */
"use strict";
const E = require("./env"), L = E.L, assert = require("assert");
const tests = [];
function test(name, fn){ tests.push({name, fn}); }
async function saveClean(t){
  for(let i = 0; i < 8; i++){
    t.ev("if(retryTimer){ clearTimeout(retryTimer); retryTimer = null; } retryCount = 0; bigSaveOK = true; window.__d = false; flushAutoSave().then(function(){ window.__d = true; }, function(){ window.__d = true; });");
    await L.until(() => t.ev("window.__d === true && !autoInFlight"), 60000);
    await L.settle(30);
    if(!t.ev("dirty")) return true;
  }
  return false;
}
/* A refresh that read SharePoint before a save and whose answer arrives after it: from now on, reads
   are answered from SharePoint as it is at this moment, and the first is held back until release().
   live() puts reads back to the real thing. Saves (and the one-item check a save makes first) go
   to the real SharePoint throughout. */
function staleReads(t, sp){
  const {FakeFlow} = require("./fakesp");
  const snap = Object.assign(Object.create(Object.getPrototypeOf(sp)), sp, {lists:JSON.parse(JSON.stringify(sp.lists))});
  const then = new FakeFlow(snap, {passes:t.flow.passes, labelled:t.flow.labelled});
  const orig = t.flow.fetch.bind(t.flow), held = [];
  let released = false;
  t.flow.fetch = (u, i) => {
    let calls = []; try { calls = JSON.parse(i.body).calls || []; } catch(e){}
    const reading = calls.length && calls.every((c) => c.method === "GET") && !calls.some((c) => /savedAt/.test(decodeURIComponent(String(c.uri))));
    if(!reading) return orig(u, i);
    const p = then.fetch(u, i);
    if(released) return p;
    return new Promise((res, rej) => held.push(() => p.then(res, rej)));
  };
  return {held, release(){ released = true; held.splice(0).forEach((f) => f()); }, live(){ t.flow.fetch = orig; }};
}
const spVal = (sp, pid, sid) => { const it = (sp.lists.CurriculumResults || []).find((x) => x.PupilId === pid && x.SubjectId === sid && x.DataDropId === "dp_2026_1" && x.Kind === "level"); return it ? it.CurValue : null; };
const screenVal = (t, pid, sid) => t.ev(`(function(){ const r = state.curResults.filter(function(r){ return r.pupilId === ${JSON.stringify(pid)} && r.subjectId === ${JSON.stringify(sid)} && r.dataPointId === "dp_2026_1" && r.kind === "level"; })[0]; return r ? String(r.value) : null; })()`);

for(const who of ["staff", "slt"]){
  test((who === "staff" ? "Staff entry" : "SLT") + ": a refresh overtaken by your own save doesn't put the older level back", async () => {
    const site = await E.seededSite();
    const t = who === "staff" ? await E.openStaff(site.sp, "st_104") : await E.openSlt(site.sp);
    let pid, sid;
    if(who === "staff"){ const pairs = JSON.parse(t.ev("JSON.stringify(entryScopeIds.pairs)")); pid = Object.keys(pairs)[0]; sid = Object.keys(pairs[pid])[0]; }
    else { pid = t.ev("state.pupils[0].id"); sid = "su_maths"; }
    const set = (v) => t.ev(`setCurResult(${JSON.stringify(pid)}, ${JSON.stringify(sid)}, "dp_2026_1", "level", ${JSON.stringify(v)})`);
    set("2S"); assert.ok(await saveClean(t)); assert.strictEqual(spVal(site.sp, pid, sid), "2S");
    /* a refresh starts and reads the levels (2S) ... */
    const h = staleReads(t, site.sp);
    t.ev(`spQuietReload("")`);
    await L.until(() => h.held.length > 0, 10000);
    /* ... while its answer is on the way, the person types 4D and it saves */
    set("4D"); assert.ok(await saveClean(t)); assert.strictEqual(spVal(site.sp, pid, sid), "4D");
    /* the refresh's answer arrives late */
    h.release();
    await L.settle(300); h.live();
    await L.settle(4500);
    assert.strictEqual(screenVal(t, pid, sid), "4D", "the screen still shows what was saved");
    /* typing the older value again must reach SharePoint (it did not when the stale read became the baseline) */
    set("2S"); assert.ok(await saveClean(t));
    assert.strictEqual(spVal(site.sp, pid, sid), "2S", "SharePoint has what's on screen");
    assert.strictEqual(screenVal(t, pid, sid), "2S");
    t.close();
  });
}

test("Watching for colleagues: a check overtaken by your save is taken again, not adopted", async () => {
  const site = await E.seededSite();
  const t = await E.openStaff(site.sp, "st_104");
  const pairs = JSON.parse(t.ev("JSON.stringify(entryScopeIds.pairs)")); const pid = Object.keys(pairs)[0], sid = Object.keys(pairs[pid])[0];
  const set = (v) => t.ev(`setCurResult(${JSON.stringify(pid)}, ${JSON.stringify(sid)}, "dp_2026_1", "level", ${JSON.stringify(v)})`);
  set("3E"); assert.ok(await saveClean(t));
  /* a colleague's save shows up in the stamp, so the watcher reads everything */
  site.sp.lists.Settings.filter((x) => x.Title === "savedAt").forEach((x) => { x.SettingValue = new Date(Date.now() + 1000).toISOString(); });
  const h = staleReads(t, site.sp);
  t.ev("lastSeenSaved = 'older'; spWatchTick()");
  await L.until(() => h.held.length > 0, 10000);
  set("3S"); assert.ok(await saveClean(t));
  h.release();
  await L.settle(300); h.live();
  assert.strictEqual(screenVal(t, pid, sid), "3S");
  assert.notStrictEqual(t.ev("lastSeenSaved"), site.sp.lists.Settings.find((x) => x.Title === "savedAt").SettingValue, "the overtaken check doesn't count as having seen that save");
  /* the next check takes it again, and keeps what was saved */
  t.ev("window.__w = false; spWatchTick().then(function(){ window.__w = true; })");
  await L.until(() => t.ev("window.__w"), 10000);
  assert.strictEqual(t.ev("lastSeenSaved"), site.sp.lists.Settings.find((x) => x.Title === "savedAt").SettingValue, "taken again");
  assert.strictEqual(screenVal(t, pid, sid), "3S");
  t.close();
});

test("Reload from SharePoint: typing while it loads stops the reload rather than losing what was typed", async () => {
  const site = await E.seededSite();
  const t = await E.openSlt(site.sp);
  const pid = t.ev("state.pupils[0].id"), sid = "su_maths";
  const set = (v) => t.ev(`setCurResult(${JSON.stringify(pid)}, ${JSON.stringify(sid)}, "dp_2026_1", "level", ${JSON.stringify(v)})`);
  set("2E"); assert.ok(await saveClean(t));
  const h = staleReads(t, site.sp);
  t.ev("window.__r = false; reloadFromSheet(true).then(function(){ window.__r = true; })");
  await L.until(() => h.held.length > 0, 10000);
  set("2D"); assert.ok(await saveClean(t));
  h.live(); h.release();
  await L.until(() => t.ev("window.__r"), 10000);
  assert.strictEqual(screenVal(t, pid, sid), "2D");
  assert.strictEqual(spVal(site.sp, pid, sid), "2D");
  assert.ok(/Not reloaded/.test(t.ev("document.getElementById('dataReport').textContent")), "says why");
  /* and a reload with nothing typed still works */
  t.ev("window.__r = false; reloadFromSheet(true).then(function(){ window.__r = true; })");
  await L.until(() => t.ev("window.__r"), 10000);
  assert.ok(/Reloaded from SharePoint/.test(t.ev("document.getElementById('dataReport').textContent")));
  assert.strictEqual(screenVal(t, pid, sid), "2D");
  t.close();
});

(async () => {
  let pass = 0, fail = 0;
  for(const x of tests){
    const t0 = Date.now();
    try { await x.fn(); pass++; console.log("PASS  " + x.name + "  (" + (Date.now() - t0) + "ms)"); }
    catch(e){ fail++; console.log("FAIL  " + x.name + "\n      " + String(e && e.message || e).split("\n").slice(0, 10).join("\n      ")); }
  }
  console.log("\n" + pass + " passed, " + fail + " failed");
  process.exit(fail ? 1 : 0);
})();
