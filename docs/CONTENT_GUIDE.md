# Changing the content

Every fact lives in one file, `packages/content/src/profile.ts`. The pages, the CV, the search data and the AI guide
read from it. The Arabic page has the same facts in `arabic.ts` beside it: when you change one, change the other. After
any change run:

```sh
pnpm build:cv     # builds the site and reprints cv.pdf
pnpm run ci       # fails if something was missed
```

## Your part and the result, per project

Add these to the project. They show on the project, in the CV and in the guide's answers. Until then they stay hidden.

```ts
myPart: "What you built or owned.",
result: "One concrete outcome, for example a detection rule and what it caught.",
```

## Confirming a project

Tfaddal, Hayyan Splunk and Examination Platform carry `unconfirmed: true`. Check their `line` and `details`, correct
them if needed, then delete that line.

## Certificates, CTF results and milestones

Add them to `credentials`. The section appears in the CV once the list has one entry.

```ts
{ name: "CompTIA Security+", issuer: "CompTIA", year: "2026", kind: "cert", code: "..." }
```

`kind` is `cert`, `ctf` or `milestone`.

## Write-ups

Three drafts are in `apps/web/src/content/writeups/`. Replace the text with your own notes and set `draft: false`. Once
two are published, the Write-ups link appears in the menu and the pages join the sitemap.
