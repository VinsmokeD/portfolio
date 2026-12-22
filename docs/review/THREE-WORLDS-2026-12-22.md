# Three worlds, one site: 22 December 2026

Mahmoud saw three new looks, liked all of them, asked for real 3D in full quality, and chose to have all three in one site.
Why it is built this way is in `docs/DECISIONS.md`, and how it works in `docs/ARCHITECTURE.md`. This is what changed, what
the reviews found, and what still needs a real graphics card.

## What changed

- **Home page**: a storm over a poppy field in the dark theme, a sunny street with one painted wall for each project in the
  light one. Same words, same parts, one switch.
- **Project pages** (`/work/…`): new. Each has its working demo, the attack on the left and the detection on the right, and
  the rope of red and blue threads.
- **The maze** has its own page. The CV, the Arabic page, write-ups, privacy and the 404 page wear the new look.
- **Gone**: the carved screen and the renderer that drew it.
- **Not touched**: the API, the security headers, the workflows, and every fact about Mahmoud.

## What the reviews found, all fixed

- **3D code, read once more for real graphics cards**
  1. Rounding could take a power of a number just below 0. Some graphics cards turn that into black squares that flicker.
  2. Phones read depth with low precision, which makes the lens blur step.
  3. Three soft edges were written from high to low, which has no defined result.
  4. A browser that draws only 30 pictures a second to save power looked like a slow graphics card, so the picture lost
     quality for nothing.
  5. A device that needs half a second or more for a picture was never told to stop.

  Tests now cover all five (`shaders.test.ts`, `tuner.test.ts`).
- **Small windows**: on phones held sideways and at 200% zoom, the buttons of the first screen were below the edge and out
  of reach. Such windows now keep the still pictures, and the page grows with its words. "SUPERNOVA" broke into two lines
  at some widths, and leaves stood behind words at others.
- **Contrast**: the contact links were hard to read over the bright part of the cloud in low windows.
- **Copy**: shorter labels on the maze and the demos, and the privacy page says what the theme and the 3D store.
- **Search**: project pages describe themselves to search engines as software he contributed to, because they are team
  builds.
- **Security**: no finding. The headers and the API are the same as before. Outside text still reaches the page only as
  text. The new files come from the site itself, so the content policy did not have to open up. New packages: three.js and
  two fonts, all pinned.
- **The storm close up**: single blades of grass next to the lens crossed the whole picture like a post and two scratches.
  Grass within reach of the lens now stays short.
- **The picture for shared links**: his name was hard to read on the bright cloud. It has the same soft shade as the page.

## Speed

- A page needs at most 9 KB of script (gzipped) before the 3D. The 3D adds about 140 KB of shared script, and between 7 KB
  and 1.1 MB for each world. All of it loads after the page is done, and only where a graphics card can use it.
- Lighthouse on the built site behind the local Worker: 100 in every category for the home page and a project page (phone
  and desktop), and for the maze, the CV and the Arabic page (phone). It measures the page with its still pictures,
  because the machine has no graphics card.

## Checks on the final version

- Lint, types and build pass, and so do 404 unit tests.
- 56 browser tests pass against the real Worker, run locally. They open every page in both themes, look for sideways
  scrolling at 1440, 820, 390 and 320 pixels wide, and check accessibility at desktop and phone width. They also run the
  demos and the maze, and draw each world. A message in the console fails them.

## Not checked

- **How it looks and how fast it runs on real graphics cards and phones.** The pictures here were drawn without one, by
  the same code. The engine lowers its quality by itself when a device is slow, but Mahmoud is the first to see it move.
- Anything that needs a live address: loading over the internet, link previews, and the live Discord, Hack The Box and
  TryHackMe details.
