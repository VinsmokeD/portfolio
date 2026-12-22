# Plan and open items

Updated 22 Dec 2026.

## Where things stand

- **Site**: version 17, redesigned from the ground up around the logo (branch `redesign`). Version 14, the night meadow,
  is kept at commit `8be9884` and in its own live preview. Version 16 stays on the branch `design/portfolio-v16`.
- **Platform**: built and tested locally and in CI. Never deployed.
- **Content**: confirmed facts only. The open questions are below.

## Needs Mahmoud

1. **Look at the redesign** and say what he likes or wants changed.
2. **Parallax and SUPERNOVA**: which part he did, and one result. A detection rule he wrote and what it caught is the
   strongest thing to show an employer.
3. **Tfaddal, Hayyan Splunk, Examination Platform**: are the short descriptions right?
4. **Certificates, CTF results, Hack The Box or TryHackMe milestones** to show, if any.
5. **Two write-ups** in his own words. Three drafts are ready to fill in.
6. **Going live** (free): a Cloudflare account and token, the secrets, and optionally his Discord id and Last.fm name.
   Steps: `docs/setup.md` or the skill `go-live`.
7. **GitHub settings**: run `node scripts/github-settings.mjs --apply` once on his PC. It protects `main` and turns on the
   security alerts. The licence is chosen (22 Dec 2026): MIT for the code, everything personal reserved (`NOTICE.md`).

`docs/CONTENT_GUIDE.md` shows where each answer goes.

## Next for us

- Bring the brand book (`design/brand`, tokens v4) up to the new colours and typefaces once he is happy with the look.
- The demos and the maze in Arabic, if he asks. `/ar/` has his projects, internships and contact details today.
- After going live: check the real Core Web Vitals and the header grade on the public address.
