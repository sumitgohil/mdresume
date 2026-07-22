import { useState } from "react";
import { Navbar } from "@/components/Navbar";
import { StatusBar } from "@/components/StatusBar";
import { ResumeEditor } from "@/components/ResumeEditor";
import { ResumePreview } from "@/components/ResumePreview";
import { SettingsPanel } from "@/components/SettingsPanel";
import { AIPanel } from "@/components/AIPanel";
import { CommandPalette } from "@/components/CommandPalette";
import { ResumeTabs } from "@/components/ResumeTabs";
import { VersionHistoryDialog } from "@/components/VersionHistoryDialog";
import { OutlineSidebar } from "@/components/OutlineSidebar";
import { PageBreakOverlay } from "@/components/PageBreakOverlay";
import { SnippetManagerDialog } from "@/components/SnippetManagerDialog";
import { BackupDialog } from "@/components/BackupDialog";
import { AIStudioDialog } from "@/components/AIStudioDialog";
import { PuterCloudDialog } from "@/components/PuterCloudDialog";

import { useResumeStore } from "@/store/resumeStore";
import { examples, findTemplate } from "@/data/resume";
import { isResumeTheme } from "@/lib/themeRegistry";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Minimize2 } from "lucide-react";
import confetti from "canvas-confetti";
import { toast } from "sonner";

export function ResumeMarkdownApp() {
  const {
    viewMode,
    settingsOpen,
    aiPanelOpen,
    zenMode,
    toggleZen,
    importMarkdown,
    setTheme,
    saveSnapshot,
    hasExportedPDF,
    setHasExportedPDF,
  } = useResumeStore();
  const [snippetsOpen, setSnippetsOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [aiStudioOpen, setAIStudioOpen] = useState(false);
  const [puterCloudOpen, setPuterCloudOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const exampleId = params.get("example");
    const themeId = params.get("theme");
    const example = examples.find((item) => item.id === exampleId);

    if (example) {
      const template = findTemplate(example.templateId);
      importMarkdown(example.markdown, example.role);
      setTheme(template.themeId);
    }

    if (isResumeTheme(themeId)) {
      setTheme(themeId);
    }
  }, [importMarkdown, setTheme]);

  // Autosave snapshots every 45s (dedup handled in store)
  useEffect(() => {
    const t = setInterval(() => saveSnapshot(), 45_000);
    return () => clearInterval(t);
  }, [saveSnapshot]);

  // Zen mode hotkey: Ctrl/Cmd + .
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ".") {
        e.preventDefault();
        toggleZen();
      }
      if (e.key === "Escape" && useResumeStore.getState().zenMode) {
        toggleZen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [toggleZen]);

  function handlePrint() {
    // Corny first-PDF celebration — fires exactly once per user.
    if (!hasExportedPDF) {
      setHasExportedPDF(true);
      const end = Date.now() + 900;
      const shoot = () => {
        confetti({ particleCount: 60, spread: 70, origin: { y: 0.7 } });
        if (Date.now() < end) requestAnimationFrame(shoot);
      };
      shoot();
      toast.success("🎉 First PDF export — nice.");
    }
    // Delay slightly so the confetti has a frame before the print dialog steals focus.
    setTimeout(() => window.print(), 100);
  }

  return (
    <div data-testid="resume-workspace" className="h-screen w-screen flex flex-col bg-background text-foreground overflow-hidden">
      {!zenMode && (
        <Navbar
          onOpenSnippets={() => setSnippetsOpen(true)}
          onOpenBackup={() => setBackupOpen(true)}
          onOpenAIStudio={() => setAIStudioOpen(true)}
          onOpenPuterCloud={() => setPuterCloudOpen(true)}
          onPrint={handlePrint}
        />
      )}
      {!zenMode && <ResumeTabs />}
      <main className="flex-1 flex overflow-hidden min-h-0">
        {viewMode !== "preview" && <OutlineSidebar />}
        <div className="flex-1 flex overflow-hidden min-w-0">
          {viewMode !== "preview" && (
            <section
              className={cn(
                "flex flex-col overflow-hidden bg-[#1e1e1e] min-w-0",
                viewMode === "split" ? "w-1/2 border-r border-border" : "flex-1",
              )}
            >
              <PaneHeader label="EDITOR.MD" />
              <div className="flex-1 overflow-hidden">
                <ResumeEditor />
              </div>
            </section>
          )}
          {viewMode !== "editor" && (
            <section
              className={cn(
                "flex flex-col overflow-hidden bg-muted/40 min-w-0",
                viewMode === "split" ? "w-1/2" : "flex-1",
              )}
            >
              <PaneHeader label="LIVE PREVIEW" />
              <div className="flex-1 overflow-auto">
                <div data-testid="interactive-resume-preview" className="resume-workspace-preview relative mx-auto my-8 shadow-xl bg-white rounded-sm border border-border w-fit">
                  <ResumePreview />
                  <PageBreakOverlay />
                </div>
              </div>
            </section>
          )}
        </div>
        {settingsOpen && !zenMode && <SettingsPanel />}
        {aiPanelOpen && !zenMode && <AIPanel />}
      </main>
      {/* Keep print rendering out of the interactive pane and its layout wrappers. */}
      <div data-testid="print-resume-preview" className="resume-print-only" aria-hidden="true">
        <ResumePreview />
      </div>
      {!zenMode && <StatusBar />}
      {zenMode && (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => toggleZen(false)}
          className="fixed top-3 right-3 z-50 gap-2 shadow-lg"
          title="Exit Zen mode (⌘.)"
        >
          <Minimize2 className="size-3.5" />
          Exit Zen
        </Button>
      )}
      <CommandPalette
        onOpenSnippets={() => setSnippetsOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
      />
      <VersionHistoryDialog />
      <SnippetManagerDialog open={snippetsOpen} onOpenChange={setSnippetsOpen} />
      <BackupDialog open={backupOpen} onOpenChange={setBackupOpen} />
      <AIStudioDialog open={aiStudioOpen} onOpenChange={setAIStudioOpen} />
      <PuterCloudDialog open={puterCloudOpen} onOpenChange={setPuterCloudOpen} />
      
      <Toaster />
    </div>
  );
}

function PaneHeader({ label }: { label: string }) {
  return (
    <div className="h-8 border-b border-border bg-card flex items-center px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground shrink-0">
      {label}
    </div>
  );
}
