# DS: Encounter Builder

[![Latest Release](https://img.shields.io/github/v/release/ryanwhistler93-star/ds-encounter-builder?label=Latest&color=4aa94a)](https://github.com/ryanwhistler93-star/ds-encounter-builder/releases/latest)

A Foundry VTT module for the [Draw Steel](https://mcdmproductions.com) system. It gives Directors tools to build balanced encounters, plus monster, animal, retainer and terrain object builders that follow the rules in *Draw Steel: Monsters*.

> **Based on [Draw Steel - Encounter Builder](https://github.com/OmerCora/draw-steel-encounter-builder) by OmerCora.** This is an independent continuation with its own module ID (`ds-encounter-builder`). You can have both installed, but enable only one of them in a world.

## Summary

Encounter Builder gives Directors a dedicated two-panel interface for composing encounters. Browse monsters from any loaded compendium, drag them into your encounter, organize them into squads, and instantly see whether you're within budget, export the encounter into a journal or deploy them directly into the scene and create the combat encounter.

## Overview


<img width="230" height="83" alt="Screenshot 2026-03-31 154440" src="https://github.com/user-attachments/assets/4519aa5b-960f-4877-a2b0-d1ac2d6fbb6d" />

<img width="1101" height="820" alt="Screenshot 2026-03-31 175116" src="https://github.com/user-attachments/assets/45973040-b8a5-497a-a986-a3f860a09848" />

### Encounter Math

- **Automatic budget calculation** using the official formulas: Party ES = Hero ES × effective heroes, with Victories factored in
- **Five difficulty tiers:** Trivial, Easy, Standard, Hard, and Extreme with computed EV budget ranges
- **Live EV progress bar** with color-coded zones (orange for under-budget, green for on-budget, red overflow)
- **Suggested monster level range** based on hero level and victories, with solo-specific caps
- **Level danger warnings** monsters above the recommended range are flagged with a ☠️ icon and red left border

### Monster Browser (Left Panel)
- **Full compendium indexing** of all loaded NPC packs with search bar
- **Filter by:** role (multi-select chips), organization (dropdown), level (all / suggested / specific 1–11), and source pack (multi-select chips)
- **Sort** by EV (default) or name
- **Click to add** or **drag to canvas** to spawn tokens
- **Preview button** hover over a monster's portrait to open its full sheet

### Selected Monsters (Right Panel)
- **Drag from browser** directly into the selected list or into a specific squad group
- **Increment/decrement** monster counts per entry (minions add/remove in groups of 4)
- **Squad groups** create named groups, drag monsters between them, and designate a squad captain
- **Drag to reorder** between groups, or drag out to ungrouped
- **Drag to canvas** to place tokens from the selected list

### Deploy to Scene
- **Name the encounter** in the top bar; the name is used for the journal title and the deploy message, and stored on the combat (`flags.draw-steel-encounter-builder.encounterName`)
- **Numbered tokens:** actors whose prototype token has "Append Number" get one number each (continuing after any already on the scene) instead of all sharing the same number
- **One-click deployment** places all selected monsters onto the active scene in an organized grid layout
- Monsters are **grouped spatially** matching your squad groupings, with 1-cell gaps between groups
- **Combat encounter** is created automatically with all tokens added as combatants
- **Draw Steel combatant groups** are configured with proper type (squad/base), stamina pools, and captain assignments

<img width="1227" height="751" alt="Screenshot 2026-03-31 175158" src="https://github.com/user-attachments/assets/ac9f32fa-d7ed-4b0c-ad2e-0c3da4d14403" />


### Journal Export
- **Save to Journal** creates a JournalEntry with a full encounter summary:
  - Target vs. actual difficulty, total EV, budget range, party ES
  - Creature list with `@UUID` links (clickable in Foundry)
  - Squad groupings with captain designation
  - Adjustment suggestions for ±1 hero (how much EV to add or remove)
- Journals are auto-organized into an "Encounter Builder" folder

<img width="974" height="910" alt="Screenshot 2026-03-31 175243" src="https://github.com/user-attachments/assets/e3bf974c-1d65-4f4f-8017-34bc042485bf" />


### Smart Token Placement
- Dragging a compendium monster to the canvas checks for an existing world actor (by `sourceId` flag) before importing
- New imports go into an auto-created "Encounter Builder" Actor folder to keep the sidebar clean
- Works from both the browser panel and the selected monsters panel

### Homebrew Monster Builder
Builds monsters with the *Draw Steel: Monsters* building rules:
- **EV, Stamina, free strike, characteristics and potency** from level, role and organization. The numbers were checked against all 445 official monsters in the system compendium: free strike is the tier 1 damage without the characteristic, horde and minion damage is halved and rounded down, and minion strikes don't add the characteristic
- **Per-ability damage:** each ability's suggested damage comes from its own Strike keyword, distance and target count
- **Stat block structure:** the first ability is the signature; leaders and solos get villain actions; solos get the Solo Monster trait (end effect and two turns); minions get a With Captain bonus (common bonuses become working active effects); the free strike takes the signature's damage type
- **Book check:** the preview compares the monster with the formulas and flags anything well off them

### Animal Builder
Uses the animal trait rules from *Draw Steel: Monsters*:
- Start from one of the default animal stat blocks (Animal, Animal Swarm, Big Animal A/B, Predator A/B, or Noncombatant), or from one of the **12 example animals** in the book (dire wolf, wild horse, wode toad, and so on)
- Choose **mobility, defensive, offensive and supernatural traits**, including ×2 picks, "+1 point" upgrades and choices like Elemental's damage type. The first 4 points are free; each point after that adds 2 EV
- Trait rules and effects come from the system's own Animal Traits compendium. Signature changes (Charger, Reach, Projectile, Venom, Grappler, Elemental) are applied to the ability itself
- **Any level:** pick a level and the finished animal is scaled with the "Adjusting Monster Levels" rules (EV, Stamina, free strike, characteristics, damage); trait EV is kept on top
- Animals go in a "Homebrew Animals" folder, with the book's shorthand (e.g. "Predator B: Swiftness, Pack, Hunter") saved on the actor

### Retainer Builder
Uses the *Draw Steel: Monsters* retainer rules:
- **Official retainers** from the system compendium, or a **custom retainer** made from any monster that isn't a minion, leader or solo (pick from the list or drag an NPC onto the window)
- Custom retainers get 21 Stamina at level 1, a single-target signature, no Malice abilities or options, and the role advancement abilities
- Pick a **mentor** (their level sets the retainer's level, and their player owns the retainer) and the window applies the Retainer Advancement table: +9 Stamina per level, characteristic increases at levels 2, 5 and 8 (you choose which), +2 free strike at 3, 6 and 9, and an advancement ability at 4, 7 and 10 (the retainer's own or its role ability)
- The signature ability's damage scales with `@level`, so it keeps growing as the retainer levels up on its sheet

Tests: `node --test tests/*.test.mjs`

### Terrain Object Builder
Makes dynamic terrain (traps, hazards, fortifications, mechanisms, power fixtures, siege engines and supernatural relics) as Draw Steel object actors:
- **Official object:** copy any of the 35 terrain objects from *Draw Steel: Monsters*, rename it, and tick the upgrades you want. Their EV is added automatically, and the rest stay on the sheet's Effects tab to switch on later
- **Design your own:** category, role, level, EV (including per-area EV for hazards), Stamina (including per square), size or area, immunities, Deactivate and Activate text, Hidden, Allied Awareness, an ability with a power roll or a test the target makes (damage, conditions with potency, other effects per tier), and your own upgrades with EV costs
- **Suggested numbers:** the book gives terrain objects as finished stat blocks rather than a formula, so the builder suggests EV, Stamina and damage taken from the official objects. Siege engines and relics follow the monster formulas (the catapult's EV 10 and 5/9/12 damage, for example). Small traps hit for about half. It also lists similar official objects to compare against
- Objects go in a "Homebrew Objects" folder

## Installation

In Foundry's **Install Module** dialog, paste this manifest URL:

```
https://github.com/ryanwhistler93-star/ds-encounter-builder/releases/latest/download/module.json
```

Or download `ds-encounter-builder.zip` from the [latest release](https://github.com/ryanwhistler93-star/ds-encounter-builder/releases/latest) and unzip it into your `Data/modules` folder.

## Compatibility

| | Version |
|---|---|
| **Foundry VTT** | v13+ (verified 14.360) |
| **Draw Steel System** | v1.0+ (checked against 1.3) |

## License

Module code is licensed under [MIT](LICENSE).

This module uses content from *Draw Steel: Heroes* (ISBN: 978-1-7375124-7-9) and *Draw Steel: Monsters* under the [DRAW STEEL Creator License](https://mcdm.gg/DS-license).

## Credits

The encounter builder, monster browser, journal export, scene deployment and the original homebrew monster and ability builders are the work of **OmerCora**. If you find them useful, consider supporting the original author:

[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/G2G263V03)

---

*DS: Encounter Builder is an independent product published under the DRAW STEEL Creator License and is not affiliated with MCDM Productions, LLC. DRAW STEEL © 2024 MCDM Productions, LLC.*
