/**
 * Re-level NPC actor data with the "Adjusting Monster Levels" rules
 * (Draw Steel: Monsters). Works on Foundry actor source data (toObject()),
 * so it can be applied to anything built from the compendium: EV, Stamina,
 * free strike, highest characteristic and every numeric power roll damage
 * value move by the difference between the book values at the two levels,
 * which keeps any designer tweaks intact.
 */

import { relevelMonster, calcEV } from "./monster-calc.mjs";

const TIERS = ["tier1", "tier2", "tier3"];

/**
 * @param {object} data       NPC actor data (mutated copy is returned)
 * @param {number} newLevel   1–11
 * @param {object} [opts]
 * @param {number} [opts.evBonus=0]       Extra EV kept on top of the book EV (e.g. animal trait points)
 * @param {Set<string>} [opts.skipEffects] Power roll effect names whose damage shouldn't scale (e.g. "Venom")
 * @returns {{data:object, notes:string[]}}
 */
export function relevelActorData(data, newLevel, opts = {}) {
  const d = structuredClone(data);
  const notes = [];
  const m = d.system?.monster;
  if (!m) return { data: d, notes };
  const from = m.level || 1;
  const to = Math.min(Math.max(Number(newLevel) || from, 1), 11);
  if (to === from) return { data: d, notes };
  const skip = opts.skipEffects ?? new Set();

  // Collect damage effects as "abilities" for relevelMonster
  const abilities = [];
  for (const item of d.items ?? []) {
    if (item.type !== "ability") continue;
    const s = item.system ?? {};
    for (const [effId, e] of Object.entries(s.power?.effects ?? {})) {
      if (e.type !== "damage" || skip.has(e.name)) continue;
      abilities.push({
        id: `${item._id}:${effId}`,
        name: item.name,
        isStrike: (s.keywords ?? []).includes("strike"),
        distanceType: s.distance?.type,
        targetCount: s.target?.value ?? 1,
        damage: TIERS.map(t => e.damage?.[t]?.value),
        _ref: e,
      });
    }
  }

  const chars = Object.fromEntries(Object.entries(d.system.characteristics ?? {}).map(([k, v]) => [k, Number(v?.value ?? 0)]));
  const r = relevelMonster({
    level: from, orgKey: m.organization, roleKey: m.role,
    ev: d.system.ev, stamina: d.system.stamina?.max, freeStrike: m.freeStrike,
    characteristics: chars, abilities,
  }, to);

  // Characteristics: the highest score(s) move with the echelon
  const highest = Math.max(...Object.values(chars));
  if (r.charDelta) {
    for (const [k, v] of Object.entries(chars)) {
      if (v === highest) d.system.characteristics[k].value = v + r.charDelta;
    }
  }

  // Damage
  let changed = 0;
  for (const a of abilities) {
    const nd = r.abilityDamage[a.id];
    if (!nd) continue;
    TIERS.forEach((t, i) => {
      const cur = a._ref.damage?.[t];
      if (cur && /^\d+$/.test(String(cur.value).trim()) && nd[i] != null) { cur.value = String(nd[i]); changed++; }
    });
  }

  // Literal potencies follow the highest characteristic; @potency references update themselves
  if (r.charDelta) {
    for (const item of d.items ?? []) {
      for (const e of Object.values(item.system?.power?.effects ?? {})) {
        const tiers = e.damage ?? e.applied ?? e.forced ?? e.other ?? {};
        for (const t of TIERS) {
          const p = tiers[t]?.potency;
          if (p && /^-?\d+$/.test(String(p.value))) p.value = String(Number(p.value) + r.charDelta);
        }
      }
    }
  }

  const oldEV = d.system.ev;
  d.system.ev = calcEV(to, m.organization) + (opts.evBonus ?? 0);
  const oldSta = d.system.stamina?.max;
  d.system.stamina = { ...(d.system.stamina ?? {}), value: r.stamina, max: r.stamina };
  const oldFS = m.freeStrike;
  m.freeStrike = r.freeStrike;
  m.level = to;

  notes.push(`Level ${from} → ${to}: EV ${oldEV} → ${d.system.ev}, Stamina ${oldSta} → ${r.stamina}, Free Strike ${oldFS} → ${r.freeStrike}${r.charDelta ? `, highest characteristic ${r.charDelta > 0 ? "+" : ""}${r.charDelta}` : ""}; ${changed} damage values adjusted.`);
  const textDamage = (d.items ?? []).some(i => /\[\[\/damage \d+|\b\d+ (?:[a-z]+ )?damage\b/i.test(
    JSON.stringify([i.system?.description?.value, Object.values(i.system?.effects ?? {}).map(e => e.description)])));
  if (textDamage) notes.push("Damage written in trait or effect text (e.g. Spiny's 3 damage) isn't changed; adjust it by hand if you want it to scale.");
  return { data: d, notes };
}
