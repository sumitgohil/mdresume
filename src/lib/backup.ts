import { useResumeStore } from "@/store/resumeStore";

const STORAGE_KEY = "resumeos-store-v2";
const BACKUP_VERSION = 1;

export interface ResumeBackup {
  app: "mdresume";
  version: number;
  exportedAt: string;
  includedKeys: boolean;
  data: unknown;
}

export function exportBackup(options: { includeApiKeys: boolean }): ResumeBackup {
  const raw = localStorage.getItem(STORAGE_KEY);
  const parsed = raw ? JSON.parse(raw) : { state: useResumeStore.getState() };
  const state = parsed.state ?? parsed;

  const clone: Record<string, unknown> = { ...state };
  if (!options.includeApiKeys) {
    clone.openaiKey = "";
    clone.anthropicKey = "";
    clone.geminiKey = "";
    clone.customKey = "";
  }

  return {
    app: "mdresume",
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    includedKeys: options.includeApiKeys,
    data: clone,
  };
}

export function downloadBackup(options: { includeApiKeys: boolean }) {
  const backup = exportBackup(options);
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const a = document.createElement("a");
  a.href = url;
  a.download = `mdresume-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Restore a backup JSON string. Throws on invalid input.
 * Replaces the entire persisted store and reloads the page so hydration
 * picks up the new state cleanly.
 */
export function importBackup(json: string, options: { mergeApiKeys: boolean }) {
  const backup = JSON.parse(json) as ResumeBackup;
  if (!backup || backup.app !== "mdresume" || !backup.data) {
    throw new Error("This file is not an mdresume backup.");
  }
  const incoming = backup.data as Record<string, unknown>;

  // Preserve existing API keys if the new file didn't include them
  if (options.mergeApiKeys) {
    const current = useResumeStore.getState();
    for (const key of ["openaiKey", "anthropicKey", "geminiKey", "customKey"] as const) {
      if (!incoming[key] && current[key]) incoming[key] = current[key];
    }
  }

  const wrapped = { state: incoming, version: 0 };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(wrapped));
  // Full reload so zustand persist re-hydrates from disk cleanly
  window.location.reload();
}
