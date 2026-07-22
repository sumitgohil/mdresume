export interface OutlineSection {
  id: string; // slug of heading text
  title: string;
  level: 2 | 3;
  line: number; // 1-based line number of the heading in markdown
  children: OutlineSection[];
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "section";
}

/**
 * Parse ## and ### headings from markdown into an outline tree.
 * Ignores frontmatter block.
 */
export function parseOutline(markdown: string): OutlineSection[] {
  const lines = markdown.split(/\r?\n/);
  let inFrontmatter = false;
  let frontmatterDone = false;
  const sections: OutlineSection[] = [];
  let currentH2: OutlineSection | null = null;
  const seen = new Map<string, number>();

  const uniqueId = (base: string) => {
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}-${n + 1}`;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trimEnd();

    if (i === 0 && line === "---") {
      inFrontmatter = true;
      continue;
    }
    if (inFrontmatter) {
      if (line === "---") {
        inFrontmatter = false;
        frontmatterDone = true;
      }
      continue;
    }
    if (!frontmatterDone && i > 0 && line === "---") {
      // in-body divider — leave alone
    }

    const h2 = line.match(/^##\s+(.+?)\s*$/);
    if (h2 && !line.startsWith("###")) {
      const title = h2[1].trim();
      const id = uniqueId(slugify(title));
      const section: OutlineSection = {
        id,
        title,
        level: 2,
        line: i + 1,
        children: [],
      };
      sections.push(section);
      currentH2 = section;
      continue;
    }

    const h3 = line.match(/^###\s+(.+?)\s*$/);
    if (h3) {
      const title = h3[1].trim();
      const id = uniqueId(slugify(title));
      const child: OutlineSection = {
        id,
        title,
        level: 3,
        line: i + 1,
        children: [],
      };
      if (currentH2) currentH2.children.push(child);
      else sections.push(child);
    }
  }

  return sections;
}

/**
 * Given markdown and a list of section IDs to hide, return markdown with those
 * ## blocks removed (from the heading up to but not including the next ## or EOF).
 * Section IDs must match what parseOutline returns.
 */
export function filterHiddenSections(markdown: string, hidden: string[]): string {
  if (!hidden || hidden.length === 0) return markdown;
  const hiddenSet = new Set(hidden);
  const outline = parseOutline(markdown);
  const hiddenH2Lines = outline
    .filter((s) => s.level === 2 && hiddenSet.has(s.id))
    .map((s) => s.line);
  if (hiddenH2Lines.length === 0) return markdown;

  const lines = markdown.split(/\r?\n/);
  const drop = new Set<number>();
  for (const startLine of hiddenH2Lines) {
    // Also drop a preceding `---` divider if present
    let s = startLine - 1; // 0-based
    if (s > 0 && lines[s - 1].trim() === "---") {
      // drop the divider only if the line before it is blank or another block ended
      drop.add(s - 1);
    }
    for (let i = s; i < lines.length; i++) {
      const isNextH2 = /^##\s+/.test(lines[i]) && i !== s;
      if (isNextH2) break;
      drop.add(i);
    }
  }
  return lines.filter((_, i) => !drop.has(i)).join("\n");
}
