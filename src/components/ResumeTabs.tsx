import { useResumeStore } from "@/store/resumeStore";
import { cn } from "@/lib/utils";
import { Plus, X, Copy } from "lucide-react";

export function ResumeTabs() {
  const {
    resumes,
    order,
    activeId,
    switchResume,
    deleteResume,
    duplicateResume,
    newResume,
  } = useResumeStore();

  const ids = (order && order.length > 0 ? order : Object.keys(resumes)).filter(
    (id) => resumes[id],
  );

  return (
    <div className="h-9 border-b border-border bg-card flex items-center gap-1 px-2 overflow-x-auto shrink-0">
      {ids.map((id) => {
        const doc = resumes[id];
        const active = id === activeId;
        return (
          <div
            key={id}
            className={cn(
              "group flex items-center gap-1.5 h-7 pl-3 pr-1 rounded-md text-xs cursor-pointer border transition-colors shrink-0",
              active
                ? "bg-background border-border text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground hover:bg-secondary",
            )}
            onClick={() => switchResume(id)}
            title={doc.name}
          >
            <span className="truncate max-w-[160px]">{doc.name || "Untitled"}</span>
            <button
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-secondary"
              onClick={(e) => {
                e.stopPropagation();
                duplicateResume(id);
              }}
              title="Duplicate"
            >
              <Copy className="size-3" />
            </button>
            {ids.length > 1 && (
              <button
                className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-destructive/20 hover:text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`Delete "${doc.name}"?`)) deleteResume(id);
                }}
                title="Close"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
        );
      })}
      <button
        onClick={newResume}
        className="ml-1 h-7 w-7 flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary"
        title="New resume tab"
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  );
}
