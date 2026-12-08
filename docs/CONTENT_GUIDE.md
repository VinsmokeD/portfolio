# Updating Your Portfolio Content

All UI slots for Phase 3 are already wired. Empty or `draft: true` items stay hidden until you fill them in.

## 1. Project "My part" & "Result" (Parallax, SUPERNOVA, etc.)

Add `myPart` and `result` in **both** files (tests check they stay in sync):

1. `packages/content/src/profile.ts` — inside the project object:

   ```ts
   myPart: "What you built or owned.",
   result: "One concrete outcome (e.g. detection rule + what it caught).",
   ```
2. `design/site/index.html` — inside `window.WORKS` on the matching project:

   ```js
   myPart:'What you built or owned.',result:'One concrete outcome.',
   ```

When present, **My part** and **Result** render first inside the case study modal, appear in `cat <project>` in the shell, and flow into the AI guide and `/cv.pdf`.

## 2. Confirming project descriptions

In `packages/content/src/profile.ts`, once you review **Tfaddal**, **Hayyan Splunk**, and **Examination Platform**, update their `line`/`details` if needed and remove `unconfirmed: true`.

## 3. Certifications, CTF placings & milestones

1. `packages/content/src/profile.ts` — add objects to `credentials: []`:

   ```ts
   { name: "CompTIA Security+", issuer: "CompTIA", year: "2026", kind: "cert", code: "COMP..." }
   ```
2. `design/site/index.html` — add matching tuples to `CVD.certs`:

   ```js
   ['CompTIA Security+', 'CompTIA, 2026', 'Credential ID: COMP...']
   ```

The **Certifications** section appears automatically in the `#cv` view, downloaded PDF, `/cv.pdf`, and AI guide once `credentials` is non-empty.

## 4. Write-ups

Three `draft: true` templates live in `apps/web/src/content/writeups/`:

- `parallax-password-spray-detection.md`
- `htb-machine-walkthrough.md`
- `owasp-llm-top-10.md`

Replace the template body with your real notes and change `draft: true` to `draft: false`. Once **at least two** write-ups are published, the `Write-ups` link automatically appears in the main nav and `/writeups/` is included in the sitemap.

## 5. Sync & verify after any edit

```powershell
pnpm import:legacy design/site/index.html
node scripts/build-cv-pdf.mjs
pnpm run ci
```
