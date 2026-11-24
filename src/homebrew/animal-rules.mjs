/**
 * Animal building rules (Draw Steel: Monsters, "Animals" → "Animal Traits").
 *
 * Start from one of the default animal stat blocks and add traits. The first
 * 4 points of traits are free; each point after that adds 2 EV. Pure
 * functions, no Foundry dependencies: the caller passes in the base actor
 * data and the trait items (both from the system's compendiums).
 */

import { MODULE_ID } from "../config.mjs";
/** Base stat blocks in the system's `draw-steel.monsters` compendium. */
import { relevelActorData } from "./actor-relevel.mjs";

export const ANIMAL_BASES = [
  { key: "animal", name: "Animal", id: "G3wVCAmEi7MwsOW3", hint: "Level 1 elite harrier: quick, darting animals" },
  { key: "swarm", name: "Animal Swarm", id: "8hyc2xbJy825dRTZ", hint: "Level 1 elite hexer: insects, bats, fish" },
  { key: "bigA", name: "Big Animal A", id: "UBTaAFYnIGKvvAOj", hint: "Level 1 elite mount: horses, kangaroos" },
  { key: "bigB", name: "Big Animal B", id: "OkRrwcUUPTtqBF25", hint: "Level 2 elite mount: rhinos, big birds" },
  { key: "predA", name: "Predator A", id: "XXEwAvRCXvey9KVr", hint: "Level 1 elite brute: bears, beetles" },
  { key: "predB", name: "Predator B", id: "Y2AAe1rDENo3rDzo", hint: "Level 2 elite brute: dire wolves, toads" },
  { key: "noncombatant", name: "Noncombatant", id: "n6KfPTM9QRvDr4x2", hint: "Harmless creature to rescue or protect" },
];

export const FREE_POINTS = 4;
export const EV_PER_EXTRA_POINT = 2;

export const TRAIT_CATEGORIES = ["mobility", "defensive", "offensive", "supernatural"];

/**
 * Trait costs. `dsid` matches the trait item in the system's
 * `draw-steel.monster-features` compendium ("Animal Traits" folder).
 * `max` > 1 means the trait can be taken more than once; `upgrade` is the
 * "+1 Point" option; `options` are choices the trait asks for.
 */
export const ANIMAL_TRAITS = [
  // Mobility
  { dsid: "burrowing", name: "Burrowing", category: "mobility", cost: 2, upgrade: { cost: 1, label: "Through stone" } },
  { dsid: "climbing", name: "Climbing", category: "mobility", cost: 1 },
  { dsid: "flight", name: "Flight", category: "mobility", cost: 2, upgrade: { cost: 1, label: "Hover" } },
  { dsid: "leaping", name: "Leaping", category: "mobility", cost: 2 },
  { dsid: "slinking", name: "Slinking", category: "mobility", cost: 1 },
  { dsid: "swiftness", name: "Swiftness", category: "mobility", cost: 1, max: 2 },
  { dsid: "swimming", name: "Swimming", category: "mobility", cost: 1 },
  // Defensive
  { dsid: "camouflage", name: "Camouflage", category: "defensive", cost: 1 },
  { dsid: "fearsome", name: "Fearsome", category: "defensive", cost: 2 },
  { dsid: "pack", name: "Pack", category: "defensive", cost: 1 },
  { dsid: "plated", name: "Plated", category: "defensive", cost: 1 },
  { dsid: "spiny", name: "Spiny", category: "defensive", cost: 1 },
  { dsid: "stench", name: "Stench", category: "defensive", cost: 2 },
  { dsid: "thick-hide", name: "Thick Hide", category: "defensive", cost: 1, max: 2 },
  { dsid: "unrelenting", name: "Unrelenting", category: "defensive", cost: 2 },
  { dsid: "wiggly", name: "Wiggly", category: "defensive", cost: 1 },
  { dsid: "withdraw", name: "Withdraw", category: "defensive", cost: 2 },
  // Offensive
  { dsid: "charger", name: "Charger", category: "offensive", cost: 1 },
  { dsid: "frenzy", name: "Frenzy", category: "offensive", cost: 1 },
  { dsid: "grappler", name: "Grappler", category: "offensive", cost: 1, upgrade: { cost: 1, label: "Bane to escape" } },
  { dsid: "hunter", name: "Hunter", category: "offensive", cost: 1 },
  { dsid: "multilimb", name: "Multilimb", category: "offensive", cost: 2, max: 2 },
  { dsid: "pouncer", name: "Pouncer", category: "offensive", cost: 1 },
  { dsid: "power", name: "Power", category: "offensive", cost: 1 },
  { dsid: "projectile", name: "Projectile", category: "offensive", cost: 2, options: { label: "Damage type", choices: ["", "acid", "cold"] } },
  { dsid: "reach", name: "Reach", category: "offensive", cost: 1, max: 2, options: { label: "Damage type", choices: ["", "fire", "sonic"] } },
  { dsid: "venom", name: "Venom", category: "offensive", cost: 1 },
  { dsid: "web", name: "Web", category: "offensive", cost: 2 },
  // Supernatural
  { dsid: "death-fumes", name: "Death Fumes", category: "supernatural", cost: 10 },
  { dsid: "elemental", name: "Elemental", category: "supernatural", cost: 2, options: { label: "Element", choices: ["acid", "cold", "corruption", "fire", "lightning", "poison"], required: true } },
  { dsid: "gelatinous", name: "Gelatinous", category: "supernatural", cost: 2 },
  { dsid: "hypnosis", name: "Hypnosis", category: "supernatural", cost: 2 },
  { dsid: "imposer", name: "Imposer", category: "supernatural", cost: 2 },
  { dsid: "pass-through", name: "Pass Through", category: "supernatural", cost: 2 },
  { dsid: "translation", name: "Translation", category: "supernatural", cost: 2, upgrade: { cost: 1, label: "Hover" } },
];

export const TRAITS_BY_DSID = Object.fromEntries(ANIMAL_TRAITS.map(t => [t.dsid, t]));

/** The book's Example Animals table. */
export const ANIMAL_PRESETS = [
  { name: "Rot Bat", base: "animal", traits: { flight: {}, hunter: {}, elemental: { option: "corruption" } }, description: "A large, mangy bat with a skin-peeling bite and a terrible scream." },
  { name: "Thrazz", base: "animal", traits: { grappler: {}, hunter: {}, translation: {} }, description: "A hexocular, hexapod canine with no fur that knows no fear." },
  { name: "Wild Horse", base: "bigA", traits: { swiftness: { count: 2 }, charger: {} }, description: "A grazing equine with a remarkable top speed and a powerful charge." },
  { name: "Quadrakanga", base: "bigA", traits: { leaping: {}, multilimb: {}, pouncer: {} }, description: "A highly aggressive four-armed kangaroo whose punch can pierce steel." },
  { name: "Rhinoceros", base: "bigB", traits: { plated: {}, charger: {}, power: {} }, description: "A horn-nosed ungulate with a plated hide and poor eyesight." },
  { name: "Cass-o-war", base: "bigB", traits: { swiftness: {}, fearsome: {}, reach: {} }, description: "A long-limbed sprinting bird with a colorful collar of waddles and a whiplike tail." },
  { name: "Bear", base: "predA", traits: { climbing: {}, "thick-hide": {}, unrelenting: {} }, description: "An imposing mammal with loose, thick skin and a huge appetite." },
  { name: "Titan Beetle", base: "predA", traits: { flight: {}, plated: {}, multilimb: {} }, description: "A hardy beetle that can stand on its hind legs like an armored warrior." },
  { name: "Dire Wolf", base: "predB", traits: { swiftness: {}, pack: {}, hunter: {} }, description: "A massive wolf covered in rot and spiked fur." },
  { name: "Wode Toad", base: "predB", traits: { leaping: {}, grappler: {}, reach: { count: 2 } }, description: "A giant hairy toad with clawed limbs and two tongues, one on both ends." },
  { name: "Piranha School", base: "swarm", traits: { swimming: {}, spiny: {}, frenzy: {} }, description: "Aggressive fanged fish that leave no remnants of their prey behind." },
  { name: "Slag Mite Swarm", base: "swarm", traits: { burrowing: {}, venom: {} }, description: "Silver bugs whose powerful mandibles feed on iron and copper." },
];

/* -------------------------------------------------- */
/*  Points and EV                                     */
/* -------------------------------------------------- */

/**
 * @param {Record<string,{count?:number, upgrade?:boolean, option?:string}>} picks
 */
export function countPoints(picks) {
  let points = 0;
  for (const [dsid, p] of Object.entries(picks ?? {})) {
    const t = TRAITS_BY_DSID[dsid];
    if (!t) continue;
    const count = Math.min(Math.max(p.count ?? 1, 1), t.max ?? 1);
    points += t.cost * count;
    if (p.upgrade && t.upgrade) points += t.upgrade.cost;
  }
  return points;
}

export function calcAnimalEV(baseEV, points) {
  return baseEV + EV_PER_EXTRA_POINT * Math.max(0, points - FREE_POINTS);
}

/** Book shorthand, e.g. "Predator B: Swiftness, Pack, Hunter". */
export function animalNotation(baseName, picks) {
  const order = t => TRAIT_CATEGORIES.indexOf(t.category);
  const parts = Object.entries(picks ?? {})
    .map(([dsid, p]) => ({ t: TRAITS_BY_DSID[dsid], p }))
    .filter(x => x.t)
    .sort((a, b) => order(a.t) - order(b.t))
    .map(({ t, p }) => `${t.name}${(p.count ?? 1) > 1 ? ` x${p.count}` : ""}${p.option ? ` (${p.option})` : ""}`);
  return parts.length ? `${baseName}: ${parts.join(", ")}` : baseName;
}

/** Problems that should block creation. */
export function validatePicks(picks) {
  const errors = [];
  for (const [dsid, p] of Object.entries(picks ?? {})) {
    const t = TRAITS_BY_DSID[dsid];
    if (t?.options?.required && !p.option) errors.push(`${t.name} needs a ${t.options.label.toLowerCase()}.`);
  }
  return errors;
}

/* -------------------------------------------------- */
/*  Applying traits                                   */
/* -------------------------------------------------- */

const potency = (characteristic, value) => ({ value: String(value), characteristic });

/** The signature ability, or the first damaging main action if none is marked (some compendium entries miss the flag). */
export function signatureOf(items) {
  const abilities = items.filter(i => i.type === "ability");
  return abilities.find(i => i.system?.category === "signature")
    ?? abilities.find(i => i.system?.type === "main" && Object.values(i.system?.power?.effects ?? {}).some(e => e.type === "damage"))
    ?? abilities.find(i => i.system?.type === "main");
}

function damageEffects(ability) {
  return Object.values(ability?.system?.power?.effects ?? {}).filter(e => e.type === "damage");
}

/**
 * Build a custom animal's actor data.
 * @param {object} base      Base stat block actor data (toObject() of a compendium actor)
 * @param {object} picks     {dsid: {count, upgrade, option}}
 * @param {Record<string, object>} traitItems  dsid → trait item data (toObject())
 * @param {object} [opts]
 * @param {string} [opts.name]
 * @param {string} [opts.description]
 * @param {number} [opts.level]   Re-level the finished animal ("Adjusting Monster Levels")
 * @param {Function} [opts.randomID]
 * @returns {{data: object, notes: string[]}}
 */
export function buildAnimalData(base, picks, traitItems, opts = {}) {
  const randomID = opts.randomID ?? (() => Math.random().toString(36).slice(2, 18).padEnd(16, "0"));
  const data = structuredClone(base);
  delete data._id;
  delete data.folder;
  delete data._stats;
  delete data.ownership;
  delete data.sort;
  data.items = (data.items ?? []).map(i => ({ ...i }));
  data.flags ??= {};
  const notes = [];
  const sys = data.system;
  const sig = signatureOf(data.items);
  if (sig && sig.system.category !== "signature") sig.system.category = "signature";

  const points = countPoints(picks);
  sys.ev = calcAnimalEV(base.system?.ev ?? 0, points);
  if (opts.name) {
    data.name = opts.name;
    if (data.prototypeToken) data.prototypeToken.name = opts.name;
  }

  for (const [dsid, p] of Object.entries(picks ?? {})) {
    const t = TRAITS_BY_DSID[dsid];
    const item = traitItems?.[dsid];
    if (!t) continue;
    const count = Math.min(Math.max(p.count ?? 1, 1), t.max ?? 1);

    // Add the trait item(s) from the compendium
    if (item) {
      for (let n = 0; n < count; n++) {
        const copy = structuredClone(item);
        copy._id = randomID();
        delete copy.folder; delete copy._stats; delete copy.ownership;
        if (count > 1 && n > 0) copy.name = `${copy.name} (${n + 1})`;
        if (p.option) copy.name = `${copy.name} (${p.option[0].toUpperCase()}${p.option.slice(1)})`;
        // Projectile: the signature gets an explicit ranged distance below
        if (dsid === "projectile") copy.effects = [];
        copy.effects = (copy.effects ?? []).map(e => ({ ...e, _id: randomID() }));
        data.items.push(copy);
      }
    } else {
      notes.push(`Trait item "${t.name}" wasn't found in the compendium; added the stat changes only.`);
    }

    // Stat-block changes the trait items don't make on their own
    switch (dsid) {
      case "flight":
      case "translation":
        if (p.upgrade) sys.movement.hover = true;
        break;
      case "charger":
        if (sig) sig.system.keywords = [...new Set([...(sig.system.keywords ?? []), "charge"])];
        break;
      case "reach":
        if (sig) {
          const d = sig.system.distance;
          if (["melee", "meleeRanged", "ranged"].includes(d.type)) d.primary = String(Number(d.primary || 1) + 2 * count);
          if (p.option) for (const e of damageEffects(sig)) for (const tier of ["tier1", "tier2", "tier3"]) e.damage[tier].types = [p.option];
        }
        break;
      case "projectile":
        if (sig) {
          const d = sig.system.distance;
          sig.system.keywords = [...new Set([...(sig.system.keywords ?? []), "ranged"])];
          if (d.type === "melee") { d.type = "meleeRanged"; d.secondary = "10"; }
          else if (d.type === "ranged") d.primary = String(Number(d.primary || 0) + 10);
          if (p.option) for (const e of damageEffects(sig)) for (const tier of ["tier1", "tier2", "tier3"]) e.damage[tier].types = [p.option];
        }
        break;
      case "venom":
        if (sig) {
          const id = randomID();
          const pot = t => ({ value: `@potency.${t === "tier1" ? "weak" : t === "tier2" ? "average" : "strong"}`, characteristic: t === "tier1" ? "none" : "" });
          sig.system.power.effects[id] = {
            _id: id, type: "damage", name: "Venom", img: null, sort: 50,
            damage: Object.fromEntries(["tier1", "tier2", "tier3"].map(t => [t, { value: "2", types: ["poison"], ignoredImmunities: [], potency: pot(t) }])),
          };
          const aid = randomID();
          sig.system.power.effects[aid] = {
            _id: aid, type: "applied", name: "Weakened", img: null, sort: 51,
            applied: Object.fromEntries(["tier1", "tier2", "tier3"].map(t => [t, {
              display: "{{potency}} weakened (save ends)",
              effects: { weakened: { condition: "failure", end: "save", properties: [] } },
              potency: potency("might", 1),
            }])),
          };
        }
        break;
      case "grappler":
        if (sig) {
          const id = randomID();
          sig.system.power.effects[id] = {
            _id: id, type: "applied", name: "Grabbed", img: null, sort: 52,
            applied: Object.fromEntries(["tier1", "tier2", "tier3"].map(t => [t, {
              display: "{{potency}} grabbed",
              effects: { grabbed: { condition: "failure", end: "", properties: [] } },
              potency: potency("agility", 1),
            }])),
          };
        }
        break;
      case "elemental":
        if (p.option) {
          sys.damage ??= {};
          sys.damage.immunities ??= {};
          sys.damage.immunities[p.option] = Math.max(sys.damage.immunities[p.option] ?? 0, 3);
          for (const ab of data.items.filter(i => i.type === "ability" && (i.system?.keywords ?? []).includes("strike"))) {
            for (const e of damageEffects(ab)) for (const tier of ["tier1", "tier2", "tier3"]) e.damage[tier].types = [p.option];
          }
          if (sys.monster) sys.monster.freeStrikeType = p.option;
        }
        break;
      case "imposer":
        // Size increases by 1 to a minimum of 2; the trait's effect adds +1, so
        // a size 1 creature is set to 1 here and becomes 2 with the effect.
        if (sys.combat?.size && sys.combat.size.value < 1) sys.combat.size.value = 1;
        break;
    }
  }

  // Higher (or lower) level animals: adjust the finished stat block; trait EV is kept on top
  if (opts.level && sys.monster && opts.level !== sys.monster.level) {
    const r = relevelActorData(data, opts.level, {
      evBonus: EV_PER_EXTRA_POINT * Math.max(0, points - FREE_POINTS),
      skipEffects: new Set(["Venom"]),
    });
    Object.assign(data, r.data);
    notes.push(...r.notes);
  }

  if (opts.description) {
    data.system.biography ??= {};
    data.system.biography.value = `<p>${opts.description}</p>`;
  }
  foundry_setFlag(data, "animal", { base: base.name, picks, points, level: data.system?.monster?.level, notation: animalNotation(base.name, picks) });
  return { data, notes };
}

function foundry_setFlag(data, key, value) {
  data.flags[MODULE_ID] ??= {};
  data.flags[MODULE_ID][key] = value;
}
