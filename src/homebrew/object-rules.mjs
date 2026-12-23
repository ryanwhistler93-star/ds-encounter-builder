/**
 * Dynamic terrain object rules (Draw Steel: Monsters, "Dynamic Terrain").
 *
 * The book gives terrain objects as ready-made stat blocks rather than a
 * building formula, so suggestions here are calibrated on the 35 official
 * objects in the system compendium:
 *  - Siege engines and large fortifications: EV and damage follow the
 *    monster formulas for a platoon of that level and role (16/24 damage
 *    values exact, 23/24 within 2).
 *  - Relics (supernatural objects): EV follows the elite formula.
 *  - Power fixtures: EV about level + 2 (Holy Idol, Psionic Shard: 7 at level 5).
 *  - Traps, triggers and hazards: low EV (about the object's level). Small
 *    one-target traps deal halved damage; damaging hazards and mechanisms
 *    deal roughly full damage.
 *
 * Pure functions, no Foundry dependencies.
 */

import { MODULE_ID } from "../config.mjs";

export const OBJECT_CATEGORIES = ["hazard", "fortification", "trap", "trigger", "relic", "siegeEngine"];
export const OBJECT_ROLES = ["ambusher", "artillery", "brute", "controller", "defender", "harrier", "hexer", "mount", "support"];
export const DAMAGE_TYPES = ["acid", "cold", "corruption", "fire", "holy", "lightning", "poison", "psychic", "sonic"];
export const CONDITIONS = ["bleeding", "dazed", "frightened", "grabbed", "prone", "restrained", "slowed", "taunted", "weakened"];
export const ABILITY_TYPES = ["freeTriggered", "triggered", "main", "maneuver", "none"];
export const DISTANCE_TYPES = ["melee", "ranged", "burst", "aura", "cube", "line", "wall", "self", "special"];
const TIERS = ["tier1", "tier2", "tier3"];
const ROLE_DAMAGE = { ambusher: 1, artillery: 1, brute: 1 };

/**
 * Weight classes for suggestions.
 * `damage`: "half" (small traps) or "full".
 */
export const OBJECT_WEIGHTS = {
  light: { label: "Small trap or trigger", damage: "half", hint: "Snares, darts, bear traps, switches: a few Stamina, EV about its level." },
  standard: { label: "Hazard or mechanism", damage: "full", hint: "Pillars, rams, lava, corrosive pools: hits like a monster, EV a little above its level." },
  fixture: { label: "Power fixture", damage: "full", hint: "Holy idols, psionic shards: a fixture that powers one side of the fight. EV about level + 2." },
  engine: { label: "Siege engine or large fortification", damage: "full", hint: "Ballistae, catapults, cauldrons, watchtowers: platoon-sized EV and Stamina." },
  relic: { label: "Relic (supernatural object)", damage: "full", hint: "Obelisks, thrones, hypercubes: an encounter built around it, elite-sized EV." },
};

/** Default weight for a category. */
export function defaultWeight(category) {
  return { trap: "light", trigger: "light", hazard: "standard", fortification: "standard", siegeEngine: "engine", relic: "relic" }[category] ?? "standard";
}

/**
 * Suggested numbers for a custom object.
 * @returns {{ev:number, evRange:[number,number], stamina:[number,number], perSquare:boolean, damage:number[]}}
 */
export function suggestObjectStats({ level = 1, role = "", weight = "standard" }) {
  const L = Math.min(Math.max(Number(level) || 1, 1), 10);
  const base = 4 + L + (ROLE_DAMAGE[role] ?? 0) + (weight === "relic" ? 1 : 0);
  const mults = [0.6, 1.1, 1.4];
  const half = (OBJECT_WEIGHTS[weight]?.damage ?? "full") === "half";
  const damage = mults.map(m => (half ? Math.ceil((base * m) / 2) : Math.ceil(base * m)));
  for (let i = 1; i < 3; i++) if (damage[i] <= damage[i - 1]) damage[i] = damage[i - 1] + 1;

  switch (weight) {
    case "light":
      return { ev: L, evRange: [Math.max(1, L - 1), L + 1], stamina: [1, 6], perSquare: false, damage };
    case "fixture":
      return { ev: L + 2, evRange: [L + 2, 2 * L + 4], stamina: [7 * L, 12 * L], perSquare: false, damage };
    case "engine":
      return { ev: 2 * L + 4, evRange: [2 * L + 4, 2 * L + 6], stamina: [10 * L + 10, 20 * L + 10], perSquare: false, damage };
    case "relic":
      return { ev: 2 * (2 * L + 4), evRange: [2 * (2 * L + 4), 2 * (2 * L + 4)], stamina: [25 * L, 35 * L], perSquare: false, damage };
    default:
      return { ev: L + 1, evRange: [L, L + 2], stamina: [3, 12], perSquare: true, damage };
  }
}

/** Official objects similar to a design, for the comparison list. */
export function similarObjects(index, { category, level }) {
  return index
    .filter(o => o.category === category || Math.abs((o.level ?? 0) - level) <= 1)
    .sort((a, b) => (b.category === category) - (a.category === category) || Math.abs(a.level - level) - Math.abs(b.level - level))
    .slice(0, 6);
}

/* -------------------------------------------------- */
/*  Design → actor data                               */
/* -------------------------------------------------- */

const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const paras = s => String(s ?? "").split(/\n\s*\n/).map(t => t.trim()).filter(Boolean).map(t => `<p>${esc(t).replace(/\n/g, "<br>")}</p>`).join("");
const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : "");

export function blankDesign() {
  return {
    name: "", description: "", img: "",
    category: "trap", role: "ambusher", level: 1, weight: "light",
    ev: 1, area: "", stamina: 3, squareStamina: false,
    sizeValue: 1, sizeLetter: "S", sizeText: "", direction: "", typical: "",
    immunityAll: 0, immunities: {},
    hidden: false, hiddenText: "",
    deactivate: "", activate: "", activateEffect: "", alliedAwareness: "",
    ability: {
      enabled: true, name: "", type: "freeTriggered", keywords: ["weapon"],
      distanceType: "melee", distancePrimary: 1, distanceSecondary: 1, distanceTertiary: 1,
      targetText: "The triggering creature", targetValue: 1, rollBonus: 2, test: "",
      tiers: [0, 1, 2].map(i => ({ damage: "", damageType: "", condition: "", end: "save", potencyChar: "", potencyValue: i, other: "" })),
      effectAfter: "",
    },
    upgrades: [],
  };
}

function feature(name, html, img, randomID, sort) {
  return { _id: randomID(), name, type: "feature", img, sort, system: { description: { value: html, director: "" } } };
}

function buildAbility(a, randomID) {
  const effects = {};
  const tiers = a.tiers ?? [];
  const has = f => tiers.some(t => String(t?.[f] ?? "").trim() !== "");
  const potency = (t, i) => (t.potencyChar
    ? { value: String(t.potencyValue ?? i), characteristic: t.potencyChar }
    : { value: String(i), characteristic: i === 0 ? "none" : "" });

  if (has("damage")) {
    const id = randomID();
    effects[id] = {
      _id: id, type: "damage", name: "", img: null, sort: 0,
      damage: Object.fromEntries(TIERS.map((k, i) => [k, {
        value: String(tiers[i]?.damage || 0), types: tiers[i]?.damageType ? [tiers[i].damageType] : [],
        ignoredImmunities: [], potency: { value: String(i), characteristic: i === 0 ? "none" : "" },
      }])),
    };
  }
  if (has("condition")) {
    const id = randomID();
    effects[id] = {
      _id: id, type: "applied", name: "", img: null, sort: 1,
      applied: Object.fromEntries(TIERS.map((k, i) => {
        const t = tiers[i] ?? {};
        if (!t.condition) return [k, { display: "", effects: {}, potency: { value: String(i), characteristic: i === 0 ? "none" : "" } }];
        const endLabel = { save: " (save ends)", turn: " (EoT)", encounter: " (EoE)", "": "" }[t.end ?? ""] ?? "";
        return [k, {
          display: `${t.potencyChar ? "{{potency}} " : ""}${t.condition}${endLabel}`,
          effects: { [t.condition]: { condition: t.potencyChar ? "failure" : "always", end: t.end ?? "", properties: [] } },
          potency: potency(t, i),
        }];
      })),
    };
  }
  if (has("other")) {
    const id = randomID();
    effects[id] = {
      _id: id, type: "other", name: "", img: null, sort: 2,
      other: Object.fromEntries(TIERS.map((k, i) => [k, { display: tiers[i]?.other ?? "", potency: { value: String(i), characteristic: i === 0 ? "none" : "" } }])),
    };
  }

  const special = {};
  if (a.effectAfter?.trim()) {
    const id = "after".padEnd(16, "0");
    special[id] = { _id: id, type: "base", before: false, name: "", img: null, sort: 0, description: paras(a.effectAfter) };
  }
  const anyTier = Object.keys(effects).length > 0;
  return {
    _id: randomID(), name: a.name || "Activation", type: "ability", img: null, sort: 300000,
    system: {
      type: a.type || "freeTriggered",
      category: "", resource: null,
      keywords: a.keywords ?? [],
      trigger: "", story: "",
      distance: { type: a.distanceType || "special", primary: String(a.distancePrimary ?? 1), secondary: String(a.distanceSecondary ?? 1), tertiary: String(a.distanceTertiary ?? 1) },
      damageDisplay: a.distanceType === "ranged" ? "ranged" : "melee",
      target: { type: "creatureObject", value: a.targetValue ?? null, custom: a.targetText ?? "" },
      power: {
        // Objects have no characteristics: a flat bonus, or a test the target makes
        roll: a.test
          ? { formula: "@chr", characteristics: [a.test], reactive: true }
          : { formula: anyTier ? String(a.rollBonus ?? 2) : "@chr", characteristics: [], reactive: false },
        effects,
      },
      effects: special,
    },
  };
}

/**
 * Build object actor data from a design.
 * @param {object} d  Design (see blankDesign())
 * @param {object} [opts]
 * @param {Function} [opts.randomID]
 */
export function buildObjectData(d, opts = {}) {
  const randomID = opts.randomID ?? (() => Math.random().toString(36).slice(2, 18).padEnd(16, "0"));
  const items = [];
  let sort = 100000;
  const next = () => (sort += 100000);

  items.push(feature("Deactivate", paras(d.deactivate || "The object can't be deactivated."), "icons/tools/hand/screwdriver-steel-grey.webp", randomID, next()));
  if (d.activate?.trim() || d.activateEffect?.trim()) {
    const effectLine = d.activateEffect?.trim()
      ? `<p><strong>Effect:</strong> ${esc(d.activateEffect.trim())}</p>`
      : (d.ability?.enabled ? `<p><strong>Effect:</strong> The ${esc(d.ability.name || "Activation")} ability.</p>` : "");
    items.push(feature("Activate", paras(d.activate) + effectLine, "icons/magic/symbols/runes-triangle-orange.webp", randomID, next()));
  }
  if (d.hidden) items.push(feature("Hidden", paras(d.hiddenText || `The ${d.name || "object"} is hidden until triggered or detected.`), "icons/magic/perception/shadow-stealth-eyes-purple.webp", randomID, next()));
  if (d.alliedAwareness?.trim()) items.push(feature("Allied Awareness", paras(d.alliedAwareness), "icons/skills/social/diplomacy-handshake.webp", randomID, next()));
  if (d.ability?.enabled) items.push(buildAbility(d.ability, randomID));

  // Upgrades: disabled effects that add EV, as in the official compendium
  const effects = (d.upgrades ?? []).filter(u => u.name?.trim()).map(u => ({
    _id: randomID(),
    name: u.name.trim(),
    img: "icons/svg/upgrade.svg",
    type: "base",
    disabled: !u.active,
    transfer: false,
    description: paras(u.description),
    system: { changes: Number(u.ev) ? [{ key: "system.ev", value: Number(u.ev), priority: null, type: "add", phase: "initial" }] : [] },
  }));

  const immunities = {};
  if (Number(d.immunityAll)) immunities.all = Number(d.immunityAll);
  for (const [k, v] of Object.entries(d.immunities ?? {})) if (Number(v)) immunities[k] = Number(v);

  const isSquares = !!d.sizeText?.trim();
  return {
    name: d.name?.trim() || "Terrain Object",
    type: "object",
    img: d.img || "icons/environment/traps/trap-jaw-tan.webp",
    system: {
      ev: Number(d.ev) || 0,
      stamina: { value: Number(d.stamina) || 0, max: Number(d.stamina) || 0, temporary: 0 },
      combat: {
        size: {
          value: Number(d.sizeValue) || 1,
          letter: isSquares ? "M" : (d.sizeLetter || "M"),
          text: d.sizeText?.trim() ?? "",
          direction: d.direction?.trim() ?? "",
          typical: d.typical?.trim() ?? "",
        },
        stability: 0,
      },
      damage: { immunities },
      biography: { value: paras(d.description), director: "" },
      object: {
        level: Number(d.level) || 1,
        category: d.category || "",
        role: d.role || "",
        area: d.area?.trim() ?? "",
        squareStamina: !!d.squareStamina,
      },
    },
    items,
    effects,
    flags: { [MODULE_ID]: { object: { weight: d.weight, homebrew: true } } },
  };
}

/**
 * Copy an official object with chosen upgrades switched on.
 * @param {object} base        Object actor data (toObject())
 * @param {object} [opts]
 * @param {string} [opts.name]
 * @param {string[]} [opts.activeUpgrades]  Effect ids to enable
 */
export function customiseOfficialObject(base, opts = {}) {
  const data = structuredClone(base);
  delete data._id; delete data.folder; delete data._stats; delete data.ownership; delete data.sort;
  if (opts.name?.trim()) {
    data.name = opts.name.trim();
    if (data.prototypeToken) data.prototypeToken.name = data.name;
  }
  const on = new Set(opts.activeUpgrades ?? []);
  for (const e of data.effects ?? []) if (on.has(e._id)) e.disabled = false;
  data.flags ??= {};
  data.flags[MODULE_ID] = { ...(data.flags[MODULE_ID] ?? {}), object: { base: base.name, upgrades: [...on] } };
  return data;
}

/** EV of an official object with upgrades switched on (for previews). */
export function officialEV(base, activeUpgrades = []) {
  const on = new Set(activeUpgrades);
  let ev = Number(base.system?.ev) || 0;
  for (const e of base.effects ?? []) {
    if (!on.has(e._id)) continue;
    for (const c of e.system?.changes ?? []) if (c.key === "system.ev" && c.type === "add") ev += Number(c.value) || 0;
  }
  return ev;
}

export const labelFor = {
  category: k => ({ siegeEngine: "Siege Engine" }[k] ?? cap(k)),
  role: cap,
};
