import { useMemo, useState } from "react";
import { diffLines } from "diff";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useActiveResume } from "@/store/resumeStore";
import type { ResumeSnapshot } from "@/store/resumeStore";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapshot: ResumeSnapshot | null;
}

export function SnapshotDiffDialog({ open, onOpenChange, snapshot }: Props) {
  const doc = useActiveResume();
  const [side, setSide] = useState<"unified" | "split">("unified");

  const chunks = useMemo(() => {
    if (!snapshot) return [];
    return diffLines(snapshot.markdown, doc.markdown);
  }, [snapshot, doc.markdown]);

  const added = chunks.filter((c) => c.added).reduce((n, c) => n + (c.count || 0), 0);
  const removed = chunks.filter((c) => c.removed).reduce((n, c) => n + (c.count || 0), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            Diff — snapshot vs. current
            {snapshot && (
              <span className="ml-2 text-xs text-muted-foreground font-normal">
                {new Date(snapshot.createdAt).toLocaleString()}
              </span>
            )}
          </DialogTitle>
        </DialogHeader>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex gap-3">
            <span className="text-emerald-400">+{added} added</span>
            <span className="text-red-400">−{removed} removed</span>
          </div>
          <div className="flex items-center gap-1 rounded-md bg-secondary p-0.5">
            {(["unified", "split"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setSide(mode)}
                className={cn(
                  "px-2 py-1 rounded text-[11px] font-medium",
                  side === mode ? "bg-background text-foreground" : "text-muted-foreground",
                )}
              >
                {mode === "unified" ? "Unified" : "Side by side"}
              </button>
            ))}
          </div>
        </div>

        {side === "unified" ? (
          <pre className="mt-3 max-h-[60vh] overflow-auto rounded-md border border-border bg-[#0d0d12] p-3 text-[11px] font-mono leading-relaxed">
            {chunks.map((c, i) => (
              <span
                key={i}
                className={cn(
                  "block whitespace-pre-wrap",
                  c.added && "bg-emerald-500/15 text-emerald-200",
                  c.removed && "bg-red-500/15 text-red-200 line-through decoration-1",
                )}
              >
                {(c.added ? "+ " : c.removed ? "− " : "  ") + c.value.replace(/\n$/, "")}
              </span>
            ))}
          </pre>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2 max-h-[60vh]">
            <SideColumn label="Snapshot" tone="removed" chunks={chunks} />
            <SideColumn label="Current" tone="added" chunks={chunks} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SideColumn({
  label,
  tone,
  chunks,
}: {
  label: string;
  tone: "added" | "removed";
  chunks: ReturnType<typeof diffLines>;
}) {
  const isCurrent = tone === "added";
  return (
    <div className="flex flex-col overflow-hidden">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground pb-1">
        {label}
      </div>
      <pre className="flex-1 overflow-auto rounded-md border border-border bg-[#0d0d12] p-3 text-[11px] font-mono leading-relaxed">
        {chunks.map((c, i) => {
          // On snapshot column: show unchanged + removed. On current: show unchanged + added.
          if (isCurrent && c.removed) return null;
          if (!isCurrent && c.added) return null;
          return (
            <span
              key={i}
              className={cn(
                "block whitespace-pre-wrap",
                c.added && "bg-emerald-500/15 text-emerald-200",
                c.removed && "bg-red-500/15 text-red-200",
              )}
            >
              {c.value.replace(/\n$/, "")}
            </span>
          );
        })}
      </pre>
    </div>
  );
}
