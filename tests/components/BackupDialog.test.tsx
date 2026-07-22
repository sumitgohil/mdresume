import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const { downloadBackup, importBackup } = vi.hoisted(() => ({ downloadBackup: vi.fn(), importBackup: vi.fn() }));
vi.mock("../../src/lib/backup", () => ({ downloadBackup, importBackup }));
import { BackupDialog } from "../../src/components/BackupDialog";

describe("BackupDialog", () => {
  it("exports without keys by default and forwards selected imports", async () => {
    const user = userEvent.setup();
    render(<BackupDialog open onOpenChange={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: /download/i }));
    expect(downloadBackup).toHaveBeenCalledWith({ includeApiKeys: false });
    const file = new File(['{"app":"mdresume","data":{}}'], "backup.json", { type: "application/json" });
    await user.upload(document.querySelector('input[type="file"]')!, file);
    expect(importBackup).toHaveBeenCalledWith(await file.text(), { mergeApiKeys: true });
  });
});
