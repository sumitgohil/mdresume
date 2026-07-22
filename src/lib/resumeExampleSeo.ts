export type ResumeExampleSeoGuidance = {
  title: string;
  description: string;
  intro: string;
  summary: string;
  skills: string;
  experience: string;
};

export const RESUME_EXAMPLE_SEO_GUIDANCE: Record<string, ResumeExampleSeoGuidance> = {
  "software-engineer": {
    title: "Software Engineer Resume Example",
    description: "Study a detailed software engineer resume example with Markdown structure, measurable platform work, technical skills, and ATS-friendly PDF guidance.",
    intro: "This senior software engineer resume example shows how to present platform work, product impact, reliability, and collaboration without turning a technical resume into a tool inventory.",
    summary: "Use the summary to establish level, the type of systems you build, and the evidence that differentiates you. Keep it specific enough to be credible and broad enough to remain useful across relevant roles.",
    skills: "Group skills by the work they enable—languages, frontend, backend, and operating practices—rather than making a long undifferentiated keyword list.",
    experience: "Lead bullets with work that changed a customer, product, system, or team outcome. Include scope, constraints, and measured results only when they are accurate and explainable.",
  },
  "backend-engineer": {
    title: "Backend Engineer Resume Example",
    description: "Study a detailed backend engineer resume example with Markdown structure, APIs, infrastructure, reliability, databases, observability, and ATS-friendly PDF guidance.",
    intro: "This backend engineer resume example is designed for platform and infrastructure work. It shows how to explain APIs, queues, databases, observability, and systems scale in language a technical hiring team can scan.",
    summary: "Establish the systems you own and the operational problems you solve. A useful summary connects backend depth with reliability, product outcomes, and the people who depend on the service.",
    skills: "Organize skills around your real strengths: languages, data stores, cloud services, APIs, observability, delivery, and security practices where relevant.",
    experience: "Show the evidence behind platform claims: throughput, latency, availability, cost, recovery time, developer productivity, or safer delivery. Explain the work, not just the tools used.",
  },
};
