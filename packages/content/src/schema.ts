import { z } from "zod";

/** One project or side build shown on the site. `repo` is the GitHub repository name. */
export const Project = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  role: z.string(),
  line: z.string(),
  details: z.string(),
  stack: z.array(z.string()).min(1),
  repo: z.string(),
  /** Only public repositories may be linked as code. */
  public: z.boolean(),
  site: z.url().optional(),
  small: z.boolean().default(false),
  /** Confirmed personal contribution on a team build. Rendered first in case studies when present. */
  myPart: z.string().min(1).optional(),
  /** Confirmed concrete outcome (e.g. a detection rule and what it caught). Rendered first when present. */
  result: z.string().min(1).optional(),
  /** Facts he has not confirmed yet. The guide must say so when it uses them. */
  unconfirmed: z.boolean().default(false),
});
export type Project = z.infer<typeof Project>;

export const Credential = z.object({
  name: z.string().min(1),
  issuer: z.string().min(1),
  year: z.string().min(1),
  kind: z.enum(["cert", "ctf", "milestone"]).default("cert"),
  code: z.string().min(1).optional(),
  url: z.url().optional(),
});
export type Credential = z.infer<typeof Credential>;

export const Role = z.object({
  title: z.string(),
  where: z.string(),
  summary: z.string(),
  unconfirmed: z.boolean().default(false),
});
export type Role = z.infer<typeof Role>;

/**
 * A repository the site may show in the "sky". Anything not listed here is never shown,
 * even if the GitHub token can see it. Private repos expose metadata only, never a link.
 */
export const SkyRepo = z.object({
  name: z.string(),
  label: z.string(),
  public: z.boolean(),
  site: z.url().optional(),
});
export type SkyRepo = z.infer<typeof SkyRepo>;

export const Profile = z.object({
  name: z.string(),
  fullName: z.string(),
  nameAr: z.string(),
  headline: z.string(),
  positioning: z.string(),
  based: z.string(),
  /** Who he is open to working with, as the site states it. */
  availability: z.string().min(1),
  email: z.email(),
  links: z.object({ linkedin: z.url(), github: z.url(), hackthebox: z.url(), tryhackme: z.url() }),
  githubUser: z.string(),
  education: z.array(Role),
  experience: z.array(Role),
  skills: z.string(),
  languages: z.array(z.string()),
  /** Confirmed certifications, CTF placings, or lab milestones. Hidden while empty. */
  credentials: z.array(Credential).default([]),
  projects: z.array(Project),
  sky: z.array(SkyRepo),
});
export type Profile = z.infer<typeof Profile>;
