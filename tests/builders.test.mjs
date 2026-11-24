// Run with: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { countPoints, calcAnimalEV, animalNotation, validatePicks, buildAnimalData } from "../src/homebrew/animal-rules.mjs";
import { npcToRetainer, advanceRetainer, scalingDamageFormula, damageAtLevel, canBeCustomRetainer } from "../src/homebrew/retainer-rules.mjs";

test("animal points and EV (first 4 points free, +2 EV each after)", () => {
  assert.equal(countPoints({ leaping: {}, grappler: {}, reach: { count: 2 } }), 5);
  assert.equal(calcAnimalEV(16, 5), 18);                  // wode toad
  assert.equal(calcAnimalEV(12, 3), 12);                  // wild horse
  assert.equal(countPoints({ flight: { upgrade: true } }), 3);
  assert.equal(animalNotation("Predator B", { hunter: {}, swiftness: {}, pack: {} }), "Predator B: Swiftness, Pack, Hunter");
  assert.equal(validatePicks({ elemental: {} }).length, 1);
});

const sigAbility = (target = { type: "creatureObject", value: 2, custom: "" }, distance = { type: "melee", primary: "1" }) => ({
  _id: "sig", name: "Bite", type: "ability",
  system: { type: "main", category: "signature", keywords: ["melee", "strike", "weapon"], distance, target,
    power: { effects: { d: { type: "damage", damage: { tier1: { value: "7", types: [] }, tier2: { value: "11", types: [] }, tier3: { value: "14", types: [] } } } } }, effects: {} },
});

test("animal traits change the signature", () => {
  const base = { name: "Predator B", type: "npc", system: { ev: 16, movement: { value: 5, types: ["walk"] }, combat: { size: { value: 2 } }, damage: { immunities: {} }, monster: {} }, items: [sigAbility()] };
  const { data } = buildAnimalData(base, { reach: { count: 2 }, charger: {}, elemental: { option: "fire" } }, {}, { name: "Test" });
  const sig = data.items[0];
  assert.equal(sig.system.distance.primary, "5");
  assert.ok(sig.system.keywords.includes("charge"));
  assert.equal(data.system.damage.immunities.fire, 3);
  assert.deepEqual(sig.system.power.effects.d.damage.tier1.types, ["fire"]);
  assert.equal(data.system.ev, 18);
});

const retainerClass = { name: "Retainer Class", type: "class", system: { level: 1, stamina: { starting: 21, level: 9 }, advancements: {
  a4: { type: "itemGrant", requirements: { level: 4 }, pool: [] } } } };

test("custom retainer follows the book example (level 2 elite brute at level 4)", () => {
  const npc = { name: "Griffon", type: "npc", system: { monster: { level: 2, role: "brute", organization: "elite", freeStrike: 5, keywords: [] }, characteristics: { might: { value: 2 } }, stamina: { max: 100 } },
    items: [sigAbility(), { _id: "m", name: "Swoop", type: "ability", system: { type: "main", resource: 3 } }] };
  assert.ok(canBeCustomRetainer(npc).ok);
  const r = npcToRetainer(npc, retainerClass);
  assert.equal(r.start, 2);
  assert.ok(!r.data.items.some(i => i.name === "Swoop"));          // malice ability removed
  const sig = r.data.items.find(i => i.system.category === "signature");
  assert.equal(sig.system.target.value, 1);                          // one target
  const { data } = advanceRetainer(r.data, { start: 2, target: 4, abilities: { 4: { name: "Big Windup", type: "ability", system: {} } } });
  const cls = data.items.find(i => i.type === "class");
  assert.equal(cls.system.stamina.starting + (cls.system.level - 1) * cls.system.stamina.level, 48);
  assert.equal(data.system.retainer.freeStrike, 7);
  const dmg = data.items.find(i => i.system.category === "signature").system.power.effects.d.damage;
  assert.deepEqual(["tier1", "tier2", "tier3"].map(t => damageAtLevel(dmg[t].value, 4)), [8, 13, 16]);
  assert.ok(data.items.some(i => i.name === "Big Windup"));
});

test("retainer signature formulas and refusals", () => {
  assert.equal(scalingDamageFormula("3", 1, 1), "3 + floor(@level / 2)");
  assert.equal(scalingDamageFormula("5", 2, 1), "4 + @level");
  assert.equal(canBeCustomRetainer({ type: "npc", system: { monster: { organization: "solo" } } }).ok, false);
});

import { calcStamina } from "../src/homebrew/monster-calc.mjs";

test("elite stamina keeps the role modifier", () => {
  assert.equal(calcStamina(2, "brute", "elite"), 100);   // Predator B
  assert.equal(calcStamina(1, "harrier", "elite"), 60);  // Animal
});

test("animals can be built at a higher level", () => {
  const base = { name: "Predator B", type: "npc", items: [sigAbility()],
    system: { ev: 16, stamina: { max: 100 }, movement: { value: 5, types: ["walk"] }, combat: { size: { value: 2 } }, damage: { immunities: {} },
      characteristics: { might: { value: 2 }, agility: { value: 1 }, reason: { value: -1 }, intuition: { value: 1 }, presence: { value: 0 } },
      monster: { level: 2, role: "brute", organization: "elite", freeStrike: 5 } } };
  const { data } = buildAnimalData(base, { leaping: {}, grappler: {}, reach: { count: 2 } }, {}, { level: 5 });
  assert.equal(data.system.monster.level, 5);
  assert.equal(data.system.ev, 28 + 2);                   // book EV at 5 + 1 trait point over 4
  assert.equal(data.system.stamina.max, 160);
  assert.equal(data.system.characteristics.might.value, 3); // echelon 1 → 2
  const t = data.items[0].system.power.effects.d.damage;
  assert.ok(Number(t.tier1.value) > 7 && Number(t.tier3.value) > 14);
});
