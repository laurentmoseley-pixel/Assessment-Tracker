import sys; sys.path.insert(0, "/home/claude/work/patches")
from rp import rp
F = "d_app.js"

rp(F, 'const APP_BUILD = "42.13";', 'const APP_BUILD = "42.14";')
rp(F, """/* ===== CHANGELOG =====
   V42.13""", """/* ===== CHANGELOG =====
   V42.14
   - Fix: a background refresh (picking up a colleague's save) that was still reading SharePoint when
     your own save went through could put the value from before your save back on your screen, and
     the next save compared against it, so retyping the old value didn't reach SharePoint. A refresh
     overtaken by a save or by typing is now thrown away and taken again. Found by the randomised
     test (seed 4, about one run in four); now tested directly in tests_reload_race.js.
   V42.13""")

# the read mark: bumped as a write starts and as it ends
rp(F, "let revision = 0;", """let revision = 0;
/* V42.14: a read from SharePoint that a save of ours (or typing) overtook is out of date when it
   arrives: it can hold a level as it was before that save. Such a read is not adopted but taken again. */
let spSaveSeq = 0;
function spReadMark(){ return spSaveSeq + "/" + revision; }""")

rp(F, """  const st = stamp ? [["savedAt", stamp.saved], ["savedBy", stamp.savedBy], ["appBuild", APP_BUILD]] : [];
  const pre = spIdsStale || !spIds ? spRefreshIds() : Promise.resolve();""",
"""  const st = stamp ? [["savedAt", stamp.saved], ["savedBy", stamp.savedBy], ["appBuild", APP_BUILD]] : [];
  spSaveSeq++;                               /* V42.14: any read under way is now out of date */
  const pre = spIdsStale || !spIds ? spRefreshIds() : Promise.resolve();""")
rp(F, """      return {ok:true, count:total, peeked:peeked}; },
                        function(err){ spIdsStale = true; throw err; });""",
"""      spSaveSeq++;
      return {ok:true, count:total, peeked:peeked}; },
                        function(err){ spSaveSeq++; spIdsStale = true; throw err; });""")

# the quiet refresh after a colleague's save
rp(F, """  if(dirty || autoInFlight){ if(tries < 20) setTimeout(function(){ spQuietReload(who, tries+1); }, 3000); return; }
  gs("loadState").then(function(full){
    if(dirty || autoInFlight || !full || !full.state) return;""",
"""  if(dirty || autoInFlight){ if(tries < 20) setTimeout(function(){ spQuietReload(who, tries+1); }, 3000); return; }
  const mark = spReadMark();
  gs("loadState").then(function(full){
    if(!full || !full.state) return;
    /* overtaken by a save or by typing while it read: take it again once things are quiet */
    if(dirty || autoInFlight || spReadMark() !== mark){ if(tries < 20) setTimeout(function(){ spQuietReload(who, tries+1); }, 1500); return; }""")

# the minute-by-minute watch, now one named check
rp(F, """  watchTimer = setInterval(function(){
    if(!sheetReady || dirty || autoInFlight || saveConflict) return;
    if(typeof document !== "undefined" && document.visibilityState === "hidden") return;
    gs("getStamp").then(function(r){
      if(!r || !r.saved || r.saved === lastSeenSaved || dirty || autoInFlight) return;
      return gs("loadState").then(function(full){
        if(dirty || autoInFlight || !full || !full.state) return;
        const parsed = migrate(full.state);
        if(!parsed) return;
        state = parsed;
        adoptLoaded(full);
        lastSeenSaved = state.meta.saved || null;
        markClean(); persistLocal(); renderAll();
      });
    }).catch(function(){});
  }, 60000);
}""", """  watchTimer = setInterval(spWatchTick, 60000);
}
function spWatchTick(){
  if(!sheetReady || dirty || autoInFlight || saveConflict) return Promise.resolve();
  if(typeof document !== "undefined" && document.visibilityState === "hidden") return Promise.resolve();
  const mark = spReadMark();
  return gs("getStamp").then(function(r){
    if(!r || !r.saved || r.saved === lastSeenSaved || dirty || autoInFlight) return;
    return gs("loadState").then(function(full){
      /* overtaken by a save or by typing: not adopted, and the next check takes it again */
      if(dirty || autoInFlight || spReadMark() !== mark || !full || !full.state) return;
      const parsed = migrate(full.state);
      if(!parsed) return;
      state = parsed;
      adoptLoaded(full);
      lastSeenSaved = state.meta.saved || null;
      markClean(); persistLocal(); renderAll();
    });
  }).catch(function(){});
}""")

# Reload from SharePoint (the button, and after choosing a version)
rp(F, """function reloadFromSheet(force){
  if(!hasSheet()){ report("dataReport", "This file has not been linked to SharePoint yet."); return Promise.resolve(); }
  if(!force && dirty && !confirm("You have changes that have not reached SharePoint yet. Reload from SharePoint and lose them?")) return Promise.resolve();
  setSaveChip("Loading…");
  return gs("loadState").then(function(r){
    if(r && r.user) serverUser = r.user;""",
"""function reloadFromSheet(force, tries){
  if(!hasSheet()){ report("dataReport", "This file has not been linked to SharePoint yet."); return Promise.resolve(); }
  if(!force && dirty && !confirm("You have changes that have not reached SharePoint yet. Reload from SharePoint and lose them?")) return Promise.resolve();
  setSaveChip("Loading…");
  const mark = spReadMark(), rev = revision;
  return gs("loadState").then(function(r){
    if(spReadMark() !== mark){
      /* V42.14: something was typed or saved while it read */
      if(revision !== rev){
        if(dirty) setSaveChip("Unsaved changes", true);
        report("dataReport", "Not reloaded: something was typed while it loaded, so the reload stopped to keep it. Reload again once it has saved.");
        return;
      }
      if((tries || 0) < 3) return reloadFromSheet(true, (tries || 0) + 1);
    }
    if(r && r.user) serverUser = r.user;""")
