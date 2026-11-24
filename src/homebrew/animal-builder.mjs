/**
 * Animal Builder – pick a default animal stat block, add animal traits
 * (Draw Steel: Monsters, "Animal Traits"), create the NPC.
 */

import { MODULE_ID } from "../config.mjs";
import {
  ANIMAL_BASES, ANIMAL_TRAITS, ANIMAL_PRESETS, TRAIT_CATEGORIES, TRAITS_BY_DSID, FREE_POINTS,
  countPoints, calcAnimalEV, animalNotation, validatePicks, buildAnimalData, signatureOf,
} from "./animal-rules.mjs";
import { getOrCreateFolder } from "./monster-create.mjs";

const MONSTERS_PACK = "draw-steel.monsters";
const FEATURES_PACK = "draw-steel.monster-features";
const FOLDER = "Homebrew Animals";
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

/** Plain-text rules of a trait item (features keep it in the description, abilities in their effects). */
function traitText(item) {
  const html = item.system?.description?.value
    ?? Object.values(item.system?.effects ?? {}).map(e => e.description ?? "").join(" ");
  return String(html ?? "").replace(/\[\[[^\]]*?(\d+[^\]]*)\]\]/g, "$1").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

/** Shared compendium cache. */
const cache = { bases: null, traits: null };

async function loadBases() {
  if (cache.bases) return cache.bases;
  const pack = game.packs.get(MONSTERS_PACK);
  const out = {};
  if (pack) {
    for (const b of ANIMAL_BASES) {
      try {
        const doc = await pack.getDocument(b.id);
        if (doc) out[b.key] = doc;
      } catch (err) { console.warn(`${MODULE_ID} | animal base ${b.name} missing`, err); }
    }
  }
  cache.bases = out;
  return out;
}

async function loadTraits() {
  if (cache.traits) return cache.traits;
  const pack = game.packs.get(FEATURES_PACK);
  const out = {};
  if (pack) {
    const index = await pack.getIndex({ fields: ["system._dsid"] });
    const wanted = new Set(ANIMAL_TRAITS.map(t => t.dsid));
    const ids = index.filter(e => wanted.has(e.system?._dsid)).map(e => e._id);
    const docs = await pack.getDocuments({ _id__in: ids });
    for (const d of docs) out[d.system._dsid] = d;
  }
  cache.traits = out;
  return out;
}

export class AnimalBuilderApp extends foundry.applications.api.HandlebarsApplicationMixin(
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
    id: "animal-builder",
    classes: ["draw-steel-homebrew", "draw-steel-monster-wizard", "draw-steel-animal-builder"],
    position: { width: 860, height: 720 },
    window: { title: "DSENCOUNTER.Homebrew.AnimalBuilder.Title", resizable: true, icon: "fa-solid fa-paw" },
    actions: {
      applyPreset: AnimalBuilderApp.#onPreset,
      createAnimal: AnimalBuilderApp.#onCreate,
      clearTraits: AnimalBuilderApp.#onClear,
    },
  };

  static PARTS = {
    form: { template: `modules/${MODULE_ID}/templates/homebrew/animal-builder.hbs`, scrollable: [".dshomebrew-input-panel", ".dshomebrew-preview-panel"] },
  };

  #state = { base: "animal", picks: {}, name: "", description: "", preset: "", level: null };

  async _prepareContext() {
    const [bases, traits] = await Promise.all([loadBases(), loadTraits()]);
    const st = this.#state;
    const base = bases[st.base];
    const points = countPoints(st.picks);
    const baseEV = base?.system.ev ?? 0;

    const groups = TRAIT_CATEGORIES.map(cat => ({
      key: cat,
      label: game.i18n.localize(`DSENCOUNTER.Homebrew.AnimalBuilder.Category.${cat}`),
      traits: ANIMAL_TRAITS.filter(t => t.category === cat).map(t => {
        const p = st.picks[t.dsid];
        const item = traits[t.dsid];
        return {
          ...t,
          picked: !!p,
          count: p?.count ?? 1,
          multi: (t.max ?? 1) > 1,
          upgradeOn: !!p?.upgrade,
          option: p?.option ?? "",
          optionChoices: t.options?.choices.map(c => ({ value: c, label: c ? cap(c) : "—", selected: (p?.option ?? "") === c })),
          missing: !item,
          tooltip: item ? traitText(item) : "",
        };
      }),
    }));

    let preview = null;
    let levelNotes = [];
    if (base) {
      const { data, notes } = buildAnimalData(base.toObject(), st.picks, Object.fromEntries(Object.entries(traits).map(([k, v]) => [k, v.toObject()])), { name: st.name || base.name, level: st.level ?? undefined });
      levelNotes = notes;
      const s = data.system;
      const sig = signatureOf(data.items);
      preview = {
        name: data.name,
        subtitle: `Level ${s.monster.level} ${cap(s.monster.organization)} ${cap(s.monster.role)}`,
        ev: s.ev,
        stamina: s.stamina.max,
        chars: Object.entries(s.characteristics).map(([k, v]) => ({ abbrev: k.slice(0, 3).toUpperCase(), value: v.value > 0 ? `+${v.value}` : `${v.value}` })),
        damage: sig ? Object.values(sig.system.power?.effects ?? {}).filter(e => e.type === "damage" && e.name !== "Venom").map(e => ["tier1", "tier2", "tier3"].map(t => e.damage[t].value).join("/")).join(", ") : "",
        speed: `${s.movement.value}${st.picks.swiftness ? ` (+${2 * (st.picks.swiftness.count ?? 1)} from Swiftness)` : ""}`,
        size: `${s.combat.size.value}${s.combat.size.value === 1 ? s.combat.size.letter : ""}${st.picks.imposer ? " (+1 from Imposer)" : ""}`,
        stability: s.combat.stability,
        freeStrike: s.monster.freeStrike,
        movement: [...new Set([...(s.movement.types ?? []), ...["burrowing", "climbing", "flight", "swimming", "translation"].filter(k => st.picks[k]).map(k => ({ burrowing: "burrow", climbing: "climb", flight: "fly", swimming: "swim", translation: "teleport" })[k])])]
          .filter(t => t !== "walk").map(cap).join(", ") + (s.movement.hover ? " (hover)" : ""),
        immunity: Object.entries(s.damage?.immunities ?? {}).filter(([, v]) => v).map(([k, v]) => `${cap(k)} ${v}`).join(", "),
        signature: sig ? `${sig.name}: ${(sig.system.keywords ?? []).map(cap).join(", ")} · ${sig.system.distance.type === "meleeRanged" ? `Melee ${sig.system.distance.primary} or ranged ${sig.system.distance.secondary}` : `${cap(sig.system.distance.type)} ${sig.system.distance.primary}`}` : "",
        items: data.items.map(i => ({ name: i.name, type: i.type === "ability" ? "Ability" : "Trait", added: !base.items.has?.(i._id) && !base.items.get?.(i._id) })),
      };
    }

    return {
      st,
      baseOptions: ANIMAL_BASES.map(b => ({ ...b, selected: b.key === st.base, missing: !bases[b.key] })),
      presetOptions: ANIMAL_PRESETS.map(p => ({ name: p.name, selected: p.name === st.preset, notation: animalNotation(ANIMAL_BASES.find(b => b.key === p.base).name, p.traits) })),
      groups,
      points,
      freePoints: FREE_POINTS,
      overBudget: points > FREE_POINTS,
      baseEV,
      ev: preview?.ev ?? calcAnimalEV(baseEV, points),
      baseLevel: base?.system.monster.level ?? 1,
      levelOptions: Array.from({ length: 11 }, (_, i) => ({ value: i + 1, selected: (i + 1) === (st.level ?? base?.system.monster.level ?? 1) })),
      relevelled: !!(st.level && base && st.level !== base.system.monster.level),
      levelNotes,
      notation: animalNotation(base?.name ?? "", st.picks),
      errors: validatePicks(st.picks),
      packMissing: !game.packs.get(MONSTERS_PACK) || !game.packs.get(FEATURES_PACK),
      preview,
    };
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const html = this.element;
    const st = this.#state;
    html.querySelector("select[name='base']")?.addEventListener("change", ev => { st.base = ev.currentTarget.value; st.preset = ""; this.render(); });
    html.querySelector("select[name='level']")?.addEventListener("change", ev => { st.level = Number(ev.currentTarget.value); this.render(); });
    html.querySelector("input[name='name']")?.addEventListener("change", ev => { st.name = ev.currentTarget.value; this.render(); });
    html.querySelector("textarea[name='description']")?.addEventListener("change", ev => { st.description = ev.currentTarget.value; });
    html.querySelector("select[name='preset']")?.addEventListener("change", ev => { this.#applyPreset(ev.currentTarget.value); });
    html.querySelectorAll("[data-trait]").forEach(row => {
      const dsid = row.dataset.trait;
      row.querySelector("input[data-pick]")?.addEventListener("change", ev => {
        if (ev.currentTarget.checked) st.picks[dsid] = { count: 1 };
        else delete st.picks[dsid];
        st.preset = "";
        this.render();
      });
      row.querySelector("select[data-count]")?.addEventListener("change", ev => { if (st.picks[dsid]) st.picks[dsid].count = Number(ev.currentTarget.value); this.render(); });
      row.querySelector("input[data-upgrade]")?.addEventListener("change", ev => { if (st.picks[dsid]) st.picks[dsid].upgrade = ev.currentTarget.checked; this.render(); });
      row.querySelector("select[data-option]")?.addEventListener("change", ev => { if (st.picks[dsid]) st.picks[dsid].option = ev.currentTarget.value; this.render(); });
    });
  }

  #applyPreset(name) {
    const p = ANIMAL_PRESETS.find(x => x.name === name);
    const st = this.#state;
    st.preset = name;
    if (p) {
      st.base = p.base;
      st.picks = structuredClone(p.traits);
      for (const v of Object.values(st.picks)) v.count ??= 1;
      st.name = p.name;
      st.description = p.description;
    }
    this.render();
  }

  static #onPreset(event, target) { this.#applyPreset(target.dataset.preset); }

  static #onClear() {
    this.#state.picks = {};
    this.#state.preset = "";
    this.render();
  }

  static async #onCreate() {
    const st = this.#state;
    const errors = validatePicks(st.picks);
    if (errors.length) { ui.notifications.warn(errors.join(" ")); return; }
    const [bases, traits] = await Promise.all([loadBases(), loadTraits()]);
    const base = bases[st.base];
    if (!base) { ui.notifications.error(game.i18n.localize("DSENCOUNTER.Homebrew.AnimalBuilder.NoBase")); return; }
    const folder = await getOrCreateFolder(FOLDER);
    const { data, notes } = buildAnimalData(
      base.toObject(), st.picks,
      Object.fromEntries(Object.entries(traits).map(([k, v]) => [k, v.toObject()])),
      { name: st.name?.trim() || base.name, description: st.description?.trim(), level: st.level ?? undefined, randomID: () => foundry.utils.randomID() },
    );
    data.folder = folder.id;
    for (const n of notes.filter(n => /wasn't found/.test(n))) ui.notifications.warn(n);
    const actor = await Actor.create(data, { keepEmbeddedIds: true });
    if (actor) {
      ui.notifications.info(game.i18n.format("DSENCOUNTER.Homebrew.Created", { name: actor.name }));
      actor.sheet.render(true);
    }
  }
}
