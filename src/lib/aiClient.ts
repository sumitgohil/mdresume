/* eslint-disable @typescript-eslint/no-explicit-any */
let puterPromise: Promise<any> | null = null;

export function loadPuter(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("Puter requires a browser"));
  if ((window as any).puter) return Promise.resolve((window as any).puter);
  if (puterPromise) return puterPromise;
  puterPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-puter-js]');
    const onReady = () => {
      const p = (window as any).puter;
      if (p) resolve(p);
      else reject(new Error("Puter.js loaded but window.puter missing"));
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

export type Provider = "puter" | "openai" | "anthropic" | "gemini" | "custom";

export async function callAI(
  provider: Provider,
  apiKey: string,
  systemPrompt: string,
  userPrompt: string,
  customBaseUrl?: string,
  customModel?: string,
): Promise<string> {
  if (provider === "puter") {
    const puter = await loadPuter();
    const resp: any = await puter.ai.chat(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      { model: "gpt-4o-mini" },
    );
    const content = resp?.message?.content;
    let out = "";
    if (typeof content === "string") out = content;
    else if (Array.isArray(content) && content[0]?.text) out = String(content[0].text);
    else if (typeof resp === "string") out = resp;
    else out = String(resp?.toString?.() ?? "");
    return stripPlaceholders(out.trim());
  }

  if (!apiKey) throw new Error(`API key for ${provider} is required.`);

  let url = "";
  let model = "";
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  let body: any;

  if (provider === "openai" || provider === "custom") {
    const baseUrl = (
      provider === "custom"
        ? customBaseUrl || "https://api.deepseek.com/v1"
        : "https://api.openai.com/v1"
    ).replace(/\/$/, "");
    url = `${baseUrl}/chat/completions`;
    model = provider === "custom" ? customModel || "deepseek-chat" : "gpt-4o-mini";
    headers.Authorization = `Bearer ${apiKey}`;
    body = {
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.7,
    };
  } else if (provider === "anthropic") {
    url = "https://api.anthropic.com/v1/messages";
    headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
    body = {
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 1024,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    };
  } else if (provider === "gemini") {
    model = "gemini-1.5-flash";
    url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    body = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
    };
  }

  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`AI request failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  let out = "";
  if (provider === "anthropic") out = (data.content?.[0]?.text || "").trim();
  else if (provider === "gemini") out = (data.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
  else out = (data.choices?.[0]?.message?.content || "").trim();
  return stripPlaceholders(out);
}

/** Remove leftover AI placeholders like [X]%, $[Y], [Z], [NUMBER], [TBD]. */
export function stripPlaceholders(text: string): string {
  return text
    // "$[Y] per quarter" -> "per quarter"; "by [X]%" -> ""; "[Z] users" -> "users"
    .replace(/\$?\[[A-Za-z0-9_\s]{1,20}\]%?/g, "")
    // clean up doubled spaces / stray " by ," / " of ."
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/\b(by|of|to|for|with|from|around|about|approximately|est\.?|estimated)\s+([,.;])/gi, "$2")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+\./g, ".")
    .trim();
}


export type QuickAction = {
  id: string;
  label: string;
  icon: string;
  system: string;
  user: (text: string) => string;
};

export const BULLET_QUALITY_RULES = `Resume bullet quality bar:
- Return exactly ONE finished resume bullet, not alternatives.
- Start with a strong past-tense action verb such as Architected, Led, Built, Shipped, Optimized, Automated, Reduced, Improved, Migrated, Scaled, Delivered, Implemented, or Streamlined.
- Use the formula: strong action + specific work/scope + outcome/impact.
- Include a real metric if the input already has one. If no number is present, do NOT invent one; instead include concrete scope from the input such as production systems, customer-facing workflows, cross-functional partners, multi-service codebases, APIs, pipelines, teams, users, or platforms.
- Do not use weak phrases: responsible for, worked on, helped, assisted, participated in, involved in, handled, familiar with.
- Do not use personal pronouns: I, we, my, our.
- Keep it concise: 14-28 words when possible, never over 32 words.
- Never output placeholders like [X], [Y], $[Y], [NUMBER], TODO, TBD, or fill-in-the-blank text.
- Do not use markdown emphasis, quotes, code fences, explanations, or multiple lines.`;

const BASE_RULES = `${BULLET_QUALITY_RULES}
Return ONLY the rewritten text with no preamble. Preserve leading markdown syntax (e.g. "- ", "* ", "1. ") if present in the input.`;

export const QUICK_ACTIONS: QuickAction[] = [
  {
    id: "rewrite",
    label: "Rewrite",
    icon: "✨",
    system: `You are an elite resume writer. Rewrite the bullet so it passes every resume-quality rule below on the first attempt. ${BASE_RULES}`,
    user: (t) => t,
  },
  {
    id: "quantify",
    label: "Add metrics",
    icon: "📊",
    system: `Rewrite this resume bullet to surface measurable impact. Keep existing numbers. If the input has no numbers, do not invent metrics; use concrete scope and outcome instead so the bullet still feels complete. ${BASE_RULES}`,
    user: (t) => t,
  },
  {
    id: "shorten",
    label: "Shorten",
    icon: "✂️",
    system: `Tighten this resume bullet while preserving its strong verb, scope, and impact. Prefer under 20 words, but never remove the only metric or concrete scope. ${BASE_RULES}`,
    user: (t) => t,
  },
  {
    id: "expand",
    label: "Expand",
    icon: "📝",
    system: `Expand this resume bullet with specificity: technology, scope, and outcome. Keep it concise and do not invent unverifiable metrics. ${BASE_RULES}`,
    user: (t) => t,
  },
  {
    id: "verbs",
    label: "Stronger verbs",
    icon: "💪",
    system: `Replace weak/passive phrasing with a strong action verb while keeping the same meaning, scope, and impact. ${BASE_RULES}`,
    user: (t) => t,
  },
  {
    id: "grammar",
    label: "Fix grammar",
    icon: "🔤",
    system: `Fix grammar, spelling, and punctuation while also satisfying the resume bullet quality bar. Do not change factual meaning. ${BASE_RULES}`,
    user: (t) => t,
  },
];
