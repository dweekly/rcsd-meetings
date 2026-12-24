# RCSD.info Roadmap

## Provenance and Multi-District Platform — Stack Ranked

Highest priority appears first. This list is intentionally not numbered: reorder the
bullets when priorities change. Keep only forward work here; completed work belongs
in commit messages, `CHANGELOG.md`, and the project blog.

- [ ] **Summarize meetings from the board packets as well as the transcript.** The
  figures readers care about — `$6.4M` in budget reductions, `$2.29M` returned on solar
  change orders — are written in the packet PDFs and never said aloud: measured across
  the 17 meetings since July 2025 whose summaries cite figures, 6 of 37 dollar amounts
  appear anywhere in the transcript. That is why the hand-written summaries still beat
  generated ones on their own ground, and why `generate-transcript-summaries.mjs`
  deliberately refuses to overwrite them. Pairing each transcript with the attachments of
  its highest-ranked agenda items is what would close the gap, and the time-ranking makes
  it affordable: on 2026-02-04 the top six items carry 10 attachments out of the meeting's
  69. Needs PDF text extraction and a selection rule; see `docs/TRANSCRIPT-SUMMARIES.md`.
- [ ] **Stop truncating committee transcripts mid-meeting.**
  `generate-committee-summaries.mjs` caps transcript text at 120,000 characters. A board
  meeting votes its action items at the end, so a cap removes exactly the outcomes a
  summary is for; nine board transcripts since July 2025 exceed it. The board path now
  sends the whole transcript (the largest is ~52,000 tokens, well within context). Apply
  the same to committees, or state per-committee why a cap is safe there.
- [ ] **Meeting detail pages drop the summary when two meetings share a date.**
  `scripts/build-meeting-pages.mjs` reads `summaries[m.date]`, but summaries for such
  meetings are keyed by slug (see `scripts/lib/meeting-summary-key.mjs`), so those pages
  render no summary at all. Use the shared lookup rather than the raw date.
- [ ] **Make generated-site changes small and reviewable before the next bulk
  regeneration.** Extract the remaining shared policy CSS and stable page chrome into
  release-managed assets or partials, keep authored sources distinct from generated
  outputs, evaluate building bulky `docs/` derivatives only in CI, and add a diff-budget
  check that flags repeated inline blocks or unexpectedly large generated churn. Preserve
  static no-JavaScript semantics, bilingual parity, and release-manifest coverage.
- [ ] **Prove the first Pages-only platform slice with San Mateo–Foster City.**
  Extract the shared Simbli acquisition boundary and canonical meeting contract, match
  an RCSD shadow fixture, then publish an explicitly allowlisted SMFCSD `v0` sample to
  the no-index holding Pages project. Reconcile 12 meetings across Agenda Online,
  Simbli, and YouTube; retain independent occurrence, agenda, minutes, and recording
  states; show discrepancies and record-level provenance; and measure language coverage
  per artifact. Use official menu PDFs and test a vendor feed only after the district
  links it. Require English/Spanish structural parity and no zero score in the
  `actionSafety` dimension defined by the SMFCSD expert-review rubric; require at least
  90% of the sample to pass first review without major correction; and turn every
  accepted correction into
  a source-linked generic fixture, rule, or terminology entry. Run for two board cycles
  or 30 unattended days and stay below 15 minutes of maintenance per district per month
  before onboarding Ravenswood. Keep at most three active districts until combined
  maintenance stays below 45 minutes per month.
- [ ] **Continuously refresh the official policy index.** Schedule periodic rescans of
  the GAMUT/Simbli policy portal, compare catalog and source hashes, and queue delayed
  rechecks after policies clear a second reading in a board consent agenda (for example,
  one and two weeks later). Ingest only official portal changes, retain the adopting
  meeting/item as lineage, and regenerate Spanish and summary derivatives with their
  exact LLM provenance.
- [ ] **Extend exact LLM invocation envelopes to every mutating pipeline.** Apply the
  policy contract to meeting summaries, memo/transcript translation, chapters,
  timestamp mapping, and future extraction/classification jobs; retain explicit
  historical exceptions rather than inventing missing parameters.
- [ ] **Prove configuration-only reuse with Ravenswood, then adapter contrast with
  Fresno.** Model dated source regimes and extract representative meeting, finance,
  calendar, menu, video, and language samples without publishing reconnaissance
  artifacts. Keep district quirks in source-linked configuration and fixtures rather
  than district-name branches in shared adapters.
- [ ] **Migrate the strongest deterministic datasets next.** Bring warrants, CDE, and
  SARC behind schema, source-snapshot, hash, reporting-period, and reconciliation gates.
- [ ] **Move composite facts and editorial claims out of page builders.** Give schools,
  charters, trustees, properties, calendars, and budgets record/field-group sources;
  represent calculated or plain-language assertions as reviewable derived claims.
- [ ] **Connect the full meeting lineage.** Trace portal records, agendas, packet
  attachments, video, audio, raw/slim transcripts, chapters, timestamp mappings,
  summaries, and translations with explicit lifecycle and official/derived status.
- [ ] **Generate provenance for every audience from one source.** Add bilingual source
  and methodology panels, public provenance/release JSON, and MCP provenance lookup
  without changing existing routes or requiring client migration.
- [ ] **Choose a neutral public identity only after the pilot earns permanence.** Keep
  links derived from `PUBLIC_BASE_URL` and the holding deployment excluded from search
  indexing; attach a custom domain and remove `noindex` only through an explicit
  publication decision.
- [ ] **Expand the California cohort only after the pilot contracts stabilize.** Use
  Menlo Park City and Pajaro Valley to test Diligent generations, OpenGov, CatapultCMS,
  and fragmented multilingual publishing; use Oakland/Legistar as the later high-volume
  multi-body stress test, with Dixon available for Granicus coverage.

## Annual Refresh — deferred items

Found while building the freshness guard (2026-08-19). See `docs/ANNUAL-REFRESH.md`.

- [ ] **Get the freshness probe past the district's Cloudflare legitimately.** Since
  2026-12-02 every rcsdk8.net leadership page can answer the probe with a bot challenge; the
  guard tolerates that for 14 days (`lastRun.blocked`), after which runs go red. Ask the
  district's site admin for a skip rule for the probe's user-agent or the runner's IP.
- [ ] **`npm test` rewrites tracked files under `docs/`.** `test:discovery` regenerates
  `docs/catalog*`, `docs/.well-known/api-catalog` and `docs/agents/data-schema.md`, so a
  test run leaves a dirty tree, and a careless `git checkout -- docs/` to clean it also
  reverts hand-written runbooks (happened 2026-10-18). Have the test build into a temp dir.
- [ ] **Prove year constants match the ingested data.** Several constants only move labels:
  i-Ready rows keep fields like `y2_25_26_midyear`, which `IREADY_YEAR` does not touch. A
  test should assert each constant agrees with the data it labels. (Codex plan review,
  2026-10-18.)
- [ ] **Monitor the monitor.** The freshness guard and refresh schedule only alert if the
  scheduled pipeline actually runs. Add an external heartbeat that notices when it
  hasn't (self-hosted runner down, workflow disabled).
- [ ] **Event-driven invalidation.** The refresh schedule covers annual releases. Election
  certifications, policy adoptions, calendars and safety plans change on events, not
  dates, and nothing checks them yet.
- [ ] **Validate every triage record's structure.** `tests/triage.test.mjs` checks only
  the 2026-08-26 and 2026-09-09 records in depth; it should enumerate them all and require
  each "Filed" action to name a ROADMAP entry or issue.

- [ ] **The LTEL freshness probe is blind while CDE serves a CAPTCHA.** Since 2026-10-15
  DataQuest answers scripted requests with a Radware CAPTCHA page, which the probe now
  records as unknown (PR #134), so a new LTEL year will not raise an advisory. Today this is
  a by-hand spring check (see ANNUAL-REFRESH.md). A fix would read the year list on
  `www.cde.ca.gov/ds/ad/filesltel.asp` instead, if that page stays reachable by script.
- [ ] **The MCP worker hard-codes each CDE dataset's year** (`cde/<dataset>-<year>.json` in
  `workers/mcp-server/src/index.ts`), so every bump of `CDE_DATA_YEARS` needs a matching
  edit and a worker deploy. It could read the year from a published index instead.

- [ ] **Committed `docs/` drifts from `data/`, and regenerating surfaces it in unrelated PRs.**
  The pipeline rebuilds and deploys `docs/` but never commits it, so tracked HTML falls
  behind whatever `data/` currently holds. Rebuilding on a pristine `origin/main` with no
  source changes at all already produces diffs — verified 2026-08-19. Two concrete ones:
  - Kennedy's 2025-06-25 section renders "HVAC Upgrade Projects Phase II" twice, the same
    item with the same watch URL. Board-meeting items need de-duplication before render.
  - Roosevelt's 2020-04-01 portable-rental item gets `t=258`, which lands on approval of
    the agenda rather than the bond consent item (the regenerated cache puts the first
    bond consent item at 313s). A confidently wrong video jump.

  Both predate and are independent of the freshness work. Either commit rebuilt `docs/`
  from CI so drift cannot accumulate, or stop tracking built HTML — the current halfway
  state means any PR that rebuilds inherits unrelated churn.
- [ ] **Principal headshots are not refreshed when a principal changes.** `docs/img/principals/{slug}.jpg`
  is a hand-maintained asset, so the four principals corrected on 2026-08-19 briefly had
  their predecessor's face under their name. Photos were replaced by hand from the school
  leadership pages. The probe already reads those pages and could record the portrait URL,
  making this checkable the same way the name is.
- [ ] **Bind the ~50 hand-written school years in `build-schools.mjs` to their constants.**
  `scripts/lib/school-year.mjs` now owns the years that drive URLs, file paths, and CDE
  source notes, but headings, stat bubbles, and intro copy still write years out. Each one
  needs identifying with the fact it belongs to (SPSA, LCAP, i-Ready presentation, SSC
  roster, CSSP, SARC, or the year a SARC reports on) — several are NOT the same fact even
  though they read the same today, and substituting one constant across them produced false
  provenance once already. This is a careful reading pass, not a find-and-replace, which is
  why it is its own task. A test bounds the current count so the debt cannot grow.
- [ ] **Bell schedules, district calendars, and lunch URLs** rotate each August with no clean
  machine source. Deliberately out of scope for the annual-refresh effort; verify
  opportunistically until a source exists.
- [ ] **Budget page: read the next report into it each December, March, June and
  September.** `/budget/` now describes the 2026-27 First Interim and the 2025-26
  Unaudited Actuals (`BUDGET_SOURCE`, `ACTUALS_SOURCE` in `school-year.mjs`), and
  `build-budget.mjs` refuses to build if a constant moves without its figures. The
  figures are still hand-copied from scanned PDFs into the `REVENUE_ROWS` /
  `EXPENDITURE_ROWS` / `MYP` blocks. Next: the 2026-27 Second Interim (March 2027).
- [ ] **Budget page: add the staffing trend from the 2026-10-28 HR deck.** The
  [HR and Staffing Levels Update](https://data.rcsd.info/board-packets/2026-10-28/HR-Staffing-Levels-Presentation.pdf)
  gives budgeted General Fund FTE for four years by bargaining unit (870.76 in 2023-24 to
  785.26 in 2026-27, −9.8%) next to salaries and benefits ($113.53M to $123.59M budgeted,
  before the pending settlements), plus Fund 12 and 13 personnel costs. That pairing is the
  clearest answer to "fewer staff, higher costs" and belongs beside "Rising Personnel Costs".
  The preliminary enrollment figure from the same deck is already on the page (`CENSUS_PRELIM`).
- [ ] **Budget page: replace the preliminary enrollment count with a certified one.** The
  First Interim carries none: its assumptions (p. 8) keep June's 6,239 while its state form
  (PDF p. 115) uses 6,246. The page shows both next to the preliminary 6,399
  (`CENSUS_PRELIM`, `INTERIM_STATE_ENROLLMENT`). Swap in the CALPADS figure when it posts.
- [ ] **Budget page: 2025-26 minimum state aid, $13.08M actual vs $12.86M at P-2.** The
  Unaudited Actuals book's "LCFF State Aid" ($13,077,781) is $214,269 above CDE's 2025-26
  P-2 Categorical Minimum State Aid ($12,863,512, `STATE_LCFF` in `build-budget.mjs`).
  Likely a prior-year adjustment or the Annual recertification; check the 2025-26 Annual
  exhibit when CDE posts it (about February) and say so in the revenue note if it explains it.
- [ ] **Budget page: copy kept from before the 2026 refresh without a fresh source.**
  The "$15,000-$16,000 per lost student" estimate, the Measure S "~$16 million/year" and
  the CBOC membership details carry no citation. Source or drop each.
- [ ] **Surface "data as of" dates to readers.** `schools.json.lastUpdated`,
  `trustees.json._metadata.retrieved`, `cde/*._metadata.downloadDate` and others all exist
  and are never displayed. Near-zero cost, and it makes the refresh self-auditing.

## Calendars
- [ ] Full district calendar page (not just homepage widget) with clearer visual treatment of multi-day windows (e.g. Spring Break shown as a block, not just start date)
- [ ] Per-school calendars with school-specific events layered on top of district calendar
- [ ] iCal (.ics) subscription feeds for district and per-school calendars

## School Pages — Community & Parent Links
- [ ] Surface parentLinks on school detail pages and homepage cards
- [ ] WhatsApp parent group links per school
- [ ] After-school program info affiliated by school site
- [ ] Verify Clifford Konstella link (check cliffordschoolpto.org/helpful-links)
- [ ] Get North Star Konstella signup link from PTA

## School Pages — Advisory & Special Programs
- [ ] ELAC (English Learner Advisory Committee) info per school
- [ ] DELAC (District English Learner Advisory Committee) info
- [ ] Special Education / SEPTAR info and links
- [ ] After-school programs by school site

## School Pages — Documents
- [ ] Pull Spanish-language SARCs for 2024-25 and upload to data.rcsd.info/documents/sarc/2024-25/spanish/
- [ ] Link Spanish SARCs from /escuelas/ pages (currently links to English with "(inglés)" note)

## School Pages — Board Presentations
- [ ] Kennedy and Garfield have not presented since 2023-24 — flag or investigate
- [ ] Scrape BoardDocs back to ~March 2023 to capture the missing Garfield and Kennedy presentations

## District & School Committees
- [ ] Citizens' Bond Oversight Committee (CBOC) — membership, meeting dates, agendas, minutes
  - Measure S bond committee; Alan Hansen approved as taxpayer rep Dec 2025
  - Should have its own page or section on district page
- [ ] School Site Councils (SSCs) — scrape and index meeting agendas, minutes, and materials per school
  - Currently "Coming soon" on school pages
  - SSCs approve CSSPs and SPSAs; membership is public record
  - Subject to Greene Act (Ed Code 35147): 72-hour agenda posting, open meetings, 3-year record retention
  - Known sources: Taft has Google Docs (https://docs.google.com/document/d/1YsMiY6CFhrxRX9ploZViPZqy4UigzYUTZMVYTf53VdI/); Kennedy has Sept/Oct 2023 on website; Orion has a public Google Drive folder at https://drive.google.com/drive/folders/1ZM8gRkBjer18QwlvNG_pEKOYmgFmwRZa (anonymously scrapable, per Board President 2026-04-20); MIT has placeholder pages only
  - Most schools have no publicly visible SSC documentation
- [ ] DELAC (District English Learner Advisory Committee) — scrape and index meeting agendas, minutes, presentations
  - District page: rcsdk8.net DELAC page has 2025-26 schedule (9 meetings), but only Aug 2025 docs posted
  - Aug 2025 meeting has agenda, minutes, and presentation in both EN and ES — good model
  - Need to get historical meeting documents and ongoing minutes
- [ ] ELAC (English Learner Advisory Committee) — per-school meeting agendas, minutes, materials
  - Required at schools with 21+ EL students (5 CCR 11308); all RCSD schools likely qualify
  - Subject to Greene Act like SSCs
  - Taft is only school with any ELAC info on website (meets 5x/year, one date listed)
  - No other school has visible ELAC documentation
- [ ] District Advisory Committee (DAC) — LCAP advisory body
- [ ] Special Education Community Advisory Committee (CAC/SEPTAR)
- [ ] PTO/PTA board members and meeting schedules per school

## CDE Data Pulls

### Tier 1 — High value, per-school, current
- [ ] ELPAC Results — EL proficiency levels (1-4) per school (2023-24)
  - Source: https://caaspp-elpac.cde.ca.gov/caaspp/ (Research File List, ELPAC test type)
- [ ] ELAS/LTEL Data — Long-term English Learner counts + reclassification per school/grade (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filesltel.asp
  - Critical for equity: shows students stuck as EL for 6+ years
- [ ] Staff Race/Ethnicity — Official CDE teacher diversity per school (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filesstre.asp
  - More authoritative than local HR briefings, enables multi-year trending
- [ ] Staff Experience — New vs veteran teacher distribution per school (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filesstex.asp
- [ ] Student/Staff Ratios — Class sizes, counselor ratios per school (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filesstrat.asp
- [ ] Chronic Absenteeism (disaggregated) — Demographic breakdown beyond Dashboard headline (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filesabd.asp
  - Reveals equity gaps (e.g. 15% overall but 25% among SED students)

### Tier 2 — Valuable supplemental
- [ ] Suspension Data (disaggregated) — Demographic breakdown of discipline (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filessd.asp
- [ ] Stability Rate — Student mobility/retention rates per school (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filessr.asp
- [ ] FRPM Data — Multi-year poverty trend analysis, 14 years of history (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filessp.asp (XLSX format)
- [ ] Census Day Enrollment (full disaggregation) — Grade × race enrollment detail (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filesenrcensus.asp
- [ ] Staff Education Level — % of teachers with advanced degrees per school (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/filessted.asp
- [ ] EL by Grade and Language — EL enrollment by home language per school (2024-25)
  - Source: https://www.cde.ca.gov/ds/ad/fileselsch.asp

### Tier 3 — Lower priority or limited availability
- [ ] Physical Fitness Test (PFT/FITNESSGRAM) — 5th/7th grade fitness results per school
  - Source: https://dq.cde.ca.gov/dataquest/PhysFit/ (query tool only, no bulk download post-2019)
- [ ] CA Healthy Kids Survey (CHKS) — School climate, safety, connectedness
  - Source: https://calschls.org/reports-data/query-chks/
  - Likely district-level only for public access; per-school may require district auth
- [ ] Historical Enrollment (1981-2022) — Long-term enrollment trends
  - Source: https://www.cde.ca.gov/ds/ad/fileshistenr8122.asp
- [ ] Homeless Student Enrollment — Per-school by dwelling type (heavily suppressed)
  - Source: https://www.cde.ca.gov/ds/ad/fileshse.asp
- [ ] OCR Civil Rights Data Collection (CRDC) — Only source for per-school 504 plan counts
  - Source: https://ocrdata.ed.gov/ (most recent: 2020-21, lags ~5 years)
- [ ] Board SpEd Study Report — Detailed per-school SpEd analysis from external consultant
  - April 2024: https://go.boarddocs.com/ca/redwood/Board.nsf/files/D422AX010F7C/$file/Redwood%20City%20SD%20Special%20Education%20Study%20Report.pdf
  - May 2025 update: https://go.boarddocs.com/ca/redwood/Board.nsf/files/DGVSN2736D8B/$file/05_25%20Special%20Education%20Study%20Implementation%20Update%20-%20Board%20Presentation.pdf

## Board Meetings — Public Engagement Tip Boxes
- [ ] **"So you'd like to speak at a board meeting?"** — tip box explaining how to submit a speaker card (online form links for EN/ES, in-person process, time limits, what to expect, Zoom raise-hand for remote)
- [ ] **"So you'd like a topic discussed at a future board meeting?"** — tip box explaining how to request agenda items (contact board members/superintendent, submit written communications, attend public comment to raise the topic, "Other Business/Suggested Items for Future Agenda" section)
- Should appear on the meetings page as collapsible cards near the top
- Bilingual (English + Spanish)

## Board Meetings — Historical Data
- [ ] Scrape BoardDocs back to ~March 2023 (currently starts March 2024)
  - Would capture: Garfield Nov 2023 presentation, Kennedy Nov 2023 presentation, full 2023-24 school year
  - BoardDocs is client-side Angular; need to hit API endpoints or use headful browser
  - Enables multi-year trending of board actions per school
- [ ] Pre-April 2020 BoardDocs backfill (agenda-only, no video) — 2019-2020 school year meetings exist in BoardDocs but YouTube recordings only start April 2020 (first COVID virtual meeting)
- [ ] Add "comprehensive from" statement on meetings page — clearly state April 2020 as start of full coverage (agenda + video + transcript), with agenda-only for earlier meetings if/when backfilled
- [ ] Backfill board packet PDFs for pre-June 2025 meetings — currently only 22 recent meetings have downloaded attachments; 167 older meetings have metadata links but no archived PDFs. BoardDocs links may break; good candidate for trogdor batch job
- [ ] **Snapshot external (non-Simbli) attachment links** — some agenda attachments are bare hrefs to third-party hosts rather than Simbli-hosted PDFs (e.g. 2026-08-10's county Investment/Compliance Reports on smcgov.org, and a bit.ly link to the NPS/NPA approved rate sheets), so `download-board-packets.mjs` correctly skips them and the packet archive isn't self-contained. Teach the downloader (or a sibling step) to capture these URLs too, clearly labeled as third-party captures with fetch date + source URL, so the archive survives link rot — bit.ly redirects especially can break or be repointed silently

## Board Meetings — Lifecycle States

A meeting progresses through distinct states, each with different data confidence:

1. **Scheduled** (weeks/months out): On governance calendar. We know the date and can provisionally describe planned topics at a high level. Calendar widget shows: date, "Board Meeting", high-level preview if available.
2. **Agendized** (Friday before Wed meeting): Public agenda posts. Now concrete what will formally be discussed. Show: agenda link, one-sentence summary of key items, any attachments.
3. **Live** (during the ~2hr meeting): Prominently display Zoom join link. This should be the most visible state — a parent checking the site during a meeting should immediately see how to join.
4. **Awaiting Recording** (0-3 days after): Meeting happened but no video yet. We know what was agendized but not what actually transpired. Show: agenda-based summary with language like "Scheduled to discuss..." rather than "Discussed...". Any attendee notes or live observations could supplement.
5. **Recorded** (2-3 days after): YouTube video posts. From detailed ASR analysis we can understand what transpired, but this is unofficial. Show: video link, AI-generated summary with caveat.
6. **Minutes Approved** (~1 month later): Formal minutes approved at a subsequent meeting. High confidence about what officially transpired. Show: approved minutes link, authoritative summary.

The calendar widget and meeting pages should reflect which state each meeting is in, and be clear about the confidence level of any summary shown.

- [x] ~~**Slot governance-calendar topics into future dates before formal agendas post**~~ — done 2026-09-07. `scripts/extract-governance-calendar.py` reads the district's Schedule of Agenda Items and writes `data/governance-calendar.json`; `scripts/translate-governance-calendar.mjs` fills the Spanish. The 2026-27 Schedule yields planned topics for 25 meetings through 2027-06-23, which the **Approved Meeting Calendar** grid, the **"Next meeting"** card, the homepage and the ICS feed already read. The Schedule marks its own edits — additions in red, deletions struck through — and the extractor drops struck rows, which flattened text extraction cannot see.
  - [ ] **Refresh it when a new Schedule posts.** The extraction is a manual `npm run extract:governance` against a board-packet PDF. `findGovernanceCalendar()` in `build-meetings-html.mjs` already locates the document on an agenda, so the pipeline could spot a newer Schedule and re-run the extractor and translation itself.

## Board Meetings — School Relevance
- [ ] Better summarize school-relevant meetings: "What was discussed/approved in this board meeting (per the minutes) that could impact $SCHOOL?"
- [ ] For meetings without minutes: "What was on the agenda that could impact $SCHOOL?"
- [ ] Surface these per-school summaries on school pages

## Board Meetings — Transcription & Chapters
- [ ] Unified meeting page with tab selector: Transcript / Agenda / Minutes — all synced to video playback (click agenda item 9.3 → scrub video to that timestamp; agenda highlights current item during playback)
- [ ] Spanish translation of transcripts
- [x] **Alignment-shift repeat failures** (resolved 2026-08-18): all six 4.6-era failers (2020-04-22, 2020-06-17, 2020-07-22, 2020-09-09, 2020-09-30, 2021-02-10) passed the digit-alignment guard on claude-sonnet-5 in the full-corpus drain (run 32193943887: 146/147 translated, $113.69 accounted). One new straggler, 2021-08-11, failed once in the drain — expected to clear on a scheduled retry; if it repeats across several runs, retry with smaller batches (shift risk grows with batch length) and add a persistent skip-list/backoff.
- [x] API spend guardrail in pipeline (2026-08-18): translate-transcripts now has a $10/run cost ceiling (MAX_RUN_COST) plus a stuck-drain detector (staleDeferred not shrinking for 4 saturated runs), recorded in committed data/translation-health.json and asserted by check-pipeline-health.mjs as the LAST workflow step — red run alerts via GitHub email without discarding paid work. Still open (operator): org-wide Console spend alert (per-key limits don't exist), and verify workflow-failure emails actually arrive for scheduled runs. Consider extending the cost ceiling to extract-chapter-markers. (Loop ledger: flatlined Jul 22–Aug 18, ~4 weeks, ~$1.1–1.2k waste.)
- [ ] Audit `dweekly-key-1` API key usage ($81.72 month-to-date, last used Aug 14) — identify what's calling it, rotate/kill if orphaned.

## Board Meetings — Detailed summaries from transcripts
Build a pipeline for rich per-meeting summaries (inputs already in place: AAI transcripts + formal agenda + minutes + chapter markers):
- [ ] Per-agenda-item discussion summary (what was said, by whom, key points raised)
- [ ] Ordered by actual discussion sequence (not agenda order); note agenda changes proposed/approved at the top
- [ ] Spanish-language public comments: capture interpreter's English translation alongside original
- [ ] EN and ES output, written at sixth-grade reading level (Californian colloquial Spanish for ES)
- [ ] District-specific terms (LCAP, CAASPP, unduplicated pupil, SARC, etc.) get hover-over/clickable inline glossary definitions
- [ ] AI-generated content clearly labeled
- Open questions: glossary via `<abbr title>` vs popover component? Define terms once per page or per first-use per section?

## Agent / API Layer
- [ ] **Enhanced MCP server** — add `get-meeting-details` tool returning transcript, agenda items with PDF download links, timecode mappings, minutes, and source links (BoardDocs/Simbli/YouTube) for a given meeting date
- [ ] **ChatGPT App** via OpenAI Apps SDK (https://developers.openai.com/apps-sdk) — a "RCSD Assistant" that non-technical parents can use directly without knowing what MCP is; backed by the data.rcsd.info JSON API
- [ ] **MCP docs in Spanish** — translate /mcp/ page to match the bilingual pattern of the rest of the site
- [ ] Per-child teacher/homeroom config in family settings — enables teacher-aware queries (field trips, homework, class-specific events)
- [ ] Per-school teacher roster data — enables "Who teaches 3rd grade MI at Orion?" queries
- [ ] Subscribable lunch calendar (iCal .ics) for overlay onto Apple Calendar / Outlook / Google Calendar
- [ ] OpenAPI / JSON API endpoints on data.rcsd.info for school info, calendars, menus, meetings
- [ ] Publish plugin to npm / Claude Code plugin registry for easy installation
- [ ] **Voice agent: deeper knowledge** — current prototype can answer factual questions (schedules, menus, calendar) but can't answer substantive questions about board meetings (e.g. "what were the highlights of the Garfield presentation?"). Two paths:
  - `get_meeting_transcript` tool that fetches slim transcript JSON from R2, searches for keywords, returns relevant excerpt with surrounding context
  - Richer per-agenda-item summaries (2-3 paragraphs each) generated by running Claude over transcripts as a batch pipeline. Store as `data/agenda-item-summaries.json`. Much better search results than one-line meeting summaries.
- [ ] **Voice agent: upgrade to Gemini 3.1 Flash Live** — current prototype uses `gemini-2.5-flash-native-audio-latest` because 3.1 returned internal errors via API key auth (may need ephemeral tokens via v1alpha). 3.1 scores higher on function calling benchmarks.
- [ ] **"Dial the District" voice agent** — two phone numbers (English and Spanish) that parents can call, text, or WhatsApp to ask questions about the district. **In progress 2026-07-19.** Plan: numbers owned in Twilio (vendor-portable); Synthflow voice agents (EN/ES) + Synthflow chat agents for SMS/WhatsApp via the Twilio integration; thin REST facade worker wrapping MCP-server data tools for Synthflow custom actions. Greeting must disclose AI + independent-of-district status (CA B&P §17941).
  - [x] English number registered: **(650) 482-8912**, Twilio SID `PN362f56b4c53d16a1c7d3f7f56004e907` (2026-07-19)
  - [x] Spanish number registered: **(650) 399-7203**, Twilio SID `PN321fe9e3d033d9f36ba9db4b33a2c5fb` (2026-07-19)
  - [x] A2P 10DLC registered (2026-07-19): Primary Customer Profile `BUcc2e4c96fc84e34313a8f1ee46d8910b` (Primatech Paper Co LLC, approved), Low Volume Standard brand `BN9d512160e771a7442b26653d43790118` (TCR ID BJXM0AA, registered), Low Volume Mixed campaign `CM990654babdfe036bff7008f9bbdf6e39` (both numbers pre-associated to Messaging Service `MGdd84695f9632558345909532a0987c99`, auto-register on approval). **Rejected 2026-07-19** (errors 30909 CTA-verification + 30910 non-English sample + invalid description — numbers weren't published on the site and brand wasn't attributed); fixed and resubmitted 2026-07-20; **rejected again** (sample content + CTA verification). Second fix per onboarding-guide close-read, resubmitted 2026-07-20 PM: verbatim "Message and data rates may apply" everywhere (was "Msg & data"), terms adds "any" to carrier-liability sentence, privacy adds CTIA opt-in-data non-share sentence, samples all-English with [bracketed] variables, message_flow cites homepage CTA + hosted proof screenshot (/img/sms-cta.png). **APPROVED 2026-07-20** on the third submission — SMS is carrier-registered and live on both numbers. SMS chat agents LIVE 2026-07-21: "RCSD Text (English)" (2376fd23…) on +16504828912, "RCSD Texto (Español)" (c4241dca…) on +16503997203, both with the rcsd_info_data MCP connector. WhatsApp LIVE 2026-07-21: senders "RCSD Info" (+16504828912) and "RCSD Info Español" (+16503997203) Online on WABA 28129299956710854 under the Primatech portfolio; both chat agents' WhatsApp deploys enabled and bound. Remaining: Meta business verification on the Primatech portfolio (EIN letter, Security Center) to lift limited-mode caps and finalize display names. Required legal pages shipped: /privacy/ /terms/ /privacidad/ /terminos/ (`build-legal.mjs`)
  - [x] WhatsApp senders registered 2026-07-21 (after Twilio ticket 28384081 unlinked dormant Sinister Dexter WABA 791481343920343): both numbers registered from PARENT account under Meta "Primatech" portfolio 1043496398639489, WABA 28129299956710854. Do NOT move numbers to the RCSD Twilio subaccount — would detach A2P campaign + break Synthflow SIP trunks.
  - [x] Inbound message webhooks wired 2026-07-21 (Synthflow does NOT auto-configure these — texts got Twilio's default auto-reply until fixed): SMS via Messaging Service `MGdd84695…` Integration webhook; WhatsApp via per-sender Messaging Endpoint Configuration. Sender form requires "Profile about" tagline to save — set EN/ES taglines. Full playbook: `plugin/skills/a2p-campaign/SKILL.md`.
  - [x] **Text channels moved in-house 2026-07-21** — Synthflow chat backend failed server-side (its own test widget errored on every LLM reply), so SMS/WhatsApp now run on our own Cloudflare Worker `workers/text-agent` (text.rcsd.info): one Messages API call per answer with the MCP connector executing mcp.rcsd.info tools server-side (claude-sonnet-4-6), KV conversation context (1h TTL) + rate caps, deterministic AI-disclosure prefix, EN/ES prompts by line. Webhooks re-pointed via Twilio REST API; rollback = restore chat.synthflow.ai URLs (Synthflow chat agents parked, not deleted; voice stays on Synthflow). 104-question eval harness in `workers/text-agent/eval/` (run-eval + tool-verified judge). PR #86.
  - ~~REST facade worker~~ superseded: voice calls mcp.rcsd.info directly via Synthflow MCP connector; text path now self-hosted (workers/text-agent) after Synthflow chat failure
  - [x] Voice LIVE 2026-07-20: Synthflow agents "RCSD Info (English)" (11fabe9e…, +16504828912) and "RCSD Info (Español)" (c13373f0…, +16503997203), both wired to mcp.rcsd.info via workspace MCP connector rcsd_info_data (14 tools); Twilio integration → David Weekly Test Account. Synthflow MCP server added to Claude Code for ops. Remaining: chat agents for SMS/WhatsApp (post-A2P-approval)
  - [ ] **Call transfer to school sites / district office** (requested by Dr. R via David 2026-07-21): voice agents should offer to connect callers to the right front office — Synthflow supports transfer-call actions; school office numbers are in `query-school`, district office in `get-trustees` (650-482-2200, verified from rcsdk8.net footer). Needs per-school dynamic transfer target or a small set of transfer actions.
  - Later/v2: **Gemini 3.1 Flash Live** native voice-to-voice behind the same Twilio numbers (SIP trunk or LiveKit) — prototype exists in `~/dev/rcsd/rcsd-chat-test` on `gemini-2.5-flash-native-audio-latest` (3.1 errored via API-key auth; may need v1alpha ephemeral tokens). Flash Live: 90.8% ComplexFuncBench Audio; SynthID-watermarked. Ref: https://blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-3-1-flash-live/
- [x] ~~**WhatsApp bot**~~ shipped 2026-07-21 as part of Dial the District: both numbers answer WhatsApp via `workers/text-agent`.
- [ ] **General data-interrogation tools for agents** — beyond the 14 curated MCP tools, add `list-datasets` / `read-dataset` (bounded, filtered) so voice/text agents can answer long-tail questions — especially narrative district history ("when did the Orion co-op move to the old John Gill campus and why?"), which the curated tools can't reach today (eval category `history`). Possibly a `query-data` LLM sub-query tool later.

## People Tab & Entity Registry
- [ ] **People page** — a top-level "People" page showing key district personnel and administrators
  - Best-effort: name, photo, title, contact info, LinkedIn where available
  - Roles change over time — show current role prominently, with role history available
  - Board members (current + historical), superintendent, cabinet, principals, key classified staff
  - Officers of unions (RCTA president, CSEA president, RCAA)
- [ ] **Structured person/entity registry** (`data/entities.json`) — canonical list of individuals with:
  - Name, slug, role history (role + date range), e.g. `{name: "David Weekly", roles: [{role: "Trustee", from: "2022-12-14"}, {role: "Board President", from: "2025-12-17"}]}`
  - Enables: "What meetings did X speak at before becoming a Trustee?", "How many times has Anna Herrera presented?", tracking public commenter appearances across meetings
  - Speaker diarization labels (speaker A/B/C) in transcripts can be mapped to entity slugs, enabling role-aware transcript display ("Board President Weekly asked..." instead of "Speaker F said...")
  - Officer rotation annotations should be derived from this registry, not hardcoded
- [ ] **Board member tenure tracking** — historical board composition at any point in time, including departures and swearing-in dates
- [ ] **Staff roster** — district cabinet, principals, key staff with role dates
- [ ] **Public commenter index** — cross-meeting appearances with summaries of what they spoke about
- [ ] Link entities to relevant documents (contract approvals for vendors, tentative agreements for unions)
- [ ] Cross-reference from meeting items and transcript utterances to entity entries

## Charter School Pages
- [ ] **Per-charter pages** for the three RCSD-authorized charters: Connect Community Charter, KIPP Excelencia Community Prep, Rocketship Redwood City Prep
  - Basic info: authorizing relationship, campus address, grades served, enrollment
  - Financial docs: adopted budgets, 1st/2nd interim reports, unaudited actuals, annual audits — with RCSD's review letters alongside each
  - Source: already landing in board packets under Information items (e.g. 2026-02-04 items 17.1–17.5, 2026-03-25 item 17.2). Document index tagging should make extraction straightforward.
  - Historical series so trends are visible (multi-year audits, interim-to-actual variance)
  - Link from district page + surface in board meeting summaries when charter items are discussed
- [ ] Consider same treatment for the KIPP Excelencia Fair Oaks site given the ongoing Prop 2 CSFP funding workstream (Res 11 Sept 2025, Res 23 April 2026)
- [x] ~~**Verify + record Fair Oaks campus ownership in `properties.json`.**~~ Done 2026-07-21: ownership confirmed by Board President; entry added with the Connect facilities-use amendment + Prop 39 extension (2021-10-06) linked. Board-approved lease/JUA PDFs are now linked from the /schools/ properties table for Harper (Wagner Schoolhouse LLC), Hawes (Building Kidz + Touchstone), Fair Oaks (Connect), and the warehouse.
- [ ] **Charter pages: add the 2026-27 adopted budgets, LCAPs and oversight letters.** The
  2026-09-23 agenda (information items 11.1-11.3) carried each charter's 2026-27 Adopted Budget,
  LCAP, and RCSD's fiscal-oversight review letter. `build-charters.mjs` reads
  `data/document-index.json`, which stops at 2026-06-10, so none of these reach the charter pages
  on their own. The letters are the most useful part: Rocketship's reserve is already below
  the 5% MOU minimum (4.79% budgeted for 2026-27), and Connect's projections fall below it by
  2028-29 (3.69%). The 2026-10-14 public hearing added KIPP Excelencia's 2027-2032 renewal
  petition, which the board must grant or deny by about 2026-12-20 (90 days from the 9/21
  submission; see `data/triage/2026-10-14.md`). The 10/22 Schedule still lists no decision
  date. The 2026-10-28 consent agenda adds KIPP's 2026-27 Measure U application ($156,326 for
  1.36 FTE of math leadership; [scan](https://data.rcsd.info/board-packets/2026-10-28/2026.27-Measure-U-KIPP-Excelencia.pdf)). The 2026-11-18 agenda (information items 17.1-17.3) adds each charter's 2025-26 unaudited actuals and RCSD's review letter, six files under `board-packets/2026-11-18/`; the Rocketship letter requires a fiscal stabilization plan (see `data/triage/2026-11-18.md`). Sources:
  - Connect: [review letter](https://data.rcsd.info/board-packets/2026-09-23/Connect-FY-2026-27-Adopted-Budget-Review-Letter.pdf),
    [adopted budget](https://data.rcsd.info/board-packets/2026-09-23/Connect-2026-27-Adopted-Budget-Board.pdf),
    [LCAP](https://data.rcsd.info/board-packets/2026-09-23/Connect-LCAP-2026-27-Adopted-Budget.pdf)
  - KIPP Excelencia: [review letter](https://data.rcsd.info/board-packets/2026-09-23/KIPP-FY-2026-27-Adopted-Budget-Review-Letter.pdf),
    [adopted budget](https://data.rcsd.info/board-packets/2026-09-23/KIPP-Excelencia-2026-27-Adopted-Budget-Board.pdf),
    [LCAP](https://data.rcsd.info/board-packets/2026-09-23/KIPP-Excelencia-LCAP-2026-27-Adopted-Budget.pdf),
    [renewal petition](https://data.rcsd.info/board-packets/2026-10-14/KIPP-Excelencia-Charter-Renewal-Packet.pdf),
    [hearing deck](https://data.rcsd.info/board-packets/2026-10-14/KIPP-Excelencia-Community-Prep_-Public-Hearing-26.10.14-updated.pdf)
  - Rocketship: [review letter](https://data.rcsd.info/board-packets/2026-09-23/Rocketship-FY-2026-27-Adopted-Budget-Review-Letter.pdf),
    [adopted budget](https://data.rcsd.info/board-packets/2026-09-23/Rocketship-RC-2026-27-Adopted-Budget-Board.pdf),
    [LCAP](https://data.rcsd.info/board-packets/2026-09-23/Rocketship-RC-LCAP-2026-27-Adopted-Budget.pdf)
- [ ] **Mirror BoardDocs-era lease/JUA PDFs to R2** (`board-packets/`). The property `documents[]` links for 2020-2025 BoardDocs items point at go.boarddocs.com, which blocks non-browser clients and could disappear; the Touchstone 2025 renewal already uses the R2 mirror.

## Vendors / Warrant Registers
- [ ] **Root-cause the attachment-download bug** — Feb 2026's register came down as a misfiled SPSA (our metadata had the right Simbli AID 1433020; the saved bytes were wrong). Could not reproduce from current `scrape-board-packets.mjs`. A filename-vs-content scan of all 77 warrant/SPSA-named cached PDFs found no other mismatches, but the bug class is unexplained.
  - [ ] Broader audit: filename-vs-content check across all ~1,600 cached board-packet attachments (content-typing arbitrary docs is fuzzier than warrants, but would confirm nothing else got crossed)
- [ ] **Re-ingest 2021-05/06/07 in Detail format** — these QSS "Summary" sheets have complete line items but a printed total that over-counts (~1.9–2.3×, likely fund-line summing). Spend figures use the summed line items and are correct; re-exporting in Detail format would let them reconcile and remove the footnote.
- [ ] **PR4 — public bilingual vendor-spend page** (deferred) — EN + ES pages, OG cards, search integration. **Gated on the individual-name privacy decision**: registers list employee mileage/expense reimbursements by name (tagged `payeeType: individual`); decide whether to publish, aggregate, or suppress those before any public surface. `warrants.db` is deliberately gitignored + not R2-synced until then.
- [ ] **Vendor spending dashboard** — top-level "Vendors" page on the DB: who the district does business with, annual spend, per-vendor trends, per-fund breakdowns (fund/object codes are captured for the Escape-era registers)
- [ ] **Contract-to-counterparty index** — go through every approved contract attachment (agreements, amendments, service contracts, change orders ratified in consent agendas) and index it against the counterparty/vendor. Joined with the warrant-spend data, this gives a rich per-vendor view: not just how spending on a vendor (e.g. Boys & Girls Club) has trended over time, but a link to each signed contract behind that spending. The document index (`data/document-index.json`) + agenda attachments already have the raw contract PDFs; the work is extracting the counterparty + term + amount per contract and keying it to the vendor canonical used on `/vendors/`.
- [ ] Vendor search: "How much have we paid PowerFlex?" or "What contracts does Eide Bailly have?"
- [ ] Expand `data/warrant-payee-overrides.json` as more contractors-paid-by-name are identified (started with Susan Forker → Green Environment Inc.)
- [ ] **Recover 2011–2013 registers (better OCR).** BoardDocs has RCSD meetings back to Feb 2011; `scripts/scrape-historical-warrants.mjs` already downloads them (PDFs archived on R2). But 2011–2013 registers are scanned images / broken-font PDFs that `pdftoppm`+`tesseract -psm 6` only partially recovers (rows dropped → don't reconcile), so they're floored out (`HIST_FLOOR`/`FY_FLOOR = FY2014-15`). Revisit with layout-aware OCR (tesseract `--psm 4`/`hocr`, or a table-extraction model) to push clean vendor data back to 2011. Clean coverage today: **FY2014-15 → present**.
- [ ] MCP tool for vendor spend (`query-vendor`) so the data is answerable through the existing RCSD data MCP server

## Document Index
- [ ] Surface document index on meetings page and school pages
- [ ] Document timeline/history view per type (e.g., all adopted budgets chronologically)

## Data Completeness Indicators
- [ ] **"Awaiting" tags on meeting cards** — highlight when expected data is missing based on typical cadence:
  - YouTube video: expected within 72 hours of meeting. Show "Awaiting video" yellow tag if meeting was >3 days ago and no YouTube link (e.g. March 11 and March 25 currently missing)
  - Transcript: expected within 1 day of video posting
  - Minutes: expected to be approved ~2 meetings later
  - Agenda: expected ~5 days before a scheduled meeting
- [ ] **Broader document expectations** — track whether expected documents are published on time:
  - SPSAs: due annually, one per school
  - SARCs: due annually by February 1
  - LCAPs: due annually by June 30
  - Interim budget reports: 1st interim (Dec), 2nd interim (Mar)
  - Audits: annual, typically presented by January
- [ ] **Visual treatment**: subtle yellow dot or tag, not red/alarming. Informational, not punitive. Tooltip explains what's expected and when. Disappears when the data appears.
- [ ] **District dashboard view**: aggregate completeness across all schools and document types. "8/12 schools have published 2025-26 SARCs" etc.

## Email Subscriptions & Notifications
- [ ] **Subscribe to meeting updates** — email notification when:
  - A new agenda posts for an upcoming meeting
  - Meeting summary is available (after the meeting happens)
  - YouTube recording posts
  - Approved minutes are available
- [ ] Implementation: Cloudflare Workers + D1 for subscriber list, Resend or SES for delivery, unsubscribe link in every email
- [ ] Frequency options: per-meeting (every event) or weekly digest
- [ ] Bilingual emails matching user language preference

## Personalization (Cookies/Preferences)
- [ ] **Remember your schools** — cookie-based preference to highlight schools you care about (e.g. filter meeting items by school, show your school first on homepage)
- [ ] **Address lookup → community school mapping** — enter your address and see which RCSD school(s) you're zoned for, including any community school overlays. Would need to source attendance boundary GIS data from the district or San Mateo County GIS.
- [ ] **Language preference** — remember EN/ES choice across visits

## Getting Involved / Civic Participation
- [ ] **"Get Involved" page** — showcase opportunities for community participation:
  - **School-level committees**: School Site Council (SSC), ELAC, PTO/PTA — what they do, who's on them, how to join, meeting schedules
  - **District-level committees**: DELAC, DAC, LCAP Advisory, Citizens' Bond Oversight Committee (CBOC), Safety Committee — membership, terms, how people are appointed
  - **Board of Trustees**: how to run for trustee (filing requirements, election dates, terms), how to attend/speak at board meetings, how to submit written public comment
  - **Volunteering**: classroom volunteering, chaperoning, PTO, RCEF
- [ ] Bilingual (EN/ES)
- [ ] Include applicable legal requirements: Greene Act for SSCs/ELACs, Brown Act for board meetings, election code for trustee candidacy
- [ ] Link to district pages where they exist; fill gaps with original content where district pages are incomplete

## Structured Minutes
- [ ] **Parse approved minutes PDFs into structured data** (`data/minutes-structured/{date}.json`) with:
  - Attendance: who was present, absent, arrived late, left early
  - Motions: who moved, who seconded, vote tally (including individual votes when recorded)
  - Public comment speakers: names, topics, duration
  - Agenda changes: items pulled from consent, reordered, added, tabled
  - Key actions: resolutions adopted, contracts approved, amounts
- [ ] Use minutes as authoritative source for transcription prompts (who was present, who spoke) — much more reliable than hardcoded board era guesses
- [ ] Feed structured minutes into entity registry (track individuals across meetings)
- [ ] Surface on per-meeting detail pages: structured attendance, vote records, public comment index
- [ ] Enable queries like "How did Trustee X vote on Y?" or "How many times did Z speak at public comment?"

## Data Changelog
- [ ] **`data/changelog.json`** — append-only log of pipeline events with timestamps, structured as `{date, type, meetings[], details}`. Types: `agenda-scraped`, `youtube-ingested`, `transcribed`, `summary-generated`, `packets-downloaded`, etc.
- [ ] Pipeline scripts append to changelog after each run (what was new, what was skipped, errors)
- [ ] **`/changelog` page** — human-readable feed of data ingestion events ("March 31: Added March 11 & 25 YouTube videos and transcripts")
- [ ] Feeds into email subscription system — changelog entries become notification content
- [ ] Bilingual (EN/ES)

## Board Documents — routed from theme triage

Filed by the per-meeting triage records in `data/triage/`. Each names the pull it came from.

- [ ] **Index the bond program-management contract history.** The Aug 26 2026 agenda (item 3) carried
  Amendment #8 with Cumming Group *plus the whole chain back to the 2022 RGM Kramer original* — ten
  documents spanning 2022-2026 on one agenda item. That is the complete contractual history of bond
  program management, and it currently exists only as an attachment list on one meeting page. Index it
  so `/district/budget/`'s bond section can show the sequence and the cumulative amended value.
- [ ] **Capture square footage for every leased-out property.** The Creative Learning Center amendment
  (Aug 26 2026, consent item 11) states 17,932 sq ft and a monthly total; Hawes records a rate
  ($3.50/sq ft/month with CPI escalation) but no area, so the two leases cannot be added together.
  With area on file for each, the district's total rental income becomes a figure the site can state
  rather than a set of unrelated rates.
- [ ] **Re-scrape policies after a policy-heavy adoption.** The Sept 9 2026 agenda proposes 26 policy
  revisions, nearly all Series 4000. `policies-index.json` mirrors Simbli's live catalogue, so the
  English side self-heals on the next scrape — but titles and bodies in `/politicas/` are
  machine-translated from that catalogue, so the translation passes must be re-run too or 26 policies
  render current English beside stale Spanish. Worth a post-adoption checklist step, or a check that
  flags a policy whose English `sourceHash` has moved ahead of its translation.

- [ ] **Record the annual Enrollment & Capacity Review per school.** The 2026-09-23 agenda
  (action item 9.1, [deck](https://data.rcsd.info/board-packets/2026-09-23/2026-27-Enrollment-Capacity-Review-26.09.23.-updated.pdf)) gives
  day-10 enrollment, facility capacity and utilization for every district school. District-wide
  it is 6,199 students against 12,362 seats, about 50%; Garfield is at 18% and North Star at 90%.
  The site has no capacity figures anywhere, yet capacity is what the planned Bayside
  and Orion studies (board action Dec 2027 / Jan 2028) will be argued from. Store it as dated
  data with per-cell source, show it on school pages (EN + ES), and add each year's review as
  it is presented.

- [ ] **Re-extract planned topics from the 12/10/2026 Schedule, after two extractor fixes.**
  The December 16 packet carries a 12/10 revision of the Schedule of Board Agenda Items;
  `data/governance-calendar.json` is still built from the 11/05 revision. A trial run of
  `extract-governance-calendar.py` on the 12/10 copy (2026-12-12) misread two things, so its
  output was not kept: the heading "March 31, 2027: Board Study Session – 6:00 - 7:30 PM"
  is not recognized as a meeting, so its one row (the technology committee's update and
  draft framework) lands under March 24; and the footnote "*All Board Meetings are held in
  the District Office Board Room unless otherwise noted." is read as a topic on June 23.
  Real changes waiting on the fix: the trustee school-and-committee-assignments row leaves
  January 13, and the March 31 study session is new to the site.

- [ ] **Split PDF spans that cross a column boundary in the Schedule extractor.** PyMuPDF
  sometimes emits one span covering both the administrator and duration cells, and
  `extract-governance-calendar.py` assigns a whole span to the column it overlaps most —
  so `items[].administrator` reads "Christian Rubalcaba 15 min" with `duration` empty, on
  4 rows of the 2026-27 Schedule. The published `en`/`es` provisional topics are built
  from the topic column and are unaffected; this is a data-quality defect in the
  machine-readable `items` only, and it is labelled in the file's `_method`. The fix is to
  split a crossing span using character coordinates from PyMuPDF's `rawdict` and assign
  each fragment to its own column. Deferred rather than done because character-level
  splitting is new machinery in a parser that has already needed three rounds of
  correction, and nothing user-facing depends on those two fields yet.

- [ ] **Swap in the updated Facilities Master Plan when it is adopted.** The 2026-11-04 agenda
  (bond action item 10.1) proposes a QKA update of the FMP adopted 6/11/2025, with board
  adoption planned for May 2027. `linked-documents.json` points search and the budget page at
  the 2025 plan; when the update is adopted, add it (keep the 2025 plan as superseded, with
  both dates) and note on `/district/budget/` which plan the bond section cites.
- [ ] **Show the 2026 California School Dashboard per school.** The 2026-11-04 Dashboard report
  (item 11.1) gives district results only. Once CDE posts the 2026 Dashboard download files
  (2025-26 data), add each school's indicators and colors, by student group, to the school
  pages in English and Spanish, labeled with the Dashboard year and the school year it reports.

## Automation & Infrastructure
- [x] ~~**Get `agenda-attachments.json` back on a schedule.**~~ — resolved 2026-09-07 by retiring it.
  It was generated by a manual step, covered only June 2025 - June 2026, and filed 173 attachments
  under the wrong meeting. `data/attachment-index.json`, derived from `meetings-data.json` in the
  pipeline, replaces it with the whole corpus and attribution that matches the meeting record.
- [ ] **Move the ingestion cron off GitHub's scheduler.** `.github/workflows/pipeline.yml`
  declares `schedule: '0 6,18 * * *'`, but GitHub delays queued scheduled runs: the
  Sep 4 2026 runs started at 10:34 and 20:15 UTC — 4h34m and 2h15m late. The freshness
  SLA is therefore being carried by `check-rcsd.sh` (trogdor crontab, 02/08/14/20 UTC),
  which dispatches a full run whenever it spots an un-ingested Simbli MID; that is what
  pulled the 2026-09-09 agenda, ~14h after RCSD posted it and ~2h after the watchdog saw
  it. Either fire the pipeline from trogdor's crontab directly (it already runs the
  watchdog and hosts the self-hosted runner) so it starts on time, or accept the
  watchdog as the primary trigger and document it as such in docs/WATCHDOG.md.
- [ ] **Simbli's listing returns only 50 rows and `discoverMeetings()` has no pagination.**
  `scripts/scrape-simbli-agendas.mjs:135` takes whatever rows the listing page renders;
  every observed run reports exactly "Found 50 meetings on Simbli listing." Harmless
  today — the rows falling off the end are 2020-era meetings already in `data/` — but a
  district backfill, or any burst of special meetings, would silently push meetings out
  of discovery with no error. Confirm whether the page is server-paginated, and if so
  page through it (or assert the row count against an expected floor so a shrinking
  listing fails loudly rather than quietly).
- [ ] **Preview deploy per PR.** Production already deploys from CI (the scheduled
  `pipeline.yml` release tail, `npm run release:deploy-pages`), but a PR gets no rendered
  preview, so reviewing a layout change means building and serving `docs/` by hand. Add a
  workflow that builds the PR branch and runs `wrangler pages deploy docs
  --project-name=rcsd-meetings --branch=<pr-branch>` (a non-`main` branch yields a preview
  URL on `rcsd-meetings.pages.dev` and leaves rcsd.info untouched), then comments the URL on
  the PR. Needs the transcript cache synced first, as `pipeline.yml` does, or the preview
  shows every meeting without its transcript.
- [ ] **Screencap demo** — narrated screen recording showing: homepage, clicking into a meeting, transcript click-to-seek, Spanish toggle, chapter markers, MCP query. For embedding on the site and social sharing.

## Data Attribution (in progress)
- [ ] **Rebuild school growth numbers from scratch.** Current `growth: { ela, math }` fields on each school (scripts/build-schools.mjs) are unverified and mislabeled — the tooltip claims "CAASPP 105%+ of expected growth" but CAASPP doesn't produce that metric, and the values don't match the district's actual LCAP-tracked metric (i-Ready Expected Growth). Plan:
  - [ ] Scrape each school's 2025-26 Board of Trustees data presentation PDF (listed in `SCHOOL_BOARD_PRESENTATION` in build-schools.mjs) and extract the LCAP Goal #3 table: "% of students meeting i-Ready Expected Growth" for ELA and Math, with Base 23-24 / Year 1 24-25 Actual / Year 2 25-26 Mid-Year rows.
  - [ ] Persist extracted numbers as structured JSON under `data/ireadyu-growth/<slug>.json` with per-cell source (PDF URL + page #) so every number links back to its slide.
  - [ ] Rewrite the growth stat cards to show the metric honestly: "% meeting i-Ready annual growth target, <year>" with a source link that opens the actual PDF slide (not the CDE growth-model page, which is unrelated).
  - [ ] Rewrite the tooltip/fine-print text in both EN and ES (scripts/build-schools.mjs:1273-1274 and :1418-1419) to describe i-Ready, not CAASPP.
- [ ] **Provenance tagging across all hardcoded data.** Every value in the `SCHOOL_DATA` object (CAASPP, demographics, funding, staffing) should carry a `source` attribute pointing to the specific document and page/row it came from, so readers (and future us) can audit each claim. Design a lightweight schema (e.g. `{ value: 11.4, source: "2025-26 SPSA, p.12" }`) and migrate existing fields.
- [ ] **Source the school pages' district CAASPP averages.** `districtAvgEla`/`districtAvgMath` ("District avg: 42%" / "35%", under "CA State Testing (2023-24)") have no recorded source, and the 2026-27 LCAP's 2023-24 Dashboard baseline for the same years reads 45.2% / 37.2% (metrics 3.3/3.4, p.57). Find the SARC/CDE figure they came from, cite it, and fix whichever is wrong. (Found during the LCAP refresh, 2026-10-18.)
- [ ] **Check the credentialing comparison is one year.** "District avg: 75%" fully credentialed is the LCAP's 2024-25 Year 1 figure (metric 3.6, p.58); each school's figure comes from its SARC teacher table. Confirm both sides describe the same school year, or label each. (Found during the LCAP refresh, 2026-10-18.)
- [ ] Pull CDE growth model spreadsheet (growthmodeldownload2025.xlsx) to check for useful RCSD data not yet represented

## Targeted Repairs
- [ ] **Show the data license on the page, not only in markup.** Every schema.org Dataset (home, `/catalog/`, `/vendors/` and their Spanish pages) declares CC BY 4.0 in JSON-LD, and the catalog descriptions say it covers the compilation rather than the source records, but no page states the license in visible text. Add one bilingual line to the catalog pages and the footer or about section.
- [ ] **Bring the Markdown index up to the every-document-is-indexed rule.** `orphan-audit` on 2026-11-27 reported 39 orphaned and 14 malformed entries among 54 tracked `.md` files.
- [ ] **`CHANGELOG.md` stops at 2026-06-10.** Either backfill July onward from `git log --first-parent main` or retire it in favor of the blog; a lone newer entry would make the gap look like a quiet period.
- [ ] **OCR the captured "E PDF" policy exhibits.** The embedded source PDFs are now
  snapshotted and provenance-indexed; extract trustworthy text where possible, then
  generate Spanish and summary derivatives while retaining explicit no-text
  exceptions for scans that cannot be recovered reliably.
- [ ] **Render AI summaries for multi-meeting dates.** 25 suffixed detail pages (8 multi-meeting dates, e.g. 2020-04-01) have summaries in `data/meeting-summaries.json` under suffixed slugs that the detail builder never looks up — they render unlabeled/summary-less while the data exists.
- [ ] **Migrate `/mcp/` pages into the build.** `docs/mcp/index.html` + `es/` are hand-maintained static files; they drift from the shared chrome every time html-parts changes (hand-patched 2026-06-10: token, describedby, Committees tab — still no search box or skip link).
- [ ] **Generate dedicated OG cards for /policies/ + /politicas/** (currently reuse the homepage cards; ES uses page-home-es as a stopgap).
- [ ] **`DATA_BASE` env var for the MCP worker** so `wrangler dev` can point at local `data/` instead of production R2 — today, data-dependent fixes can't be verified end-to-end before upload.
- [ ] **Drop `build-transcript-viewer.mjs`** — legacy, not in run-pipeline, and overwrites bilingual pages with EN-only if run manually (header now warns).

## Partner Watch

- [ ] **Watch the district's critical partners, not just the district.** Extend scraping to the public record of organizations RCSD depends on (funders such as Sequoia Healthcare District, RCEF and the county; nonprofits delivering services in schools; PTOs) and flag meaningful or concerning changes: funding programs ending, priorities shifting, eligibility rules changing, leadership turnover. Prompted by Sequoia Healthcare District's board deciding on 2026-09-23 to end its Healthy Schools Initiative on 2027-06-30 (about $1.1M a year paid directly to RCSD), which surfaced through staff concern rather than through this site. First step is a list of partners and where each publishes agendas, minutes and budgets. Design constraint from this case: the decision was not in the agenda or packet beforehand (the agenda item read "Study Session on the strategy for SHD Grants Program") and first appeared in minutes five weeks later, so the watch has to flag direction-of-travel language (a grants redesign, a move to one-year grants, a new strategic plan) and not only items that name RCSD. (David, 2026-11-09)

## Hardening

- [ ] **Move Playwright off the 1.65 alpha.** `playwright` is pinned to `1.65.0-alpha-2026-11-02` because it is the first build bundling a Chromium (158.0.8127.2) that contains the fixes for CVE-2026-118306, -118331, -118344 and -118348 (fixed in Chrome 156.0.8078.73); stable 1.64.1 still bundles 156.0.8078.4. Switch to stable `1.65.0` once it ships, checking that its `browsers.json` lists Chromium 158 or later.
