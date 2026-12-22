import { Profile } from "./schema.ts";

/**
 * Single source of truth for facts about Mahmoud.
 * The web app renders from it and the AI guide answers only from it.
 * Edit here, never in prompts.
 */
export const profile = Profile.parse({
  name: "Mahmoud Allabadi",
  fullName: "Mahmoud Mohammad Jaber Allabadi",
  nameAr: "محمود اللبدي",
  headline: "Offensive security and detection engineering",
  positioning: "I build the range, attack it, and write the detections that catch the attack.",
  based: "Jordan",
  availability: "Open to all roles, remote or on-site.",
  email: "mahmoudmallabadi@gmail.com",
  links: {
    linkedin: "https://www.linkedin.com/in/mahmoud-al-labadi-6a04922ab/",
    github: "https://github.com/VinsmokeD",
    hackthebox: "https://profile.hackthebox.com/profile/019c57c2-9262-70f2-8d6c-1a19c9e6a68d",
    tryhackme: "https://tryhackme.com/p/MahmoudMJL",
  },
  githubUser: "VinsmokeD",
  education: [
    {
      title: "B.Sc. Cyber Security",
      where: "University of Jordan, 2026",
      summary: "Graduation project: Parallax, a red and blue cyber range.",
    },
  ],
  experience: [
    {
      title: "Offensive security intern",
      where: "Green Circle for Cybersecurity, 2025-2026",
      summary: "Built SUPERNOVA, a team network vulnerability scanner.",
    },
    {
      title: "AI security research intern",
      where: "Hayyan Horizons, 2026",
      summary: "OWASP Top 10 for LLM apps: research, playbooks and an offline demo lab. Splunk detection work.",
    },
  ],
  skills: [
    { name: "Offense", items: ["Network scanning", "Web app testing", "Active Directory abuse", "LLM prompt attacks"] },
    { name: "Detection", items: ["Elasticsearch", "Filebeat", "Splunk", "Detection rules", "LLM guardrails"] },
    {
      name: "Build",
      items: ["Python", "TypeScript", "JavaScript", "FastAPI", "React", "PostgreSQL", "Redis", "Docker", "Nginx"],
    },
  ],
  languages: ["Arabic", "English"],
  // Add confirmed certs, CTF placings, or milestones when ready (see docs/CONTENT_GUIDE.md):
  // { name: "CompTIA Security+", issuer: "CompTIA", year: "2026", kind: "cert", code: "..." }
  credentials: [],
  projects: [
    {
      id: "parallax",
      name: "Parallax",
      role: "Graduation project, University of Jordan, 2026. Team build.",
      line: "A red and blue cyber range for university security labs.",
      // Add when ready: myPart: "...", result: "...",
      details:
        "Students attack Docker-isolated scenarios from a Kali terminal in the browser. Every command flows through Filebeat into Elasticsearch, where detection rules raise alerts for the blue team. Three scenarios: a healthcare web app pentest, an Active Directory compromise at a bank, and a phishing campaign with a full SOC response. Built over three iterations: JU-Terminal, JU-TerminalF and JUTerminal1.",
      stack: ["FastAPI", "React + Vite", "PostgreSQL", "Redis", "Elasticsearch", "Filebeat", "Nginx", "Docker"],
      parts: [
        { name: "Kali terminal", note: "in the browser", side: "attack" },
        { name: "Scenario network", note: "isolated in Docker", side: "attack" },
        { name: "Filebeat", note: "ships every log" },
        { name: "Elasticsearch", note: "indexes the events", side: "detect" },
        { name: "Detection rules", note: "raise alerts", side: "detect" },
        { name: "SOC console", note: "for the blue team", side: "detect" },
      ],
      repo: "JUTerminal1",
      public: true,
    },
    {
      id: "supernova",
      name: "SUPERNOVA",
      role: "Offensive security internship, Green Circle for Cybersecurity, 2025-2026. Team build.",
      line: "An internal network vulnerability scanner for authorised lab networks.",
      // Add when ready: myPart: "...", result: "...",
      details:
        "Finds live machines, scans ports, fingerprints services from banners and probes, checks classic misconfigurations and maps versions to known CVEs. Each finding is marked verified or probable.",
      stack: ["Python", "Sockets", "Banner grabbing", "CVE mapping", "CLI"],
      parts: [
        { name: "Discovery", note: "host or CIDR range", side: "attack" },
        { name: "Port scan", note: "top 100 or a range", side: "attack" },
        { name: "Service ID", note: "banners and probes", side: "attack" },
        { name: "Checks", note: "FTP, SMB, RDP, headers" },
        { name: "CVE map", note: "local list", side: "detect" },
        { name: "Report", note: "JSON and a summary", side: "detect" },
      ],
      repo: "mysupernove",
      public: true,
    },
    {
      id: "owasp",
      name: "OWASP LLM Top 10 lab",
      role: "AI security research internship, Hayyan Horizons, 2026.",
      line: "A study, demo and defense package for the OWASP Top 10 for LLM applications.",
      details:
        "Research notes per risk, presentation briefs, incident playbooks, an AI bill of materials template, and an offline browser demo showing the attack, the vulnerable behaviour, the protected behaviour and which control fired.",
      stack: ["JavaScript", "Python", "Threat modelling", "Guardrails", "Playbooks"],
      parts: [
        { name: "Attack prompt", note: "injection, leakage", side: "attack" },
        { name: "Input guard", note: "policy checks", side: "detect" },
        { name: "Model", note: "answers" },
        { name: "Tool check", note: "scoped actions", side: "detect" },
        { name: "Output guard", note: "filters", side: "detect" },
        { name: "Trace", note: "which control fired", side: "detect" },
      ],
      repo: "OWASP-LLM",
      public: true,
    },
    {
      id: "tfaddal",
      name: "Tfaddal",
      role: "Own build, 2026. In progress.",
      line: "A platform that gives each business a website, checkout, an AI front desk and a local network.",
      details:
        "A multi-tenant platform: one codebase, with each business keeping its own storefront and data. Each business gets a site, checkout, an assistant that answers customers, and a link to nearby businesses. Launching in Jordan first.",
      stack: ["TypeScript", "Multi-tenant", "Payments", "AI assistant"],
      repo: "tfaddal",
      public: false,
      // Shown on the site; details not yet confirmed by him. Flip when he answers.
      unconfirmed: true,
    },
    {
      id: "cdr",
      name: "CDR Radio",
      role: "Product build, 2026. Live on Railway.",
      line: "Background music and radio for restaurants, run from one screen.",
      details:
        "Staff run it from a kiosk view on the venue screen, and guests can listen on their own phones. Only licensed audio is uploaded through the Studio, so every track is cleared for public play. Arabic and English.",
      stack: ["TypeScript", "Kiosk mode", "Guest mode", "Arabic + English", "Railway"],
      repo: "cdr-radio",
      public: false,
    },
    {
      id: "splunk",
      name: "Hayyan Splunk",
      role: "Hayyan Horizons internship, 2026.",
      line: "Python tooling for Splunk searches and detections.",
      details: "A Python project around Splunk searches and detections.",
      stack: ["Python", "Splunk"],
      repo: "Hayyan_Splunk",
      public: false,
      small: true,
      // Shown on the site; details not yet confirmed by him. Flip when he answers.
      unconfirmed: true,
    },
    {
      id: "portfolio1",
      name: "The first portfolio",
      role: "2025-2026. Live on Vercel.",
      line: "My earlier portfolio site.",
      details: "A TypeScript site on Vercel.",
      stack: ["TypeScript", "Vercel"],
      repo: "cyber-portfolio",
      public: false,
      site: "https://cyber-portfolio-mu.vercel.app",
      small: true,
    },
    {
      id: "exam",
      name: "Examination Platform",
      role: "Software Project course, University of Jordan, 2025.",
      line: "An online exam platform built for the Software Project course.",
      details: "A Python web platform for creating and taking exams.",
      stack: ["Python"],
      repo: "ExaminationPlatform",
      public: false,
      small: true,
      // Shown on the site; details not yet confirmed by him. Flip when he answers.
      unconfirmed: true,
    },
    {
      id: "ldap",
      name: "LDAP sign-in app",
      role: "2025.",
      line: "A web app that signs users in against an LDAP directory.",
      details: "Directory-backed authentication for a web app.",
      stack: ["LDAP", "Web app", "Auth"],
      repo: "authproj",
      public: false,
      small: true,
    },
  ],
  repos: [
    { name: "authproj", label: "LDAP sign-in web app", public: false },
    { name: "JU-Terminal", label: "Parallax, first iteration", public: false },
    {
      name: "cyber-portfolio",
      label: "The first portfolio, live on Vercel",
      public: false,
      site: "https://cyber-portfolio-mu.vercel.app",
    },
    { name: "ExaminationPlatform", label: "Exam platform for the Software Project course", public: false },
    { name: "mysupernove", label: "SUPERNOVA network vulnerability scanner", public: true },
    { name: "JU-TerminalF", label: "Parallax, second iteration", public: false },
    { name: "JUTerminal1", label: "Parallax, the red and blue cyber range", public: true },
    { name: "Hayyan_Splunk", label: "Splunk work, Hayyan Horizons", public: false },
    { name: "OWASP-LLM", label: "OWASP Top 10 for LLM apps, research and demos", public: true },
    { name: "tfaddal", label: "Tfaddal, multi-tenant business platform", public: false },
    { name: "cdr-radio", label: "CDR Radio, music and radio for restaurants", public: false },
  ],
});
