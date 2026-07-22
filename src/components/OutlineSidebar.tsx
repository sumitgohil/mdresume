/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from "react";
import { useResumeStore, useActiveResume } from "@/store/resumeStore";
import { parseOutline, type OutlineSection } from "@/lib/outlineParser";
import { reorderSectionsInMarkdown } from "@/lib/markdownReorder";
import { editorService } from "@/lib/editorService";
import { GripVertical, Eye, EyeOff, ChevronRight, ChevronLeft, ListTree, ArrowUp, ArrowDown } from "lucide-react";
import { cn } from "@/lib/utils";

export function OutlineSidebar() {
  const doc = useActiveResume();
  const { setMarkdown, setHiddenSections, outlineOpen, toggleOutline } = useResumeStore();
  const outline = useMemo(() => parseOutline(doc.markdown), [doc.markdown]);
  const hidden = new Set(doc.hiddenSections || []);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  if (!outlineOpen) {
    return (
      <button
        onClick={() => toggleOutline(true)}
        title="Show outline"
        className="w-8 shrink-0 flex flex-col items-center justify-start pt-3 gap-2 border-r border-border bg-card text-muted-foreground hover:text-foreground"
      >
        <ChevronRight className="size-4" />
        <ListTree className="size-4" />
      </button>
    );
  }

  const jumpTo = (line: number) => {
    const editor = editorService.getEditor();
    if (!editor) return;
    editor.revealLineInCenter(line);
    editor.setPosition({ lineNumber: line, column: 1 });
    editor.focus();
  };

  const toggleHidden = (id: string) => {
    const next = hidden.has(id)
      ? (doc.hiddenSections || []).filter((x) => x !== id)
      : [...(doc.hiddenSections || []), id];
    setHiddenSections(next);
  };

  const onDragStart = (id: string) => setDragId(id);
  const onDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault();
    setOverId(id);
  };
  const onDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setOverId(null);
      return;
    }
    const ids = outline.filter((s) => s.level === 2).map((s) => s.id);
    const from = ids.indexOf(dragId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    const next = [...ids];
    next.splice(from, 1);
    next.splice(to, 0, dragId);
    const newMd = reorderSectionsInMarkdown(doc.markdown, next);
    setMarkdown(newMd);
    setDragId(null);
    setOverId(null);
  };

  const moveByIndex = (id: string, dir: -1 | 1) => {
    const ids = outline.filter((s) => s.level === 2).map((s) => s.id);
    const idx = ids.indexOf(id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= ids.length) return;
    const next = [...ids];
    [next[idx], next[target]] = [next[target], next[idx]];
    setMarkdown(reorderSectionsInMarkdown(doc.markdown, next));
  };

  const h2s = outline.filter((s) => s.level === 2);

  return (
    <aside className="w-56 shrink-0 border-r border-border bg-card flex flex-col overflow-hidden">
      <div className="h-8 border-b border-border flex items-center justify-between px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <ListTree className="size-3.5" /> Outline
        </span>
        <button
          onClick={() => toggleOutline(false)}
          className="hover:text-foreground"
          title="Hide outline"
        >
          <ChevronLeft className="size-3.5" />
        </button>
      </div>
      <div className="flex-1 overflow-auto py-1">
        {h2s.length === 0 && (
          <div className="text-[11px] text-muted-foreground px-3 py-4">
            No sections yet. Add a <code>## Heading</code> to see it here.
          </div>
        )}
        {h2s.map((s, idx) => (
          <SectionRow
            key={s.id}
            section={s}
            isHidden={hidden.has(s.id)}
            isFirst={idx === 0}
            isLast={idx === h2s.length - 1}
            isDragOver={overId === s.id}
            isDragging={dragId === s.id}
            onJump={() => jumpTo(s.line)}
            onToggle={() => toggleHidden(s.id)}
            onMove={(d) => moveByIndex(s.id, d)}
            onDragStart={() => onDragStart(s.id)}
            onDragOver={(e) => onDragOver(e, s.id)}
            onDrop={() => onDrop(s.id)}
            onDragEnd={() => {
              setDragId(null);
              setOverId(null);
            }}
            childrenSections={s.children}
            onJumpChild={jumpTo}
          />
        ))}
      </div>
      <div className="border-t border-border px-3 py-2 text-[10px] text-muted-foreground leading-snug">
        Drag to reorder · toggle{" "}
        <Eye className="inline size-3 -mt-0.5" /> to hide in preview/export.
      </div>
    </aside>
  );
}

function SectionRow(props: {
  section: OutlineSection;
  isHidden: boolean;
  isFirst: boolean;
  isLast: boolean;
  isDragOver: boolean;
  isDragging: boolean;
  onJump: () => void;
  onToggle: () => void;
  onMove: (dir: -1 | 1) => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
  childrenSections: OutlineSection[];
  onJumpChild: (line: number) => void;
}) {
  const {
    section,
    isHidden,
    isFirst,
    isLast,
    isDragOver,
    isDragging,
    onJump,
    onToggle,
    onMove,
    onDragStart,
    onDragOver,
    onDrop,
    onDragEnd,
    childrenSections,
    onJumpChild,
  } = props;

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={cn(
        "group px-1.5 mb-0.5 rounded",
        isDragOver && "bg-indigo-500/10 ring-1 ring-indigo-500/40",
        isDragging && "opacity-40",
      )}
    >
      <div className="flex items-center gap-1 py-0.5">
        <GripVertical className="size-3 text-muted-foreground/40 group-hover:text-muted-foreground cursor-grab shrink-0" />
        <button
          onClick={onJump}
          className={cn(
            "flex-1 text-left text-xs px-1.5 py-1 rounded hover:bg-secondary truncate",
            isHidden && "text-muted-foreground line-through decoration-1",
          )}
          title={section.title}
        >
          {section.title}
        </button>
        <div className="flex items-center opacity-0 group-hover:opacity-100 transition">
          <button
            onClick={() => onMove(-1)}
            disabled={isFirst}
            className="p-0.5 rounded hover:bg-secondary disabled:opacity-30"
            title="Move up"
          >
            <ArrowUp className="size-3" />
          </button>
          <button
            onClick={() => onMove(1)}
            disabled={isLast}
            className="p-0.5 rounded hover:bg-secondary disabled:opacity-30"
            title="Move down"
          >
            <ArrowDown className="size-3" />
          </button>
        </div>
        <button
          onClick={onToggle}
          className={cn(
            "p-0.5 rounded hover:bg-secondary shrink-0",
            isHidden ? "text-amber-400" : "text-muted-foreground",
          )}
          title={isHidden ? "Show in preview/export" : "Hide from preview/export"}
        >
          {isHidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
        </button>
      </div>
      {childrenSections.length > 0 && (
        <div className="ml-5 mb-1 border-l border-border/60 pl-2">
          {childrenSections.map((c) => (
            <button
              key={c.id}
              onClick={() => onJumpChild(c.line)}
              className="block w-full text-left text-[11px] text-muted-foreground hover:text-foreground py-0.5 truncate"
            >
              {c.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
