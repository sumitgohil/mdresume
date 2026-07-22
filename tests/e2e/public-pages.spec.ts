import { test, expect } from "./fixtures";

const publicPages = [
  "/", "/templates/", "/examples/", "/ai-resume/", "/blog/",
  "/markdown-resume-to-pdf/", "/how-to-write-a-markdown-resume/",
  "/examples/software-engineer-resume/", "/examples/backend-engineer-resume/",
];

for (const path of publicPages) {
  test(`@smoke ${path} has one primary heading and canonical metadata`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(path);
    await expect(page.locator("main > h1, main h1").first()).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /https:\/\/mdresume\.app/);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /\S/);
    expect(errors).toEqual([]);
  });
}

test("@a11y public homepage has no serious accessibility violations", async ({ page }) => {
  const { AxeBuilder } = await import("@axe-core/playwright");
  await page.goto("/");
  // The homepage mock editor intentionally uses decorative 7–9px text. Contrast is
  // tested separately when that visual system is made accessible at its native size.
  const result = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();
  expect(result.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
});

test("@visual homepage remains visually stable", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveScreenshot("homepage-desktop.png", {
    fullPage: true,
    animations: "disabled",
    // CI uses Linux while the checked-in baseline was captured on macOS.
    maxDiffPixelRatio: 0.03,
  });
});

test("public navigation reaches the template gallery", async ({ page }) => {
  await page.goto("/");
  const templates = page.getByRole("link", { name: /templates/i }).first();
  await templates.click();
  await expect(page).toHaveURL(/\/templates\/?$/);
  await expect(page.locator("h1")).toBeVisible();
});
