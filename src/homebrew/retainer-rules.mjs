/**
 * Retainer rules (Draw Steel: Monsters, "Retainers").
 *
 * - Official retainers come from the system compendium and are advanced to
 *   their mentor's level.
 * - Custom retainers are made from almost any monster that isn't a minion,
 *   leader or solo: 21 Stamina at level 1 (+9 per level), the signature
 *   ability affects one target, no Malice, and the role advancement abilities.
 *
 * Pure functions; the caller supplies compendium data.
 */

import { MODULE_ID } from "../config.mjs";
export const RETAINER_CLASS_UUID = "Compendium.draw-steel.monster-features.Item.ReGdXUMQtcAlBBM3";
const FEATURES_PACK = "Compendium.draw-steel.monster-features.Item";

/** Role advancement abilities in the system's monster-features compendium. */
export const ROLE_ABILITIES = {
  ambusher: { 4: "MrSJ9E4Sb32c0aSu", 7: "FQvo0y3Lzv4hIiDV", 10: "Fe6XGjHR0JP60FTd" },
  artillery: { 4: "B5a0iVCD6WoAM3jI", 7: "qtvxLVO9EnUyWXSF", 10: "toXl8kSEQE0c6wJK" },
  brute: { 4: "dXj5jkueW43cNOzR", 7: "Fvt8dfatEJ5tGuQP", 10: "FxRbuESuaSOWGmY2" },
  controller: { 4: "XZCQvUkrIOr05jer", 7: "hZBOmFxFMtpYRDsk", 10: "xaGvO4oyOW6BxWCN" },
  defender: { 4: "hfgPzPdI1CK8X4Pp", 7: "hX8rxcT4MgIND6BQ", 10: "hocnF5ApmccLLxGm" },
  harrier: { 4: "9pZR3F1cdqfPQ8FL", 7: "jT6xtSZaTbNK4KP6", 10: "tT71OBtYcUIPuOem" },
  hexer: { 4: "tBcznXlpqzRDTrEX", 7: "D7ea0nOBm1liVO1y", 10: "TvIB2UvDXKPpXBrf" },
  mount: { 4: "FDYNSGaF0Xj5I1EI", 7: "ah8QHejme1FO2rZw", 10: "erVRQDa98BW2AkZS" },
  support: { 4: "gLr92vVSzNHTlQC1", 7: "DjoVZO2GLFxsM0bs", 10: "12Rw19uRVlc1Jy5K" },
};
export const roleAbilityUuid = (role, level) => (ROLE_ABILITIES[role]?.[level] ? `${FEATURES_PACK}.${ROLE_ABILITIES[role][level]}` : null);

export const MAX_LEVEL = 10;
export const STAMINA_START = 21;
export const STAMINA_PER_LEVEL = 9;
export const SINGLE_CHAR_LEVELS = { 2: 2, 8: 4 };   // level → max score
export const ALL_CHAR_LEVEL = 5;
export const ALL_CHAR_MAX = 3;
export const FREE_STRIKE_LEVELS = [3, 6, 9];
export const ABILITY_LEVELS = [4, 7, 10];
const CHARS = ["might", "agility", "reason", "intuition", "presence"];
const AREA_TYPES = new Set(["burst", "aura", "cube", "line", "wall"]);

/** The Retainer Advancement table as rows, for display. */
export function advancementRows(start, target) {
  const rows = [];
  for (let l = start + 1; l <= target; l++) {
    const parts = [];
    if (SINGLE_CHAR_LEVELS[l]) parts.push(`+1 to one characteristic (max ${SINGLE_CHAR_LEVELS[l]})`);
    if (l === ALL_CHAR_LEVEL) parts.push(`+1 to each characteristic (max ${ALL_CHAR_MAX})`);
    if (FREE_STRIKE_LEVELS.includes(l)) parts.push("+2 free strike damage");
    if (ABILITY_LEVELS.includes(l)) parts.push(`level ${l} advancement ability`);
    parts.push(`+${STAMINA_PER_LEVEL} Stamina`);
    parts.push(l % 2 === 0 ? "signature +1 (all tiers)" : "signature +1 (tiers 2 and 3)");
    rows.push({ level: l, text: parts.join(" · ") });
  }
  return rows;
}

export function canBeCustomRetainer(npc) {
  const org = npc?.system?.monster?.organization;
  if (!npc || npc.type !== "npc") return { ok: false, reason: "Only monster (NPC) stat blocks can become custom retainers." };
  if (["minion", "leader", "solo"].includes(org)) return { ok: false, reason: `A ${org} can't become a retainer.` };
  return { ok: true };
}

const strip = d => {
  const c = structuredClone(d);
  delete c._id; delete c.folder; delete c._stats; delete c.ownership; delete c.sort;
  return c;
};

/** Signature damage that grows with @level, anchored so the printed value is right at `start`. */
export function scalingDamageFormula(value, tier, start) {
  const v = String(value ?? "").trim();
  if (!/^-?\d+$/.test(v)) return v; // dice or formulas: leave alone
  const n = Number(v);
  if (/@level/.test(v)) return v;
  if (tier === 1) {
    const base = n - Math.floor(start / 2);
    return `${base} + floor(@level / 2)`;
  }
  return `${n - start} + @level`;
}

function makeSignatureSingleTarget(sig, notes) {
  const s = sig.system;
  let changed = false;
  if (AREA_TYPES.has(s.distance?.type)) {
    const d = s.distance;
    const reach = d.type === "burst" || d.type === "aura" ? d.primary : (d.type === "line" ? d.tertiary : d.secondary);
    notes.push(`${sig.name}: was ${d.primary} ${d.type}; now one target within ${reach} squares.`);
    s.distance = { ...d, type: "ranged", primary: String(reach ?? 1) };
    s.keywords = (s.keywords ?? []).filter(k => k !== "area");
    if (!s.keywords.includes("ranged")) s.keywords.push("ranged");
    changed = true;
  }
  const t = s.target ?? {};
  if (changed || (t.value ?? 1) > 1 || /\beach\b|\ball\b/i.test(t.custom ?? "") || t.value === null && ["enemy", "creature", "creatureObject", "enemyObject"].includes(t.type)) {
    if (!changed) notes.push(`${sig.name}: now targets one creature or object.`);
    s.target = { type: "creatureObject", value: 1, custom: "" };
  }
}

/**
 * Turn a monster's actor data into a level-`start` custom retainer.
 * @param {object} npc          Monster actor data (toObject())
 * @param {object} classItem    The system's Retainer Class item data
 * @param {object} [opts]
 * @param {Function} [opts.randomID]
 * @returns {{data:object, start:number, notes:string[]}}
 */
export function npcToRetainer(npc, classItem, opts = {}) {
  const randomID = opts.randomID ?? (() => Math.random().toString(36).slice(2, 18).padEnd(16, "0"));
  const notes = [];
  const m = npc.system?.monster ?? {};
  const start = Math.min(Math.max(m.level || 1, 1), MAX_LEVEL);
  const role = m.role || "";
  if (!ROLE_ABILITIES[role]) notes.push("This monster has no role, so it can't take role advancement abilities at levels 4, 7 and 10.");

  // Items: keep traits and abilities that don't need Malice
  const items = [];
  let dropped = [];
  for (const it of npc.items ?? []) {
    if (it.type === "ability") {
      const s = it.system ?? {};
      if (s.category === "maliceAncestry" || s.type === "villain" || (s.resource ?? null) !== null || s.type === "none") {
        dropped.push(it.name);
        continue;
      }
      const copy = strip(it);
      copy._id = randomID();
      // remove "N Malice:" spend options
      const fx = copy.system.effects ?? {};
      for (const [k, e] of Object.entries(fx)) if (e.type === "spend") { delete fx[k]; notes.push(`${it.name}: removed its Malice option.`); }
      items.push(copy);
    } else if (it.type === "feature") {
      const copy = strip(it); copy._id = randomID(); items.push(copy);
    }
  }
  if (dropped.length) notes.push(`Removed abilities that need Malice: ${dropped.join(", ")}.`);

  // Signature: one target, damage grows with level
  let sig = items.find(i => i.type === "ability" && i.system.category === "signature")
    ?? items.find(i => i.type === "ability" && i.system.type === "main");
  if (sig) {
    sig.system.category = "signature";
    makeSignatureSingleTarget(sig, notes);
    for (const e of Object.values(sig.system.power?.effects ?? {})) {
      if (e.type !== "damage") continue;
      e.damage.tier1.value = scalingDamageFormula(e.damage.tier1.value, 1, start);
      e.damage.tier2.value = scalingDamageFormula(e.damage.tier2.value, 2, start);
      e.damage.tier3.value = scalingDamageFormula(e.damage.tier3.value, 3, start);
    }
  } else notes.push("No signature ability found; retainers need one.");

  // Class item at the starting level, advancing into the role abilities
  const cls = strip(classItem);
  cls._id = randomID();
  cls.system.level = start;
  cls.system.stamina = { starting: STAMINA_START, level: STAMINA_PER_LEVEL };
  for (const adv of Object.values(cls.system.advancements ?? {})) {
    if (adv.type !== "itemGrant") continue;
    const lvl = adv.requirements?.level;
    const uuid = roleAbilityUuid(role, lvl);
    adv.pool = uuid ? [{ uuid }] : [];
    adv.chooseN = uuid ? 1 : null;
    adv.description = `<p>Level ${lvl} ${role || "role"} advancement ability (custom retainers take the role ability).</p>`;
  }
  items.push(cls);

  const s = npc.system ?? {};
  const stamina = STAMINA_START + (start - 1) * STAMINA_PER_LEVEL;
  const data = {
    name: npc.name,
    type: "retainer",
    img: npc.img,
    ...(npc.prototypeToken ? { prototypeToken: { ...strip(npc.prototypeToken), actorLink: true, disposition: 1 } } : {}),
    system: {
      characteristics: structuredClone(s.characteristics ?? {}),
      combat: { ...structuredClone(s.combat ?? {}), turns: 1 },
      movement: structuredClone(s.movement ?? {}),
      damage: structuredClone(s.damage ?? {}),
      biography: structuredClone(s.biography ?? {}),
      stamina: { value: stamina, max: 0, temporary: 0 },
      retainer: { freeStrike: m.freeStrike ?? 0, keywords: [...(m.keywords ?? [])], role, mentor: null },
      recoveries: { value: 6, max: 6 },
    },
    items,
    effects: [],
    flags: { [MODULE_ID]: { retainer: { custom: true, baseName: npc.name, baseLevel: m.level } } },
  };
  notes.push(`Stamina is ${stamina} at level ${start} (21, +9 per level) instead of the monster's ${s.stamina?.max ?? "?"}.`);
  return { data, start, notes };
}

/**
 * Prepare an official retainer's data for creation.
 * @returns {{data:object, start:number}}
 */
export function officialRetainer(retainer) {
  const data = strip(retainer);
  data.items = (data.items ?? []).map(i => ({ ...i }));
  const cls = data.items.find(i => i.type === "class");
  return { data, start: cls?.system?.level ?? 1 };
}

/**
 * Apply levels start+1 … target of the Retainer Advancement table.
 * @param {object} data          Retainer actor data (from npcToRetainer / officialRetainer)
 * @param {object} p
 * @param {number} p.start
 * @param {number} p.target
 * @param {Record<number,string>} [p.charPicks]   level (2 or 8) → characteristic key
 * @param {Record<number,object>} [p.abilities]  level (4/7/10) → ability item data
 * @param {Function} [p.randomID]
 * @returns {{data:object, notes:string[]}}
 */
export function advanceRetainer(data, { start, target, charPicks = {}, abilities = {}, randomID } = {}) {
  randomID ??= () => Math.random().toString(36).slice(2, 18).padEnd(16, "0");
  const d = structuredClone(data);
  const notes = [];
  const to = Math.min(Math.max(target ?? start, start), MAX_LEVEL);
  const chars = d.system.characteristics;
  const val = k => Number(chars[k]?.value ?? 0);
  const set = (k, v) => { chars[k] = { ...(chars[k] ?? {}), value: v }; };

  for (let l = start + 1; l <= to; l++) {
    if (SINGLE_CHAR_LEVELS[l]) {
      const k = charPicks[l];
      const max = SINGLE_CHAR_LEVELS[l];
      if (!k) notes.push(`Level ${l}: no characteristic chosen.`);
      else if (val(k) >= max) notes.push(`Level ${l}: ${k} is already ${val(k)} (max ${max}); no increase.`);
      else set(k, val(k) + 1);
    }
    if (l === ALL_CHAR_LEVEL) for (const k of CHARS) if (val(k) < ALL_CHAR_MAX) set(k, val(k) + 1);
    if (FREE_STRIKE_LEVELS.includes(l)) d.system.retainer.freeStrike = (d.system.retainer.freeStrike ?? 0) + 2;
    if (ABILITY_LEVELS.includes(l)) {
      const ab = abilities[l];
      if (ab) {
        const copy = strip(ab);
        copy._id = randomID();
        d.items.push(copy);
      } else notes.push(`Level ${l}: no advancement ability chosen.`);
    }
  }

  const cls = d.items.find(i => i.type === "class");
  if (cls) {
    cls.system.level = to;
    const st = cls.system.stamina ?? { starting: STAMINA_START, level: STAMINA_PER_LEVEL };
    d.system.stamina = { ...(d.system.stamina ?? {}), value: st.starting + (to - 1) * st.level, max: 0 };
  }
  return { data: d, notes };
}

/** Evaluate a scaling damage formula at a level, for previews. */
export function damageAtLevel(formula, level) {
  const f = String(formula ?? "").replace(/floor\(@level \/ 2\)/g, String(Math.floor(level / 2))).replace(/@level/g, String(level));
  if (!/^[\d\s+\-]+$/.test(f)) return formula;
  return f.split(/(?=[+-])/).reduce((a, b) => a + Number(b.replace(/\s+/g, "")), 0);
}
