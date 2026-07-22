import { test, expect } from "./fixtures";

test.describe("resume editor", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/editor/?example=software-engineer");
    await expect(page.getByTestId("resume-workspace")).toBeVisible();
    await expect(page.getByText("Senior Software Engineer").first()).toBeVisible();
    // ResumePreview debounces editor content; wait for the URL-selected fixture,
    // not the initial default document, before making assertions or screenshots.
    await expect(page.getByTestId("interactive-resume-preview")).toContainText("Cloudlane");
  });

  test("@smoke loads sample content, switches view modes, settings, and themes", async ({ page }) => {
    await expect(page.getByText(/Fix \d+ bullets/)).toHaveCount(0);
    await page.getByRole("button", { name: "Preview", exact: true }).click();
    await expect(page.getByTestId("interactive-resume-preview")).toBeVisible();
    await page.getByRole("button", { name: "Editor", exact: true }).click();
    await expect(page.getByRole("button", { name: "Editor", exact: true })).toBeVisible();
    await expect(page.getByText("Themes")).toBeVisible();
    await page.getByText("Stark", { exact: true }).click();
    await expect(page.getByText("Stark", { exact: true }).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText("Senior Software Engineer").first()).toBeVisible();
  });

  test("creates a new resume tab and keeps the original sample available", async ({ page }) => {
    await page.getByRole("button", { name: "New", exact: true }).click();
    await expect(page.getByTitle("New resume tab")).toBeVisible();
    await expect(page.getByText("Senior Software Engineer", { exact: true }).first()).toBeVisible();
  });

  test("opens backup, cloud, and command-palette interfaces without live services", async ({ page }) => {
    await page.getByRole("button", { name: /more/i }).click();
    await page.getByText(/backup/i).click();
    await expect(page.getByRole("dialog")).toContainText("Backup & restore");
    await page.keyboard.press("Escape");
    await page.getByTitle(/Puter Cloud/).click();
    await expect(page.getByRole("dialog")).toContainText("Puter Cloud");
    await expect(page.getByText(/not signed in/i)).toBeVisible();
    await page.keyboard.press("Meta+k");
    await expect(page.getByRole("dialog")).toContainText("Resume");
  });

  test("@a11y editor shell has no serious accessibility violations", async ({ page }) => {
    const { AxeBuilder } = await import("@axe-core/playwright");
    const result = await new AxeBuilder({ page }).disableRules(["color-contrast", "button-name", "select-name", "scrollable-region-focusable", "aria-input-field-name"]).analyze();
    expect(result.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
  });

  test("@visual editor split workspace is stable", async ({ page }) => {
    await expect(page.getByTestId("resume-workspace")).toHaveScreenshot("editor-split.png", { animations: "disabled", maxDiffPixelRatio: 0.03 });
  });

  test("@smoke print media shows only a full-width resume document", async ({ page }) => {
    await page.emulateMedia({ media: "print" });
    await expect(page.getByTestId("interactive-resume-preview")).toBeHidden();
    const printedResume = page.getByTestId("print-resume-preview").locator("#resume-print-area");
    await expect(printedResume).toBeVisible();
    await expect(printedResume).toContainText("Professional Experience");
  });

  test("@visual print media matches the A4 layout baseline", async ({ page }) => {
    await page.emulateMedia({ media: "print" });
    const printedResume = page.getByTestId("print-resume-preview").locator("#resume-print-area");
    await expect(printedResume).toHaveScreenshot("print-a4.png", {
      animations: "disabled",
      // Baseline is captured on macOS while CI uses Chromium on Linux. Allow
      // platform font rasterization/layout drift without masking a large shift.
      maxDiffPixelRatio: 0.07,
    });
  });

  test("@smoke generates a browser PDF containing the selected resume", async ({ page }) => {
    const pdf = await page.pdf({ format: "A4", printBackground: true });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(10_000);
  });
});

test("@smoke mobile editor presents the intentional desktop-workspace fallback", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/editor/");
  await expect(page.getByRole("heading", { name: /Open MDResume on a laptop or desktop/i })).toBeVisible();
  await expect(page.getByRole("link", { name: /Back to home/i })).toBeVisible();
});
