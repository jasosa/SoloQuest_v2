# Encoding the 14 official quests

Goal: each quest of the core Quest Book becomes `src/content/quests/qNN-<slug>.json` (format: `QUEST_FORMAT.md`), exact in positions and effects, with notes in our own words.

## Copyright guard

- Never paste Quest Book or rulebook sentences into the repo. Paraphrase each note so the effect is exact but the wording is ours. Keep names (Verag, Ulag, Sir Ragnar) and numbers (gold, Body Points).
- Rendered map pages live in `reference/maps/` (git-ignored). Do not commit images or PDFs.

## Tools

- Source PDF: `C:\Users\Juanan\Documents\Games\Heroquest\01_Rules\Official\HEROQUEST_CORE_QUEST_BOOK.pdf` (19 PDF pages; quest N is on PDF page N + 2, e.g. quest 1 on page 3, quest 14 on page 16).
- Rendering needs Poppler (`pdftoppm`). On Windows: `winget install oschwartz10612.Poppler` or `scoop install poppler`, then `npm run render:maps` (if `pdftoppm` is not found, add `%LOCALAPPDATA%MicrosoftWinGetPackagesoschwartz10612.Poppler_Microsoft.Winget.Source_8wekyb3d8bbwepoppler-25.07.0ibrarybin` to path and restart the terminal) (`npm run overlay -- N [--grid]` draws the quest on the scan; writes `reference/maps/qNN.png` at 300 dpi and a crop of the map frame).
- Board geometry is already extracted: `src/content/board.json` (from the blank map, PDF page 17). Map frame on a 150 dpi page render: about x 200..1310, y 120..920; a cell is about 41.3 px at 150 dpi.
- Notes text: `pdftotext -layout` on the quest book gives the note text to paraphrase.

## Steps per quest (`/encode-quest N`)

1. Render the map page and crop the map. Read it at a size where one cell is at least 60 px (zoom in on quarters of the map).
2. Rock: list fully dark rooms in `rock.rooms`, dark corridor cells in `rock.cells`.
3. Doors, secret doors (on edges), blocked squares (single/double), stairs, furniture (cells), monsters (cell and type), traps (kind and cell), letters and markers (X, XX, numbers, "Cell").
4. Notes: one note per letter + unlettered notes (wandering monster, quest-wide rules, named monster stats). Pick the trigger and effects from `QUEST_FORMAT.md`.
5. `npm run validate`: schema + board checks (doors on real edges between different areas or across a wall, furniture inside one room, no overlap, every letter on the map has a note, start area exists).
6. Overlay check: `npm run overlay -- N` renders the JSON on top of the scan (`reference/overlays/qNN.png`). Look at it at 100%, fix differences. (Frozen Horror: `npm run overlay -- fh N`, see that section.)
7. Walk-through test `src/content/quests/qNN.test.ts`: open the doors in a sensible order from the start, assert what each reveal shows (monsters, furniture, notes fired), and the end conditions.
8. Update the status table below. Ask the owner for a 5 minute review in the editor (underlay mode).

## Monster codes on the maps

Green circles with faces on the quest maps (see the "Design Your Own Quest Adventures" legend, PDF page 17): goblin (big pointed ears), orc (tusks), skeleton, zombie, mummy, abomination (fish-like face), dread warrior (horned helmet), gargoyle (wings). Gold trap symbols: pit (square with cracks), falling block (stones), spear (diagonal lines). When unsure, compare with the legend at the same zoom.

## Frozen Horror quests

File names are `fhNN-<slug>.json` (the pack id is in the quest as `pack`). Rendering and overlay work like the core quests, with an `fh` first argument (quests 0 to 10):

```bash
npm run render:maps -- fh [N ...]   # reference/maps/fhNN.png (whole page, upright) and fhNN-map.png (crop of the board)
npm run overlay -- fh N [--grid]    # reference/overlays/fhNN.png and fhNN-zoom-{nw,ne,sw,se}.png
```

Where each map sits is in the table `tools/quest-import/fh-maps.ts` (PDF, page, turn, grid, all at 300 dpi). Quest 0 is page 1 of the online prelude (letter page, upright, grid corner (349, 482), about 71.6 x 71.8 px a square). Quests 1 to 10 are on pages 8 to 17 of the quest pack: each page is a print spread of 3900 x 3000 pixels with the real page turned a quarter turn, so the tool turns it 90 degrees clockwise (3000 x 3900) before cropping. The squares there are about 82.5 to 83.1 px wide. The grid corner and pitch of each quest were fitted on the grid lines and checked on the overlays (all of them line up within a few pixels). Quests 9 and 10 are the two maps of ONE quest file, `fh09-the-heart-of-ice.json`: `overlay -- fh 9` draws map 1 and `overlay -- fh 10` draws map 2 of that file (`fhFile` in `fh-maps.ts`). `render:maps -- fh` needs Poppler and Playwright's Chromium (it does the turn and crop). Set `FH_BOOK_PDF` or `FH_PRELUDE_PDF` if the PDFs are not in the default folder. The overlay also draws edge doors (iron entry in green, wooden exit in red), tunnel ends (`T` and the design number), board tiles and room tiles. The symbols are in the "Design Your Own" legend of each book. A white L-shaped slab with a cracked corner, with its thick bar along one wall of a square, is a SECRET DOOR on that wall (the book draws them, for example quest 8 at (21,8), (18,17) and quest 9 at (9,17), (18,17), (21,5)). An orange diagonal with a leaf-shaped head is a spear, an orange wavy diagonal with holes is a stalactite, an orange box with a bowtie is a swinging axe, a green hand on a corridor square is the wandering monster trap, green cracked stone is slippery ice (tiles: 1 x 1, 2 x 1, 3 x 1, 3 x 2), a dark textured strip is an icy river, and a cupboard looks like a bookcase without the book. A door symbol on the board edge with the arrow pointing at it is the iron entry, with the arrow pointing away the wooden exit.

| # | Quest | Map | Notes | Validate | Overlay | Walk-through | Owner review |
|---|---|---|---|---|---|---|---|
| 0 | Into the Northlands | done | start, A to G, tunnels, throne | ok | ok (by script) | ok (src/content/quests/fh00.test.ts) | |
| 1 | Xanon Pass | done | start, A to D, Crossbowman question | ok | ok (by script) | ok (fh01.test.ts) | |
| 2 | Trial by Ice | done | start, A to E | ok | ok (by script) | ok (fh02.test.ts) | |
| 3 | The Rescue | done | start, A to E, Gothar | ok | ok (by script) | ok (fh03.test.ts) | |
| 4 | The Glacial Gate | done | start, A to E, cage question | ok | ok (by script) | ok (fh04.test.ts) | |
| 5 | The Deadly Depths | done | start, A to G, B doors question, crypt | ok | ok (by script) | ok (fh05.test.ts) | |
| 6 | The Frosted Path | done | start, A to G | ok | ok (by script) | ok (fh06.test.ts) | |
| 7 | The Halls of Kelvinos | done | start, A to D, living fog | ok | ok (by script) | ok (fh07.test.ts) | |
| 8 | The Search for the Scepter | done | start, B, C, F, G, scepter question | ok | ok (by script) | ok (fh08.test.ts) | |
| 9 and 10 | The Heart of Ice (double quest, one file `fh09`) | done, both maps | start, A to F (map 1), G to M (map 2), crossing, Crystal Key and key door, Gremlin steals the key | ok | ok (by script, `fh 9` and `fh 10`) | ok (fh09.test.ts, tests/e2e/fh09.spec.ts) | |

## Status

| # | Quest | Map | Notes | Validate | Overlay | Walk-through | Owner review |
|---|---|---|---|---|---|---|---|
| 1 | The Trial | done | A to E | ok | ok | ok (src/content/quests/q01.test.ts) | |
| 2 | The Rescue of Sir Ragnar | done | A, B, alarm, cell, home | ok | ok | ok (src/content/quests/q02.test.ts) | |
| 3 | Lair of the Orc Warlord | done | A, B | ok | ok | ok (src/content/quests/q03.test.ts) | |
| 4 | Prince Magnus' Gold | done | A, home | ok | ok | ok (src/content/quests/q04.test.ts) | approved 2026-11-17 |
| 5 | Melar's Maze | done | A to E, gargoyle wake, throne search notes | ok | ok | ok (src/content/quests/q05.test.ts) | |
| 6 | Legacy of the Orc Warlord | done | start, cell, A, B, Grak dead | ok | ok | ok (src/content/quests/q06.test.ts) | |
| 7 | The Lost Wizard | done | A to D | ok | ok | ok (src/content/quests/q07.test.ts) | approved 2026-11-17 (flask text to revisit with Quest items) |
| 8 | The Fire Mage | done | A, Balur appears, escape, XX | ok | ok | ok (src/content/quests/q08.test.ts) | |
| 9 | Race Against Time | done | A to C, stairs | ok | ok | ok (src/content/quests/q09.test.ts) | approved 2026-11-17 (first search of R13 gives 200 gold, later searches draw cards) |
| 10 | Castle of Mystery | done | start, A, B, door teleport choices | ok | ok | ok (src/content/quests/q10.test.ts) | approved 2026-11-17 (B: any hero who enters may take the gold; A: the ring replaces the card) |
| 11 | Bastion of Dread | done | A to C, gargoyle wake and disarm | ok | ok | ok (src/content/quests/q11.test.ts) | |
| 12 | Barak Tor: Barrow of the Witch Lord | done | A to E | ok | ok | ok (src/content/quests/q12.test.ts) | |
| 13 | Quest for the Spirit Blade | done | A, B, falling-block squares, stairs | ok | ok | ok (src/content/quests/q13.test.ts) | |
| 14 | Return to Barak Tor | done | A, Witch Lord placed and dead | ok | ok | ok (src/content/quests/q14.test.ts) | approved 2026-11-17 |

## Known special mechanics (must be covered by the walk-through tests)

| Quest | Mechanic |
|---|---|
| 1 | No traps, no secret doors (Zargon info). Mummy C rolls 4 attack dice. |
| 2 | Sir Ragnar alarm: reveal all, open all doors; Ragnar NPC (2 BP, 2 defend, moved with 1 red die); chest A poison needle (1 BP); no search in the cell. |
| 3 | Ulag stats; armory staff (A); cupboard gold + potion (B). |
| 4 | Three locked chests (A), carried one per hero, 1 red die movement while carrying. |
| 5 | Gargoyle B dormant until the next door opens, cannot be harmed until it acts; chest C gas trap (2 BP); E throne: secret door found by treasure search, not by secret door search. |
| 6 | Start in "Cell", no equipment or spells until room A is searched; Grak stats and spells; stairs B end. |
| 7 | All Dread warriors +1 defend; C needle trap (2 BP) + purple potion (hero turns to stone 5 turns); D Wardoz zombie, papers after he dies. |
| 8 | Balur stats, fire immune, six spells once each; escape to XX, placed only when that room's door opens. |
| 9 | Start in room A; two chests B (R13) and one chest C (R14); C gas trap (3 BP) + Elixir of Life. |
| 10 | Every door teleports (2 red dice to numbered squares); landing on a figure costs 1 BP; one door per turn; mine B fool's gold; A ring after both Dread warriors die; ghost instead of wandering monster. |
| 11 | Bounty per kill (text); gargoyle B wakes if chest trap springs; disarm tells what would have happened; C Dread warrior's sword. |
| 12 | False doors A; C falling block collapses after the last hero passes; D Witch Lord wakes when the first hero enters; only the Spirit Blade harms him. |
| 13 | Falling-block squares: roll 1 red die (4-6 = 1 BP, helmet: only 6), not blocking, no tiles. |
| 14 | Witch Lord stats, fear twice, Spell Ring on death. |

## Open questions

Raised by the rules-referee audit. Nothing changed; the owner decides.

1. [proposal] Q2 alarm: the note uses `openAllDoors`, so every door on the board stands open for the rest of the quest. Check that this is what the book means by the alarm, and whether the secret door s1 at (8,12)/(8,13) should stay hidden.
2. [proposal] Q4 chest room: the book does not say what a treasure or secret door search in the chest room does. Decide whether searching there should draw a card or say nothing.
3. [proposal] Q5 throne at (4,7): after the key slides it aside, the throne is still drawn on its square. `replaceFurnitureWithDoor` would remove it but also opens s1 at once and reveals R08, which the book does not say. A plain "remove furniture" effect is missing.
