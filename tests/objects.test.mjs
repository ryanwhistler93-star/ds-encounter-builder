// Run with: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestObjectStats, blankDesign, buildObjectData, customiseOfficialObject, officialEV } from "../src/homebrew/object-rules.mjs";

test("suggestions match the official siege engines and relics", () => {
  // Catapult: level 3 siege engine artillery, EV 10, damage 5/9/12
  const c = suggestObjectStats({ level: 3, role: "artillery", weight: "engine" });
  assert.equal(c.ev, 10);
  assert.deepEqual(c.damage, [5, 9, 12]);
  // Iron Dragon: level 4, EV 12, 6/10/13
  const d = suggestObjectStats({ level: 4, role: "artillery", weight: "engine" });
  assert.equal(d.ev, 12);
  assert.deepEqual(d.damage, [6, 10, 13]);
  // The Black Obelisk: level 3 relic, EV 20
  assert.equal(suggestObjectStats({ level: 3, role: "controller", weight: "relic" }).ev, 20);
  // Dart Trap: level 1 small trap ambusher, 2/4/5
  assert.deepEqual(suggestObjectStats({ level: 1, role: "ambusher", weight: "light" }).damage, [2, 4, 5]);
  // Holy Idol: level 5 power fixture, EV 7
  assert.equal(suggestObjectStats({ level: 5, role: "support", weight: "fixture" }).ev, 7);
});

test("a custom design becomes an object actor", () => {
  const d = blankDesign();
  Object.assign(d, { name: "Scything Blade", level: 3, ev: 4, stamina: 8, hidden: true, deactivate: "Agility test.", activate: "A creature enters." });
  d.ability.name = "Scything Blade";
  d.ability.tiers[0].damage = 5; d.ability.tiers[1].damage = 9; d.ability.tiers[2].damage = 12;
  d.ability.tiers[2].condition = "bleeding"; d.ability.tiers[2].potencyChar = "agility"; d.ability.tiers[2].potencyValue = 1;
  d.upgrades = [{ name: "Twin Blades", ev: 2, description: "Two blades.", active: true }, { name: "Poison", ev: 1, description: "" }];
  const a = buildObjectData(d);
  assert.equal(a.type, "object");
  assert.equal(a.system.object.level, 3);
  assert.deepEqual(a.items.map(i => i.name), ["Deactivate", "Activate", "Hidden", "Scything Blade"]);
  const ab = a.items.at(-1);
  assert.equal(ab.system.power.roll.formula, "2");
  const applied = Object.values(ab.system.power.effects).find(e => e.type === "applied");
  assert.deepEqual(applied.applied.tier3.potency, { value: "1", characteristic: "agility" });
  assert.deepEqual(a.effects.map(e => [e.name, e.disabled]), [["Twin Blades", false], ["Poison", true]]);
});

test("official objects keep their upgrades as switchable effects", () => {
  const base = { name: "Beehive", type: "object", system: { ev: 2 }, items: [], effects: [
    { _id: "a", name: "Concealed Hive", disabled: true, system: { changes: [{ key: "system.ev", value: 1, type: "add" }] } },
    { _id: "b", name: "Killer Bees", disabled: true, system: { changes: [{ key: "system.ev", value: 2, type: "add" }] } }] };
  assert.equal(officialEV(base, ["a", "b"]), 5);
  const copy = customiseOfficialObject(base, { name: "Wasp Nest", activeUpgrades: ["b"] });
  assert.equal(copy.name, "Wasp Nest");
  assert.deepEqual(copy.effects.map(e => e.disabled), [true, false]);
});
