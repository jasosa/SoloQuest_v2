# V3 plan: the table-first release

Owner goal (2026-12-09): the app people choose to play HeroQuest solo or co-op. Rules as close to the book as possible (the only house rule stays traps, decision for traps in RULES_DIGEST). The players look at the real board almost all the time. The app reveals the map and the quest secrets. High production quality. The design stays open for future quests with their own rules.

## Versioning

- The tag `v2-final` marks the last state before this work. v2 stays available: build that tag and host it at its own path (`/v2/`). Do it with `git worktree` via `node scripts/wt.mjs`, never loose.
- V3 is built in place on master, in milestones, each merged only when `npm run verify` is green. The engine, the 14 quests, Frozen Horror, the editor and the packs are kept. Saves keep working (the event log schema only changes by migration).
- No rewrite. A rewrite would reopen decisions 1 to 125.

## Principles (every V3 task is checked against these)

1. **Eyes on the board.** The app is glanced at, not read. A screen that needs more than 3 seconds of reading during play is a bug.
2. **Reveal is the product.** The app shows only what the heroes can see. Secrets (secret doors, treasure, quest notes) stay hidden until the book says they appear.
3. **Book first.** A rule that is not a house rule follows the book. Each doubtful case is tagged `[book]` or `[proposal]`.
4. **Quests are data.** New quest rules arrive as notes, effects, `rules` overrides or a rule module, never `if (quest === n)`.
5. **Hard rules in CLAUDE.md do not change** (no tracking of positions, Body Points, gold, items; no digital dice). Any change needs the owner first.

## Milestones

### V3-A: Table-first audit and fixes (first)

- Walk every play flow with a stopwatch: open door, look, search, trap, monster turn, end quest. Count taps and words. Target: door open is 1 tap plus 1 confirm; every Zargon card is readable at arm's length.
- Large type mode for play (min 20 px body, 32 px key numbers) and a "dim" state: after a reveal the chrome fades so the board stays the bright thing.
- Glanceable reveal: new squares, monsters and furniture get a short highlight so the players can find them on the physical board. A "what changed" strip names them in plain words.
- Optional sound and read-aloud for Zargon cards (off by default, no speech data leaves the device).
- Tablet playtest pass (owner), screen reader pass, 44 px targets re-checked, offline check.
- Open items already in the backlog that touch this: element detail sheet, double-block overlay check, the full session test on a real tablet.

### V3-B: Secrets and reveal polish

- Finish the notes refactor (BACKLOG M7b): element detail sheet, validator rule for notes with an element name (needs owner answer on what counts).
- Secret door and treasure flow review against the book, per quest, with the rules-referee agent.
- A "keep secret" check in tests: a quest walk-through asserts that nothing hidden shows in the DOM or the saved state shown to players (spoiler test).
- Reveal replay for undo, and an ending recap that names only what the players found.

### V3-C: Open quest platform

- A documented rule module interface for quests with their own rules (`QUEST_FORMAT.md` section), built on the existing `rules` overrides, effects and quest items (BACKLOG idea, needs a decision on hard rule 2).
- Quest and pack sharing: export and import a quest as a file, a validation report a creator can read, a short "make your first quest" guide in the app.
- Contract tests so an old quest keeps loading when the engine grows (schema version and migrations).
- Optional later: a simple public quest index. Out of scope until the owner asks.

### V3-D: Production finish (runs through all milestones)

- Visual pass against `design/play-a/DESIGN.md` (update it first for any change), motion, empty and error states, first-run walkthrough of 5 screens at most.
- Performance budget (first load, board redraw on a mid tablet), PWA install and update flow, versioned saves.
- Release notes text, app icon set, a Home page that shows v3 and a link to v2.

### Note for ui-dev: link to v2

The Home page has no footer yet, so the link "Previous version (v2)" is more than a one-line change (footer markup, CSS, `t()` key). Add a plain link to `import.meta.env.BASE_URL + 'v2/'` (a normal `<a>`, full page load, not the router). v2 is built into `dist/v2/` by `npm run build:all`; see `docs/RELEASING.md`.

## Order and gates

A, then B, then C; D tasks are picked up inside each. Each milestone ends with: verify green, e2e green, rules-referee pass, owner review on the tablet. Work is split into tasks in `docs/BACKLOG.md` under a new "V3" heading and routed to `ui-dev`, `engine-dev`, `quest-encoder`, `reviewer` and `rules-referee`.

## Questions for the owner (answer before the matching milestone)

1. Where is v2 hosted today, and may `/v2/` be a path on the same host?
2. Sound and read-aloud: wanted in V3-A, or later?
3. Quest items (the purple flask): amend hard rule 2 for them in V3-C?
4. Which language set must V3 ship with?
