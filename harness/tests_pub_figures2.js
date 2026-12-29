/* Do the headline sentences say what the figures say? A pupil's pace over all their subjects, before and here in the
   same subjects, the years closer for the subjects named, when a drop can be compared, tests on the same pupils, and
   a new school's starting rate. Then every headline figure on Home, the governors report, ten profiles and ten case
   studies is worked out again below, from the raw lists, by code that shares nothing with the tracker or recalc.js.
   Made-up pupils only.  Run: TRACKER_DIR=../out/next node tests_pub_figures2.js [seed,seed] */
"use strict";
process.env.TZ = process.env.TZ || "Europe/London";
const E = require("./env"), L = E.L, awkward = require("./awkward"), {FakeSharePoint} = require("./fakesp");
let fails = 0, n = 0; const ok = (c, m) => { n++; if(!c) fails++; console.log((c ? "ok   " : "FAIL ") + m); };
const J = JSON.stringify, eq = (a, b, m) => ok(J(a) === J(b), m + (J(a) === J(b) ? "" : ": got " + J(a) + ", expected " + J(b)));
const TODAY = new Date().toISOString().slice(0, 10);
/* ---------- the raw lists, read afresh ---------- */
function raw(lists){
  const S = {}; lists.Settings.forEach((x) => { S[x.Title] = x.SettingValue; });
  const day = (v) => { if(!v) return ""; const d = new Date(v); return /T/.test(v) ? new Date(d.getTime() + 36e5).toISOString().slice(0, 10) : v.slice(0, 10); };
  const yr = (d) => +d.slice(0, 4) - (d.slice(5, 7) < "09" ? 1 : 0), gapY = (a, b) => (new Date(b) - new Date(a)) / 31557600000, avg = (l) => l.length ? l.reduce((a, b) => a + b) / l.length : null;
  const now = parseInt(S.academicYear, 10), rate = +S.curRate, D = lists.DataDrops.map((d) => ({id:d.Title, name:d.DropName, on:day(d.DropDate), end:(JSON.parse(S["win_" + d.Title] || "{}") || {}).t || "", from:(JSON.parse(S["win_" + d.Title] || "{}") || {}).f || ""})).sort((a, b) => a.on.localeCompare(b.on)), dOf = Object.fromEntries(D.map((d) => [d.id, d]));
  const P = lists.Pupils.filter((p) => p.IsActive !== false).map((p) => ({id:p.Title, y:+p.YearGroup, from:day(p.StartDate)})), SU = lists.Subjects.filter((s) => s.IsActive !== false).map((s) => ({id:s.Title, name:s.SubjectName}));
  const small = [.2, .4, .5, .7, .8, 1.2, 1.75, 2.4, 2.9, 3.3], num = (v) => { const f = /^FLS(\d+)$/.exec(v); if(f) return small[f[1] - 1] - 4; if(v === "U") return 0; const m = /^(\d)([EDS]?)$/.exec(v); return m ? +m[1] + "ED S".replace(" ", "").indexOf(m[2] || "E") / 3 : null; };
  const cell = {}, anyGrade = {}, target = {}; lists.CurriculumResults.forEach((r) => { if(!r.CurValue) return; if(r.Kind !== "level") anyGrade[r.SubjectId] = 1; const k = r.PupilId + r.SubjectId; if(r.Kind === "target"){ target[k] = 1; return; } if(dOf[r.DataDropId]) ((cell[k] = cell[k] || {})[r.DataDropId] = cell[k][r.DataDropId] || {})[r.Kind] = r.CurValue.toUpperCase(); });
  const gcseFor = (p, s, y) => (anyGrade[s.id] || !/^(PSHE|PSE|RSHE|Reading|Phonics)/i.test(s.name)) && p.y - (now - y) >= +S.gcseFrom;
  const line = (p, s) => D.filter((d) => (cell[p.id + s.id] || {})[d.id]).map((d) => { const c = cell[p.id + s.id][d.id], G = gcseFor(p, s, yr(d.on)), k = c.actual ? "actual" : c.predicted && (G || !c.level) ? "predicted" : "level"; return {d, v:c[k], k, g:k !== "level" || (G && !/^FLS/.test(c[k])), x:num(c[k])}; }).filter((x) => x.x != null);
  const typed = {}; lists.Baselines.forEach((b) => { typed[b.PupilId + b.SubjectId] = {on:day(b.BaseDate), x:num(b.BaseValue.toUpperCase()), v:b.BaseValue.toUpperCase(), typed:true}; });
  const first = (p, s, l) => typed[p.id + s.id] || (l[0] && {on:l[0].d.on, x:l[0].x, v:l[0].v, g:l[0].g, d:l[0].d});
  /* qualifications that stand in for a subject */
  const Q = {}; lists.Qualifications.forEach((q) => { if(q.IsActive === false || !/^(btec|cg)$/.test(q.QualType)) return; const s = q.SubjectId || (/sport/i.test(q.QualName) && (SU.find((x) => x.name === "PE") || {}).id); if(s) Q[s] = q.Title; });
  const qr = (p, q, d) => lists.QualResults.filter((r) => r.PupilId === p.id && r.QualId === q && dOf[r.DataDropId] && dOf[r.DataDropId].on <= d.on).sort((a, b) => dOf[a.DataDropId].on.localeCompare(dOf[b.DataDropId].on));
  const steps = ["Level 1 Pass", "Level 1 Merit", "Level 1 Distinction", "Level 2 Pass", "Level 2 Merit", "Level 2 Distinction", "Level 2 Distinction*"], inPlace = (p, s, d) => { const l = Q[s.id] ? qr(p, Q[s.id], d) : []; return l.length && l[l.length - 1].QualStatus !== "withdrawn" ? l : null; };
  const table = (b) => { const i = [-1.67, -1, -.34, .34, 1.34, 2.34, 3.5].findIndex((m) => b <= m); return i < 0 ? 0 : 7 - i; }, july = (p, y) => (now + y - p.y + 1) + "-07-20", ks4 = +S.curKs4Rate || 1, to = (a, b) => Math.max(0, gapY(a, b));
  /* 1 on track or ahead, 0 behind, -1 well behind, null not judged */
  const mark = (p, s, d) => {
    const q = inPlace(p, s, d); if(q){ const g = q.map((r) => steps.indexOf(r.QualGrade)).filter((i) => i >= 0), z = q[q.length - 1].QualStatus; if(g.length > 1){ const m = g[g.length - 1] - g[g.length - 2]; return m > 0 ? 1 : m < 0 ? -1 : z === "atrisk" ? 0 : 1; } return {ontrack:1, entered:1, achieved:1, atrisk:0, notach:-1}[z] == null ? null : {ontrack:1, entered:1, achieved:1, atrisk:0, notach:-1}[z]; }
    const all = line(p, s), l = all.filter((x) => x.d.on <= d.on), z = l[l.length - 1]; if(!z) return null; const b = first(p, s, all);
    if((b.g && !z.g) || yr(z.d.on) < yr(d.on) || (!b.typed && b.d === z.d)) return null;
    if(z.g){ const goal = b.g ? Math.min(9, Math.round(b.x + ks4 * to(b.on, july(p, 11)))) : table(29 / 3 - b.x - rate * to(b.on, july(p, 9))), by = z.k === "actual" ? Math.floor(z.x) - goal : z.x - Math.max(0, goal - ks4 * to(z.d.on, july(p, 11))); return by >= -.5 - 1e-9 ? 1 : by >= -1.5 - 1e-9 ? 0 : -1; }
    const t = to(b.on, z.d.on); if(t < +S.curMinYears) return null; const off = Math.round((z.x - b.x - rate * t) * 30) / 10; return off >= -S.curTolSteps ? 1 : off > -S.curWellSteps ? 0 : -1; };
  const pace = (p) => { const h = [], two = []; SU.forEach((s) => { const all = line(p, s), l = all.filter((x) => !x.g), z = l[l.length - 1], b = first(p, s, all); if(!z || !b || b.g) return; const t = gapY(b.on, z.d.on); if(t < .5) return; const v = (z.x - b.x) / t; h.push(v);
      const school = gapY((now + 1 - p.y) + "-09-01", b.on); if(S.schBefore !== "0" && p.from && b.x >= 1 && Math.abs(gapY(p.from, b.on)) <= .5 && school >= .5) two.push([(b.x - 1) / school, v, s.name]); }); return {here:avg(h), n:h.length, pre:avg(two.map((x) => x[0])), beside:avg(two.map((x) => x[1])), names:two.map((x) => x[2])}; };
  const age = (p, d) => { const y = yr(d), a = Date.parse(y + "-09-01"), f = (Date.parse(d) - a) / (Date.parse((y + 1) + "-07-20") - a), g = p.y - (now - y); return g < 1 ? null : g + 2 / 3 * Math.min(1, Math.max(0, f)); };
  const inIt = (p, s, d) => { const q = inPlace(p, s, d); return q ? q.some((r) => r.DataDropId === d.id && r.QualGrade) : !!(cell[p.id + s.id] || {})[d.id]; };
  /* entered; and whether most of what is due is in, the next drop has begun or the window has shut */
  const entered = (d, ps, ss) => { let all = 0, done = 0, due = 0; ps.forEach((p) => ss.forEach((s) => { all++; const y = inIt(p, s, d), near = (x) => yr(x.on) === yr(d.on) || yr(x.on) === yr(d.on) - 1; if(y) done++; if(y || ((!p.from || p.from <= d.on) && (D.some((x) => near(x) && (cell[p.id + s.id] || {})[x.id]) || (inPlace(p, s, d) && lists.QualResults.some((r) => r.PupilId === p.id && r.QualId === Q[s.id] && dOf[r.DataDropId] && near(dOf[r.DataDropId])))))) due++; }));
    return {all, done, pc:Math.floor(100 * done / all), open:due > 0 && done / due < .8 && !(d.end && d.end < TODAY) && !D.some((x) => x.on > d.on && (x.on <= TODAY || (x.from && x.from <= TODAY)))}; };
  const share = (d, ps, ss) => { let j = 0, on = 0, well = 0; ps.forEach((p) => ss.forEach((s) => { const m = mark(p, s, d); if(m == null) return; j++; if(m === 1) on++; if(m < 0) well++; })); return {j, on, well, pc:j ? Math.round(100 * on / j) : null}; };
  const test = (a, d, ps) => { const o = {}; lists.Results.forEach((r) => { const x = dOf[r.DataDropId]; if(r.AssessmentId === a.Title && r.ResultValue && x && x.on <= d.on && yr(x.on) === yr(d.on) && ps.some((p) => p.id === r.PupilId) && (!o[r.PupilId] || o[r.PupilId].d.on < x.on)) o[r.PupilId] = {d:x, v:+r.ResultValue}; }); return o; };
  const ctx = (kind, y, t) => lists.PupilContext.filter((r) => r.CtxKind === kind && r.AcademicYear === y && r.CtxNum != null && t.includes(r.CtxPeriod) && P.some((p) => p.id === r.PupilId));
  return {S, D, P, SU, yr, gapY, avg, line, first, mark, pace, age, entered, share, test, ctx, now, lists, dOf, last:D.filter((d) => lists.CurriculumResults.some((r) => r.DataDropId === d.id && r.CurValue && r.Kind !== "target")).pop()};
}
const two = (v) => v == null ? "—" : (Math.round(v * 100) / 100).toFixed(2), years = (v) => { const r = Math.round(Math.abs(v) * 10) / 10; return r + (r === 1 ? " year" : " years"); }, and = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];

async function school(label, model){
  const t0 = Date.now(), site = await E.seededSite({model}), t = await E.openSlt(site.sp), R = raw(site.sp.lists), D = R.last, prev = R.D[R.D.indexOf(D) - 1];
  const bad = []; let c = 0; const is = (yes, what) => { c++; if(!yes) bad.push(what); }, text = (s) => t.ev(`(document.querySelector(${J(s)}) || {textContent:""}).textContent`);
  /* Home */
  t.ev(`switchTab("dashboard"); renderHomeHero()`); await L.until(() => t.ev(`!!document.querySelector("#homeHero .homeband")`), 20000);
  const home = text("#homeHero"), lead = text("#homeHero .homelead"), now = R.share(D, R.P, R.SU), was = R.share(prev, R.P, R.SU), ent = R.entered(D, R.P, R.SU), PC = {}; R.P.forEach((p) => { PC[p.id] = R.pace(p); });
  const move = (a, b, name) => a === b ? "the same as at " + name : (a > b ? "up " : "down ") + Math.abs(a - b) + " point" + (Math.abs(a - b) === 1 ? "" : "s") + " since " + name;
  is(lead.includes(now.pc + "% on track this year") && home.includes(now.on + " of " + now.j + " pupil-subjects"), "Home on track " + J(now) + ": " + lead);
  is(ent.open ? lead.includes(ent.pc + "% entered, too soon to compare") : lead.includes(move(now.pc, was.pc, prev.name)), "Home change " + J([ent, was.pc]) + ": " + lead);
  is(home.includes(ent.pc + "%" ) && home.includes(ent.done + " of " + ent.all), "Home entered " + J(ent));
  const all = R.P.map((p) => PC[p.id]).filter((x) => x.here != null), both = all.filter((x) => x.pre != null);
  is(home.includes(two(R.avg(all.map((x) => x.here))) + " levels/yr"), "Home pace here " + two(R.avg(all.map((x) => x.here))));
  is(!both.length || home.includes(both.length + (both.length === 1 ? " pupil" : " pupils") + " compared: before joining " + two(R.avg(both.map((x) => x.pre))) + " (estimated), here " + two(R.avg(both.map((x) => x.beside)))), "Home before and here");
  /* the governors report: the latest drop, and the one before it (finished, so it is compared) */
  const Y = R.now + "-" + String(R.now + 1).slice(2);
  for(const d of [D, prev]){ const w = R.D[R.D.indexOf(d) - 1], a = R.share(d, R.P, R.SU), b = R.share(w, R.P, R.SU), e = R.entered(d, R.P, R.SU);
    t.ev(`govDp = ${J(d.id)}; govCmp = ""; govYear = ""; switchTab("govrep"); renderGovReport()`); const h = text("#govBody .govlead"), g = text("#govBody"), H = h.toLowerCase();
    is(e.open ? H.includes("on latest results, " + a.pc + "% of pupil-subjects") && h.includes(e.pc + "% entered, too soon to compare levels") : !/too soon/.test(h) && H.includes(a.pc === b.pc ? "on track holds at " + a.pc + "%" : "on track is " + (a.pc > b.pc ? "up " : "down ") + Math.abs(a.pc - b.pc) + " point" + (Math.abs(a.pc - b.pc) === 1 ? "" : "s") + " to " + a.pc + "%"), "Governors " + d.name + " " + J([a, b.pc, e]) + ": " + h);
    is(g.includes(a.j + " judged"), "Governors judged " + a.j); is(!a.well || g.includes(a.well + (a.well === 1 ? " pupil-subject is" : " pupil-subjects are") + " well behind"), "Governors well behind " + a.well);
    R.lists.Assessments.filter((x) => x.IsActive !== false && /star/i.test(x.AssessmentName)).slice(0, 3).forEach((x) => { const lim = JSON.parse(x.ConfigJson).watchBelow, v = R.test(x, d, R.P), o = R.test(x, w, R.P), ids = Object.keys(v), old = Object.keys(o), same = ids.filter((i) => o[i]), sec = (m, l) => l.length ? Math.round(100 * l.filter((i) => m[i].v >= lim).length / l.length) : null;
      if(!ids.length) return is(!/ secure is /.test(h), "Governors test, nobody"); is(g.includes(ids.length + " of " + R.P.length + " tested this school year") && g.includes(sec(v, ids) + "% secure"), "Governors tested " + ids.length);
      const again = same.some((i) => o[i].d !== v[i].d), most = same.length >= .8 * Math.max(ids.length, old.length), n1 = most ? sec(v, ids) : sec(v, same), n0 = most ? sec(o, old) : sec(o, same), said = again && Math.min(ids.length, old.length) >= 10 && same.length >= 10 && Math.abs(n1 - n0) >= 2;
      is(said ? h.includes("secure is " + (n1 > n0 ? "up " : "down ") + Math.abs(n1 - n0) + " points to " + n1 + "%" + (most ? "" : " for the " + same.length + " pupils tested at both drops")) : !/ secure is (up|down)/.test(h), "Governors test change at " + d.name + " " + J([n1, n0, same.length, again]) + ": " + h); });
    if(d === D){ const rp = R.ctx("rpi", Y, ["Autumn"]), tot = rp.reduce((x, r) => x + r.CtxNum, 0), who = rp.filter((r) => r.CtxNum > 0).length; if(rp.length) is(g.includes(tot + (tot === 1 ? " RPI in" : " RPIs in")) && g.includes("involving " + who + (who === 1 ? " pupil" : " pupils")) && !/\(RPIs\) (are|is) recorded in [^.]* for \d/.test(h) && (!/ recorded in /.test(h) || h.includes("involving " + who)), "Governors RPIs " + tot + " " + who + ": " + h); } }
  /* ten profiles, ten case studies: those with a start date to compare first */
  const pick = R.P.slice().sort((a, b) => (PC[b.id].names.length > 0 && PC[b.id].names.length < PC[b.id].n) - (PC[a.id].names.length > 0 && PC[a.id].names.length < PC[a.id].n)).slice(0, 10);
  for(const p of pick){ const x = PC[p.id], v = t.ev(`(function(){ const d = document.createElement("div"); d.innerHTML = profileOverviewHtml(byId(state.pupils, ${J(p.id)})); return d.textContent; })()`), m = R.SU.map((s) => R.mark(p, s, D)).filter((k) => k != null), on = m.filter((k) => k === 1).length;
    is(!m.length || v.includes("On track" + on + " of " + m.length), "profile " + p.id + " on track " + on + " of " + m.length); const line = (/Pace here(.*?)(levels\/yr|—)/.exec(v) || [])[1];
    if(line != null && x.here != null && Math.abs(x.here) <= 3) is(line.trim() === two(x.here), "profile " + p.id + " pace " + line + " / " + two(x.here));
    if(x.pre != null && /(Faster|Slower) here|About their/.test(v)){ const k = x.beside / x.pre, w = x.names.length === x.n ? "" : " in " + (x.names.length <= 3 ? and(x.names) : x.names.length + " of " + x.n + " subjects"); is(v.includes(k >= 1.1 ? "Faster here" + w + " than their estimated" : k <= .9 ? "Slower here" + w + " than their estimated" : "About their estimated pace before joining" + w), "profile " + p.id + " " + J(x) + ": " + v.slice(0, 200)); } }
  for(const p of pick){ const z = JSON.parse(t.ev(`(function(){ const p = byId(state.pupils, ${J(p.id)}), f = caseFrom(p), F = caseFacts(p, f), H = caseHeadline(p, F), d = document.createElement("div"); d.innerHTML = caseBandHtml(p, F, []); return JSON.stringify([f, H.a + H.b, d.textContent, d.querySelector(".povkn") && Array.from(d.querySelectorAll(".povk")).map(function(k){ return k.querySelector(".povkl").textContent + ":" + k.querySelector(".povkn").textContent; }).join("|")]); })()`)), [from, h, , tiles] = z;
    const gap = [], odd = []; ["English", "Maths", "Science"].forEach((nm) => { const s = R.SU.find((q) => q.name === nm); if(!s) return; const l = R.line(p, s).filter((q) => !q.g), e = l[l.length - 1]; if(!e) return; const b = l.filter((q) => q.d.on <= from).pop(), ty = R.first(p, s, l), a = b ? {on:b.d.on, x:b.x, v:b.v} : ty.typed && ty.on <= from ? ty : {on:l[0].d.on, x:l[0].x, v:l[0].v};
      if(/^FLS/.test(a.v) && /^FLS/.test(e.v)) return; const g0 = R.age(p, a.on), g1 = R.age(p, e.d.on); if(g0 == null || g1 == null) return; if(Math.abs(e.x - a.x) > 3 * Math.max(.5, R.gapY(a.on, e.d.on))) return odd.push(nm); gap.push({nm:nm === "English" ? nm : nm.toLowerCase(), was:g0 - a.x, by:g1 - e.x - g0 + a.x}); });
    const mean = R.avg(gap.map((q) => q.by)), near = gap.filter((q) => q.by <= -.15 && q.was > 0), far = gap.filter((q) => q.by >= .15), said = /(\d[\d.]* years?) closer to age-related learning in /i.exec(h), lies = mean != null && mean <= -.15 && near.length;
    is(!!said === !!lies, "case " + p.id + " closer or not " + J(gap) + ": " + h); if(said && lies){ is(said[1] === years(R.avg(near.map((q) => q.by))) && near.every((q) => h.includes(q.nm) || h.includes("all 3 core")), "case " + p.id + " years " + J(near) + ": " + h); is(!far.length || far.every((q) => h.split(", but ")[1] && h.split(", but ")[1].includes(q.nm)), "case " + p.id + " slipped " + J(far) + ": " + h); is(tiles.includes("Closing the gap:" + years(R.avg(near.map((q) => q.by)))), "case " + p.id + " tile " + tiles); }
    odd.forEach((o) => is(/check/.test(h), "case " + p.id + " impossible " + o + ": " + h));
    if(/is faster than/.test(h)) is(PC[p.id].beside >= 1.2 * PC[p.id].pre, "case " + p.id + " faster " + J(PC[p.id]));
    const won = R.lists.Qualifications.filter((q) => { const l = R.lists.QualResults.filter((r) => r.PupilId === p.id && r.QualId === q.Title && R.dOf[r.DataDropId]).sort((a, b) => R.dOf[a.DataDropId].on.localeCompare(R.dOf[b.DataDropId].on)); return l.length && l[l.length - 1].QualStatus === "achieved"; }).length; is(!/qualifications? (is|are) achieved/i.test(h) || (won > 0 && h.includes(won === 1 ? "ualification is achieved" : won + " qualifications are achieved")), "case " + p.id + " qualifications " + won + ": " + h); }
  ok(!bad.length, label + ": " + c + " headline figures match the raw lists (" + (Date.now() - t0) + "ms)" + (bad.length ? "\n     " + bad.slice(0, 12).join("\n     ") : ""));
  t.close();
}
(async () => {
  const seeds = process.argv[2] ? process.argv[2].split(",").map(Number) : [0, 1, 2, 3];
  for(const s of seeds) await school(s ? "awkward school " + s : "ordinary school", s ? awkward(s) : awkward.enrich(E.fixture.make(), 0));
  console.log(n - fails + " passed, " + fails + " failed"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
