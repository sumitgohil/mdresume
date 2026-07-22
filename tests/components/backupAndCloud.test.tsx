import { beforeEach, describe, expect, it, vi } from "vitest";
import { exportBackup, importBackup } from "../../src/lib/backup";
import { useResumeStore } from "../../src/store/resumeStore";

describe("backup persistence", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2025-01-02T03:04:05Z"));
    localStorage.clear();
    useResumeStore.getState().setOpenAIKey("existing-key");
  });

  it("redacts keys unless the user explicitly includes them", () => {
    const backup = exportBackup({ includeApiKeys: false });
    expect(backup).toMatchObject({ app: "mdresume", version: 1, includedKeys: false, exportedAt: "2025-01-02T03:04:05.000Z" });
    expect((backup.data as { openaiKey: string }).openaiKey).toBe("");
    expect((exportBackup({ includeApiKeys: true }).data as { openaiKey: string }).openaiKey).toBe("existing-key");
  });

  it("rejects malformed backups before changing browser storage", () => {
    const before = localStorage.getItem("resumeos-store-v2");
    expect(() => importBackup('{"app":"other"}', { mergeApiKeys: true })).toThrow(/not an mdresume backup/i);
    expect(localStorage.getItem("resumeos-store-v2")).toBe(before);
  });
});
