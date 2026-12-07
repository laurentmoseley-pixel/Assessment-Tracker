/* ===================== V42.16: Who does what =====================
   One page: every pupil (rows) and active subject (columns). Each cell is the pupil's route in that
   subject this school year:
     ""      not taking it (switched off for them: "ps:" flag, so it's left out everywhere; past data kept)
     levels  curriculum levels (or the coverage tracker, for a coverage subject)
     gcse    GCSE grades (only for a subject with a GCSE page)
     q:<id>  a qualification for that subject that replaces the level (BTEC and so on)
   Changing it sets the same things the rest of the tracker already uses: the pupil's subject flags,
   their GCSE setting for the subject, and the qualification's status at the current drop. The framework
   follows the route (see fwForSubject and fwPupilsFor). */
let wdSel = {year:"", group:""};
function whoQuals(su){ return quals().filter(function(q){ return q.active !== false && qualSubjectId(q) === su.id && qualReplaces(q); }); }
function whoRoute(p, su, ay, dp, gPage){
  if(!takesSubject(p, su, ay)) return "";
  const qf = dp ? qualForSubject(p.id, su.id, dp.id) : null;
  if(qf) return "q:" + qf.q.id;
  if(!subjIsCov(su) && gPage[su.id] && usesGcse(p, ay, su.id)) return "gcse";
  return "levels";
}
function whoOptions(su, gPage, dp){
  const o = [["", "Not taking"], ["levels", subjIsCov(su) ? "Coverage" : "Levels"]];
  if(!subjIsCov(su) && gPage[su.id]) o.push(["gcse", "GCSE"]);
  if(dp) whoQuals(su).forEach(function(q){ o.push(["q:" + q.id, qualShort(q) || q.name]); });
  return o;
}
function whoLabel(route, su){
  if(!route) return "Not taking";
  if(route === "levels") return subjIsCov(su) ? "Coverage" : "Levels";
  if(route === "gcse") return "GCSE";
  const q = byId(quals(), route.slice(2)); return q ? (qualShort(q) || q.name) : "Qualification";
}
function whoSetRoute(pid, sid, route){
  const p = byId(state.pupils, pid), su = byId(state.subjects || [], sid);
  if(!p || !su) return false;
  const ay = currentAY(), dp = latestDropForEntry(), k = pid + "|" + sid;
  const ys = subjectYears(su), inYears = !ys.length || ys.indexOf(String(yearAt(p, ay)).replace(/[^0-9]/g, "")) >= 0;
  /* leaving a qualification route: withdrawn from this drop on; its earlier records stay */
  const leaveQuals = function(keep){
    if(!dp) return;
    whoQuals(su).forEach(function(q){
      if(q.id === keep) return;
      const r = qualAt(pid, q.id, dp.id);
      if(r && r.status !== "withdrawn" && r.status !== "achieved" && r.status !== "notach") setQualResult(pid, q.id, dp.id, {status:"withdrawn"});
    });
  };
  if(!route){
    leaveQuals("");
    setHidden("pt:" + k, false);
    setHidden("ps:" + k, true);
    markDirty(); return true;
  }
  setHidden("ps:" + k, false);
  if(!inYears) setHidden("pt:" + k, true);
  if(route === "levels" || route === "gcse"){
    leaveQuals("");
    if(!subjIsCov(su)){
      state.gcseBySub = state.gcseBySub || {};
      delete state.gcseBySub[k];
      const g = usesGcse__raw(p, ay, sid);
      if(route === "gcse" && !g) state.gcseBySub[k] = ay;
      if(route === "levels" && g) state.gcseBySub[k] = "levels";
    }
  } else if(route.indexOf("q:") === 0){
    const qid = route.slice(2), q = byId(quals(), qid);
    if(!q || !dp) return false;
    leaveQuals(qid);
    const r = qualAt(pid, qid, dp.id);
    if(!r || r.status === "withdrawn") setQualResult(pid, qid, dp.id, {status:"started"});
  }
  markDirty(); return true;
}
function whoPupils(){
  return state.pupils.filter(function(p){ return (!wdSel.year || String(p.year) === wdSel.year) && (!wdSel.group || p.group === wdSel.group); })
    .sort(function(a, b){ return yearSortKey(a.year) - yearSortKey(b.year) || String(a.name).localeCompare(String(b.name)); });
}
function renderWhoDoes(){
  const host = document.getElementById("wdBody");
  if(!host || !state) return;
  const ySel = document.getElementById("wdYear"), gSel = document.getElementById("wdGroup"), yrs = {}, gs = {};
  state.pupils.forEach(function(p){ if(p.year !== "" && p.year != null) yrs[String(p.year)] = true; if(p.group) gs[p.group] = true; });
  fillSelect(ySel, Object.keys(yrs).sort(function(a, b){ return yearSortKey(a) - yearSortKey(b); }).map(function(y){ return {v:y, l:"Year " + y}; }), wdSel.year, "All years");
  fillSelect(gSel, Object.keys(gs).sort().map(function(g){ return {v:g, l:g}; }), wdSel.group, "All groups");
  wdSel.year = ySel.value; wdSel.group = gSel.value;
  const subs = (state.subjects || []).filter(function(s){ return s.active; });
  const ps = whoPupils(), ay = currentAY(), dp = latestDropForEntry(), gPage = gcsePageSubjects();
  if(!subs.length){ host.innerHTML = '<div class="empty">Add subjects first, in Settings & data.</div>'; return; }
  if(!ps.length){ host.innerHTML = '<div class="empty">No pupils match.</div>'; return; }
  const routes = {}, counts = {};
  subs.forEach(function(su){ counts[su.id] = {}; });
  ps.forEach(function(p){ subs.forEach(function(su){ const r = whoRoute(p, su, ay, dp, gPage); routes[p.id + "|" + su.id] = r; counts[su.id][r] = (counts[su.id][r] || 0) + 1; }); });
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
  host.innerHTML =
    '<p class="hint noprint" style="margin:0 0 10px">Changes save as you go. <strong>Not taking</strong> leaves the subject out for that pupil everywhere (Enter levels, sign-off, reports) and keeps what was recorded before. ' +
      'A qualification starts at ' + (dp ? esc(dp.name) : 'the current drop') + ' (status Started), and choosing another route marks it Withdrawn from then. ' +
      'The framework follows the route: the subject’s curriculum framework on levels, its GCSE framework on GCSE, none on a qualification. The grey line under each choice says which.</p>' +
    '<div class="tablewrap"><table class="wdtab"><thead><tr><th>Pupil</th><th>Yr</th>' +
      subs.map(function(su){
        return '<th class="wdsub">' + esc(su.name) + '<span class="wdcount">' + esc(countLine(su)) + '</span>' +
          '<select class="noprint" data-wdall="' + esc(su.id) + '" aria-label="Set everyone shown in ' + esc(su.name) + '"><option value="-">Set all shown…</option>' +
          whoOptions(su, gPage, dp).map(function(o){ return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join("") + '</select></th>';
      }).join("") + '</tr></thead><tbody>' +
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
          }).join("") + '</tr>';
      }).join("") + '</tbody></table></div>';
}
function whoOnChange(t){
  if(!t || !t.closest || !t.closest("#tab-whodoes")) return false;
  if(t.id === "wdYear"){ wdSel.year = t.value; renderWhoDoes(); return true; }
  if(t.id === "wdGroup"){ wdSel.group = t.value; renderWhoDoes(); return true; }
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
