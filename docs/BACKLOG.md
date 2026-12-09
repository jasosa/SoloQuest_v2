# Backlog

Milestones in order (see `IMPLEMENTATION_PLAN.md` section 9). Tick a box only when its tests pass. Add tasks you discover under the right milestone.

## M0 · Setup and board

- [x] `git init`, `.gitignore` already in place; first commit with the harness
- [x] Vite + React 18 + TypeScript strict, ESLint, Prettier (2 spaces, single quotes, semicolons)
- [x] Vitest, Playwright (tablet project 1194 x 834, touch)
- [x] vite-plugin-pwa (offline shell, installable)
- [x] npm scripts from CLAUDE.md (`dev`, `test`, `test:e2e`, `lint`, `typecheck`, `validate`, `render:maps`, `overlay`); `overlay` is a stub until the quest schema (M1)
- [x] Move `docs/board.json` to `src/content/board.json`; typed loader; test: 22 rooms, sizes, R15 L-shape, corridor ring
- [x] Design tokens and fonts from `design/play-a/` into `src/ui/shared/` (CSS variables, Bonum + Pagella)
- [x] SVG board renderer: grid, rock hatch, walls derived from areas; state switch via `?state=` for screenshots, like the prototype
- [x] `tools/quest-import/render-maps.ts` (pdftoppm wrapper, crop of the map frame); checked on quest 1, crop shows the full 26 x 19 frame

## M1 · Engine core

- [x] Quest schema (Zod) + loader + migrations stub (`QUEST_FORMAT.md`)
- [x] Board model: areas, edges, walls, doors on edges, rock, blocks
- [x] Line of sight (center to center, corner rule) with ASCII-map tests, incl. the corner-through-open-door case
- [x] Game state + events + reducer + undo (drop last event) + seeded RNG
- [x] Reveal: open door (room / corridor), look from square; doors, blocks, monsters, trap "?" revealed
- [x] "Look from here" hint: squares where board geometry (ignoring rock) shows unseen corridor squares
- [x] Follow-ups from the M1 review: the validator checks are done (`noEquipmentUntil`, objective monster ids, `monsterType` shape, trap and door overlaps with blocks and furniture, block id collision with generated `bN` ids). Door touched only by a block in `revealRoom`: tested in `revealArea.test.ts`
- [x] Secret doors: the search event must add the door to `seenDoors` (M3); `addSecretDoor` effect too (M4)
- [x] Rooms are all or nothing (decision 14): sight into a room reveals the whole room; test over random event sequences
- [x] Autosave of the event log (IndexedDB) and resume (`src/persist/saves.ts`; wiring into the UI happens in M2)

## M2 · Play loop v1

- [x] Quest select + team select (1 to 4 heroes)
- [x] Play screen layout (title band, board, right column) as in the prototype
- [x] Margin note component (beside in the upper half, above in the lower half)
- [x] Open door with ink reveal animation; look from here; stamp-in tokens; roster
- [x] Monster callout: stats, wound/heal (Body > 1), slain
- [x] Undo, toasts, reduced motion
- [x] Quest 1 fully encoded by hand (needed to test M2..M5)

## M3 · Searches and traps

- [x] Treasure search: hero picker, once per hero per room, monsters-in-room guard + override, special note or "Draw a treasure card"
- [x] Wandering monster: card with placement rules (next to the searcher, attacks at once; else closest square, acts next turn), roster entry without a square
- [x] Secret door search (room / corridor line of sight), found doors appear closed, note overrides
- [x] Traps house rule: jump / disarm (Dwarf, tool kit) / step on, die result input, spring effects by kind, sprung pit tile, falling block = permanent block
- [x] Chest traps: spring before the search result


## M4 · Notes engine

- [x] Triggers, conditions, effects from `QUEST_FORMAT.md`
- [x] Read notes leave their letter on the map (tap to read again) and in the journal
- [x] Square markers (neutral glyph, "A hero is here") and "A hero enters" on areas with `areaEntered`
- [x] Objectives panel, end quest screen (goal check, rewards as text)
- [x] NPC chip (Sir Ragnar)

## M5 · Zargon's turn

- [x] Weights, rule draw, tie list, plans, grudges (`ZARGON_AI.md`), deterministic per turn
- [x] Zargon page: priority list (grouped identical orders), "Who can it reach?" mode, done per entry, end turn
- [x] Special rules per monster (dormant, invulnerable until acts, stone, extra dice, moves 1)
- [x] Casters: one random spell the players confirm, spell use tracking (decision 31)
- [x] Turn counter effects (`zargonTurn` triggers, stone countdown)

## Small changes (owner requests, 2026-11-13)

- [x] "Look from here" is offered only on squares with the eye symbol (the `lookHintCells` squares). Other seen corridor squares get no look option; the engine should refuse `LOOK_FROM` elsewhere too, with a test
- [x] "Search for secret doors" does not ask for a hero (same as the chest trap search): drop `hero` from `SEARCH_SECRET_DOORS` in the engine, the event schema and the UI sheet
- [x] Furniture shows a note with its name (for example "Weapons rack"). It must work by tap on touch screens and phones, not only by hover; on a desktop, hover shows it too. Keyboard: focus shows it. The chest note already exists, so it gets the name too. Names come from the furniture type, no book text

## M6 · Editor

Slices (in order; each ends green with tests and a commit):

**Slice 1: foundation and board tools**
- [x] Editing model in the engine: pure operations on a quest draft (rock, doors incl. secret/false, blocks, furniture with footprint check and rotate, monsters, traps, markers, start, stairs), id generation, structured validation issues, empty quest template
- [x] `.hqquest.json` export and import with migration and readable errors (`userText` never exported)
- [x] User quests in IndexedDB (list, save, delete, draft autosave); [ ] Editor entry on the quest select screen (with the shell UI)
- [x] Editor shell UI (tools left, board center, inspector right, history undo/redo) and the board tools; Editor entry on the quest select screen

**Slice 2: inspector and notes**
- [x] Engine ops for the inspector and note builder (`updateMonster`, `updateTrap`, `setFurnitureLetter`, `addNote`, `updateNote`, `setNoteText`, `removeNote`, `lettersMissingNotes`, `notesWithoutLetter`)
- [x] Inspector (monster name, overrides, traits, spells, state; trap kind and effect; furniture letter; door kind)
- [x] Editor checks (decision 64): false doors block reachability, stacking rules in ops and validator, redundant rock cell warning
- [x] Note builder (trigger picker on the board, conditions, effects, live check that every letter on the map has a note)

**Slice 3: verification tools**
- [x] Reference underlay (load image, 4-corner align, opacity), local only
- [x] Validation panel with jump to the element; playtest with a "Zargon view" (shows everything)
- [x] Import/export in the UI; Quest 1 recreated in the editor equals the bundled file (done when)

Open: "monster count vs box inventory" validation needs the miniature counts of the owner's box (not in the repo).

## M7 · The 14 quests

- [x] Overlay tool (`npm run overlay -- N`)
- [x] Quests 1..14 (each: map, notes, validate, overlay, walk-through test, owner review; status in `QUEST_ENCODING.md`). Owner review done 2026-11-17 for all 14.

## M7b · Playtest feedback (plan: `FEEDBACK_PLAN.md`, decision 66)

Do these before M8 polish. Quest owner review (M7) comes after step 8.

- [x] Step 1: README and backlog reconciled, slain monsters leave the roster, `zargonInfo` removed from format and quests, marker visibility `editor`
- [x] Step 2, quest data pass (all items done, audit 2026-11-21 in FEEDBACK_PLAN section 8; only the double-block check with the owner is left, see Step 6) (done so far: start note in every quest, Q2 helper text, Q3 spoilers, Q5 gargoyle and secret wall texts, Q6 and Q9 all heroes escape, Q7 note D check, Q8 XX and Balur text, Q12 falling rock as a note. Q6 and Q9 stairs buttons now wait for the stairs room. Q7 note A now fires on the first Dread warrior seen (new `monsterSeen` trigger, no map letter) and D5 is a Gargoyle (a different monster type; there are 4 Dread warriors). Q5 throne is furniture again (a throne may stand on a secret door). Q9: one search gives both chests, no change. Q10: doors never open (repeatable door button `A hero goes through`, no reveal beyond the door) and `endText` shows the gold note after every ending. Waiting for step 3: Q5 throne, Q7 note A and D5 label, Q9 note B chests, Q10, Q11; Q6 roster codes with step 5): quests 2, 3, 5, 6, 7, 8, 9, 10, 12 as in the plan section 5; a start instruction in every quest; no repeated rewards or spoilers
- [x] Step 3, engine and format (done, audit 2026-11-21): `monsterSeen` trigger, conditions on manual triggers, `allSeenKilled` objective rule, rock-door exception for `doorTeleport`, throne next to a secret door, objectives with their own `done` triggers
- [x] Notes refactor, engine slice 1 done (conditions `areaRevealed`, `doorOpened`, `monsterSeen`; objective `done: { when }` and `confirm` with `CONFIRM_OBJECTIVE`; editor condition forms). Note `target` field and `noteTarget()` done too. Goal confirmations of quests 2, 4, 6, 9, 13 now use objective `confirm` + `confirmWhen`. Quest sheet built (title band goal line and chips, `eventLog`, `startTexts`, side column without goal, journal and Quest actions). "For this quest" in the margin notes of doors, rooms, traps, chests and monsters is built (`elementQuest`), with room labels for rooms that have a button. Quest 12: the square C ring shows its message and button together, no note and no letter (manual notes can have a `hint`), and a ring hides the eye glyph and offers "Look from here" itself. Quest 12: the painted doors have no note (only the "cannot be opened" toast) and the square C button belongs to its square (`target` kind `square`). Editor: the Actions section of the inspector is built (list, add chips, Belongs to, Show it, Detach, hint and repeat of buttons). Zones (decision 68): schema, `zoneEntered` trigger, `ZONE_ENTER`, labels in play, validator and editor operations are done. The editor has no notes any more: Actions tab, one Add action button and the action popup (Applies to, When from the compatible triggers), the Zones tool, editable markers and the quest start message as an action of the quest are built (decision 68). The `questEnds` trigger is done (decision 71). Audit 2026-11-29: the light veil (Zargon sheets), furniture elements, Q12 doors and square C, Quest sheet, room labels, editor Actions section are done, and all 20 manual notes have a target. Element detail sheet built 2026-12-09 as a "Details" row in the margin note (decision 127, proposal, to confirm with the owner; `elementDetails.ts`, `DetailsRow.tsx`, `tests/e2e/details.spec.ts`). Still open: the validator rule of FEEDBACK_PLAN 8.2 ("a manual note with an element name needs a target"): not built, a blanket "every manual note needs a target" breaks quest-wide Quest sheet buttons, which are by design; needs the owner to say what counts as "an element name"
- [ ] Refactor the notes system around quest elements (needs a design pass with the owner first; plan sections 3.2 and 3.3 are only a first idea): an action (trigger, optional conditions, effects: message, reveal, place monster, question, counter) belongs to a door, furniture, monster, trap or marker instead of a board square or a free-floating note. Square and area triggers stay with a visible marker. Objectives get their own triggers and conditions, no helper note. Proposal: `NOTES_REFACTOR.md`. Decide the format (data model, migration of the 14 quests), how play shows element actions (tap the element), and how the editor edits them. Replaces the "actions on elements" part of step 7 and the Quest actions rework
- [x] Quest 12 painted doors (done: trying one shows a real note, confirmed by the owner 2026-11-18; the old text follows): today trying one only shows the toast "This door cannot be opened." Replace the toast by a second, real note (message sheet, logged) saying the doors cannot be opened. It needs a way for a false-door attempt to fire a note (a trigger such as `doorTried` with a list of doors, once). No letter on the map.
- [x] Step 4, messages (done; "Things to confirm" became confirm buttons under their objective, owner choice): message sheet for every triggered text, Quest sheet (start text, objective, notes read, actions), start sheet, journal as the full log, less scrolling, "Things to confirm" block apart from "End the quest"
- [x] Rework the Quest actions block of the side panel (done: no sidebar block; objective confirms sit under their objective in Quest Info, loose buttons are "Quest actions" there; End quest stays apart) (owner does not like it): decide where manual buttons live (on the board element they belong to, or a Quest sheet), how they are named, and how they differ from End the quest. Plan section 3.3 is a first idea, not final; ask the owner before building
- [x] Step 5, monsters (all done, see 5b and decision 71; done: special flag with ring and star, abilities library and quest abilities, tooltips, margin note, Zargon special rules, 8 named monsters marked special; editor for special and abilities is built; open: behavior prompts (waits for, goal), Add monster and wandering monster with a square): special mark and tooltips, abilities library (quest extras, editor builder), dormant and waiting prompts
- [x] Designer slices 1 and 2 (decision 70): spells as data and the caster flow; abilities and spells as dropdown lists with popups in the monster inspector
- [x] Designer slice 3 (decision 70): browser library (IndexedDB) with export and import, quests keep copies of what they use
- [x] Designer slice 4 (decision 70): enemies as data (`enemyDefs`, `monster.enemy`, letter, picture), Designer screen and tab (core items read only, Mine, Copy, Used in, Token), start screen, editor tabs Quest / Map / Actions / Monsters / Designer
- [x] Add a monster in play with a square; a wandering monster asks for its square (decision 71)
- [x] `questEnds` trigger: notes shown in the end dialog (decision 71)
- [x] Monster behavior prompts (decision 71): Waits for, Goes toward, in the Monsters tab and on the Zargon order
- [x] Step 5b, added monsters (done): "Add monster" and wandering monster ask the players for a square; the token is drawn static, can be slain, acts on Zargon's turn, highlighted as new
- [ ] Step 6, map: done: Reveal what is here, rebuilt from Show room (event `REVEAL_AREA`, `revealArea.test.ts`, `revealarea.spec.ts`, decision 95), highlight on additions (blocks, secret doors, monsters), trap hit area. Left: double blocks in wide corridors need an overlay check with the owner, quest by quest

- [x] Designer polish (done: Quest tab "Start room" field, companions from the Library into a quest as characters, copies of enemies, abilities, spells and companions can be updated from the quest editor and from the Designer ("Update in all quests"), also a copy under a free id through its `libraryId` (decision 117), and the Library-only `core` flag no longer makes a copy look different; nothing else open here, the hero image in play moved to Texture packs): Quest tab "Start room" field, companions used by quests, Designer items that change keep quest copies in step (a quest keeps its own copy by design)
- [ ] Step 7, editor (audited 2026-11-20: DONE are actions on doors, furniture, monsters, traps, markers, zones and squares (Actions tab, Applies to), objective triggers (`done` and `confirm`), the ability builder (popup); OPEN, need an owner decision: admin edit of bundled quests kept as a draft until replaced; custom trap symbols dropped for now, owner 2026-11-29)
- [ ] Step 8, owner review round, one quest at a time with the overlay

## M7c · Quests review (owner, 2026-11-17)

General, quick fixes
- [x] Open door dialog: replace the "open is free..." text with "Free action"
- [x] Search when all 4 heroes already searched: ask "All heroes searched already, search anyway?"
- [x] Corridors: show the eye (look from here) only on crossing squares
- [x] Confirmation before slaying a monster
- [x] Monster popups: show stats under Special
- [x] Quest button renamed Quest Info
- [x] Quest intro readable inside the quest (Quest Info, "About this quest")
- [x] Popup when an objective is achieved
- [x] Trapped chest: show the trap first, then after Done the search; if the search for treasure springs the trap, drop the "search for traps in the chest" option

General, need a design decision first (ask owner)
- [x] Action panel split by scope: Element (actions of the element, maybe none), Room (clear labels, e.g. Search Room), Quest (clear labels). Furniture click must not show Search Room as an element action
- [x] Spell flow (decision 72): show the spell and its questions; No shows the alternative spell (if any); No again shows regular movement. Make questions concrete (e.g. "Is a hero with high attack in sight?"). Clarify move/cast order per spell
- [x] Designer (done: a spell defines its own situations, `situations` in the spell, in the quest spell popup and the Library spell card; validation in the schema and the editor; shown on the Zargon order; no app check, see ZARGON_AI.md): let the owner define situation tags and their questions for spells (a tag is a short id plus a concrete question and an optional app check), not only pick from the fixed list. Today the 16 tags and their texts are fixed in `src/engine/data/spells.ts`; a spell can only have its own single question.
- [x] Designer: make monster profiles editable (the plan text, whether it sometimes moves back, and the target weights per monster type), like abilities and spells. Today profiles and weights are fixed in `src/engine/zargon/weights.ts` and `texts.ts` (decision 74).
- [x] Behaviors: "Block doorway" is unclear and is the same for every monster type
- [x] Board zoom: pinch gestures and numeric controls

Per quest
- [x] Q1: Mummy is a special monster
- [x] Q2: Sir Ragnar companion full stats (e.g. Movement Dice 1, Attack Dice N/A)
- [x] Q3: furniture in R14 is a chest, not a throne
- [x] Q5: searching for traps in the throne room and the adjacent room gives the regular "no traps found" message (find how to do it in the editor); corridor outside the central room (skeleton and trap) blocks the board, no "look from here" after the trap springs; change the Gargoyle wakes message
- [x] Q6: Grak still in the wrong place; quest not editable (furniture f-stairs, letter B has no note); Grak popup must not show the staff/cloak trait text nor "This turn it casts no spell"
- [x] Q8: Balur uses escape as first or second spell (quest defined); leave nothing on the map where he stood after he escapes
- [x] Q11: trap disarmed message is addressed to the players, fix wording; objective also includes escaping by the stairs
- [x] Q12: false door shows a result sheet like the already-searched chest, not a toast (a logged quest note with a `doorTried` trigger is still open, see the Quest 12 item above)
- [x] Q13: start message with "the six marked falling-block squares" removed (each marker keeps its rule)
- [x] Q13: editor changes still show the old version in play (the quest list now plays the editor draft when there is one; unsaved edits count)

## M8 · Polish

- [x] Polish from the M6 slice 1 review (done): a note when the draft cannot be stored ("This device cannot keep a draft..."), the title field goes back when an empty rename is refused, Backspace-delete only on the board and never while a dialog is open, store errors on the editor start screen (create, import, delete), a visible focus ring on the file chooser. Not done on purpose: "editor chip text 14 px" (the owner asked for smaller type, see DESIGN.md), and a `setNumber` operation (the quest number stays fixed unless the owner asks)
- [x] Polish from the M5b review (done): one `useModal` hook for every dialog (Esc stack with the latest `onClose`, margin notes and the quest sheet join it); the "All heroes have fallen" card shows once and stays away after it is dismissed, until an Undo and a new fall
- [x] Polish from the M5 review (done): the Zargon dialog moves focus into itself when it opens; the old `rgba(110, 31, 42, 0.08)` tint no longer exists
- [x] Polish from the M4 review (done): Tab is trapped inside dialogs and focus goes back to the opener (`modal.spec.ts`); long toasts are cut with a "More" button that opens the whole message, and stay longer; the dialog veil is the token `--veil`; the re-read sheet is reset when an Undo takes its note away. The unit test for a pending choice after note sheets is covered by the e2e test "a choice must be answered" in `notes.spec.ts`
- [x] Polish from the UI review (decision 77): contrast tokens (done: `--green` darkened to 4.83:1 on paper-2; fallen heroes use `--muted`, 5.25:1; the selected quest card uses ink for small text; `--sel` was fine as a background, 6.5:1; the Start button says why it is off)
- [x] Board squares are 34 px at the default fit on tablet: left as it is on purpose. Squares touch each other, so a square cannot have a bigger tap area; the things that need a finger have 44 px areas already (doors, monsters, traps, markers, zoom and move buttons), and the zoom makes squares bigger when needed
- [x] Prettier on `promptToasts.ts`: clean
- [x] Wake lock (done): the screen stays awake while a quest is played and is let go when leaving it (`useWakeLock`, `wakelock.spec.ts`). Settings are not needed now: the app has no sound, reduced motion already follows the system setting, and the resume screen is the Resume button on quest select
- [x] Accessibility pass (done): axe (WCAG 2.1 A and AA) runs in `tests/e2e/a11y.spec.ts` on quest select and its popups, play (start card, board, margin note, quest sheet, Zargon, end card), the quest editor (every tab and dialog), the Library popups and the texture pack preview; fixed: accessible names that did not contain their visible text (Problems chip and tab, Library kinds), a group without a role, a list with a status role, and low contrast of the small text on a selected row. Focus and Escape are in `modal.spec.ts`
- [ ] Full session test on a real tablet (the owner): a whole quest, the wake lock, the texture pack, a screen reader pass (VoiceOver or TalkBack)

## Zargon spell tags (core, can land before M9)

- [x] Casters: 25% of turns no spell (seeded), the question of each situation tag, at most 3 "no" answers, Escape only with an escape point (decisions 47, 48, 70). Not built: app-checked hurt tags when monster BP are tracked
- [x] Core Dread spell tag table with warnings (`src/engine/data/spells.ts`)

## M9 · Pack layer (decisions 36 to 40, 59 to 61; `PACKS.md`)

Order of work. Each slice ends green with tests and a commit.

- [x] Slice 1: core as a pack: `pack.json` manifests (`src/content/packs/`), the registry with `dependsOn` checks (`src/engine/pack/`, `npm run validate`), a `pack` field on quests, quest number 0 allowed, the `frozen-horror` pack with no quests yet
- [x] Slice 2: the pack in the app: the quest select screen picks the pack (tabs hidden while there is one pack with quests), user quests are in none; the saved game remembers the pack and quest id (`pack` on the save, optional so old saves load), a save whose quest or pack is missing is explained with a Delete link (`orphanSaves`)
- [x] Slice 3: team as a free list (decision 38, details in 88): entries with a kind (hero, mercenary, animal ally) and an owner hero (`src/engine/data/team.ts`); `HERO_DIED` for any entry; the New game popup gets the groups (the four heroes, the alternate Barbarian, mercenaries, the wolf); the quest's `team` rule and the general rules show as warnings, never a block; older saves with a plain hero list load. Left: the note condition "ally in team" (the team is not in the game state)
- [x] Slice 4: targets (decision 39): mercenaries, allies and NPCs in tie lists and target names (`Order.tieNames`, an NPC is `npc:<id>`); `excludeTargets` on a quest (Frozen Horror quest 3 excludes Gothar); `caster`, `grudge` and theft pick heroes only (the thief card says a non-hero target is attacked instead)
- [x] Slice 5: campaign / one-shot (decision 37, details in 89): finished quests, carried flags with one-shot defaults (`flagsIn`, `flagsOut`), the team, campaign settings and the campaign seed, kept per pack on this device (`src/engine/pack/campaign.ts`, `src/persist/campaigns.ts`). The campaign settings have no switch yet (slice 6)
- [x] Start flow (owner, Campaign.pptx, decision 93): Home (Single Quest, Quest Pack Campaign, Continue your last game, Settings), Single Quest (packs from the registry, Other missions, the pack's quests, heroes), Quest Pack Campaign (packs, saved campaigns, heroes for a new campaign, campaign overview with status, heroes per quest, campaign settings), several campaigns per pack (store keyed by id, older single campaign migrated). Replaces the pack tabs, the side panel and the New game popup. e2e updated to the new flow
- [x] Slice 6: settings: Rule hints is per quest (decision 84, done earlier); "No Yeti hug in solo quests" (decision 59) and the pack's campaign settings as switches in the settings popup (decision 91). Left: the Raiment artifact draw (kill notes with the strongest monster of four quests; needs the book)
- [x] Slice 7: the editor Map tab as in the concept (Tools card, board, Element / Problems card, 230 / 290 px columns)

## M10 · Frozen Horror (`FROZEN_HORROR.md`, decisions 41 to 63)

Order of work. Slices 1 to 6 need no book; slice 7 needs the Frozen Horror PDFs in `C:/Users/Juanan/Documents/Games/Heroquest/01_Rules/Official/`.

- [x] Slice 1: the monsters as data: profiles thief, grappler, shooter and passive, `attacks` (several attacks) and `size` 2 on a monster, the `passive` state, `MONSTER_LEAVE` (Escaped, It left) and `MONSTER_WAKE` events with buttons; the 8 generic Frozen Horror monsters as a Core file (`src/content/library/frozen-horror.json`). Named monsters (Krag, Vilor, Kelvinos, Jracksfot, Gothar, Snowdasher) and mercenaries come with the quests, and the Frozen Horror's spells with slice 2
- [x] Slice 2: the special rules as Library abilities (Large, Squeezes through, Two attacks, Diagonal attack, Thief, Bear hug, Crossbow) that the monsters name, and the six Frozen Horror spells with tags and warnings, all in `frozen-horror.json` under the box "Frozen Horror". The wolf ally and the alternate Barbarian wait for the free team list (M9 slice 3); the six random extra spells of the Frozen Horror are a setup choice (decision 47), to do with the quest encoding in slice 7
- [x] Slice 3: trap kinds as data (`src/engine/data/trapKinds.ts`, decision 44) and the hazards: stalactite, swinging axe, wandering monster trap (brings the quest's wandering monsters, `count` on `wandering`), slippery ice, ice slide with its path and the reveal on a good jump or a spring. Left for later: the slide's end effects are text only (no hero positions), the editor cannot draw slide paths yet (slice 7), slippery ice shows as a "?" until slice 4 has terrain, optional decoys go with the settings (M9 slice 6), and a wandering monster CARD placing several monsters is slice 4 (wandering list)
- [x] Slice 4: the board, in sub-slices:
  - [x] 4a: edge doors (iron entry, wooden exit), the start kinds (stairway, tile, iron door), the door start state, end labels, validator, dev fixture `?quest=frozen`. The editor cannot place edge doors yet (slice 7)
  - [x] 4b: door `hiddenUntil` and `lockedUntil` flags, the `removeDoor` effect (editor effect list too), openAllDoors skips them. A note question needs no new feature: it is a `manual` note with a `promptChoice` (see QUEST_FORMAT.md). The editor cannot set the door flags yet (slice 7)
  - [x] 4c: room tiles as a table with a rule text (shown in the room note) and `areaOverrides` that merge two touching rooms (the board of the level is relabeled). Tile pictures and the first-reveal reminder come with textures and Rule hints (4d)
  - [x] Quest 0 (Into the Northlands) encoded for the owner to check, with the `lookFrom` effect, see decision 80
  - [x] 4d: terrain tiles (ice ledge, icy river, chasm) with their rule in the note of the square or room, the Rule hints setting (reminder on first reveal of terrain and room tiles, and the free-movement hint). Rule hints are a per-quest setting (see decision 84)
  - [x] 4e: sight-blocking tiles until a flag (`blocks` on a board tile, the Q0 cage) and the `replaceFurnitureWithDoor` effect (the Q0 throne). Quest 0 uses both
  - [x] 4f: ice tunnels as a quest field with design numbers, drawn on the board, `TUNNEL_USE` (decision 81). The editor cannot place tunnels, tiles or edge doors yet (slice 7)
  - [x] 4g: the wandering monster CARD brings the quest's `count` monsters like the trap (a square per monster, all attack the searching hero at once)
- [x] Slice 5: notes (audit done 2026-11-20): everything in the list already exists: a question on a letter with a hidden part is a `manual` note with `promptChoice` (decision 53, QUEST_FORMAT.md), `removeDoor`, `showDoor` (door `hiddenUntil` plus `setFlag`: no separate effect), `removeMonster` (`setMonsterState` away; `monsterLeft` trigger), `replaceFurnitureWithDoor`, clear a sight blocker (board tile `blocks` with `hiddenWhen` a flag), `crossMap`. Skipped on purpose: `excludeTarget` (and the quest field `excludeTargets`). Targets are heroes only today, because the team list and NPC/mercenary targets (M9 slices 3 and 4) are not built, so there is nothing to exclude; Gothar of Frozen Horror quest 3 stays a note text ("monsters go only for the Barbarian"). Build it with M9 slice 4
- [x] Slice 6: multi-map quests (Q9 and Q10): `maps` and links, crossing as one event (the `crossMap` effect and the `CROSS_MAP` event), the map name in the header, one entry in the quest list. The editor tab per map and the link tool are slice 7
- [ ] Slice 7: editor for double quests is DONE (2026-11-20): a tab per map, New map and Delete map, map name and id, the link tool (join two stairways, refused unless both ends are on stairs), notes scoped to a map (the `map` dropdown in the action form), merged rooms (`areaOverrides`), monster `size`, rules `bounty` and `doorTeleport`; the editor opens the whole bundled double quest (the copy used to take map 1 only). Still open: pack tools, then encode Q1 to Q10 with overlays and walk-through tests (needs the book PDFs); confirm the dark square near F in Q0

## Bugs from the quest 0 review (owner, 2026-11-18)

- [x] The cage of quest 0 (note C) is painted below the room (z-order) until a search happens in the room, and then it appears on top (a tile is now drawn in the same layer as its squares)
- [x] No eye icon ("Look from here") on a square that has a trap, a marker or another piece; the Look from here action stays available in its note when it applies
- [x] Searching for secret doors from a corridor with an enemy in sight does not work; it should behave like Search for treasure in a room (the "monsters in the way" guard with an override)
- [x] Eye icons show on more squares than the crossroads and the squares beside them; and when a crossroad square is occupied the eye must move to the squares beside it
- [x] Popups are sometimes cut (a long margin note is clipped by the screen edge, see the Polar Warbear note)

## Editor changes asked in the quests review (not now)

- [x] Zones: the zone effect disappears after the first interaction (find out what the effect is and why it goes)
- [x] Actions popup appears on top of the existing text (done in the Actions tab: the action sits in a column beside the list; elsewhere it is still a popup). It should work like the monsters one (a panel beside the list, not over the text)
- [x] Monsters and Actions info appear twice: in their tabs and in the side panel. Removed: the map inspector has no Actions list and no monster form (a pointer to the Monsters tab); a monster's actions are in the Monsters tab; a tap on a letter on the map makes or opens its action over the board

## Library layers (decision 76, `docs/LIBRARY_LAYERS.md`)

- [x] Origin (official or fan-made) on library items, badge and card; owner mode replaces LOCK_CORE
- [x] Core files in the repository (`src/content/library/*.json`) with an `expansion` per item, applied at start (add, change, delete)
- [x] Export Core from the Designer in owner mode, and Delete from Core with a warning about the quests that use the item
- [x] Designer scope switch: Core | My library; Used in shows quests
- [x] Expansions on and off for the add menus (quests keep working); the editor's enemy pickers list Core extras
- [x] Copy on edit for normal users (Core read only): "Edit a copy"
- [x] My library exported and imported as a pack file to share (name, author, no Core items, imported as fan-made)

## Texture packs (owner, wanted; plan the next feature with these in mind)

Goal: a user changes the look of play mode by applying a texture pack, for an expansion or a quest. A pack gives images for the board, walls, doors, furniture, monsters, heroes and tokens. See the idea in the owner's reference picture (stone floor tiles, lit walls and torches, wooden doors, 3D-looking chests, round portrait tokens, parchment and wood panels).

- [x] Decision first: decision 78 (drawing only, `.sqtextures` file, stored in the browser, a quest may only suggest a pack)
- [x] Theme layer, slice 1 (floor, corridor and rock pictures; furniture pictures with turn; the built-in look is the default theme; dev `?theme=test`). Slice 2 done: walls, doors, blocks, traps (stairs are furniture; markers stay symbols). Slice 3 done: monster pictures by type on the board token and the roster coin (an enemy's own image wins; heroes are not drawn on the board). Slice 4 done: `.sqtextures` file (zip, fflate), browser storage, Textures dialog on the select screen. Original note: every drawn element asks a `Theme` for its look (floor, rock, wall, door, each furniture type, trap, stairs, token, marker, fog). Today `BoardView.tsx` and `Furniture.tsx` draw them as SVG line art with token colors, so the default theme is the current drawing
- [x] Hero image on a token in play comes with the pack (hero chips stay until then; owner, 2026-12-02) (done, decision 121: slot `team` keyed by team member id for heroes, mercenaries, allies and companions, drawn on the coin of the team strip only; Check, preview sample, Adjust and tests)
- [x] Image slots for all elements, including every furniture type, with a rule for size, anchor, rotation and footprint (a 2x1 table is one image over 2 squares) (done, decision 119: the rule and its table in `docs/TEXTURE_PACKS.md`, new slot `door.falseDoor`, Check warnings for a furniture picture off the shape of its `cells` or not square without `cells`, the preview sample shows a standing piece, a vertical secret door, a standing double block and the false door, and a test fails when a slot has no sample; no slots for markers, fog, selection, stone or dormant monsters by owner decision; hero pictures are the separate line above)
- [x] Dropped by the owner (2026-12-07, decision 122): floor tile variants, wall pieces, rock fill, room lighting and walls with depth. Not planned. The board keeps its current pack slots (floor, corridor, rock, wall, board picture)
- [x] Texture pack file format (`.sqtextures`), import, export, delete and a picker (the Textures link on the select screen). A Settings screen and a preview in the Library are not built
- [x] A quest can suggest a texture pack (decision 78, point 4): a `suggestedPack` id in the quest format, set in the editor Quest tab, shown as a line on the quest card, never forced. Not built: the offer to switch to the pack (needs the pack to be installed and a button)
- [x] Whole-picture packs (decision 79): `board`, whole monster tokens, furniture proportions and stairs corner, single and double blocks, trap kinds, secret door
- [x] Pack authoring help: `docs/TEXTURE_PACKS.md` (format, slots, picture sizes). The owner's personal example pack, cut from the Quest Book, is built by `reference/texture-pack/build.py` and stays in the git-ignored `reference/` folder (never committed or shared)
- [x] Frozen Horror pictures (decision 96): slots `enemy`, `edgeDoor`, `tunnel`, `tile` in the pack format, drawn in play, Zargon view and the editor map; pack `src/content/art/fz-ah-2021.theme.json` over `public/assets/frozen-horror/` (png, precached), included pack in the Textures dialog, applied explicitly (decision 98), `npm run build:pack -- frozen-horror`. Not built: Adjust for tile pictures, a picture for tunnel designs 4 to 9, Magic Ice
- [x] Monster, hero and companion pictures from the pack (the Library already has a per-enemy `image`; the pack gives the default per type) (done: monsters by type, slice 3 and decision 96; heroes, mercenaries, allies and companions by member id, decisions 121, 123 and 124)
- [ ] UI chrome from the pack (parchment panels, wood buttons, gear icon) is a later, separate step: it needs the token colors and sizes to stay readable (contrast, 44 px targets)
- [ ] Performance and offline: images in the PWA cache or IndexedDB, small formats (webp), lazy load, sprite sheets for large packs (decision 120, to confirm). Done: imported packs in IndexedDB as binary (audited, survive reload and work offline, test added), the pack list no longer loads the pictures, a plain message when the device is full, a request for persistent storage, Check warns about a png or jpeg over 300 KB, the preview frees its object URLs. Open: the included pack is fetched as bytes and copied into blobs (could use its precached URLs directly), the included pictures are still png (3 MB; no image tool in the build), pictures are not limited to the slots a quest draws (the browser decodes an image only when it is drawn, the object URLs are cheap), sprite sheets (not worth it at 33 files)

- [x] Pack knobs (done): `scale` (0.4 to 2.5) and `offset` (squares) on monster, door, block, trap and furniture slots, as a file name or `{ file, scale, offset }`; documented in `docs/TEXTURE_PACKS.md`. Original note: `scale` on every slot, also above 1 for tokens (monsters bigger on the board, as in the monster list), and an optional offset `[dx, dy]` (in squares) to nudge a picture; for monsters, doors, blocks, traps and furniture. Documented in `docs/TEXTURE_PACKS.md`, checked by the pack reader. Today only furniture has `scale` (0.4 to 1), and nothing can be nudged
- [x] Pack preview (done): Preview in the Textures dialog (sample board with every slot, checks for soft pictures and a wrong board shape, list of empty slots). Original note: in the Textures dialog, a sample board that shows every slot of the selected pack at real size (board, a room, each furniture type with its footprint, monsters, doors open and closed, blocks single and double, traps), with warnings such as a picture much smaller than it is shown (soft on a tablet), a board picture that is not 26 : 19, or a slot the pack leaves empty. It is how a pack author sees the result without opening a quest
- [x] Adjust the knobs from the app (scale and offset of a picture) in the pack preview, saved into the pack

## Ideas (owner, not scheduled)

- [ ] Quest items: an item a quest defines (for example the purple flask of quest 7) that a hero can be given and that has an action of its own ("drink it") with effects, like any action. The app would keep which hero holds which quest item during the quest. There is no Zargon player, only the players, so what an unknown item does must stay hidden until it is used (the first search says only what the players may know). Needs a new decision first: it adds a small piece of tracking (who holds which quest item) next to the dead-hero fact, so hard rule 2 and decision 32 must be amended by the owner. Also: editor (define items, give them with an effect), Quest sheet or hero chip to show items, undo, and a text for the flask of quest 7 (Q7 note C, now it says the effect up front).

## Tablet test findings (owner, 2026-11-17)

- [x] The new game button was not visible: the screen is now scaled to fit the window (`FitToScreen`)
- [x] Interface too small after the fit, and the Start button too low: select, editor and Designer fill the width and scroll; the Start button is under the heroes
- [x] Zoomed in, the lower part of the board could not be reached: the zoom limits now use the visible board area
- [x] A lot of empty space left and right in a quest: the play screen is drawn as wide as the window, the right column takes the extra width
- [x] More space to the board, and normal text size: the play screen is drawn at the window size and the board is fitted to the map area
- [x] Zoom on the editor map (chips, two-finger pinch and move, wheel)

### M10 follow-ups (2026-11-19, owner feedback)

- [x] Quest settings popup with toggle switches; Rule hints per quest; free-movement hint for every quest (decision 84)
- [x] Quest 0 feedback: tunnel destination highlight, lever as a Yes/No question, leave line, tiles to put on the board (toast, start sheet, room outline), Wolf Mummy picture, chest
- [x] Editor: Board features panel (leave, tunnels, tiles, room tiles, edge doors and start, door flags); export keeps every Frozen Horror field
- [x] Quest list: tabs per pack
- [x] Texture packs: `box` and `extends` (decision 85). Still to do: choose a pack per box (core pack and expansion pack at once), built-in art per expansion as its own layer
- [x] Encode Frozen Horror quests 1 to 8 (map read from the scan, checked by script overlays; the owner still reviews each in the editor). Quests 9 and 10 need multi-map quests (M10 slice 6)
- [x] Editor map: draw and place tunnels, tiles and edge doors on the board (done 2026-11-20: Tiles tool, door kinds and flags in the inspector; the Quest tab keeps only the way out and the texture pack)
- [x] Editor can model the Frozen Horror behaviors (audit table in `FROZEN_HORROR.md`, section 9): `attackOnly`, `passive`, attacks per turn, objective done rules and confirm buttons, wandering count and enemy, characters (NPCs), end text, entry and exit doors in door lists, the general `monsterLeft` trigger, enemy attacks and size in the Designer. The unused `surrendered` leave reason is gone: a surrender is an action
- [x] Editor forms for merged rooms (`areaOverrides`), maps and links of a double quest, monster-level `size`, the rules `bounty` and `doorTeleport` (done 2026-11-20, M10 slice 7)

## Tile limits and fixed sizes (owner, 2026-11-20)

Each Frozen Horror tile has a fixed size and a limit per quest. A tile may lie over two different rooms and over corridors (like the ice cave entrance). The editor (Tiles tool) and the validator should know these limits, warn when a quest has too many of a tile, and offer only the sizes below.

- [x] Ice Ledge: 1 per quest, 5 x 3 squares
- [x] Ice Tunnels: 3 pairs, 1 x 1 each
- [x] Ice Slide: 1 per quest, 1 x 8
- [x] Ice Vault (room tile): 1 of 3 x 2 and 1 of 4 x 3
- [x] Living Fog Room: 1, 4 x 4
- [x] Scepter Room: 1, 4 x 4
- [x] Bottomless Chasm Room: 1, 4 x 4
- [x] Icy River: 1 of 1 x 8 and 1 of 1 x 3
- [x] Frozen Crypt Room: 1, 5 x 3
- [x] Cage Room: 1, 4 x 4
- [x] Ice Gremlin Treasure Room: 1, 4 x 3
- [x] Frozen Horror Throne Room: 1, 6 x 5
- [x] Ice Cave Entrance: 1, 6 x 5
- [x] Check what the engine and the bundled quests do today against these sizes and limits (several quests use other footprints, for example slippery ice and the cage at 2 x 2); decide what changes in the data, in `roomTiles.ts` and in the validator. Room tiles may cover parts of two rooms and corridors, so a "tile of a room" may need to become a tile over squares.
  - Done (decision 88): room tiles are tiles over squares (`cells`, or the `area` shortcut), every tile has its sizes and limit in `roomTiles.ts`, the validator warns, the editor offers only the sizes and shows "Ice Vault 1 of 2", a fourth tunnel pair is refused. Ice river and ice ledge became fixed tiles. All ten Frozen Horror quests are checked by `src/content/quests/tileLimits.test.ts`.
  - For the owner, against the book: quest 5 draws its ice ledge 4 x 4 (21..24, 10..13) and the tile comes as 5 x 3. It stays as it is and the test lists it as a known deviation. Also not in the owner table and left without a limit: the cage board tile (2 x 2, used by quests 0 and 4) and slippery ice (quest 9 uses five pieces over its two halves).

## Translations (owner, 2026-11-20)

All the texts of the application can be translated or modified with a tool, for the interface and for the quest texts. Built as `docs/TRANSLATIONS.md` says (decision 92).

- [x] A translation mechanism: every interface text and every quest text (notes, intros, monster traits, spell and trap texts, rule texts) comes through a text key with a default (`t`/`tr`, quest and data key overlays)
- [x] A translation file format (JSON), import, export, create a new one from the English file, edit in the app, a picker for the language of the app (Translations dialog on the quest select screen)
- [x] The English file is supplied by the app and **can be changed, never deleted**: the built-in English is never overwritten; the user's changes are an overlay on the device (Edit, Reset one text, Reset all, Export, Import merges); no Delete for English
- [x] Edit English in the Translations dialog and "Export" on the English row (an update file, code `en-core`; no owner mode), applied to the repository by `npm run i18n:apply -- <file> [--dry-run]` (interface literals and en.json, quest and Core library JSON, TypeScript data tables; unknown keys refused; texts put together by code listed as "edit by hand")
- [x] Quest texts: a translation file covers the bundled quests and the quests of the user (by quest id and text key), and a missing text falls back to English
- [x] The editor writes the texts of a new quest so it can be translated like the bundled ones: no change was needed (keys come from the path); gap below
- Coverage: interface 1132 texts in `en.json`; all 49 `.tsx` files of `src/ui` are routed through `t` (the report finds no literal; plain strings in `.ts` files such as `src/ui/*.ts` helpers and the toast and editor messages built in `src/engine/editor/*` are not scanned). Library and engine data: trap kinds, spells, abilities, monster and hero names, tiles, Zargon rule and plan lines, Core library items (about 150 texts, by overlay). Quests: 24 bundled quests, about 860 texts, all by key.
- [x] Editor side routed (2026-11-20): `src/engine/editor/*` messages and warnings, tab names, editor helper labels, translation dialog messages. Still not routed: `src/engine/game/*`, Zargon plan functions, `src/engine/quest/validate.ts` issue messages, `.ts` UI helpers outside the editor (play side). Original note: `src/engine/editor/*` messages and warnings (ops, meta, features, tiles, maps, library, io), `src/engine/game/*` prose in the reducer and search, the Zargon plan functions in `src/engine/zargon/texts.ts` and `orders.ts` (thiefPlan, shooterPlan, ...), tab names held in constants (`EDITOR_TABS`), `.ts` UI helpers (monsterTip, settings). Use `tr(key, english)` there and run `npm run i18n -- write`; they are in the catalogue test only once written.
- [x] Translation editor: the row of area buttons on top is removed; the Show and Filter dropdowns stay, and Show lists each area with its progress (owner, 2026-11-20)
- [x] Give effects, choice options and traits ids in the editor, so a translation of a quest that is still being edited does not drift (keys are positions now). Done 2026-12-02 (decision 118): optional `id` on effects and options, `traitIds` on monsters; the editor keeps every old key and gives new items fresh ids; no quest file edited
- [ ] The plural and word order of a text built from several parts (`Turn {turn} · {v1}`) are fixed by the English text: a language that needs another order translates the whole text, which it can

## Editor fixes (owner feedback after trying the editor, 2026-11-20)

- [x] The `bounty` quest rule is removed everywhere (schema accepts and drops it, editor form, docs, quest 11 data and test); the door teleport form says what it is for (quest 10, magic doors)
- [x] Cancel while picking a square from the Actions tab returns to the Actions tab, no popup over the map (the pick remembers the tab it started from)
- [x] Merge rooms is a tool of the Map tab (map on show), not a panel of the Quest tab
- [x] Tiles: one Board Tiles palette (room tiles and board tiles), the shapes of the picked tile right under it (each shape once), Turn (R), drag and drop to move a placed tile (decision 94)
- [x] Cage Room and Bottomless Chasm Room are the 4 x 4 tiles. No cage piece and no sight-blocking tile (owner: the cage blocking sight is fine with a message): the cage type, `blocks` and `hiddenWhen` are dropped on load, quests 0 and 4 say it in their notes; the laid chasm is out of the palette and chasm squares migrate (decision 94)
- [x] One end flow (decision 97): the goal line opens the end sheet (checklist, inline confirms, ways to end), "Finish the quest" when the goal is done, one confirmation
- [x] Texture pack families (decision 99): core packs and expansion packs (`box` + required `extends`), the packs in use as `{ core, expansions }`, Textures dialog by family, the shipped Frozen Horror pack is made for `core-ah-2021`. Not built: applying a core pack and an expansion pack in one tap

## UI concepts and feedback (owner, 2026-11-25)

- [x] Slice 1: Home (Continue banner, three cards, My collection, settings icon), My collection page (decision 101)
- [x] Slice 2: Play a quest page (box list, quest grid with played marks, detail panel with map and last result)
- [x] Slice 3: Campaigns list and New campaign panel, Campaign detail (Done, Skipped, Next, Heroes, Journal, Read intro again)
- [x] Slice 4: Setup screen in three columns (Heroes, Before you start, Options)
- [x] Slice 5: editor and the other screens follow `design/ui-concept/editor-concept.html`: title band with the square Back button and a tab row on the editor, start screen as rows and cards, numbered cards on the Quest tab, dialogs on the same card
- [x] Slice 6: the Library as in the concept (list of kinds, grid of cards with a dashed New card, detail panel; Files card with Core file, Expansions and My library file) and the Quest tab as three numbered columns (1 General, 2 Objectives and maps, 3 Rules, the other panels under them)
- [x] **Editor tools: right-card pattern (decisions 104 and 105).** Slices in order; each one passes `npm run verify` and `npm run test:e2e` and ends with 1194 x 834 screenshots. The first slice writes the new text in `design/play-a/DESIGN.md` (right card named after the tool, selection cleared on tool change, the pressed title-band button) before any code.
  - [x] T1 (ui-dev): shared right card shell and selection cleared on tool change. Files: `src/ui/editor/EditorScreen.tsx` (the aside becomes a card titled by the tool; Select shows the hint or the element), `src/ui/editor/editorStore.ts` (`setTool` clears `selection`, `pendingBlock`, `pendingTunnel`, `noteDraft` stays), `src/ui/editor/Inspector.tsx`, `src/ui/shared/frame.css`, DESIGN.md. Delete and R only with Select (key handler in EditorScreen). The Element/Problems tab pair stays until T5. Tests: `editorStore.test.ts` (`setTool` clears the selection and pending picks), e2e `editor.spec.ts` (pick a door, pick Doors: the right card shows the Doors options and no element; Delete does nothing), fix the `.ed-inspector` selectors.
  - [x] T2 (ui-dev): simple tools move to the right card: Rock, Blocks, Furniture (type chips and Turn), Zones, Markers, Start. Split `ToolOptions` into one small component per tool (new `src/ui/editor/ToolOptions.tsx`). Files: `EditorScreen.tsx`, `ToolOptions.tsx`, `editor.css`. Left card keeps chips, View, Reference image. Tests: e2e selectors that scope options by `.ed-tools` move to the right card (`editor.spec.ts`, `editorzoom.spec.ts`, `furniture.spec.ts`, `tabs.spec.ts`); assertions stay.
  - [x] T3 (ui-dev): Doors (kinds, tunnel design, notes), Traps, Monsters (types and Custom monsters) move to the right card. Same files and test rules as T2; also `designer.spec.ts` (custom monsters chips) and `editorFrozen.spec.ts` (tunnel, entry and exit doors).
  - [x] T4 (ui-dev): Tiles palette and Merge rooms panel use the same card (the Tiles special case in `EditorScreen` goes). `TilePalette.tsx` unchanged inside; `MergesPanel` moves as it is until M4. Tests: `editor.spec.ts` tile tests, `frozenArt.spec.ts`, a11y.
  - [x] T5 (ui-dev): Problems view from the title band. Files: `EditorScreen.tsx` (button pressed state, `view: 'tool' | 'problems'`), `editorStore.ts` (replaces `panel`; tool chips and `setTool` set the view back to the tool), `Inspector.tsx` (tab pair removed), `ProblemsPanel.tsx` (title "Problems"), `problems.ts` (a row picks Select and selects the thing), `frame.css` (`.btn.on`). Tests: `problems.test.ts`, `editorStore.test.ts` (tool chip returns to the tool, second tap on the button closes), e2e `editor.spec.ts` (the `problem-count` badge and the Problems tab tests are rewritten for the button), `a11y.spec.ts`.
  - [x] T6 (ui-dev): clean-up: remove dead CSS (`.ed-tabs`, inspector tab rules, `.ed-inspector` special cases), update the "Editor" section of DESIGN.md, 1194 x 834 screenshots of every tool. Tests: full e2e, a11y.
- [x] **Editor: Merge rooms by tapping rooms (decision 106).** After T4. The rules marked [proposal] are new engine rules: engine changes go to the `reviewer` agent.
  - [x] M1 (engine-dev): `addAreaMerge` refuses when a door, secret door or false door is on the wall between the two rooms (edge doors are on the board border, so they do not count). Files: `src/engine/editor/merges.ts`, new `src/engine/editor/merges.test.ts` (ASCII map of two rooms with a door on the shared wall, with and without; merged chain; the four existing sentences), `src/i18n/en.json`. [proposal]
  - [x] M2 (engine-dev): the door operations (`addDoor`, secret and false door ops in `src/engine/editor/ops.ts`) refuse a door on a wall inside a merged room, using the merged area ids ("R13 and R14 are one room. Split them first."). Tests: `ops.test.ts` with an ASCII map; `maps.test.ts` for Split then door. [proposal]
  - [x] M2b (engine-dev): the validator reports a door on a merged wall in an existing quest as an error (owner said yes, error not warning) (`src/engine/quest/validate.ts`, `quest.test.ts`). Check the bundled quests (Frozen Horror too) for such a door first.
  - [x] M3 (ui-dev): board taps for the tool. Files: `src/ui/editor/EditorBoard.tsx` (tap to room id with `areaAt`, corridor and rock do nothing, the picked rooms drawn in the selection colour with "Stays" and "Joins"), `editorStore.ts` (`mergePick` with two slots, cleared on tool change; inline `mergeError`). Room ids shown while the tool is on. Tests: `editorStore.test.ts`, e2e in `editorMaps.spec.ts`.
  - [x] M4 (ui-dev): rebuild `MergesPanel` in `MapsPanel.tsx` for the right card: two slots, "Merge R14 into R13", Clear, inline error line, list rows with Split, a picked row rings the merged room; no dropdowns. A tap on a merged room shows "R14 is part of R13. Split it first." Tests: rewrite the merged-rooms tests of `editorMaps.spec.ts` for board taps (assertions kept: merge, refuse rooms that do not touch, Split, undo).
  - [x] M5 (ui-dev): drawing: merged rooms as one outline with a dashed line where the wall was and one id (`EditorBoard.tsx`, using `mergedBoard` from `src/engine/board/level.ts` for the ids). Tests: e2e screenshot checks and `editorMaps.spec.ts`.
  - [x] T7 (ui-dev): the Problems rows in the concept look (bar, kind and id, italic sentence; ink bar for a problem, muted bar for a warning). Files: `ProblemsPanel.tsx`, `problems.ts` (`refTitle`), `editor.css`; tests `problems.test.ts`, `editor.spec.ts`.
  - [x] M6 (ui-dev): the door refusals of M1 and M2 shown inline (the ringed door, the button off with its sentence; the Doors tool sentence). DESIGN.md "Merge rooms" section. Tests: e2e for both refusals.
  - [x] M7 (engine-dev): `addAreaMerges(q, main, joins)` merges many rooms in one action, all or nothing (decision 107); `addAreaMerge` and `addAreaMerges` refuse a joiner that has rooms merged into it; the validator errors on such a file. Files: `src/engine/editor/merges.ts`, `src/engine/quest/validate.ts`, `merges.test.ts`. [proposal]
  - [x] M8 (ui-dev): the tool takes more than two rooms (first Stays, every further one Joins, one button, one undo step) and calls `addAreaMerges`; the error names the room that blocks it. Needs a DESIGN.md update first.
- [x] Mercenaries and animal allies as a type and a number (Crossbowman, Halberdier, Swordsman, Scout, Snowdasher), in setup and during play: two buttons ("Add an ally", "Add a mercenary"), a dialog with a stepper per type and the box of each, and a team list; every hero, mercenary and ally of every installed box on any quest; entries have no owner (decision 114). Chips with the hero pictures (local only, never in git) are not done: no picture mechanism for team chips yet
- [x] Play screen polish (owner list), by point:
  - [x] Look eyes on corridor corners (decision 113). The eye on a square with a living monster stays as decision 84 (the owner has not asked to change it).
  - [x] Squares where a monster was slain work again: the eye and the square note are back (decision 113).
  - [x] "Rules hint" title on the hint panel (small caps label over the free-movement hint, `e2e frozen.spec.ts`)
  - [x] Monster tags on the map equal the list tags: same code and fill already came from one source (`monsterCodes`, `boxTokenFill`); the list coin with a picture now carries the code in the same ink bar as the map token (`notes.spec.ts`)
  - [x] Drop texts like "You apply this at the table": removed from the notes of quests fh00 and fh04, "The players apply all of this by hand" from q10, "Reminder for the players:" from q11; the game effect is unchanged
- [x] Editor polish (owner list)
  - [x] Frozen Horror monsters are not listed as custom (Map Monsters tool: `monsterKinds.test.ts`; the Monsters tab "Add a monster" dropdown now groups them under their box, `groupByExpansion`)
  - [x] "Searching here is not possible": now an effect `blockSearch` in the Then list, no separate toggle (decision 111; engine, schema, migration of `blocksSearch`, quests 2 and 6, validator, tests: `search.test.ts`, `notes.test.ts`, `quest.test.ts`, `editor/notes.test.ts`)
    - [x] engine-dev: effect, migration, quests, docs; minimal editor entry (the effect is in the Add an effect list, the toggle is gone)
    - [x] ui-dev: check the effect in the Then list (label, order, hide it unless the trigger is Search for treasure, warn when it is in an answer of Ask the players); remove the unused `searchingHereIsNot` toggle text; e2e for adding it to an action
  - [x] Popups with an explicit Save button: the ability and spell popups use Save and Cancel (`AbilityDialog.tsx`, `SpellDialog.tsx`; the action and monster cards already did)
  - [x] Draft and approved quests (decision 110)
    - [x] engine-dev: `status` and `copyOf` on the quest, `src/engine/editor/status.ts` (`approveQuest`, `withdrawQuest`, `makeCopy`, `playableUserQuests`, `replaceOriginal`), summary with `status`, import makes a draft, export drops the status, migration (no status = approved), tests; the quest list (`SelectScreen`) shows approved quests only
    - [x] ui-dev: status on each row of the editor start list next to "Unsaved draft" / "Saved" (done: "Not approved" / "Approved", see DESIGN.md), an Approve button (calls `approveQuest`, then `store.save`; show its error) and a Withdraw button in the editor
    - [x] ui-dev: Edit it now and Make a copy use `makeCopy` + `store.save` and no longer call `setOverride`; a "Replace the original" button on an approved copy (`replaceOriginal`, then `setOverride(slot, id)`) and "Use original" (`clearOverride`) next to it
    - [x] ui-dev: a saved game of a quest that is a draft again shows as an orphan (SelectScreen `orphanSaves`): decide the wording
    - [x] ui-dev: e2e that use a user quest from the play list (`editor.spec.ts`, `editorMaps.spec.ts`, `modal.spec.ts`, `boxBars.spec.ts`, `theme.spec.ts`, `frozenArt.spec.ts`) now need Approve first
    - [x] ui-dev: explicit Save on the Library item card (owner, 2026-11-27)
  - [x] The right card clears when another element category is picked (tool change already did, T1; the Library box chips now do too)
- [x] Editor, Actions: a new action does not get the Show message effect by default (it starts with no effect)
- [x] Editor start screen: an Open button on each quest of the list of quests
- [x] Editor, Map tab, Monsters tool: Frozen Horror monsters show as Custom monster in the right card; use a concept like the Library (kinds and item cards), restricted to the right card. Needs a concept board in `design/ui-concept/` first
- [x] Colour bars follow the box colour of My collection on every row of a quest or an item (Play a quest grid and Campaign detail, editor start list, Library kinds and cards, Actions and Monsters tab rows, Map Monsters kinds); what the player made is neutral (`--muted`). One lookup in `src/ui/boxBars.ts`. Open: a copy of a core quest has no `pack`, so it shows neutral
- [x] Team strip above the board (decision 115, owner chose Alternative E): coins for heroes, mercenaries, allies and companions with codes (`teamCodes.ts`), a fell note under the coin, the Heroes and Companions blocks leave the right column, the board keeps 34 px squares and moves down; the sentence "Only the fact is kept. It leaves every tie list." is removed. Left: names under the coins, coin pictures from the Library, the tie list coin row (not wanted yet)
- [x] Monster tokens and chips on the map and roster follow the box colour chosen in My collection (today `boxTokenFill` in `src/ui/shared/boxColor.ts` is fixed: green for the base game, ice for Frozen Horror). Not urgent (owner, 2026-11-26)
- [x] Editor, Map tab, Monsters tool: build `design/ui-concept/editor-map-monsters-concept.html` (list of kinds, one kind opened with a back button, bars in the box colour, "Placing" row, My library always listed with the hint). Replaces the "Custom monsters" group
- [x] Texture packs: Frozen Horror preview (an expansion pack is previewed with its own enemies, edge doors, tunnels and tiles; "Not in this pack" lists only its own missing slots; Adjust covers enemies, edge doors and tunnels)
- [x] Texture packs: Adjust for tile pictures, ids `tile.<key>.<w>x<h>` (decision 109); size warnings for enemy, edge door and tunnel pictures in the preview check (the check warns about tile pictures too)
- [x] Textures dialog by family with status marks, an eye preview of what each package replaces (pairs, including the false door and the team pictures) and import of several files (decision 125, port of the redesign of the stale branch `wt-texture-dialog`; Export, Delete and Adjust pictures moved into the preview)

## V3 (table-first release, `docs/V3_PLAN.md`)

- [x] V3-A: `revealDiff(level, prev, next)` in `src/engine/game/playerView.ts`: what the last event made visible (new squares, monsters by type, furniture, doors, "?" traps, notes), for the "what changed" strip
- [x] V3-B: spoiler test for every bundled quest (`src/content/quests/spoiler.test.ts`) and the `playerView(level, state)` selector the UI can adopt
- [x] V3-C: "Quest rule modules" section in `docs/QUEST_FORMAT.md`
- [x] V3-D: spoiler walk: for every bundled quest, open each reachable seen door and look from hint squares in turn; after every event the player view and `revealDiff` keep the same secrets and the diff lists only visible ids (`spoiler.test.ts`)
- [x] V3-E: the spoiler walk also does room entries, zone and square notes, manual notes with every option of their choices, secret door and treasure searches, ice tunnels, traps and map crossings; q10 (teleport doors), fh05 and fh08 (tunnels, slide) now open all their doors
- [x] V3-F: `questRecap(root, state)` in `src/engine/game/questRecap.ts`: rooms entered, monsters slain by type, secret doors found, treasure rooms searched, notes read, turns, heroes died, objectives (only found or tracked facts)
- [x] V3-G: ending recap on the end card (`recapLines`, plain fact lines, zero lines left out, objectives below); unit test and `endflow.spec.ts`

- [x] V3-H: `openAllDoors` option `includeSecret` (decision 128); Q2 alarm opens and reveals s1
- [x] V3-I: `formatVersion` in the quest schema, `migrateQuest` with a `MIGRATIONS` table (`src/engine/quest/migrate.ts`)
- [x] V3-J: `checkQuestFile(rawJson)`: `{ ok, errors, warnings }` with plain messages, paths and element ids (`src/engine/quest/checkFile.ts`)
- [x] V3-K: quest items without tracking (owner decision 2026-12-09): Q7 purple flask is a found note plus a manual "Drink the purple flask" action that shows the effect; pattern "Items held by the players" in `docs/QUEST_FORMAT.md`. The "Quest items" idea below stays open for engine-side tracking only if the owner asks.

### V3-C: open quest platform (ui-dev)

- [x] Export a quest as one `.hqquest.json` file (My quests page, editor start rows, editor header) and import from the editor start and header; every import runs `checkQuestFile` first
- [x] Quest check dialog (`QuestCheckDialog`): errors block, warnings and "No problems found" offer Import; editor header "Quest check" button for the open draft
- [x] "Also open secret doors" toggle on the `openAllDoors` action form
- [x] "Make your first quest" guide (six steps) from Home and the editor start; `tests/e2e/questFiles.spec.ts`

### V3-A: table-first audit and fixes (ui-dev)

- [x] Audit of the play flows (`docs/V3_AUDIT.md`), cheap fixes: no "has no special action" line under "No actions", the selection ring stops pulsing after three beats
- [x] Large print quest setting (per device, off by default): 20 px text, 32 px key numbers in Zargon cards and monster notes (`tests/e2e/largeprint.spec.ts`)
- [x] Eyes on the board: a soft wash on the squares of the last reveal, still with reduced motion
- [x] Slot for the "what changed" line, behind the adapter `src/ui/play/revealSummary.ts` (built from `revealDiff`)
- [x] `revealSummary.ts` uses `revealDiff` (monsters, furniture, doors)
