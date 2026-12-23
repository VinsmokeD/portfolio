/** What the home page says in each language. The facts themselves are in packages/content. */
import { arabic, type Project, profile } from "@allabadi/content";

export type Lang = "en" | "ar";

const en = {
  skip: "Skip to content",
  main: "Main",
  footer: "More pages",
  menu: "Menu",
  work: "Work",
  background: "Background",
  contact: "Get in touch",
  cv: "CV",
  getCv: "Download CV",
  see: "See the work",
  demo: "Try the demo",
  code: "See the code",
  more: "More about it",
  internships: "Internships",
  education: "Education",
  skills: "Skills",
  languages: "Languages",
  privacy: "Privacy",
  other: "العربية",
  theme: { dark: "Use the light theme", light: "Use the dark theme" },
  pause: "Pause motion",
};

const ar: typeof en = {
  skip: "انتقل إلى المحتوى",
  main: "التنقل",
  footer: "صفحات أخرى",
  menu: "القائمة",
  work: "المشاريع",
  background: "التدريب والتعليم",
  contact: "للتواصل",
  cv: "السيرة الذاتية",
  getCv: "السيرة الذاتية بالإنجليزية (PDF)",
  see: "شاهد المشاريع",
  demo: "العرض التفاعلي بالإنجليزية",
  code: "عرض الشيفرة",
  more: "التفاصيل",
  internships: "التدريب",
  education: "التعليم",
  skills: "المهارات",
  languages: "اللغات",
  privacy: "الخصوصية (بالإنجليزية)",
  other: "English",
  theme: { dark: "استخدم المظهر الفاتح", light: "استخدم المظهر الداكن" },
  pause: "أوقف الحركة",
};

export const words: Record<Lang, typeof en> = { en, ar };

/** The projects with a place of their own on the home page. */
export const main: Project[] = profile.projects.filter((p) => !p.small);
export const small: Project[] = profile.projects.filter((p) => p.small);

/** The facts for the home page. */
export function facts(lang: Lang) {
  const confirmed = (e: { unconfirmed: boolean }) => !e.unconfirmed;
  const degree = profile.education[0];
  if (lang === "en") {
    return {
      name: profile.name,
      headline: profile.headline,
      positioning: profile.positioning,
      availability: profile.availability,
      degree: degree ? `${degree.title}, ${degree.where}.` : "",
      projects: main,
      experience: profile.experience.filter(confirmed),
      skills: profile.skills,
      languages: profile.languages.join(" and "),
    };
  }
  return {
    name: profile.nameAr,
    headline: arabic.headline,
    positioning: arabic.positioning,
    availability: arabic.availability,
    degree: arabic.education,
    projects: main.map((p) => ({ ...p, ...arabic.projects[p.id] })),
    experience: profile.experience.map((e, i) => ({ ...e, ...arabic.experience[i] })).filter(confirmed),
    skills: profile.skills.map((s, i) => ({ ...s, name: arabic.skills[i] ?? s.name })),
    languages: arabic.languages.join(" و"),
  };
}

/** Breaks the headline where a person would, before its "and". */
export const halves = (headline: string) => headline.split(/ (?=and |و)/);
