import { parseOutline, slugify } from "./outlineParser";

interface SectionBlock {
  id: string;
  startLine: number; // 0-based inclusive
  endLine: number; // 0-based exclusive
  content: string;
}

/**
 * Extract ## section blocks (including their heading line and following body
 * until the next ## heading or EOF). Preserves any preamble (frontmatter + text
 * before the first ##) as a leading block.
 */
function extractBlocks(markdown: string): { preamble: string; blocks: SectionBlock[] } {
  const outline = parseOutline(markdown);
  const h2s = outline.filter((s) => s.level === 2);
  const lines = markdown.split(/\r?\n/);

  if (h2s.length === 0) return { preamble: markdown, blocks: [] };

  const preambleEnd = h2s[0].line - 1; // 0-based start of first heading
  // Trim a trailing `---` divider from the preamble so it stays with the section
  let preambleLines = lines.slice(0, preambleEnd);
  const blocks: SectionBlock[] = [];

  for (let i = 0; i < h2s.length; i++) {
    const start = h2s[i].line - 1; // 0-based heading line
    const end = i + 1 < h2s.length ? h2s[i + 1].line - 1 : lines.length;
    let blockStart = start;
    // Include a leading `---` divider that immediately precedes the heading,
    // but never for the first section — that `---` is the frontmatter closer.
    if (i > 0 && blockStart > 0 && lines[blockStart - 1].trim() === "---") {
      blockStart -= 1;
    }
    const content = lines.slice(blockStart, end).join("\n");
    blocks.push({
      id: h2s[i].id,
      startLine: blockStart,
      endLine: end,
      content,
    });
  }

  // Recompute preamble to exclude any divider absorbed into the first block
  const firstBlockStart = blocks[0].startLine;
  preambleLines = lines.slice(0, firstBlockStart);

  return { preamble: preambleLines.join("\n"), blocks };
}

/**
 * Reorder ## sections in markdown given a target order of section IDs.
 * Sections not present in orderedIds keep their original relative order at the end.
 */
export function reorderSectionsInMarkdown(markdown: string, orderedIds: string[]): string {
  const { preamble, blocks } = extractBlocks(markdown);
  if (blocks.length === 0) return markdown;

  const byId = new Map<string, SectionBlock>();
  blocks.forEach((b) => byId.set(b.id, b));

  const seen = new Set<string>();
  const arranged: SectionBlock[] = [];
  for (const id of orderedIds) {
    const b = byId.get(id);
    if (b && !seen.has(id)) {
      arranged.push(b);
      seen.add(id);
    }
  }
  for (const b of blocks) {
    if (!seen.has(b.id)) arranged.push(b);
  }

  const preambleTrimmed = preamble.replace(/[\r\n]+$/, "");
  return [preambleTrimmed, ...arranged.map((b) => b.content)].join("\n") + "\n";
}

/**
 * Move a section up or down by one position. Returns new markdown.
 */
export function moveSection(markdown: string, id: string, direction: "up" | "down"): string {
  const outline = parseOutline(markdown);
  const ids = outline.filter((s) => s.level === 2).map((s) => s.id);
  const idx = ids.indexOf(id);
  if (idx < 0) return markdown;
  const target = direction === "up" ? idx - 1 : idx + 1;
  if (target < 0 || target >= ids.length) return markdown;
  const next = [...ids];
  [next[idx], next[target]] = [next[target], next[idx]];
  return reorderSectionsInMarkdown(markdown, next);
}

// Re-export for convenience
export { slugify };
