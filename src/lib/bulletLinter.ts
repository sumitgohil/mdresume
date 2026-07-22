// Lightweight, deterministic bullet-quality linter.
// Runs on every keystroke — must stay O(n) over lines and allocation-light.

export type BulletIssue = {
  line: number; // 1-indexed
  severity: "warn" | "info";
  reasons: string[];
  text: string;
};

const WEAK_VERBS = [
  "responsible for",
  "worked on",
  "helped",
  "assisted",
  "participated in",
  "involved in",
  "handled",
  "in charge of",
  "tasked with",
  "duties included",
  "familiar with",
];

const METRIC_RX = /(\d+(\.\d+)?\s?%|\$\s?\d|\d+\+?\s?(k|m|b|x|ms|s|min|hr|hrs|hours|days|users|customers|clients|engineers|managers|people|reqs|requests|events|records|rows|releases|deploys|deployments|projects|project|teams|countries|bets|writeups)\b|\d+\s+per\s+(day|week|month|quarter|year)|\d{2,})/i;
const SCOPE_EVIDENCE_RX = /\b(production|customer-facing|enterprise|global|high-volume|large-scale|cross-functional|multi-team|multi-region|mission-critical|compliance-sensitive|real-time|role-based)\b|\b(several|multiple)\s+(services|systems|apis|applications|pipelines|workflows|teams|stakeholders|markets|regions|platforms|repositories)\b|\b(api|apis|sdk|dashboard|dashboards|service|services|database|databases|migration|migrations|workflow|workflows|integration|integrations|platform|platforms|pipeline|pipelines|observability|accessibility|permissions|onboarding|billing|incident|incidents|architecture|infrastructure|design system|design systems|component|components|graphql|contract tests?|candidate|candidates|squads|forms|navigation|ci|visual regression|charting|tokens|route|routes|skeleton|skeletons|codemods|import jobs?|launches|customer success|sales|interviews?|interns?|new hires|planning workshops?|rubrics?|postgresql|github actions|markdown|portfolio|event app|seed data|demo accounts)\b/i;
const STRONG_VERB_RX = /^(architected|spearheaded|engineered|orchestrated|optimized|automated|pioneered|redesigned|delivered|led|built|created|designed|developed|drove|launched|migrated|reduced|improved|increased|shipped|scaled|owned|refactored|implemented|integrated|deployed|mentored|introduced|established|streamlined|generated|grew|cut|accelerated|standardized|championed|partnered|collaborated|facilitated|wrote|interviewed|rebuilt|added|split|reworked|tuned|documented|supported|prioritized|coordinated|defined|ran|conducted|maintained|fixed|paired|sponsored|hired|coached|guided|rotated|hosted|managed|analyzed|planned|enabled|presented)\b/i;

const BULLET_RX = /^\s*[-*]\s+(.*)$/;
const HEADING_RX = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;

// Sections where achievement-style bullet linting applies.
const LINTABLE_SECTION_RX = /\b(experience|work|employment|projects?|portfolio|open source|publications?|research)\b/i;
// Sections that should be entirely skipped (list-of-facts, not achievements).
const SKIP_SECTION_RX = /\b(education|certificat(e|ion)s?|licenses?|skills?|languages?|awards?|honou?rs?|interests?|hobbies|references?|volunteer|activities|courses?|training|profile|summary|about|contact|links?)\b/i;

export function lintMarkdown(md: string): BulletIssue[] {
  const out: BulletIssue[] = [];
  const lines = md.split(/\r?\n/);
  let sectionLintable = false; // default: don't lint until we hit an experience-like heading
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const h = raw.match(HEADING_RX);
    if (h) {
      const title = h[2];
      if (SKIP_SECTION_RX.test(title)) sectionLintable = false;
      else if (LINTABLE_SECTION_RX.test(title)) sectionLintable = true;
      // Other headings inherit current mode (e.g. company/role subheadings under Experience).
      continue;
    }
    if (!sectionLintable) continue;
    const m = raw.match(BULLET_RX);
    if (!m) continue;
    // Strip trailing markdown emphasis for analysis
    const body = m[1].replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1").trim();
    if (!body) continue;
    // Skip "skills" style key: value bullets
    if (/^\*?\*?[A-Za-z][A-Za-z0-9 /&+]{1,30}\*?\*?\s*:/.test(body)) continue;

    const reasons = getBulletReasons(body);

    if (reasons.length === 0) continue;
    out.push({
      line: i + 1,
      severity: reasons.length >= 3 ? "warn" : "info",
      reasons,
      text: body,
    });
  }
  return out;
}

export function lintBulletText(text: string, line = 1): BulletIssue | null {
  const body = text.replace(/^\s*[-*]\s+/, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1").trim();
  if (!body) return null;
  const reasons = getBulletReasons(body);
  if (reasons.length === 0) return null;
  return {
    line,
    severity: reasons.length >= 3 ? "warn" : "info",
    reasons,
    text: body,
  };
}

function getBulletReasons(body: string): string[] {
  const reasons: string[] = [];
  const lower = body.toLowerCase();

  for (const w of WEAK_VERBS) {
    if (lower.includes(w)) {
      reasons.push(`Weak phrase: "${w}"`);
      break;
    }
  }

  if (!STRONG_VERB_RX.test(body)) {
    reasons.push("No strong action verb");
  }

  if (!METRIC_RX.test(body) && !SCOPE_EVIDENCE_RX.test(body)) {
    reasons.push("No measurable metric or concrete scope");
  }

  const wordCount = body.split(/\s+/).filter(Boolean).length;
  if (wordCount > 32) reasons.push("Too long (>32 words)");
  if (wordCount < 5) reasons.push("Too short (<5 words)");

  if (/\bi\b|\bwe\b|\bmy\b|\bour\b/i.test(body)) {
    reasons.push("Uses personal pronouns");
  }

  return reasons;
}
