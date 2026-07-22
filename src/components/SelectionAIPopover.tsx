/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { useResumeStore } from "@/store/resumeStore";
import { editorService } from "@/lib/editorService";
import { callAI, QUICK_ACTIONS, type QuickAction } from "@/lib/aiClient";
import { Loader2, Sparkles, Check, X, RotateCcw } from "lucide-react";
import { toast } from "sonner";

type Props = {
  editor: any;
  monaco: any;
  containerRef: React.RefObject<HTMLDivElement | null>;
};

export function SelectionAIPopover({ editor, monaco, containerRef }: Props) {
  const provider = useResumeStore((s) => s.selectedProvider);
  const openaiKey = useResumeStore((s) => s.openaiKey);
  const anthropicKey = useResumeStore((s) => s.anthropicKey);
  const geminiKey = useResumeStore((s) => s.geminiKey);
  const customKey = useResumeStore((s) => s.customKey);
  const customBaseUrl = useResumeStore((s) => s.customBaseUrl);
  const customModel = useResumeStore((s) => s.customModel);

  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [selText, setSelText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [proposed, setProposed] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<QuickAction | null>(null);
  const originalRef = useRef<string>("");

  useEffect(() => {
    if (!editor || !monaco) return;

    const update = () => {
      const sel = editor.getSelection();
      const model = editor.getModel();
      if (!sel || !model || sel.isEmpty()) {
        setPos(null);
        setSelText("");
        setProposed(null);
        return;
      }
      const text = model.getValueInRange(sel);
      if (!text.trim() || text.length > 800) {
        setPos(null);
        setSelText("");
        return;
      }
      // Position near end of selection
      const endLine = sel.endLineNumber;
      const endCol = sel.endColumn;
      const visual = editor.getScrolledVisiblePosition({ lineNumber: endLine, column: endCol });
      if (!visual) return;
      const editorDom: HTMLElement = editor.getDomNode();
      const editorRect = editorDom.getBoundingClientRect();
      const containerRect = containerRef.current?.getBoundingClientRect();
      if (!containerRect) return;
      const top = editorRect.top - containerRect.top + visual.top + visual.height + 6;
      const left = Math.max(
        8,
        Math.min(
          editorRect.left - containerRect.left + visual.left,
          containerRect.width - 340,
        ),
      );
      setSelText(text);
      setPos({ top, left });
      setProposed(null);
    };

    const d1 = editor.onDidChangeCursorSelection(update);
    const d2 = editor.onDidScrollChange(update);
    return () => {
      d1.dispose();
      d2.dispose();
    };
  }, [editor, monaco, containerRef]);

  const activeKey =
    provider === "openai"
      ? openaiKey
      : provider === "anthropic"
        ? anthropicKey
        : provider === "gemini"
          ? geminiKey
          : provider === "custom"
            ? customKey
            : "puter";

  async function runAction(action: QuickAction) {
    const text = editorService.getSelectedText();
    if (!text.trim()) return;
    if (provider !== "puter" && !activeKey) {
      toast.error("No API key set. Add one in AI Settings or switch to Puter.js.");
      return;
    }
    originalRef.current = text;
    setBusy(action.id);
    setLastAction(action);
    try {
      const result = await callAI(
        provider,
        activeKey,
        action.system,
        action.user(text),
        customBaseUrl,
        customModel,
      );
      const cleaned = result.replace(/^["']|["']$/g, "").trim();
      setProposed(cleaned);
    } catch (err: any) {
      toast.error(err?.message || "AI request failed");
    } finally {
      setBusy(null);
    }
  }

  function accept() {
    if (!proposed) return;
    editorService.replaceSelection(proposed);
    toast.success(`${lastAction?.label ?? "Applied"} ✓`);
    setProposed(null);
    setPos(null);
  }

  function reject() {
    setProposed(null);
  }

  if (!pos || !selText) return null;

  return (
    <div
      className="absolute z-40 w-[340px] rounded-lg border border-white/10 bg-[#1f1f24] shadow-2xl text-xs text-zinc-200 overflow-hidden"
      style={{ top: pos.top, left: pos.left }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center gap-1.5 px-2.5 py-1.5 border-b border-white/10 bg-[#26262c]">
        <Sparkles className="size-3 text-violet-400" />
        <span className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">
          AI · {provider === "puter" ? "Puter" : provider}
        </span>
        <span className="ml-auto text-[10px] text-zinc-500">{selText.length} chars</span>
      </div>

      {!proposed ? (
        <div className="grid grid-cols-3 gap-1 p-1.5">
          {QUICK_ACTIONS.map((a) => (
            <button
              key={a.id}
              onClick={() => runAction(a)}
              disabled={busy !== null}
              className="flex flex-col items-center gap-0.5 rounded-md px-2 py-2 hover:bg-white/5 disabled:opacity-40 transition"
              title={a.label}
            >
              {busy === a.id ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <span className="text-sm leading-none">{a.icon}</span>
              )}
              <span className="text-[10px] text-zinc-300">{a.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="p-2 space-y-2">
          <div className="text-[10px] uppercase tracking-wide text-zinc-500">
            {lastAction?.label} suggestion
          </div>
          <div className="rounded-md bg-black/30 border border-white/5 p-2 text-[11px] leading-relaxed max-h-40 overflow-auto whitespace-pre-wrap">
            {proposed}
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={accept}
              className="flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-500 px-2 py-1 text-[11px] font-medium text-white"
            >
              <Check className="size-3" /> Accept
            </button>
            <button
              onClick={() => lastAction && runAction(lastAction)}
              disabled={busy !== null}
              className="flex items-center gap-1 rounded-md bg-white/5 hover:bg-white/10 px-2 py-1 text-[11px]"
            >
              {busy ? <Loader2 className="size-3 animate-spin" /> : <RotateCcw className="size-3" />}
              Retry
            </button>
            <button
              onClick={reject}
              className="ml-auto flex items-center gap-1 rounded-md bg-white/5 hover:bg-white/10 px-2 py-1 text-[11px]"
            >
              <X className="size-3" /> Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
