# Brand + council fixes for the 3D site (portfolio/index.html)

From the brand thread, 7 Dec 2026. Brand book: https://claude.ai/artifact/MAd7JHNZMgdQWqES92FUou . Assets: /mnt/project-files/brand/assets/ . Tokens: brand/tokens.json, assets/tokens.css.
Ranked. P0 = would make a recruiter close the tab.

## P0 content (security recruiter)

1. Remove every visible `p.todo` note ("Confirm the details", "Details to confirm" on Tfaddal, Hayyan Splunk). Hide until confirmed.
2. Unconfirmed roles (Green Circle intern, Hayyan Horizons AI security research, Tfaddal "Founder"): soften or hide until Mahmoud confirms.
3. Team builds (Parallax, SUPERNOVA): add "My part: ..." lines; leave placeholders out of the public page if unknown, ask Mahmoud.
4. Hero availability line: "B.Sc. Cyber Security, University of Jordan 2026 · Amman · Open to junior red team, detection and AppSec roles" (relocation/remote only if he confirms).
5. Descriptor everywhere: "Offensive security and detection engineering" (replaces "cyber security engineer and full-stack builder" / "Security engineer · Builder").
6. Order: security work first; CDR Radio and Tfaddal after. Put "Red meets blue" one click from the hero (best thing on the site).
7. Proof strip slot (certs, CTFs, HTB/THM, write-ups): ask Mahmoud what exists; never invent.

## P0 brand wiring

8. Nav logo (index.html ~line 279): replace the swirl SVG with the inline SMALL mark (copy body of assets/logo/mark-small.svg; give mask ids a unique prefix; aria-hidden on the svg, the link already has a label). Wordmark text in nav: Instrument Serif with letter-spacing .01em.
9. Head: favicon.svg + favicon.ico + apple-touch-icon + manifest + theme-color #03050c + og:image (assets/social/og-card.jpg, 1200x630, 58 KB) with width/height/alt, twitter:card summary_large_image.
10. The code-sky lowercase sans "mahmoud" label: use the same serif wordmark style.
11. Mark motion (specs in the brand book, Motion section): open sequence synced to the 1.6s veil (horizon 0-400ms, lids 400-1300ms, pupil 1000-1500ms, ease cubic-bezier(.16,.8,.2,1)); nav idle blink 90/40/200ms every 9-14s, max 3; pupil scaleX .6 on hover of interactive elements (220ms in, 400ms out); during the drill: lower lid flare on attack, upper lid scaleY .7 on detection. Never track the cursor. Use transform-box:view-box; transform-origin:32px 32px on .lid-t/.lid-b/.pupil.
12. Final shot (motion director): over SKYI->end, resolve the vortex into the mark (bright ring -> steel lid, horizon glow -> poppy lid, dark core -> starlight slit), auto-complete over 1200ms once Ssm > end-0.15, one blink 2.4s later.

## P1 cinematography (motion director)

13. Figure (~941-980, yaw ~1156): reads as a keyhole cut-out at 25% frame height. FIGZ back to about -4 (12-14% of frame), feet sunk in grass, rim light on head/shoulders only, hem driven by grass wind phase. Head should break the horizon like the pupil breaks the lids.
14. Camera (~1052-1066, 1135): centripetal CatmullRomCurve3 for position and target, arc-length parameterised; keep Ssm damping. Stop pitching down at monolith/stone-circle keys; use setViewOffset lens shift so verticals stay vertical.
15. Monoliths: RoundedBoxGeometry r~.03, taller/thinner, one etched-line language at low brightness lit by the vortex, drop rise-from-ground (position.y=-2.1+4*rise ~1164) and the ±0.3 yaw; reveal with uSeen light only.
16. Grade: bloom .72+skyW*.25 -> .55+skyW*.1, threshold .72 -> .82; shadow tint (.9,.96,1.1) -> (.93,.97,1.03); overall saturation ~.85. Keep red far-field sprites below the horizon (they band the sky in the stone-circle shot). Contact shot currently blows out to lavender.
17. Hero copy sits on the iris: move to the top third (or lower-left on desktop); nudge key0 target y so the figure sits in the vortex core. Add a scrim behind the hero paragraph: radial-gradient(rgba(3,5,12,.55),transparent 70%).

## P1 accessibility (WCAG 2.2 AA lead)

18. `.term` closed: add `inert` (Tab currently lands in hidden #tin).
19. Mobile <=760px: nav clips "Recruiter mode"/"Get in touch" and Work/Contact vanish. Hide #photoBtn/#sndBtn there, shorten to "CV", add a menu or hero links.
20. Dialogs #case, #range, #ask: use <dialog>.showModal() or set inert on main+nav while open; #ask needs aria-modal and focus return.
21. Backtick shortcut fails 2.1.4: require a modifier or make it switchable; describe it to screen readers.
22. Reduced motion: `.grain{animation:none}`; stepped cuts between chapters instead of the scroll flight.
23. Poppy never for text below 24px on abyss (4.47:1); use blush #ffb3bb. Team colours always labelled in words (steel vs poppy is 2.1:1).
24. Recruiter path: support ?cv / #cv that skips three.js entirely; skip link to the CV.

## P2 engineering (senior engineer)

25. jsPDF 2.5.1 has known CVEs: upgrade and add SRI; remove the `window.JSPDF_SRC||` override (~491, DOM-clobbering vector). Add integrity to the three import map.
26. Render loop (~1130-1180): cache grid.querySelectorAll('.acard'); move repo labels with transform: translate3d not left/top; raycast only on pointer move; no per-frame `new Vector2`; set cursor only on change. Add webglcontextlost/restored. Let the quality ladder step back up; measure FPS from unclamped dt.
27. innerHTML at ~448 (legend) and ~1041 (repo labels): wrap in esc(). Replace inline style="background:..." with classes or CSS vars so CSP can drop style-src 'unsafe-inline'.
28. Pin one three.js version for artifact and platform (artifact 0.170, platform 0.187).
