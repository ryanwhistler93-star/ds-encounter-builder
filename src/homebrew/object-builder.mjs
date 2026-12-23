/**
 * Object Builder – dynamic terrain (traps, hazards, fortifications, mechanisms,
 * power fixtures, siege engines, supernatural relics).
 *
 * Two modes:
 *  - Official: copy a terrain object from the system compendium, rename it and
 *    switch its upgrades on or off.
 *  - Custom: design a terrain object field by field, with suggested numbers
 *    calibrated on the official objects and a list of similar official ones.
 */

import { MODULE_ID } from "../config.mjs";
import {
  OBJECT_CATEGORIES, OBJECT_ROLES, OBJECT_WEIGHTS, DAMAGE_TYPES, CONDITIONS, ABILITY_TYPES, DISTANCE_TYPES,
  defaultWeight, suggestObjectStats, similarObjects, blankDesign, buildObjectData,
  customiseOfficialObject, officialEV, labelFor,
} from "./object-rules.mjs";
import { getOrCreateFolder } from "./monster-create.mjs";

const MONSTERS_PACK = "draw-steel.monsters";
const FOLDER = "Homebrew Objects";
const CHARS = ["might", "agility", "reason", "intuition", "presence"];
const KEYWORDS = ["area", "magic", "melee", "psionic", "ranged", "strike", "weapon"];
const TYPE_LABELS = { freeTriggered: "Free triggered action", triggered: "Triggered action", main: "Main action", maneuver: "Maneuver", none: "No action" };
const END_LABELS = { save: "save ends", turn: "end of turn", encounter: "end of encounter", "": "no end" };
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");
const opt = (values, current, label = v => cap(v)) => values.map(v => ({ value: v, label: label(v), selected: v === current }));

let officialIndexCache = null;
async function officialIndex() {
  if (officialIndexCache) return officialIndexCache;
  const pack = game.packs.get(MONSTERS_PACK);
  if (!pack) return [];
  const index = await pack.getIndex({ fields: ["type", "system.object", "system.ev", "system.stamina.max"] });
  officialIndexCache = index.filter(e => e.type === "object").map(e => ({
    uuid: `Compendium.${MONSTERS_PACK}.Actor.${e._id}`,
    name: e.name,
    level: e.system?.object?.level ?? 1,
    category: e.system?.object?.category ?? "",
    role: e.system?.object?.role ?? "",
    area: e.system?.object?.area ?? "",
    squareStamina: !!e.system?.object?.squareStamina,
    ev: e.system?.ev ?? 0,
    stamina: e.system?.stamina?.max ?? 0,
  })).sort((a, b) => OBJECT_CATEGORIES.indexOf(a.category) - OBJECT_CATEGORIES.indexOf(b.category) || a.level - b.level || a.name.localeCompare(b.name));
  return officialIndexCache;
}

export class ObjectBuilderApp extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.ApplicationV2
) {
  static _instance = null;

  static open() {
    if (this._instance?.rendered) this._instance.bringToFront();
    else {
      this._instance = new this();
      this._instance.render({ force: true });
    }
  }

  static DEFAULT_OPTIONS = {
    id: "object-builder",
    classes: ["draw-steel-homebrew", "draw-steel-monster-wizard", "draw-steel-object-builder"],
    position: { width: 900, height: 760 },
    window: { title: "DSENCOUNTER.Homebrew.ObjectBuilder.Title", resizable: true, icon: "fa-solid fa-dungeon" },
    actions: {
      setMode: ObjectBuilderApp.#onMode,
      useSuggested: ObjectBuilderApp.#onUseSuggested,
      addUpgrade: ObjectBuilderApp.#onAddUpgrade,
      removeUpgrade: ObjectBuilderApp.#onRemoveUpgrade,
      createObject: ObjectBuilderApp.#onCreate,
      reset: ObjectBuilderApp.#onReset,
    },
  };

  static PARTS = {
    form: { template: `modules/${MODULE_ID}/templates/homebrew/object-builder.hbs`, scrollable: [".dshomebrew-input-panel", ".dshomebrew-preview-panel"] },
  };

  #mode = "custom";
  #design = blankDesign();
  #official = { uuid: "", name: "", upgrades: new Set() };
  #officialDoc = null;

  async #getOfficial() {
    const uuid = this.#official.uuid;
    if (!uuid) return null;
    if (this.#officialDoc?.uuid !== uuid) this.#officialDoc = await fromUuid(uuid);
    return this.#officialDoc;
  }

  async _prepareContext() {
    const index = await officialIndex();
    const ctx = {
      isCustom: this.#mode === "custom",
      isOfficial: this.#mode === "official",
      packMissing: !game.packs.get(MONSTERS_PACK),
    };

    if (this.#mode === "official") {
      const groups = OBJECT_CATEGORIES.map(cat => ({
        label: labelFor.category(cat),
        objects: index.filter(o => o.category === cat).map(o => ({ ...o, selected: o.uuid === this.#official.uuid, label: `${o.name} (L${o.level} ${cap(o.role)}, EV ${o.ev}${o.area ? ` per ${o.area}` : ""})` })),
      })).filter(g => g.objects.length);
      ctx.officialGroups = groups;
      ctx.officialName = this.#official.name;
      const doc = await this.#getOfficial();
      if (doc) {
        const src = doc.toObject();
        const on = [...this.#official.upgrades];
        ctx.officialUpgrades = (src.effects ?? []).map(e => {
          const ev = (e.system?.changes ?? []).filter(c => c.key === "system.ev").reduce((a, c) => a + Number(c.value || 0), 0);
          return { id: e._id, name: e.name, ev, on: this.#official.upgrades.has(e._id), text: String(e.description ?? "").replace(/\[\[[^\]]*?\]\]\{([^}]*)\}/g, "$1").replace(/\[\[\/\w+ ([^\]]*)\]\]/g, "$1").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() };
        });
        const o = src.system.object;
        ctx.preview = {
          name: this.#official.name?.trim() || src.name,
          subtitle: `Level ${o.level} ${labelFor.category(o.category)} ${cap(o.role)}`,
          ev: officialEV(src, on), area: o.area,
          stamina: `${src.system.stamina.max}${o.squareStamina ? " per square" : ""}`,
          size: src.system.combat.size.text || `${src.system.combat.size.value}${src.system.combat.size.letter ?? ""}`,
          items: (src.items ?? []).map(i => ({ name: i.name, type: i.type === "ability" ? (TYPE_LABELS[i.system.type] ?? "Ability") : "Trait" })),
          upgradesOn: ctx.officialUpgrades.filter(u => u.on).map(u => u.name),
        };
      }
      return ctx;
    }

    // Custom design
    const d = this.#design;
    const a = d.ability;
    const sugg = suggestObjectStats({ level: d.level, role: d.role, weight: d.weight });
    ctx.d = d;
    ctx.a = a;
    ctx.categoryOptions = opt(OBJECT_CATEGORIES, d.category, labelFor.category);
    ctx.roleOptions = opt(OBJECT_ROLES, d.role);
    ctx.weightOptions = Object.entries(OBJECT_WEIGHTS).map(([k, w]) => ({ value: k, label: w.label, selected: k === d.weight }));
    ctx.weightHint = OBJECT_WEIGHTS[d.weight]?.hint ?? "";
    ctx.levelOptions = Array.from({ length: 10 }, (_, i) => ({ value: i + 1, selected: i + 1 === Number(d.level) }));
    ctx.sizeLetterOptions = ["T", "S", "M", "L"].map(v => ({ value: v, label: v, selected: v === d.sizeLetter }));
    ctx.damageTypeOptions = [{ value: "", label: "—" }, ...DAMAGE_TYPES.map(t => ({ value: t, label: cap(t) }))];
    ctx.immunityRows = DAMAGE_TYPES.map(t => ({ key: t, label: cap(t), value: d.immunities?.[t] ?? "" }));
    ctx.abilityTypeOptions = opt(ABILITY_TYPES, a.type, v => TYPE_LABELS[v]);
    ctx.distanceOptions = opt(DISTANCE_TYPES, a.distanceType);
    ctx.distanceNeedsSecond = ["cube", "line", "wall"].includes(a.distanceType);
    ctx.distanceNeedsThird = a.distanceType === "line";
    ctx.keywordChecks = KEYWORDS.map(k => ({ key: k, label: cap(k), checked: a.keywords.includes(k) }));
    ctx.testOptions = [{ value: "", label: "Power roll (+ bonus)", selected: !a.test }, ...CHARS.map(c => ({ value: c, label: `Target makes ${cap(c)} test`, selected: a.test === c }))];
    ctx.tierRows = a.tiers.map((t, i) => ({
      i, label: ["≤11", "12–16", "17+"][i], ...t,
      typeOptions: ctx.damageTypeOptions.map(o => ({ ...o, selected: o.value === (t.damageType ?? "") })),
      condOptions: [{ value: "", label: "—", selected: !t.condition }, ...CONDITIONS.map(c => ({ value: c, label: cap(c), selected: c === t.condition }))],
      endOptions: Object.entries(END_LABELS).map(([v, l]) => ({ value: v, label: l, selected: v === (t.end ?? "") })),
      charOptions: [{ value: "", label: "no potency", selected: !t.potencyChar }, ...CHARS.map(c => ({ value: c, label: c[0].toUpperCase(), selected: c === t.potencyChar }))],
    }));
    ctx.suggest = {
      ev: sugg.evRange[0] === sugg.evRange[1] ? `${sugg.ev}` : `${sugg.evRange[0]}–${sugg.evRange[1]}`,
      stamina: `${sugg.stamina[0]}–${sugg.stamina[1]}${sugg.perSquare ? " per square" : ""}`,
      damage: sugg.damage.join(" / "),
    };
    ctx.similar = similarObjects(index, { category: d.category, level: Number(d.level) }).map(o => ({
      ...o, line: `L${o.level} ${labelFor.category(o.category)} ${cap(o.role)} · EV ${o.ev}${o.area ? ` per ${o.area}` : ""} · Stamina ${o.stamina}${o.squareStamina ? "/sq" : ""}`,
    }));
    ctx.upgradeRows = d.upgrades.map((u, i) => ({ ...u, i }));
    const upgradeEV = d.upgrades.filter(u => u.active).reduce((s, u) => s + (Number(u.ev) || 0), 0);
    ctx.preview = {
      name: d.name || "Terrain Object",
      subtitle: `Level ${d.level} ${labelFor.category(d.category)} ${cap(d.role)}`,
      ev: Number(d.ev) + upgradeEV, area: d.area,
      stamina: `${d.stamina}${d.squareStamina ? " per square" : ""}`,
      size: d.sizeText || `${d.sizeValue}${d.sizeLetter}`,
      immunity: [Number(d.immunityAll) ? `${d.immunityAll} to all damage` : "", ...Object.entries(d.immunities).filter(([, v]) => Number(v)).map(([k, v]) => `${cap(k)} ${v}`)].filter(Boolean).join(", "),
      tiers: a.enabled ? a.tiers.map((t, i) => ({
        label: ["≤11", "12–16", "17+"][i],
        text: [t.damage ? `${t.damage}${t.damageType ? " " + t.damageType : ""} damage` : "",
          t.condition ? `${t.potencyChar ? `${t.potencyChar[0].toUpperCase()} < ${t.potencyValue} ` : ""}${t.condition}${t.end === "save" ? " (save ends)" : t.end === "turn" ? " (EoT)" : ""}` : "",
          t.other].filter(Boolean).join("; "),
      })) : null,
      roll: a.test ? `${cap(a.test)} test` : `Power Roll + ${a.rollBonus}`,
    };
    ctx.errors = !d.name?.trim() ? [game.i18n.localize("DSENCOUNTER.Homebrew.ObjectBuilder.NeedName")] : [];
    return ctx;
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const html = this.element;
    if (this.#mode === "official") {
      html.querySelector("select[name='official']")?.addEventListener("change", ev => { this.#official = { uuid: ev.currentTarget.value, name: "", upgrades: new Set() }; this.render(); });
      html.querySelector("input[name='officialName']")?.addEventListener("change", ev => { this.#official.name = ev.currentTarget.value; this.render(); });
      html.querySelectorAll("input[data-upgrade-id]").forEach(el => el.addEventListener("change", ev => {
        const id = ev.currentTarget.dataset.upgradeId;
        if (ev.currentTarget.checked) this.#official.upgrades.add(id); else this.#official.upgrades.delete(id);
        this.render();
      }));
      return;
    }

    // Custom design: data-path="name" / "ability.tiers.0.damage" / "immunities.fire" / "upgrades.1.ev"
    html.querySelectorAll("[data-path]").forEach(el => el.addEventListener("change", ev => {
      const t = ev.currentTarget;
      const value = t.type === "checkbox" ? t.checked : (t.type === "number" ? (t.value === "" ? "" : Number(t.value)) : t.value);
      foundry.utils.setProperty(this.#design, t.dataset.path, value);
      if (t.dataset.path === "category") this.#design.weight = defaultWeight(value);
      this.render();
    }));
    html.querySelectorAll("input[data-keyword]").forEach(el => el.addEventListener("change", ev => {
      const k = ev.currentTarget.dataset.keyword;
      const kws = new Set(this.#design.ability.keywords);
      if (ev.currentTarget.checked) kws.add(k); else kws.delete(k);
      this.#design.ability.keywords = [...kws];
      this.render();
    }));
  }

  static #onMode(event, target) {
    this.#mode = target.dataset.mode;
    this.render();
  }

  static #onUseSuggested(event, target) {
    const d = this.#design;
    const s = suggestObjectStats({ level: d.level, role: d.role, weight: d.weight });
    const what = target.dataset.what;
    if (what === "ev") d.ev = s.ev;
    if (what === "stamina") { d.stamina = Math.round((s.stamina[0] + s.stamina[1]) / 2); d.squareStamina = s.perSquare && !!d.sizeText; }
    if (what === "damage") s.damage.forEach((v, i) => { d.ability.tiers[i].damage = v; });
    this.render();
  }

  static #onAddUpgrade() {
    this.#design.upgrades.push({ name: "", ev: 1, description: "", active: false });
    this.render();
  }

  static #onRemoveUpgrade(event, target) {
    this.#design.upgrades.splice(Number(target.dataset.index), 1);
    this.render();
  }

  static #onReset() {
    if (this.#mode === "official") this.#official = { uuid: "", name: "", upgrades: new Set() };
    else this.#design = blankDesign();
    this.render();
  }

  static async #onCreate() {
    let data;
    if (this.#mode === "official") {
      const doc = await this.#getOfficial();
      if (!doc) { ui.notifications.warn(game.i18n.localize("DSENCOUNTER.Homebrew.ObjectBuilder.PickObject")); return; }
      data = customiseOfficialObject(doc.toObject(), { name: this.#official.name, activeUpgrades: [...this.#official.upgrades] });
    } else {
      if (!this.#design.name?.trim()) { ui.notifications.warn(game.i18n.localize("DSENCOUNTER.Homebrew.ObjectBuilder.NeedName")); return; }
      data = buildObjectData(this.#design, { randomID: () => foundry.utils.randomID() });
    }
    const folder = await getOrCreateFolder(FOLDER);
    data.folder = folder.id;
    const actor = await Actor.create(data, { keepEmbeddedIds: true });
    if (actor) {
      ui.notifications.info(game.i18n.format("DSENCOUNTER.Homebrew.Created", { name: actor.name }));
      actor.sheet.render(true);
    }
  }
}
