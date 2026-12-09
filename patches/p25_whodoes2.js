function whoPupils(){
  return state.pupils.filter(function(p){ return (!wdSel.year || String(p.year) === wdSel.year) && (!wdSel.group || p.group === wdSel.group); })
    .sort(function(a, b){ return yearSortKey(a.year) - yearSortKey(b.year) || String(a.name).localeCompare(String(b.name)); });
}
/* V42.17: qualifications that aren't a subject's route (not tied to an active subject, or taken alongside
   levels): a column each, Taking or Not taking, from the current drop */
function whoOtherQuals(){
  const act = {}; (state.subjects || []).forEach(function(s){ if(s.active) act[s.id] = true; });
  return quals().filter(function(q){ return q.active !== false && !(qualReplaces(q) && act[qualSubjectId(q)]); })
    .sort(function(a, b){ return qualTitle(a).localeCompare(qualTitle(b)); });
}
function whoQualOn(pid, q, dp){ const r = dp ? qualAt(pid, q.id, dp.id) : null; return !!(r && r.status !== "withdrawn"); }
function whoSetQual(pid, qid, on){
  const dp = latestDropForEntry(), q = byId(quals(), qid);
  if(!dp || !q) return false;
  const r = qualAt(pid, qid, dp.id);
  if(on){ if(!r || r.status === "withdrawn") setQualResult(pid, qid, dp.id, {status:"started"}); }
  else if(r && r.status !== "withdrawn" && r.status !== "achieved" && r.status !== "notach") setQualResult(pid, qid, dp.id, {status:"withdrawn"});
  markDirty(); return true;
}
function renderWhoDoes(){
  const host = document.getElementById("wdBody");
  if(!host || !state) return;
  const ySel = document.getElementById("wdYear"), gSel = document.getElementById("wdGroup"), sSel = document.getElementById("wdShow"), yrs = {}, gs = {};
  state.pupils.forEach(function(p){ if(p.year !== "" && p.year != null) yrs[String(p.year)] = true; if(p.group) gs[p.group] = true; });
  fillSelect(ySel, Object.keys(yrs).sort(function(a, b){ return yearSortKey(a) - yearSortKey(b); }).map(function(y){ return {v:y, l:"Year " + y}; }), wdSel.year, "All years");
  fillSelect(gSel, Object.keys(gs).sort().map(function(g){ return {v:g, l:g}; }), wdSel.group, "All groups");
  const allSubs = (state.subjects || []).filter(function(s){ return s.active; }), allQs = whoOtherQuals();
  if(sSel) fillSelect(sSel, allSubs.map(function(s){ return {v:"s:" + s.id, l:s.name}; }).concat(allQs.map(function(q){ return {v:"q:" + q.id, l:qualTitle(q)}; })), wdSel.show, "Everything");
  wdSel.year = ySel.value; wdSel.group = gSel.value; wdSel.show = sSel ? sSel.value : "";
  const subs = allSubs.filter(function(s){ return !wdSel.show || wdSel.show === "s:" + s.id; });
  const oq = allQs.filter(function(q){ return !wdSel.show || wdSel.show === "q:" + q.id; });
  const ps = whoPupils(), ay = currentAY(), dp = latestDropForEntry(), gPage = gcsePageSubjects();
  if(!allSubs.length && !allQs.length){ host.innerHTML = '<div class="empty">Add subjects first, in Settings & data.</div>'; return; }
  if(!ps.length){ host.innerHTML = '<div class="empty">No pupils match.</div>'; return; }
  const routes = {}, counts = {}, qon = {}, qcount = {};
  subs.forEach(function(su){ counts[su.id] = {}; });
  ps.forEach(function(p){ subs.forEach(function(su){ const r = whoRoute(p, su, ay, dp, gPage); routes[p.id + "|" + su.id] = r; counts[su.id][r] = (counts[su.id][r] || 0) + 1; }); });
  oq.forEach(function(q){ qcount[q.id] = 0; ps.forEach(function(p){ const on = whoQualOn(p.id, q, dp); qon[p.id + "|" + q.id] = on; if(on) qcount[q.id]++; }); });
  const countLine = function(su){
    const c = counts[su.id], bits = [];
    Object.keys(c).filter(Boolean).sort().forEach(function(r){ bits.push(c[r] + " " + whoLabel(r, su)); });
    return bits.length ? bits.join(" · ") : "Nobody";
  };
  const fwName = function(p, su, r){
    if(r === "levels" || r === "gcse"){ const fw = fwForSubject(su.id, p.id) || frameworks().filter(function(f){ return f.active !== false && f.subjectId === su.id; })[0]; return fw ? fw.name : ""; }
    if(r.indexOf("q:") === 0 && dp){ const rec = qualAt(p.id, r.slice(2), dp.id), S = rec ? QUAL_STATUS_BY[rec.status] : null; return S ? S.label : ""; }
    return "";
  };
  const qStatus = function(p, q){ const rec = dp ? qualAt(p.id, q.id, dp.id) : null, S = rec ? QUAL_STATUS_BY[rec.status] : null; return S && rec.status !== "withdrawn" ? S.label : ""; };
  const qHead = function(q){
    const su = byId(state.subjects || [], qualSubjectId(q));
    return '<th class="wdsub">' + esc(qualTitle(q)) + '<span class="wdcount">' + (su ? 'Alongside ' + esc(su.name) + ' · ' : '') + qcount[q.id] + ' taking</span>' +
      (dp ? '<select class="noprint" data-wdqall="' + esc(q.id) + '" aria-label="Set everyone shown for ' + esc(qualTitle(q)) + '"><option value="-">Set all shown…</option><option value="1">Taking</option><option value="">Not taking</option></select>' : '') + '</th>';
  };
  host.innerHTML =
    '<p class="hint noprint" style="margin:0 0 10px">Changes save as you go. <strong>Not taking</strong> leaves the subject out for that pupil everywhere (Enter levels, sign-off, reports) and keeps what was recorded before. ' +
      'A qualification starts at ' + (dp ? esc(dp.name) : 'the current drop') + ' (status Started), and choosing another route or Not taking marks it Withdrawn from then. ' +
      'The framework follows the route: the subject’s curriculum framework on levels, its GCSE framework on GCSE, none on a qualification. The grey line under each choice says which.' +
      (allQs.length ? ' Qualifications that aren’t a subject’s route have their own columns after the subjects.' : '') + '</p>' +
    '<div class="tablewrap"><table class="wdtab"><thead><tr><th>Pupil</th><th>Yr</th>' +
      subs.map(function(su){
        return '<th class="wdsub">' + esc(su.name) + '<span class="wdcount">' + esc(countLine(su)) + '</span>' +
          '<select class="noprint" data-wdall="' + esc(su.id) + '" aria-label="Set everyone shown in ' + esc(su.name) + '"><option value="-">Set all shown…</option>' +
          whoOptions(su, gPage, dp).map(function(o){ return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join("") + '</select></th>';
      }).join("") + oq.map(qHead).join("") + '</tr></thead><tbody>' +
      ps.map(function(p){
        return '<tr><td class="wdname"><button class="linkbtn" data-goto-pupil="' + esc(p.id) + '">' + esc(p.name) + '</button></td><td>' + esc(String(yearAt(p, ay))) + '</td>' +
          subs.map(function(su){
            const r = routes[p.id + "|" + su.id], cls = !r ? "wd-none" : (r === "gcse" ? "wd-gcse" : (r.indexOf("q:") === 0 ? "wd-qual" : "wd-lev"));
            const opts = whoOptions(su, gPage, dp);
            if(r && !opts.some(function(o){ return o[0] === r; })) opts.push([r, whoLabel(r, su)]);
            const fn = fwName(p, su, r);
            return '<td class="wd ' + cls + '"><select data-wd="' + esc(p.id) + '|' + esc(su.id) + '" aria-label="' + esc(p.name + ", " + su.name) + '">' +
              opts.map(function(o){ return '<option value="' + esc(o[0]) + '"' + (o[0] === r ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join("") + '</select>' +
              (fn ? '<span class="wdfw" title="' + esc(fn) + '">' + esc(fn) + '</span>' : '') + '</td>';
          }).join("") +
          oq.map(function(q){
            const on = qon[p.id + "|" + q.id], st = on ? qStatus(p, q) : "";
            return '<td class="wd ' + (on ? "wd-qual" : "wd-none") + '"><select data-wdq="' + esc(p.id) + '|' + esc(q.id) + '"' + (dp ? '' : ' disabled title="Add a data drop first"') + ' aria-label="' + esc(p.name + ", " + qualTitle(q)) + '">' +
              '<option value=""' + (on ? '' : ' selected') + '>Not taking</option><option value="1"' + (on ? ' selected' : '') + '>Taking</option></select>' +
              (st ? '<span class="wdfw">' + esc(st) + '</span>' : '') + '</td>';
          }).join("") + '</tr>';
      }).join("") + '</tbody></table></div>';
}
function whoOnChange(t){
  if(!t || !t.closest || !t.closest("#tab-whodoes")) return false;
  if(t.id === "wdYear"){ wdSel.year = t.value; renderWhoDoes(); return true; }
  if(t.id === "wdGroup"){ wdSel.group = t.value; renderWhoDoes(); return true; }
  if(t.id === "wdShow"){ wdSel.show = t.value; renderWhoDoes(); return true; }
  if(t.hasAttribute("data-wd")){
    const k = t.getAttribute("data-wd").split("|");
    const p = byId(state.pupils, k[0]), su = byId(state.subjects, k[1]);
    if(whoSetRoute(k[0], k[1], t.value)){
      const now = whoRoute(p, su, currentAY(), latestDropForEntry(), gcsePageSubjects());
      if(now !== t.value) toast(p.name + " is still on " + whoLabel(now, su) + " in " + su.name + ": they have finished it. Change it under Qualifications if that's wrong.", "");
      else toast(p.name + ": " + whoLabel(t.value, su) + " in " + su.name + ".", "ok");
    }
    renderWhoDoes(); return true;
  }
  if(t.hasAttribute("data-wdq")){
    const k = t.getAttribute("data-wdq").split("|"), p = byId(state.pupils, k[0]), q = byId(quals(), k[1]);
    if(whoSetQual(k[0], k[1], !!t.value)){
      const on = whoQualOn(k[0], q, latestDropForEntry());
      if(on !== !!t.value) toast(p.name + " has finished " + qualTitle(q) + ", so it stays. Change it under Qualifications if that's wrong.", "");
      else toast(p.name + ": " + (on ? "taking " : "not taking ") + qualTitle(q) + ".", "ok");
    }
    renderWhoDoes(); return true;
  }
  if(t.hasAttribute("data-wdqall")){
    const q = byId(quals(), t.getAttribute("data-wdqall")), v = t.value;
    if(v === "-" || !q) return true;
    t.value = "-";
    const dp = latestDropForEntry(), change = whoPupils().filter(function(p){ return whoQualOn(p.id, q, dp) !== !!v; });
    if(!change.length){ toast("Everyone shown is already " + (v ? "taking" : "not taking") + " " + qualTitle(q) + ".", ""); return true; }
    if(!confirm("Set " + change.length + " pupil" + (change.length === 1 ? "" : "s") + " to " + (v ? "taking" : "not taking") + " " + qualTitle(q) + "?")) return true;
    change.forEach(function(p){ whoSetQual(p.id, q.id, !!v); });
    const done = change.filter(function(p){ return whoQualOn(p.id, q, dp) === !!v; }).length, left = change.length - done;
    toast(done + " pupil" + (done === 1 ? "" : "s") + " now " + (v ? "taking " : "not taking ") + qualTitle(q) + "." + (left ? " " + left + " finished it and stayed on it." : ""), "ok");
    renderWhoDoes(); return true;
  }
  if(t.hasAttribute("data-wdall")){
    const sid = t.getAttribute("data-wdall"), su = byId(state.subjects, sid), route = t.value;
    if(route === "-" || !su) return true;
    const ps = whoPupils(), ay = currentAY(), dp = latestDropForEntry(), gPage = gcsePageSubjects();
    const change = ps.filter(function(p){ return whoRoute(p, su, ay, dp, gPage) !== route; });
    t.value = "-";
    if(!change.length){ toast("Everyone shown is already on " + whoLabel(route, su) + ".", ""); return true; }
    if(!confirm("Set " + change.length + " pupil" + (change.length === 1 ? "" : "s") + " to " + whoLabel(route, su) + " in " + su.name + "?")) return true;
    change.forEach(function(p){ whoSetRoute(p.id, sid, route); });
    const g2 = gcsePageSubjects(), done = change.filter(function(p){ return whoRoute(p, su, ay, dp, g2) === route; }).length, left = change.length - done;
    toast(done + " pupil" + (done === 1 ? "" : "s") + " now " + whoLabel(route, su) + " in " + su.name + "." + (left ? " " + left + " finished a qualification and stayed on it." : ""), "ok");
    renderWhoDoes(); return true;
  }
  return false;
}
/* V42.17: open Who does what at a subject or qualification, keeping the year and group chosen */
function goWhoDoes(show, year, group){
  wdSel.show = show || ""; if(year != null) wdSel.year = year || ""; if(group != null) wdSel.group = group || "";
  if(typeof closeDrawer === "function") closeDrawer();
  switchTab("whodoes");
  renderWhoDoes();          /* the page may not be stale, but its filters just changed */
}
