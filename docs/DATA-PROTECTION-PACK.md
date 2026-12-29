# Assessment Tracker: data protection pack for schools

**A draft for the school to complete with its data protection officer (DPO).** It describes how the app works. It isn't legal advice, nobody with a legal role has approved it, and it doesn't decide anything for you. Text in [square brackets] is for the school to fill in. Check it again when you change version. To set the tracker up, see the [setup guide](SETUP-GUIDE.md).

| | |
|---|---|
| School | [name] |
| Completed by, and role | [ ] |
| DPO | [name and contact] |
| Date, and next review date | [ ] |
| Version of the tracker | [shown at the foot of the menu] |
| Storage chosen | [SharePoint / Excel workbook / CSV files] |

## 1. What it is, and who is responsible
A single web page that school leaders use to track progress, with a second page, Staff entry, for teachers. There is no server run by the maker, and the maker doesn't receive your data. Your school decides what goes in, who sees it and how long it stays, so the school would normally be the controller. Microsoft provides the storage. [DPO to confirm roles, and whether anyone else, such as an IT provider or trust, has access.]

**Do you need a DPIA?** DfE's cloud standard says the DPO should carry out one for any cloud solution that stores personal data. This tool can hold sensitive data about children, so plan to do one before entering real pupils. [DPO to decide]

## 2. What data it can hold
Enter only what you will use. Every pupil needs a name; most other things are optional.

| Data | Where (SharePoint list) | Needed? | Our decision |
|---|---|---|---|
| Name, year, class | Pupils | Yes | |
| Date of birth, start date | Pupils | For progress against age and since joining | |
| UPN | Pupils | Optional; helps match imports | |
| Gender, ethnicity, education before joining | Pupils | Optional. Leave blank unless you have a stated use | |
| SEN, EHCP, autism diagnosis, EAL, pupil premium, FSM6 | Pupils | Optional | |
| Looked after, previously looked after, child protection plan, child in need, early support, social worker, special guardianship, adopted | Pupils | Optional. Consider not using them here | |
| Notes about the pupil (free text) | Pupils | Optional. Don't record safeguarding concerns | |
| Levels, grades, test results, qualifications, targets, signed-off statements | Results, CurriculumResults, Baselines, QualResults, StatementMarks | Yes, the purpose of the tool | |
| AAA pathway, reasons and notes | PathwayLog | Optional feature | |
| Attendance %, number of restrictive physical interventions (RPIs) | PupilContext | Optional | |
| Case studies and dated updates (free text) | PupilContext | Optional. Can include health and family information | |
| Governors report commentary, and which pupils were chosen | PupilContext | Optional | |
| Staff names, initials, subjects, year groups and classes, role (SLT or teacher) and school email | Settings | Name and subjects, yes. School email is optional | |
| Who entered something and when | With each result | Automatic, but see risk 5 | |

DfE says it is best practice to treat safeguarding, SEND, pupil premium, children in need and looked-after data as special category data.

**Not a safeguarding or incident record.** Keep child protection files, and the detailed record of each use of force, in the systems you use for those.

## 3. Where it goes
1. A leader or teacher types into the page in their browser.
2. **SharePoint:** the page sends it to a Power Automate flow in your Microsoft 365, which saves it in lists on your SharePoint site. **Excel or CSV:** it stays in files where you save them.
3. Copies can also exist in: the SLT browser (encrypted for SharePoint; not encrypted for Excel or CSV), flow run history, the SharePoint recycle bin and backups, and anything exported or printed.

[Confirm with IT: where your Microsoft 365 data is stored; who owns the flow; who can open the SharePoint site and flow; whether you use the school's saved copy of the file, which is what the setup guide recommends, or a web address run by someone else, where that person decides what code you run.]

## 4. Who can see what

| | SLT tracker | Staff entry |
|---|---|---|
| On screen | All pupils and all fields | Own pupils and subjects. Name, year, class, pathway, levels, results, sign-offs and AAA notes |
| Received by the browser | Everything | Results, levels, sign-offs, qualifications and AAA notes for **every** pupil, though only their own are shown. Also a class list (name, year, class, start date, pathway) and the staff list, with any school emails |
| Case studies, RPIs, attendance | Yes | Not requested |
| Care and child protection markers | Yes | Not sent. The *Pupils* list is refused by the flow in the setup guide, and the markers no longer travel with results. Results already saved in SharePoint by older versions may still carry them until SLT opens Data checks and presses **Take the markers off**. They come off older backups, workbooks and CSV files as the tracker opens them |
| SEND, EAL, pupil premium and similar markers | Yes | Not shown, but they are kept with each result SLT enters, so they reach the browser |

- Access is by a shared passphrase, not a personal sign-in. Anyone with the staff passphrase can choose any teacher's name.
- What the staff passphrase can reach is set in the flow. [IT to test: with the staff passphrase, the Pupils and PupilContext lists must both be refused.]
- Anyone with permission on the SharePoint site can open the lists directly. [List them.]
- Governors get printouts only. In the governors report and a case study with the name left out, the tracker takes out the chosen pupils' own names, and the full names of other pupils on roll or in Leavers. It can't recognise nicknames it hasn't been given, another pupil's first name alone, families or staff, so read it first.

## 5. Why you are allowed to use it (for the DPO to decide)
These are prompts, not answers.
- **Purpose:** what will you do with this that you can't do now? [ ]
- **Lawful basis (Article 6):** schools often look first at public task for teaching and assessment. Which basis applies, and which duty or power supports it? [ ]
- **Special category data (Article 9 and Schedule 1 of the Data Protection Act 2018):** which condition covers each type you will enter? Do you need an appropriate policy document? [ ]
- **Consent:** is it really a free choice for families? If not, it is unlikely to be the right basis. [ ]
- **Necessity:** could you leave out a field and still do the job? Record the reason for each sensitive field in section 2. [ ]
- **Decisions:** the app sorts pupils into on track, watch or concern by fixed rules. Who checks before anything is decided about a child? [ ]
- **Privacy notices:** do those for pupils, parents and staff cover this, including how to complain? [ ]
- **Consultation:** who have you asked: staff, SENCO, DSL, parents, pupils? [ ]

## 6. Risks and controls
Score likelihood and impact yourselves.

| # | Risk | What the app does | What the school must do | Score, owner |
|---|---|---|---|---|
| 1 | Someone who shouldn't gets in, or a leaver keeps access | Every request needs a passphrase. No named sign-in, and no multi-factor check | Different SLT and staff passphrases. Change both each term and when anyone who knew them leaves. Compare with DfE cyber standards, and ask IT about the Power Apps version, which uses school sign-in | |
| 2 | Staff see more than they need | Staff entry shows only their own pupils, but downloads more | Restrict the staff passphrase in the flow, as the setup guide shows, and test it. Give teachers only the Staff entry file. Run Data checks once after updating | |
| 3 | Data left on a shared computer | The SLT copy is encrypted, and is dropped 14 days after it was last used if nothing is unsent. The passphrase is saved if "Remember it on this computer" is ticked, and then anyone using that computer sign-in can open the tracker. **It starts unticked in the SLT tracker and ticked in Staff entry.** In the SLT tracker, **Sign out of this computer** clears the passphrase and the copy. Staff entry has no such button. There is no time-out. Staff entry keeps no pupil records, only the name chosen and, if ticked, the passphrase | Tell teachers to untick "Remember it" on shared and classroom computers, or to clear the browser's site data if it was left ticked. SLT leave it unticked there and sign out. SLT tracker on school-managed laptops only. Lock screens | |
| 4 | The flow keeps copies | Nothing: this is in Power Automate. Runs are kept for about a month by default | Turn on Secure Inputs and Outputs for the steps. Limit the flow's owners | |
| 5 | You can't show who changed what | Results record who, when and the previous value, but names and initials are chosen or typed by the person, not proved. Changes to pupil details aren't logged | Everyone sets their initials. Turn on version history for the lists and check it works | |
| 6 | Exported files go astray | None are encrypted, and most contain names. Those with care details ask first. The "no names" download replaces names with codes, but someone who knows the school could still work out who a pupil is | Agree who may export, one restricted folder and a delete-by date. Never use personal email or devices | |
| 7 | Pupils recognised in governors' papers | Uses letters, not names, but small groups and case text can identify a child | A leader reads each report first. Mark it confidential and keep it out of public papers | |
| 8 | Wrong information about a child | Data checks page finds likely mistakes. Leaders can correct everything | Name someone to check flags against your MIS each term | |
| 9 | Too much free text | Length limits only | Tell staff: facts, brief, nothing you wouldn't want the family to read, no other children's names | |
| 10 | Data lost | SharePoint recycle bin; the tracker makes a backup before it starts a new school year; dated backups you download yourself | Decide who takes backups, where, how often, and test one | |
| 11 | Breach | None | Follow your breach plan and tell the DPO at once. Change passphrases and the flow link | |

Is any high risk left after these controls? [If yes, the DPO should consider whether to consult the ICO before you start.]

## 7. How long to keep it
The app doesn't delete anything by date and doesn't record when a pupil left. Use your own approved schedule. The examples come from one council's older schools guide, so check them against your trust, council or current records management advice.

| Data | Question to settle | Our period | How to delete |
|---|---|---|---|
| Assessment data, current pupils | How many years are still useful? [example: internal results, current year + 5] | | By pupil. There is no "delete older than" button |
| Leavers | Is the record passed to the next school? Which copy is the official one? [example: secondary pupil file, date of birth + 25 years] | | Pupil list → Leavers → Delete |
| SEND details | Already in the SEND file? [example: date of birth + 25 years, then review] | | Untick it, or delete the pupil |
| Care flags | Remove as soon as they no longer apply? | | Untick. Old values may stay in version history |
| Case studies, RPI and attendance summaries | How long after they've done their job? | | Remove from the pupil page, or delete the pupil |
| Backups and exports | [suggest: term end] | | Delete the files, then empty the recycle bin |
| Flow run history | About a month by default | | Expires by itself unless IT has changed it |
| SharePoint recycle bin | 93 days, then up to 14 days in Microsoft's backups | | IT can empty the recycle bin sooner |
| Staff list | Until they leave? | | Settings & data → Staff |

**Each year:** list leavers with your MIS leaving dates, decide against the schedule, delete, and record what you did.

### Deleting a pupil everywhere
1. Decide whether you may delete: an open request, complaint, claim or inquiry can mean you must keep it.
2. SLT tracker: Pupils → Pupil list → Delete. This removes their record, results, sign-offs, notes, case study, settings and place in any governors report. Wait for "Saved".
3. Remove their name from the governors commentary and from other pupils' notes and case studies.
4. Open Data checks: it lists any rows still in SharePoint for a pupil who has been removed. Then search the lists for the pupil's name and id as a check.
5. Empty both SharePoint recycle bins, if you need it gone before 93 days.
6. Delete or replace backups, exports, saved reports and printouts. Don't restore an old backup without deleting the pupil again.
7. Open the tracker on each SLT computer so its browser copy updates. If offered "Send this browser's changes too", check first that they aren't about this pupil.
8. Allow for flow run history to expire. Record the date and who did it.

## 8. When someone asks for their data
DfE guidance says to respond within one calendar month, and that school holidays don't extend it. A parent's right to see the educational record is separate, with a shorter time limit of 15 school days in ICO guidance. [DPO to confirm which applies: academies and independent schools can differ.]

Pupil settings → **Everything held on this pupil** downloads what the tracker holds on one pupil as a workbook. With SharePoint it also lists rows about them that the tracker doesn't use, such as an older copy of a result. Add:
- governors report commentary, and other pupils' notes, that refer to them
- printouts, reports and exported files kept elsewhere
- their rows in each SharePoint list, as a check

Before release, check who is asking, whether an older pupil agrees, other people's details, and anything that could cause serious harm. Log what you searched.

**Corrections and complaints:** correct in the SLT tracker and note why. ICO guidance published in June 2026 covers a clear way to complain about data use and acknowledging a complaint within 30 days. [DPO to confirm what applies, and who handles this]

## 9. Questions for the school before you start
1. Which sensitive fields will we use, and why each one?
2. Who has the SLT passphrase? The staff one? Who changes them, and when?
3. Who owns the flow and the SharePoint site if the person who set it up leaves?
4. Has IT tested what the staff passphrase can reach, and secured the run history?
5. Is version history on for every list?
6. Will anyone use it on a shared or personal device? Is that allowed?
7. Who reads governors reports for names and small groups before they go out?
8. Who runs the yearly deletion, and where is it recorded?
9. Is it in our record of processing activities and our privacy notices?
10. What do we do if the tool stops being maintained? Who checks new versions before we use them?

## 10. Decision

| | Name | Date | Decision and conditions |
|---|---|---|---|
| DPO advice | | | |
| Headteacher | | | |
| Governors or trust, if needed | | | |

## Sources to check
- DfE, Data protection in schools: https://www.gov.uk/guidance/data-protection-in-schools
- DfE, What data protection means for schools: https://www.gov.uk/guidance/data-protection-in-schools/what-data-protection-means-for-schools
- DfE, Record keeping and management: https://www.gov.uk/guidance/data-protection-in-schools/record-keeping-and-management
- DfE, Subject access requests: https://gov.uk/guidance/data-protection-in-schools/dealing-with-subject-access-requests-sars
- DfE, Data (Use and Access) Act 2025 checklist: https://www.gov.uk/guidance/data-protection-in-schools/data-use-and-access-act-2025-duaa-compliance-checklist-for-schools
- DfE, cyber security core standard: https://www.gov.uk/guidance/meeting-digital-and-technology-standards-in-schools-and-colleges/cyber-security-core-standard
- DfE, cloud standards: https://www.gov.uk/guidance/meeting-digital-and-technology-standards-in-schools-and-colleges/cloud-solution-standards-for-schools-and-colleges
- ICO, Education information and access: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/right-of-access/education-data
- ICO, complaints law now in force: https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2026/06/new-data-protection-complaints-law-now-in-force/
- Microsoft, SharePoint deletion: https://learn.microsoft.com/en-us/sharepoint/sharepoint-data-deletion
- Microsoft, flow run history: https://learn.microsoft.com/en-us/troubleshoot/power-platform/power-automate/flow-run-issues/missing-runs-or-triggers-history-for-a-flow
- Retention examples (older, one council): https://www.milton-keynes.gov.uk/sites/default/files/2022-01/Retention_Guidelines_for_Schools_aa.pdf
