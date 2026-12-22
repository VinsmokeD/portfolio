# Plan and open items

Updated 22 Dec 2026.

## Where things stand

- **Site**: version 20, the three looks he chose as one site (branch `three-looks`). Version 17, the carved screen, is in
  the history at commit `7c9f14d`, version 14, the night meadow, at `8be9884`. Both keep a live preview. Version 16 stays
  on the branch `design/portfolio-v16`.
- **Platform**: built and tested locally and in CI. Never deployed.
- **Content**: confirmed facts only. The open questions are below.

## Needs Mahmoud

1. **Look at version 20** on his PC and his phone, in both themes. Our machines have no graphics card, so he is the first
   to see how smoothly it runs.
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

- If it does not run smoothly for him: ask for the device and tune the levels in `apps/web/src/scene/engine.ts`.
- Bring the brand book (`design/brand`, tokens v4) up to the new colours and typefaces once he is happy with the look.
- The demos and the maze in Arabic, if he asks. `/ar/` has his projects, internships and contact details today.
- After going live: check the real Core Web Vitals and the header grade on the public address.
