import { useEffect } from "react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useResumeStore } from "@/store/resumeStore";
import { editorService } from "@/lib/editorService";
import { RESUME_SNIPPETS } from "@/lib/resumeSnippets";
import { THEMES } from "@/lib/themeRegistry";
import { downloadMarkdown } from "@/lib/markdownFiles";

import { toast } from "sonner";

interface Props {
  onOpenSnippets: () => void;
  onOpenBackup: () => void;
}

export function CommandPalette({ onOpenSnippets, onOpenBackup }: Props) {
  const {
    commandPaletteOpen,
    toggleCommandPalette,
    setViewMode,
    setTheme,
    toggleSettings,
    toggleAIPanel,
    toggleHistory,
    toggleOutline,
    toggleZen,
    newResume,
    saveSnapshot,
    resumes,
    activeId,
    customSnippets,
  } = useResumeStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleCommandPalette();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleCommandPalette]);

  const run = (fn: () => void) => {
    fn();
    toggleCommandPalette(false);
  };

  const insertSnippet = (body: string) => {
    const editor = editorService.getEditor();
    if (!editor) {
      toast.error("Editor not ready");
      return;
    }
    const selection = editor.getSelection();
    editor.executeEdits("snippet", [
      { range: selection, text: body, forceMoveMarkers: true },
    ]);
    editor.focus();
  };

  const doc = resumes[activeId];

  return (
    <CommandDialog open={commandPaletteOpen} onOpenChange={(o) => toggleCommandPalette(o)}>
      <CommandInput placeholder="Type a command or search…" />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        <CommandGroup heading="View">
          <CommandItem onSelect={() => run(() => setViewMode("editor"))}>Editor only</CommandItem>
          <CommandItem onSelect={() => run(() => setViewMode("split"))}>Split view</CommandItem>
          <CommandItem onSelect={() => run(() => setViewMode("preview"))}>Preview only</CommandItem>
          <CommandItem onSelect={() => run(() => toggleOutline())}>Toggle outline sidebar</CommandItem>
          <CommandItem onSelect={() => run(() => toggleZen())}>Toggle Zen mode (⌘.)</CommandItem>
          <CommandItem onSelect={() => run(toggleSettings)}>Toggle Settings panel</CommandItem>
          <CommandItem onSelect={() => run(toggleAIPanel)}>Toggle AI panel</CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Resume">
          <CommandItem onSelect={() => run(newResume)}>New resume</CommandItem>
          <CommandItem
            onSelect={() =>
              run(() => {
                saveSnapshot();
                toast.success("Snapshot saved");
              })
            }
          >
            Save version snapshot
          </CommandItem>
          <CommandItem onSelect={() => run(() => toggleHistory(true))}>Version history…</CommandItem>
          <CommandItem onSelect={() => run(() => onOpenSnippets())}>Snippet manager…</CommandItem>
          <CommandItem onSelect={() => run(() => onOpenBackup())}>Backup & restore…</CommandItem>
          <CommandItem onSelect={() => run(() => downloadMarkdown(doc.markdown, doc.name))}>
            Export Markdown
          </CommandItem>
          <CommandItem onSelect={() => run(() => window.print())}>Export PDF (Save as PDF)</CommandItem>
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Insert snippet">
          {RESUME_SNIPPETS.map((s) => (
            <CommandItem key={s.id} onSelect={() => run(() => insertSnippet(s.body))}>
              {s.trigger} — {s.label}
            </CommandItem>
          ))}
          {customSnippets.map((s) => (
            <CommandItem key={s.id} onSelect={() => run(() => insertSnippet(s.body))}>
              {s.trigger} — {s.label}{" "}
              <span className="ml-1 text-[10px] text-muted-foreground">(custom)</span>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandSeparator />

        <CommandGroup heading="Switch theme">
          {THEMES.map((t) => (
            <CommandItem key={t.id} onSelect={() => run(() => setTheme(t.id))}>
              {t.label}
            </CommandItem>
          ))}
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
