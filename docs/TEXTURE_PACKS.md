# Texture packs

A texture pack changes how the board looks. It never changes rules, quests or saved games (decision 78).
Pick packs with the **Textures** link on the quest select screen. The built-in look (Classic) is always there.

A pack is made of whole pictures: **one picture of the board**, one picture per monster, one per piece of
furniture, and pictures for doors, blocks and traps. It does not need small tiles for floors or walls.

## The file

A pack is a zip file named `something.sqtextures`. Inside: `theme.json` and the pictures it names
(png, webp or jpeg; the file must really be that kind of picture).

Limits: 10 MB after unzipping, at most 300 files, `theme.json` at most 64 KB. File names are plain relative
paths (no `..`, no leading slash).

## theme.json

Everything except `format`, `version`, `id` and `name` is optional. A slot you leave out keeps the built-in
drawing, so a pack can be partial.

```json
{
  "format": "sqtextures",
  "version": 1,
  "id": "my-stones",
  "name": "My stones",
  "origin": "fan",
  "author": "Someone",
  "board": "board.webp",
  "door": { "closed": "door.png", "open": "door-open.png", "secret": "secret-door.png", "falseDoor": "false-door.png" },
  "block": { "single": "block.png", "double": "block-double.png" },
  "trap": { "pit": "pit.png", "spear": "spear.png", "fallingBlock": "falling-block.png" },
  "monster": { "orc": "orc.png", "goblin": "goblin.png" },
  "furniture": {
    "table": { "file": "table.png", "cells": [3, 2] },
    "chest": { "file": "chest.png", "cells": [1, 1] },
    "stairs": { "file": "stairs.png", "corner": "topLeft" }
  }
}
```

| Field | What it is |
|---|---|
| `id` | Lowercase letters, digits and dashes (2 to 41 characters). Importing a pack with the same id replaces the old one. |
| `origin` | `official` or `fan` (default `fan`). Shown in the dialog. |
| `board` | One picture of the whole board: 26 x 19 squares, the same shape as the grid. See below. |
| `door` | `closed`, `open`, `secret` and `falseDoor`. A secret door keeps its `secret` picture once the heroes find it, closed or open, and Zargon sees it before they do. A `secret` picture is about square (a slab on the wall line); it is drawn with its bottom edge on the wall. `falseDoor` is shown only where the door is known to be false: in Zargon view before the heroes see it, and on the editor map. The heroes see a false door as a closed door. Without `falseDoor` those views keep the built-in cross. |
| `block` | `single` (one blocked square) and `double` (two blocked squares side by side; turned when they stand one above the other). A larger block is drawn square by square with `single`. |
| `trap` | A picture per kind of trap: `pit`, `spear`, `fallingBlock`, `chest` (a trapped chest), `scripted`, and the Frozen Horror kinds `stalactite`, `swingingAxe`, `wanderingTrap`, `slipperyIce`, `iceSlide`. `armed` is what the heroes see before a trap springs. |
| `monster` | A picture per monster type: `skeleton`, `zombie`, `mummy`, `orc`, `goblin`, `abomination`, `gargoyle`, `dreadWarrior`, `dreadSorcerer`. An enemy with its own picture in the Library keeps it. |
| `furniture` | A picture per furniture type: `stairs`, `table`, `sorcerersTable`, `alchemistsBench`, `bookcase`, `cupboard`, `chest`, `throne`, `tomb`, `rack`, `weaponsRack`, `fireplace`. |
| `enemy` | A picture per enemy, by enemy id (`iceGremlin`, `yeti`, `polarWarbear`, `frozenHorror`, `crossbowman`, `swordsman`, `halberdier`, `scout`, or the id of any enemy of a quest). An enemy that has no core type (an Ice Gremlin is not a goblin) can only get a picture this way. It wins over `monster` for that enemy; an enemy's own image in the Library still wins over both. |
| `team` | A picture per member of the team, by the **id of the member** (decision 121): `barbarian`, `dwarf`, `elf`, `wizard`, a hero of a pack by its own id (`hero:female-barbarian`, never by hero class), `merc:<slug>`, `ally:<slug>`, or a quest companion `npc:<id>`. See "Team pictures" below. |
| `edgeDoor` | `ironEntry` and `woodenExit`: the doors in the outer wall of the board. See below. |
| `tunnel` | An ice tunnel end by design number: `"1"` to `"9"`. A design without a picture keeps the drawn look (a square with its number). |
| `tile` | Pictures of tiles, drawn once over their squares. See below. |
| `floor`, `corridor`, `rock`, `wall` | Optional small pieces, for a pack that has no board picture: lists of floor tiles (used in turn by square), one rock tile, and a wall strip one square long. |

### The board picture

It is shown through the squares the heroes have seen, so it is one picture for every quest. It should already have
the rooms, the corridors and the walls drawn on it: the app draws no wall lines between rooms when a pack has a
`board`. Rock and fog are still drawn over the squares that are not seen (and wall lines along rock edges, in the
built-in ink).

### Scale and offset (any picture)

Any picture slot can be written as a file name, or as an object that also scales and moves it:

```json
"monster": { "orc": { "file": "orc.png", "scale": 1.3, "offset": [0, -0.1] }, "goblin": "goblin.png" },
"furniture": { "table": { "file": "table.png", "cells": [3, 2], "scale": 0.75 } }
```

- `scale` is 1 for the normal size, from 0.4 (smaller) to 2.5 (bigger). The picture keeps its proportions and
  stays centered on its square, footprint or opening. A picture bigger than its square may cover its neighbours.
- `offset` is `[dx, dy]` in squares, from -1 to 1: `[0.5, 0]` moves it half a square to the right, `[0, -0.25]`
  a quarter of a square up. For a door or a double block the offset follows the door or block when it is turned.
  For furniture it is on the screen.

This works for `monster`, `team`, `door`, `block`, `trap` and `furniture` slots. The board, floor, wall and rock pictures
are not adjusted.

### Monsters

A monster picture is the **whole token**, frame included (a round portrait is typical). The app draws no green
circle behind it. It is shown about one square wide in play, in the editor and in Zargon view, and in the
monster list. Transparent corners are fine.

### Team pictures

Heroes, mercenaries, allies and quest companions are not drawn on the board (the app does not know where they
are). They are the coins of the team strip above the board. A `team` picture replaces the letter coin of that
member, in play only. Without a picture the coin stays as it is.

A mercenary `merc:<slug>` (and a second one, `merc:<slug>-2`) with no `team` picture uses the pack's `enemy` picture
of the same type (`enemy.swordsman`), with that enemy's scale and offset (decision 123). Frozen Horror ships no
`team` pictures and no miniature images. An explicit `team` entry wins. Only `merc:` and `ally:` ids lose a
trailing `-<number>`.

```json
"team": {
  "barbarian": "barbarian.png",
  "hero:female-barbarian": { "file": "female-barbarian.png", "scale": 1.1 },
  "merc:swordsman": "swordsman.png",
  "ally:wolf": "wolf.png"
}
```

- The key is the id of the team member, exactly. The Female Barbarian of a hero pack is `hero:<slug>` and has its
  own picture; it does not borrow the one of `barbarian`.
- A second mercenary or ally of one type (`merc:swordsman-2`) uses the picture of the type (`merc:swordsman`)
  unless the pack names `merc:swordsman-2` itself.
- The picture is the **whole coin**, frame included: the app draws no ink circle or letters behind it. It is drawn
  in the same box as a monster token (32 px at a 34 px square), drawn at 54 px in the strip, inside a 56 px
  button (decision 124). `scale` and `offset` work as for monsters. Make it 68 to 150 px square, as a monster.
- A hero who fell shows the grey letter coin with the letters struck, not the picture. Tapping still asks
  "fell?".
- The Check lists the four core heroes the pack has no picture for ("hero dwarf"), and warns about a small picture.
  The preview sample shows them in a row, with every other member the pack names after them.

### Furniture

A picture keeps its proportions inside the footprint of the piece, so a picture with a transparent background
works best. Add `cells: [w, h]` with the size in squares **as the picture is drawn**. When a quest stands the
piece the other way (a 3 x 2 table placed 2 x 3), the picture is turned by 90 degrees.

Stairs are different: the quests place them in a corner of a room, in four directions. Give the stairs picture a
`corner`, which is the corner of the picture that is solid (`topLeft`, `topRight`, `bottomRight` or
`bottomLeft`). The picture is turned so that corner points into the corner of the room the stairs are in.

### Traps

The heroes never learn the kind of an armed trap, so `armed` is one picture for all of them (leave it out for the
built-in "?"). After a trap springs, its kind picture is shown: a sprung pit, and the block a falling-block trap
leaves. Zargon view shows every trap with the picture of its kind. A spear trap leaves nothing behind, so its
picture shows in Zargon view only.

### Tiles, tunnels and edge doors (Frozen Horror, decision 96)

`tile` is a map from a tile to one picture or a list of pictures. The keys are the room tiles (`iceVault`, `scepterRoom`, `livingFog`, `chasmRoom`, `frozenCrypt`, `seatOfPower`, `cageRoom`, `gremlinTreasure`), the board tiles that are one fixed piece (`iceCaveEntrance`, `icyRiver`, `iceLedge`, `slipperyIce`) and `iceSlide`. Each picture has `cells: [w, h]`, its size in squares **as the picture is drawn** (an Ice Vault drawn portrait is `[2, 3]`), and may have `scale` and `offset`.

```json
"tile": {
  "iceVault": [ { "file": "vault-2x3.png", "cells": [2, 3] }, { "file": "vault-3x4.png", "cells": [3, 4] } ],
  "scepterRoom": { "file": "scepter.png", "cells": [4, 4] }
}
```

- A tile that comes in two sizes (Ice Vault, icy river, slippery ice) has one picture per size. The picture whose `cells` match the tile's footprint is used; if there is none, the tile keeps its dashed outline and name.
- The picture is stretched over exactly the squares of the tile (it is made for that footprint) and is turned a quarter turn when the tile lies the other way. A tile that is not a full rectangle of squares keeps the outline.
- `iceSlide` is drawn along the squares of a slide (`cells: [1, 8]`, a straight run of that length). The picture's arrow points down, and it is turned to the way the slide goes. A bent or shorter slide keeps the dashed line.
- Tunnel pictures fill their square. An edge door picture is one square with the arrow in one half and the door in the other half. The `woodenExit` picture has the door on the left and its arrow pointing right, away from the door. The `ironEntry` picture has the arrow on the left pointing at the door on the right. The picture is turned so the door half lies on the wall line (the picture is centred a quarter of a square outside the wall) and the arrow half is outside the board, on all four sides. The entry arrow points into the board; the exit arrow points out of it. The arrow is drawn past the board edge and above tiles, rock and fog, and the map keeps room for it on that side. An opened door is drawn at 45%.
- Magic Ice has no slot: the app ignores blocks that spells place (decision 57).

### The Frozen Horror pack that ships with the app (decisions 98 and 99)

Frozen Horror pictures are a texture pack like any other, with one difference: it ships with the app, so it is in the list of the Textures dialog from the start (marked "Included with the app", for `frozen-horror`, official, about 3 MB). It is an **expansion pack** (id `fz-ah-2021`, family `ah-2021`): its `extends` is `core-ah-2021`, the core pack it is made for (the owner's own core pack, not shipped), so the dialog says "Needs the pack core-ah-2021. Import it first." until that core pack is imported and in use. **It is not applied by itself.** The player taps **Use** (and **Stop using it**). The source is `src/content/art/fz-ah-2021.theme.json`; the pictures stay once in `public/assets/frozen-horror/` (png, in the offline cache) and are read from there when the pack is used, previewed or exported.

- **Export** in the dialog, and `npm run build:pack -- frozen-horror`, give the same file, `fz-ah-2021.sqtextures` / `dist-packs/fz-ah-2021.sqtextures` (git-ignored). It includes `extends`, and imports like any pack.
- If the player saves an adjusted copy from Preview, the copy replaces the shipped row (Delete on the copy brings the shipped one back).

### Pack families: core packs and expansion packs (decision 99)

Packs come in families. Someone can make textures for the core game and for every expansion, as one family.

- A **core pack** has no `box` and no `extends`. It dresses every quest. Its `family` (a short id like `ah-2021`) names the family it starts.
- An **expansion pack** has a `box` (the quest pack it dresses, for example `frozen-horror`), an `extends` (the id of the ONE concrete core pack it is made for) **and** the same `family` as that core pack. It dresses only the quests of its box. Importing refuses an expansion pack without `extends` ("An expansion pack needs the core pack it is made for."), one without `family` ("An expansion pack needs the family of its core pack.") and a core pack with `extends` ("A core pack cannot extend another pack."). `extends` names the concrete pack and `family` the family it belongs to; the two must agree, and an expansion pack is used only with its core pack of its family ("Made for the family {family}, but {pack} is of another family.").

```json
{ "id": "stone-dungeon", "name": "Stone dungeon", "family": "stone", "board": "board.webp" }
{ "id": "stone-frozen", "name": "Stone dungeon: Frozen Horror", "box": "frozen-horror", "extends": "stone-dungeon", "family": "stone", "enemy": { "iceGremlin": "gremlin.png" } }
```

What the player can use: no pack (the built-in look), a core pack alone, or a core pack and any number of expansion packs of that family together, one per box. In a quest of a box the expansion pack's pictures are on top of the core pack's, slot by slot; every slot it leaves out comes from the core pack, then from the built-in look. A core quest never gets an expansion pack. An expansion pack can only be used while the core pack it names is the core pack in use. Using another core pack stops the expansion packs of the first family; stopping the core pack stops its expansion packs too; using a second expansion pack of the same box replaces the first. The packs in use are kept on the device as `{ core, expansions }`; an older single choice is read as the core pack, and an older single expansion pack, with no core pack in use, is cleared.

## Size, anchor, rotation, footprint

One rule for every picture (decision 119):

1. **Box.** A picture is drawn in a box. For a piece that covers squares, the box is the rectangle around its
   squares (its footprint, `cells` w x h): one picture over all of them, never one per square. A monster, a
   single block, a trap, a tunnel end and an edge door take one square. Doors take one square along the wall.
2. **Fit.** Most pictures keep their proportions inside the box (centered, the rest stays empty). Three are
   stretched to fill it exactly: the board, the closed, open and false doors, and tile pictures. Nothing is
   repeated as tiles, except the optional small `floor`, `corridor`, `rock` and `wall` pieces.
3. **Anchor.** The center of the box, then `offset` moves it and `scale` grows or shrinks it around that point.
   Two exceptions: a door sits centered on the middle of its wall edge, and a secret door stands with its bottom
   edge on the wall line (about 5 px past it at 34 px a square) at scale 1; `scale` works around the center of
   its box, so a bigger or smaller secret door moves off the line. An edge door sits a quarter of a square outside
   the wall.
4. **Rotation.** Only in quarter turns. A picture says how it is drawn with `cells`; when the piece lies the
   other way on the board it is turned a quarter turn, and the quarter turns the quest gives the piece in the
   editor (`turn`) are added. A furniture picture with no `cells` is never turned to fit, only by the quest's
   turns (the Check warns when such a picture is not square). Stairs use `corner` instead of `cells`. Doors,
   edge doors, double blocks and tiles turn with their wall, their squares or their side, and their `offset`
   turns with them. For furniture, monsters, single blocks, traps and tunnels `offset` is on the screen.

| Slot | Box at scale 1 | Fit | Anchor | Turns |
|---|---|---|---|---|
| `board` | 26 x 19 squares | stretched | the board | never |
| `monster`, `enemy` | 32 px square (a little less than a square) | proportions kept | center of the square | never |
| `team` | 32 px square, drawn at 54 px in the team strip | proportions kept | center of the coin | never |
| `furniture` | its footprint | proportions kept | center of the footprint | to fit `cells`, plus the quest `turn`; stairs to their room corner (`corner`) |
| `block.single`, `trap`, `tunnel` | one square | proportions kept | center of the square | never |
| `block.double` | 2 x 1 squares | proportions kept | center of the two squares | a quarter turn when they stand one above the other |
| `door.closed`, `door.open`, `door.falseDoor` | one square by 14 px | stretched | middle of the wall edge | a quarter turn in a vertical wall |
| `door.secret` | one square | proportions kept | bottom edge on the wall line at scale 1 (scale works around the box center) | a quarter turn in a vertical wall (the slab then lies right of the wall) |
| `edgeDoor` | one square | proportions kept | a quarter of a square outside the wall | to the side of the board it is on |
| `tile` | its footprint (`cells`) | stretched | center of the footprint | a quarter turn when the tile lies the other way; `iceSlide` turns to the way the slide goes |

Blocks come in two sizes only. A block of three or more squares, or of two squares that only touch at a corner,
is drawn square by square with `single`. A block a falling-block trap leaves uses the `trap.fallingBlock` picture
when the pack has one.

## Picture sizes

The board draws a square at 34 px, and tablets show it at up to 2x. Make pictures for 2x:

| Slot | Suggested size |
|---|---|
| board | 2600 x 1900 px (100 px a square). A lossy webp keeps it small. |
| monster, team | 68 to 150 px square |
| door | about 68 x 28 px, a horizontal door (turned for vertical walls); the same for `falseDoor`. A `secret` door about 68 x 68 px |
| block, trap | 68 to 150 px square; a `double` block twice as wide |
| furniture | its footprint times 68 px or more, for example 204 x 136 px for a 3 x 2 table |

Use webp for large pictures (the board, tiles, furniture). A png of 2600 x 1900 px is easily 4 MB, the same
picture as lossy webp is usually under 500 KB. The whole pack must stay under 10 MB unzipped.

## Storage and offline

An imported pack is kept in the browser database (IndexedDB) of the app, as the files themselves, not as text. It
survives a reload and works with no network. The pack list reads a small summary per pack, so it does not load
the pictures. When the device has no space left, Import and Save say so ("This device has no space left...") and
the pack is not stored; delete a pack and import it again. The app asks the browser to keep its data when space
runs low. The pack in use is turned into object URLs, which are freed when the packs in use change.

## The Textures dialog and the preview (decision 125)

In **Textures** the list is the built-in look first, then one block per family: the family id in capitals ("AH-2021"; a core pack with no `family` shows its name), under it the **Core Box** (the core package) and under that the expansion packages, named after their quest pack ("Frozen Horror"). Rows show only names. Tapping a family row selects it: its core package and every expansion package that is fine are used. Inside the selected family an expansion row switches that package on or off; outside it, it is refused ("Needs the pack {name}. Apply it first."). The built-in row stops everything. Nothing is used by itself (decision 98).

Each row has a **status mark** on its left: a check when the package imported fine (all its pictures are there and are real pictures, and for an expansion package its core pack is installed and of its family), a cross when not. Tap the mark or the row to read the reason ("Needs the core pack core-ah-2021. Import it.", "The picture b.png is missing.", "Made for the family X, but Y is of another family."). A family mark is a cross if any package of the family is. **Import** takes one or several files at once, so core and expansion files can be imported together.

The **eye** on a package opens its **preview**: for every element the package replaces, the built-in drawing on the left and the picture of the package on the right, at the same size, with the element's name and size ("Ice Vault 3 x 2"). A core package lists everything it replaces (board, floor, walls, doors with the false door, blocks, traps, monsters, furniture and the team pictures); an expansion package lists the elements that are not in the core game (tiles in each size, tunnels, edge doors, its enemies, its block). A compact line lists what it leaves out ("Keeps the built-in look: ..."). The preview's foot has **Export**, **Delete** (asks twice; the shipped package has none) and **Adjust pictures**, which opens the sample board described next. A test fails when a slot of the manifest has no pair.

## Checking a pack: the sample board

In the preview, **Adjust pictures** opens a sample board that shows every slot with the same drawing
code the game uses: the board picture, each furniture type (and a bookcase standing the other way, to see a
picture turn), the stairs, the four core heroes and any other team picture the pack has, the monsters, a single and a double block (and a double block standing), every trap,
and the doors on a wall line: closed, open, secret and false, then closed and secret in a vertical wall. A test
fails when a core slot (furniture, monster, trap, door, block) has no sample, and when an expansion slot a pack
fills (enemy, edge door, tunnel, tile) has none in the expansion sample. Above it:

- **Check** lists pictures that are much smaller than they are shown (they would look soft on a tablet, which draws a
  square up to 68 px wide), a board picture that is not the shape of the board (26 x 19 squares), a furniture
  picture that is more than 10% off the shape of its `cells` (it does not fill its squares), and a furniture
  picture with no `cells` that is not square (it is not turned when the piece stands the other way; stairs with a
  `corner` are not reported). A png or jpeg file over 300 KB is reported too: the same picture saved as webp is much
  smaller and loads faster. These are warnings: the pack is still used as it is.
- **Not in this pack** lists the slots the pack leaves empty (the built-in drawing is used there).

An expansion pack (one with a `box`, like Frozen Horror) is previewed with its own slots instead of the core sample: the enemy tokens, the iron entry and wooden exit doors, the ice tunnels it has, and every tile picture at its footprint. Its "Not in this pack" line lists only enemies of the box, the two edge doors, tunnel designs and tiles it lacks; core slots are never listed. Enemies, edge doors, tunnels and tile pictures can be adjusted like any picture. A tile picture is named `tile.<key>.<w>x<h>` (its `cells`, for example `tile.iceVault.2x3`; `tile.<key>` when the tile has one picture), and Adjust writes `scale` and `offset` on that picture entry. The Check warns when an enemy token, an edge door, a tunnel or a tile picture is much smaller than it is shown (a tile picture is shown its width in `cells` times 34 px; the same rule as every other picture).

### Adjusting from the app

Under the sample, **Adjust a picture** changes the size and position of any picture the pack has. Pick it from the
list, or tap it in the sample: the sample then zooms in on that picture (a few squares around it, about three times
bigger than the whole sample), and **Show the whole sample** switches back. **Size** is 40% to 250%, **Right** and **Down** move it up to one square; each has a
slider and − / + buttons that move it in steps of 1% (a hundredth of a square). Held down, a button repeats, and after about a second it moves five steps at a time. The sample updates as you move them, and the
Check above it follows. **Reset this picture** puts it back. **Save changes** keeps them in the pack on this device
(and uses them at once if the pack is in use); **Export** then includes them. It changes the same `scale` and
`offset` of `theme.json` described above, so a pack made by hand and one adjusted in the app are the same thing.

## What a pack does not change

The quest editor map can show the pack or not: View > Textures switches it. Markers keep their letters, a false
door keeps its cross unless the pack has `falseDoor`, Zargon view keeps its semi-transparent look for what the
heroes have not seen, and the buttons, panels and colors of the app do not change. Saves and quest files never
name a pack. There are no slots for markers, fog, the selection ring, stone or dormant monsters: they stay drawn
by the app (decision 119). Team pictures show only in the team strip of play (decision 121).

## Copyright

A pack made from someone else's artwork is the maker's responsibility. The app only shows the `origin` field.
Do not put pictures cut from the Quest Book into the repository (hard rule 1): keep such packs on your own device.
