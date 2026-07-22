import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { downloadBackup, importBackup } from "@/lib/backup";
import { Upload, Download, ShieldAlert } from "lucide-react";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function BackupDialog({ open, onOpenChange }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [includeKeys, setIncludeKeys] = useState(false);
  const [mergeKeys, setMergeKeys] = useState(true);

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      importBackup(text, { mergeApiKeys: mergeKeys });
    } catch (err: any) {
      toast.error(err?.message || "Import failed.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Backup & restore</DialogTitle>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          Everything (all resumes, snapshots, snippets, settings) is stored only in this
          browser. Download a JSON backup to move to another device or keep it safe.
        </p>

        <div className="mt-4 space-y-4">
          <div className="rounded-md border border-border p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Export backup</div>
                <div className="text-[11px] text-muted-foreground">
                  One JSON file with all your data.
                </div>
              </div>
              <Button
                onClick={() => {
                  downloadBackup({ includeApiKeys: includeKeys });
                  toast.success("Backup downloaded");
                }}
                className="gap-2"
              >
                <Download className="size-4" />
                Download
              </Button>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <Switch checked={includeKeys} onCheckedChange={setIncludeKeys} />
              <span>Include AI API keys</span>
              {includeKeys && (
                <span className="ml-1 inline-flex items-center gap-1 text-amber-400">
                  <ShieldAlert className="size-3" /> keys will be in the file in plain text
                </span>
              )}
            </label>
          </div>

          <div className="rounded-md border border-border p-3 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">Import backup</div>
                <div className="text-[11px] text-muted-foreground">
                  Restores from a JSON backup. The app will reload.
                </div>
              </div>
              <Button
                variant="outline"
                onClick={() => fileRef.current?.click()}
                className="gap-2"
              >
                <Upload className="size-4" />
                Choose file…
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => handleImport(e.target.files?.[0])}
              />
            </div>
            <label className="flex items-center gap-2 text-xs">
              <Switch checked={mergeKeys} onCheckedChange={setMergeKeys} />
              <span>Keep my existing API keys if the file has none</span>
            </label>
            <div className="text-[11px] text-amber-400 flex items-center gap-1.5">
              <ShieldAlert className="size-3" />
              Importing replaces all current resumes and settings.
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
