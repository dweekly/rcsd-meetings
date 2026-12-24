#!/usr/bin/env node
/**
 * Generate docs/budget/index.html and docs/presupuesto/index.html
 * Comprehensive district budget deep-dive pages.
 */

import { writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { headMeta, siteNav, siteFooter } from './html-parts.mjs';
import {
  caDashboardUrl, RCSD_DISTRICT_CDS, LCAP_YEAR, LCAP_PDF_URL, BUDGET_SOURCE, ACTUALS_SOURCE,
} from './lib/school-year.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');

// ---- Page-specific CSS (reuses district page patterns) ----
const budgetCSS = `
  .section a {
    color: var(--green-mid);
    text-decoration-color: var(--rule);
    text-underline-offset: 2px;
    transition: color 0.15s, text-decoration-color 0.15s;
  }
  .section a:hover {
    color: var(--green-deep);
    text-decoration-color: var(--green-mid);
  }
  .site-header {
    background: var(--green-deep);
    color: var(--cream);
    padding: 0;
    position: relative;
    overflow: hidden;
  }
  .site-header::before {
    content: '';
    position: absolute;
    inset: 0;
    background:
      radial-gradient(ellipse at 20% 80%, rgba(74,140,106,0.3) 0%, transparent 60%),
      radial-gradient(ellipse at 80% 20%, rgba(196,132,45,0.15) 0%, transparent 50%);
    pointer-events: none;
  }
  .header-inner {
    max-width: 900px;
    margin: 0 auto;
    padding: 4rem 2rem 3.5rem;
    position: relative;
  }
  .header-district {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.7rem;
    letter-spacing: 0.15em;
    text-transform: uppercase;
    color: var(--green-light);
    margin-bottom: 1.2rem;
  }
  .header-title {
    font-family: 'Fraunces', Georgia, serif;
    font-size: clamp(2rem, 5vw, 3.2rem);
    font-weight: 300;
    line-height: 1.15;
    color: #fff;
    max-width: 600px;
    font-optical-sizing: auto;
  }
  .header-subtitle {
    margin-top: 1.5rem;
    font-size: 0.95rem;
    color: rgba(255,255,255,0.6);
    line-height: 1.6;
    max-width: 520px;
    font-style: italic;
  }
  .header-meta {
    margin-top: 2rem;
    display: flex;
    gap: 2rem;
    flex-wrap: wrap;
  }
  .header-stat {
    display: flex;
    flex-direction: column;
  }
  .header-stat-value {
    font-family: 'Fraunces', serif;
    font-size: 1.8rem;
    font-weight: 600;
    color: #fff;
    line-height: 1;
  }
  .header-stat-label {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.6rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: rgba(255,255,255,0.45);
    margin-top: 0.35rem;
  }
  .disclaimer {
    background: #fff3cd;
    border-bottom: 2px solid #e0c36a;
    padding: 0.75rem 1.5rem;
    text-align: center;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.72rem;
    letter-spacing: 0.01em;
    line-height: 1.6;
    color: #664d03;
  }
  .proposed-banner {
    max-width: 900px;
    margin: 1.5rem auto 0;
    padding: 1.1rem 1.4rem;
    background: var(--green-wash);
    border: 1px solid var(--green-light);
    border-left: 4px solid var(--green-deep);
    border-radius: 6px;
  }
  .proposed-banner .pb-tag {
    display: inline-block;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.66rem;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--green-deep);
    margin-bottom: 0.35rem;
  }
  .proposed-banner h2 {
    font-size: 1.15rem;
    margin: 0 0 0.2rem;
    border: none;
    padding: 0;
  }
  .proposed-banner .pb-dates {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.72rem;
    color: var(--green-mid);
    margin: 0 0 0.8rem;
  }
  .proposed-banner .pb-figs {
    display: flex;
    flex-wrap: wrap;
    gap: 1.2rem 2rem;
    margin: 0.4rem 0 0.9rem;
  }
  .proposed-banner .pb-fig { line-height: 1.2; }
  .proposed-banner .pb-fig .pb-val {
    display: block;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--green-deep);
  }
  .proposed-banner .pb-fig .pb-lbl {
    display: block;
    font-size: 0.7rem;
    color: var(--green-mid);
  }
  .proposed-banner .pb-docs { font-size: 0.82rem; margin: 0; }
  .proposed-banner .pb-note {
    font-size: 0.72rem;
    color: var(--green-mid);
    margin: 0.55rem 0 0;
    font-style: italic;
  }
  .toc {
    background: var(--cream-dark);
    border-bottom: 1px solid var(--rule);
    position: sticky;
    top: 0;
    z-index: 100;
  }
  .toc-inner {
    max-width: 900px;
    margin: 0 auto;
    padding: 0 2rem;
    display: flex;
    gap: 0;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;
  }
  .toc-inner::-webkit-scrollbar { display: none; }
  .toc a {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.65rem;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-muted);
    text-decoration: none;
    padding: 0.9rem 0.9rem;
    white-space: nowrap;
    border-bottom: 2px solid transparent;
    transition: color 0.2s, border-color 0.2s;
  }
  .toc a:hover {
    color: var(--green-mid);
    border-bottom-color: var(--green-light);
  }
  .toc a.toc-ext {
    color: var(--green-mid);
    font-weight: 600;
    border-bottom-color: var(--green-pale);
  }
  .toc a.toc-ext:hover { color: var(--green-deep); border-bottom-color: var(--green-light); }
  .toc a.active {
    color: var(--green-deep);
    border-bottom-color: var(--green-mid);
    background: var(--cream);
  }
  .content {
    max-width: 900px;
    margin: 0 auto;
    padding: 0 2rem 6rem;
  }
  .section { padding-top: 3.5rem; }
  .section-rule {
    width: 100%;
    height: 1px;
    background: var(--rule);
    margin-bottom: 0;
  }
  .section-num {
    font-family: 'Fraunces', serif;
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--green-light);
    display: inline-block;
    margin-bottom: 0.3rem;
    letter-spacing: 0.02em;
  }
  h2 {
    font-family: 'Fraunces', Georgia, serif;
    font-size: clamp(1.5rem, 3vw, 2rem);
    font-weight: 400;
    line-height: 1.2;
    color: var(--green-deep);
    margin-bottom: 1.5rem;
    font-optical-sizing: auto;
  }
  h3 {
    font-family: 'Fraunces', Georgia, serif;
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--text);
    margin-top: 2.5rem;
    margin-bottom: 0.8rem;
    line-height: 1.3;
  }
  p { margin-bottom: 1rem; max-width: 640px; }
  .wide p { max-width: none; }
  .source {
    font-size: 0.8rem;
    color: var(--text-muted);
    font-style: italic;
  }
  .source a {
    color: var(--text-muted);
    text-decoration: underline;
    text-decoration-color: var(--rule-light);
    text-underline-offset: 2px;
  }
  .source a:hover {
    color: var(--green-mid);
    text-decoration-color: var(--green-mid);
  }
  /* The faint rule color disappears on the tinted callout backgrounds. */
  .callout .source a { text-decoration-color: currentColor; }
  /* Edge shadows show only while columns are hidden on that side: the cream
     covers scroll with the table, the shadows stay put. */
  .table-wrap {
    overflow-x: auto;
    margin: 1.2rem 0 1.5rem;
    -webkit-overflow-scrolling: touch;
    background:
      linear-gradient(to right, var(--cream) 40%, transparent) left / 32px 100% no-repeat local,
      linear-gradient(to left, var(--cream) 40%, transparent) right / 32px 100% no-repeat local,
      linear-gradient(to right, rgba(0,0,0,0.22), transparent) left / 14px 100% no-repeat scroll,
      linear-gradient(to left, rgba(0,0,0,0.22), transparent) right / 14px 100% no-repeat scroll;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.88rem;
    line-height: 1.45;
  }
  thead th {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.65rem;
    font-weight: 500;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-muted);
    text-align: left;
    padding: 0.6rem 0.8rem;
    border-bottom: 2px solid var(--green-deep);
    white-space: nowrap;
  }
  thead th.num { text-align: right; }
  tbody td {
    padding: 0.55rem 0.8rem;
    border-bottom: 1px solid var(--rule-light);
    vertical-align: top;
  }
  tbody td.num {
    text-align: right;
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.82rem;
    white-space: nowrap;
  }
  tbody tr:last-child td {
    border-bottom: 2px solid var(--rule);
  }
  tbody tr.total-row td {
    font-weight: 500;
    border-top: 2px solid var(--green-deep);
    border-bottom: 2px solid var(--green-deep);
    background: var(--green-wash);
  }
  tbody tr:hover td { background: var(--green-wash); }
  .bar-cell { position: relative; min-width: 100px; }
  .bar {
    display: inline-block;
    height: 6px;
    border-radius: 3px;
    margin-right: 0.5rem;
    vertical-align: middle;
    transition: width 0.4s ease;
  }
  .bar-green { background: var(--green-light); }
  .bar-amber { background: var(--amber); }
  .bar-coral { background: var(--coral); }
  .callout {
    background: var(--green-wash);
    border-left: 3px solid var(--green-light);
    padding: 1.2rem 1.5rem;
    margin: 1.5rem 0;
    font-size: 0.92rem;
    max-width: none;
  }
  .callout p { max-width: none; margin-bottom: 0.5rem; }
  .callout p:last-child { margin-bottom: 0; }
  .callout-amber {
    background: #fdf6e8;
    border-left-color: var(--amber);
  }
  .callout-coral {
    background: var(--coral-light);
    border-left-color: var(--coral);
  }
  .glossary {
    columns: 2;
    column-gap: 2.5rem;
    margin-top: 1.5rem;
  }
  .glossary-item {
    break-inside: avoid;
    margin-bottom: 1rem;
    font-size: 0.88rem;
  }
  .glossary-term {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.78rem;
    font-weight: 500;
    color: var(--green-deep);
  }
  .glossary-def {
    color: var(--text-secondary);
    margin-top: 0.15rem;
    line-height: 1.5;
  }
  .trend-item {
    padding: 1.5rem 0;
    border-bottom: 1px solid var(--rule-light);
  }
  .trend-item:last-child { border-bottom: none; }
  .trend-label {
    font-family: 'IBM Plex Mono', monospace;
    font-size: 0.65rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin-bottom: 0.4rem;
  }
  .trend-item p { font-size: 0.92rem; max-width: none; }
  .trend-up { color: var(--green-mid); }
  .trend-down { color: var(--coral); }
  .trend-flat { color: var(--text-muted); }
  @media (max-width: 640px) {
    html { font-size: 15px; }
    .header-inner { padding: 3rem 1.2rem 2.5rem; }
    .content { padding: 0 1.2rem 4rem; }
    .header-meta { gap: 1.5rem; }
    .glossary { columns: 1; }
    .toc a { padding: 0.8rem 0.6rem; font-size: 0.6rem; }
    .proposed-banner { margin: 1.5rem 1rem 0; }
    /* Actual-vs-adopted tables carry two full-dollar columns; tighten them so the
       adopted column isn't hidden off the right edge on a phone. */
    thead th, tbody td { padding: 0.5rem 0.4rem; }
    thead th:first-child, tbody td:first-child { padding-left: 0; }
    tbody td.num { font-size: 0.7rem; letter-spacing: -0.02em; }
  }
  .site-footer { font-size: 0.8rem; text-align: left; }
  .footer-nav { margin-top: 1rem; }
  .footer-nav a { font-size: 0.68rem; margin: 0 1.5rem 0 0; }
`;

// ---- Figures, each with the report it came from ----
//
// Every number on this page lives here or is computed from here, next to the
// report it was copied from. BUDGET_SOURCE and ACTUALS_SOURCE (school-year.mjs)
// name those reports in headings and source notes; the guard below refuses to
// build when a constant has moved but these figures have not, so a bump can
// never relabel old numbers as new ones. To refresh: replace the figures, update
// FIGURES_FROM, then bump the constant.
//
// Sources (all public, archived on R2 from the Board's Simbli agendas):
//   BUDGET   2026-27 First Interim book, approved by the Board 2026-12-16 with a
//            Qualified certification (voice vote, meeting recording 1:03:23;
//            minutes not yet posted). PDF page = printed page through p. 22; after
//            that these are PDF pages. Executive summary p. 7, assumptions p. 8,
//            Fund 01 summary (adopted vs. interim) p. 9, revenue table p. 10,
//            expenditure table p. 11, short-form multi-year projection p. 13, other
//            funds p. 14, Fund 21 p. 18, certification p. 23, criteria and standards
//            pp. 113-145. MYP-26-27-First-Interim.pdf carries identical totals.
//   ADOPTED  2026-27 Adopted Budget, approved 2026-06-24 (4-0, minutes approved
//            2026-08-10). Kept only for the "what changed" comparison, as restated
//            in the First Interim book pp. 9 and 13.
//   ACTUALS  2025-26 Unaudited Actuals book, approved by the Board 2026-09-23
//            (5-0, meeting recording; minutes not yet posted). Executive summary
//            p. 7, Fund 01 summary p. 8, revenue table p. 9, expenditure table
//            p. 10, other funds p. 13, SACS Form 01 fund-balance components.
//   LCAP     2026-27 LCAP adopted 2026-06-24 (LCAP_PDF_URL): Increased or Improved
//            Services p. 74, Total Planned Expenditures Table p. 95; goal totals
//            are the sums of each goal's action rows (Goals & Actions tables).
//   MEASURE_C  San Mateo County Elections, June 2, 2026 Official Results,
//            certified 2026-06-30 (results page and Election Summary Report FINAL).
const FIGURES_FROM = {
  budget: { fiscalYear: '2026-27', report: 'first-interim' },
  actuals: { fiscalYear: '2025-26' },
};
if (FIGURES_FROM.budget.fiscalYear !== BUDGET_SOURCE.fiscalYear
  || FIGURES_FROM.budget.report !== BUDGET_SOURCE.report
  || FIGURES_FROM.actuals.fiscalYear !== ACTUALS_SOURCE.fiscalYear) {
  throw new Error(
    `build-budget.mjs holds figures from the ${FIGURES_FROM.budget.fiscalYear} ${FIGURES_FROM.budget.report} budget `
    + `and ${FIGURES_FROM.actuals.fiscalYear} actuals, but school-year.mjs says BUDGET_SOURCE=${JSON.stringify(BUDGET_SOURCE)} `
    + `ACTUALS_SOURCE=${JSON.stringify(ACTUALS_SOURCE)}. Refresh the figures in build-budget.mjs from the new report `
    + 'before (or together with) bumping the constant. See docs/ANNUAL-REFRESH.md.',
  );
}

const PACKETS = 'https://data.rcsd.info/board-packets';
const DOCS = {
  budgetBook: `${PACKETS}/2026-12-16/2026-27-First-Interim-Book_Final.pdf`,
  budgetMyp: `${PACKETS}/2026-12-16/MYP-26-27-First-Interim.pdf`,
  budgetPresentation: `${PACKETS}/2026-12-16/RCSD-2026-27-First-Interim-Presentation.pdf`,
  adoptedBook: `${PACKETS}/2026-06-24/2026-27-Proposed-Adopted-Budget-Book.pdf`,
  minutes0624: `${PACKETS}/2026-08-10/2026.06.24-Minutes-DRAFT-Closed.Regular.pdf`,
  uaBook: `${PACKETS}/2026-09-23/25.26-Unaudited-Actuals-Book.pdf`,
  uaPresentation: `${PACKETS}/2026-09-23/25-26-UA-Presentation.pdf`,
  gann: `${PACKETS}/2026-09-23/Gann-Limit-Resolution-10-26.27.pdf`,
  staffing1028: `${PACKETS}/2026-10-28/HR-Staffing-Levels-Presentation.pdf`,
  // Dec. 16, 2026 meeting recording, at the start of the staff budget presentation
  // (41:43-57:32) and of the trustee question on one-time cuts (59:50).
  budgetPresentationVideo: 'https://www.youtube.com/watch?v=3K7Y1LzAVJ4&t=2503s',
  budgetQuestionVideo: 'https://www.youtube.com/watch?v=3K7Y1LzAVJ4&t=3590s',
  lcap: LCAP_PDF_URL,
  cdeExhibit: 'https://ias.cde.ca.gov/apportionment/PrincipalApportionmentWebExhibit',
  districtBudget: 'https://www.rcsdk8.net/our-programs-and-services/business-services/district-budget',
  measureCResults: 'https://smcacre.gov/elections/june-2-2026-election-results',
  measureCSummary: 'https://smcacre.gov/system/files/2026-06/51_ElectionSummaryReportFINAL.pdf',
};

// RCSD's LCFF funding as the state computes it: CDE Principal Apportionment Web
// Exhibits (DOCS.cdeExhibit), 2025-26 P-2, School District, "School District LCFF
// Calculation", San Mateo / Redwood City Elementary. Read 2026-10-18. The books'
// "LCFF State Aid" line is line J-9 here, Categorical Minimum State Aid under
// EC 42238.03(e), not formula state aid: Gross State Aid (I-2) is $0 because local
// revenue exceeds the entitlement (L-1, basic aid = TRUE; margin L-2). The 2026-27
// First Interim budgets the same $12,863,512.
// Preliminary, uncertified 2026-27 Census Day count (non-charter), from the HR &
// Staffing Levels Update in the 2026-10-28 packet (DOCS.staffing1028), slide
// "Enrollment: Actuals and Preliminary Census Day". `prior` is the same slide's
// 2025-26 figure, so the change compares like with like (CALPADS certified 6,310).
// The First Interim did not carry a certified count: its assumptions (p. 8) keep the
// June projection and its state form (p. 115) uses INTERIM_STATE_ENROLLMENT below.
// Replace with the CALPADS-certified figure when the district or CDE posts it.
const CENSUS_PRELIM = { total: 6399, tk: 412, k8: 5987, prior: 6309, priorTk: 350, priorK8: 5959 };

// First Interim book p. 115 (Form 01CSI, criterion 2), which differs from p. 8.
const INTERIM_STATE_ENROLLMENT = [6246, 6171, 6097];

const STATE_LCFF = {
  period: { en: '2025-26 P-2', es: '2025-26 P-2' },
  entitlement: 82575924,  // H-3
  localRevenue: 85148208, // I-1
  excess: 2572284,        // L-2
  epa: 1198570,           // I-3
  minStateAid: 12863512,  // J-9 / K-2
};
if (STATE_LCFF.localRevenue - STATE_LCFF.entitlement !== STATE_LCFF.excess) {
  throw new Error('STATE_LCFF: local revenue minus entitlement must equal the excess (CDE line L-2).');
}

const DATES = {
  budgetApproved: { en: 'December 16, 2026', es: '16 de diciembre de 2026' },
  adopted: { en: 'June 24, 2026', es: '24 de junio de 2026' },
  actualsApproved: { en: 'September 23, 2026', es: '23 de septiembre de 2026' },
  secondInterim: { en: 'March 25, 2026', es: '25 de marzo de 2026' },
  measureCCertified: { en: 'June 30, 2026', es: '30 de junio de 2026' },
};

const REPORT_LABEL = {
  adopted: { en: 'Adopted Budget', es: 'Presupuesto Adoptado' },
  'first-interim': { en: 'First Interim Report', es: 'Primer Informe Interino' },
  'second-interim': { en: 'Second Interim Report', es: 'Segundo Informe Interino' },
};
// Table-column wording for the current report.
const REPORT_COLUMN = {
  adopted: { en: 'adopted', es: 'adoptado' },
  'first-interim': { en: '1st interim', es: '1er interino' },
  'second-interim': { en: '2nd interim', es: '2.º interino' },
}[BUDGET_SOURCE.report];
/** "2026-27 First Interim Report" / "Primer Informe Interino 2026-27" */
function budgetName(lang) {
  const label = REPORT_LABEL[BUDGET_SOURCE.report][lang];
  return lang === 'es' ? `${label} ${BUDGET_SOURCE.fiscalYear}` : `${BUDGET_SOURCE.fiscalYear} ${label}`;
}
/** "2025-26 Unaudited Actuals" / "Cierre No Auditado 2025-26" */
function actualsName(lang) {
  return lang === 'es' ? `Cierre No Auditado ${ACTUALS_SOURCE.fiscalYear}` : `${ACTUALS_SOURCE.fiscalYear} Unaudited Actuals`;
}

// General Fund (Fund 01) revenue, by the categories both books use.
// [en label, es label, 2025-26 actual, 2026-27 First Interim]
const REVENUE_ROWS = [
  ['LCFF Minimum State Aid (see note)', 'Ayuda Estatal Mínima LCFF (ver nota)', 13077781, 12863512],
  ['LCFF Education Protection Account', 'Cuenta de Protección Educativa LCFF', 1198570, 1190622],
  ['LCFF Property Taxes (net of in-lieu)', 'Impuestos a la Propiedad LCFF (netos de pagos a charters)', 85060778, 84648001],
  ['Special Education Property Taxes', 'Impuestos a la Propiedad de Educación Especial', 5737822, 8216514],
  ['Federal Revenues', 'Ingresos Federales', 3849746, 4558760],
  ['Other State Revenues', 'Otros Ingresos Estatales', 21663999, 24885486],
  ['Lottery', 'Lotería', 1764923, 1658966],
  ['Local Revenues', 'Ingresos Locales', 13472245, 16221442],
  ['Measure U Parcel Tax', 'Impuesto Parcelario Medida U', 1658889, 1623709],
  ['Transfer in: RDA negotiated agreements (Fund 25)', 'Transferencia: acuerdos negociados RDA (Fondo 25)', 11000000, 3756977],
];
const REVENUE_TOTAL = { actual: 158484752, budget: 159623989 };      // book totals, incl. the transfer
const ACTUAL_TRANSFER_IN = 11000000;
const BUDGET_TRANSFER_IN = 3756977;   // from Fund 25 (book p. 9)
const BUDGET_REVENUE = 155867012;     // Fund 01 revenues before the transfer (book p. 9)

// General Fund (Fund 01) expenditures. [en, es, 2025-26 actual, 2026-27 First Interim]
const EXPENDITURE_ROWS = [
  ['Certificated Salaries (teachers, admin)', 'Salarios Certificados (maestros, admin.)', 54231756, 54408226],
  ['Classified Salaries (support staff)', 'Salarios Clasificados (personal de apoyo)', 28849566, 31125464],
  ['Employee Benefits', 'Beneficios de Empleados', 38440449, 42344569],
  ['Books &amp; Supplies', 'Libros y Materiales', 3392014, 2846227],
  ['Services &amp; Operating Expenses', 'Servicios y Gastos Operativos', 31288708, 36597484],
  ['Capital Outlay', 'Gastos de Capital', 850564, 115423],
  ['Other Outgo &amp; Indirect Costs (net)', 'Otros Pagos y Costos Indirectos (neto)', 162621, -728214],
];
const EXPENDITURE_TOTAL = { actual: 157215678, budget: 166709179 };

// What the June 2026 Adopted Budget said, for the "what changed" table. Copied from
// the First Interim book's own adopted column (pp. 9, 13), which matches the
// adopted book.
const ADOPTED = {
  revenue: 150289231, transferIn: 0, expenditures: 151272528,
  beginning: 12748477, ending: 11765180, reservePct: '3.11%',
  lcff: 111593230, salariesBenefits: 123593452, services: 25281768,
};
const BUDGET_LCFF = 106918649;        // book p. 9; = the four LCFF/special-ed tax rows
const RESTRICTED_INCREASE_PCT = '94%'; // share of the expenditure increase, book p. 7

// 2025-26 close (Unaudited Actuals).
const ACTUALS = {
  revenue: 147484752,          // executive-summary basis: excludes the $11.0M transfer in
  expenditures: 157215678,
  transferIn: ACTUAL_TRANSFER_IN,
  beginningBalance: 17108863,
  endingBalance: 18377937,
  estimatedActualsEnding: 12748477, // what the June budget assumed 2025-26 would end at
  enrollment: 6310,              // Oct 2025 CALPADS (certified)
  ada: '94.70%',
  // SACS Form 01 components of the June 30, 2026 ending balance (rounded to dollars)
  components: [
    ['Nonspendable (revolving cash, stores, prepaids)', 'No disponible (caja chica, inventario, prepagos)', 604327],
    ['Restricted (grants and programs with legal limits)', 'Restringido (subsidios y programas con límites legales)', 10575459],
    ['Assigned (carryover of site and S&amp;C funds)', 'Asignado (sobrantes de escuelas y de S&amp;C)', 930411],
    ['Reserve for Economic Uncertainties (3%)', 'Reserva para Incertidumbre Económica (3%)', 4716470],
    ['Unassigned', 'Sin asignar', 1551270],
  ],
  gannLimit: '$94,351,626.61',
  otherFunds: { f12: 4063385, f13: 5262368, f21: 39071748, f25: 10300259, f35: 22543400, f40: 7570471 },
};

// First Interim multi-year projection (book p. 13). The 2025-26 column is not in that
// table; it is the Unaudited Actuals (ACTUALS above), shown for comparison.
const MYP = {
  years: ['2025-26', '2026-27', '2027-28', '2028-29'],
  revenue: [REVENUE_TOTAL.actual, 159623989, 162217584, 168848760],        // incl. transfers in
  expenditures: [ACTUALS.expenditures, 166709179, 165507409, 170322133],   // net of the unidentified measures
  unidentified: [0, 0, 3786574, 2212613],  // "Unidentified Fiscal Stabilization Measures"
  beginning: [ACTUALS.beginningBalance, 18377937, 11292747, 8002922],
  ending: [ACTUALS.endingBalance, 11292747, 8002922, 6529548],
  restricted: [ACTUALS.components[1][2], 6204292, 2943305, 1310234],
  reserveEU: [ACTUALS.components[3][2], 5001275, 4965222, 5109664],
  unassigned: [ACTUALS.components[4][2], 7180, 14395, 29651],
  otherAssigned: [ACTUALS.components[0][2] + ACTUALS.components[2][2], 80000, 80000, 80000],
  reservePct: ['3.99%', '3.00%', '3.01%', '3.02%'],
  // The book's 2028-29 ending balance ($6,529,548) is $1 less than its own beginning
  // balance plus revenues minus expenditures, and that year's components add to $1
  // more than the printed ending balance: rounding in the book.
  roundingGap: [0, 0, 0, 1],
  componentsGap: [0, 0, 0, 1],
};
const FUND21_BUDGET_END = 5167277;    // Fund 21 projected June 30, 2027 (book pp. 14, 18)
const FUND21_ADOPTED_END = 3350536;   // same, June Adopted Budget (book p. 14)

// Pay settlements since adoption (book pp. 136, 139: Form 01CSI, S8A and S8B).
const SETTLEMENTS = {
  certificated: { pct: ['3.4%', '2.6%'], cost: [1427471, 891019] },
  classified: { pct: ['3.0%', '2.5%'], cost: [672358, 577108] },
};

// First Interim assumptions (book p. 8). [en, es, 26-27, 27-28, 28-29]
const ASSUMPTIONS = [
  ['District Enrollment', 'Inscripción del Distrito', '6,239', '6,212', '6,152'],
  ['Average Daily Attendance', 'Asistencia Diaria Promedio', '95.57%', '95.33%', '95.33%'],
  ['Unduplicated Pupil %', '% de Alumnos No Duplicados', '59.37%', '58.28%', '58.11%'],
  ['LCFF COLA', 'COLA de LCFF', '2.41%', '3.06%', '3.34%'],
  ['CalSTRS Rate', 'Tasa CalSTRS', '19.10%', '19.10%', '19.10%'],
  ['CalPERS Rate', 'Tasa CalPERS', '26.40%', '26.90%', '26.10%'],
  ['Step &amp; Column', 'Escalafón (Step &amp; Column)', '1.50%', '1.50%', '1.50%'],
  ['Property Tax Growth', 'Crecimiento del Impuesto a la Propiedad', '0.00%', '5.00%', '5.00%'],
  ['California CPI', 'IPC de California', '3.08%', '2.75%', '2.68%'],
];
const BUDGET_ENROLLMENT = 6239;
const BUDGET_RESERVE_PCT = MYP.reservePct[1];

// Adopted 2026-27 LCAP. Goal totals are sums of each goal's action rows and
// together equal the plan's Total Funds.
const LCAP = {
  goals: [
    { n: 3, en: 'Academics', es: 'Académicos', amount: 58589581,
      focusEn: 'i-Ready growth in ELA and math; CAASPP for English learners; core classroom staffing (Action 3.1, $53.2M)',
      focusEs: 'Crecimiento en i-Ready en lectura y matemáticas; CAASPP de estudiantes de inglés; personal básico de los salónes (Acción 3.1, $53.2M)' },
    { n: 1, en: 'Engagement &amp; well-being', es: 'Participación y bienestar', amount: 8153952,
      focusEn: 'Social-emotional support (MTSS), attendance, chronic absence, suspensions',
      focusEs: 'Apoyo socioemocional (MTSS), asistencia, ausentismo crónico, suspensiones' },
    { n: 2, en: 'English Learners', es: 'Estudiantes de Inglés', amount: 2585826,
      focusEn: 'ELPAC progress, reclassification, fewer Long-Term English Learners',
      focusEs: 'Progreso en ELPAC, reclasificación, menos estudiantes de inglés a largo plazo (LTEL)' },
  ],
  total: 69329359,
  byFund: { lcff: 67324965, otherState: 1068788, federal: 935606 },
  scEntitlement: 9874917,
  scPercent: '12.122%',
};

const MEASURE_C = {
  yes: 15695, no: 8336, yesPct: '65.31%', noPct: '34.69%',
};

// ---- Formatting helpers and arithmetic checks ----
const fmt = (n) => Math.abs(n).toLocaleString('en-US');
/** $1,234 or ($1,234) for negatives */
const usd = (n) => (n < 0 ? `($${fmt(n)})` : `$${fmt(n)}`);
/** $150.3M with `d` decimals */
const mil = (n, d = 1) => `${n < 0 ? '(' : ''}$${(Math.abs(n) / 1e6).toFixed(d)}M${n < 0 ? ')' : ''}`;
/** "5.00%" -> "5%" for use inside a sentence */
const whole = (p) => p.replace('.00%', '%');
const signed = (n) => (n < 0 ? usd(n) : `+${usd(n)}`);
const pct = (part, whole) => `${((part / whole) * 100).toFixed(1)}%`;
const sum = (a) => a.reduce((s, x) => s + x, 0);

/** Fail the build unless got - want equals the documented gap (0 unless the source itself is off). */
function check(label, got, want, knownGap = 0) {
  if (typeof got === 'string' ? got !== want : got - want !== knownGap) throw new Error(`build-budget.mjs arithmetic: ${label} is ${got}, expected ${want}${knownGap ? ` + ${knownGap}` : ''}`);
}
// The Unaudited Actuals revenue table's rows add to $1 more than its printed
// total: its Local Revenues + Measure U split ($13,472,245 + $1,658,889) is $1
// over SACS local revenue ($15,131,133). The page prints the book's total and
// says so in the source note.
const ACTUAL_REVENUE_ROUNDING = 1;
check('2025-26 revenue rows', sum(REVENUE_ROWS.map(r => r[2])), REVENUE_TOTAL.actual, ACTUAL_REVENUE_ROUNDING);
check('2026-27 revenue rows', sum(REVENUE_ROWS.map(r => r[3])), REVENUE_TOTAL.budget);
check('2026-27 revenue excl. transfer', REVENUE_TOTAL.budget - BUDGET_TRANSFER_IN, BUDGET_REVENUE);
check('2026-27 transfer row', REVENUE_ROWS[9][3], BUDGET_TRANSFER_IN);
check('2026-27 LCFF sources', sum(REVENUE_ROWS.slice(0, 4).map(r => r[3])), BUDGET_LCFF);
check('June adopted roll-forward', ADOPTED.beginning + ADOPTED.revenue + ADOPTED.transferIn - ADOPTED.expenditures, ADOPTED.ending);
check('2025-26 revenue excl. transfer', REVENUE_TOTAL.actual - ACTUAL_TRANSFER_IN, ACTUALS.revenue);
check('2025-26 expenditure rows', sum(EXPENDITURE_ROWS.map(r => r[2])), EXPENDITURE_TOTAL.actual);
check('2026-27 expenditure rows', sum(EXPENDITURE_ROWS.map(r => r[3])), EXPENDITURE_TOTAL.budget);
check('2025-26 close', ACTUALS.beginningBalance + ACTUALS.revenue + ACTUALS.transferIn - ACTUALS.expenditures, ACTUALS.endingBalance);
check('2025-26 components', sum(ACTUALS.components.map(c => c[2])), ACTUALS.endingBalance);
MYP.years.forEach((y, i) => {
  check(`MYP ${y} roll-forward`, MYP.beginning[i] + MYP.revenue[i] - MYP.expenditures[i], MYP.ending[i], MYP.roundingGap[i]);
  check(`MYP ${y} components`, MYP.otherAssigned[i] + MYP.restricted[i] + MYP.reserveEU[i] + MYP.unassigned[i], MYP.ending[i], MYP.componentsGap[i]);
  check(`MYP ${y} reserve %`, `${(((MYP.reserveEU[i] + MYP.unassigned[i]) / MYP.expenditures[i]) * 100).toFixed(2)}%`, MYP.reservePct[i]);
  if (i > 0) check(`MYP ${y} beginning`, MYP.beginning[i], MYP.ending[i - 1]);
});
check('MYP 2026-27 revenue', MYP.revenue[1], REVENUE_TOTAL.budget);
check('MYP 2026-27 expenditures', MYP.expenditures[1], EXPENDITURE_TOTAL.budget);
check('LCAP goals', sum(LCAP.goals.map(g => g.amount)), LCAP.total);
check('LCAP funds', LCAP.byFund.lcff + LCAP.byFund.otherState + LCAP.byFund.federal, LCAP.total);

const budgetNet = REVENUE_TOTAL.budget - EXPENDITURE_TOTAL.budget;              // -7,085,190
const budgetOperating = BUDGET_REVENUE - EXPENDITURE_TOTAL.budget;              // -10,842,167
const actualNet = ACTUALS.endingBalance - ACTUALS.beginningBalance;              // +1,269,074
const actualOperating = ACTUALS.revenue - ACTUALS.expenditures;                  // -9,730,926
const actualReserve = ACTUALS.components[3][2] + ACTUALS.components[4][2];
const actualReservePct = `${((actualReserve / ACTUALS.expenditures) * 100).toFixed(2)}%`;
const budgetReserve = MYP.reserveEU[1] + MYP.unassigned[1];
const perPupilBudget = Math.round(EXPENDITURE_TOTAL.budget / BUDGET_ENROLLMENT);
const perPupilActual = Math.round(ACTUALS.expenditures / ACTUALS.enrollment);
const personnelBudget = EXPENDITURE_ROWS.slice(0, 3).reduce((s, r) => s + r[3], 0);
const personnelPct = pct(personnelBudget, EXPENDITURE_TOTAL.budget);
const propTaxBudget = REVENUE_ROWS[2][3] + REVENUE_ROWS[3][3];
const mcTotal = MEASURE_C.yes + MEASURE_C.no;
const mcNeeded = Math.ceil((mcTotal * 2) / 3);
/** A two-column (actual vs current budget report) amount table. rows: [en, es, actual, budget] */
function compareTable(lang, rows, totals, totalLabel, { pctOf = 'budget' } = {}) {
  const es = lang === 'es';
  const i = es ? 1 : 0;
  const head = es
    ? `<tr><th>Categoría</th><th class="num">${ACTUALS_SOURCE.fiscalYear}<br>real</th><th class="num">${BUDGET_SOURCE.fiscalYear}<br>${REPORT_COLUMN.es}</th><th class="num">% de ${BUDGET_SOURCE.fiscalYear}</th></tr>`
    : `<tr><th>Category</th><th class="num">${ACTUALS_SOURCE.fiscalYear}<br>actual</th><th class="num">${BUDGET_SOURCE.fiscalYear}<br>${REPORT_COLUMN.en}</th><th class="num">% of ${BUDGET_SOURCE.fiscalYear}</th></tr>`;
  const body = rows.map(r => `<tr><td>${r[i]}</td><td class="num">${usd(r[2])}</td><td class="num">${r[3] === 0 ? '&mdash;' : usd(r[3])}</td><td class="num">${r[3] === 0 ? '&mdash;' : pct(r[3], totals[pctOf])}</td></tr>`).join('\n        ');
  return `<div class="table-wrap">
    <table>
      <thead>
        ${head}
      </thead>
      <tbody>
        ${body}
        <tr class="total-row"><td>${totalLabel}</td><td class="num">${usd(totals.actual)}</td><td class="num">${usd(totals.budget)}</td><td class="num">100%</td></tr>
      </tbody>
    </table>
  </div>`;
}

function mypTable(lang) {
  const es = lang === 'es';
  const cols = MYP.years.map((y, i) => (i === 0
    ? (es ? `${y}<br>real` : `${y}<br>actual`)
    : i === 1 ? `${y}<br>${REPORT_COLUMN[lang]}` : (es ? `${y}<br>proyección` : `${y}<br>projection`)));
  const row = (label, vals, f = usd) => `<tr><td>${label}</td>${vals.map(v => `<td class="num">${f(v)}</td>`).join('')}</tr>`;
  const net = MYP.years.map((_, i) => MYP.revenue[i] - MYP.expenditures[i]);
  const netCell = (v) => `<span style="color:var(${v < 0 ? '--coral' : '--green-mid'})">${signed(v)}</span>`;
  return `<div class="table-wrap">
    <table>
      <thead>
        <tr><th></th>${cols.map(c => `<th class="num">${c}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${row(es ? 'Ingresos Totales (con transferencias)' : 'Total Revenues (incl. transfers in)', MYP.revenue)}
        ${row(es ? 'Gastos Totales' : 'Total Expenditures', MYP.expenditures)}
        ${row(es ? '&nbsp;&nbsp;Medidas sin identificar, ya restadas' : '&nbsp;&nbsp;Unidentified measures, already subtracted', MYP.unidentified, v => (v === 0 ? '&mdash;' : usd(v)))}
        ${row(es ? 'Cambio Neto en el Balance' : 'Net Change in Fund Balance', net, netCell)}
        ${row(es ? 'Balance Inicial' : 'Beginning Balance', MYP.beginning)}
        ${row(es ? 'Balance Final' : 'Ending Balance', MYP.ending)}
        ${row(es ? '&nbsp;&nbsp;Parte restringida' : '&nbsp;&nbsp;Restricted part', MYP.restricted)}
        ${row(es ? 'Reserva (3% + sin asignar)' : 'Reserve (3% + unassigned)', MYP.years.map((_, i) => MYP.reserveEU[i] + MYP.unassigned[i]))}
        ${row(es ? '% de Reserva' : 'Reserve %', MYP.reservePct, v => v)}
      </tbody>
    </table>
  </div>`;
}

/** June Adopted Budget vs. the current report (First Interim book p. 9; reserve % p. 13). */
function changeTable(lang) {
  const es = lang === 'es';
  const budget = {
    revenue: BUDGET_REVENUE, transferIn: BUDGET_TRANSFER_IN, expenditures: EXPENDITURE_TOTAL.budget,
    beginning: MYP.beginning[1], ending: MYP.ending[1],
  };
  const net = (b) => b.revenue + b.transferIn - b.expenditures;
  const row = (label, a, b) => `<tr><td>${label}</td><td class="num">${usd(a)}</td><td class="num">${usd(b)}</td><td class="num">${signed(b - a)}</td></tr>`;
  return `<div class="table-wrap">
    <table>
      <thead>
        <tr><th>${es ? 'Fondo General' : 'General Fund'} ${BUDGET_SOURCE.fiscalYear}</th><th class="num">${es ? 'Adoptado<br>(junio)' : 'Adopted<br>(June)'}</th><th class="num">${REPORT_COLUMN[lang]}<br>${es ? '(dic.)' : '(Dec.)'}</th><th class="num">${es ? 'Cambio' : 'Change'}</th></tr>
      </thead>
      <tbody>
        ${row(es ? 'Ingresos' : 'Revenue', ADOPTED.revenue, budget.revenue)}
        ${row(es ? 'Transferencia del Fondo 25' : 'Transfer in from Fund 25', ADOPTED.transferIn, budget.transferIn)}
        ${row(es ? 'Gastos' : 'Expenditures', ADOPTED.expenditures, budget.expenditures)}
        ${row(es ? 'Cambio Neto en el Balance' : 'Net Change in Fund Balance', net(ADOPTED), net(budget))}
        ${row(es ? 'Balance Inicial' : 'Beginning Balance', ADOPTED.beginning, budget.beginning)}
        ${row(es ? 'Balance Final' : 'Ending Balance', ADOPTED.ending, budget.ending)}
        <tr><td>${es ? '% de Reserva' : 'Reserve %'}</td><td class="num">${ADOPTED.reservePct}</td><td class="num">${BUDGET_RESERVE_PCT}</td><td class="num"></td></tr>
      </tbody>
    </table>
  </div>`;
}

function assumptionsTable(lang) {
  const es = lang === 'es';
  return `<div class="table-wrap">
    <table>
      <thead>
        <tr><th>${es ? 'Supuesto' : 'Assumption'}</th>${MYP.years.slice(1).map(y => `<th class="num">${y}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${ASSUMPTIONS.map(a => `<tr><td>${es ? a[1] : a[0]}</td>${a.slice(2).map(v => `<td class="num">${v}</td>`).join('')}</tr>`).join('\n        ')}
      </tbody>
    </table>
  </div>`;
}

function lcapTable(lang) {
  const es = lang === 'es';
  return `<div class="table-wrap">
    <table>
      <thead>
        <tr><th>${es ? 'Meta LCAP' : 'LCAP Goal'}</th><th class="num">${es ? 'Monto' : 'Amount'}</th><th>${es ? 'Enfoque' : 'Focus'}</th></tr>
      </thead>
      <tbody>
        ${LCAP.goals.map(g => `<tr><td>${es ? 'Meta' : 'Goal'} ${g.n}: ${es ? g.es : g.en}</td><td class="num">${usd(g.amount)}</td><td>${es ? g.focusEs : g.focusEn}</td></tr>`).join('\n        ')}
        <tr class="total-row"><td>${es ? 'Total LCAP' : 'Total LCAP'}</td><td class="num">${usd(LCAP.total)}</td><td></td></tr>
      </tbody>
    </table>
  </div>`;
}

function componentsTable(lang) {
  const es = lang === 'es';
  return `<div class="table-wrap">
    <table>
      <thead>
        <tr><th>${es ? `Balance final al 30 de junio de 2026` : 'Ending balance, June 30, 2026'}</th><th class="num">${es ? 'Monto' : 'Amount'}</th></tr>
      </thead>
      <tbody>
        ${ACTUALS.components.map(c => `<tr><td>${es ? c[1] : c[0]}</td><td class="num">${usd(c[2])}</td></tr>`).join('\n        ')}
        <tr class="total-row"><td>${es ? 'Balance Final Total' : 'Total Ending Balance'}</td><td class="num">${usd(ACTUALS.endingBalance)}</td></tr>
      </tbody>
    </table>
  </div>`;
}

const docLink = (href, label) => `<a href="${href}" target="_blank" rel="noopener">${label}</a>`;

// ---- Banner: what this page is built from (bilingual) ----
function sourceBanner(lang) {
  const es = lang === 'es';
  const figs = es
    ? [[mil(BUDGET_REVENUE), `Ingresos ${BUDGET_SOURCE.fiscalYear}`], [mil(EXPENDITURE_TOTAL.budget), `Gastos ${BUDGET_SOURCE.fiscalYear}`], [BUDGET_RESERVE_PCT, `Reserva ${BUDGET_SOURCE.fiscalYear} (mín. 3%)`], [mil(MYP.ending[1], 2), `Balance proyectado al cierre de ${BUDGET_SOURCE.fiscalYear}`]]
    : [[mil(BUDGET_REVENUE), `${BUDGET_SOURCE.fiscalYear} revenues`], [mil(EXPENDITURE_TOTAL.budget), `${BUDGET_SOURCE.fiscalYear} expenditures`], [BUDGET_RESERVE_PCT, `${BUDGET_SOURCE.fiscalYear} reserve (3% min.)`], [mil(MYP.ending[1], 2), `${BUDGET_SOURCE.fiscalYear} projected ending balance`]];
  const docs = [
    docLink(DOCS.budgetBook, es ? `Libro del ${budgetName('es')}` : `${budgetName('en')} book`),
    docLink(DOCS.uaBook, es ? `Libro del ${actualsName('es')}` : `${actualsName('en')} book`),
    docLink(DOCS.lcap, es ? `LCAP ${LCAP_YEAR} adoptado` : `Adopted ${LCAP_YEAR} LCAP`),
  ].join(' · ');
  return `
<div class="proposed-banner">
  <span class="pb-tag">${es ? 'Fuentes de esta página' : 'What this page is built from'}</span>
  <h2>${es ? `${budgetName('es')} y ${actualsName('es')}` : `${budgetName('en')} and ${actualsName('en')}`}</h2>
  <p class="pb-dates">${es
    ? `${budgetName('es')} aprobado por la Junta con certificación Calificada: ${DATES.budgetApproved.es} (voto de viva voz) · Cierre no auditado aprobado: ${DATES.actualsApproved.es}`
    : `${budgetName('en')} approved by the Board with a Qualified certification: ${DATES.budgetApproved.en} (voice vote) · Unaudited Actuals approved: ${DATES.actualsApproved.en}`}</p>
  <div class="pb-figs">
    ${figs.map(([v, l]) => `<div class="pb-fig"><span class="pb-val">${v}</span><span class="pb-lbl">${l}</span></div>`).join('\n    ')}
  </div>
  <p class="pb-docs">${es ? 'Documentos: ' : 'Documents: '}${docs}</p>
  <p class="pb-note">${es
    ? 'La aprobación se tomó de la <a href="/reuniones/2026-12-16/">grabación de la reunión</a>; el acta todavía no está publicada. El próximo informe del distrito es el Segundo Informe Interino, en marzo. Las cifras que vienen de un informe anterior dicen de cuál y de qué fecha son.'
    : 'The approval is taken from the <a href="/meetings/2026-12-16/">meeting recording</a>; the minutes are not posted yet. The district’s next report is the Second Interim, in March. Any figure on this page from an older report names that report and its date.'}</p>
</div>`;
}

// 2025-26 SPSA budget summaries (same table in both languages; school names are proper nouns).
const SPSA_ROWS = `        <tr><td>Orion</td><td class="num">$1,062K</td><td class="num">$1,934</td><td class="num">&mdash;</td><td class="num">$150K</td><td class="num">$721K</td><td class="num">$131K</td><td class="num">$59K</td></tr>
        <tr><td>Adelante Selby</td><td class="num">$854K</td><td class="num">$1,356</td><td class="num">$73K</td><td class="num">$383K</td><td class="num">$165K</td><td class="num">$147K</td><td class="num">$86K</td></tr>
        <tr><td>McKinley MIT</td><td class="num">$795K</td><td class="num">$1,982</td><td class="num">$27K</td><td class="num">$616K</td><td class="num">&mdash;</td><td class="num">$75K</td><td class="num">$77K</td></tr>
        <tr><td>Hoover</td><td class="num">$734K</td><td class="num">$1,114</td><td class="num">$128K</td><td class="num">$307K</td><td class="num">&mdash;</td><td class="num">$183K</td><td class="num">$116K</td></tr>
        <tr><td>Roy Cloud</td><td class="num">$695K</td><td class="num">$1,046</td><td class="num">&mdash;</td><td class="num">$292K</td><td class="num">$215K</td><td class="num">$117K</td><td class="num">$71K</td></tr>
        <tr><td>Henry Ford</td><td class="num">$681K</td><td class="num">$1,476</td><td class="num">$61K</td><td class="num">$324K</td><td class="num">$75K</td><td class="num">$147K</td><td class="num">$75K</td></tr>
        <tr><td>Clifford</td><td class="num">$665K</td><td class="num">$1,001</td><td class="num">$73K</td><td class="num">$129K</td><td class="num">$196K</td><td class="num">$173K</td><td class="num">$93K</td></tr>
        <tr><td>North Star</td><td class="num">$564K</td><td class="num">$1,020</td><td class="num">&mdash;</td><td class="num">$44K</td><td class="num">$326K</td><td class="num">$135K</td><td class="num">$59K</td></tr>
        <tr><td>Kennedy</td><td class="num">$563K</td><td class="num">$714</td><td class="num">$76K</td><td class="num">$159K</td><td class="num">$20K</td><td class="num">$192K</td><td class="num">$117K</td></tr>
        <tr><td>Roosevelt</td><td class="num">$410K</td><td class="num">$1,192</td><td class="num">$55K</td><td class="num">$158K</td><td class="num">&mdash;</td><td class="num">$109K</td><td class="num">$88K</td></tr>
        <tr><td>Garfield</td><td class="num">$243K</td><td class="num">$936</td><td class="num">$55K</td><td class="num">$19K</td><td class="num">&mdash;</td><td class="num">$79K</td><td class="num">$90K</td></tr>
        <tr><td>Taft</td><td class="num">$238K</td><td class="num">$733</td><td class="num">$69K</td><td class="num">&mdash;</td><td class="num">&mdash;</td><td class="num">$97K</td><td class="num">$72K</td></tr>`;

// ---- English body content ----
function enBody() {
  return `
<header class="site-header">
  <div class="header-inner">
    <div class="header-district">Redwood City School District</div>
    <h1 class="header-title">District Budget Deep Dive</h1>
    <p class="header-subtitle">A comprehensive guide to how RCSD raises and spends roughly $160 million a year, including school bonds, parcel taxes, and the multi-year fiscal outlook.</p>
    <div class="header-meta">
      <div class="header-stat">
        <span class="header-stat-value">${mil(EXPENDITURE_TOTAL.budget)}</span>
        <span class="header-stat-label">${BUDGET_SOURCE.fiscalYear} Expenditures</span>
      </div>
      <div class="header-stat">
        <span class="header-stat-value">${usd(perPupilBudget)}</span>
        <span class="header-stat-label">Per-Pupil Spending</span>
      </div>
      <div class="header-stat">
        <span class="header-stat-value">${BUDGET_RESERVE_PCT}</span>
        <span class="header-stat-label">Reserve (3% Min.)</span>
      </div>
      <div class="header-stat">
        <span class="header-stat-value">${mil(-budgetNet)}</span>
        <span class="header-stat-label">Projected Drop in Fund Balance ${BUDGET_SOURCE.fiscalYear}</span>
      </div>
    </div>
  </div>
</header>

<div class="disclaimer">
  Data sourced from the ${budgetName('en')} (approved ${DATES.budgetApproved.en}), the ${actualsName('en')} (approved ${DATES.actualsApproved.en}), the adopted ${LCAP_YEAR} LCAP, 2025-26 SPSAs, and San Mateo County&rsquo;s certified election results. This is an independent community resource, not an official district publication.
</div>

${sourceBanner('en')}

<nav class="toc" aria-label="Page sections">
  <div class="toc-inner">
    <a href="#overview">Overview</a>
    <a href="#revenue">Revenue</a>
    <a href="#bonds">Bonds</a>
    <a href="#parcel-tax">Parcel Tax</a>
    <a href="#spending">Spending</a>
    <a href="#outlook">Outlook</a>
    <a href="#schools">Schools</a>
    <a href="#documents">Documents</a>
    <a href="#glossary">Glossary</a>
    <a href="/vendors/" class="toc-ext">Vendor Spending &rarr;</a>
  </div>
</nav>

<main class="content">

${sectionOverviewEN()}
${sectionRevenueEN()}
${sectionBondsEN()}
${sectionParcelTaxEN()}
${sectionSpendingEN()}
${sectionOutlookEN()}
${sectionSchoolsEN()}
${sectionDocumentsEN()}
${sectionGlossaryEN()}

</main>`;
}

// ---- Section 1: Overview ----
function sectionOverviewEN() {
  return `
<section class="section" id="overview">
  <div class="section-rule"></div>
  <span class="section-num">01</span>
  <h2>Budget Overview</h2>

  <p>The Redwood City School District (RCSD) runs 12 TK-8 schools. Its ${budgetName('en')}, approved by the Board on ${DATES.budgetApproved.en}, projects <strong>${mil(EXPENDITURE_TOTAL.budget)}</strong> in General Fund spending against ${mil(BUDGET_REVENUE)} in revenue. A ${mil(BUDGET_TRANSFER_IN, 2)} transfer from another district fund covers part of that gap, and the fund balance is projected to fall by the remaining ${mil(-budgetNet, 2)}. The report assumes ${BUDGET_ENROLLMENT.toLocaleString('en-US')} students, down from ${ACTUALS.enrollment.toLocaleString('en-US')} in 2025-26.</p>

  <div class="callout callout-amber">
    <p><strong>The report carries a "Qualified" certification.</strong> Twice a year a California district certifies whether it can pay its bills this year and the next two. Positive means it will; Qualified means it <em>may not</em>; Negative means it will not be able to. Staff recommended Qualified because of the projections and the need to identify "fiscal stabilization measures": ${mil(MYP.unidentified[2], 2)} in 2027-28 and ${mil(MYP.unidentified[3], 2)} in 2028-29 that the projection already counts but nobody has specified. See the <a href="#outlook">Multi-Year Fiscal Outlook</a>.</p>
    <p class="source">Source: ${docLink(DOCS.budgetBook, budgetName('en'))}, executive summary (p. 7) and certification form (PDF p. 23).</p>
  </div>

  <h3>Community-Funded (Basic Aid) Status</h3>
  <p>RCSD is one of roughly 100 "community-funded" (formerly "Basic Aid") districts in California. This means local property tax revenue <em>exceeds</em> what the state would otherwise provide through the Local Control Funding Formula (LCFF). The district keeps all of its local property tax revenue. In the state's ${STATE_LCFF.period.en} calculation, RCSD's local revenue came in ${mil(STATE_LCFF.excess, 1)} above its LCFF entitlement of ${mil(STATE_LCFF.entitlement, 1)}, so the formula owes it no state aid. RCSD does still get two LCFF payments from the state: ${mil(STATE_LCFF.epa, 1)} from the Education Protection Account, which every district receives, and a <em>minimum state aid</em> guarantee of ${mil(STATE_LCFF.minStateAid, 1)} (see Revenue below).</p>

  <div class="callout">
    <p><strong>What does Basic Aid mean in practice?</strong> RCSD's funding rises and falls with local property values, not with state budget decisions. When property values grow, so does district revenue. But unlike state-funded districts, RCSD does not receive automatic cost-of-living adjustments from Sacramento. RCSD still has an LCFF Supplemental and Concentration entitlement, projected at ${mil(LCAP.scEntitlement, 2)} for ${LCAP_YEAR} in the adopted LCAP, based on its share of unduplicated pupils (low-income, English Learner, foster, and homeless students; ${ASSUMPTIONS[2][2]} in the First Interim's assumptions). In a community-funded district that entitlement is funded from the district's own property tax revenue rather than as a separate state check. Its main effect is to set the LCAP minimum-proportionality spending floor for those students.</p>
  </div>

  <h3>Budget at a Glance</h3>
  <div class="table-wrap">
    <table>
      <thead>
        <tr><th>General Fund</th><th class="num">${ACTUALS_SOURCE.fiscalYear}<br>actual</th><th class="num">${BUDGET_SOURCE.fiscalYear}<br>${REPORT_COLUMN.en}</th></tr>
      </thead>
      <tbody>
        <tr><td>Revenue</td><td class="num">${usd(ACTUALS.revenue)}</td><td class="num">${usd(BUDGET_REVENUE)}</td></tr>
        <tr><td>Transfer in (RDA negotiated agreements)</td><td class="num">${usd(ACTUALS.transferIn)}</td><td class="num">${usd(BUDGET_TRANSFER_IN)}</td></tr>
        <tr><td>Expenditures</td><td class="num">${usd(ACTUALS.expenditures)}</td><td class="num">${usd(EXPENDITURE_TOTAL.budget)}</td></tr>
        <tr><td>Net Change in Fund Balance</td><td class="num" style="color:var(--green-mid)">${signed(actualNet)}</td><td class="num" style="color:var(--coral)">${usd(budgetNet)}</td></tr>
        <tr><td>Beginning Fund Balance</td><td class="num">${usd(ACTUALS.beginningBalance)}</td><td class="num">${usd(MYP.beginning[1])}</td></tr>
        <tr><td>Ending Fund Balance</td><td class="num">${usd(ACTUALS.endingBalance)}</td><td class="num">${usd(MYP.ending[1])}</td></tr>
        <tr><td>Reserve (3% min. + unassigned)</td><td class="num">${usd(actualReserve)} (${actualReservePct})</td><td class="num">${usd(budgetReserve)} (${BUDGET_RESERVE_PCT})</td></tr>
        <tr><td>Per-Pupil Spending&dagger;</td><td class="num">~${usd(perPupilActual)}</td><td class="num">~${usd(perPupilBudget)}</td></tr>
        <tr><td>District Enrollment</td><td class="num">${ACTUALS.enrollment.toLocaleString('en-US')}</td><td class="num">${BUDGET_ENROLLMENT.toLocaleString('en-US')} (projected)</td></tr>
        <tr><td>Average Daily Attendance</td><td class="num">${ACTUALS.ada}</td><td class="num">${ASSUMPTIONS[1][2]} (assumed)</td></tr>
      </tbody>
    </table>
  </div>
  <p class="source">&dagger; rcsd.info calculation: General Fund expenditures &divide; enrollment.</p>
  <p class="source">Sources: ${docLink(DOCS.budgetBook, budgetName('en'))}, approved ${DATES.budgetApproved.en} (pp. 7-11, 13); ${docLink(DOCS.uaBook, actualsName('en'))}, approved ${DATES.actualsApproved.en} (pp. 7-10). Revenue is shown without the transfers in from Fund 25, which have their own row.</p>

  <h3>What Changed Since the Budget Was Adopted in June</h3>
  ${changeTable('en')}
  <ul>
    <li><strong>Property taxes came in flat.</strong> The June budget assumed 5% growth. The county's P-1 estimate led the district to cut that to ${whole(ASSUMPTIONS[7][2])} for ${BUDGET_SOURCE.fiscalYear}, and LCFF revenue is ${mil(ADOPTED.lcff - BUDGET_LCFF, 2)} lower as a result. Larger federal, state and local revenues, which the book attributes to 2025-26 carryover and new funding, more than made up the difference in total revenue.</li>
    <li><strong>Spending is ${mil(EXPENDITURE_TOTAL.budget - ADOPTED.expenditures, 2)} higher.</strong> Services and operating costs account for ${mil(EXPENDITURE_ROWS[4][3] - ADOPTED.services, 2)} of it (again carryover and new funding, per the book) and salaries and benefits for ${mil(personnelBudget - ADOPTED.salariesBenefits, 2)}. About ${RESTRICTED_INCREASE_PCT} of the increase is restricted spending, meaning money that can only be used for set purposes.</li>
    <li><strong>A transfer was added.</strong> ${mil(BUDGET_TRANSFER_IN, 2)} moves in from Fund 25 "to cover the increase in salaries and benefits."</li>
    <li><strong>The year started from a higher balance,</strong> because 2025-26 closed better than the June estimate. That is why the ending balance is only ${mil(ADOPTED.ending - MYP.ending[1], 2)} lower than planned in June.</li>
  </ul>
  <p class="source">Source: ${docLink(DOCS.budgetBook, budgetName('en'))}, executive summary (p. 7), Fund 01 summary (p. 9) and multi-year projection (p. 13), which restate the ${docLink(DOCS.adoptedBook, `${BUDGET_SOURCE.fiscalYear} Adopted Budget`)} of ${DATES.adopted.en}; explanations from the state criteria review (PDF pp. 120, 129).</p>

  <h3>How ${ACTUALS_SOURCE.fiscalYear} Actually Ended</h3>
  <p>The ${actualsName('en')} close the books on the year that ended June 30, 2026. Spending exceeded revenue by ${usd(-actualOperating)}, but an ${mil(ACTUALS.transferIn)} transfer in from the district's RDA negotiated-agreement funds more than covered the gap, so the General Fund balance <strong>grew ${mil(actualNet, 2)}</strong>, from ${mil(ACTUALS.beginningBalance, 2)} to ${mil(ACTUALS.endingBalance, 2)}. That is about $5.63 million better than the June estimate, mostly because expenditures came in $9.54 million under projection (chiefly services and operating costs, books and supplies, and benefits). Reserves ended at ${actualReservePct} of expenditures (the book rounds this to 4.0%), above the 3% state minimum.</p>
  ${componentsTable('en')}
  <p>The district also certified that its 2025-26 spending subject to the state's Gann (Proposition 4) appropriations limit was exactly at that limit, ${ACTUALS.gannLimit} (${docLink(DOCS.gann, 'Resolution No. 10')}, adopted ${DATES.actualsApproved.en}).</p>
  <p class="source">Source: ${docLink(DOCS.uaBook, actualsName('en'))} (executive summary p. 7; Fund 01 summary p. 8; SACS Form 01 components of ending fund balance), approved by the Board ${DATES.actualsApproved.en}. ${docLink(DOCS.uaPresentation, 'Board presentation')}.</p>

  <h3>What This Page Covers (And What It Doesn't)</h3>
  <p>The numbers above describe <strong>Fund 01, the General Fund</strong> &mdash; RCSD's main operating fund and the source for teacher salaries, instructional programs, and day-to-day operations. The General Fund is the right lens for "what's the district's budget?" because it's by far the largest fund and drives most policy decisions. But the district also operates several separately-accounted funds that don't appear in the ${mil(EXPENDITURE_TOTAL.budget)} figure (balances at June 30, 2026):</p>
  <ul>
    <li><strong>Fund 12 &mdash; Child Development Center (CDC):</strong> the State Preschool Program (CSPP) and other early-childhood operations, funded primarily by state preschool grants and parent fees. Balance ${mil(ACTUALS.otherFunds.f12, 2)}.</li>
    <li><strong>Fund 13 &mdash; Cafeteria / Child Nutrition Services (CNS):</strong> the school meals program, funded by federal and state meal reimbursements plus meal sales. Balance ${mil(ACTUALS.otherFunds.f13, 2)}.</li>
    <li><strong>Fund 21 &mdash; Building Fund:</strong> proceeds from voter-approved general obligation bonds (Measures S and T), restricted to capital improvements. Covered separately in the <a href="#bonds">Bonds &amp; Construction</a> section.</li>
    <li><strong>Funds 25, 35 and 40 &mdash; capital funds:</strong> Capital Facilities (${mil(ACTUALS.otherFunds.f25, 2)}), County School Facilities (${mil(ACTUALS.otherFunds.f35, 2)}) and Special Reserve for Capital Outlay (${mil(ACTUALS.otherFunds.f40, 2)}).</li>
  </ul>
  <p>Other smaller funds (debt service, deferred maintenance, etc.) exist but are non-material to district operations. Unless otherwise noted, the rest of this page describes Fund 01.</p>
  <p class="source">Other-fund balances: ${docLink(DOCS.uaBook, actualsName('en'))}, Summary of Other Funds (p. 13).</p>
</section>`;
}

// ---- Section 2: Revenue ----
function sectionRevenueEN() {
  return `
<section class="section" id="revenue">
  <div class="section-rule"></div>
  <span class="section-num">02</span>
  <h2>Where the Money Comes From</h2>

  <p>The ${budgetName('en')} projects <strong>${mil(REVENUE_TOTAL.budget)}</strong> coming into the General Fund: ${mil(BUDGET_REVENUE)} in revenue from local property taxes, state and federal funds, and local sources, plus a ${mil(BUDGET_TRANSFER_IN, 2)} transfer from Fund 25. Because RCSD is a community-funded district, local property taxes are the single largest source. The ${ACTUALS_SOURCE.fiscalYear} column shows what actually came in last year.</p>

  ${compareTable('en', REVENUE_ROWS, REVENUE_TOTAL, 'Total Revenue and Transfers In')}
  <p class="source">Sources: ${docLink(DOCS.budgetBook, budgetName('en'))}, General Fund Sources of Revenue (p. 10); ${docLink(DOCS.uaBook, actualsName('en'))}, General Fund Sources of Revenue (p. 9). Both books' revenue tables use these categories, and both totals include the transfer from Fund 25, so they are higher than the revenue totals in the Overview. Percentages are rounded. The ${ACTUALS_SOURCE.fiscalYear} rows add to $${ACTUAL_REVENUE_ROUNDING} more than the book's printed total, a rounding difference in the book. <strong>Note on minimum state aid:</strong> the books call this line "LCFF State Aid". The state's ${docLink(DOCS.cdeExhibit, 'Principal Apportionment exhibit')} (${STATE_LCFF.period.en}, School District LCFF Calculation) shows what it is: not formula aid, which is $0 for RCSD, but <em>Categorical Minimum State Aid</em> (${usd(STATE_LCFF.minStateAid)}, line J-9). When LCFF replaced the old funding system in 2013, the law (Education Code 42238.03(e)) guaranteed every district at least the state aid it had been getting; for a community-funded district that is the state money it got for special programs in 2012-13. It is a different figure from the Supplemental &amp; Concentration entitlement described below.</p>

  <h3>Property Taxes &mdash; The Foundation</h3>
  <p>Local property taxes (LCFF property taxes plus Special Education property taxes) are projected at ${mil(propTaxBudget)}, or ${pct(propTaxBudget, REVENUE_TOTAL.budget)} of ${BUDGET_SOURCE.fiscalYear} General Fund revenue and transfers. San Mateo County collects property taxes and distributes the district's share. Because RCSD is community-funded, it keeps all allocated property tax revenue rather than returning a portion to the state. The LCFF property-tax line is shown net of the "in-lieu" property taxes the district passes to charter schools.</p>
  <p>The district assumes ${whole(ASSUMPTIONS[7][2])} property tax growth this year, based on the county's P-1 estimate, and ${whole(ASSUMPTIONS[7][3])} in each of the next two. In June it had assumed 5% for this year too. Its presentation shows property tax and RDA receipts together at $96.36 million, against $96.52 million in 2025-26 (${docLink(DOCS.budgetPresentation, 'slide 5')}). Also, as the district notes, "the vast majority of homes in the RCSD attendance zone were purchased when property values were much lower," meaning assessed values (and thus tax revenue) may be lower than neighboring districts with higher turnover.</p>

  <h3>LCFF Supplemental &amp; Concentration Entitlement</h3>
  <p>The adopted ${LCAP_YEAR} LCAP projects RCSD's LCFF Supplemental and Concentration amount at <strong>${usd(LCAP.scEntitlement)}</strong>. This is the <em>entitlement amount</em> calculated by the LCFF formula from the share of RCSD's students who are unduplicated pupils (qualifying as low-income, English Learner, foster youth, or homeless). For state-funded districts this would arrive as separate state cash; for a community-funded district like RCSD the entitlement is funded from the district's own property tax revenue. The amount still has real consequences: it sets the LCAP minimum-proportionality spending floor, meaning the district must show at least this much being directed toward increased or improved services for unduplicated pupils. For ${LCAP_YEAR} the LCAP sets the required percentage to increase or improve services at ${LCAP.scPercent}.</p>
  <p class="source">Source: ${docLink(DOCS.lcap, `Adopted ${LCAP_YEAR} LCAP`)}, Increased or Improved Services (p. 74) and Total Planned Expenditures Table (p. 95).</p>

  <h3>Federal Funds</h3>
  <p>Federal revenues (${mil(REVENUE_ROWS[4][3])}, ${pct(REVENUE_ROWS[4][3], REVENUE_TOTAL.budget)} of ${BUDGET_SOURCE.fiscalYear} revenue and transfers) include Title I grants for high-poverty schools, Title III for English Learner programs, and IDEA funding for special education. Seven of the district's 12 schools receive Title I funding (2025-26 SPSAs). Federal funds are "restricted," meaning they must be spent on specific federally mandated purposes.</p>

  <h3>RDA Transfers</h3>
  <p>In ${ACTUALS_SOURCE.fiscalYear} the General Fund received an <strong>${mil(ACTUALS.transferIn)} transfer</strong> from Fund 25, where the district holds money from its negotiated agreements with the former redevelopment agency (RDA). That was ${pct(ACTUALS.transferIn, REVENUE_TOTAL.actual)} of the year's revenue and transfers. The June budget included none for ${BUDGET_SOURCE.fiscalYear}; the ${budgetName('en')} adds <strong>${usd(BUDGET_TRANSFER_IN)}</strong>, which the book says is to cover the increase in salaries and benefits, and includes none in 2027-28 or 2028-29.</p>

  <div class="callout callout-coral">
    <p><strong>What are restricted vs. unrestricted funds?</strong> "Restricted" funds come with legal strings attached: federal Title I money must serve low-income students, bond money can only pay for facilities, and Measure U funds can only support the programs voters approved. "Unrestricted" funds (primarily property taxes) can be used for any lawful purpose. Of the ${mil(ACTUALS.endingBalance, 2)} General Fund balance at June 30, 2026, ${mil(ACTUALS.components[1][2], 2)} is restricted, leaving a modest unrestricted cushion.</p>
  </div>
</section>`;
}

// ---- Section 3: Bonds ----
function sectionBondsEN() {
  return `
<section class="section" id="bonds">
  <div class="section-rule"></div>
  <span class="section-num">03</span>
  <h2>School Bonds &mdash; Measures T &amp; S</h2>

  <p>RCSD voters have approved two general obligation (GO) bond measures totaling <strong>$491 million</strong> to modernize school facilities. Bond funds are legally restricted to capital projects and <em>cannot</em> be used for salaries, pensions, or operating expenses.</p>

  <h3>How School Bonds Work</h3>
  <p>A general obligation bond is essentially a loan from investors that the district repays over time using property tax revenue. Voters must approve bonds by a 55% supermajority. The state constitution limits the tax rate to $30 per $100,000 of assessed value for elementary districts ($60 for unified). Bond money goes into a separate Building Fund (Fund 21) &mdash; completely separate from the General Fund that pays for teachers and programs.</p>

  <div class="callout">
    <p><strong>Bond money CAN pay for:</strong> New construction, renovations, HVAC systems, electrical upgrades, safety improvements, technology infrastructure, furniture, and equipment permanently affixed to buildings.</p>
    <p><strong>Bond money CANNOT pay for:</strong> Teacher or administrator salaries, pensions, benefits, textbooks, professional development, or any ongoing operating costs.</p>
  </div>

  <h3>Measure T (Phase I) &mdash; Passed November 2015</h3>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Detail</th><th>Measure T</th></tr></thead>
      <tbody>
        <tr><td>Amount</td><td class="num">$193 million</td></tr>
        <tr><td>Voter Approval</td><td class="num">63.5% Yes</td></tr>
        <tr><td>Tax Rate</td><td class="num">$30 per $100K assessed value</td></tr>
        <tr><td>Max. Repayment Period</td><td class="num">40 years</td></tr>
        <tr><td>Election Date</td><td>November 3, 2015</td></tr>
      </tbody>
    </table>
  </div>
  <p>Measure T funded Phase I of the district's Facilities Master Plan, addressing the most urgent needs at aging campuses. Projects included classroom renovations, roof repairs, fire and earthquake safety upgrades, technology infrastructure, and modernized learning spaces. Completed projects include major modernizations at Hoover, Taft, Clifford, Roosevelt, Garfield, and Adelante Selby, among others.</p>
  <p class="source">Source: <a href="https://ballotpedia.org/Redwood_City_Elementary_School_District_Bond_Issue,_Measure_T_(November_2015)">Ballotpedia: Measure T (2015)</a>.</p>

  <h3>Measure S (Phase II) &mdash; Passed November 2022</h3>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Detail</th><th>Measure S</th></tr></thead>
      <tbody>
        <tr><td>Amount</td><td class="num">$298 million</td></tr>
        <tr><td>Voter Approval</td><td class="num">60.4% Yes</td></tr>
        <tr><td>Tax Rate</td><td class="num">$24 per $100K assessed value</td></tr>
        <tr><td>Annual Revenue (est.)</td><td class="num">~$16 million/year</td></tr>
        <tr><td>Election Date</td><td>November 8, 2022</td></tr>
      </tbody>
    </table>
  </div>
  <p>Measure S continues the modernization work that Measure T began. The district identified approximately $400 million in remaining facility needs. Projects include upgrading STEAM classrooms and labs, providing dedicated music and art spaces, modernizing HVAC and air filtration, and bringing all schools to the same safety and learning standards. Active projects include work at McKinley MIT, Henry Ford, Orion, and Garfield.</p>
  <p class="source">Source: <a href="https://ballotpedia.org/Redwood_City_Elementary_School_District,_California,_Measure_S,_Bond_Measure_(November_2022)">Ballotpedia: Measure S (2022)</a>.</p>

  <h3>Building Fund (Fund 21) Status</h3>
  <p>At June 30, 2026, the Building Fund/Bond Fund held <strong>${mil(ACTUALS.otherFunds.f21, 2)}</strong> (${actualsName('en')}), down from $46.8 million projected at the 2025-26 Second Interim (March 2026) as construction and modernization work funded by Measures T and S continued. The ${budgetName('en')} projects the fund falling to ${mil(FUND21_BUDGET_END, 2)} by June 30, 2027 as projects draw it down (the June budget projected ${mil(FUND21_ADOPTED_END, 2)}).</p>
  <p class="source">Sources: ${docLink(DOCS.uaBook, actualsName('en'))}, Summary of Other Funds (p. 13); ${docLink(DOCS.budgetBook, budgetName('en'))}, Summary of Other Funds (p. 14) and Fund 21 (p. 18).</p>

  <h3>Citizens' Bond Oversight Committee</h3>
  <p>California law requires an independent Citizens' Bond Oversight Committee (CBOC) to review bond spending and publish annual reports. RCSD's CBOC has nine members representing senior citizens, parents, taxpayers, and community members. The committee meets quarterly at the District Office and publishes annual reports for both Measure T and Measure S. Meeting agendas and minutes are available on the <a href="https://www.rcsdk8.net/our-programs-and-services/school-modernization-and-construction/phase-i-measure-t/measure-t-oversight-committee">district website</a>.</p>
</section>`;
}

// ---- Section 4: Parcel Tax ----
function sectionParcelTaxEN() {
  return `
<section class="section" id="parcel-tax">
  <div class="section-rule"></div>
  <span class="section-num">04</span>
  <h2>Parcel Tax &mdash; Measure U &amp; Measure C (2026)</h2>

  <h3>How Parcel Taxes Work</h3>
  <p>A parcel tax is a flat or formula-based tax levied on each parcel of land within a district, regardless of the property's assessed value. Unlike bonds, parcel tax revenue goes into the General Fund and can be used for operations such as teacher salaries and programs. Parcel taxes require a two-thirds supermajority to pass, a higher bar than the 55% needed for bonds.</p>

  <h3>Current Measure U (2016)</h3>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Detail</th><th>Measure U</th></tr></thead>
      <tbody>
        <tr><td>Amount</td><td class="num">$85 per parcel per year</td></tr>
        <tr><td>Revenue, ${ACTUALS_SOURCE.fiscalYear} actual</td><td class="num">${usd(REVENUE_ROWS[8][2])}</td></tr>
        <tr><td>Revenue, ${budgetName('en')}</td><td class="num">${usd(REVENUE_ROWS[8][3])}</td></tr>
        <tr><td>Voter Approval</td><td class="num">79.8% Yes</td></tr>
        <tr><td>Duration</td><td>14 years (July 2017 &ndash; June 2030)</td></tr>
        <tr><td>Election Date</td><td>November 8, 2016</td></tr>
        <tr><td>Predecessor</td><td>Renewed a $67/parcel tax from 2012</td></tr>
      </tbody>
    </table>
  </div>

  <p>Measure U funds enhance math, science, reading, and writing instruction; attract and retain qualified teachers; support arts and music programs; and update classroom technology. The tax explicitly prohibits spending on administrative salaries. An independent <a href="https://www.rcsdk8.net/our-programs-and-services/business-services/measure-u-parcel-tax/measure-u-citizens-oversight-committee">Citizens' Oversight Committee</a> monitors fund use.</p>

  <p><strong>Exemptions:</strong> Seniors age 65+, individuals receiving Supplemental Security Income for disability, and those receiving Social Security Disability Insurance with income below 250% of federal poverty guidelines may apply for exemption.</p>

  <h3>Measure C &mdash; June 2026 Parcel Tax (Did Not Pass)</h3>

  <div class="callout callout-amber">
    <p><strong>Measure C failed.</strong> In San Mateo County's official results, certified on ${DATES.measureCCertified.en}, Measure C received <strong>${MEASURE_C.yesPct} Yes</strong> (${fmt(MEASURE_C.yes)} to ${fmt(MEASURE_C.no)}). A parcel tax needs a <strong>two-thirds (66.67%) supermajority</strong>: of the ${fmt(mcTotal)} votes cast on the measure, that would have been ${fmt(mcNeeded)} Yes votes. The RCSD Board had placed the measure on the ballot at a February 26, 2026 special meeting; it would have been <em>in addition to</em> Measure U, which continues through 2030.</p>
  </div>

  <div class="table-wrap">
    <table>
      <thead><tr><th>Detail</th><th>Measure C (2026)</th></tr></thead>
      <tbody>
        <tr><td>Tax Rate</td><td>17.5 cents per square foot of building space</td></tr>
        <tr><td>Vacant/Unimproved Parcels</td><td class="num">$25/year flat rate</td></tr>
        <tr><td>Expected Revenue</td><td class="num">$12.2 million/year</td></tr>
        <tr><td>Duration</td><td>8 years (July 2026 &ndash; June 2034)</td></tr>
        <tr><td>Vote Required</td><td>Two-thirds (66.67%)</td></tr>
        <tr><td>Election Date</td><td>June 2, 2026</td></tr>
        <tr><td>Certified Result</td><td style="color:var(--coral)">Failed: ${MEASURE_C.yesPct} Yes (${fmt(MEASURE_C.yes)}&ndash;${fmt(MEASURE_C.no)}), 1.36 points under two-thirds</td></tr>
      </tbody>
    </table>
  </div>

  <p>Measure C would have raised approximately <strong>$12.2 million per year</strong> for eight years &mdash; about $175 a year for a 1,000-square-foot home, with exemptions for seniors and people receiving federal disability support. The district had earmarked the revenue to attract and retain teachers, counselors, and staff; protect science, math, and STEM instruction; preserve reading and writing programs; and keep class sizes manageable.</p>

  <h3>What the Result Means for the Budget</h3>
  <p>Measure C revenue was never built into the district's budget, so its failure is not what changed between the June budget and the First Interim. The ${budgetName('en')} lists Measure U (${usd(REVENUE_ROWS[8][3])}) as its only parcel tax. It projects reserves of ${MYP.reservePct[1]} to ${MYP.reservePct[3]}, barely at the 3% legal minimum, and gets there in the last two years only with stabilization measures that have not been identified (see the <a href="#outlook">Multi-Year Fiscal Outlook</a>). The roughly $12.2M a year Measure C would have raised is money the district will <em>not</em> have to close that gap, to restore programs and staffing trimmed in the February 2026 Fiscal Stabilization Plan, or to replace the RDA transfers, which the projection ends after ${BUDGET_SOURCE.fiscalYear}. Measure U ($1.6M/year) continues through 2030.</p>

  <h3>Community Resources</h3>
  <ul>
    <li><strong>Strong Schools for Redwood City</strong> (pro-measure campaign): <a href="https://www.strongschools4rwc.org/en/" target="_blank">strongschools4rwc.org</a></li>
    <li><strong>Official election results</strong>: ${docLink(DOCS.measureCResults, 'San Mateo County Elections, June 2, 2026 results')}</li>
  </ul>

  <p class="source">Source: ${docLink(DOCS.measureCResults, 'San Mateo County Assessor-Clerk-Recorder &amp; Elections, June 2, 2026 Official Results')}, certified ${DATES.measureCCertified.en}; ${docLink(DOCS.measureCSummary, 'Election Summary Report (final)')}: Yes ${fmt(MEASURE_C.yes)} (${MEASURE_C.yesPct}), No ${fmt(MEASURE_C.no)} (${MEASURE_C.noPct}). Earlier election-night coverage: <a href="https://www.rwcpulse.com/election/2026/06/03/redwood-city-school-parcel-tax-trails-approval-threshold/" target="_blank">Redwood City Pulse, June 3, 2026</a>.</p>
</section>`;
}

// ---- Section 5: Spending ----
function sectionSpendingEN() {
  return `
<section class="section" id="spending">
  <div class="section-rule"></div>
  <span class="section-num">05</span>
  <h2>Where the Money Goes</h2>

  <p>RCSD's ${mil(EXPENDITURE_TOTAL.budget)} in projected ${BUDGET_SOURCE.fiscalYear} General Fund spending is dominated by personnel costs: salaries and benefits account for <strong>${personnelPct}</strong> of it. This is typical for school districts, where the primary "product" is instruction delivered by people.</p>

  <h3>Expenditure Breakdown</h3>
  ${compareTable('en', EXPENDITURE_ROWS, EXPENDITURE_TOTAL, 'Total Expenditures')}
  <p class="source">Sources: ${docLink(DOCS.budgetBook, budgetName('en'))}, General Fund Expenditures (p. 11); ${docLink(DOCS.uaBook, actualsName('en'))}, General Fund Expenditures (p. 10). "Other Outgo &amp; Indirect Costs" nets indirect-cost credits against outgo, which is why it can be negative. Percentages are rounded.</p>

  <h3>Benefits: The Hidden Cost Driver</h3>
  <p>Employee benefits (${mil(EXPENDITURE_ROWS[2][3])} projected) are more than a quarter of all spending and include CalSTRS pension contributions (${ASSUMPTIONS[4][2]} employer rate), CalPERS pension contributions (${ASSUMPTIONS[5][2]} in ${BUDGET_SOURCE.fiscalYear}), health and welfare benefits, and other statutory benefits. The report assumes CalSTRS stays at ${ASSUMPTIONS[4][2]} and CalPERS moves to ${ASSUMPTIONS[5][3]} in 2027-28 and ${ASSUMPTIONS[5][4]} in 2028-29.</p>

  <h3>Services &amp; Operating Expenses</h3>
  <p>The ${mil(EXPENDITURE_ROWS[4][3])} projected for services and operations (${mil(ADOPTED.services)} in the June budget; ${mil(EXPENDITURE_ROWS[4][2])} actually spent in ${ACTUALS_SOURCE.fiscalYear}) includes contracted services, professional and operating expenses, and insurance. This category covers everything from special education service providers to utilities, transportation, legal fees, and technology contracts.</p>

  <div class="callout callout-amber">
    <p><strong>See it check by check.</strong> Those services &mdash; plus every other warrant the district writes &mdash; are itemized on the <a href="/vendors/">Vendor Spending</a> page: every check the board has ratified since 2020, searchable by vendor with year-by-year totals. (Accounts-payable only &mdash; it excludes payroll, the bulk of the budget above.)</p>
  </div>

  <h3>LCAP Spending Breakdown</h3>
  <p>The district's adopted ${LCAP_YEAR} Local Control and Accountability Plan (LCAP) plans <strong>${usd(LCAP.total)}</strong> of actions across three goals (${mil(LCAP.byFund.lcff)} LCFF, ${mil(LCAP.byFund.otherState, 2)} other state, ${mil(LCAP.byFund.federal, 2)} federal). These are not extra dollars on top of the General Fund: most of the total is core classroom staffing that also appears in the expenditure table above.</p>
  ${lcapTable('en')}
  <p class="source">Source: ${docLink(DOCS.lcap, `Adopted ${LCAP_YEAR} LCAP`)} (Board approval ${DATES.adopted.en}), Total Planned Expenditures Table (p. 95). Goal amounts are the sums of each goal's actions in the plan's Goals and Actions tables; together they equal the plan's ${usd(LCAP.total)} total.</p>
</section>`;
}

// ---- Section 6: Multi-Year Outlook ----
function sectionOutlookEN() {
  return `
<section class="section" id="outlook">
  <div class="section-rule"></div>
  <span class="section-num">06</span>
  <h2>Multi-Year Fiscal Outlook</h2>

  <p>The ${budgetName('en')} projects the General Fund balance falling every year: by ${usd(-budgetNet)} in ${BUDGET_SOURCE.fiscalYear}, then ${usd(MYP.expenditures[2] - MYP.revenue[2])} and ${usd(MYP.expenditures[3] - MYP.revenue[3])}. It goes from ${mil(MYP.beginning[1], 2)} to ${mil(MYP.ending[3], 2)} by June 2029. The reserve sits at ${MYP.reservePct[1]}, ${MYP.reservePct[2]} and ${MYP.reservePct[3]}, right at the 3% legal minimum. In ${BUDGET_SOURCE.fiscalYear} the margin above it is ${usd(MYP.unassigned[1])}.</p>
  <div class="callout callout-coral">
    <p><strong>The last two years depend on measures nobody has named yet.</strong> The projection subtracts ${usd(MYP.unidentified[2])} from 2027-28 spending and ${usd(MYP.unidentified[3])} from 2028-29 as "Unidentified Fiscal Stabilization Measures." The book says these "have not yet been identified," and gives that need as a reason for the Qualified certification.</p>
    <p>At the ${DATES.budgetApproved.en} meeting, staff described these as separate amounts needed in each year, to be met with ongoing cuts. Any one-time saving used in 2027-28 would be added to what is needed in 2028-29. Staff said they plan to bring proposed measures to the Board's second meeting in February, and that they expect to return to a Positive certification with the Second Interim in March.</p>
    <p class="source">Source: meeting recording, ${docLink(DOCS.budgetPresentationVideo, 'staff presentation (41:43 to 57:32)')} and ${docLink(DOCS.budgetQuestionVideo, 'trustee question on one-time cuts (59:50)')}, read from a machine transcript.</p>
  </div>

  <h3>Three-Year Projection</h3>
  ${mypTable('en')}
  <p class="source">Sources: ${docLink(DOCS.budgetBook, budgetName('en'))}, Multi-Year Projections (p. 13); the same totals appear in the ${docLink(DOCS.budgetMyp, 'detailed projection')}. The 2025-26 column is the ${docLink(DOCS.uaBook, actualsName('en'))} (pp. 7-10). Revenues include transfers in from Fund 25 (${mil(ACTUALS.transferIn)} in 2025-26, ${mil(BUDGET_TRANSFER_IN, 2)} in 2026-27, none after). The book's 2028-29 ending balance is $1 less than its beginning balance plus net change, a rounding difference in the book.</p>

  <h3>Fiscal Stabilization Plan (February 2026)</h3>
  <p>On February 4, 2026, the board adopted a $6.04 million Fiscal Stabilization Plan ($6.11M ongoing) that eliminates 31.75 FTE positions. The 2025-26 Second Interim (${DATES.secondInterim.en}) was the first multi-year projection to build these reductions in. Key elements include:</p>
  <ul style="margin-bottom:1rem;max-width:640px">
    <li>About $3.5M from restructuring and reduced services at the district office</li>
    <li>About $2.9M from adjustments at school sites, the largest share (17 teaching positions, ~$2.3M) absorbed through enrollment-driven attrition</li>
    <li>Increased K-2 class sizes from 25:1 to 28:1</li>
    <li>Elimination of some counselor and mental-health positions; several school sites move to contracted mental-health services</li>
  </ul>
  <p class="source">Sources: <a href="https://www.rwcpulse.com/education/2026/02/05/redwood-city-school-districts-cuts-another-6m-from-budget/">Redwood City Pulse, Feb. 5, 2026</a>; Approved Fiscal Stabilization Plan (Feb. 4, 2026), Second Interim board packet.</p>

  <h3>Structural Deficit Drivers</h3>
  <div class="trend-item">
    <div class="trend-label trend-down">Declining Enrollment</div>
    <p>The First Interim assumes enrollment keeps falling &mdash; from ${ACTUALS.enrollment.toLocaleString('en-US')} in 2025-26 to ${ASSUMPTIONS[0][2]} in 2026-27 and ${ASSUMPTIONS[0][4]} by 2028-29. Each lost student represents roughly $15,000-$16,000 in LCFF-equivalent funding. Fixed costs (facilities, administration, transportation) do not decline proportionally.</p>
    <p><strong>Preliminary 2026-27 count:</strong> the district's preliminary, uncertified Census Day count is ${CENSUS_PRELIM.total.toLocaleString('en-US')} students, ${(CENSUS_PRELIM.total - BUDGET_ENROLLMENT).toLocaleString('en-US')} more than the First Interim assumes and ${(CENSUS_PRELIM.total - CENSUS_PRELIM.prior).toLocaleString('en-US')} more than the same count a year earlier. Most of the growth is transitional kindergarten (${CENSUS_PRELIM.priorTk} to ${CENSUS_PRELIM.tk}); K-8 went from ${CENSUS_PRELIM.priorK8.toLocaleString('en-US')} to ${CENSUS_PRELIM.k8.toLocaleString('en-US')}. Source: ${docLink(DOCS.staffing1028, 'HR &amp; Staffing Levels Update, October 28, 2026')}. The First Interim does not include a certified count. Its assumptions (p. 8) keep the June projection of ${BUDGET_ENROLLMENT.toLocaleString('en-US')}, while its state form (PDF p. 115) uses ${INTERIM_STATE_ENROLLMENT[0].toLocaleString('en-US')} for 2026-27, ${INTERIM_STATE_ENROLLMENT[1].toLocaleString('en-US')} for 2027-28 and ${INTERIM_STATE_ENROLLMENT[2].toLocaleString('en-US')} for 2028-29; the book does not explain the difference.</p>
  </div>
  <div class="trend-item">
    <div class="trend-label trend-down">Rising Personnel Costs</div>
    <p>Salary step-and-column increases (${ASSUMPTIONS[6][2]} a year), pension contribution rates that stay high (CalSTRS ${ASSUMPTIONS[4][2]}; CalPERS ${ASSUMPTIONS[5][2]} to ${ASSUMPTIONS[5][3]}), and health benefit inflation drive expenditures upward even as enrollment falls. Salaries and benefits are ${personnelPct} of projected ${BUDGET_SOURCE.fiscalYear} spending.</p>
    <p><strong>New contracts since June:</strong> the First Interim includes settlements that raise the teachers' salary schedule ${SETTLEMENTS.certificated.pct[0]} in 2026-27 and ${SETTLEMENTS.certificated.pct[1]} in 2027-28 (${usd(SETTLEMENTS.certificated.cost[0])} and ${usd(SETTLEMENTS.certificated.cost[1])}), and the classified staff schedule ${SETTLEMENTS.classified.pct[0]} and ${SETTLEMENTS.classified.pct[1]} (${usd(SETTLEMENTS.classified.cost[0])} and ${usd(SETTLEMENTS.classified.cost[1])}). Source: ${docLink(DOCS.budgetBook, budgetName('en'))}, PDF pp. 136 and 139.</p>
  </div>
  <div class="trend-item">
    <div class="trend-label trend-down">RDA Transfers Shrink, Then End</div>
    <p>The General Fund received ${mil(ACTUALS.transferIn)} from the RDA negotiated-agreement money in ${ACTUALS_SOURCE.fiscalYear}, ${pct(ACTUALS.transferIn, REVENUE_TOTAL.actual)} of that year's revenue and transfers. The First Interim counts on ${mil(BUDGET_TRANSFER_IN, 2)} in ${BUDGET_SOURCE.fiscalYear} (the June budget had none) and nothing in either projection year.</p>
  </div>
  <div class="trend-item">
    <div class="trend-label trend-down">One-Time Funds Expiring</div>
    <p>Federal pandemic-era funds (ESSER) and other one-time grants that supported positions and programs have been fully spent. Positions funded by these one-time sources must now be absorbed by the General Fund or eliminated.</p>
  </div>

  <h3>Key Budget Assumptions</h3>
  ${assumptionsTable('en')}
  <p class="source">Source: ${docLink(DOCS.budgetBook, budgetName('en'))}, Budget Assumptions (p. 8).</p>
</section>`;
}


// ---- Section 7: School-Level Funding ----
function sectionSchoolsEN() {
  return `
<section class="section" id="schools">
  <div class="section-rule"></div>
  <span class="section-num">07</span>
  <h2>School-Level Funding (2025-26 SPSA Budgets)</h2>

  <p>Each school's Single Plan for Student Achievement (SPSA) budget captures <em>supplemental</em> site-level spending, including enrichment, counseling, professional development, and materials. These budgets do <strong>not</strong> include base operating costs like teacher salaries and facilities, which come from the General Fund. The 2026-27 school plans have not been adopted yet, so this table shows the 2025-26 plans.</p>

  <div class="table-wrap">
    <table>
      <thead>
        <tr><th>School</th><th class="num">Total SPSA</th><th class="num">Per Pupil</th><th class="num">Title I</th><th class="num">District</th><th class="num">PTO/PTA</th><th class="num">Measure U</th><th class="num">Prop 28</th></tr>
      </thead>
      <tbody>
${SPSA_ROWS}
      </tbody>
    </table>
  </div>
  <p class="source">Source: 2025-26 School Plans for Student Achievement (SPSAs). Budget data extracted from SPSA Budget Summary pages.</p>

  <h3>Understanding the Funding Sources</h3>
  <p><strong>Title I:</strong> Federal grants for schools with high percentages of low-income students. Seven RCSD schools receive Title I funds. North Star, Roy Cloud, and Orion do not qualify.</p>
  <p><strong>District (ATSI/Categorical):</strong> Additional district funding targeted at schools identified for Additional Targeted Support and Improvement (ATSI). McKinley receives the largest allocation ($610K) as an ATSI-identified school.</p>
  <p><strong>PTO/PTA:</strong> Parent fundraising varies dramatically: North Star's PTA raises $326K (58% of its entire SPSA), while Garfield, Taft, Hoover, and Roosevelt report $0 in parent fundraising.</p>
  <p><strong>Measure U:</strong> Parcel tax funds distributed to schools for enrichment, music, art, and technology. Most schools receive between $48K and $192K.</p>
  <p><strong>Prop 28 (Arts):</strong> State Proposition 28 (2022) funds dedicated to arts and music education, distributed based on enrollment and demographics.</p>

  <div class="callout">
    <p><strong>The equity picture is complicated.</strong> High-need schools receive more public categorical funding (Title I, ATSI) but still cannot close achievement gaps. Low-need schools like North Star receive the lowest per-pupil <em>public</em> funding and depend heavily on parent fundraising for basics like counselors and enrichment. Neither end is adequately served by the current model.</p>
  </div>
</section>`;
}

// ---- Section 8: Documents ----
function sectionDocumentsEN() {
  return `
<section class="section" id="documents">
  <div class="section-rule"></div>
  <span class="section-num">08</span>
  <h2>Key Documents &amp; Links</h2>

  <h3>Budget Documents</h3>
  <ul style="margin-bottom:1.5rem">
    <li>${docLink(DOCS.budgetBook, `${budgetName('en')} book`)}, ${docLink(DOCS.budgetMyp, 'multi-year projection')} and ${docLink(DOCS.budgetPresentation, 'presentation')} &mdash; approved by the Board ${DATES.budgetApproved.en}</li>
    <li>${docLink(DOCS.adoptedBook, `${BUDGET_SOURCE.fiscalYear} Adopted Budget book`)} &mdash; adopted by the Board ${DATES.adopted.en} (${docLink(DOCS.minutes0624, 'minutes')})</li>
    <li>${docLink(DOCS.uaBook, `${actualsName('en')} book`)} and ${docLink(DOCS.uaPresentation, 'presentation')} &mdash; approved ${DATES.actualsApproved.en}</li>
    <li>${docLink(DOCS.gann, 'Resolution No. 10: 2025-26 Gann appropriations limit')}</li>
    <li><a href="${DOCS.districtBudget}">Adopted Budgets &amp; Interim Reports</a> (District website)</li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/business-services/district-funding">District Funding Overview</a> &mdash; explains community-funded status</li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/business-services/rcsd-as-a-community-funded-district">RCSD as a Community-Funded District</a></li>
  </ul>

  <h3>Bond &amp; Parcel Tax</h3>
  <ul style="margin-bottom:1.5rem">
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/school-modernization-and-construction/phase-ii-measure-s">Measure S (2022 Bond) &mdash; Projects &amp; Updates</a></li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/school-modernization-and-construction/phase-i-measure-t/measure-t-oversight-committee">Citizens' Bond Oversight Committee</a> (Measures T &amp; S)</li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/business-services/measure-u-parcel-tax">Measure U Parcel Tax</a></li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/business-services/measure-u-parcel-tax/measure-u-citizens-oversight-committee">Measure U Citizens' Oversight Committee</a></li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/business-services/measure-u-parcel-tax/measure-u-exemptions">Measure U Exemptions (Seniors &amp; Disabled)</a></li>
  </ul>

  <h3>LCAP &amp; Accountability</h3>
  <ul style="margin-bottom:1.5rem">
    <li>${docLink(DOCS.lcap, `Adopted ${LCAP_YEAR} LCAP`)} &mdash; Local Control and Accountability Plan, approved ${DATES.adopted.en}</li>
    <li><a href="${caDashboardUrl(RCSD_DISTRICT_CDS)}">California School Dashboard &mdash; RCSD</a></li>
  </ul>

  <h3>Board Meetings</h3>
  <ul style="margin-bottom:1.5rem">
    <li><a href="https://simbli.eboardsolutions.com/SB_Meetings/SB_MeetingListing.aspx?S=36030397">GAMUT Board Portal</a> &mdash; Agendas, minutes, and official documents</li>
    <li><a href="https://www.youtube.com/@RedwoodCitySchoolDistrict">RCSD YouTube Channel</a> &mdash; Board meeting recordings</li>
    <li><a href="/meetings/">RCSD.info Meeting Index</a> &mdash; Searchable meeting transcripts and timestamps</li>
  </ul>

  <h3>Elections &amp; External Coverage</h3>
  <ul style="margin-bottom:1.5rem">
    <li>${docLink(DOCS.measureCResults, 'San Mateo County Elections: June 2, 2026 official results')} &mdash; certified ${DATES.measureCCertified.en}</li>
    <li><a href="https://www.rwcpulse.com/election/2026/06/03/redwood-city-school-parcel-tax-trails-approval-threshold/" target="_blank">RWC Pulse: Measure C Trails Approval Threshold</a> (election-night, June 3, 2026)</li>
    <li><a href="https://www.rwcpulse.com/education/2026/02/27/redwood-city-school-district-puts-parcel-tax-measure-on-june-ballot/" target="_blank">RWC Pulse: Parcel Tax on June Ballot</a> (Feb. 2026)</li>
    <li><a href="https://www.rwcpulse.com/education/2026/02/05/redwood-city-school-districts-cuts-another-6m-from-budget/" target="_blank">RWC Pulse: District Cuts $6M from Budget</a> (Feb. 2026)</li>
  </ul>
</section>`;
}

// ---- Section 9: Glossary ----
function sectionGlossaryEN() {
  return `
<section class="section" id="glossary">
  <div class="section-rule"></div>
  <span class="section-num">09</span>
  <h2>Budget Glossary</h2>

  <div class="glossary">
    <div class="glossary-item">
      <div class="glossary-term">ADA (Average Daily Attendance)</div>
      <div class="glossary-def">The average number of students attending school each day, used as the basis for state funding calculations. RCSD's ADA rate was ${ACTUALS.ada} in 2025-26; the ${budgetName('en')} assumes ${ASSUMPTIONS[1][2]}.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">ATSI</div>
      <div class="glossary-def">Additional Targeted Support and Improvement. A state designation for schools with student subgroups performing in the lowest performance levels. McKinley MIT is ATSI-identified.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Basic Aid / Community-Funded</div>
      <div class="glossary-def">A district whose local property tax revenue exceeds the state LCFF entitlement. RCSD keeps all property tax revenue instead of receiving most funding from the state.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">CalPERS</div>
      <div class="glossary-def">California Public Employees' Retirement System. Provides pensions for classified (non-teaching) staff. Employer rate: ${ASSUMPTIONS[5][2]} of salary in ${BUDGET_SOURCE.fiscalYear}.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">CalSTRS</div>
      <div class="glossary-def">California State Teachers' Retirement System. Provides pensions for certificated (teaching) staff. Employer rate: ${ASSUMPTIONS[4][2]} of salary.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Deficit Spending</div>
      <div class="glossary-def">When expenditures exceed revenues in a given year. The gap is covered by drawing down the fund balance (reserves). The ${budgetName('en')} projects spending ${usd(-budgetOperating)} more than revenue; after a ${mil(BUDGET_TRANSFER_IN, 2)} transfer in, the fund balance falls ${usd(-budgetNet)}. In 2025-26, spending exceeded revenue by ${mil(-actualOperating, 2)}, but an ${mil(ACTUALS.transferIn)} transfer in meant the fund balance still grew.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Fund Balance</div>
      <div class="glossary-def">The district's accumulated savings, similar to a checking account balance. Includes restricted funds (earmarked for specific purposes) and unrestricted funds available for general use.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Gann Limit</div>
      <div class="glossary-def">A state constitutional cap (Proposition 4, 1979) on how much tax revenue a public agency may spend each year. RCSD's 2025-26 spending subject to the limit was exactly at its ${ACTUALS.gannLimit} limit.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">General Fund</div>
      <div class="glossary-def">The primary operating fund for the district (Fund 01). Covers salaries, benefits, instructional materials, and day-to-day operations. Separate from bond funds and other special funds.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">General Obligation (GO) Bond</div>
      <div class="glossary-def">A voter-approved bond backed by property taxes used exclusively for capital improvements (buildings, infrastructure). Requires 55% voter approval. Measures T and S are GO bonds.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">LCAP</div>
      <div class="glossary-def">Local Control and Accountability Plan. A required three-year plan describing how the district will use funds to improve outcomes, with specific goals, actions, and metrics.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">LCFF</div>
      <div class="glossary-def">Local Control Funding Formula. California's primary school funding system, providing base, supplemental, and concentration grants. For Basic Aid districts like RCSD, local taxes exceed the LCFF entitlement.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Parcel Tax</div>
      <div class="glossary-def">A flat or formula-based tax on each land parcel, used for General Fund operations (unlike bonds). Requires two-thirds voter approval. Measure U is RCSD's current parcel tax ($85/parcel/year); Measure C, a second parcel tax on the June 2026 ballot, failed with ${MEASURE_C.yesPct} Yes.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">RDA (Redevelopment Agency)</div>
      <div class="glossary-def">Former city agency whose dissolution led to negotiated payments to the district, held in Fund 25. The General Fund received an ${mil(ACTUALS.transferIn)} transfer from them in 2025-26; the ${budgetName('en')} includes ${mil(BUDGET_TRANSFER_IN, 2)} for 2026-27 and none for the two years after.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Reserve Requirement (3%)</div>
      <div class="glossary-def">California law requires districts to maintain a Reserve for Economic Uncertainty of at least 3% of expenditures. RCSD's reserve was ${actualReservePct} at the close of 2025-26; the ${budgetName('en')} projects ${MYP.reservePct[1]} for ${BUDGET_SOURCE.fiscalYear} and ${MYP.reservePct[3]} by 2028-29, counting stabilization measures not yet identified.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Restricted vs. Unrestricted</div>
      <div class="glossary-def">Restricted funds have legal constraints on their use (e.g., federal grants, bond proceeds). Unrestricted funds (mostly property taxes) can be used for any lawful educational purpose.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">S&amp;C Entitlement</div>
      <div class="glossary-def">Supplemental and Concentration amounts under LCFF, calculated based on a district's percentage of unduplicated pupils (low-income, EL, foster, homeless). For state-funded districts this is an additional state grant; for community-funded districts like RCSD it's an entitlement funded from local property tax that sets the LCAP minimum-proportionality spending floor. RCSD's ${LCAP_YEAR} S&amp;C entitlement is projected at ${mil(LCAP.scEntitlement, 2)} (adopted LCAP).</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">SPSA</div>
      <div class="glossary-def">Single Plan for Student Achievement. Each school's site-level plan and budget for supplemental programs, funded through Title I, district allocations, parent organizations, and other sources.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Title I</div>
      <div class="glossary-def">Federal program providing supplemental funding to schools with high percentages of low-income students. Seven of RCSD's 12 schools receive Title I funds.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Unaudited Actuals</div>
      <div class="glossary-def">The district's year-end report of what it actually took in and spent, filed each September before the independent audit. The ${actualsName('en')} closed the year that ended June 30, 2026.</div>
    </div>
  </div>
</section>`;
}


// ---- Spanish body content ----
function esBody() {
  return `
<header class="site-header">
  <div class="header-inner">
    <div class="header-district">Distrito Escolar de Redwood City</div>
    <h1 class="header-title">Presupuesto del Distrito en Detalle</h1>
    <p class="header-subtitle">Una guía completa sobre cómo RCSD recauda y gasta unos $160 millones al año, incluyendo bonos escolares, impuestos parcelarios y la perspectiva fiscal multianual.</p>
    <div class="header-meta">
      <div class="header-stat">
        <span class="header-stat-value">${mil(EXPENDITURE_TOTAL.budget)}</span>
        <span class="header-stat-label">Gastos ${BUDGET_SOURCE.fiscalYear}</span>
      </div>
      <div class="header-stat">
        <span class="header-stat-value">${usd(perPupilBudget)}</span>
        <span class="header-stat-label">Gasto por Alumno</span>
      </div>
      <div class="header-stat">
        <span class="header-stat-value">${BUDGET_RESERVE_PCT}</span>
        <span class="header-stat-label">Reserva (Mín. 3%)</span>
      </div>
      <div class="header-stat">
        <span class="header-stat-value">${mil(-budgetNet)}</span>
        <span class="header-stat-label">Baja Proyectada del Balance ${BUDGET_SOURCE.fiscalYear}</span>
      </div>
    </div>
  </div>
</header>

<div class="disclaimer">
  Datos obtenidos del ${budgetName('es')} (aprobado el ${DATES.budgetApproved.es}), el ${actualsName('es')} (aprobado el ${DATES.actualsApproved.es}), el LCAP ${LCAP_YEAR} adoptado, los SPSA 2025-26 y los resultados electorales certificados del Condado de San Mateo. Este es un recurso comunitario independiente, no una publicación oficial del distrito.
</div>

${sourceBanner('es')}

<nav class="toc" aria-label="Secciones de la página">
  <div class="toc-inner">
    <a href="#resumen">Resumen</a>
    <a href="#ingresos">Ingresos</a>
    <a href="#bonos">Bonos</a>
    <a href="#impuesto">Impuesto</a>
    <a href="#gastos">Gastos</a>
    <a href="#perspectiva">Perspectiva</a>
    <a href="#escuelas">Escuelas</a>
    <a href="#documentos">Documentos</a>
    <a href="#glosario">Glosario</a>
    <a href="/proveedores/" class="toc-ext">Gastos a Proveedores &rarr;</a>
  </div>
</nav>

<main class="content">

${sectionOverviewES()}
${sectionRevenueES()}
${sectionBondsES()}
${sectionParcelTaxES()}
${sectionSpendingES()}
${sectionOutlookES()}
${sectionSchoolsES()}
${sectionDocumentsES()}
${sectionGlossaryES()}

</main>`;
}

// ---- Spanish Section 1 ----
function sectionOverviewES() {
  return `
<section class="section" id="resumen">
  <div class="section-rule"></div>
  <span class="section-num">01</span>
  <h2>Resumen del Presupuesto</h2>

  <p>El Distrito Escolar de Redwood City (RCSD) tiene 12 escuelas de TK a 8.º grado. Su ${budgetName('es')}, que la Junta aprobó el ${DATES.budgetApproved.es}, proyecta gastar <strong>${mil(EXPENDITURE_TOTAL.budget)}</strong> del Fondo General con ${mil(BUDGET_REVENUE)} de ingresos. Una transferencia de ${mil(BUDGET_TRANSFER_IN, 2)} de otro fondo del distrito cubre parte de esa diferencia, y se proyecta que el balance del fondo baje los ${mil(-budgetNet, 2)} restantes. El informe supone ${BUDGET_ENROLLMENT.toLocaleString('en-US')} estudiantes, menos que los ${ACTUALS.enrollment.toLocaleString('en-US')} de 2025-26.</p>

  <div class="callout callout-amber">
    <p><strong>El informe lleva una certificación "Calificada" (Qualified).</strong> Dos veces al año, cada distrito de California certifica si podrá pagar sus cuentas este año y los dos siguientes. Positiva quiere decir que sí podrá; Calificada, que <em>quizás no</em> pueda; Negativa, que no podrá. El personal del distrito recomendó Calificada por las proyecciones y por la necesidad de identificar "medidas de estabilización fiscal": ${mil(MYP.unidentified[2], 2)} en 2027-28 y ${mil(MYP.unidentified[3], 2)} en 2028-29 que la proyección ya cuenta, pero que nadie ha especificado. Vea la <a href="#perspectiva">Perspectiva Fiscal Multianual</a>.</p>
    <p class="source">Fuente: ${docLink(DOCS.budgetBook, budgetName('es'))}, resumen ejecutivo (pág. 7) y formulario de certificación (pág. 23 del PDF).</p>
  </div>

  <h3>Estatus de Distrito Financiado por la Comunidad (Basic Aid)</h3>
  <p>RCSD es uno de aproximadamente 100 distritos "financiados por la comunidad" (anteriormente "Basic Aid") en California. Esto significa que los ingresos locales por impuestos a la propiedad <em>superan</em> lo que el estado proporcionaría a través de la Fórmula de Financiamiento de Control Local (LCFF). El distrito retiene todos sus ingresos por impuestos a la propiedad. En el cálculo estatal ${STATE_LCFF.period.es}, los ingresos locales de RCSD quedaron ${mil(STATE_LCFF.excess, 1)} arriba de su derecho LCFF de ${mil(STATE_LCFF.entitlement, 1)}, así que la fórmula no le debe ayuda estatal. Aun así, RCSD sí recibe dos pagos LCFF del estado: ${mil(STATE_LCFF.epa, 1)} de la Cuenta de Protección Educativa, que reciben todos los distritos, y una garantía de <em>ayuda estatal mínima</em> de ${mil(STATE_LCFF.minStateAid, 1)} (vea Ingresos abajo).</p>

  <div class="callout">
    <p><strong>¿Qué significa Basic Aid en la práctica?</strong> El financiamiento de RCSD sube y baja con los valores de las propiedades locales, no con las decisiones del presupuesto estatal. Cuando los valores de las propiedades crecen, también lo hacen los ingresos del distrito. Pero a diferencia de los distritos financiados por el estado, RCSD no recibe ajustes automáticos por costo de vida de Sacramento. RCSD tiene un derecho ("entitlement") de Suplementario y Concentración LCFF, que el LCAP adoptado calcula en ${mil(LCAP.scEntitlement, 2)} para ${LCAP_YEAR}, basado en su porcentaje de alumnos no duplicados (de bajos ingresos, estudiantes de inglés, en cuidado temporal o sin hogar; ${ASSUMPTIONS[2][2]} según los supuestos del Primer Informe Interino). En un distrito financiado por la comunidad este derecho se paga de los propios impuestos a la propiedad del distrito y no como un cheque aparte del estado. Su efecto principal es establecer el piso mínimo de gasto proporcional que el LCAP debe destinar a esos estudiantes.</p>
  </div>

  <h3>Presupuesto de un Vistazo</h3>
  <div class="table-wrap">
    <table>
      <thead>
        <tr><th>Fondo General</th><th class="num">${ACTUALS_SOURCE.fiscalYear}<br>real</th><th class="num">${BUDGET_SOURCE.fiscalYear}<br>${REPORT_COLUMN.es}</th></tr>
      </thead>
      <tbody>
        <tr><td>Ingresos</td><td class="num">${usd(ACTUALS.revenue)}</td><td class="num">${usd(BUDGET_REVENUE)}</td></tr>
        <tr><td>Transferencia (acuerdos negociados RDA)</td><td class="num">${usd(ACTUALS.transferIn)}</td><td class="num">${usd(BUDGET_TRANSFER_IN)}</td></tr>
        <tr><td>Gastos</td><td class="num">${usd(ACTUALS.expenditures)}</td><td class="num">${usd(EXPENDITURE_TOTAL.budget)}</td></tr>
        <tr><td>Cambio Neto en el Balance</td><td class="num" style="color:var(--green-mid)">${signed(actualNet)}</td><td class="num" style="color:var(--coral)">${usd(budgetNet)}</td></tr>
        <tr><td>Balance Inicial del Fondo</td><td class="num">${usd(ACTUALS.beginningBalance)}</td><td class="num">${usd(MYP.beginning[1])}</td></tr>
        <tr><td>Balance Final del Fondo</td><td class="num">${usd(ACTUALS.endingBalance)}</td><td class="num">${usd(MYP.ending[1])}</td></tr>
        <tr><td>Reserva (mín. 3% + sin asignar)</td><td class="num">${usd(actualReserve)} (${actualReservePct})</td><td class="num">${usd(budgetReserve)} (${BUDGET_RESERVE_PCT})</td></tr>
        <tr><td>Gasto por Alumno&dagger;</td><td class="num">~${usd(perPupilActual)}</td><td class="num">~${usd(perPupilBudget)}</td></tr>
        <tr><td>Inscripción del Distrito</td><td class="num">${ACTUALS.enrollment.toLocaleString('en-US')}</td><td class="num">${BUDGET_ENROLLMENT.toLocaleString('en-US')} (proyectada)</td></tr>
        <tr><td>Asistencia Diaria Promedio</td><td class="num">${ACTUALS.ada}</td><td class="num">${ASSUMPTIONS[1][2]} (supuesto)</td></tr>
      </tbody>
    </table>
  </div>
  <p class="source">&dagger; Cálculo de rcsd.info: gastos del Fondo General &divide; inscripción.</p>
  <p class="source">Fuentes: ${docLink(DOCS.budgetBook, budgetName('es'))}, aprobado el ${DATES.budgetApproved.es} (págs. 7-11, 13); ${docLink(DOCS.uaBook, actualsName('es'))}, aprobado el ${DATES.actualsApproved.es} (págs. 7-10). Los ingresos aparecen sin las transferencias del Fondo 25, que tienen su propia línea.</p>

  <h3>Qué Cambió Desde que se Adoptó el Presupuesto en Junio</h3>
  ${changeTable('es')}
  <ul>
    <li><strong>Los impuestos a la propiedad no crecieron.</strong> El presupuesto de junio suponía un crecimiento del 5%. Con el estimado P-1 del condado, el distrito lo bajó a ${whole(ASSUMPTIONS[7][2])} para ${BUDGET_SOURCE.fiscalYear}, y por eso los ingresos LCFF bajan ${mil(ADOPTED.lcff - BUDGET_LCFF, 2)}. Los ingresos federales, estatales y locales subieron más que eso; el libro lo atribuye a sobrantes de 2025-26 y a fondos nuevos.</li>
    <li><strong>Los gastos suben ${mil(EXPENDITURE_TOTAL.budget - ADOPTED.expenditures, 2)}.</strong> De ese aumento, ${mil(EXPENDITURE_ROWS[4][3] - ADOPTED.services, 2)} son servicios y gastos operativos (otra vez por sobrantes y fondos nuevos, según el libro) y ${mil(personnelBudget - ADOPTED.salariesBenefits, 2)} son salarios y beneficios. Cerca del ${RESTRICTED_INCREASE_PCT} del aumento es gasto restringido, o sea dinero que solo se puede usar para fines específicos.</li>
    <li><strong>Se agregó una transferencia.</strong> Entran ${mil(BUDGET_TRANSFER_IN, 2)} del Fondo 25 para cubrir el aumento de salarios y beneficios, según el libro.</li>
    <li><strong>El año empezó con un balance más alto,</strong> porque 2025-26 cerró mejor que lo estimado en junio. Por eso el balance final queda solo ${mil(ADOPTED.ending - MYP.ending[1], 2)} abajo de lo planeado en junio.</li>
  </ul>
  <p class="source">Fuente: ${docLink(DOCS.budgetBook, budgetName('es'))}, resumen ejecutivo (pág. 7), resumen del Fondo 01 (pág. 9) y proyección multianual (pág. 13), que repiten las cifras del ${docLink(DOCS.adoptedBook, `Presupuesto Adoptado ${BUDGET_SOURCE.fiscalYear}`)} del ${DATES.adopted.es}; explicaciones de la revisión de criterios estatales (págs. 120 y 129 del PDF).</p>

  <h3>Cómo Terminó de Verdad ${ACTUALS_SOURCE.fiscalYear}</h3>
  <p>El ${actualsName('es')} cierra las cuentas del año que terminó el 30 de junio de 2026. Los gastos superaron a los ingresos por ${usd(-actualOperating)}, pero una transferencia de ${mil(ACTUALS.transferIn)} de los fondos de acuerdos negociados RDA del distrito cubrió esa diferencia y más, así que el balance del Fondo General <strong>creció ${mil(actualNet, 2)}</strong>, de ${mil(ACTUALS.beginningBalance, 2)} a ${mil(ACTUALS.endingBalance, 2)}. Eso es unos $5.63 millones mejor que lo estimado en junio, sobre todo porque se gastaron $9.54 millones menos de lo proyectado (más que nada en servicios y gastos operativos, libros y materiales, y beneficios). La reserva cerró en ${actualReservePct} de los gastos (el libro lo redondea a 4.0%), arriba del mínimo estatal del 3%.</p>
  ${componentsTable('es')}
  <p>El distrito también certificó que su gasto 2025-26 sujeto al límite de asignaciones Gann (Proposición 4) quedó justo en ese límite, ${ACTUALS.gannLimit} (${docLink(DOCS.gann, 'Resolución No. 10')}, adoptada el ${DATES.actualsApproved.es}).</p>
  <p class="source">Fuente: ${docLink(DOCS.uaBook, actualsName('es'))} (resumen ejecutivo pág. 7; resumen del Fondo 01 pág. 8; componentes del balance final en el Formulario 01 de SACS), aprobado por la Junta el ${DATES.actualsApproved.es}. ${docLink(DOCS.uaPresentation, 'Presentación a la Junta')}.</p>

  <h3>Qué cubre esta página (y qué no)</h3>
  <p>Los números arriba describen el <strong>Fondo 01, el Fondo General</strong> &mdash; el fondo operativo principal de RCSD y la fuente de los salarios de maestros, programas de instrucción y operaciones diarias. El Fondo General es el lente correcto para "¿cuál es el presupuesto del distrito?" porque es por mucho el fondo más grande y el que guía la mayoría de las decisiones. Pero el distrito también tiene otros fondos con contabilidad separada que no aparecen en la cifra de ${mil(EXPENDITURE_TOTAL.budget)} (balances al 30 de junio de 2026):</p>
  <ul>
    <li><strong>Fondo 12 &mdash; Centro de Desarrollo Infantil (CDC):</strong> el Programa Estatal de Preescolar (CSPP) y otras operaciones de la primera infancia, financiadas principalmente por subvenciones estatales para preescolar y cuotas de los padres. Balance ${mil(ACTUALS.otherFunds.f12, 2)}.</li>
    <li><strong>Fondo 13 &mdash; Cafetería / Servicios de Nutrición Infantil (CNS):</strong> el programa de comidas escolares, financiado por reembolsos de comidas federales y estatales más ventas de comidas. Balance ${mil(ACTUALS.otherFunds.f13, 2)}.</li>
    <li><strong>Fondo 21 &mdash; Fondo de Construcción:</strong> dinero de bonos de obligación general aprobados por los votantes (Medidas S y T), restringido a mejoras de capital. Cubierto por separado en la sección <a href="#bonos">Bonos y Construcción</a>.</li>
    <li><strong>Fondos 25, 35 y 40 &mdash; fondos de capital:</strong> Instalaciones de Capital (${mil(ACTUALS.otherFunds.f25, 2)}), Instalaciones Escolares del Condado (${mil(ACTUALS.otherFunds.f35, 2)}) y Reserva Especial para Proyectos de Capital (${mil(ACTUALS.otherFunds.f40, 2)}).</li>
  </ul>
  <p>Existen otros fondos más pequeños (servicio de la deuda, mantenimiento diferido, etc.) pero no pesan mucho en las operaciones del distrito. A menos que se indique lo contrario, el resto de esta página describe el Fondo 01.</p>
  <p class="source">Balances de otros fondos: ${docLink(DOCS.uaBook, actualsName('es'))}, Resumen de Otros Fondos (pág. 13).</p>
</section>`;
}

// ---- Spanish Section 2 ----
function sectionRevenueES() {
  return `
<section class="section" id="ingresos">
  <div class="section-rule"></div>
  <span class="section-num">02</span>
  <h2>De Dónde Viene el Dinero</h2>

  <p>El ${budgetName('es')} proyecta que entren <strong>${mil(REVENUE_TOTAL.budget)}</strong> al Fondo General: ${mil(BUDGET_REVENUE)} de ingresos por impuestos locales a la propiedad, fondos estatales y federales, y fuentes locales, más una transferencia de ${mil(BUDGET_TRANSFER_IN, 2)} del Fondo 25. Como RCSD es un distrito financiado por la comunidad, los impuestos locales a la propiedad son la fuente más grande. La columna ${ACTUALS_SOURCE.fiscalYear} muestra lo que de verdad entró el año pasado.</p>

  ${compareTable('es', REVENUE_ROWS, REVENUE_TOTAL, 'Total de Ingresos y Transferencias')}
  <p class="source">Fuentes: ${docLink(DOCS.budgetBook, budgetName('es'))}, Fuentes de Ingresos del Fondo General (pág. 10); ${docLink(DOCS.uaBook, actualsName('es'))}, Fuentes de Ingresos del Fondo General (pág. 9). Las dos tablas de los libros usan estas categorías, y los dos totales incluyen la transferencia del Fondo 25, por eso son más altos que los ingresos del Resumen. Los porcentajes están redondeados. Las líneas de ${ACTUALS_SOURCE.fiscalYear} suman $${ACTUAL_REVENUE_ROUNDING} más que el total impreso en el libro, por redondeo en el propio libro. <strong>Nota sobre la ayuda estatal mínima:</strong> los libros llaman a esta línea "LCFF State Aid". La ${docLink(DOCS.cdeExhibit, 'hoja de distribución de fondos del estado')} (${STATE_LCFF.period.es}, School District LCFF Calculation) muestra qué es: no es ayuda de la fórmula, que para RCSD es $0, sino la <em>ayuda estatal mínima</em> ("Categorical Minimum State Aid", ${usd(STATE_LCFF.minStateAid)}, línea J-9). Cuando LCFF reemplazó el sistema anterior en 2013, la ley (Código de Educación 42238.03(e)) le garantizó a cada distrito por lo menos la ayuda estatal que ya recibía; para un distrito financiado por la comunidad, eso es el dinero estatal que recibía en 2012-13 para programas especiales. Es una cifra distinta al derecho Suplementario y de Concentración que se describe abajo.</p>

  <h3>Impuestos a la Propiedad &mdash; La Base</h3>
  <p>Los impuestos locales a la propiedad (impuestos LCFF más los de Educación Especial) están proyectados en ${mil(propTaxBudget)}, o el ${pct(propTaxBudget, REVENUE_TOTAL.budget)} de los ingresos y transferencias del Fondo General en ${BUDGET_SOURCE.fiscalYear}. El Condado de San Mateo cobra los impuestos y le pasa al distrito su parte. La línea de impuestos LCFF aparece después de restar los impuestos "in-lieu" que el distrito le pasa a las escuelas charter. El distrito supone un crecimiento de ${whole(ASSUMPTIONS[7][2])} este año, según el estimado P-1 del condado, y de ${whole(ASSUMPTIONS[7][3])} en cada uno de los dos siguientes. En junio también suponía 5% para este año. Su presentación muestra los impuestos a la propiedad y los pagos RDA juntos en $96.36 millones, contra $96.52 millones en 2025-26 (${docLink(DOCS.budgetPresentation, 'diapositiva 5, en inglés')}).</p>

  <h3>Derecho ("Entitlement") Suplementario y de Concentración LCFF</h3>
  <p>El LCAP ${LCAP_YEAR} adoptado calcula el monto Suplementario y de Concentración LCFF de RCSD en <strong>${usd(LCAP.scEntitlement)}</strong>. Es el <em>monto del derecho</em> ("entitlement") que calcula la fórmula LCFF según el porcentaje de estudiantes de RCSD que son alumnos no duplicados (de bajos ingresos, estudiantes de inglés, jóvenes en cuidado temporal o sin hogar). Para los distritos financiados por el estado, esto llegaría como dinero estatal aparte; para un distrito financiado por la comunidad como RCSD, el derecho se paga con los propios impuestos a la propiedad del distrito. El monto sigue teniendo consecuencias reales: establece el piso mínimo de gasto proporcional del LCAP, o sea que el distrito debe demostrar que al menos esta cantidad se usa para aumentar o mejorar los servicios para los alumnos no duplicados. Para ${LCAP_YEAR}, el LCAP fija ese porcentaje requerido en ${LCAP.scPercent}.</p>
  <p class="source">Fuente: ${docLink(DOCS.lcap, `LCAP ${LCAP_YEAR} adoptado`)}, Servicios Aumentados o Mejorados (pág. 74) y Tabla de Gastos Planeados (pág. 95).</p>

  <h3>Fondos Federales</h3>
  <p>Los ingresos federales (${mil(REVENUE_ROWS[4][3])}, ${pct(REVENUE_ROWS[4][3], REVENUE_TOTAL.budget)} de los ingresos y transferencias de ${BUDGET_SOURCE.fiscalYear}) incluyen subsidios Título I para escuelas de alta pobreza, Título III para programas de Estudiantes de Inglés e IDEA para educación especial.</p>

  <h3>Transferencias RDA</h3>
  <p>En ${ACTUALS_SOURCE.fiscalYear} el Fondo General recibió una <strong>transferencia de ${mil(ACTUALS.transferIn)}</strong> del Fondo 25, donde el distrito guarda el dinero de sus acuerdos negociados con la antigua agencia de redesarrollo (RDA). Fue el ${pct(ACTUALS.transferIn, REVENUE_TOTAL.actual)} de los ingresos y transferencias del año. El presupuesto de junio no incluía ninguna para ${BUDGET_SOURCE.fiscalYear}; el ${budgetName('es')} agrega <strong>${usd(BUDGET_TRANSFER_IN)}</strong>, que según el libro es para cubrir el aumento de salarios y beneficios, y no incluye ninguna en 2027-28 ni 2028-29.</p>

  <div class="callout callout-coral">
    <p><strong>¿Qué son los fondos restringidos vs. no restringidos?</strong> Los fondos "restringidos" tienen restricciones legales sobre su uso (por ejemplo, el dinero federal de Título I debe servir a estudiantes de bajos ingresos). Los fondos "no restringidos" (principalmente impuestos a la propiedad) pueden usarse para cualquier propósito legal. De los ${mil(ACTUALS.endingBalance, 2)} del balance del Fondo General al 30 de junio de 2026, ${mil(ACTUALS.components[1][2], 2)} están restringidos.</p>
  </div>
</section>`;
}

// ---- Spanish Section 3 ----
function sectionBondsES() {
  return `
<section class="section" id="bonos">
  <div class="section-rule"></div>
  <span class="section-num">03</span>
  <h2>Bonos Escolares &mdash; Medidas T y S</h2>

  <p>Los votantes de RCSD han aprobado dos medidas de bonos de obligación general (GO) por un total de <strong>$491 millones</strong> para modernizar las instalaciones escolares. Los fondos de bonos están legalmente restringidos a proyectos de capital y <em>no pueden</em> usarse para salarios, pensiones o gastos operativos.</p>

  <h3>Cómo Funcionan los Bonos Escolares</h3>
  <p>Un bono de obligación general es esencialmente un préstamo de inversionistas que el distrito paga con el tiempo usando ingresos de impuestos a la propiedad. Los votantes deben aprobar los bonos con una supermayoría del 55%.</p>

  <div class="callout">
    <p><strong>El dinero de bonos PUEDE pagar:</strong> Construcción nueva, renovaciones, sistemas HVAC, mejoras eléctricas, mejoras de seguridad, infraestructura tecnológica.</p>
    <p><strong>El dinero de bonos NO PUEDE pagar:</strong> Salarios de maestros o administradores, pensiones, beneficios, libros de texto, desarrollo profesional o gastos operativos continuos.</p>
  </div>

  <h3>Medida T (Fase I) &mdash; Aprobada en Noviembre 2015</h3>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Detalle</th><th>Medida T</th></tr></thead>
      <tbody>
        <tr><td>Monto</td><td class="num">$193 millones</td></tr>
        <tr><td>Aprobación de Votantes</td><td class="num">63.5% Sí</td></tr>
        <tr><td>Tasa de Impuesto</td><td class="num">$30 por $100K de valor tasado</td></tr>
        <tr><td>Período Máx. de Pago</td><td class="num">40 años</td></tr>
      </tbody>
    </table>
  </div>
  <p>La Medida T financió la Fase I del Plan Maestro de Instalaciones del distrito. Los proyectos completados incluyen modernizaciones en Hoover, Taft, Clifford, Roosevelt, Garfield y Adelante Selby.</p>

  <h3>Medida S (Fase II) &mdash; Aprobada en Noviembre 2022</h3>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Detalle</th><th>Medida S</th></tr></thead>
      <tbody>
        <tr><td>Monto</td><td class="num">$298 millones</td></tr>
        <tr><td>Aprobación de Votantes</td><td class="num">60.4% Sí</td></tr>
        <tr><td>Tasa de Impuesto</td><td class="num">$24 por $100K de valor tasado</td></tr>
        <tr><td>Ingresos Anuales (est.)</td><td class="num">~$16 millones/año</td></tr>
      </tbody>
    </table>
  </div>
  <p>La Medida S continúa el trabajo de modernización que inició la Medida T. Los proyectos activos incluyen trabajo en McKinley MIT, Henry Ford, Orion y Garfield.</p>

  <h3>Estado del Fondo de Construcción (Fondo 21)</h3>
  <p>Al 30 de junio de 2026, el Fondo de Construcción/Bonos tenía <strong>${mil(ACTUALS.otherFunds.f21, 2)}</strong> (${actualsName('es')}), menos que los $46.8 millones proyectados en el Segundo Informe Interino 2025-26 (marzo de 2026), porque siguió la construcción y modernización pagada con las Medidas T y S. El ${budgetName('es')} proyecta que el fondo baje a ${mil(FUND21_BUDGET_END, 2)} para el 30 de junio de 2027 conforme avanzan los proyectos (el presupuesto de junio proyectaba ${mil(FUND21_ADOPTED_END, 2)}).</p>
  <p class="source">Fuentes: ${docLink(DOCS.uaBook, actualsName('es'))}, Resumen de Otros Fondos (pág. 13); ${docLink(DOCS.budgetBook, budgetName('es'))}, Resumen de Otros Fondos (pág. 14) y Fondo 21 (pág. 18).</p>

  <h3>Comité de Supervisión Ciudadana de Bonos</h3>
  <p>La ley de California requiere un Comité de Supervisión Ciudadana de Bonos (CBOC) independiente para revisar los gastos de bonos y publicar informes anuales. El CBOC de RCSD tiene nueve miembros y se reúne trimestralmente. Las agendas y actas de reuniones están disponibles en el <a href="https://www.rcsdk8.net/our-programs-and-services/school-modernization-and-construction/phase-i-measure-t/measure-t-oversight-committee">sitio web del distrito</a>.</p>
</section>`;
}

// ---- Spanish Section 4 ----
function sectionParcelTaxES() {
  return `
<section class="section" id="impuesto">
  <div class="section-rule"></div>
  <span class="section-num">04</span>
  <h2>Impuesto Parcelario &mdash; Medida U y Medida C (2026)</h2>

  <h3>Cómo Funcionan los Impuestos Parcelarios</h3>
  <p>Un impuesto parcelario es un impuesto fijo o basado en fórmula que se cobra por cada parcela de tierra dentro de un distrito. A diferencia de los bonos, los ingresos del impuesto parcelario van al Fondo General y pueden usarse para operaciones como salarios de maestros y programas. Los impuestos parcelarios requieren una supermayoría de dos tercios para ser aprobados.</p>

  <h3>Medida U Actual (2016)</h3>
  <div class="table-wrap">
    <table>
      <thead><tr><th>Detalle</th><th>Medida U</th></tr></thead>
      <tbody>
        <tr><td>Monto</td><td class="num">$85 por parcela por año</td></tr>
        <tr><td>Ingresos, real ${ACTUALS_SOURCE.fiscalYear}</td><td class="num">${usd(REVENUE_ROWS[8][2])}</td></tr>
        <tr><td>Ingresos, ${budgetName('es')}</td><td class="num">${usd(REVENUE_ROWS[8][3])}</td></tr>
        <tr><td>Aprobación de Votantes</td><td class="num">79.8% Sí</td></tr>
        <tr><td>Duración</td><td>14 años (julio 2017 &ndash; junio 2030)</td></tr>
      </tbody>
    </table>
  </div>
  <p>Los fondos de la Medida U mejoran la instrucción en matemáticas, ciencias, lectura y escritura; atraen y retienen maestros calificados; apoyan programas de artes y música; y actualizan la tecnología en las aulas.</p>
  <p><strong>Exenciones:</strong> Personas mayores de 65 años e individuos que reciben apoyo federal por discapacidad pueden solicitar la exención.</p>

  <h3>Medida C &mdash; Impuesto Parcelario de Junio 2026 (No Pasó)</h3>

  <div class="callout callout-amber">
    <p><strong>La Medida C no pasó.</strong> En los resultados oficiales del Condado de San Mateo, certificados el ${DATES.measureCCertified.es}, la Medida C sacó <strong>${MEASURE_C.yesPct} de votos a favor</strong> (${fmt(MEASURE_C.yes)} a favor y ${fmt(MEASURE_C.no)} en contra). Un impuesto parcelario necesita una <strong>supermayoría de dos tercios (66.67%)</strong>: de los ${fmt(mcTotal)} votos sobre la medida, eso habrían sido ${fmt(mcNeeded)} votos a favor. La Junta de RCSD había puesto la medida en la boleta en una reunión especial el 26 de febrero de 2026; habría sido <em>adicional</em> a la Medida U, que sigue vigente hasta 2030.</p>
  </div>

  <div class="table-wrap">
    <table>
      <thead><tr><th>Detalle</th><th>Medida C (2026)</th></tr></thead>
      <tbody>
        <tr><td>Tasa de Impuesto</td><td>17.5 centavos por pie cuadrado de edificio</td></tr>
        <tr><td>Parcelas Vacías</td><td class="num">$25/año tarifa fija</td></tr>
        <tr><td>Ingresos Esperados</td><td class="num">$12.2 millones/año</td></tr>
        <tr><td>Duración</td><td>8 años (julio 2026 &ndash; junio 2034)</td></tr>
        <tr><td>Voto Requerido</td><td>Dos tercios (66.67%)</td></tr>
        <tr><td>Fecha de Elección</td><td>2 de junio de 2026</td></tr>
        <tr><td>Resultado Certificado</td><td style="color:var(--coral)">No pasó: ${MEASURE_C.yesPct} a favor (${fmt(MEASURE_C.yes)}&ndash;${fmt(MEASURE_C.no)}), 1.36 puntos bajo dos tercios</td></tr>
      </tbody>
    </table>
  </div>

  <p>La Medida C habría recaudado aproximadamente <strong>$12.2 millones al año</strong> durante ocho años &mdash; unos $175 al año para una casa de 1,000 pies cuadrados, con exenciones para personas mayores y personas que reciben apoyo federal por discapacidad. El distrito había destinado ese dinero a atraer y retener maestros, consejeros y personal; proteger la instrucción en ciencias, matemáticas y STEM; preservar los programas de lectura y escritura; y mantener tamaños de clase manejables.</p>

  <h3>Qué Significa el Resultado para el Presupuesto</h3>
  <p>El dinero de la Medida C nunca estuvo en el presupuesto del distrito, así que su derrota no es lo que cambió entre el presupuesto de junio y el Primer Informe Interino. El ${budgetName('es')} tiene la Medida U (${usd(REVENUE_ROWS[8][3])}) como su único impuesto parcelario. Proyecta reservas de ${MYP.reservePct[1]} a ${MYP.reservePct[3]}, apenas en el mínimo legal del 3%, y en los últimos dos años solo lo logra con medidas de estabilización que todavía no se han identificado (ver <a href="#perspectiva">Perspectiva Fiscal Multianual</a>). Los aproximadamente $12.2M al año que habría aportado la Medida C son dinero que el distrito <em>no</em> tendrá para cerrar esa diferencia, para restaurar programas y personal recortados en el Plan de Estabilización Fiscal de febrero de 2026, ni para reemplazar las transferencias RDA, que en la proyección se acaban después de ${BUDGET_SOURCE.fiscalYear}. La Medida U ($1.6M/año) sigue hasta 2030.</p>

  <h3>Recursos de la Comunidad</h3>
  <ul>
    <li><strong>Strong Schools for Redwood City</strong> (campaña a favor): <a href="https://www.strongschools4rwc.org/es/" target="_blank">strongschools4rwc.org</a></li>
    <li><strong>Resultados electorales oficiales</strong>: ${docLink(DOCS.measureCResults, 'Elecciones del Condado de San Mateo, resultados del 2 de junio de 2026')}</li>
  </ul>

  <p class="source">Fuente: ${docLink(DOCS.measureCResults, 'Registro y Elecciones del Condado de San Mateo, resultados oficiales del 2 de junio de 2026')}, certificados el ${DATES.measureCCertified.es}; ${docLink(DOCS.measureCSummary, 'Informe Resumen de la Elección (final)')}: a favor ${fmt(MEASURE_C.yes)} (${MEASURE_C.yesPct}), en contra ${fmt(MEASURE_C.no)} (${MEASURE_C.noPct}). Cobertura de la noche electoral: <a href="https://www.rwcpulse.com/election/2026/06/03/redwood-city-school-parcel-tax-trails-approval-threshold/" target="_blank">Redwood City Pulse, 3 de junio de 2026</a>.</p>
</section>`;
}

// ---- Spanish Section 5 ----
function sectionSpendingES() {
  return `
<section class="section" id="gastos">
  <div class="section-rule"></div>
  <span class="section-num">05</span>
  <h2>En Qué se Gasta el Dinero</h2>

  <p>Los ${mil(EXPENDITURE_TOTAL.budget)} de gastos del Fondo General proyectados para ${BUDGET_SOURCE.fiscalYear} están dominados por costos de personal: los salarios y beneficios son el <strong>${personnelPct}</strong> del total.</p>

  ${compareTable('es', EXPENDITURE_ROWS, EXPENDITURE_TOTAL, 'Gastos Totales')}
  <p class="source">Fuentes: ${docLink(DOCS.budgetBook, budgetName('es'))}, Gastos del Fondo General (pág. 11); ${docLink(DOCS.uaBook, actualsName('es'))}, Gastos del Fondo General (pág. 10). "Otros Pagos y Costos Indirectos" resta créditos por costos indirectos, por eso puede salir negativo. Los porcentajes están redondeados.</p>

  <h3>Beneficios: El Costo Oculto</h3>
  <p>Los beneficios de empleados (${mil(EXPENDITURE_ROWS[2][3])} proyectados) son más de una cuarta parte de todos los gastos e incluyen contribuciones de pensión CalSTRS (tasa patronal del ${ASSUMPTIONS[4][2]}), CalPERS (${ASSUMPTIONS[5][2]} en ${BUDGET_SOURCE.fiscalYear}), beneficios de salud y otros beneficios obligatorios. El informe supone que CalSTRS se queda en ${ASSUMPTIONS[4][2]} y que CalPERS pasa a ${ASSUMPTIONS[5][3]} en 2027-28 y ${ASSUMPTIONS[5][4]} en 2028-29.</p>

  <div class="callout callout-amber">
    <p><strong>Véalo cheque por cheque.</strong> Los ${mil(EXPENDITURE_ROWS[4][3])} proyectados en servicios &mdash; y cada otro cheque que emite el distrito &mdash; están detallados en la página de <a href="/proveedores/">Gastos a Proveedores</a>: cada cheque que la junta ha aprobado desde 2020, con búsqueda por proveedor y totales por año. (Solo cuentas por pagar &mdash; excluye la nómina, la mayor parte del presupuesto de arriba.)</p>
  </div>

  <h3>Desglose de Gastos LCAP</h3>
  <p>El LCAP ${LCAP_YEAR} adoptado del distrito planea <strong>${usd(LCAP.total)}</strong> en acciones para tres metas (${mil(LCAP.byFund.lcff)} de LCFF, ${mil(LCAP.byFund.otherState, 2)} de otros fondos estatales, ${mil(LCAP.byFund.federal, 2)} federales). No es dinero extra encima del Fondo General: la mayor parte es el personal básico de los salones, que también aparece en la tabla de gastos de arriba.</p>
  ${lcapTable('es')}
  <p class="source">Fuente: ${docLink(DOCS.lcap, `LCAP ${LCAP_YEAR} adoptado`)} (aprobado por la Junta el ${DATES.adopted.es}), Tabla de Gastos Planeados (pág. 95). El monto de cada meta es la suma de sus acciones en las tablas de Metas y Acciones del plan; juntas dan el total de ${usd(LCAP.total)}.</p>
</section>`;
}

// ---- Spanish Section 6 ----
function sectionOutlookES() {
  return `
<section class="section" id="perspectiva">
  <div class="section-rule"></div>
  <span class="section-num">06</span>
  <h2>Perspectiva Fiscal Multianual</h2>

  <p>El ${budgetName('es')} proyecta que el balance del Fondo General baje todos los años: ${usd(-budgetNet)} en ${BUDGET_SOURCE.fiscalYear}, y luego ${usd(MYP.expenditures[2] - MYP.revenue[2])} y ${usd(MYP.expenditures[3] - MYP.revenue[3])}. Pasa de ${mil(MYP.beginning[1], 2)} a ${mil(MYP.ending[3], 2)} para junio de 2029. La reserva queda en ${MYP.reservePct[1]}, ${MYP.reservePct[2]} y ${MYP.reservePct[3]}, justo en el mínimo legal del 3%. En ${BUDGET_SOURCE.fiscalYear} el margen sobre ese mínimo es de ${usd(MYP.unassigned[1])}.</p>
  <div class="callout callout-coral">
    <p><strong>Los últimos dos años dependen de medidas que nadie ha definido todavía.</strong> La proyección le resta ${usd(MYP.unidentified[2])} a los gastos de 2027-28 y ${usd(MYP.unidentified[3])} a los de 2028-29 como "medidas de estabilización fiscal sin identificar". El libro dice que esas medidas todavía no se han identificado, y da esa necesidad como una razón para la certificación Calificada.</p>
    <p>En la reunión del ${DATES.budgetApproved.es}, el personal del distrito explicó que son cantidades separadas que se necesitan en cada año y que deben cubrirse con recortes continuos. Cualquier ahorro de una sola vez que se use en 2027-28 se sumaría a lo que se necesita en 2028-29. El personal dijo que planea llevar las medidas propuestas a la segunda reunión de la Junta en febrero, y que espera volver a una certificación Positiva con el Segundo Informe Interino en marzo.</p>
    <p class="source">Fuente: grabación de la reunión, ${docLink(DOCS.budgetPresentationVideo, 'presentación del personal (41:43 a 57:32)')} y ${docLink(DOCS.budgetQuestionVideo, 'pregunta de la Junta sobre recortes de una sola vez (59:50)')}, según una transcripción automática.</p>
  </div>

  <h3>Proyección a Tres Años</h3>
  ${mypTable('es')}
  <p class="source">Fuentes: ${docLink(DOCS.budgetBook, budgetName('es'))}, Proyecciones Multianuales (pág. 13); los mismos totales aparecen en la ${docLink(DOCS.budgetMyp, 'proyección detallada')}. La columna 2025-26 es el ${docLink(DOCS.uaBook, actualsName('es'))} (págs. 7-10). Los ingresos incluyen transferencias del Fondo 25 (${mil(ACTUALS.transferIn)} en 2025-26, ${mil(BUDGET_TRANSFER_IN, 2)} en 2026-27, ninguna después). El balance final 2028-29 del libro es $1 menos que su balance inicial más el cambio neto, por redondeo en el propio libro.</p>

  <h3>Plan de Estabilización Fiscal (febrero de 2026)</h3>
  <p>El 4 de febrero de 2026, la Junta adoptó un Plan de Estabilización Fiscal de $6.04 millones ($6.11M continuos) que elimina 31.75 posiciones FTE. El Segundo Informe Interino 2025-26 (${DATES.secondInterim.es}) fue la primera proyección multianual que incluyó estos recortes. Incluye cerca de $3.5M por reestructuración y reducción de servicios en la oficina del distrito, y cerca de $2.9M por ajustes en las escuelas (la mayor parte, 17 puestos docentes de ~$2.3M, absorbida por la baja natural de inscripción).</p>
  <p class="source">Fuentes: <a href="https://www.rwcpulse.com/education/2026/02/05/redwood-city-school-districts-cuts-another-6m-from-budget/">Redwood City Pulse, 5 de febrero de 2026</a>; Plan de Estabilización Fiscal aprobado (4 de febrero de 2026), paquete del Segundo Informe Interino.</p>

  <h3>Factores del Déficit Estructural</h3>
  <div class="trend-item">
    <div class="trend-label trend-down">Inscripción en Descenso</div>
    <p>El Primer Informe Interino supone que la inscripción sigue bajando &mdash; de ${ACTUALS.enrollment.toLocaleString('en-US')} en 2025-26 a ${ASSUMPTIONS[0][2]} en 2026-27 y ${ASSUMPTIONS[0][4]} para 2028-29. Cada estudiante perdido representa ~$15,000-$16,000 en financiamiento equivalente a LCFF. Los costos fijos (instalaciones, administración, transporte) no bajan en la misma proporción.</p>
    <p><strong>Conteo preliminar 2026-27:</strong> el conteo preliminar del Census Day, todavía sin certificar, es de ${CENSUS_PRELIM.total.toLocaleString('en-US')} estudiantes: ${(CENSUS_PRELIM.total - BUDGET_ENROLLMENT).toLocaleString('en-US')} más de lo que supone el Primer Informe Interino y ${(CENSUS_PRELIM.total - CENSUS_PRELIM.prior).toLocaleString('en-US')} más que el mismo conteo del año pasado. La mayor parte del aumento viene de TK (de ${CENSUS_PRELIM.priorTk} a ${CENSUS_PRELIM.tk}); de K a 8.º pasó de ${CENSUS_PRELIM.priorK8.toLocaleString('en-US')} a ${CENSUS_PRELIM.k8.toLocaleString('en-US')}. Fuente: ${docLink(DOCS.staffing1028, 'Informe de Recursos Humanos y Niveles de Personal, 28 de octubre de 2026 (en inglés)')}. El Primer Informe Interino no trae un conteo certificado. Sus supuestos (pág. 8) mantienen la proyección de junio de ${BUDGET_ENROLLMENT.toLocaleString('en-US')}, mientras que su formulario estatal (pág. 115 del PDF) usa ${INTERIM_STATE_ENROLLMENT[0].toLocaleString('en-US')} para 2026-27, ${INTERIM_STATE_ENROLLMENT[1].toLocaleString('en-US')} para 2027-28 y ${INTERIM_STATE_ENROLLMENT[2].toLocaleString('en-US')} para 2028-29; el libro no explica la diferencia.</p>
  </div>
  <div class="trend-item">
    <div class="trend-label trend-down">Costos de Personal en Aumento</div>
    <p>Los aumentos salariales escalonados (${ASSUMPTIONS[6][2]} al año), tasas de pensión que siguen altas (CalSTRS ${ASSUMPTIONS[4][2]}; CalPERS ${ASSUMPTIONS[5][2]} a ${ASSUMPTIONS[5][3]}) y el aumento en el costo de los seguros médicos empujan los gastos hacia arriba aunque baje la inscripción. Los salarios y beneficios son el ${personnelPct} de los gastos proyectados de ${BUDGET_SOURCE.fiscalYear}.</p>
    <p><strong>Contratos nuevos desde junio:</strong> el Primer Informe Interino incluye acuerdos que suben la escala salarial de los maestros ${SETTLEMENTS.certificated.pct[0]} en 2026-27 y ${SETTLEMENTS.certificated.pct[1]} en 2027-28 (${usd(SETTLEMENTS.certificated.cost[0])} y ${usd(SETTLEMENTS.certificated.cost[1])}), y la del personal clasificado ${SETTLEMENTS.classified.pct[0]} y ${SETTLEMENTS.classified.pct[1]} (${usd(SETTLEMENTS.classified.cost[0])} y ${usd(SETTLEMENTS.classified.cost[1])}). Fuente: ${docLink(DOCS.budgetBook, budgetName('es'))}, págs. 136 y 139 del PDF.</p>
  </div>
  <div class="trend-item">
    <div class="trend-label trend-down">Las Transferencias RDA Bajan y Luego se Acaban</div>
    <p>El Fondo General recibió ${mil(ACTUALS.transferIn)} del dinero de los acuerdos negociados RDA en ${ACTUALS_SOURCE.fiscalYear}, el ${pct(ACTUALS.transferIn, REVENUE_TOTAL.actual)} de los ingresos y transferencias de ese año. El Primer Informe Interino cuenta con ${mil(BUDGET_TRANSFER_IN, 2)} en ${BUDGET_SOURCE.fiscalYear} (el presupuesto de junio no tenía nada) y con nada en los dos años de proyección.</p>
  </div>
  <div class="trend-item">
    <div class="trend-label trend-down">Se Acaban los Fondos de Una Sola Vez</div>
    <p>Los fondos federales de la pandemia (ESSER) y otros subsidios de una sola vez que pagaban puestos y programas ya se gastaron. Esos puestos ahora los tiene que absorber el Fondo General o se eliminan.</p>
  </div>

  <h3>Supuestos Clave del Presupuesto</h3>
  ${assumptionsTable('es')}
  <p class="source">Fuente: ${docLink(DOCS.budgetBook, budgetName('es'))}, Supuestos del Presupuesto (pág. 8).</p>
</section>`;
}

// ---- Spanish Section 7 ----
function sectionSchoolsES() {
  return `
<section class="section" id="escuelas">
  <div class="section-rule"></div>
  <span class="section-num">07</span>
  <h2>Financiamiento por Escuela (Presupuestos SPSA 2025-26)</h2>

  <p>El presupuesto SPSA de cada escuela captura el gasto <em>suplementario</em> a nivel de sitio. Estos presupuestos <strong>no</strong> incluyen costos operativos base como salarios de maestros e instalaciones. Los planes escolares 2026-27 todavía no se adoptan, así que esta tabla muestra los planes 2025-26.</p>

  <div class="table-wrap">
    <table>
      <thead>
        <tr><th>Escuela</th><th class="num">Total SPSA</th><th class="num">Por Alumno</th><th class="num">Título I</th><th class="num">Distrito</th><th class="num">PTO/PTA</th><th class="num">Med. U</th><th class="num">Prop 28</th></tr>
      </thead>
      <tbody>
${SPSA_ROWS}
      </tbody>
    </table>
  </div>
  <p class="source">Fuente: Planes Escolares para el Logro Estudiantil (SPSAs) 2025-26. Datos presupuestarios extraídos de las páginas de Resumen del Presupuesto del SPSA.</p>

  <h3>Entendiendo las Fuentes de Financiamiento</h3>
  <p><strong>Título I:</strong> Subsidios federales para escuelas con altos porcentajes de estudiantes de bajos ingresos. Siete escuelas de RCSD reciben fondos de Título I.</p>
  <p><strong>Distrito (ATSI/Categóricos):</strong> Financiamiento adicional del distrito dirigido a escuelas identificadas para Apoyo Adicional Dirigido y Mejora (ATSI). McKinley recibe la mayor asignación ($610K).</p>
  <p><strong>PTO/PTA:</strong> La recaudación de fondos de padres varía muchísimo: el PTA de North Star recauda $326K (58% de su SPSA), mientras que Garfield, Taft, Hoover y Roosevelt reportan $0.</p>
  <p><strong>Medida U:</strong> Fondos del impuesto parcelario distribuidos a las escuelas para enriquecimiento, música, arte y tecnología.</p>
  <p><strong>Prop 28 (Artes):</strong> Fondos estatales de la Proposición 28 (2022) dedicados a la educación artística y musical.</p>

  <div class="callout">
    <p><strong>La situación de equidad es complicada.</strong> Las escuelas de alta necesidad reciben más financiamiento público categórico (Título I, ATSI) pero aún no pueden cerrar las brechas de rendimiento. Las escuelas de menor necesidad como North Star reciben el menor financiamiento público por alumno y dependen fuertemente de la recaudación de padres.</p>
  </div>
</section>`;
}

// ---- Spanish Section 8 ----
function sectionDocumentsES() {
  return `
<section class="section" id="documentos">
  <div class="section-rule"></div>
  <span class="section-num">08</span>
  <h2>Documentos y Enlaces Clave</h2>

  <h3>Documentos del Presupuesto</h3>
  <ul style="margin-bottom:1.5rem">
    <li>${docLink(DOCS.budgetBook, `Libro del ${budgetName('es')}`)}, ${docLink(DOCS.budgetMyp, 'proyección multianual')} y ${docLink(DOCS.budgetPresentation, 'presentación')} &mdash; aprobado por la Junta el ${DATES.budgetApproved.es}</li>
    <li>${docLink(DOCS.adoptedBook, `Libro del Presupuesto Adoptado ${BUDGET_SOURCE.fiscalYear}`)} &mdash; adoptado por la Junta el ${DATES.adopted.es} (${docLink(DOCS.minutes0624, 'acta')})</li>
    <li>${docLink(DOCS.uaBook, `Libro del ${actualsName('es')}`)} y ${docLink(DOCS.uaPresentation, 'presentación')} &mdash; aprobado el ${DATES.actualsApproved.es}</li>
    <li>${docLink(DOCS.gann, 'Resolución No. 10: límite de asignaciones Gann 2025-26')}</li>
    <li><a href="${DOCS.districtBudget}">Presupuestos Adoptados e Informes Interinos</a> (sitio del distrito)</li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/business-services/district-funding">Resumen de Financiamiento del Distrito</a></li>
  </ul>

  <h3>Bonos e Impuesto Parcelario</h3>
  <ul style="margin-bottom:1.5rem">
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/school-modernization-and-construction/phase-ii-measure-s">Medida S (Bono 2022) &mdash; Proyectos y Actualizaciones</a></li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/school-modernization-and-construction/phase-i-measure-t/measure-t-oversight-committee">Comité de Supervisión Ciudadana de Bonos</a></li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/business-services/measure-u-parcel-tax">Impuesto Parcelario Medida U</a></li>
    <li><a href="https://www.rcsdk8.net/our-programs-and-services/business-services/measure-u-parcel-tax/measure-u-exemptions">Exenciones de la Medida U</a></li>
  </ul>

  <h3>LCAP y Rendición de Cuentas</h3>
  <ul style="margin-bottom:1.5rem">
    <li>${docLink(DOCS.lcap, `LCAP ${LCAP_YEAR} adoptado`)} &mdash; aprobado el ${DATES.adopted.es}</li>
    <li><a href="${caDashboardUrl(RCSD_DISTRICT_CDS)}">Panel de Control Escolar de California &mdash; RCSD</a></li>
  </ul>

  <h3>Reuniones de la Mesa Directiva</h3>
  <ul style="margin-bottom:1.5rem">
    <li><a href="https://simbli.eboardsolutions.com/SB_Meetings/SB_MeetingListing.aspx?S=36030397">Portal GAMUT</a> &mdash; Agendas, actas y documentos oficiales</li>
    <li><a href="https://www.youtube.com/@RedwoodCitySchoolDistrict">Canal de YouTube de RCSD</a> &mdash; Grabaciones de reuniones</li>
    <li><a href="/reuniones/">Índice de Reuniones RCSD.info</a></li>
  </ul>

  <h3>Elecciones y Cobertura Externa</h3>
  <ul style="margin-bottom:1.5rem">
    <li>${docLink(DOCS.measureCResults, 'Elecciones del Condado de San Mateo: resultados oficiales del 2 de junio de 2026')} &mdash; certificados el ${DATES.measureCCertified.es}</li>
    <li><a href="https://www.rwcpulse.com/election/2026/06/03/redwood-city-school-parcel-tax-trails-approval-threshold/" target="_blank">RWC Pulse: la Medida C va abajo del umbral</a> (noche electoral, 3 de junio de 2026; en inglés)</li>
  </ul>
</section>`;
}

// ---- Spanish Section 9 ----
function sectionGlossaryES() {
  return `
<section class="section" id="glosario">
  <div class="section-rule"></div>
  <span class="section-num">09</span>
  <h2>Glosario del Presupuesto</h2>

  <div class="glossary">
    <div class="glossary-item">
      <div class="glossary-term">ADA (Asistencia Diaria Promedio)</div>
      <div class="glossary-def">El número promedio de estudiantes que asisten a la escuela cada día, que se usa como base para calcular el financiamiento estatal. La tasa ADA de RCSD fue ${ACTUALS.ada} en 2025-26; el ${budgetName('es')} supone ${ASSUMPTIONS[1][2]}.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">ATSI</div>
      <div class="glossary-def">Apoyo Adicional Dirigido y Mejora. Una designación estatal para escuelas con subgrupos de estudiantes en los niveles más bajos de rendimiento.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Basic Aid / Financiado por la Comunidad</div>
      <div class="glossary-def">Un distrito cuyos ingresos por impuestos locales a la propiedad superan el derecho estatal LCFF. RCSD retiene todos los ingresos por impuestos a la propiedad.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">CalPERS</div>
      <div class="glossary-def">Sistema de Jubilación de Empleados Públicos de California. Da pensiones al personal clasificado. Tasa del empleador: ${ASSUMPTIONS[5][2]} en ${BUDGET_SOURCE.fiscalYear}.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">CalSTRS</div>
      <div class="glossary-def">Sistema de Jubilación de Maestros del Estado de California. Da pensiones al personal certificado. Tasa del empleador: ${ASSUMPTIONS[4][2]}.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Cierre No Auditado (Unaudited Actuals)</div>
      <div class="glossary-def">El informe de fin de año del distrito con lo que de verdad entró y se gastó, que se presenta cada septiembre antes de la auditoría independiente. El ${actualsName('es')} cerró el año que terminó el 30 de junio de 2026.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Gasto Deficitario</div>
      <div class="glossary-def">Cuando los gastos superan los ingresos en un año. La diferencia se cubre con el balance del fondo. El ${budgetName('es')} proyecta gastar ${usd(-budgetOperating)} más que los ingresos; después de una transferencia de ${mil(BUDGET_TRANSFER_IN, 2)}, el balance del fondo baja ${usd(-budgetNet)}. En 2025-26 los gastos superaron a los ingresos por ${mil(-actualOperating, 2)}, pero con la transferencia de ${mil(ACTUALS.transferIn)} el balance del fondo creció de todos modos.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Balance del Fondo</div>
      <div class="glossary-def">Los ahorros acumulados del distrito. Incluye fondos restringidos (designados para propósitos específicos) y fondos no restringidos disponibles para uso general.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Fondo General</div>
      <div class="glossary-def">El fondo operativo principal del distrito (Fondo 01). Cubre salarios, beneficios, materiales de instrucción y operaciones diarias.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Límite Gann</div>
      <div class="glossary-def">Un tope de la constitución estatal (Proposición 4, 1979) a cuánto dinero de impuestos puede gastar una agencia pública cada año. El gasto 2025-26 de RCSD sujeto al límite quedó justo en su límite de ${ACTUALS.gannLimit}.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Bono de Obligación General (GO)</div>
      <div class="glossary-def">Un bono aprobado por votantes respaldado por impuestos a la propiedad usado exclusivamente para mejoras de capital. Requiere aprobación del 55% de los votantes.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">LCAP</div>
      <div class="glossary-def">Plan de Control Local y Rendición de Cuentas. Un plan de tres años, obligatorio, que describe cómo el distrito usará los fondos para mejorar los resultados.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">LCFF</div>
      <div class="glossary-def">Fórmula de Financiamiento de Control Local. El sistema principal de financiamiento escolar de California.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Impuesto Parcelario</div>
      <div class="glossary-def">Un impuesto fijo o basado en fórmula por cada parcela de tierra, usado para operaciones del Fondo General. Requiere aprobación de dos tercios de los votantes. La Medida U es el impuesto parcelario actual; la Medida C, en la boleta de junio de 2026, no pasó (${MEASURE_C.yesPct} a favor).</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">RDA (Agencia de Redesarrollo)</div>
      <div class="glossary-def">Antigua agencia municipal cuya disolución dejó pagos negociados al distrito, guardados en el Fondo 25. El Fondo General recibió una transferencia de ${mil(ACTUALS.transferIn)} de ahí en 2025-26; el ${budgetName('es')} incluye ${mil(BUDGET_TRANSFER_IN, 2)} para 2026-27 y nada para los dos años siguientes.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Requisito de Reserva (3%)</div>
      <div class="glossary-def">La ley de California requiere que los distritos mantengan una Reserva para Incertidumbre Económica de al menos 3% de los gastos. La reserva de RCSD fue ${actualReservePct} al cierre de 2025-26; el ${budgetName('es')} proyecta ${MYP.reservePct[1]} para ${BUDGET_SOURCE.fiscalYear} y ${MYP.reservePct[3]} para 2028-29, contando medidas de estabilización todavía sin identificar.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Restringido vs. No Restringido</div>
      <div class="glossary-def">Los fondos restringidos tienen restricciones legales sobre su uso. Los fondos no restringidos pueden usarse para cualquier propósito educativo legal.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Derecho S&amp;C</div>
      <div class="glossary-def">Montos Suplementarios y de Concentración de LCFF, calculados según el porcentaje de alumnos no duplicados (de bajos ingresos, estudiantes de inglés, en cuidado temporal o sin hogar). En un distrito financiado por la comunidad como RCSD es un derecho ("entitlement") que se paga con los impuestos locales a la propiedad, no dinero estatal aparte, y fija el piso mínimo de gasto proporcional del LCAP. El LCAP ${LCAP_YEAR} adoptado lo calcula en ${mil(LCAP.scEntitlement, 2)}.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">SPSA</div>
      <div class="glossary-def">Plan Escolar para el Logro Estudiantil. El plan y presupuesto a nivel de sitio de cada escuela para programas suplementarios.</div>
    </div>
    <div class="glossary-item">
      <div class="glossary-term">Título I</div>
      <div class="glossary-def">Programa federal que da financiamiento suplementario a escuelas con altos porcentajes de estudiantes de bajos ingresos. Siete escuelas de RCSD reciben fondos de Título I.</div>
    </div>
  </div>
</section>`;
}


// ---- Page configs ----
const PAGES = [
  {
    lang: 'en',
    bodyFn: enBody,
    outFile: 'docs/budget/index.html',
    title: `RCSD Budget Deep Dive ${BUDGET_SOURCE.fiscalYear} \u2014 Redwood City School District`,
    description: `Budget guide for the Redwood City School District: the ${budgetName('en')}, ${ACTUALS_SOURCE.fiscalYear} actual results, revenue sources, school bonds (Measures S & T), parcel taxes (Measure U; Measure C failed in June 2026), spending, and the multi-year outlook.`,
    canonical: 'https://rcsd.info/budget/',
    ogLocale: 'en_US',
    hreflang: [
      { lang: 'en', href: 'https://rcsd.info/budget/' },
      { lang: 'es', href: 'https://rcsd.info/presupuesto/' },
    ],
    altLangHref: '/presupuesto/',
  },
  {
    lang: 'es',
    bodyFn: esBody,
    outFile: 'docs/presupuesto/index.html',
    title: `Presupuesto del Distrito RCSD ${BUDGET_SOURCE.fiscalYear} \u2014 Distrito Escolar de Redwood City`,
    description: `Gu\u00eda del presupuesto del Distrito Escolar de Redwood City: el ${budgetName('es')}, el cierre real ${ACTUALS_SOURCE.fiscalYear}, fuentes de ingresos, bonos escolares, impuestos parcelarios (Medida U; la Medida C no pas\u00f3 en junio de 2026), gastos y perspectiva multianual.`,
    canonical: 'https://rcsd.info/presupuesto/',
    ogLocale: 'es_US',
    hreflang: [
      { lang: 'es', href: 'https://rcsd.info/presupuesto/' },
      { lang: 'en', href: 'https://rcsd.info/budget/' },
    ],
    altLangHref: '/budget/',
  },
];

for (const page of PAGES) {
  const bodyContent = page.bodyFn();

  const html = `<!DOCTYPE html>
<html lang="${page.lang}">
<head>
${headMeta({
  title: page.title,
  description: page.description,
  canonical: page.canonical,
  ogLocale: page.ogLocale,
  ogImageKey: `page-budget${page.lang === 'es' ? '-es' : ''}`,
  hreflang: page.hreflang,
  pageCSS: budgetCSS,
})}
</head>
<body>

${siteNav({ activePage: 'budget', lang: page.lang, altLangHref: page.altLangHref })}

${bodyContent}

${siteFooter({ lang: page.lang })}

<script>
(function () {
  var toc = document.querySelector('.toc');
  if (!toc || !('IntersectionObserver' in window)) return;
  var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
  var byId = {};
  var sections = [];
  links.forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    var sec = document.getElementById(id);
    if (sec) { byId[id] = a; sections.push(sec); }
  });
  if (!sections.length) return;

  var current = null;
  function setActive(id) {
    if (id === current) return;
    current = id;
    links.forEach(function (a) { a.classList.remove('active'); });
    var link = byId[id];
    if (!link) return;
    link.classList.add('active');
    var inner = link.parentNode;
    if (inner && inner.scrollWidth > inner.clientWidth) {
      var left = link.offsetLeft - (inner.clientWidth / 2) + (link.clientWidth / 2);
      inner.scrollTo({ left: left, behavior: 'smooth' });
    }
  }

  function pick() {
    // Trigger line sits just below the sticky nav; the current section is the
    // last one whose top has scrolled up past that line.
    var line = toc.offsetHeight + 24;
    var activeId = sections[0].id;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top - line <= 0) activeId = sections[i].id;
      else break;
    }
    setActive(activeId);
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { pick(); ticking = false; });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  pick();
})();
</script>

</body>
</html>`;

  mkdirSync(resolve(ROOT, 'docs/budget'), { recursive: true });
  mkdirSync(resolve(ROOT, 'docs/presupuesto'), { recursive: true });
  writeFileSync(resolve(ROOT, page.outFile), html);
  console.log(`Wrote ${page.outFile}`);
}
