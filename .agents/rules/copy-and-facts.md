---
trigger: model_decision
description: "Read before writing or changing any visible text, the CV, case studies, the AI guide's facts, profile.ts, write-ups or meta tags."
---

# Copy and facts

## Style

Mahmoud: "remove any unnecessary text or phrases, keep it clear and clean, no distraction and philosophizing."
Plain, direct, short lines. No taglines, mottos, slogans or poetic headings. Section titles say what the section is
("Security work", "Earlier projects", "Contact"). Avoid lines that read AI-written ("each held in glass", "the sky is
set to your local time").

## Confirmed facts (source of truth: `packages/content/src/profile.ts`)

- Name on the site: Mahmoud Allabadi. Full: Mahmoud Mohammad Jaber Allabadi. Arabic: محمود اللبدي.
- Descriptor everywhere: "Offensive security and detection engineering".
- B.Sc. Cyber Security, University of Jordan, 2026. Based in Jordan.
- Availability: "Open to all roles, remote or on-site."
- Offensive security intern, Green Circle for Cybersecurity, 2025-2026 (SUPERNOVA).
- AI security research intern, Hayyan Horizons, 2026 (OWASP LLM lab, Splunk work).
- Contact: mahmoudmallabadi@gmail.com · linkedin.com/in/mahmoud-al-labadi-6a04922ab · github.com/VinsmokeD ·
  Hack The Box profile 019c57c2-9262-70f2-8d6c-1a19c9e6a68d (handle VinsmokeDM) · TryHackMe MahmoudMJL.
- Project order: security work first (Parallax, SUPERNOVA, OWASP LLM lab), then Tfaddal, CDR Radio; then earlier
  work (Hayyan Splunk, the first portfolio, Examination Platform, LDAP sign-in app).

## Unknown: ask, never fill in

- His own part and any results on Parallax and SUPERNOVA (both team builds). Best single proof a hiring manager wants:
  one real detection rule he wrote, with what it caught.
- Details of Tfaddal, Hayyan Splunk and Examination Platform (`unconfirmed: true` in profile.ts).
- Certificates, CTF results, ranks, write-ups. Show HTB/THM numbers only from the live API; hide nulls; never show a
  zero rank.

## Mechanics

- Any change to a project's id, name, role or line, or to the CV, goes into both `design/site/index.html`
  (WORKS, CVD) and `packages/content/src/profile.ts`, or the legacy-sync test fails.
- Write-ups (`apps/web/src/content/writeups/`): the OWASP one is a placeholder. Do not link a Write-ups section until
  two real ones exist, written or approved by Mahmoud.
- The AI guide answers only from profile.ts. Never put unconfirmed items in its facts.
