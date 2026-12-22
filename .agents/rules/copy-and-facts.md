---
trigger: model_decision
description: "Read before writing or changing any visible text, the CV, the AI guide's facts, profile.ts, write-ups or meta tags."
---

# Copy and facts

## Style

Mahmoud: "remove any unnecessary text or phrases, keep it clear and clean, no distraction and philosophizing." Write
short, direct lines. A heading says what the section is ("Work", "Background", "Get in touch"). A button says what
happens ("Download CV", "Start again"). If a line only sets a mood, cut it. The home page's own words are in
`apps/web/src/words.ts`, in both languages.

## Facts

`packages/content/src/profile.ts` is the source for the site, the CV, the search data and the guide; `arabic.ts` beside it
says the same for `/ar/`, so change both. Employers act on
it, so only facts he has confirmed go in. Project order: security work first (Parallax, SUPERNOVA, OWASP LLM lab), then
Tfaddal and CDR Radio, then the smaller projects.

Unknown, so left out until he answers:

- His own part and any result on Parallax and SUPERNOVA (team builds).
- Whether the short descriptions of Tfaddal, Hayyan Splunk and Examination Platform are right (`unconfirmed: true`).
- Certificates, CTF results, ranks. Hack The Box and TryHackMe numbers come only from the live API.

The demos use made-up machines, users and traffic. Say so wherever they could be taken for his real results.

## Write-ups

Drafts live in `apps/web/src/content/writeups/`. He writes or approves the text before `draft: false`. The menu link
appears by itself once two are published.

## The guide's prompt

`guidePrompt()` in `packages/content/src/facts.ts` follows Anthropic's prompting guide: facts first in their own tags, then
how to answer with the reason behind each rule, then a few varied examples. Keep that order, and keep the examples true.
