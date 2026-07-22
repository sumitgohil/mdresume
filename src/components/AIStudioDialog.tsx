/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useResumeStore, useActiveResume } from "@/store/resumeStore";
import { callAI, stripPlaceholders, type Provider } from "@/lib/aiClient";
import { toast } from "sonner";
import {
  Loader2, Sparkles, ClipboardCheck, Wand2, FilePlus2, Check, RotateCcw,
  Zap, KeyRound, AlertCircle,
} from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}

type Tone = "Concise" | "Confident" | "Executive";

const RULES = `Return ONLY the requested content — no preamble, no quotes, no markdown code fences, no explanation.`;

const PROVIDER_META: Record<Provider, { label: string; badge: string; free?: boolean }> = {
  puter: { label: "Puter.js", badge: "Free · No key", free: true },
  openai: { label: "OpenAI", badge: "gpt-4o-mini" },
  anthropic: { label: "Anthropic", badge: "Claude 3.5 Sonnet" },
  gemini: { label: "Gemini", badge: "1.5 Flash" },
  custom: { label: "Custom", badge: "OpenAI-compatible" },
};

export function AIStudioDialog({ open, onOpenChange }: Props) {
  const doc = useActiveResume();
  const {
    selectedProvider, setProvider,
    openaiKey, anthropicKey, geminiKey, customKey,
    customBaseUrl, customModel,
    setMarkdown, createResumeFromMarkdown,
  } = useResumeStore();

  const activeKey =
    selectedProvider === "openai" ? openaiKey :
    selectedProvider === "anthropic" ? anthropicKey :
    selectedProvider === "gemini" ? geminiKey :
    selectedProvider === "custom" ? customKey : "";

  const needsKey = selectedProvider !== "puter" && !activeKey;

  async function ai(system: string, user: string) {
    return stripPlaceholders(await callAI(
      selectedProvider, activeKey, system, user, customBaseUrl, customModel,
    ));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden">
        {/* Header */}
        <div className="relative border-b border-border bg-gradient-to-br from-violet-500/10 via-fuchsia-500/5 to-transparent px-6 pt-5 pb-4">
          <div className="absolute inset-0 pointer-events-none opacity-40 [background:radial-gradient(600px_circle_at_0%_0%,theme(colors.violet.500/15),transparent_50%)]" />
          <DialogHeader className="relative">
            <DialogTitle className="flex items-center gap-2 text-lg">
              <span className="inline-flex size-7 items-center justify-center rounded-md bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm">
                <Sparkles className="size-4" />
              </span>
              AI Studio
            </DialogTitle>
            <DialogDescription className="text-xs">
              Recruiter review, summary rewrite, and first-draft generation.
            </DialogDescription>
          </DialogHeader>

          {/* Provider selector */}
          <div className="relative mt-3 flex items-center gap-2 flex-wrap">
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Using</span>
            <div className="flex flex-wrap gap-1 rounded-lg border border-border bg-background/60 p-1">
              {(Object.keys(PROVIDER_META) as Provider[]).map((p) => {
                const active = selectedProvider === p;
                const meta = PROVIDER_META[p];
                return (
                  <button
                    key={p}
                    onClick={() => setProvider(p)}
                    className={`px-2.5 h-7 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                      active
                        ? "bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {meta.free && <Zap className="size-3" />}
                    {meta.label}
                  </button>
                );
              })}
            </div>
            <span className="text-[10px] text-muted-foreground">{PROVIDER_META[selectedProvider].badge}</span>
          </div>

          {needsKey && (
            <div className="relative mt-2 flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
              <AlertCircle className="size-3.5 mt-0.5 shrink-0" />
              <span>
                No API key configured for <b>{PROVIDER_META[selectedProvider].label}</b>. Add it in the AI panel, or switch to <button onClick={() => setProvider("puter")} className="underline underline-offset-2 font-semibold">Puter.js (free)</button>.
              </span>
            </div>
          )}
        </div>

        <div className="px-6 py-4">
          <Tabs defaultValue="review" className="w-full">
            <TabsList className="grid grid-cols-3 w-full">
              <TabsTrigger value="review" className="gap-1.5"><ClipboardCheck className="size-3.5" />Recruiter</TabsTrigger>
              <TabsTrigger value="summary" className="gap-1.5"><Wand2 className="size-3.5" />Summary</TabsTrigger>
              <TabsTrigger value="generate" className="gap-1.5"><FilePlus2 className="size-3.5" />From scratch</TabsTrigger>
            </TabsList>

            <TabsContent value="review" className="mt-3">
              <RecruiterReview markdown={doc.markdown} run={ai} disabled={needsKey} />
            </TabsContent>
            <TabsContent value="summary" className="mt-3">
              <SummaryWriter markdown={doc.markdown} run={ai} disabled={needsKey} onAccept={(s) => {
                const next = insertSummary(doc.markdown, s);
                setMarkdown(next);
                toast.success("Summary applied to resume.");
                onOpenChange(false);
              }} />
            </TabsContent>
            <TabsContent value="generate" className="mt-3">
              <FromScratch run={ai} disabled={needsKey} onAccept={(md, name) => {
                createResumeFromMarkdown(md, name);
                toast.success(`Created "${name}" from your input.`);
                onOpenChange(false);
              }} />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RecruiterReview({
  markdown, run, disabled,
}: { markdown: string; run: (s: string, u: string) => Promise<string>; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState("");
  const [jd, setJd] = useState("");
  const [showJd, setShowJd] = useState(false);

  const hasJd = jd.trim().length > 20;

  async function go() {
    setBusy(true); setOut("");
    try {
      const system = hasJd
        ? `You are a senior tech recruiter screening this resume AGAINST a specific job description. Give a decisive verdict.
Structure your response EXACTLY as:
**Verdict:** <Strong match / Possible match / Weak match> — one-line reason.
**Match score:** <0-100> / 100
**Matches the JD:** 3-5 bullets of concrete alignment (skills, scope, seniority).
**Gaps vs the JD:** 3-5 bullets of what's missing, weak, or unclear for THIS role.
**What would make me interview them:** 3 concrete edits to the resume to win this JD.
Reference specific lines. Be blunt, no fluff. ${RULES}`
        : `You are a senior tech recruiter doing a 6-second skim of a resume. Give BLUNT, specific feedback in 5-8 short bullets grouped under headers: "First impression", "What's confusing or weak", "What would make me interview them". Reference concrete lines. No fluff. ${RULES}`;

      const user = hasJd
        ? `=== JOB DESCRIPTION ===\n${jd.trim()}\n\n=== RESUME ===\n${markdown}`
        : markdown;

      setOut(await run(system, user));
    } catch (e: any) { toast.error(e?.message || "AI failed"); }
    finally { setBusy(false); }
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Simulates a 6-second recruiter skim. Add a JD to get a targeted match analysis.
      </p>

      <div className="rounded-md border border-border bg-muted/20">
        <button
          type="button"
          onClick={() => setShowJd((v) => !v)}
          className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium hover:bg-muted/40 rounded-md"
        >
          <span className="flex items-center gap-1.5">
            <ClipboardCheck className="size-3.5 text-violet-400" />
            Target job description
            {hasJd && <span className="ml-1 rounded-full bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 text-[10px]">attached</span>}
          </span>
          <span className="text-muted-foreground text-[10px]">{showJd ? "hide" : "optional"}</span>
        </button>
        {showJd && (
          <div className="px-3 pb-3">
            <Textarea
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              rows={5}
              placeholder="Paste the job description here — role, requirements, tech stack, seniority..."
              className="text-xs"
            />
          </div>
        )}
      </div>

      <Button onClick={go} disabled={busy || disabled} className="gap-2">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <ClipboardCheck className="size-4" />}
        {hasJd ? "Run recruiter review vs JD" : "Run 6-second skim"}
      </Button>

      {out && (
        <div className="mt-2 rounded-md border border-border bg-muted/40 p-3 text-sm whitespace-pre-wrap max-h-[50vh] overflow-auto">
          {out}
        </div>
      )}
    </div>
  );
}

function SummaryWriter({
  markdown, run, disabled, onAccept,
}: { markdown: string; run: (s: string, u: string) => Promise<string>; disabled: boolean; onAccept: (s: string) => void }) {
  const [tone, setTone] = useState<Tone>("Concise");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState("");
  async function go() {
    setBusy(true); setOut("");
    try {
      const toneHint =
        tone === "Concise" ? "Under 40 words, sharp, no fluff." :
        tone === "Confident" ? "60-70 words, first-person implied, action-led, confident but not boastful." :
        "60-80 words, executive presence, outcome-focused, references scale and business impact.";
      const res = await run(
        `You are an elite resume writer. Read the resume and write ONLY a 'Professional Summary' paragraph. Tone: ${tone}. ${toneHint} Do not invent metrics. Do not use placeholders like [X]. Do not include a header — just the paragraph. ${RULES}`,
        markdown,
      );
      setOut(res);
    } catch (e: any) { toast.error(e?.message || "AI failed"); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-xs text-muted-foreground">Tone:</span>
        {(["Concise", "Confident", "Executive"] as Tone[]).map((t) => (
          <Button key={t} size="sm" variant={tone === t ? "default" : "outline"} onClick={() => setTone(t)}>{t}</Button>
        ))}
      </div>
      <Button onClick={go} disabled={busy || disabled} className="gap-2">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Wand2 className="size-4" />}
        Generate summary
      </Button>
      {out && (
        <>
          <Textarea value={out} onChange={(e) => setOut(e.target.value)} className="min-h-[120px] text-sm" />
          <div className="flex gap-2">
            <Button onClick={() => onAccept(out)} className="gap-1.5"><Check className="size-3.5" />Apply to resume</Button>
            <Button variant="outline" onClick={go} disabled={busy} className="gap-1.5">
              <RotateCcw className="size-3.5" />Regenerate
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function breakInlineBlocks(input: string): string {
  let s = input;
  // Break before markdown headings / delimiters that got jammed onto another line.
  s = s.replace(/([^\n])\s+(#{1,6}\s)/g, "$1\n\n$2");
  s = s.replace(/([^\n])\s+(---)(\s|$)/g, "$1\n\n$2$3");
  s = s.replace(/(---)\s+([^\n-])/g, "$1\n\n$2");
  // Break before bullet items ("- ") that are jammed at end of a sentence.
  s = s.replace(/([.:;!?)"'`])\s+-\s+/g, "$1\n- ");
  // Break "**Category:** value" skill groups onto their own lines.
  s = s.replace(/\s+(\*\*[^*\n]+:\*\*)/g, "\n\n$1");
  return s;
}

function sanitizeGeneratedResume(raw: string): string {
  let s = raw.replace(/\r\n/g, "\n").trim();
  const fence = s.match(/^```(?:markdown|md)?\s*\n([\s\S]*?)\n```\s*$/i);
  if (fence) s = fence[1].trim();
  s = breakInlineBlocks(s);
  const idx = s.indexOf("---");
  if (idx > 0) s = s.slice(idx);
  if (!s.startsWith("---\n")) {
    s = `---\nname: \ntitle: \nemail: \nphone: \nlocation: \nwebsite: \nlinkedin: \ngithub: \n---\n\n${s}`;
  }

  // Rebuild frontmatter cleanly.
  const lines = s.split("\n");
  const close = lines.findIndex((l, i) => i > 0 && l.trim() === "---");
  let body = s;
  if (close > 0) {
    const fmLines: string[] = [];
    for (let i = 1; i < close; i++) {
      const line = lines[i];
      if (!line.trim()) continue;
      const m = line.match(/^([A-Za-z0-9_-]+)\s*[:=]\s*(.*)$/);
      if (!m) continue;
      const key = m[1].trim();
      let val = m[2].trim().replace(/^["']|["']$/g, "");
      if (/[():]/.test(val) && !/^".*"$/.test(val)) val = `"${val.replace(/"/g, "'")}"`;
      fmLines.push(`${key}: ${val}`);
    }
    body = lines.slice(close + 1).join("\n");
    // Normalize spacing in the body.
    body = normalizeMarkdownSpacing(body);
    s = ["---", ...fmLines, "---", "", body].join("\n");
  } else {
    s = normalizeMarkdownSpacing(s);
  }
  return s.replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

function normalizeMarkdownSpacing(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isHeading = /^#{1,6}\s/.test(line);
    const isBullet = /^\s*[-*+]\s/.test(line);
    const prev = out[out.length - 1] ?? "";
    const prevIsBullet = /^\s*[-*+]\s/.test(prev);

    // Ensure blank line before any heading (except at very start).
    if (isHeading && out.length > 0 && prev.trim() !== "") {
      out.push("");
    }
    // Ensure blank line between a bullet block and the next non-bullet, non-empty line.
    if (!isBullet && !isHeading && prevIsBullet && line.trim() !== "") {
      out.push("");
    }
    out.push(line);
    // Ensure blank line after a heading.
    if (isHeading) {
      const next = lines[i + 1];
      if (next !== undefined && next.trim() !== "") {
        out.push("");
      }
    }
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function FromScratch({
  run, disabled, onAccept,
}: { run: (s: string, u: string) => Promise<string>; disabled: boolean; onAccept: (md: string, name: string) => void }) {
  const [input, setInput] = useState("");
  const [name, setName] = useState("Draft from notes");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState("");
  async function go() {
    if (!input.trim()) { toast.error("Paste some notes, a LinkedIn dump, or a job ad."); return; }
    setBusy(true); setOut("");
    try {
      const res = await run(
        `You are an expert resume writer. From the notes below, produce a COMPLETE Markdown resume that MUST follow this exact syntax so our parser accepts it.

STRICT OUTPUT FORMAT — follow to the letter:
1. First line MUST be exactly: ---
2. Then YAML frontmatter, one "key: value" per line, using ONLY these keys in this order: name, title, email, phone, location, website, linkedin, github. Never invent values — leave the value blank after the colon if unknown. Never add extra keys. Never add comments. Wrap any value containing ( ) or : in double quotes (e.g. phone: "(555) 234-5678").
3. Then a line with exactly: ---
4. Then one blank line.
5. Then sections using "## " headings in this order (omit a section only if the notes have nothing for it): Professional Summary, Technical Skills, Professional Experience, Selected Projects, Education.
6. Under "## Professional Experience", each role uses "### Job Title | Company" on its own line, then an italic date line like "*Month Year – Present*", then 3-5 bullets starting with "- " and a strong verb. Use only metrics present in the notes; never use placeholders like [X], [Y], or [Z].
7. Under "## Technical Skills", use grouped lines like "**Languages:** TypeScript, Go" — one group per line, separated by blank lines.
8. Under "## Selected Projects", each project uses "### Project Name" then 1-3 bullets.
9. Under "## Education", use "**Degree, Field** | School" then an italic date line.
10. Do NOT wrap the output in code fences. Do NOT add any preamble, explanation, or trailing notes. Output ONLY the raw markdown, starting with --- on the very first character.

${RULES}`,
        input,
      );
      setOut(sanitizeGeneratedResume(res));
    } catch (e: any) { toast.error(e?.message || "AI failed"); }
    finally { setBusy(false); }
  }
  return (
    <div className="space-y-3">
      <div>
        <label className="text-xs text-muted-foreground">Your notes / LinkedIn text / target job ad</label>
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} rows={6} placeholder="Paste anything: rough notes, a LinkedIn export, a job description you're targeting..." className="text-sm" />
      </div>
      <Button onClick={go} disabled={busy || disabled} className="gap-2">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <FilePlus2 className="size-4" />}
        Generate first draft
      </Button>
      {out && (
        <>
          <Textarea value={out} onChange={(e) => setOut(e.target.value)} className="min-h-[240px] text-xs font-mono" />
          <div className="flex gap-2 items-center">
            <Input value={name} onChange={(e) => setName(e.target.value)} className="flex-1 h-9" placeholder="Name this resume" />
            <Button onClick={() => onAccept(sanitizeGeneratedResume(out), name)} className="gap-1.5"><Check className="size-3.5" />Create resume</Button>
            <Button variant="outline" onClick={go} disabled={busy} className="gap-1.5"><RotateCcw className="size-3.5" />Retry</Button>
          </div>
        </>
      )}
    </div>
  );
}

function insertSummary(markdown: string, summary: string): string {
  const summaryHeader = /(^|\n)##\s+Summary\s*\n/i;
  if (summaryHeader.test(markdown)) {
    return markdown.replace(
      /(^|\n)(##\s+Summary\s*\n)([\s\S]*?)(?=\n##\s|\n?$)/i,
      (_m, lead, header) => `${lead}${header}\n${summary.trim()}\n`,
    );
  }
  const fm = markdown.match(/^---[\s\S]*?---\n/);
  if (fm) {
    return `${fm[0]}\n## Summary\n\n${summary.trim()}\n\n${markdown.slice(fm[0].length).replace(/^\n+/, "")}`;
  }
  return `## Summary\n\n${summary.trim()}\n\n${markdown}`;
}

// silence unused import warning in some builds
void useMemo;
