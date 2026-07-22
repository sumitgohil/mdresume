import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useResumeStore } from "@/store/resumeStore";
import { RESUME_SNIPPETS } from "@/lib/resumeSnippets";
import { Plus, Trash2, Save } from "lucide-react";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SnippetManagerDialog({ open, onOpenChange }: Props) {
  const { customSnippets, addSnippet, updateSnippet, deleteSnippet } = useResumeStore();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [trigger, setTrigger] = useState("");
  const [label, setLabel] = useState("");
  const [body, setBody] = useState("");

  const beginNew = () => {
    setEditingId("__new__");
    setTrigger("/");
    setLabel("");
    setBody("");
  };

  const beginEdit = (id: string) => {
    const snip = customSnippets.find((s) => s.id === id);
    if (!snip) return;
    setEditingId(id);
    setTrigger(snip.trigger);
    setLabel(snip.label);
    setBody(snip.body);
  };

  const commit = () => {
    const cleanTrigger = trigger.trim().startsWith("/")
      ? trigger.trim()
      : `/${trigger.trim()}`;
    if (cleanTrigger.length < 2) {
      toast.error("Trigger must be at least one character after /");
      return;
    }
    if (!label.trim() || !body.trim()) {
      toast.error("Label and body are required.");
      return;
    }
    if (editingId === "__new__") {
      addSnippet({
        id: Math.random().toString(36).slice(2, 10),
        trigger: cleanTrigger,
        label: label.trim(),
        description: "Custom snippet",
        body,
      });
      toast.success("Snippet added");
    } else if (editingId) {
      updateSnippet(editingId, {
        trigger: cleanTrigger,
        label: label.trim(),
        body,
      });
      toast.success("Snippet updated");
    }
    setEditingId(null);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Snippet manager</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-[220px_1fr] gap-3 min-h-[420px]">
          <aside className="border-r border-border pr-2 flex flex-col">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
              Built-in
            </div>
            {RESUME_SNIPPETS.map((s) => (
              <div
                key={s.id}
                className="text-xs px-2 py-1 rounded text-muted-foreground"
                title={s.description}
              >
                {s.trigger}
              </div>
            ))}
            <div className="mt-4 flex items-center justify-between mb-2">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Custom
              </div>
              <Button size="sm" variant="ghost" onClick={beginNew} className="h-6 px-1.5">
                <Plus className="size-3.5" />
              </Button>
            </div>
            {customSnippets.length === 0 && (
              <div className="text-[11px] text-muted-foreground italic px-2">
                No custom snippets yet.
              </div>
            )}
            {customSnippets.map((s) => (
              <div key={s.id} className="flex items-center gap-1 group">
                <button
                  onClick={() => beginEdit(s.id)}
                  className="flex-1 text-left text-xs px-2 py-1 rounded hover:bg-secondary truncate"
                >
                  {s.trigger}
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Delete ${s.trigger}?`)) {
                      deleteSnippet(s.id);
                      if (editingId === s.id) setEditingId(null);
                    }
                  }}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/20 text-destructive"
                >
                  <Trash2 className="size-3" />
                </button>
              </div>
            ))}
          </aside>

          <div className="flex flex-col gap-2">
            {editingId ? (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Trigger
                    </label>
                    <Input
                      value={trigger}
                      onChange={(e) => setTrigger(e.target.value)}
                      placeholder="/mysnippet"
                      className="h-8 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Label
                    </label>
                    <Input
                      value={label}
                      onChange={(e) => setLabel(e.target.value)}
                      placeholder="Short name"
                      className="h-8 text-sm"
                    />
                  </div>
                </div>
                <div className="flex-1 flex flex-col">
                  <label className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                    Body (Markdown)
                  </label>
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    className="flex-1 bg-[#0d0d12] border border-border rounded-md p-3 text-xs font-mono min-h-[240px] resize-none focus:outline-none focus:ring-1 focus:ring-ring"
                    placeholder={"**Job Title** | Company\n*Dates*\n\n- Bullet"}
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="ghost" onClick={() => setEditingId(null)}>
                    Cancel
                  </Button>
                  <Button onClick={commit} className="gap-2">
                    <Save className="size-3.5" /> Save
                  </Button>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground text-center">
                Select a custom snippet on the left, or click{" "}
                <Plus className="inline size-3 mx-1" /> to create one.
                <br />
                Your snippets appear in the <code>/</code> menu and command palette.
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
