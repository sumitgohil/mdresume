export interface ResumeSnippet {
  id: string;
  trigger: string;
  label: string;
  description: string;
  body: string;
}

export const RESUME_SNIPPETS: ResumeSnippet[] = [
  {
    id: "experience",
    trigger: "/experience",
    label: "Experience entry",
    description: "Role, company, dates and impact bullets",
    body: `**Job Title** | Company Name
*Month Year – Present*

- Impact-driven bullet with a measurable outcome and metric
- Second accomplishment describing scope and result
- Third bullet highlighting leadership, ownership, or scale
`,
  },
  {
    id: "skills",
    trigger: "/skills",
    label: "Skills section",
    description: "Grouped technical skills",
    body: `## Technical Skills

**Languages:** TypeScript, JavaScript, Python

**Frameworks:** React, Node.js, Next.js

**Cloud & Tools:** AWS, Docker, Git, CI/CD
`,
  },
  {
    id: "project",
    trigger: "/project",
    label: "Project entry",
    description: "Personal or open-source project",
    body: `**Project Name** | [link](https://example.com)
*Tech: TypeScript, React, Postgres*

- What it does and the problem it solves
- Notable technical decision or result
`,
  },
  {
    id: "education",
    trigger: "/education",
    label: "Education entry",
    description: "Degree, school and dates",
    body: `**Degree, Field of Study** | University Name
*Graduated: Month Year | GPA: 3.8*
`,
  },
  {
    id: "summary",
    trigger: "/summary",
    label: "Professional summary",
    description: "Opening summary paragraph",
    body: `## Professional Summary

One or two sentences describing your experience, focus areas, and the kind of impact you deliver.
`,
  },
  {
    id: "certifications",
    trigger: "/certifications",
    label: "Certifications",
    description: "Bulleted certifications",
    body: `## Certifications

- Certification Name (Year)
- Certification Name (Year)
`,
  },
];
