import { useEffect, useState } from "react";
import { ResumePreview, type ResumePreviewDoc } from "@/components/ResumePreview";
import { normalizeResumeTheme } from "@/lib/themeRegistry";
import type { SharedResumePayload } from "@/lib/puterCloud";

const DEFAULT_SETTINGS = {
  bodyFont: "Inter",
  headingFont: "Inter",
  headingWeight: "700" as const,
  fontSize: 14,
  headingScale: 1.15,
  lineHeight: 1.5,
  sectionSpacing: 16,
  paragraphSpacing: 8,
  showDividers: true,
  paperSize: "A4" as const,
  margins: "normal" as const,
};

export function SharedResumeView() {
  const [state, setState] = useState<
    { status: "loading" } | { status: "error"; message: string } | { status: "ready"; doc: ResumePreviewDoc; name: string }
  >({ status: "loading" });

  useEffect(() => {
    // Prefer hash-based short link: /share#s=<puter-subdomain>
    // Fall back to legacy ?d=<full-json-url> for older links.
    const hash = window.location.hash.startsWith("#")
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hash);
    const subdomain = hashParams.get("s");
    const query = new URLSearchParams(window.location.search);
    const legacy = query.get("d");

    let url: string | null = null;
    if (subdomain && /^[a-z0-9-]+$/i.test(subdomain)) {
      url = `https://${subdomain}.puter.site/resume.json`;
    } else if (legacy) {
      url = legacy;
    }

    if (!url) {
      setState({ status: "error", message: "Missing share link." });
      return;
    }
    (async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`Fetch failed (${res.status})`);
        const payload = (await res.json()) as SharedResumePayload;
        if (!payload || payload.version !== 1 || typeof payload.markdown !== "string") {
          throw new Error("Invalid resume payload.");
        }
        const doc = {
          id: "shared",
          name: payload.name,
          markdown: payload.markdown,
          theme: normalizeResumeTheme(payload.theme),
          settings: { ...DEFAULT_SETTINGS, ...((payload.settings as object) ?? {}) },
          updatedAt: payload.createdAt,
          hiddenSections: payload.hiddenSections,
        } as ResumePreviewDoc;
        document.title = `${payload.name} · Shared resume`;
        setState({ status: "ready", doc, name: payload.name });
      } catch (e) {
        setState({ status: "error", message: e instanceof Error ? e.message : "Could not load resume." });
      }
    })();
  }, []);

  if (state.status === "loading") {
    return (
      <div className="shared-shell">
        <div className="shared-card">Loading shared resume…</div>
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className="shared-shell">
        <div className="shared-card">
          <h1>Resume unavailable</h1>
          <p>{state.message}</p>
          <a href="/">Back to home</a>
        </div>
      </div>
    );
  }

  return (
    <div className="shared-shell">
      <div className="resume-container">
        <ResumePreview doc={state.doc} />
      </div>
    </div>
  );
}
