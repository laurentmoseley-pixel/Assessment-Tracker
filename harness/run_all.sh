#!/bin/bash
# runs every test suite against TRACKER_DIR (default ../out/current)
export TRACKER_DIR=${TRACKER_DIR:-../out/current}
fail=0
for f in tests_save.js tests_scope.js tests_calc.js tests_checks.js tests_gcse.js tests_quals.js tests_fwdesc.js tests_fwdups.js tests_ctx.js tests_cases.js tests_govrep.js tests_gcse_crit.js tests_tri.js tests_altres.js tests_coverage.js tests_reload_race.js tests_whodoes.js tests_onepage.js tests_entrymissing.js tests_qualsgcse.js tests_integrity.js tests_overview.js tests_home.js tests_subjdash.js tests_phonics.js tests_publish.js tests_subjects.js tests_follow.js tests_lostanswer.js tests_figures.js tests_joined.js tests_threepages.js tests_wholething.js tests_pub_saving.js tests_pub_imports.js tests_pub_privacy.js tests_pub_measures.js tests_pub_governors.js tests_pub_access.js tests_pub_setup.js tests_pub_entry2.js tests_pub_figures2.js tests_pub_privacy2.js; do
  echo "### $f"; timeout 1200 node $f || fail=1
done
echo "### tests_fuzz.js"; timeout 1800 node tests_fuzz.js ${FUZZ_SEEDS:-1,2,3,4} ${FUZZ_ROUNDS:-25} || fail=1
exit $fail
