# Before other schools use this

For the owner. Nothing here has been done for you. In this order:

- [ ] **Your own live flow first.** Follow [UPDATE-LIVE-FLOW.md](UPDATE-LIVE-FLOW.md). The older expression lets the staff passphrase read the whole *Pupils* list.
- [ ] **Your flow's licence.** The *When an HTTP request is received* trigger is premium. Ask your reseller, in writing, what your school needs for the number of people using it.
- [ ] **Try the setup guide on a real tenant.** Nobody has yet. Use a new SharePoint site, a new flow and made-up pupils, and follow [SETUP-GUIDE.md](SETUP-GUIDE.md) from start to finish. Put right anything marked **[Not proven]**, then take the marks out.
- [ ] **Data protection sign-off.** Ask your DPO to read [DATA-PROTECTION-PACK.md](DATA-PROTECTION-PACK.md). It is a draft and no one with a legal role has approved it.
- [ ] **Choose a licence.** Without a licence file, other schools have no clear permission to use or change the tracker. Check whether your school or trust has rights in it, and that nothing in it belongs to someone else.
- [ ] **Decide about support.** Say in the README whether you will answer questions, and what happens if you stop maintaining it.
- [ ] **Decide who may use the web version** (`app/` and `staff/`). A school that uses it runs whatever is pushed to this repository, in pages that hold its passphrase and pupils, so you become a supplier to it. The safer choice is that each school keeps its own two files. If others may use it, turn on two-factor sign-in and protect the `main` branch, and don't host other sites on the same GitHub Pages address.
- [ ] **Update the spreadsheet library.** SheetJS 0.18.5 has two known advisories. The tracker guards against one. Version 0.20.2 or later fixes both. Replace the copy in `src/parts/c_libs.html` and run every test.
- [ ] **Your school's name.** It stays in this repository's address and in the older documents. Decide if you are content with that.

## The first release

1. Run every test (`cd harness`, `npm ci`, `npm test`). All must pass.
2. Build with no flow link. Make sure there is no `flow-url.txt` beside `build.js` and `TRACKER_FLOW_URL` isn't set, then run `node build.js out/release`. It must say **Flow link: none**.
3. Open both files on a computer that has never used the tracker. The SLT file should open on **Set up the tracker**.
4. Rebuild the web version, `app/` and `staff/`, which the front page links to: run `node tools/build-pages.js`. It never includes the flow link. Open both pages and check the version at the foot of the menu is the new one, then commit them with the release. If you skip this, the front page keeps serving the old version.
5. On GitHub, choose **Releases → Draft a new release**. Give it the version as its tag, for example `v43.18`, and attach the two files from `out/release` and the setup guide.
6. Check the draft again for a flow link or a real name. Then publish it.
7. In `README.md` and `index.html`, take out the sentence that says the first release hasn't been published yet.
