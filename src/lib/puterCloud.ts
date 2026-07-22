/* eslint-disable @typescript-eslint/no-explicit-any */
// Thin wrapper around Puter.js for cloud sync + share links.

let puterPromise: Promise<any> | null = null;

export function loadPuter(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("Browser required"));
  if ((window as any).puter) return Promise.resolve((window as any).puter);
  if (puterPromise) return puterPromise;
  puterPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-puter-js]');
    const onReady = () => {
      const p = (window as any).puter;
      if (p) resolve(p);
      else reject(new Error("Puter.js loaded but window.puter is missing"));
    };
    if (existing) {
      existing.addEventListener("load", onReady, { once: true });
      existing.addEventListener("error", () => reject(new Error("Puter load failed")), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.src = "https://js.puter.com/v2/";
    s.async = true;
    s.dataset.puterJs = "true";
    s.onload = onReady;
    s.onerror = () => {
      puterPromise = null;
      reject(new Error("Puter load failed"));
    };
    document.head.appendChild(s);
  });
  return puterPromise;
}

export async function puterSignIn(): Promise<{ username: string }> {
  const puter = await loadPuter();
  if (!(await puter.auth.isSignedIn())) {
    await puter.auth.signIn();
  }
  const user = await puter.auth.getUser();
  return { username: user?.username ?? "user" };
}

export async function puterSignOut(): Promise<void> {
  const puter = await loadPuter();
  try {
    await puter.auth.signOut();
  } catch {
    // noop
  }
}

export async function puterCurrentUser(): Promise<{ username: string } | null> {
  try {
    const puter = await loadPuter();
    if (!(await puter.auth.isSignedIn())) return null;
    const user = await puter.auth.getUser();
    return { username: user?.username ?? "user" };
  } catch {
    return null;
  }
}

const SYNC_KEY = "resumeos:sync:v1";

export async function pushSync(state: unknown): Promise<void> {
  const puter = await loadPuter();
  await puterSignIn();
  const payload = JSON.stringify({ state, updatedAt: Date.now() });
  await puter.kv.set(SYNC_KEY, payload);
}

export async function pullSync(): Promise<{ state: unknown; updatedAt: number } | null> {
  const puter = await loadPuter();
  await puterSignIn();
  const raw = await puter.kv.get(SYNC_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(String(raw));
  } catch {
    return null;
  }
}

export interface SharedResumePayload {
  version: 1;
  name: string;
  markdown: string;
  theme: string;
  settings: unknown;
  hiddenSections?: string[];
  createdAt: number;
}

/**
 * Publish a resume as JSON to Puter hosting. The subdomain root serves an
 * index.html that redirects into the app's /share viewer, which then fetches
 * resume.json alongside it. Returns the short public URL.
 */
export async function publishResumeJson(
  payload: SharedResumePayload,
  slug: string,
  viewerOrigin: string,
): Promise<string> {
  const puter = await loadPuter();
  await puterSignIn();

  const safeSlug = slug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24) || "resume";
  const uniq = `${safeSlug}-${Math.random().toString(36).slice(2, 8)}`;
  // Use a home-relative path (no leading slash) so files land under the
  // signed-in user's directory. Absolute "/resume-shares" points at the
  // root filesystem which the user can't write to → "subject does not exist".
  const dir = `resume-shares/${uniq}`;

  try {
    await puter.fs.mkdir(dir, { createMissingParents: true });
  } catch {
    // may already exist
  }
  // Write files first so hosting.create has a real directory to point at.
  await puter.fs.write(`${dir}/resume.json`, JSON.stringify(payload), { overwrite: true });

  // hosting.create expects a home-relative path (matching how we created the
  // directory via puter.fs.mkdir). Passing an absolute "/username/..." path
  // triggers "root_dir_id does not exist" on some Puter accounts.
  const site = await puter.hosting.create(uniq, dir);
  const subdomain = site?.subdomain || uniq;
  const puterUrl = `https://${subdomain}.puter.site`;
  const jsonUrl = `${puterUrl}/resume.json`;
  // Short, on-brand viewer link. Uses a hash param so the static /share page
  // can resolve the subdomain client-side without any hosting rewrites.
  const shortUrl = `${viewerOrigin}/share#s=${subdomain}`;

  const redirectHtml = `<!doctype html><html lang="en"><head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(payload.name)} · Resume</title>
<meta http-equiv="refresh" content="0; url=${escapeAttr(shortUrl)}" />
<link rel="canonical" href="${escapeAttr(shortUrl)}" />
<style>body{font-family:system-ui;background:#0f1216;color:#eef;display:grid;place-items:center;min-height:100vh;margin:0}a{color:#77dec9}</style>
</head><body><p>Opening resume… <a href="${escapeAttr(shortUrl)}">Continue</a></p>
<script>location.replace(${JSON.stringify(shortUrl)})</script>
</body></html>`;

  await puter.fs.write(`${dir}/index.html`, redirectHtml, { overwrite: true });
  // Keep jsonUrl referenced so tree-shakers don't warn; useful for debugging.
  void jsonUrl;
  return shortUrl;
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
function escapeAttr(s: string) {
  return escapeHtml(s);
}
