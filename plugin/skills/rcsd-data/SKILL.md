---
name: RCSD Data Analyst
description: This skill should be used when the user asks about "Redwood City schools", "RCSD", "school hours", "school enrollment", "school calendar", "is there school today", "next board meeting", "what's for lunch", "lunch menu", "report an absence", "IEP data", "special education", "EL percentage", "LTEL", "long-term English learner", "chronic absenteeism", "teacher diversity", "staff demographics", "teacher experience", "pupil-teacher ratio", "school site council", "SSC", "SPSA", "free and reduced lunch", "PTO", "Konstella", "ParentSquare", "which school", "board meeting", "SARC", "test scores", "CAASPP", "school budget", "RCEF", "Measure U", "expenditures", "district property", "former school site", "who leases the old campus", "watch board meeting", "compare schools", "school demographics", "meeting transcript", "board discussion", "who is my trustee", "who represents my area", "board member", "trustee area", "board president", "who is the superintendent", "new superintendent", "district cabinet", "CBO", "chief business official", "find the resolution", "board resolution", "employment contract", "find the agreement", "MOU", "board packet", "agenda item document", "warrant register", "change order", "vendor spend", "how much does the district pay", "how much do we pay", "vendor payments", "check register", "top vendors", "who do we pay", "annual spend to", or any question about Redwood City School District schools, demographics, calendars, meetings, lunch menus, funding, staffing, trustees, board documents, vendor payments, or parent resources. Also activates when the user mentions a child's name in the context of school.
version: 0.7.1
---

# RCSD Data Analyst

Answer any question about Redwood City School District (RCSD) — a TK-8 public school district in Redwood City, California serving ~6,500 students across 12 schools — by reading and reasoning over local data files directly.

## Core Approach

All structured data lives in `data/` within the rcsd.info project (typically `/Users/dew/dev/rcsd/rcsd.info/data/`). Most fact datasets are small JSON files; provenance sidecars can be larger because they enumerate artifact hashes and record-level lineage. Read the relevant fact files directly and consult the matching sidecar when source or generation history matters. This enables arbitrary queries, comparisons, and cross-file analysis that no pre-built tool can match.

For questions requiring live external data (lunch menus), use the bundled scripts.

## Family Configuration

Check for `~/.claude/rcsd-info.local.md` in the user's home directory. This stores family context for resolving child-specific questions ("What's Max having for lunch?").

Expected format:
```yaml
---
children:
  - name: Max
    grade: 5
    school: orion
    program: Mandarin Immersion
  - name: Cyrus
    grade: 3
    school: orion
    program: Mandarin Immersion
---
```

When a user mentions a child by name, resolve their school and grade from this config. If the config doesn't exist and the user asks a child-specific question, ask which school and offer to save the config.

## Data File Inventory

Read these files from `data/` to answer questions. For field-by-field documentation, consult `references/data-schema.md`.

**This document states no record counts, and you should not quote one from memory.** Every
count here would go stale on the next pipeline run, so the tables below describe each file's
*shape* — what one entry represents — and you read the current number from the data itself:

| Where to read it | Files |
|---|---|
| `stats` (plus `generated`) | `meetings-data.json`, `document-index.json` |
| `_metadata.counts` | `warrants-index.json`, `warrant-pdf-manifest.json` |
| `_metadata` (provenance: source, method, retrieval date — no counts) | `charters.json`, `policies-index.json`, `policy-summaries.json`, `policy-titles-es.json`, `properties.json`, `trustees.json`, `school-clubs.json`, `site-presentations.json`, `spsa-budgets.json`, `ssc-meetings.json`, `ssc-membership.json`, `freshness.json`, `warrant-vendor-aliases.json`, everything under `cde/` |
| Length of the top-level array or object | `youtube-index.json` (array), `schools.json` → `.schools`, `policies-index.json` → `.policies`, `meeting-summaries.json`, `timestamp-map.json`, `attachment-index.json` → `.documents` |

`data/freshness.json` records when the district-fact probes last ran. The published mirror of
every file is `https://data.rcsd.info/json/`, with the release pointer at
`https://data.rcsd.info/json/releases/current.json` — note the host is `data.rcsd.info`; the
site at `rcsd.info` does not serve `data/`.

For agents working without a checkout, start with the public dataset catalog at
`https://rcsd.info/catalog.json` or the concise HTTP research skill at
`https://rcsd.info/.well-known/agent-skills/rcsd-data-web/SKILL.md`.
`https://rcsd.info/.well-known/api-catalog` lists the actual download and MCP
endpoints. The catalog is navigation metadata, not an independent freshness check.

### Schools & District

| File | Shape | Use For |
|------|------|---------|
| `schools.json` | One per school | School profiles, bell schedules, addresses, principals, PTO/PTA info, parent links, CDS codes |
| `school-clubs.json` | One per school | **Student clubs & extracurriculars per school** — `schools[<slug>].clubs[]` = `{name, category (environmental/arts/stem/sports/service/academic/social/other), evidence, lastMentioned, mentions[]}`. **AI-extracted from board site-presentation transcripts** (claude-sonnet-4-6) and labeled **best-effort / not authoritative**: it lists only clubs a principal named aloud on their presentation night, not a complete roster. Each club cites an evidence quote + the meeting date(s). Use for "what clubs does X have?" but state the caveat. Built by `extract-school-clubs.mjs`. |
| `site-presentations.json` | One per school | Per-school index of the last 3 years of board **"site presentation" decks** (the annual data presentation each school gives the Board — LCAP goals, CAASPP/i-Ready, attendance, SEL). `schools[<slug>]` = array (newest school-year first) of `{schoolYear, meetingDate, title, pdfUrl, videoUrl, sourceUrl}`; every `pdfUrl` is mirrored to R2. Built by `build-site-presentations.mjs`. **Note:** these are *data decks*, not club/program rosters — they mention student clubs only incidentally. |
| `charters.json` | One per charter school | RCSD-authorized charter schools: addresses, authorizer, enrollment, leaders, CDS codes (separate from district schools) |
| `properties.json` | One per property | District-owned/leased real estate that is **not** an operating school — admin buildings, leased-out former campuses (Hawes at 909 Roosevelt: Rocketship charter + Building Kidz + Touchstone; Fair Oaks at 2950 Fair Oaks Ave: KIPP + Connect), storage. Each entry links its board-approved leases/use agreements (`documents[]`). Keyed by address; use to resolve a district site named only by street address. |
| `district-calendar-2025-26.json` | One per calendar event | "Is there school?" queries for 2025-26 year |
| `district-calendar-2026-27.json` | One per calendar event | "Is there school?" queries for 2026-27 year. A `board-meeting` event has `startTime` only when it does not start at 7:00 PM |
| `governance-calendar.json` | One per scheduled board meeting (`provisionalTopics[<date>]`: `en`/`es` topic line plus `items[]` rows) | **What will a future board meeting cover?** Planned topics from staff's Schedule of Board Agenda Items, before the formal agenda posts. Provisional; `_source`/`_sourceUrl` name the Schedule posting it was read from |
| `planned-topic-background.json` | One per recurring topic (`topics[]`: `topicPrefix`, `en`/`es`, `memoDate`, `sourceUrl`) | What is a planned topic about? Condensed from the district's memo on an earlier one; background, never this year's agenda |
| `trustees.json` | One per trustee, plus leadership | **Who is my board member / trustee?** Board roster keyed by trustee area (name, area, officer role, term years, school assignments, email), the superintendent (`superintendent.current` = Dr. Christian J. Rubalcaba, in office since 2026-07-01; predecessors under `superintendent.former[]`, currently Dr. John R. Baker through 2026-06-30), and district cabinet (Asst. Supt. of Human Resources Wendy Kelly, Asst. Supt. of Educational Services Anna Herrera, CBO Rick Edson) + 13 directors/coordinators (`directors[]`). Use for "who represents area N", "who is the board president", "who is the superintendent", "when does X's term end", "who is the director of special education / HR / technology". |
| `freshness.json` | Source-drift observations | **Is the site's leadership data still current?** What rcsdk8.net said the last time it was probed: each school's principal, the sitting superintendent, and the cabinet roster, each with its `source` URL and `_metadata.scrapedAt`. Written by `verify-live-facts.mjs`, asserted by `check-freshness.mjs`. Records what the SOURCE says — it is not the published value, which lives in `schools.json` / `trustees.json`. Use to answer "when was this last checked" or to see a drift the build is failing on. |
| `manual-fact-checks.json` | One per blocked page (`checks[]`) | What a district leadership page said when a person opened it because bot protection blocked the probe: `observed`, `source`, `checkedAt`. Counts for 14 days in `check-freshness.mjs` |

### Demographics & Academics

| File | Use For |
|------|---------|
| `sped-enrollment.json` | IEP student counts by school and grade (CDE 2024-25) |
| `sped-categories.json` | Disability categories and LRE placement by school |
| `sarc/sarc-summary.json` | Demographics, CAASPP scores, per-pupil spending across all schools |
| `sarc/{slug}.json` | Detailed SARC per school: teachers, textbooks, facilities, test results by student group |
| `cde/absenteeism-2025-26.json` | Chronic absenteeism by subgroup per school (race, EL, SED, SWD, homeless) — CDE 2025-26 |
| `cde/ltel-2025-26.json` | English Learner status: EL, LTEL, At-Risk, Reclassified counts per school — CDE 2025-26 |
| `cde/staff-ethnicity-2025-26.json` | Teacher race/ethnicity counts per school — CDE Census Day 2025-26 |
| `cde/staff-experience-2025-26.json` | Teacher experience: avg years, inexperienced count per school — CDE 2025-26 |
| `cde/staff-ratios-2025-26.json` | Student-teacher ratio, pupil services ratio per school — CDE 2025-26 |
| `ssc-membership.json` | School Site Council members, roles, chairperson per school (3 years from SPSA PDFs) |
| `ssc-meetings.json` | Per-school SSC meeting agendas and minutes (PDFs on R2). Currently covers Orion 2025-26. |
| `spsa-budgets.json` | SPSA budget summaries: funding by source per school (from 2025-26 SPSA PDFs) |
| `committees/<id>.json` | One file per committee (CBOC, DELAC, …): name, scope, members, chair, email, homepage, and meetings (past/scheduled). Recordings that exist are transcribed like board meetings (`transcripts/cboc-<date>.json`). Built by `build-committees.mjs`. |

### Board Meetings (Aug 2020 - present)

| File | Shape | Use For |
|------|------|---------|
| `meetings-data.json` | Largest file | Comprehensive: all meetings, agenda items, timestamps, topics, threads. **This is the source-of-truth for attachments — every attachment for every meeting back to 2020 lives here at `meetings[].items[].attachments[]` as `{title, href, size}`.** The `href` is a **directly downloadable PDF URL** (BoardDocs `go.boarddocs.com/.../$file/…pdf` for the older meetings; Simbli `Attachment.aspx` for those from June 2025 on — `stats.boarddocs` and `stats.simbli` give the current split). To pull any historical deck/document, grep an item's `title` here and fetch its `href` — see "Finding a specific named board document" for the download caveat. `stats` block has the running totals (`total`, `withVideo`, `withTranscript`, `withMinutes`, `totalItems`, `totalAttachments`, `simbli`, `boarddocs`) and `generated` carries the build date — read them rather than trusting any count written into prose. |
| `meeting-summaries.json` | One per meeting | AI-generated 1-3 sentence summaries per meeting |
| `meeting-summaries-es.json` | One per meeting | Spanish translations of summaries |
| `school-board-summaries.json` | Keyed `date\|item title` | Agenda items tagged to specific schools |
| `board-memos/{date}.json` | Per-meeting | Per-meeting agenda details and staff memo text (the narrative); does **not** carry attachment file URLs — use `meetings-data.json` → `items[].attachments[].href` for those |
| `docket-briefs/{date}.json` (`docket-briefs/index.json`) | Per-meeting | **Pre-meeting packet digest & 100% Consent Calendar screening** (bilingual EN/ES): top time-weighted Open Session items (`topItems[]`) with baseline/certification context (`baselineContext`) and PDF citations (`citations[]`), plus full Consent Calendar screening (`consentScreening.spotlightItems[]` for items ≥$50K, contract amendments/change orders, policy revisions, and charter/Measure U items, plus `routineSummaryEn`/`Es` and scanned-PDF `extractionNotes[]`). Built by `generate-docket-brief.mjs`. |
| `deliberation-recaps/{date}.json` (`deliberation-recaps/index.json`) | Per-meeting | **Evidence-typed post-meeting deliberation recap** (bilingual EN/ES): each deliberated item (`items[]`) strictly separates four evidentiary blocks: `proposal` (packet proposal + PDF citations), `discussion` (summary + interval-verified speaker highlights with `[startSeconds, endSeconds]` video timestamps), `motion_recorded` (provisional spoken motion/vote on video), and `minutes_reconciled` (approved minutes reconciliation status + URL), plus `corrections[]`. Built by `generate-deliberation-recap.mjs`. |
| `attachment-index.json` | One per attachment | Every attachment on every agenda item, flattened for search: `documents[]` = `{title, aid, url, meetingDate, itemLabel, itemTitle}`. Derived from `meetings-data.json` by `build-attachment-index.mjs` as a pipeline stage, so it covers the whole corpus and its attribution matches the meeting record. Use it to establish that a document does **not** exist, which `document-index.json` cannot do on its own — that one is a curated taxonomy and omits item types it does not classify. |
| `youtube-index.json` | Array, one per video | YouTube video links for meeting recordings. Each entry has a `kind` field (`board` or a committee id like `cboc`); board consumers filter to `kind === 'board'`. |
| `timestamp-map.json` | Keyed by meeting date | Agenda item to video timestamp mapping |
| `document-index.json` | Taxonomy | Attachments **classified** by type/subtype/school/year (`documents[]` with `meetingDate`, `itemLabel`, `aid`, `filename`). Good for "all SARCs" / "budget docs for school X". **Caveat: it is a curated taxonomy and omits unclassified item types — e.g. the superintendent employment contract is NOT in it. If a title search here is empty, fall back to `attachment-index.json` before concluding a document doesn't exist.** |

### Vendors & Warrant Registers (vendor payments, FY2014-15 – present)

Every monthly **warrant register** (the board-ratified list of checks the district issued) is parsed into per-payment line items. Use this to answer **"how much does the district pay <vendor> per year?"** and **"who are our biggest vendors?"**

| File | Use For |
|------|---------|
| `warrants-index.json` | One row per monthly register: `month`, `meetingDate`, `format`, `total`, `disbursedTotal`, `printedTotal`, `parseStatus`, `period`, `sourceUrl`. **Read this first** for coverage + which months are fully reconciled. `_metadata.periodOverlaps` lists register pairs to dedupe. |
| `warrants/{YYYY-MM}.json` | Per-register **line items**: `{warrant/check, dateIssued, payee, payeeKey, payeeType (vendor\|individual), amount, status, fundObjects}`. 30k+ rows across 76 files. This is the raw data for vendor-spend questions. |
| `warrant-vendor-aliases.json` | Curated rollup of name variants → canonical vendor (e.g. CalPERS' several legal names, CDW-G, Siemens). Apply when aggregating so one vendor isn't split across spellings. |
| `warrant-pdf-manifest.json` | Provenance for the BoardDocs-era register PDFs (source URL, sha256). |

**Fastest path for a vendor-spend question** (if working in the repo): build the SQLite DB once and query via the CLI —
```bash
npm run build:warrants-db                          # builds ./warrants.db (gitignored)
node scripts/report-vendor-spend.mjs "van pelt"     # spend by fiscal year
node scripts/report-vendor-spend.mjs "van pelt" --detail   # every check + source PDF links
node scripts/report-vendor-spend.mjs --top 25       # biggest vendors all-time
```
The CLI already excludes cancelled checks + superseded registers and footnotes non-reconciled months. To reason without the DB, read `warrants-index.json` then the relevant `warrants/{YYYY-MM}.json` files and sum `amount` by normalized payee (skip `status` starting "Cancelled"/"Voided").

### Board Policies (policies, bylaws, and regulations)

| File/Directory | Shape | Use For |
|------|------|---------|
| `policies-index.json` | One per policy | School board policies global catalog, including codes, titles, revision IDs, and revision dates |
| `board-policies/` | One file per policy | Directory of individual files per policy (e.g. `0100-BP.json`) with full HTML content, sanitized text, footnotes (legal references), and cross-references |
| `policy-titles-es.json` | One per policy | Spanish translations of every policy title (Claude-translated, cached, provenance in `_metadata`); powers /politicas/ |
| `board-policies-es/` | One file per policy, less the exception below | Spanish machine-translations of policy **bodies** — `{ code, type, titleEs, contentTextEs, _metadata }`, same filenames as `board-policies/`. One policy (`6174-E PDF(1)-AR`, a scanned PDF exhibit with no extractable text) intentionally has no file; its page falls back to English. The English Simbli version is the only official text |
| `policy-summaries.json` | One per policy, less the same exception | AI-generated one-sentence summaries, English AND Spanish, under `.summaries["{code}-{type}"]` = `{ title, en, es, sourceHash }`; powers the /policies/ + /politicas/ index pages. Same one intentional gap (no source text → no summary, never invented) |

### Provenance Sidecars

These v1 sidecars describe provenance-migrated datasets without changing their
existing public JSON shapes. Read the matching sidecar for questions such as
“where did this come from?”, “is this official?”, “what generated this?”, or
“which source version was translated?”

| File | Use For |
|------|---------|
| `provenance/rcsd.board-policies.json` | English policy catalog and bodies: official Simbli sources, artifact hashes, record-level lineage, generator version, quality state, and the declared scanned-source exception |
| `provenance/rcsd.board-policies-es.json` | Spanish policy titles and bodies: source-English hashes, translation lineage, LLM invocation references when available, and official-language caveats |
| `provenance/rcsd.board-policy-summaries.json` | Bilingual policy summaries: source-text hashes, derived-record lineage, LLM invocation references when available, and quality exceptions |
| `provenance/rcsd.docket-briefs.json` | Pre-meeting packet digests and consent-calendar screenings (`data/docket-briefs/*.json`): official Simbli memo sources, artifact hashes, generator version, and scanned-PDF exceptions |
| `provenance/rcsd.deliberation-recaps.json` | Post-meeting evidence-typed deliberation recaps (`data/deliberation-recaps/*.json`): separate sources per meeting for the YouTube recording (unhashed), the transcript (hashed `transcripts-slim/{date}.json`), the Simbli packet memos and attachment manifest, and approved minutes where published; artifact hashes and human-reviewed quality state |

Only provenance-migrated families have v1 sidecars today; absence of a sidecar
for a legacy dataset is not evidence that the fact has no source. Fall back to
that dataset's `_metadata`, source fields, and methodology document.

### School Slugs

| Slug | School | Grades | Type |
|------|--------|--------|------|
| `adelante-selby` | Adelante Selby Spanish Immersion | TK-5 | Choice |
| `clifford` | Clifford School | TK-8 | Neighborhood |
| `garfield` | Garfield Community School | K-5 | Neighborhood |
| `henry-ford` | Henry Ford School | TK-5 | Neighborhood |
| `hoover` | Hoover Community School | TK-8 | Neighborhood |
| `kennedy` | John F. Kennedy Middle School | 6-8 | Neighborhood |
| `mckinley-mit` | McKinley Institute of Technology | 6-8 | Choice |
| `north-star` | North Star Academy | 3-8 | Choice |
| `orion` | Orion Alternative School | TK-5 | Choice |
| `roosevelt` | Roosevelt School | TK-5 | Neighborhood |
| `roy-cloud` | Roy Cloud School | TK-8 | Neighborhood |
| `taft` | Taft School | TK-5 | Neighborhood |

## Query Strategy

### Simple lookups (single file)
Read the relevant file and extract the answer. Examples: school phone number, bell schedule, calendar check, meeting summary.

### Cross-file analysis (join reasoning)
Read multiple files and reason across them. Examples: "Which schools have high EL% but low math scores?" requires joining `sarc/sarc-summary.json` (demographics + CAASPP) with `schools.json` (enrollment context).

### Finding a specific named board document (resolution, contract, agreement, MOU, change order, warrant register)
Don't conclude "it isn't in our data" from one empty grep. Follow this order:

1. **grep `data/meetings-data.json`** by title keyword across `meetings[].items[].attachments[]`. This is the **complete, canonical index** — every attachment for every meeting back to 2020, each with a downloadable `href`. (`attachment-index.json` is the same set flattened for search, derived from this file.)
2. Also grep `data/document-index.json` (classified) if you want to filter by type/school/year — but remember it omits unclassified items, so a miss here is **not** authoritative.
3. **Download the PDF** from the attachment's `href` (works for any year). Two gotchas:
   - **BoardDocs `href`s (`go.boarddocs.com/.../$file/…pdf`, the 164 older meetings) 403 a bare request.** Send browser headers: `User-Agent: Mozilla/5.0 …` **and** `Referer: https://go.boarddocs.com/ca/redwood/Board.nsf/Public`. Then they return 200.
   - **R2 is NOT a reliable mirror for pre-June-2025 attachments.** `board-packets/{date}/` only holds full packets from ~June 2025 on; earlier dates have ~1 file (the warrant register). So don't build `https://data.rcsd.info/board-packets/…` URLs for old docs — use the `href`. (For June 2025+ the R2 mirror `board-packets/{date}/{filename}` does work.)
4. If you know the meeting but not the item, read that meeting in `meetings-data.json` to get the agenda item label, then look up its `attachments[]`.

Example: the superintendent's employment contract → grep `meetings-data.json` for `rubalcaba` → meeting `2026-01-21`, item 12.3, attachment `href`. (June 2025+ so it is also mirrored at `https://data.rcsd.info/board-packets/2026-01-21/Superintendent-s-Employment-Contract_Redwood-City-SD-Dr.-Christian-Rubalcaba-202.pdf`.)

**Caveat — decks are image-heavy.** School site-presentation decks (esp. 2024-25) are 3-20 MB but `pdftotext` extracts only ~5-8 KB (bullet text) because most content is photos. Bullet items (e.g. Orion's "Garden Club during Lunchtime") extract fine, but club/program showcases rendered as images do NOT. Use OCR/vision, not `pdftotext`, if you need what's on the picture slides.

### Temporal/topical analysis (meetings corpus)
For "what has the board discussed about X?", search `meetings-data.json` for topic keywords in the `topics` array and item titles, then read `meeting-summaries.json` for context. For deeper detail, read the specific `board-memos/{date}.json` files. See `references/meetings-guide.md` for navigating the meeting corpus.

### Vendor spend / warrant-register queries ("how much do we pay <vendor>?")
1. **Coverage check**: read `data/warrants-index.json`. Note `parseStatus` per month and `_metadata.periodOverlaps`.
2. **Aggregate**: prefer the CLI (`node scripts/report-vendor-spend.mjs "<vendor>"`). Without it, read each `data/warrants/{YYYY-MM}.json`, match the payee (use `payeeKey` + `warrant-vendor-aliases.json` to merge spellings), sum `amount` grouped by **California fiscal year (Jul–Jun)**.
3. **Exclude correctly**: skip line items whose `status` starts with "Cancelled"/"Voided" (no money disbursed), and drop the superseded register in each `periodOverlaps` pair (the shorter-period one) to avoid double-counting.
4. **Caveat the answer**: if any contributing month has `parseStatus` other than `reconciled`, say so (see caveats below). Cite source PDFs via `sourceUrl` in the index.

### Board Policies queries
For "what is the district's policy on X?", follow this 3-step strategy:
1. **Search Index**: First, read `data/policies-index.json`. Perform a text or regex search on the `title` or `code` fields of the `policies` array to identify candidate policy codes and types (e.g. `5141.22 BP` or `9223 AR`).
2. **Read Detail File**: Once you identify the relevant policy code and type, read its individual detail JSON file directly from `data/board-policies/{code}-{type}.json` (e.g. `data/board-policies/9223-AR.json`). For a Spanish answer, the machine-translated body is in `data/board-policies-es/{code}-{type}.json` (`contentTextEs`); note it is unofficial — the English version is authoritative.
3. **Analyze & Present**: Extract the `contentText` for the core policy rules, the `footnotes` for statutory citations (like the CA Education or Government Code), and the `crossRefs` for related governance rules to synthesize an authoritative answer.

### Provenance and generation-history queries

For “where did this policy text or summary come from?” or “which model made
this?”:

1. Identify the output family: English policy, Spanish title/body, or bilingual summary.
2. Read the corresponding `data/provenance/*.json` sidecar above.
3. Use `authority` and `kind` to distinguish official-source mirrors from translations and derived explanations.
4. Follow `recordLineage` inputs and JSON Pointers to the exact source record and hash; report the sidecar's `quality.state` and relevant exceptions.
5. Inspect `llmInvocations` for instrumented generations. Historical cached translations and summaries predate exact invocation capture, so their sidecars are deliberately `partial`: known model/source hashes are retained, but missing request parameters are never invented. Future instrumented calls record the exact requested model, installed SDK, parameters sent, prompt/schema/input hashes, attempts, and the resolved model version when the provider exposes it.

When working outside the repo, replace `data/provenance/` with
`https://data.rcsd.info/json/provenance/`. The currently published release
pointer is `https://data.rcsd.info/json/releases/current.json`.

### Comparative queries
Read the relevant data for all schools and present side-by-side. The data is small enough to load entirely.

For detailed cross-file query examples, consult `references/query-patterns.md`.

## Live Data (Scripts)

Only lunch menus require live API calls. Everything else is answered from local JSON.

### Lunch Menus

Fetch live from the HealthePro API using the bundled script:
```bash
node ${SKILL_DIR}/scripts/lunch-menu.mjs <slug> [date]
node ${SKILL_DIR}/scripts/lunch-menu.mjs orion tomorrow
node ${SKILL_DIR}/scripts/lunch-menu.mjs orion 2026-04-03
```

Date accepts: `YYYY-MM-DD`, `today`, `tomorrow` (defaults to today).

If the script is unavailable, call the HealthePro API directly. See `references/data-schema.md` for endpoint details and school-to-menuId mapping.

### School Lookup (Convenience)

For quick formatted school profiles, the bundled script is available but reading `schools.json` directly is preferred for flexibility:
```bash
node ${SKILL_DIR}/scripts/query-school.mjs <slug> [--sped] [--meetings]
node ${SKILL_DIR}/scripts/query-school.mjs --calendar YYYY-MM-DD
node ${SKILL_DIR}/scripts/query-school.mjs --list
```

## Data Caveats

- **Cell suppression**: CDE data uses `null` where counts are <=10 students (privacy). State this when presenting data.
- **SARC year lag**: 2024-25 SARCs report 2023-24 data. Note the reporting year.
- **CDE data year**: CDE bulk files in `data/cde/` are 2024-25 (more current than SARCs).
- **LTEL at elementary**: Elementary schools (TK-5) typically show 0 LTELs because students haven't been ELs long enough (6+ years). At-Risk is the relevant metric for elementary.
- **Absenteeism codes**: Use reporting category codes (TA=All, RH=Hispanic, SE=English Learners, SS=SED, SD=Students with Disabilities, SH=Homeless). See `references/data-schema.md` for full code table.
- **Staff ratios**: `null` ratio means denominator FTE < 1.0 (CDE doesn't compute ratio).
- **504 plans**: Not tracked by CDE; only available from OCR CRDC (lags ~5 years).
- **AI-generated content**: Meeting summaries and SSC membership data (extracted from PDFs via Claude) are AI-generated and labeled as such.
- **Historical LLM provenance**: Cached policy translations and summaries created before v1 invocation tracking have partial execution metadata. Do not infer absent parameters or claim byte-for-byte reproducibility; newly generated outputs retain the exact invocation envelope described above.
- **Lunch menus**: Published monthly; future months may not yet be available.
- **Bilingual**: Calendar events have `en` and `es` fields. The site has `/schools/` and `/escuelas/` mirrors.
- **Warrant registers**: every line item is reconciled against the register's printed grand total. Most months reconcile exactly; check `parseStatus` in `warrants-index.json`. Three months — **2021-05, 2021-06, 2021-07** (`total-exceeds-detail`) — have complete line items but a printed monthly total that over-counts (~1.9–2.3×, a "Summary"-format artifact); use the summed line items / `disbursedTotal`, never `printedTotal`, for those. Cancelled/voided warrants are listed but disbursed $0 (exclude from spend). Registers list **individual employee reimbursements by name** (`payeeType: "individual"`) alongside business vendors — these are public records. Fiscal year is California Jul–Jun. Fund/object codes (`fundObjects`) are captured for the Escape-era (Jun 2025+) registers only.

## Remote Fallback

If local data files are not available (e.g., repo not cloned), all JSON is published at `https://data.rcsd.info/json/`. Use WebFetch as a fallback. Board meeting videos are on YouTube (links in `youtube-index.json`).

## Additional Resources

### Reference Files

- **`references/data-schema.md`** — Complete field-by-field documentation of every JSON data file, plus HealthePro API details
- **`references/query-patterns.md`** — Examples of cross-file analysis queries with step-by-step approaches
- **`references/meetings-guide.md`** — Navigating the 190-meeting board corpus: structure, timestamps, transcripts

### Website

- **rcsd.info** — school pages at `/schools/{slug}/`, meetings at `/meetings/`, budget at `/budget/`
- **data.rcsd.info** — public JSON and artifact hosting
