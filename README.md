# Assessment Tracker and Staff entry

The SLT tracker and the Staff entry file, built from one source, with the test harness and the
release notes. Current version: **V43.17** (SLT tracker; Staff entry V42.17).

**Releasing without upsetting staff (from V42.17):** Staff entry locks only when `DATA_FORMAT` (in `src/parts/d_app.js`) is higher in SharePoint than in the file. Keep it at 1 unless a change would let an older Staff entry file damage data (a list or column it writes renamed or re-keyed, or values it would misread). Keep changes on the Staff entry side small; most changes belong in the SLT tracker.

Front page: **https://laurentmoseley-pixel.github.io/Assessment-Tracker/** (`index.html` and `assets/`, served by GitHub Pages from `main`, root).

**Web version:** `app/` (SLT tracker) and `staff/` (Staff entry), served from the same site and installable as apps. They're built by `node tools/build-pages.js`, always **without** the flow link, so each computer pastes it once. Data goes straight from the browser to the school's flow; nothing passes through GitHub. Rebuild and push after every release.

## Use it in your school

There are two files: `assessment_tracker_V39.html` for leaders and `assessment_tracker_staff_entry_V39.html` for teachers. They will be on the [releases page](https://github.com/laurentmoseley-pixel/Assessment-Tracker/releases). **The first release hasn't been published yet.**

1. **Try it alone.** Open the SLT file in Edge or Chrome, choose **Local Excel**, and use made-up pupils. Nothing leaves the computer.
2. **Agree it.** Work through the [data protection pack](docs/DATA-PROTECTION-PACK.md) with your data protection officer.
3. **Set it up for several people.** Whoever looks after your Microsoft 365 follows the [setup guide](docs/SETUP-GUIDE.md): a SharePoint site, a Power Automate flow and two passphrases. The flow needs a premium Power Automate licence, and every open page uses some of its daily limit. The guide has the figures.

Keep your own saved copy of both files. The web version below changes whenever this repository does, so your school wouldn't choose when, and it is run by the maker and not by you.

## About this repository

There's no pupil data here. The tests use a made-up school. Real data lives in each school's own SharePoint and
is reached through its own TrackerAPI Power Automate flow.

**The flow's link isn't in this repository** because it holds the flow's key. The build adds it from a file on your computer that is never committed (see below).

## Make the two files for school

1. Put the flow's link in a file called `flow-url.txt` next to `build.js`. It should be one line, starting `https://`.
   - Git ignores this file, so it never reaches GitHub.
2. Run:

   ```
   node build.js out/release
   ```

   This gives `out/release/assessment_tracker_V39.html` and `out/release/assessment_tracker_staff_entry_V39.html`.
3. Put each file in its own SharePoint folder: the SLT file where only leaders can open it, the Staff entry file where teachers can. The `out/` folder is never committed either.

Without `flow-url.txt`, the files still work. Each computer then pastes the link once, under **Set up → Settings & data**.

The Staff entry file differs from the SLT file in exactly four lines: the title, the app name, `COPY_ID` and `ENTRY_FILE`. The build stops if anything else differs.

## What's where

| Path | What |
|---|---|
| `src/parts/` | The source. Code is in `d_app.js`; markup and styles are in `b_body.html` and `a_head_css.html`. |
| `src/parts-41.26/` | The V41.26 original, for comparison, and to seed "saved by V41" data in the tests. |
| `patches/` | The scripts that turned V41.26 into V42.18, in order. `src/parts/` is the final source. |
| `harness/` | The tests: a fake SharePoint and flow, the made-up school, and the suites. |
| `docs/` | The [setup guide](docs/SETUP-GUIDE.md), the [data protection pack](docs/DATA-PROTECTION-PACK.md), [updating a flow you already use](docs/UPDATE-LIVE-FLOW.md), the [owner's checklist before publishing](docs/PUBLISH-CHECKLIST.md), the changelog, the in-school check (TESTING), decisions and the audit reports. |

## Tests

The tests need a build with a made-up flow link. Don't give these files to anyone.

```
node build.js out/current --fake-flow
node build.js out/baseline-41.26 src/parts-41.26 --fake-flow
cd harness
npm ci                                          # the versions the tests were written with
npm test                                        # every suite (run_all.sh): this takes a while
node compat.js                                  # data saved by V41.26 loads identically
node browser.js ../out/current ../out/browser   # needs Chrome at /usr/bin/google-chrome
```

Options:
- `LABELLED=1` makes the fake flow answer out of order, as it does with concurrency on.
- `STOPERR=1` makes the fake flow stop at its first error.
- `TRACKER_DIR` tests another build.

## Release it yourself

If you look after your own version:

1. **Change** `src/parts/`. Raise `APP_BUILD` in `d_app.js`, and add a line to `docs/CHANGELOG.md`.
2. **Build and test** as above. `npm test` must end with no failures. Then run `node compat.js` and `node browser.js`.
3. **Leave `DATA_FORMAT` at 1** unless an older Staff entry file would damage data saved by the new one. Raising it locks every older Staff entry file, so teachers need the new one the same day.
4. **Make the files:** `node build.js out/release`. Files for another school are built with no `flow-url.txt`.
5. **Take a backup** from the tracker (Settings & data, Download a dated backup), and keep both old files.
6. **Replace** the SLT file. Replace the Staff entry file only if something in it changed. Run the check in `docs/TESTING.md`.
7. **Web version**, if you use it: `node tools/build-pages.js`, then commit and push.

**To go back:** put the old files back. In the *Settings* list in SharePoint, change the **appBuild** row to the older version number, because older SLT files lock once a newer one has saved. If data was damaged, restore the backup too.

## Rules the code keeps

- No new, renamed or removed SharePoint lists or columns.
- The flow contract stays as it is: `{key, calls:[{i,method,uri,body}]}` in, an array of answers out.
- Everything saved by V41.x loads and shows identically.
- Staff entry never writes outside the teacher's own pupils and subjects.
- No new external libraries or network calls.
- Tests use made-up names only.
