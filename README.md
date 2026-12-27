# FEAR TAKES SHAPE — v12

**One legend. One description. Infinite monsters.**

v12 restructures the piece. The doors, the eight encounter scenes, the anatomy diagram and the old endings are gone. In their place: legends you interpret yourself, and a living universe that keeps every creature anyone has imagined in this browser.

## The journey

1. **Your own monster.** It begins at once, with no introduction. You capture a shape (and can retake it), then drag anatomical parts onto it across eight categories: eyes, teeth, horns, limbs, forms, claws, fur and aura. Any part can be used more than once, and every part can be moved, resized, rotated or removed. Then you give it a name.
2. **The creator.** The monster asks *"And who imagined me?"* The answer goes into the same floating underline slots as its name. It is asked once and kept for the session. The finished monster joins the **unclassified** family.
3. **The legends.** Eight names float at different depths in the dark: Nessie, Bigfoot, Kraken, Mothman, Leshy, Yeti, Yuki-onna and Will-o'-the-wisp. They drift, move with the cursor and step slightly aside when it comes near. Choosing one brings its description forward in two parts, kept visibly apart:
   - **Legend:** what the stories and sightings describe.
   - **What is known:** what is actually established.

   No illustration of the creature is shown.
4. **Your interpretation.** The same creation system starts again. Parts that relate to the legend are offered first and slightly larger, but nothing is withheld and nothing is judged. The creature's title (for example *DANI'S YETI*) stays at the top left. Hover over it, focus it or press it to read the legend again.
5. **The arrival.** The creature appears alone at the centre and breathes. The interface disappears and the camera pulls back while the other creatures appear, nearest first. Your creature drifts into its family, its title appears briefly, and then control returns to you.
6. **The universe.** You can explore freely. The **+** (bottom right) leads back to the legends to imagine another creature. Nothing is ever lost.

## The living universe (`js/universe.js`)

**Space.** The universe is a near-black world, 9000 × 6000, that wraps around on itself. It appears endless, but the zoom limits ensure no creature is ever on screen twice. Each creature has a depth, which sets its size, its parallax and how much fog lies in front of it.

**Families.** The families are loose clusters, each with an abstract atmosphere, a very faint name and no container:

| Family | Atmosphere |
|---|---|
| Yeti | cold mist |
| Nessie | slow water lines |
| Kraken | deeper darkness |
| Leshy | branching growth |
| Mothman | occasional distant red eyes |
| Yuki-onna | drifting snow |
| Bigfoot | heavy shadow and trunk-like columns |
| Will-o'-the-wisp | isolated lights |
| Unclassified | plain fog, at the centre |

**Life.** Every creature floats, breathes and tilts on its own rhythm (its saved phase, tempo and amplitude). The largest few on screen, the focused one and a new arrival are drawn live, with moving appendages, flowing parts and blinking eyes that follow the cursor. The rest use cached sprites that are animated by transform.

**Navigation.**

| Action | Control |
|---|---|
| Move around | drag (with inertia) or arrow keys |
| Zoom toward the cursor | wheel or pinch, or `+` / `−` |
| Name and legend | hover over a creature |
| Approach a creature | click it |
| Step back | Esc, the back arrow, or click empty space |

When you approach a creature, the camera comes close and the information appears beside it, not in a window: title, legend and origin, creator and date. *the legend* opens the description.

**Performance.** Off-screen creatures are skipped. Sprites are built progressively, nearest first, within about 7 ms per frame, and kept between visits. In testing, 254 creatures ran at the same frame rate as 50.

## The anatomy library (`js/anatomy.js`)

v12 adds 23 parts and two new drawing primitives, a **membrane** and **light**:

| Category | New parts |
|---|---|
| Eyes | reptilian, enormous, glowing red points, cluster of eyes |
| Horns | bark antlers, branches, feathered antennae |
| Limbs | enormous feet, very long arm |
| Forms (new) | long neck with a small head, curling tail, fin, torn moth wing, roots, heavy tentacle |
| Fur | long black hair, moss |
| Aura (new) | leaves, flowing pale fabric, ghostly trailing form, cold flame, floating lights, drifting motes |

## Storage (`js/archive.js`)

Each creature is stored as its **configuration**, never as a picture, so it can be rebuilt and kept alive.

A record holds:
- a unique id, the kind (original or legend), the legend and family;
- the creator, the personal name and the date (ISO);
- the seed and animation parameters (phase, tempo, amplitude);
- the full creature: the captured outline radii, the sculpted deformation, and every part in layer order with its position (angle and depth), scale, rotation, length, side, limb target and seed.

**What is local only:**
- Creatures are kept in this browser's `localStorage` (`fts.archive.v1`). They survive a refresh and a restart of the browser.
- They are **not shared** with other devices, other browsers or other people. Each visitor sees only what was made in their own browser, plus the demonstration specimens.
- The creator's name is kept in `sessionStorage` for the session. The mute choice is kept in `localStorage`.

**Demonstration specimens.** 54 creatures (6 per family) are generated deterministically when the page opens. They are labelled *Specimen 01* and so on and marked *"demonstration specimen · not made by a visitor"* both on hover and when approached. They carry no person's name and are never saved.

**Connecting a shared database.** Storage goes through an adapter with two asynchronous methods, `list()` and `add(record)`. To share creatures between visitors, register a Supabase or Firebase adapter with `FTS.Archive.use(adapter)`. A ready Supabase example (table schema and adapter) is in the header comment of `js/archive.js`. Nothing else needs to change.

## Other changes

- **Sound.** The door creak and all encounter sounds are removed. The generated ambience has new quieter moods for the legends and the universe. A single discreet control at the top right mutes or unmutes, and the choice is remembered.
- **Leaving the page.** You are warned only if a creature is unfinished. Everything that has been released is already stored.
- **Addresses for presenting and testing:**
  - `?stage=universe` opens straight into the universe.
  - `?stage=legends` opens straight into the legends.
  - `?fresh=1` ignores stored creatures.
- **Reduced motion.** Drift, parallax and float are reduced, and the arrival sequence runs faster.

## Known limitations

- **No sharing yet.** The universe is shared only once a database adapter is connected (see above).
- **Browser storage limit.** `localStorage` usually allows about 5 MB, roughly 1,500–3,000 creatures. If it fills up, a new creature stays for the current visit only, and a warning is written to the console.
- **Frame rate.** About 30 fps in a headless browser without a GPU. A normal desktop browser should be smoother.
- **No undo after release.** A creature cannot be edited once it has been released into the universe.
- **Desktop first.** Designed for 1920×1080. Touch works (drag, pinch, tap), but the layout is tuned for desktop.

## Files

| File | Contents |
|---|---|
| `js/stages.js` | stage manager and flow (01–09 creation, 10 naming, 11 creator, 12 legends, 13 universe) |
| `js/legends-data.js` | the eight legends: description, what is known, priority parts, atmosphere |
| `js/legend-space.js` | the floating legend names, the description, the legend kept at hand during creation |
| `js/universe.js` | the living universe |
| `js/archive.js` | records, local storage, database adapter interface, demonstration specimens |
| `js/anatomy.js` · `attach.js` · `selection.js` · `editor.js` · `behavior.js` | parts library, placement, floating selection, editing, life |
| `js/audio.js` | generated sound, moods, mute |

Earlier versions (v1–v11) are unchanged in their own folders and zips.
