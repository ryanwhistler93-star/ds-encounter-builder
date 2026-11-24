/**
 * Retainer Builder – an official retainer, or a custom retainer made from a
 * monster, advanced to its mentor's level (Draw Steel: Monsters, "Retainers").
 */

import { MODULE_ID } from "../config.mjs";
import {
  RETAINER_CLASS_UUID, MAX_LEVEL, SINGLE_CHAR_LEVELS, ABILITY_LEVELS,
  roleAbilityUuid, canBeCustomRetainer, npcToRetainer, officialRetainer, advanceRetainer,
  advancementRows, damageAtLevel,
} from "./retainer-rules.mjs";
import { getCachedMonsterIndex } from "../encounter/monster-browser.mjs";
import { getOrCreateFolder } from "./monster-create.mjs";

const MONSTERS_PACK = "draw-steel.monsters";
const FOLDER = "Retainers";
const CHARS = ["might", "agility", "reason", "intuition", "presence"];
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : "");

async function officialRetainerIndex() {
  const pack = game.packs.get(MONSTERS_PACK);
  if (!pack) return [];
  const index = await pack.getIndex({ fields: ["type", "system.retainer.role"] });
  return index.filter(e => e.type === "retainer")
    .map(e => ({ uuid: `Compendium.${MONSTERS_PACK}.Actor.${e._id}`, name: e.name, role: e.system?.retainer?.role ?? "" }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export class RetainerBuilderApp extends foundry.applications.api.HandlebarsApplicationMixin(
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
    id: "retainer-builder",
    classes: ["draw-steel-homebrew", "draw-steel-monster-wizard", "draw-steel-retainer-builder"],
    position: { width: 860, height: 700 },
    window: { title: "DSENCOUNTER.Homebrew.RetainerBuilder.Title", resizable: true, icon: "fa-solid fa-shield-halved" },
    actions: {
      setMode: RetainerBuilderApp.#onMode,
      createRetainer: RetainerBuilderApp.#onCreate,
    },
  };

  static PARTS = {
    form: { template: `modules/${MODULE_ID}/templates/homebrew/retainer-builder.hbs`, scrollable: [".dshomebrew-input-panel", ".dshomebrew-preview-panel"] },
  };

  #state = { mode: "official", sourceUuid: "", search: "", mentorId: "", target: null, name: "", charPicks: {}, abilityPicks: {} };
  #source = null;      // { uuid, doc }
  #classItem = null;

  async #getSource() {
    const uuid = this.#state.sourceUuid;
    if (!uuid) return null;
    if (this.#source?.uuid !== uuid) this.#source = { uuid, doc: await fromUuid(uuid) };
    return this.#source.doc;
  }

  async #getClassItem() {
    this.#classItem ??= await fromUuid(RETAINER_CLASS_UUID);
    return this.#classItem;
  }

  /** Build the starting (unadvanced) retainer data. */
  async #startData() {
    const doc = await this.#getSource();
    if (!doc) return null;
    if (doc.type === "retainer") return { ...officialRetainer(doc.toObject()), notes: [], official: true };
    const check = canBeCustomRetainer(doc);
    if (!check.ok) return { error: check.reason };
    const cls = await this.#getClassItem();
    if (!cls) return { error: game.i18n.localize("DSENCOUNTER.Homebrew.RetainerBuilder.NoClass") };
    return { ...npcToRetainer(doc.toObject(), cls.toObject(), { randomID: () => foundry.utils.randomID() }), official: false };
  }

  /** Ability choices per advancement level. */
  async #abilityOptions(start, target, data, official) {
    const out = [];
    const cls = data.items.find(i => i.type === "class");
    for (const lvl of ABILITY_LEVELS) {
      if (lvl <= start || lvl > target) continue;
      let uuids = [];
      if (official) {
        const adv = Object.values(cls?.system?.advancements ?? {}).find(a => a.type === "itemGrant" && a.requirements?.level === lvl);
        uuids = (adv?.pool ?? []).map(p => p.uuid);
      }
      const roleUuid = roleAbilityUuid(data.system.retainer.role, lvl);
      if (roleUuid && !uuids.includes(roleUuid)) uuids.push(roleUuid);
      const choices = [];
      for (const uuid of uuids) {
        const item = await fromUuid(uuid);
        if (item) choices.push({ uuid, name: item.name, isRole: uuid === roleUuid });
      }
      const picked = this.#state.abilityPicks[lvl] ?? choices[0]?.uuid ?? "";
      this.#state.abilityPicks[lvl] = picked;
      out.push({ level: lvl, choices: choices.map(c => ({ ...c, selected: c.uuid === picked })) });
    }
    return out;
  }

  async _prepareContext() {
    const st = this.#state;
    const heroes = game.actors.filter(a => a.type === "hero").map(a => ({ id: a.id, name: a.name, level: a.system.level ?? 1, selected: a.id === st.mentorId }));
    const mentor = heroes.find(h => h.id === st.mentorId);

    // Source lists
    let sources = [];
    if (st.mode === "official") sources = await officialRetainerIndex();
    else {
      const index = await getCachedMonsterIndex();
      const q = st.search.trim().toLowerCase();
      sources = index.filter(e => !["minion", "leader", "solo"].includes(e.organization))
        .filter(e => !q || e.name.toLowerCase().includes(q))
        .slice(0, 200)
        .map(e => ({ uuid: e.uuid, name: e.name, role: e.role, level: e.level, orgLabel: e.orgLabel }));
      if (this.#source?.doc && !sources.some(s => s.uuid === st.sourceUuid)) {
        const d = this.#source.doc;
        sources.unshift({ uuid: d.uuid, name: d.name, role: d.system.monster?.role, level: d.system.monster?.level, orgLabel: "" });
      }
    }
    sources = sources.map(s => ({ ...s, label: st.mode === "official" ? `${s.name} (${cap(s.role)})` : `${s.name} (L${s.level} ${s.orgLabel} ${cap(s.role)})`, selected: s.uuid === st.sourceUuid }));

    const ctx = { st, heroes, sources, isOfficial: st.mode === "official", isCustom: st.mode === "custom", levelOptions: [] };
    const start = await this.#startData();
    if (!start) return ctx;
    if (start.error) { ctx.error = start.error; return ctx; }

    const target = Math.min(Math.max(st.target ?? mentor?.level ?? start.start, start.start), MAX_LEVEL);
    ctx.levelOptions = Array.from({ length: MAX_LEVEL - start.start + 1 }, (_, i) => ({ value: start.start + i, selected: start.start + i === target }));
    ctx.start = start.start;
    ctx.target = target;
    ctx.mentorBelow = mentor && mentor.level < start.start;

    // Characteristic choices at levels 2 and 8, offered from the scores as they'll be at that level
    ctx.charChoices = [];
    for (const [lvlStr, max] of Object.entries(SINGLE_CHAR_LEVELS)) {
      const lvl = Number(lvlStr);
      if (lvl <= start.start || lvl > target) continue;
      const before = advanceRetainer(start.data, { start: start.start, target: lvl - 1, charPicks: st.charPicks }).data;
      const at = Object.fromEntries(CHARS.map(k => [k, Number(before.system.characteristics[k]?.value ?? 0)]));
      const sign = v => (v >= 0 ? `+${v}` : `${v}`);
      const options = CHARS.filter(k => at[k] < max).map(k => ({ key: k, label: `${cap(k)} (${sign(at[k])} → ${sign(at[k] + 1)})` }));
      if (!options.some(o => o.key === st.charPicks[lvl])) st.charPicks[lvl] = options[0]?.key ?? "";
      ctx.charChoices.push({ level: lvl, max, options: options.map(o => ({ ...o, selected: o.key === st.charPicks[lvl] })) });
    }

    ctx.abilityChoices = await this.#abilityOptions(start.start, target, start.data, start.official);
    ctx.rows = advancementRows(start.start, target);

    // Preview the finished retainer (abilities shown by name only here)
    const { data, notes } = advanceRetainer(start.data, { start: start.start, target, charPicks: st.charPicks, abilities: {} });
    const sig = data.items.find(i => i.type === "ability" && i.system.category === "signature");
    const dmg = sig && Object.values(sig.system.power?.effects ?? {}).find(e => e.type === "damage");
    const cls = data.items.find(i => i.type === "class");
    ctx.preview = {
      name: st.name || data.name,
      role: cap(data.system.retainer.role),
      stamina: cls ? cls.system.stamina.starting + (target - 1) * cls.system.stamina.level : "?",
      recoveryValue: cls ? Math.floor((cls.system.stamina.starting + (target - 1) * cls.system.stamina.level) / 3) : "?",
      freeStrike: data.system.retainer.freeStrike,
      chars: CHARS.map(k => ({ abbrev: k.slice(0, 3).toUpperCase(), value: (v => (v > 0 ? `+${v}` : `${v}`))(Number(data.system.characteristics[k]?.value ?? 0)) })),
      signature: sig ? `${sig.name}: ${dmg ? ["tier1", "tier2", "tier3"].map(t => damageAtLevel(dmg.damage[t].value, target)).join(" / ") + " damage" : ""}` : "",
      abilities: data.items.filter(i => i.type === "ability" || i.type === "feature").map(i => i.name)
        .concat(ctx.abilityChoices.map(a => a.choices.find(c => c.selected)?.name).filter(Boolean).map(n => `${n} (new)`)),
    };
    ctx.notes = [...start.notes, ...notes.filter(n => !/no advancement ability chosen/.test(n))];
    return ctx;
  }

  _onRender(context, options) {
    super._onRender(context, options);
    const html = this.element;
    const st = this.#state;
    const on = (sel, ev, fn) => html.querySelectorAll(sel).forEach(el => el.addEventListener(ev, fn));
    on("select[name='source']", "change", ev => { st.sourceUuid = ev.currentTarget.value; st.charPicks = {}; st.abilityPicks = {}; st.target = null; this.render(); });
    on("input[name='search']", "change", ev => { st.search = ev.currentTarget.value; this.render(); });
    on("select[name='mentor']", "change", ev => { st.mentorId = ev.currentTarget.value; st.target = null; this.render(); });
    on("select[name='target']", "change", ev => { st.target = Number(ev.currentTarget.value); this.render(); });
    on("input[name='name']", "change", ev => { st.name = ev.currentTarget.value; this.render(); });
    on("select[data-char-level]", "change", ev => { st.charPicks[ev.currentTarget.dataset.charLevel] = ev.currentTarget.value; this.render(); });
    on("select[data-ability-level]", "change", ev => { st.abilityPicks[ev.currentTarget.dataset.abilityLevel] = ev.currentTarget.value; this.render(); });

    // Drop any NPC or retainer actor onto the window to use it as the source
    if (!html.dataset.dropBound) {
      html.dataset.dropBound = "1";
      html.addEventListener("dragover", ev => ev.preventDefault());
      html.addEventListener("drop", async ev => {
        let data;
        try { data = JSON.parse(ev.dataTransfer.getData("text/plain")); } catch { return; }
        if (data?.type !== "Actor" || !data.uuid) return;
        const doc = await fromUuid(data.uuid);
        if (!doc) return;
        st.mode = doc.type === "retainer" ? "official" : "custom";
        st.sourceUuid = doc.uuid;
        st.charPicks = {}; st.abilityPicks = {}; st.target = null;
        this.render();
      });
    }
  }

  static #onMode(event, target) {
    this.#state.mode = target.dataset.mode;
    this.#state.sourceUuid = "";
    this.render();
  }

  static async #onCreate() {
    const st = this.#state;
    const start = await this.#startData();
    if (!start || start.error) { ui.notifications.warn(start?.error ?? game.i18n.localize("DSENCOUNTER.Homebrew.RetainerBuilder.PickSource")); return; }
    const mentor = game.actors.get(st.mentorId);
    const target = Math.min(Math.max(st.target ?? mentor?.system.level ?? start.start, start.start), MAX_LEVEL);
    const abilities = {};
    for (const [lvl, uuid] of Object.entries(st.abilityPicks)) {
      if (Number(lvl) <= start.start || Number(lvl) > target || !uuid) continue;
      const item = await fromUuid(uuid);
      if (item) abilities[lvl] = item.toObject();
    }
    const { data, notes } = advanceRetainer(start.data, { start: start.start, target, charPicks: st.charPicks, abilities, randomID: () => foundry.utils.randomID() });
    if (st.name?.trim()) {
      data.name = st.name.trim();
      if (data.prototypeToken) data.prototypeToken.name = data.name;
    }
    if (mentor) {
      data.system.retainer.mentor = mentor.id;
      // The mentor's player controls the retainer
      const owners = Object.entries(mentor.ownership ?? {}).filter(([id, lvl]) => id !== "default" && lvl >= CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER);
      if (owners.length) data.ownership = { default: 0, ...Object.fromEntries(owners.map(([id]) => [id, CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER])) };
    }
    const folder = await getOrCreateFolder(FOLDER);
    data.folder = folder.id;
    for (const n of notes) ui.notifications.warn(n);
    const actor = await Actor.create(data, { keepEmbeddedIds: true });
    if (actor) {
      ui.notifications.info(game.i18n.format("DSENCOUNTER.Homebrew.Created", { name: actor.name }));
      actor.sheet.render(true);
    }
  }
}
