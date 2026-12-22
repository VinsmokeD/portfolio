# Decisions and feedback

What Mahmoud asked for, approved and turned down, and what we decided, so that nobody repeats a rejected direction.

## His standing wishes

- "Very high quality, highly crafted." Decide design and engineering ourselves and keep innovating.
- **No running cost**: "I don't want to have any cost or budget to run this."
- Copy: "remove any unnecessary text or phrases, keep it clear and clean, no distraction and philosophizing."
- Open to all roles, remote or on-site. Include CDR Radio and his other GitHub projects; drop PaySecure.
- Live Discord, Spotify and Apple Music status; Hack The Box and TryHackMe profiles.
- Use every relevant skill and plugin on every piece of work (14 Dec). Follow Anthropic's official Opus 5.6 prompting
  guide in all of it (22 Dec).

## The look

| Version | What he said                                                                                                     | What it taught                                       |
| ------- | ---------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| v1      | Liked the first pass and the innovation                                                                          | Keep it cinematic and explorable                     |
| v2      | "Still looks a bit goofy"                                                                                        | Nothing playful or cartoonish                        |
| v3      | "Textures look like Minecraft"                                                                                   | No blocky or low-resolution surfaces                 |
| v3      | "It doesn't need to look like the screenshot I gave you, make something better"                                  | Original work, not a copy                            |
| v4      | "Looks Lego'd up"                                                                                                | No boxy shapes                                       |
| v8      | "Two very distinct themes with no inspiration"; "colours so faded, like playing a game on minimum graphics"      | One coherent look, vivid colour, high fidelity       |
| v11     | "I don't want mountains, just a great clear horizon"                                                             | No mountains                                         |
| v12     | "Fix the character that looks like an alien and fix the red ground"                                              | A person must be built on a real body, and look calm |
| v14     | "OK, continue"                                                                                                   |                                                      |
| v16     | His own panels, project pages and Arabic text on the meadow (16 to 18 Dec, branch `design/portfolio-v16`)        | His projects are worth reading in Arabic too         |
| v17     | "I didn't like, rework again and improve all and enhance all, make it perfect" (22 Dec, on the carved screen)    | One brown object in a dark room is not what he wants |
| v18     | "I like them all, but I want real full quality graphics and 3D full" (22 Dec, on three looks as moving pictures) | Real 3D that reacts, not a film                      |
| v19     | "All three in one site" (22 Dec, on the same three looks in live 3D)                                             | Version 20 below                                     |
| v20     | "It runs like 2 frames and very low textures … just keep it flawless clean aesthetic" (22 Dec, live 3D)          | Smooth and finished comes before live 3D             |

## Version 21: pictures of film quality, one clean page (22 Dec 2026)

Version 20 looked good in our own still pictures, which were drawn slowly and carefully, and bad on his computer, where the
same worlds had to be drawn 60 times a second. He saw about 2 pictures a second and rough surfaces. He is not the only
visitor without a strong graphics card: most recruiters open a link on an office laptop. So the looks he chose stay, and
the way they are made changes.

| Decided                                                            | Why                                                                                                                                       |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Every picture is path-traced once, at full size                    | Minutes for one picture instead of a sixtieth of a second. Real light, real blur, no rough edges, and the same on every device.           |
| No 3D library, no live worlds                                      | Nothing that can stutter. The scripts of the home page went from about 200 KB to under 9 KB.                                              |
| Movement only as a layer on top of the finished picture            | It can only add. Where it is not perfectly smooth, the still picture stays.                                                               |
| One layout and one pair of typefaces for both themes               | "Clean" for him means one design. Now only the colours and the pictures change with the theme.                                            |
| A real object for each project                                     | It says at a glance what the project is about, and it gives five projects one style.                                                      |
| Fewer parts: the separate statement and the painted walls are gone | Every part that stays has a job.                                                                                                          |

The person stands on MakeHuman's free body (CC0) with our own coat and hair. The clouds of both skies come from a small
renderer written for them, everything else from Blender. No paid tools and no AI image generation.

## Version 20: three worlds, one site (22 Dec 2026, replaced by version 21)

After version 17 we stopped guessing and showed him three finished directions on one link. His own reference picture and
his version 16 share one thing: a single film-like picture that fills the screen, with a huge sky and one strong colour.
All three looks do that, each with an idea about him. He liked all of them, first as moving pictures and then in live 3D,
and chose to keep all three: Storm as the dark theme, Daylight as the light theme, the rope on the project pages.

| Decided                                                                       | Why                                                                                                                                                  |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| The themes share every word, the order, the bar and the buttons               | In version 8 two unrelated themes fell apart. Here it is one page in two kinds of light.                                                             |
| The first visit follows the visitor's system setting, and a switch changes it | Nobody has to choose, and both looks are one press away.                                                                                             |
| Each security project has a page of its own                                   | The demo gets room, the rope can stand between attack and detection, and a project can be shared as a link.                                          |
| Attack on the left in red, detection on the right in blue                     | Kept from version 17. It shows the pairing that makes him different.                                                                                 |
| In the street, headings are paint on the wall and the HTML lies under it      | They catch light and shadow like the wall does, and screen readers, search and copying still work.                                                   |
| three.js for buffers and loading, our own shaders for everything that is seen | Three worlds need instancing, volumes and shadow maps. The library is free, well tested and only loaded where a graphics card can use it.            |
| Still pictures first, the live world fades in                                 | The page is complete at once. Phones on slow lines, old machines and visitors without WebGL see the same picture.                                    |
| The engine picks the quality by measuring its own speed                       | A name of a graphics card says little. Five levels, from 2 pixels for each CSS pixel down to 0.7, and back to the pictures if even that is too slow. |
| Low windows keep the pictures                                                 | On a phone held sideways or at 200% zoom the words do not fit beside a wall. The page then grows with its words.                                     |
| The carved screen, its room and its sky are gone                              | He did not like them. The maze stays, on its own page.                                                                                               |

What still holds from it: the choice of the three looks, pages for the security projects, and attack on the left with
detection on the right. The live worlds, their engine and three.js are gone.

## Version 17: the logo becomes the site (22 Dec 2026, replaced by version 20)

What still holds from it: the working demos, the playable maze, the printed CV and the smaller API. The carved screen and
the WebGL2 renderer written for it are gone.

The meadow was a beautiful backdrop that said nothing about him. The logo already did: a mashrabiya screen lets you see
out without being seen, which is what attack and detection are about, and his is also a maze with one way through. So the
site became that screen, carved in walnut with the M in bone, at night.

| Decided                                                                                                                       | Why                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| One object, four places to stand                                                                                              | One theme by construction. Each view has a job: the name, the two sides of the work, the maze, the shadow at the end. |
| Attack left in red, detection right in blue                                                                                   | Shows the pairing that makes him different, on every project.                                                         |
| Working demos instead of a fake terminal                                                                                      | A recruiter can run a password spray and see a real rule fire. It proves the skill the CV claims.                     |
| The maze replaces the hidden CTF                                                                                              | Everybody can play it, and it teaches the same idea: move without tripping the rules.                                 |
| Own WebGL2, no three.js                                                                                                       | About a ninth of the JavaScript, and full control of the light.                                                       |
| Kufam and Hanken Grotesk                                                                                                      | Kufam was drawn for Latin and Arabic together.                                                                        |
| A one-page CV printed from the page                                                                                           | Selectable text that hiring systems can read, instead of a picture made in the browser.                               |
| Removed: poppy field, figure, nebula, glass orbs, repository stars, code columns, photo mode, sound, terminal, paid AI option | None of them helped a visitor understand his work, and each one cost weight, upkeep or coherence.                     |

From version 16, which stays untouched on its branch, this one carries over his Arabic project texts (`/ar/`), the
address hash that changes every day, and three guards in the API: no caching by default, no storage writes from a flood,
and a time limit on the guide's answers.

## The brand

| Mark                      | What he said                                                                                                                      |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| "The Crossing" (an eye)   | Rejected: "the eyes seem sussy Illuminati"                                                                                        |
| A seven-point star        | Removed with it. No stars of any kind since.                                                                                      |
| "The Breach"              | "I want something cooler, more deep"                                                                                              |
| Fault, Static, Meem, Fold | "So simple. Make it deeper, more complex and with meaning"                                                                        |
| **"The Screen"**          | **Approved 7 Dec**: "go with it, and inspire the rest of the website with a slight touch of mashrabiya and Jordanian/Palestinian" |

Also learned: square Kufic of محمود reads as religious tilework, and a red tapering tail reads as a knife.

## Confirmed by him

His name and its Arabic spelling, email, LinkedIn, Hack The Box and TryHackMe profiles, both internships (Green Circle
2025-26, Hayyan Horizons 2026), open to all roles. What is still unknown is in `docs/PLAN.md`.
