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
    if(x.pre != null && /(Faster|Slower) here|About their/.test(v)){ const k = x.beside / x.pre, w = x.names.length === x.n ? "" : x.names.length <= 3 ? " in " + and(x.names) : " averaged over " + x.names.length + " of " + x.n + " subjects"; is(v.includes(k >= 1.1 ? "Faster here" + w + " than their estimated" : k <= .9 ? "Slower here" + w + " than their estimated" : "About their estimated pace before joining" + w), "profile " + p.id + " " + J(x) + ": " + v.slice(0, 200)); } }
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
/* small made-up classes, one rule at a time */
async function rules(){
  const site = await E.seededSite(), t = await E.openSlt(site.sp), j = (c) => JSON.parse(t.ev(`(function(){ ${c} })()`)), text = (s) => t.ev(`(document.querySelector(${J(s)}) || {textContent:""}).textContent`);
  const D3 = [["d1", "Spring 2026", "2026-03-20"], ["d2", "Aut1 2026", "2026-10-16"], ["d3", "Autumn 2026", "2026-12-04"]], names = ["Bryn", "Kerra", "Tamsin", "Wren"];
  /* o.n pupils in Year 8; o.lv(i, drop) and o.tests(i, drop) give a value or nothing */
  const set = (o) => { const ps = Array.from({length:o.n || 40}, (_, i) => ({id:"q" + i, name:names[i % 4] + " Fern" + i, year:8, dob:"2013-12-31", startDate:o.start || "2023-09-01"})), lv = [], rs = [], drops = o.drops || D3, subs = o.subs || ["su_english", "su_maths"];
    ps.forEach((p, i) => drops.forEach((d) => { subs.forEach((s) => { const v = o.lv ? o.lv(i, d[0], s) : null; if(v) lv.push({id:"l" + lv.length, pupilId:p.id, subjectId:s, dataPointId:d[0], kind:"level", value:v}); }); const r = o.tests && o.tests(i, d[0]); if(r) rs.push({id:"r" + rs.length, pupilId:p.id, assessmentId:"as_t", dataPointId:d[0], value:String(r)}); }));
    t.w.__o = J({subs, ps, lv, rs, drops, cfg:o.cfg || {concernBelow:400, watchBelow:500}, ctx:o.ctx || []});
    t.ev(`(function(){ const o = JSON.parse(window.__o); todayIso = function(){ return ${J(o.today || "2026-12-29")}; }; state.settings.dataPoints = o.drops.map(function(d){ return {id:d[0], name:d[1], date:d[2], winFrom:d[3] || "", winTo:d[4] || ""}; });
      state.pupils = o.ps.map(function(p){ return Object.assign({surname:p.name.split(" ")[1], firstName:p.name.split(" ")[0], pathway:"", group:"", markers:{}}, p); }); state.leavers = []; state.curResults = o.lv; state.results = o.rs; state.baselines = []; state.qualResults = []; state.fwMarks = []; state.pathwayLogs = []; state.hidden = {}; state.gcseEarly = {}; state.gcseBySub = {};
      state.assessments = [{id:"as_t", name:"Star Blank", subject:"English", type:"scaled", active:true, cfg:o.cfg}]; state.pctx = o.ctx.map(function(x, i){ return {id:"c" + i, pupilId:"q" + x[0], kind:x[1], year:x[2], period:x[3], num:x[4]}; }); window.__subs = window.__subs || state.subjects; state.subjects = window.__subs.filter(function(s){ return o.subs.indexOf(s.id) >= 0; }); markDirty(); })()`); };
  const gov = (d) => { t.ev(`govDp = ${J(d || "d3")}; govCmp = ""; govYear = ""; switchTab("govrep"); renderGovReport()`); return text("#govBody .govlead"); };
  const home = async () => { t.ev(`switchTab("dashboard"); document.getElementById("homeHero").innerHTML = ""; heroRev = -1; renderHomeHero()`); await L.until(() => t.ev(`!!document.querySelector("#homeHero .homeband")`), 20000); return text("#homeHero .homelead"); };
  const said = async () => { const h = await home(), g = gov(); t.ev(`curSubject = ""; switchTab("cur")`); const c = t.ev(`document.querySelectorAll("#curBody .sjpc span.up, #curBody .sjpc span.down, #curBody .sjpc span.same").length`); sdOpen(); const s = text("#sdBody .povheadline"); return [h, g, c ? "" : "too soon", s].map((x) => /too soon/.test(x)); };
  const sdOpen = () => t.ev(`sdSubject = "su_english"; switchTab("subjdash"); renderSubjDash()`);
  /* when a drop can be compared: 40 pupils, English and Maths. Four pages, one answer */
  const upto = (k) => (i, d, s) => d === "d1" ? "5E" : d === "d2" ? "5D" : d === "d3" && i < k ? "5S" : null, W = [true, true, true, true], F = [false, false, false, false];
  set({lv:upto(31)}); eq(await said(), W, "31 of 40 entered: Home, Governors, Subjects and One subject all say it's too soon");
  ok(/77% entered/.test(await home()) && /77% entered/.test(gov()), "and Home and Governors give the same figure, rounded down");
  set({lv:upto(32)}); eq(await said(), F, "32 of 40: all four compare");
  set({n:400, subs:["su_english"], lv:upto(319)}); ok(/79% entered, too soon/.test(await home()) && /79% entered, too soon/.test(gov()), "79.75% is not 80% on either page");
  set({lv:upto(10), drops:D3.concat([["d4", "Spr1 2027", "2027-02-12"]]), today:"2027-02-15"}); eq(await said(), F, "once the next drop's date has come, the one before is finished");
  set({lv:upto(10), drops:D3.concat([["d4", "Spr1 2027", "2027-02-12", "2027-01-20", "2027-02-20"]]), today:"2027-01-21"}); eq(await said(), F, "or once its entry window has opened");
  const win = (to) => [D3[0], D3[1], D3[2].concat(["2026-11-20", to])];
  set({lv:upto(10), drops:win("2026-12-18")}); eq(await said(), F, "a drop whose entry window has closed is finished"); set({lv:upto(10), drops:win("2026-12-29")}); eq(await said(), W, "not while it is open");
  set({lv:upto(10)}); t.ev(`state.curResults = state.curResults.filter(function(r){ return r.dataPointId !== "d2" || +r.pupilId.slice(1) < 10; }); markDirty()`); ok(!/too soon/.test(gov("d2")), "nor is an earlier drop ever too soon, a quarter entered or not");
  set({lv:(i, d, s) => s === "su_history" ? null : upto(34)(i, d, s), subs:["su_english", "su_history"]}); eq(await said(), F, "subjects nobody enters levels in aren't waited for");
  t.ev(`state.curResults = state.curResults.filter(function(r){ return !(r.dataPointId === "d3" && +r.pupilId.slice(1) >= 20); }); state.settings.dataPoints.unshift({id:"d0", name:"Summer 2024", date:"2024-06-28"}); state.curResults.forEach(function(r){ if(+r.pupilId.slice(1) >= 20 && r.dataPointId === "d1") r.dataPointId = "d0"; else if(+r.pupilId.slice(1) >= 20) r.dataPointId = "d0"; }); markDirty()`);
  ok(!/too soon/.test(gov()), "nor a result last given two school years ago");
  /* one subject in, another not: the governors table follows Subjects, subject by subject */
  set({lv:(i, d, s) => d === "d3" && s === "su_maths" && i > 5 ? null : (d === "d1" ? "5E" : d === "d2" ? "5D" : "5S")}); gov();
  eq(j(`return JSON.stringify(Array.from(document.querySelectorAll("#govBody .govprog tbody tr")).map(function(r){ return [r.cells[0].textContent, r.cells[4].textContent === "–"]; }));`), [["English", false], ["Maths", true], ["All subjects", true]], "a subject that is in shows its change, one that isn't waits, and so does the whole");
  /* tests */
  const lv = upto(40), T = (f) => { set({lv, tests:f}); const h = gov(); return [h, text("#govBody"), text("#govBody .govband")]; };
  set({lv, tests:(i, d) => d === "d1" ? null : 300 + i * 5, cfg:{}}); gov(); let g = text("#govBody");
  ok(/40 of 40 tested this school year, no thresholds set, so not judged/.test(g) && /Star Blank: 40 pupils tested \(100% of 40\), no thresholds set, so not judged/.test(g) && !/no results yet|\b0 of 40/.test(g), "a test with no thresholds: 40 tested, not judged: " + (/How are pupils doing in the tests.{0,500}/.exec(g) || [])[0]);
  let r = T((i, d) => d === "d2" && i < 25 ? 520 : d === "d3" && i >= 5 ? (i < 15 ? 300 : 520) : null);
  ok(/Star Blank secure is down 40 points to 60% for the 25 pupils tested at both drops/.test(r[0]) && /100% to 60% for the 25 tested at both drops/.test(r[2]) && /Of the 25 pupils tested at both drops, 60% are secure now and 100% were at Aut1 2026/.test(r[1]), "different pupils tested: only those tested at both drops are compared, and it says so: " + r[0].slice(0, 200));
  r = T((i, d) => d === "d2" && i < 38 ? 520 : d === "d3" ? (i < 10 ? 300 : 520) : null); ok(/secure is down 25 points to 75%/.test(r[0]) && !/both drops/.test(r[0]), "nearly all the same pupils: everyone tested is compared");
  r = T((i, d) => d === "d2" ? (i % 2 ? 300 : 520) : null); ok(!/secure is|secure (same as|[+\u2212-]?\d+ since)/.test(r[0] + r[2]) && /no new results since Aut1 2026/.test(r[2]), "no new tests: no change is given");
  T((i, d) => d === "d1" && i < 20 ? 520 : d === "d2" && i >= 15 ? 300 : null); ok(!/secure is/.test(gov("d2")), "only 5 the same: nothing is called");
  /* RPIs: the pupils involved, and the year */
  const ctx = []; for(let i = 0; i < 40; i++){ ctx.push([i, "rpi", "2026-27", "Autumn", i < 6 ? 2 : 0]); if(i < 20) ctx.push([i, "rpi", "2025-26", "Autumn", i < 3 ? 1 : 0]); }
  set({lv, ctx}); g = gov(); ok(/12 restrictive physical interventions \(RPIs\) are recorded in Autumn, involving 6 pupils \(3 involving 3 in the same term of 2025-26\)\./.test(g), "RPIs name the pupils involved, not everyone with a nought"); ok(/recorded for 40 pupils in 2026-27 and 20 in 2025-26/.test(text("#govBody")), "and the years they are for");
  /* a rate of 1, and ties */
  t.ev(`state.settings.cur.rate = 1; markDirty()`); gov(); g = text("#govBody"); ok(/at least a level a year/.test(g) && !/1 of a level|1 level a year/.test(g), "a rate of 1 is a level a year"); t.ev(`state.settings.cur.rate = 0.8; markDirty()`);
  set({n:20, subs:["su_art", "su_english", "su_maths", "su_music", "su_pe"], lv:(i, d, s) => s === "su_maths" ? "5E" : d === "d1" ? "5E" : d === "d2" ? "5D" : "5S"});
  ok(/4 subjects are highest at 100%, Maths lowest/.test(await home()) && (gov(), /Highest: 4 subjects \(100%\)\. Lowest: Maths/.test(text("#govBody"))), "subjects that tie are counted, not picked by the alphabet: " + await home());
  /* biggest steps up, and pathway moves */
  set({n:12, subs:["su_english"], lv:(i, d) => i === 0 ? (d === "d3" ? "9S" : "FLS9") : d === "d3" ? "5S" : "5D"}); t.ev(`state.pathwayLogs = [{id:"p1", pupilId:"q1", from:"", to:"attain", ts:"2026-11-20"}, {id:"p2", pupilId:"q2", from:"attain", to:"attend", ts:"2026-11-20"}]; markDirty()`);
  await home(); g = text("#homeHero"); ok(!/FLS9 → 9S/.test(g) && /Biggest steps up/.test(g), "an impossible jump isn't a step up"); ok(/1 pathway move\b/.test(g), "a pathway logged for the first time isn't a move");
  /* the case study in words */
  const C = (f, more) => j(`const p = state.pupils[0], F = Object.assign({subs:[], att:[], rpi:[], quals:[], from:"2026-01-01", secA:0, secZ:0}, ${more || "{}"}); ${f}`);
  set({n:3, subs:["su_english"], lv});
  r = j(`const F = {subs:"ABCDEFGHI".split("").map(function(x, i){ return {su:{id:x, name:"Subject " + x}, fls:{a:1, z:i === 8 ? 1 : 3}}; })}, w = caseFlsWords(F); return JSON.stringify([w.upFew, w.up.split("FLS1 to").length - 1]);`);
  eq(r, ["Subject A (FLS1 to FLS3), Subject B (FLS1 to FLS3), Subject C (FLS1 to FLS3) and 5 more", 8], "a headline names three subjects, then how many more; the list underneath has them all");
  t.ev(`state.quals = [{id:"qq", name:"Made-up award", type:"other", active:true}]; state.qualResults = [{id:"a", pupilId:"q0", qualId:"qq", dataPointId:"d1", status:"achieved", grade:"", units:[]}, {id:"b", pupilId:"q0", qualId:"qq", dataPointId:"d2", status:"notach", grade:"", units:[]}]; markDirty()`);
  eq(j(`return JSON.stringify(caseFacts(state.pupils[0], "2026-01-01").quals.map(function(q){ return q.achieved; }));`), [false], "a qualification changed to Not achieved is not achieved");
  const dip = (a, b) => { t.ev(`state.pctx = [["2025-26", "Sum2", 80], ["2026-27", "Aut1", ${a}], ["2026-27", "Aut2", ${b}]].map(function(x, i){ return {id:"x" + i, pupilId:"q0", kind:"att", year:x[0], period:x[1], num:x[2]}; }); markDirty()`); const v = j(`const p = state.pupils[0], F = caseFacts(p, "2026-01-01"), I = caseInsights(p, F, {}, []); return JSON.stringify([I.find.some(function(x){ return x.h === "A recent dip"; }), /Worth asking/.test(JSON.stringify(I.qa)), /dipped/.test(JSON.stringify(caseHeadline(p, F)))]);`); return v; };
  eq([dip(92, 91), dip(92, 90)], [[false, false, false], [true, true, true]], "one point down is about the same; two is a dip");
  t.ev(`state.pupils[0].dob = "2013-09-10"; state.pupils[0].startDate = "2021-09-02"; markDirty(); rmsYear = ""; rmsPw = ""; rmsSub = "all"`); eq(t.ev(`ageOnEntry(state.pupils[0])`), "7y 11m", "just short of eight is 7y 11m, never 7y 12m");
  ok(!/yearsBetween\(p\.dob, p\.startDate\)/.test(t.ev("renderRms.toString()")), "and Before vs at uses the same age"); ok(/in English|, English/.test(t.ev(`cgList([{su:{name:"English"}}, {su:{name:"Maths"}}]).replace(/^/, "in ")`)) && t.ev(`cgList([{su:{name:"Science"}}])`) === "science", "English keeps its capital");
  t.close();
}
/* a new school's rate and margin */
async function starting(){
  const excel = async (ls) => { const t = L.open(E.files().slt, E.flowFor ? E.flowFor(new FakeSharePoint({}, {lists:[]})) : null, {localStorage:Object.assign({"assessmentTracker.source":"excel"}, ls)}); await L.until(() => t.ev(`typeof openSetupWizard`) === "function" && !t.ev(`document.body.classList.contains("loading")`)); await t.settle(400); return t; };
  const cur = (t) => JSON.parse(t.ev(`JSON.stringify([curCfg().rate, curCfg().tolSteps])`)), press = (t, w) => t.ev(`(function(){ const b = Array.from(document.querySelectorAll("#modalScrim button")).filter(function(x){ return x.textContent.trim() === ${J(w)}; })[0]; b.click(); })()`);
  const connect = (t) => { t.ev(`document.getElementById("ufLink").value = "https://made-up.example/flow"`); press(t, "Switch to SharePoint"); return t.lsDump()["assessmentTracker.setupKeep"]; }, schema = await E.schemaFrom(E.files().slt);
  const land = async (kept, sp) => { const t = await E.openSlt(sp || new FakeSharePoint(schema), {localStorage:{"assessmentTracker.setupKeep":kept}}); await t.settle(300); const o = cur(t); t.close(); return o; };
  let t = await excel(); t.ev(`openSetupWizard(); wiz.name = "Oakfield School"; wiz.short = "Oakfield"; wiz.source = "flow"; wizFinish();`); await t.settle(100); let kept = connect(t); t.close();
  eq(await land(kept), [1, 1], "set-up with SharePoint chosen: a level a year and the one-step margin both arrive");
  t = await excel(); t.ev(`openSetupWizard()`); press(t, "Skip set-up"); eq(cur(t), [1, 1], "set-up skipped on a brand new tracker: the same start as Standard");
  t.ev(`openSetupWizard()`); eq(t.ev(`[wiz.fresh, wiz.rate].join()`), "true,1", "and set-up can still be done later as new"); t.ev(`closeModal(true); useFlowData()`); kept = connect(t); t.close();
  ok(!!kept, "skipped, then SharePoint: the start is carried"); if(kept){ eq(await land(kept), [1, 1], "to an empty site");
    const s = await E.seededSite(), was = s.sp.lists.Settings.filter((x) => /^cur(Rate|TolSteps)$/.test(x.Title)).map((x) => +x.SettingValue); eq(await land(kept, s.sp), was, "a school with data keeps its own rate and margin"); }
  t = await excel(); t.ev(`state.pupils = [{id:"p1", name:"Bryn Fern", year:7, markers:{}}]; markDirty(); openSetupWizard()`); press(t, "Skip set-up"); eq(cur(t), [0.8, 0.5], "skipping with pupils already in changes nothing"); t.close();
}
(async () => {
  if(!process.argv[2]){ await rules(); await starting(); }
  const seeds = process.argv[2] ? process.argv[2].split(",").map(Number) : [0, 1, 2, 3];
  for(const s of seeds) await school(s ? "awkward school " + s : "ordinary school", s ? awkward(s) : awkward.enrich(E.fixture.make(), 0));
  console.log(n - fails + " passed, " + fails + " failed"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.error("FAILED", e && e.stack || e); process.exit(1); });
