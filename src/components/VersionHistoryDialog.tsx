import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useResumeStore, useActiveResume, type ResumeSnapshot } from "@/store/resumeStore";
import { SnapshotDiffDialog } from "@/components/SnapshotDiffDialog";
import { toast } from "sonner";
import { GitCompare, GitBranch } from "lucide-react";

function formatWhen(ts: number) {
  const d = new Date(ts);
  return d.toLocaleString();
}

export function VersionHistoryDialog() {
  const { historyOpen, toggleHistory, restoreSnapshot, saveSnapshot, forkFromSnapshot, activeId } = useResumeStore();
  const doc = useActiveResume();
  const snaps = [...(doc.snapshots || [])].reverse();
  const [diffSnap, setDiffSnap] = useState<ResumeSnapshot | null>(null);

  return (
    <>
      <Dialog open={historyOpen} onOpenChange={(o) => toggleHistory(o)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Version history</DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Last 10 snapshots for "{doc.name}"</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                saveSnapshot();
                toast.success("Snapshot saved");
              }}
            >
              Save snapshot now
            </Button>
          </div>
          <div className="mt-3 max-h-80 overflow-auto rounded border border-border divide-y divide-border">
            {snaps.length === 0 && (
              <div className="p-4 text-sm text-muted-foreground text-center">
                No snapshots yet. Autosave captures a snapshot as you edit.
              </div>
            )}
            {snaps.map((s) => (
              <div key={s.id} className="flex items-center justify-between p-3 gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{s.label}</div>
                  <div className="text-xs text-muted-foreground">{formatWhen(s.createdAt)}</div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDiffSnap(s)}
                    title="View diff vs current"
                    className="gap-1"
                  >
                    <GitCompare className="size-3.5" />
                    Diff
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      const name = prompt("Name for the new branch:", `${doc.name} — branch`);
                      if (!name) return;
                      forkFromSnapshot(activeId, s.id, name);
                      toast.success(`Branched into "${name}"`);
                      toggleHistory(false);
                    }}
                    title="Fork this snapshot into a new resume"
                    className="gap-1"
                  >
                    <GitBranch className="size-3.5" />
                    Branch
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      restoreSnapshot(s.id);
                      toast.success("Restored");
                      toggleHistory(false);
                    }}
                  >
                    Restore
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <SnapshotDiffDialog
        open={!!diffSnap}
        onOpenChange={(o) => !o && setDiffSnap(null)}
        snapshot={diffSnap}
      />
    </>
  );
}
