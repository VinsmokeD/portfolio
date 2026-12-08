# Council round 2: ranked fixes (7 Dec 2026, ~11:35 Amman)

Six critics reviewed site v5 + platform. Scores: awards juror 7, motion director 6, hiring manager 5, UX/a11y 5.5, staff engineer 6 (platform 7.5, site runtime 5), brand guardian 6.
Inputs: /mnt/project-files/brand/review/v2/ (BRIEF.md, headless captures). Line numbers refer to portfolio/index.html as of 11:07.
Consensus #1 (four of six critics independently): the film has no ending. Build the vortex-into-mark finale.

## P0 — the ending (site)

1. Finale, round-1 item 12, still missing. uMark = smoothstep(end-.15, end, Ssm), then auto-complete over 1200ms (cubic-bezier(.16,.8,.2,1)). In the vortex shader (~777): p.y *= mix(1., 2.6, uMark) to squash the ring into an almond; upper half steel, lower half poppy: mix(c, vec3(.9,.21,.3)*lum, uMark*step(p.y,0.)); slit pupil exp(-pow(p.x/1.2,2.))*smoothstep(er,0.,abs(p.y))_uMark with the seven-point star cut at centre (glint once); swirl speed uTime_(1.-uMark); stars *(1.-.7*uMark). 2.4s later one blink (squash x8, 90/40/200ms) in sync with the nav mark blink. Under it, the Arabic signature draws on (stroke-dashoffset, ~1.4s). Stopgap until built: inline LARGE mark 112px above "Come through the eye." plus a poppy horizon glow.
2. Contact sign-off: .sig (l.287) 150px/opacity .85 is unreadable (Ruqaa's stacked مح collapses). 220px+ (brand minimum 200px), opacity 1, steel, directly under the closing line, hairline above. REPLACE the site's signature SVG with the fixed brand/assets/logo/signature-ar-steel.svg: the old one had its viewBox clipping the opening meem, so it rendered "حمود" (also copied into the CV at l.510).
3. Remove the footer line "The sky is set to your local time: day." (l.687): it shows "day" over a night sky. Either make time-of-day visible or cut it.

## P0 — proof (site + backend)

4. Case studies (openCase ~476) render only what/how/stack. Add WORKS fields part, method, result, proof and render them FIRST. Ask Mahmoud for the real values; do not invent. Highest lever (hiring manager): one real detection rule (Sigma/EQL/KQL) from JUTerminal1 in the Parallax case study as a code block + "My part / Result".
5. HTB/THM: /api/training exists but the page never calls it (only two grey links at l.357 .train). Render a proof strip under .avail (~313) and in the CV: two ghost pills, mist mono glyphs, never HTB lime / THM red; real numbers only, hide nulls; if THM top% is weaker than 10%, show rooms instead of rank.
6. Data drift: profile.ts flags Tfaddal, Hayyan Splunk, Examination Platform unconfirmed:true but index.html shows them; role labels disagree (Tfaddal "Founder project" vs "Own build"; Hayyan "AI security research" vs "intern" in CVD ~502). Generate WORKS/CVD from profile.ts and filter unconfirmed.

## P1 — resilience and speed (site)

7. Black-void bug: static import of three from jsDelivr (importmap l.290, import l.692). If the CDN fails the module never runs, no-gl is never set, the veil lifts onto black, .hint stays forever (opacity only set in render loop l.1250), 110vh gaps remain, copy still says "Hover an orb". Fix: const THREE = await import('three').catch(()=>null); 3s watchdog in the classic script: if #gl not .on -> add .no-gl, hide .hint, .no-gl .step{min-height:auto}, swap orb copy; ship a static hero still (~60 KB) behind the canvas; webglcontextlost/restored -> still.
8. LCP: hero text waits for body.ready + 1.1s and is covered by the z60 veil (l.33, 61-63). Reveal text on document.fonts.ready; put the veil under the text layers (and under .nav so the mark's open sequence is visible).
9. Mobile perf: renderer.compileAsync before first frame; small devices start at rung 2 (no god rays, half-res bloom), DPR start 1.25 not 1.75; stop per-frame querySelectorAll('.acard'), cursor writes and raycasts (pointermove only).
10. ?cv / #cv still loads three: guard the module with if(!body.classList.contains('flat')) + dynamic import. Give #cv role="main".

## P1 — cinematography (site)

11. Camera still lerps per segment with quintic ease (l.1210-1211), so it stops dead at each chapter. CatmullRomCurve3 centripetal for positions and for targets, getPointAt(Ssm/(n-1)), drop ease(), damping 2.4 -> 1.8. (Round-1 item 14.)
12. Orbs rise from the ground again (m.position.y=-1.4+3.5*rise ~1243) and hover 2.1m with a light pool offset z+1.05 (reads as a UFO beam). Reveal by dissolve + scale .85->1; rest at y=ORAD+.05 in the poppies; pool directly under; dark contact-shadow disc.
13. Orb patterns are flat billboards (pat() ~1080): ray-intersect an inner sphere r=uR*.6; glass absorption tr*=exp(-thick*vec3(.9,.6,.4)*.35); sharp highlight toward the vortex pow(max(dot(reflect(V,N),normalize(uVC-vW)),0.),400.)_2.; cap red at poppy_.6; drop the red grid/hatch/dot glyph intensity to ~40% (reads neon).
14. Figure (~1008-1045) still a coffin cut-out: taper .21->.26, glow only smoothstep(1.3,1.7,p.y), hem sunk with noise alpha and grass in front, FIGZ -3.4 -> -4.2, hem sway sin(t*1.3+p.y)*.015*(1.-p.y/1.8).
15. Hero foreground: ~6 big red bokeh discs (lens sprites ~954-966) read as smudges; near term of vis = 0; fade poppies under 3px on screen (glitter); light near grass tips vec3(.18,.2,.32)*tip*exp(-dist/18.).
16. Lake ring: flat dark blob (~991) and red band on the shore; ripple distortion .04 -> .12 near camera; far poppy sprites below the shoreline.

## P1 — UX / a11y (site)

17. Dialog focus leaks: bgInert (l.474) must also cover #labels, #askBtn, #ask, .skip, or use <dialog>.showModal(); closeAsk (l.596) must return focus to askBtn.
18. 11 invisible .star buttons stay in tab order: labels.inert = !showL (l.1247); .tip role="tooltip" + aria-describedby, not role=status.
19. Touch: tapping an orb is unreliable (hover only updated on pointermove). In the click handler set mouse from e.clientX/Y and raycast first; under (hover:none) copy "Tap an orb to open it".
20. Phone: .avail on vortex pixels ~1.1:1. At <=760px put the hero block on rgba(3,5,12,.6) + blur(10px) radius 20px, .avail #d3d8fb->starlight; nav bg alpha >= .8; scroll-padding-top 84px; a menu button with Work / Code sky / Contact (round-1 item 19 half done).
21. Wayfinding: right-edge progress rail with one tick per [data-key], label "03 / 09 · SUPERNOVA"; aria-current on nav links via IntersectionObserver. Fade .hint after 120px of scroll; bring back only the shell hint at contact.
22. Reduced motion: snap to nearest key + 300ms crossfade, not continuous travel. Backtick shortcut (2.1.4): Alt+` or an off switch.

## P2 — art direction and copy (site)

23. Five identical alternating glass cards (l.468): give each project its own composition (SUPERNOVA: mono telemetry under the radar orb; Parallax: split red/blue type; OWASP lab: typed prompt/response). backdrop-filter 22px -> 12px.
24. "Smaller work" grid of four bordered tiles reads Bootstrap: borderless index list (mono year, serif title, hairline), matching orb lights on row hover.
25. Nav pill has 9 controls: put photo + sound behind one "Scene" toggle; rename "Recruiter mode" to "CV".
26. Copy that reads AI-written: "Five projects, each held in glass." -> "Security work"; "Smaller work, ringed by the lake." -> "Earlier projects"; "Most security people pick a side…" -> "I've worked both sides: I build attack scenarios and write the detections for them."; "so nothing pretends to be more certain than it is" -> "Findings are labelled verified or probable."; cut "I read everything." only if the signature sign-off replaces it.
27. Hero .avail: "B.Sc. Cyber Security, University of Jordan (2026) · Amman · Open to junior red team, SOC/detection and AppSec roles, on-site or remote." (confirm on-site/remote with him).
28. Code sky: hide repo sizes and the typo slug "mysupernove" (show "SUPERNOVA"); keep labels.
29. CV (~501-510): projects = the 3 security projects; experience as verb + artefact + number (blanks for him to fill); skills grouped Offense / Detection / Build; ship a static /cv.pdf (the PDF button is hidden without the downloads capability).

## P2 — brand compliance (site)

30. Off-palette colours: #d3d8fb and #cfd5ff text -> starlight or mist; rgba(255,69,88,a) -> rgba(229,54,77,a); #ff8592 -> blush; .term form span poppy small text -> blush; amber #ffd88a -> steel (detection is blue team); LANG colours (l.461) -> steel/starlight/mist. Import brand/assets/tokens.css and use the token names.
31. Mark motion: pupil focus on focusin/focusout too (not only pointerover, l.497); wrap the pupil in a <g> so blink scaleY doesn't cancel focus scaleX.
32. Artifact head: description, og:_, twitter:_ tags (round-1 item 9 not done).
33. Links: steel with 1px underline at 45% opacity, never white underline.

## Backend (platform)

B1. /api/training cache: caches.default is per-colo and likely a no-op on *.workers.dev. Cron writes the result to a D1 row (or KV); GET reads only from storage; never fan out to THM/HTB per visit (his HTB app token is at stake). Keep last-good values.
B2. index.astro: run content.js first, then import scene.js only if WebGL and not saveData; CV/recruiter must not wait for three (~150 KB br). Preload latin Instrument Serif 400 woff2.
B3. Honeypot traffic drains the Durable Object free quota (limiter.ts put + setAlarm per hit) -> /api/ask, /api/session, /api/ctf 500 once exhausted. Move per-IP buckets to the free Workers Rate Limiting binding; keep the DO only for the daily AI budget.
B4. Production guards: fail deploy if TURNSTILE_SITE_KEY is the always-pass test key; docs/training.md says HTB_USER_ID but code reads HTB_PROFILE_ID; index.astro title/description still "cyber security engineer and full-stack builder" -> "Offensive security and detection engineering"; jsPDF header too. Assert brand head tags survive import-legacy (round-1 item 7).
B5. public/icons/favicon.svg is 8.5 KB: strip C2PA metadata at build (brand/src/strip.py or svgo).
B6. CI: Playwright smoke against wrangler dev (zero CSP violations; body.ready < 3s; WebGL disabled shows the still; /api/training valid JSON). infra.yml: drop contents:write from PR plan runs, apply in its own job.
B7. Write-ups: owasp-llm-top-10.md is a placeholder. Don't link a Write-ups section until two real ones exist (suggest: a retired HTB machine; "How Parallax detects password spraying (T1110.003)"). Mahmoud writes or approves them.

## Brand (done in this thread)

- Signature SVG viewBox fixed (opening meem was clipped); lockup-signature regenerated.
- OG card: glow and opacity removed, second mark removed, signature 56px, mark kept inside the safe crop.
- Brand book v4: System section (type scale, buttons, chips, cards, links, signature min 200px), horizon step marked large-only, nav scroller fade on phones.
