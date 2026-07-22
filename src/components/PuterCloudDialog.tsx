/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useActiveResume, useResumeStore } from "@/store/resumeStore";
import {
  loadPuter,
  publishResumeJson,
  puterCurrentUser,
  puterSignIn,
  puterSignOut,
  pushSync,
  pullSync,
  type SharedResumePayload,
} from "@/lib/puterCloud";
import { exportBackup, importBackup } from "@/lib/backup";
import { toast } from "sonner";
import { Cloud, CloudDownload, CloudUpload, ExternalLink, Loader2, LogIn, LogOut, Share2 } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}


export function PuterCloudDialog({ open, onOpenChange }: Props) {
  const doc = useActiveResume();
  const puterUsername = useResumeStore((s) => s.puterUsername);
  const setPuterUsername = useResumeStore((s) => s.setPuterUsername);
  const lastCloudSyncAt = useResumeStore((s) => s.lastCloudSyncAt);
  const setLastCloudSyncAt = useResumeStore((s) => s.setLastCloudSyncAt);
  const [busy, setBusy] = useState<null | "signin" | "signout" | "share" | "push" | "pull">(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    (async () => {
      try {
        await loadPuter();
        const u = await puterCurrentUser();
        setPuterUsername(u?.username ?? null);
      } catch {
        // ignore
      }
    })();
  }, [open, setPuterUsername]);

  async function handleSignIn() {
    setBusy("signin");
    try {
      const u = await puterSignIn();
      setPuterUsername(u.username);
      toast.success(`Signed in as ${u.username}`);
    } catch (e: any) {
      toast.error(e?.message || "Sign-in failed");
    } finally {
      setBusy(null);
    }
  }

  async function handleSignOut() {
    setBusy("signout");
    await puterSignOut();
    setPuterUsername(null);
    toast.success("Signed out of Puter");
    setBusy(null);
  }

  async function handleShare() {
    setBusy("share");
    try {
      const payload: SharedResumePayload = {
        version: 1,
        name: doc.name,
        markdown: doc.markdown,
        theme: doc.theme,
        settings: doc.settings,
        hiddenSections: doc.hiddenSections,
        createdAt: Date.now(),
      };
      const url = await publishResumeJson(payload, doc.name, window.location.origin);
      setShareUrl(url);
      await navigator.clipboard?.writeText(url).catch(() => {});
      toast.success("Share link ready — copied to clipboard.");
    } catch (e: any) {
      toast.error(e?.message || "Could not publish share link");
    } finally {
      setBusy(null);
    }
  }


  async function handlePush() {
    setBusy("push");
    try {
      const payload = exportBackup({ includeApiKeys: false });
      await pushSync(payload);
      setLastCloudSyncAt(Date.now());
      toast.success("Backed up to Puter cloud.");
    } catch (e: any) {
      toast.error(e?.message || "Cloud push failed");
    } finally {
      setBusy(null);
    }
  }

  async function handlePull() {
    setBusy("pull");
    try {
      const remote = await pullSync();
      if (!remote) {
        toast.info("No cloud backup found yet — push first.");
        return;
      }
      if (!confirm("Overwrite local resumes with cloud copy? Local changes will be lost.")) return;
      importBackup(JSON.stringify(remote.state), { mergeApiKeys: true });
      setLastCloudSyncAt(remote.updatedAt);
      toast.success("Restored from Puter cloud.");
    } catch (e: any) {
      toast.error(e?.message || "Cloud pull failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Cloud className="size-4 text-sky-400" /> Puter Cloud
          </DialogTitle>
          <DialogDescription>
            Free, keyless sync and public share links powered by Puter.js.
            Nothing runs on our servers — your data lives in your Puter account.
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-md border border-border p-3 flex items-center justify-between">
          <div className="text-sm">
            {puterUsername ? (
              <>Signed in as <span className="font-semibold">{puterUsername}</span></>
            ) : (
              <span className="text-muted-foreground">Not signed in to Puter</span>
            )}
          </div>
          {puterUsername ? (
            <Button size="sm" variant="ghost" onClick={handleSignOut} disabled={!!busy}>
              {busy === "signout" ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
            </Button>
          ) : (
            <Button size="sm" onClick={handleSignIn} disabled={!!busy} className="gap-1">
              {busy === "signin" ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
              Sign in
            </Button>
          )}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Share public link</div>
          <p className="text-xs text-muted-foreground">
            Publishes a read-only HTML snapshot of "{doc.name}" to your Puter hosting subdomain.
          </p>
          <Button onClick={handleShare} disabled={!!busy} className="w-full gap-2">
            {busy === "share" ? <Loader2 className="size-4 animate-spin" /> : <Share2 className="size-4" />}
            Publish share link
          </Button>
          {shareUrl && (
            <div className="flex items-center gap-1.5">
              <Input readOnly value={shareUrl} className="h-8 text-xs" />
              <Button size="sm" variant="outline" asChild>
                <a href={shareUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Multi-device sync</div>
            {lastCloudSyncAt && (
              <span className="text-[10px] text-muted-foreground">
                last sync {new Date(lastCloudSyncAt).toLocaleString()}
              </span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={handlePush} disabled={!!busy} className="gap-2">
              {busy === "push" ? <Loader2 className="size-4 animate-spin" /> : <CloudUpload className="size-4" />}
              Push to cloud
            </Button>
            <Button variant="outline" onClick={handlePull} disabled={!!busy} className="gap-2">
              {busy === "pull" ? <Loader2 className="size-4 animate-spin" /> : <CloudDownload className="size-4" />}
              Pull from cloud
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
