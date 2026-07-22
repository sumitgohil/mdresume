import { expect, test as base } from "@playwright/test";

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      localStorage.clear(); sessionStorage.clear();
      Date.now = () => 1_735_689_600_000;
      Math.random = () => 0.123456;
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async () => undefined } });
      (window as Window & { puter?: unknown }).puter = {
        auth: { isSignedIn: async () => false, signIn: async () => undefined, signOut: async () => undefined, getUser: async () => ({ username: "test-user" }) },
        kv: { set: async () => undefined, get: async () => null },
        fs: { mkdir: async () => undefined, write: async () => undefined },
        hosting: { create: async () => ({ subdomain: "test-resume" }) },
      };
    });
    await page.route("https://api.openai.com/**", async (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ choices: [{ message: { content: "Improved, measurable resume bullet." } }] }) }));
    await page.route("https://api.anthropic.com/**", async (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify({ content: [{ text: "Improved, measurable resume bullet." }] }) }));
    await use(page);
  },
});

export { expect };
