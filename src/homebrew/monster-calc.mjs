/**
 * Monster Homebrew Calculation Engine
 * Pure functions implementing the official Draw Steel monster building rules.
 */

/* ══════════════════════════════════════════════════════════════════════════
   LOOKUP TABLES
   ══════════════════════════════════════════════════════════════════════════ */

/** Role Modifier and Damage Modifier per role key. */
export const ROLE_TABLE = {
  noRole:     { roleModifier: 20, damageModifier: 0 },
  ambusher:   { roleModifier: 20, damageModifier: 1 },
  artillery:  { roleModifier: 10, damageModifier: 1 },
  brute:      { roleModifier: 30, damageModifier: 1 },
  controller: { roleModifier: 10, damageModifier: 0 },
  defender:   { roleModifier: 30, damageModifier: 0 },
  harrier:    { roleModifier: 20, damageModifier: 0 },
  hexer:      { roleModifier: 10, damageModifier: 0 },
  mount:      { roleModifier: 20, damageModifier: 0 },
  support:    { roleModifier: 20, damageModifier: 0 },
};

/** Organization modifiers. "ev" is the EV multiplier, "stamina" is the stamina multiplier. */
export const ORG_TABLE = {
  minion:  { ev: 0.5,  stamina: 0.125 },
  horde:   { ev: 0.5,  stamina: 0.5 },
  platoon: { ev: 1,    stamina: 1 },
  elite:   { ev: 2,    stamina: 2 },
  leader:  { ev: 2,    stamina: 2 },
  solo:    { ev: 6,    stamina: 5 },
};

/** Organization role/damage modifiers (applied in addition to the role table). */
export const ORG_ROLE_TABLE = {
  elite:  { roleModifier: 0,  damageModifier: 1 },
  leader: { roleModifier: 30, damageModifier: 1 },
  solo:   { roleModifier: 30, damageModifier: 2 },
};

/** Power roll tier multipliers. */
export const TIER_MULTIPLIER = { 1: 0.6, 2: 1.1, 3: 1.4 };

/* ══════════════════════════════════════════════════════════════════════════
   ECHELON
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Calculate echelon from level.
 * Echelon 1: L1-3, Echelon 2: L4-6, Echelon 3: L7-9, Echelon 4: L10+
 * @param {number} level
 * @returns {number} 1-4
 */
export function calcEchelon(level) {
  if (level >= 10) return 4;
  if (level >= 7) return 3;
  if (level >= 4) return 2;
  return 1;
}

/* ══════════════════════════════════════════════════════════════════════════
   ENCOUNTER VALUE
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * EV = ceil(((2 × Level) + 4) × Organization Modifier)
 * For minions, this represents four minions together.
 * @param {number} level
 * @param {string} orgKey
 * @returns {number}
 */
export function calcEV(level, orgKey) {
  const org = ORG_TABLE[orgKey];
  if (!org) return 0;
  return Math.ceil(((2 * level) + 4) * org.ev);
}

/* ══════════════════════════════════════════════════════════════════════════
   STAMINA
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Stamina = ceil(((10 × Level) + Role Modifier) × Organization Modifier)
 * For organizations with their own role modifier (leader/solo), that modifier
 * is used instead of (or in addition to) the role modifier.
 * @param {number} level
 * @param {string} roleKey
 * @param {string} orgKey
 * @param {boolean} [extraStamina=false] Add (3 × Level) + 3 extra stamina
 * @returns {number}
 */
export function calcStamina(level, roleKey, orgKey, extraStamina = false) {
  const role = ROLE_TABLE[roleKey];
  const org = ORG_TABLE[orgKey];
  if (!role || !org) return 0;

  // Leaders and solos have their own role modifier (+30). Elite's +0 is added
  // to the role's modifier, not a replacement for it (an elite brute uses +30).
  const roleModifier = (orgKey === "leader" || orgKey === "solo")
    ? ORG_ROLE_TABLE[orgKey].roleModifier
    : role.roleModifier + (ORG_ROLE_TABLE[orgKey]?.roleModifier ?? 0);

  let stamina = Math.ceil(((10 * level) + roleModifier) * org.stamina);
  if (extraStamina) stamina += (3 * level) + 3;
  return stamina;
}

/* ══════════════════════════════════════════════════════════════════════════
   CHARACTERISTICS
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Highest characteristic = 1 + echelon.
 * Leaders and solos get +1 (capped at 5).
 * @param {number} level
 * @param {string} orgKey
 * @returns {number}
 */
export function calcHighestChar(level, orgKey) {
  let value = 1 + calcEchelon(level);
  if (orgKey === "leader" || orgKey === "solo") value = Math.min(value + 1, 5);
  return value;
}

/**
 * Suggested characteristic array for a given level/org.
 * Returns [highest, mid, mid, low, low] sorted descending.
 * @param {number} level
 * @param {string} orgKey
 * @returns {number[]} Array of 5 values (might, agility, reason, intuition, presence order)
 */
export function getSuggestedCharArray(level, orgKey) {
  const highest = calcHighestChar(level, orgKey);
  // Decent heuristic: highest, highest-1, 0, -1, -1
  const mid = Math.max(highest - 1, 0);
  return [highest, mid, 0, -1, -1];
}

/* ══════════════════════════════════════════════════════════════════════════
   DAMAGE
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Get the combined damage modifier for a role + organization.
 * Elite stacks with role for +1, leader/solo override.
 * @param {string} roleKey
 * @param {string} orgKey
 * @returns {number}
 */
export function getDamageModifier(roleKey, orgKey) {
  const role = ROLE_TABLE[roleKey];
  if (!role) return 0;
  const orgRole = ORG_ROLE_TABLE[orgKey];
  if (!orgRole) return role.damageModifier;
  // Elite stacks with role, leader/solo use own modifier
  if (orgKey === "elite") return role.damageModifier + orgRole.damageModifier;
  return orgRole.damageModifier;
}

/**
 * Calculate base damage for a tier.
 * BaseDamage = ceil((4 + Level + DamageModifier) × TierModifier)
 * For horde/minion: divide by 2.
 * If strike: add highest characteristic.
 * @param {number} level
 * @param {string} roleKey
 * @param {string} orgKey
 * @param {number} tier  1, 2, or 3
 * @param {object} [options]
 * @param {boolean} [options.isStrike=true]
 * @param {number}  [options.highestChar=0]  Highest characteristic value
 * @param {number}  [options.customModifier=0]  Additional per-tier damage modifier
 * @param {number}  [options.targetMultiplier=1]  Damage multiplier for target count adjustments
 * @returns {number}
 */
export function calcTierDamage(level, roleKey, orgKey, tier, options = {}) {
  const { isStrike = true, highestChar = 0, customModifier = 0, targetMultiplier = 1 } = options;
  const damageModifier = getDamageModifier(roleKey, orgKey);

  // Base damage × tier modifier × target-count adjustment, rounded once.
  // Calibrated against the official Monsters stat blocks: horde and minion
  // damage is halved and rounded DOWN (e.g. a level 1 goblin warrior's
  // 3/4/5 signature), everything else rounds up.
  const raw = (4 + level + damageModifier) * TIER_MULTIPLIER[tier] * targetMultiplier;
  let damage = isHalvedOrg(orgKey) ? Math.floor(raw / 2) : Math.ceil(raw);

  // Strike: add highest characteristic. Official minion strikes don't
  // (148/339 minion tiers match without it, 4 with); hordes do.
  if (isStrike && orgKey !== "minion") damage += highestChar;

  // Apply custom modifier
  damage += customModifier;

  return Math.max(1, damage);
}

/**
 * Determine the target count damage multiplier.
 * Expected targets: 1 for minion/horde/platoon, 2 for elite/leader/solo.
 * +1 additional → ×0.8, +2 or more → ×0.5, -1 → ×1.2
 * @param {number} targetCount  Actual target count
 * @param {string} orgKey
 * @returns {number} Multiplier
 */
export function getTargetMultiplier(targetCount, orgKey) {
  const diff = targetCount - expectedTargets(orgKey);
  if (diff <= -1) return 1.2;
  if (diff === 0) return 1;
  if (diff === 1) return 0.8;
  return 0.5; // 2+ additional
}

/* ══════════════════════════════════════════════════════════════════════════
   POTENCY
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Calculate potency values per tier.
 * Potency is based on highest characteristic, minus 1 for each tier below tier 3.
 * Leaders/solos increase potency at all tiers by 1 (to a maximum of 6).
 * @param {number} highestChar
 * @param {string} orgKey
 * @returns {{ tier1: number, tier2: number, tier3: number }}
 */
export function calcPotency(highestChar, orgKey) {
  const bonus = (orgKey === "leader" || orgKey === "solo") ? 1 : 0;
  return {
    tier1: Math.min(highestChar - 2 + bonus, 6),
    tier2: Math.min(highestChar - 1 + bonus, 6),
    tier3: Math.min(highestChar + bonus, 6),
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   FREE STRIKE
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Free strike damage = the tier 1 base damage, WITHOUT the characteristic
 * bonus a strike would add. (Matches 298/438 official monsters exactly and
 * 426/438 within 1; adding the characteristic matched only 1.)
 * @param {number} level
 * @param {string} roleKey
 * @param {string} orgKey
 * @returns {number}
 */
export function calcFreeStrike(level, roleKey, orgKey) {
  return calcTierDamage(level, roleKey, orgKey, 1, { isStrike: false });
}

/** Horde and minion damage is halved. */
export function isHalvedOrg(orgKey) {
  return orgKey === "horde" || orgKey === "minion";
}

/** Abilities of these organizations are expected to target two creatures. */
export function expectedTargets(orgKey) {
  return (orgKey === "elite" || orgKey === "leader" || orgKey === "solo") ? 2 : 1;
}

/* ══════════════════════════════════════════════════════════════════════════
   COMBAT TURNS
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Solos get 2 turns per round, all others get 1.
 * @param {string} orgKey
 * @returns {number}
 */
export function calcTurns(orgKey) {
  return orgKey === "solo" ? 2 : 1;
}

/* ══════════════════════════════════════════════════════════════════════════
   SUMMARY — compute all stats at once
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Compute all monster stats from wizard inputs.
 * @param {object} params
 * @param {number} params.level
 * @param {string} params.roleKey
 * @param {string} params.orgKey
 * @param {number[]} params.characteristics  [might, agility, reason, intuition, presence]
 * @param {number} params.targetCount
 * @param {number[]} [params.customDamageMods=[0,0,0]]  Per-tier custom damage modifiers
 * @param {boolean} [params.extraStamina=false]
 * @returns {object} Computed stats
 */
export function computeAllStats(params) {
  const {
    level, roleKey, orgKey, characteristics,
    targetCount = 1, customDamageMods = [0, 0, 0],
    extraStamina = false,
  } = params;

  const echelon = calcEchelon(level);
  const highestChar = Math.max(0, ...characteristics);
  const ev = calcEV(level, orgKey);
  const stamina = calcStamina(level, roleKey, orgKey, extraStamina);
  const turns = calcTurns(orgKey);
  const freeStrike = calcFreeStrike(level, roleKey, orgKey);
  const potency = calcPotency(highestChar, orgKey);
  const targetMultiplier = getTargetMultiplier(targetCount, orgKey);

  const tierDamage = {};
  for (const tier of [1, 2, 3]) {
    tierDamage[tier] = calcTierDamage(level, roleKey, orgKey, tier, {
      isStrike: true,
      highestChar,
      customModifier: customDamageMods[tier - 1] ?? 0,
      targetMultiplier,
    });
  }

  // If a higher tier equals its lower tier, bump the higher by 1
  if (tierDamage[2] <= tierDamage[1]) tierDamage[2] = tierDamage[1] + 1;
  if (tierDamage[3] <= tierDamage[2]) tierDamage[3] = tierDamage[2] + 1;

  return {
    echelon,
    highestChar,
    ev,
    stamina,
    turns,
    freeStrike,
    potency,
    targetMultiplier,
    tierDamage,
  };
}

/* ══════════════════════════════════════════════════════════════════════════
   PER-ABILITY DAMAGE
   ══════════════════════════════════════════════════════════════════════════ */

/** Distance types that count as single/multi-target strikes for target adjustments. */
const TARGETED_DISTANCES = new Set(["melee", "ranged", "meleeRanged"]);

/**
 * Book damage for one ability, using that ability's own shape rather than
 * the monster's first ability.
 * @param {object} p
 * @param {number} p.level
 * @param {string} p.roleKey
 * @param {string} p.orgKey
 * @param {number} p.highestChar
 * @param {boolean} p.isStrike      Ability has the Strike keyword
 * @param {string}  [p.distanceType]
 * @param {number}  [p.targetCount] Number of targets for melee/ranged abilities
 * @param {number[]} [p.customMods] Per-tier modifiers
 * @returns {{1:number, 2:number, 3:number, targetMultiplier:number}}
 */
export function calcAbilityDamage(p) {
  const { level, roleKey, orgKey, highestChar = 0, isStrike = false,
    distanceType = "melee", targetCount = 1, customMods = [0, 0, 0] } = p;
  const targetMultiplier = TARGETED_DISTANCES.has(distanceType)
    ? getTargetMultiplier(targetCount || 1, orgKey) : 1;
  const out = { targetMultiplier };
  for (const tier of [1, 2, 3]) {
    out[tier] = calcTierDamage(level, roleKey, orgKey, tier, {
      isStrike, highestChar, customModifier: customMods[tier - 1] ?? 0, targetMultiplier,
    });
  }
  if (out[2] <= out[1]) out[2] = out[1] + 1;
  if (out[3] <= out[2]) out[3] = out[2] + 1;
  return out;
}

/* ══════════════════════════════════════════════════════════════════════════
   BENCHMARKS — compare a finished stat block with the book's numbers
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Tolerances, calibrated on the official stat blocks: 86% of official
 * signature-ability damage lands within ±2 of the formula, 92% within ±3.
 */
export const BENCHMARK_TOLERANCE = { damage: 2, freeStrike: 1, staminaPct: 0.1 };

/**
 * Compare a monster against the book formulas.
 * @param {object} m  Normalised monster: {level, orgKey, roleKey, ev, stamina,
 *                    freeStrike, characteristics:{might..}, abilities:[{name,
 *                    isStrike, distanceType, targetCount, damage:[t1,t2,t3],
 *                    reactive, potencies:[p1,p2,p3]|null}]}
 * @returns {{key:string, label:string, actual:any, expected:any, ok:boolean, severity:string}[]}
 */
export function compareToBenchmarks(m) {
  const rows = [];
  const org = m.orgKey;
  if (!ORG_TABLE[org]) return rows;
  const role = ROLE_TABLE[m.roleKey] ? m.roleKey : "noRole";
  const level = m.level || 1;
  const chars = Object.values(m.characteristics ?? {}).map(Number);
  const highest = chars.length ? Math.max(...chars) : 0;

  const push = (key, label, actual, expected, ok, severity = "warn") =>
    rows.push({ key, label, actual, expected, ok, severity: ok ? "ok" : severity });

  const ev = calcEV(level, org);
  push("ev", "EV", m.ev, ev, Number(m.ev) === ev);

  const sta = calcStamina(level, role, org);
  const staExtra = calcStamina(level, role, org, true);
  const staOk = [sta, staExtra].some(v => Math.abs(Number(m.stamina) - v) <= Math.max(1, v * BENCHMARK_TOLERANCE.staminaPct));
  push("stamina", "Stamina", m.stamina, org === "minion" ? sta : `${sta}–${staExtra}`, staOk);

  const fs = calcFreeStrike(level, role, org);
  push("freeStrike", "Free Strike", m.freeStrike, fs, Math.abs(Number(m.freeStrike) - fs) <= BENCHMARK_TOLERANCE.freeStrike);

  const hc = calcHighestChar(level, org);
  push("highestChar", "Highest characteristic", highest, hc, highest === hc);

  for (const a of m.abilities ?? []) {
    if (!a.damage || a.reactive) continue;
    const exp = calcAbilityDamage({
      level, roleKey: role, orgKey: org, highestChar: highest,
      isStrike: a.isStrike, distanceType: a.distanceType, targetCount: a.targetCount,
    });
    const ok = [1, 2, 3].every(t => a.damage[t - 1] == null
      || Math.abs(Number(a.damage[t - 1]) - exp[t]) <= BENCHMARK_TOLERANCE.damage);
    push(`dmg:${a.name}`, `${a.name} damage`, a.damage.join("/"), `${exp[1]}/${exp[2]}/${exp[3]}`, ok, "info");
  }
  return rows;
}

/* ══════════════════════════════════════════════════════════════════════════
   RE-LEVELLING ("Adjusting Monster Levels", Draw Steel: Monsters)
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Work out how a monster's numbers change when it moves from one level to
 * another. Designer tweaks are preserved: every number moves by the
 * difference between the book values at the old and new level, rather than
 * being reset to the formula.
 * @param {object} m          Same shape as compareToBenchmarks()
 * @param {number} newLevel
 * @returns {{level:number, ev:number, stamina:number, freeStrike:number,
 *   charDelta:number, abilityDamage:Record<string, number[]>, echelonChanged:boolean}}
 */
export function relevelMonster(m, newLevel) {
  const org = m.orgKey;
  const role = ROLE_TABLE[m.roleKey] ? m.roleKey : "noRole";
  const from = m.level || 1;
  const to = Math.min(Math.max(newLevel, 1), 11);
  const shift = (oldVal, a, b) => Math.max(1, Math.round(Number(oldVal) + (b - a)));

  const charDelta = calcHighestChar(to, org) - calcHighestChar(from, org);
  const chars = Object.values(m.characteristics ?? {}).map(Number);
  const oldHighest = chars.length ? Math.max(...chars) : 0;

  const abilityDamage = {};
  for (const a of m.abilities ?? []) {
    if (!a.damage) continue;
    const args = { roleKey: role, orgKey: org, isStrike: a.isStrike, distanceType: a.distanceType, targetCount: a.targetCount };
    const a0 = calcAbilityDamage({ ...args, level: from, highestChar: oldHighest });
    const a1 = calcAbilityDamage({ ...args, level: to, highestChar: oldHighest + charDelta });
    abilityDamage[a.id ?? a.name] = a.damage.map((v, i) => (v == null || v === "" || isNaN(Number(v)))
      ? v : shift(v, a0[i + 1], a1[i + 1]));
  }

  return {
    level: to,
    ev: calcEV(to, org),
    stamina: shift(m.stamina, calcStamina(from, role, org), calcStamina(to, role, org)),
    freeStrike: shift(m.freeStrike, calcFreeStrike(from, role, org), calcFreeStrike(to, role, org)),
    charDelta,
    abilityDamage,
    echelonChanged: calcEchelon(from) !== calcEchelon(to),
  };
}
