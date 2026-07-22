/* eslint-disable @typescript-eslint/no-explicit-any */
import Editor from "@monaco-editor/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useResumeStore, useActiveResume } from "@/store/resumeStore";
import { editorService } from "@/lib/editorService";
import { RESUME_FRONTMATTER_FIELDS, validateResumeMarkdown } from "@/lib/resumeSchema";
import { RESUME_SNIPPETS } from "@/lib/resumeSnippets";
import { lintBulletText, lintMarkdown } from "@/lib/bulletLinter";
import { BULLET_QUALITY_RULES, QUICK_ACTIONS, callAI } from "@/lib/aiClient";
import { toast } from "sonner";
import { Bold, Italic, List, Link2, Heading2, Code, History, Command as CmdIcon, Sparkles } from "lucide-react";
import { SelectionAIPopover } from "./SelectionAIPopover";

export function ResumeEditor() {
  const doc = useActiveResume();
  const setMarkdown = useResumeStore((s) => s.setMarkdown);
  const setSelectedText = useResumeStore((s) => s.setSelectedText);
  const toggleCommandPalette = useResumeStore((s) => s.toggleCommandPalette);
  const toggleHistory = useResumeStore((s) => s.toggleHistory);
  const customSnippets = useResumeStore((s) => s.customSnippets);
  const [mounted, setMounted] = useState(false);
  const [editorReady, setEditorReady] = useState(0);

  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const validationIssues = useMemo(() => validateResumeMarkdown(doc.markdown), [doc.markdown]);
  const lintIssues = useMemo(() => lintMarkdown(doc.markdown), [doc.markdown]);
  const visibleIssues = validationIssues.filter((issue) => issue.severity !== "info").slice(0, 2);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor?.getModel();
    if (!monaco || !model) return;

    const markers = validationIssues
      .filter((issue) => issue.severity === "error" && issue.line)
      .map((issue) => ({
        severity: monaco.MarkerSeverity.Error,
        message: issue.message,
        startLineNumber: issue.line,
        startColumn: 1,
        endLineNumber: issue.line,
        endColumn: model.getLineMaxColumn(issue.line),
      }));

    monaco.editor.setModelMarkers(model, "resume-schema", markers);
  }, [validationIssues]);

  // Live bullet-quality linter — separate marker owner so it never fights
  // schema validation for the same line.
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor?.getModel();
    if (!monaco || !model) return;
    const markers = lintIssues.map((issue) => ({
      severity: issue.severity === "warn" ? monaco.MarkerSeverity.Warning : monaco.MarkerSeverity.Info,
      message: `Bullet feedback: ${issue.reasons.join(" · ")}`,
      source: "resume-lint",
      startLineNumber: issue.line,
      startColumn: 1,
      endLineNumber: issue.line,
      endColumn: model.getLineMaxColumn(issue.line),
    }));
    monaco.editor.setModelMarkers(model, "resume-lint", markers);
  }, [lintIssues, editorReady]);

  function wrapSelection(before: string, after = before, placeholder = "") {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;
    const sel = editor.getSelection();
    const model = editor.getModel();
    if (!sel || !model) return;
    const selected = model.getValueInRange(sel) || "";

    // Toggle off: if selection is already wrapped, strip the markers.
    if (
      selected.length >= before.length + after.length &&
      selected.startsWith(before) &&
      selected.endsWith(after)
    ) {
      const inner = selected.slice(before.length, selected.length - after.length);
      editor.executeEdits("unwrap", [
        { range: sel, text: inner, forceMoveMarkers: true },
      ]);
      const startOff = model.getOffsetAt({ lineNumber: sel.startLineNumber, column: sel.startColumn });
      const s = model.getPositionAt(startOff);
      const e = model.getPositionAt(startOff + inner.length);
      editor.setSelection(new monaco.Range(s.lineNumber, s.column, e.lineNumber, e.column));
      editor.focus();
      return;
    }

    // Toggle off: if markers surround selection in surrounding text, strip them.
    const startOffset = model.getOffsetAt({ lineNumber: sel.startLineNumber, column: sel.startColumn });
    const endOffset = model.getOffsetAt({ lineNumber: sel.endLineNumber, column: sel.endColumn });
    const full = model.getValue();
    if (
      startOffset >= before.length &&
      full.slice(startOffset - before.length, startOffset) === before &&
      full.slice(endOffset, endOffset + after.length) === after
    ) {
      const startPos = model.getPositionAt(startOffset - before.length);
      const endPos = model.getPositionAt(endOffset + after.length);
      editor.executeEdits("unwrap-around", [
        {
          range: new monaco.Range(startPos.lineNumber, startPos.column, endPos.lineNumber, endPos.column),
          text: selected,
          forceMoveMarkers: true,
        },
      ]);
      const s = model.getPositionAt(startOffset - before.length);
      const e = model.getPositionAt(startOffset - before.length + selected.length);
      editor.setSelection(new monaco.Range(s.lineNumber, s.column, e.lineNumber, e.column));
      editor.focus();
      return;
    }

    if (!selected && !placeholder) {
      // Insert empty markers, place cursor between them.
      editor.executeEdits("wrap-empty", [
        { range: sel, text: `${before}${after}`, forceMoveMarkers: true },
      ]);
      const pos = editor.getPosition();
      if (pos) {
        editor.setPosition({ lineNumber: pos.lineNumber, column: pos.column - after.length });
      }
      editor.focus();
      return;
    }

    const text = selected || placeholder;
    editor.executeEdits("wrap", [
      { range: sel, text: `${before}${text}${after}`, forceMoveMarkers: true },
    ]);
    // Restore selection over the inner text (excluding markers)
    const startOff = model.getOffsetAt({ lineNumber: sel.startLineNumber, column: sel.startColumn });
    const innerStart = model.getPositionAt(startOff + before.length);
    const innerEnd = model.getPositionAt(startOff + before.length + text.length);
    editor.setSelection(new monaco.Range(
      innerStart.lineNumber, innerStart.column,
      innerEnd.lineNumber, innerEnd.column,
    ));
    editor.focus();
  }

  function insertAtLineStart(prefix: string) {
    const editor = editorRef.current;
    if (!editor) return;
    const sel = editor.getSelection();
    const line = sel.startLineNumber;
    const model = editor.getModel();
    const lineContent = model.getLineContent(line);
    editor.executeEdits("prefix", [
      {
        range: {
          startLineNumber: line,
          startColumn: 1,
          endLineNumber: line,
          endColumn: lineContent.length + 1,
        },
        text: `${prefix}${lineContent}`,
        forceMoveMarkers: true,
      },
    ]);
    editor.focus();
  }

  function handleEditorDidMount(editor: any, monaco: any) {
    editorRef.current = editor;
    monacoRef.current = monaco;
    editorService.setEditor(editor);
    setEditorReady((n) => n + 1);

    const selection = editor.getSelection();
    if (selection) {
      setSelectedText(editor.getModel()?.getValueInRange(selection) || "");
    }

    editor.onDidChangeCursorSelection((e: any) => {
      const text = editor.getModel()?.getValueInRange(e.selection) || "";
      setSelectedText(text);
    });

    // Keyboard shortcuts
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyB, () => wrapSelection("**"));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyI, () => wrapSelection("*"));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyK, () => {
      // let global palette hook handle it
      toggleCommandPalette(true);
    });
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyK,
      () => {
        const url = prompt("Link URL:");
        if (url) wrapSelection("[", `](${url})`, "link text");
      },
    );
    editor.addCommand(
      monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Digit8,
      () => insertAtLineStart("- "),
    );

    // Slash-menu snippets via completion provider
    monaco.languages.registerCompletionItemProvider("markdown", {
      triggerCharacters: ["/"],
      provideCompletionItems: (model: any, position: any) => {
        const line = model.getLineContent(position.lineNumber);
        const beforeCursor = line.slice(0, position.column - 1);
        const match = beforeCursor.match(/\/([a-zA-Z]*)$/);
        if (!match) return { suggestions: [] };
        const startCol = position.column - match[0].length;
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: startCol,
          endColumn: position.column,
        };
        return {
          suggestions: [...RESUME_SNIPPETS, ...customSnippets].map((snip) => ({
            label: snip.trigger,
            kind: monaco.languages.CompletionItemKind.Snippet,
            detail: snip.label,
            documentation: snip.description,
            insertText: snip.body,
            range,
          })),
        };

      },
    });

    // Register a command Monaco can invoke from a code action / lightbulb.
    const fixBulletCommandId = editor.addCommand(
      0,
      async (_ctx: any, args: { line: number; actionId: string }) => {
        await runBulletQuickFix(args.line, args.actionId);
      },
    );

    // Quick-fix (lightbulb) code actions for bullet lint markers.
    monaco.languages.registerCodeActionProvider("markdown", {
      provideCodeActions: (model: any, _range: any, context: any) => {
        const marks = (context.markers || []).filter(
          (m: any) => m.owner === "resume-lint" || m.source === "resume-lint",
        );
        if (!marks.length) return { actions: [], dispose: () => {} };
        const actions: any[] = [];
        for (const mk of marks) {
          for (const qa of QUICK_ACTIONS) {
            actions.push({
              title: `${qa.icon} ${qa.label} bullet (AI)`,
              kind: "quickfix",
              diagnostics: [mk],
              isPreferred: qa.id === "rewrite",
              command: {
                id: fixBulletCommandId!,
                title: qa.label,
                arguments: [{ line: mk.startLineNumber, actionId: qa.id }],
              },
            });
          }
        }
        return { actions, dispose: () => {} };
      },
    });
  }

  async function runBulletQuickFix(line: number, actionId: string) {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor?.getModel();
    if (!editor || !monaco || !model) return;
    const action = QUICK_ACTIONS.find((q) => q.id === actionId) ?? QUICK_ACTIONS[0];
    const raw = model.getLineContent(line);
    const m = raw.match(/^(\s*[-*]\s+)(.*)$/);
    if (!m) return;
    const prefix = m[1];
    const body = m[2];
    const s = useResumeStore.getState();
    const keyMap = {
      openai: s.openaiKey,
      anthropic: s.anthropicKey,
      gemini: s.geminiKey,
      custom: s.customKey,
      puter: "",
    } as const;
    const key = keyMap[s.selectedProvider];
    const t = toast.loading(`AI: ${action.label}...`);
    try {
      const rewritten = await callAI(
        s.selectedProvider,
        key,
        action.system,
        action.user(body),
        s.customBaseUrl,
        s.customModel,
      );
      const clean = await polishBulletRewrite({
        provider: s.selectedProvider,
        apiKey: key,
        original: body,
        firstRewrite: rewritten,
        customBaseUrl: s.customBaseUrl,
        customModel: s.customModel,
      });
      editor.executeEdits("bullet-fix", [
        {
          range: new monaco.Range(line, 1, line, model.getLineMaxColumn(line)),
          text: `${prefix}${clean}`,
          forceMoveMarkers: true,
        },
      ]);
      toast.success("Bullet improved", { id: t });
    } catch (err: any) {
      toast.error(err?.message ?? "AI request failed", { id: t });
    }
  }

  async function fixAllBullets() {
    const issues = lintIssues.slice();
    if (!issues.length) {
      toast.info("No bullet issues to fix");
      return;
    }
    const t = toast.loading(`Fixing ${issues.length} bullet${issues.length === 1 ? "" : "s"}...`);
    let ok = 0;
    for (const issue of issues) {
      try {
        await runBulletQuickFix(issue.line, "rewrite");
        ok++;
      } catch {
        // continue on failure
      }
    }
    toast.success(`Fixed ${ok}/${issues.length} bullets`, { id: t });
  }

  return (
    <div className="h-full flex flex-col bg-[#1e1e1e]">
      <div className="flex items-center gap-1 border-b border-white/10 bg-[#252526] px-2 py-1">
        <ToolbarButton onClick={() => wrapSelection("**")} title="Bold (⌘B)">
          <Bold className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton onClick={() => wrapSelection("*")} title="Italic (⌘I)">
          <Italic className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton onClick={() => insertAtLineStart("## ")} title="Heading">
          <Heading2 className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton onClick={() => insertAtLineStart("- ")} title="Bullet (⌘⇧8)">
          <List className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton onClick={() => wrapSelection("`")} title="Inline code">
          <Code className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => {
            const url = prompt("Link URL:");
            if (url) wrapSelection("[", `](${url})`, "link text");
          }}
          title="Link (⌘⇧K)"
        >
          <Link2 className="size-3.5" />
        </ToolbarButton>
        <div className="flex-1" />
        {lintIssues.length > 0 && (
          <button
            type="button"
            onClick={fixAllBullets}
            title="Rewrite all flagged bullets with AI"
            className="flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-colors"
          >
            <Sparkles className="size-3" />
            Fix {lintIssues.length} bullet{lintIssues.length === 1 ? "" : "s"}
          </button>
        )}
        <ToolbarButton onClick={() => toggleHistory(true)} title="Version history">
          <History className="size-3.5" />
        </ToolbarButton>
        <ToolbarButton onClick={() => toggleCommandPalette(true)} title="Command palette (⌘K)">
          <CmdIcon className="size-3.5" />
        </ToolbarButton>
      </div>
      <div className="border-b border-white/10 bg-[#252526] px-3 py-2 text-[11px] leading-relaxed text-zinc-300">
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          <span className="font-semibold text-zinc-100">Schema:</span>
          <span>Fields: {RESUME_FRONTMATTER_FIELDS.join(", ")}.</span>
          <span>Type <kbd className="px-1 rounded bg-black/40">/</kbd> for snippets, <kbd className="px-1 rounded bg-black/40">⌘K</kbd> for commands.</span>
        </div>
        {visibleIssues.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
            {visibleIssues.map((issue) => (
              <span
                key={issue.id}
                className={issue.severity === "error" ? "text-red-300" : "text-amber-300"}
              >
                {issue.message}
              </span>
            ))}
          </div>
        )}
      </div>
      <div ref={containerRef} className="min-h-0 flex-1 relative">
        {mounted ? (
          <Editor
            height="100%"
            defaultLanguage="markdown"
            value={doc.markdown}
            onChange={(v) => setMarkdown(v ?? "")}
            onMount={handleEditorDidMount}
            theme="vs-dark"
            options={{
              fontFamily: "JetBrains Mono, ui-monospace, monospace",
              fontSize: 13,
              minimap: { enabled: false },
              wordWrap: "on",
              lineNumbers: "on",
              scrollBeyondLastLine: false,
              padding: { top: 16, bottom: 16 },
              renderLineHighlight: "line",
              quickSuggestions: { other: true, comments: false, strings: true },
            }}
          />
        ) : (
          <div className="h-full bg-[#1e1e1e] p-4 font-mono text-xs text-zinc-500">
            Loading editor...
          </div>
        )}
        {editorReady > 0 && editorRef.current && monacoRef.current && (
          <SelectionAIPopover
            editor={editorRef.current}
            monaco={monacoRef.current}
            containerRef={containerRef}
          />
        )}
      </div>
    </div>
  );
}

async function polishBulletRewrite({
  provider,
  apiKey,
  original,
  firstRewrite,
  customBaseUrl,
  customModel,
}: {
  provider: Parameters<typeof callAI>[0];
  apiKey: string;
  original: string;
  firstRewrite: string;
  customBaseUrl?: string;
  customModel?: string;
}) {
  const firstClean = cleanBulletRewrite(firstRewrite);
  const firstIssue = lintBulletText(firstClean);
  if (!firstIssue) return firstClean;

  const retry = await callAI(
    provider,
    apiKey,
    `You are a strict resume bullet editor. The previous rewrite still failed these checks: ${firstIssue.reasons.join("; ")}. Fix ONLY those issues while preserving truthful content from the original. ${BULLET_QUALITY_RULES}`,
    `Original bullet:\n${original}\n\nFailed rewrite:\n${firstClean}\n\nReturn one corrected bullet that passes all checks.`,
    customBaseUrl,
    customModel,
  );

  const retryClean = cleanBulletRewrite(retry);
  return lintBulletText(retryClean) ? firstClean : retryClean;
}

function cleanBulletRewrite(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```[a-z]*|```/gi, ""))
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*]\s+/, "").trim())
    .find(Boolean)?.replace(/^['"]|['"]$/g, "").trim() ?? "";
}

function ToolbarButton({
  onClick,
  title,
  children,
}: {
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="p-1.5 rounded text-zinc-300 hover:bg-white/10 hover:text-white transition-colors"
    >
      {children}
    </button>
  );
}
