import { describe, expect, it } from "vitest";
import { lintBulletText, lintMarkdown } from "../src/lib/bulletLinter";
import { filterHiddenSections, parseOutline, slugify } from "../src/lib/outlineParser";
import { moveSection, reorderSectionsInMarkdown } from "../src/lib/markdownReorder";

const MARKDOWN = `---\nname: Test\n---\n\n## Summary\n\nShort summary.\n\n---\n\n## Experience\n\n### Engineer\n\n- Worked on things\n- Built a production API serving 10K users and reduced latency by 30%.\n\n---\n\n## Projects\n\n- Designed an enterprise dashboard used by 40 engineers.`;

describe("editor support logic", () => {
  it("flags weak achievement bullets but accepts scoped measurable bullets", () => {
    expect(lintBulletText("- Worked on things")?.reasons).toContain('Weak phrase: "worked on"');
    expect(lintBulletText("- Built a production API serving 10K users and reduced latency by 30%.")).toBeNull();
    expect(lintMarkdown(MARKDOWN)).toHaveLength(1);
  });

  it("parses duplicate headings into stable, unique outline ids", () => {
    const outline = parseOutline("## Experience\n### Platform\n## Experience\n### Platform");
    expect(outline.map((section) => section.id)).toEqual(["experience", "experience-2"]);
    expect(outline[0].children[0].id).toBe("platform");
    expect(slugify("  C++ & Platform / API  ")).toBe("c-platform-api");
  });

  it("reorders complete sections without losing the frontmatter or section bodies", () => {
    const next = reorderSectionsInMarkdown(MARKDOWN, ["projects", "experience", "summary"]);
    expect(next.indexOf("## Projects")).toBeLessThan(next.indexOf("## Experience"));
    expect(next).toContain("name: Test");
    expect(next).toContain("Built a production API");
    expect(moveSection(next, "projects", "up")).toBe(next);
  });

  it("filters only the selected top-level section from export/preview markdown", () => {
    const next = filterHiddenSections(MARKDOWN, ["projects"]);
    expect(next).not.toContain("## Projects");
    expect(next).not.toContain("enterprise dashboard");
    expect(next).toContain("## Experience");
  });
});
