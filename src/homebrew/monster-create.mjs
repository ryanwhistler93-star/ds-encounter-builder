/**
 * Monster Actor Creation – builds an NPC Actor with embedded ability items.
 */

const CHAR_KEYS = ["might", "agility", "reason", "intuition", "presence"];
const HOMEBREW_FOLDER = "Homebrew Monsters";
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Minion "With Captain" bonus as an active effect, using the same change
 * keys as the official minions where the text is one of the common forms.
 */
export function buildWithCaptainEffect(text, randomID) {
  if (!text) return null;
  const t = text.toLowerCase();
  let m;
  let type = "base";
  let filters;
  let changes = [];
  const change = (key, value) => ({ key, value, priority: null, type: "add", phase: "initial" });
  if (/double edge on strikes/.test(t)) { type = "abilityModifier"; filters = { keywords: ["strike"] }; changes = [change("power.roll.edges", 2)]; }
  else if (/edge on strikes/.test(t)) { type = "abilityModifier"; filters = { keywords: ["strike"] }; changes = [change("power.roll.edges", 1)]; }
  else if ((m = t.match(/\+(\d+) damage bonus to strikes/))) { type = "abilityModifier"; filters = { keywords: ["strike"] }; changes = [change("damage.bonuses.value", Number(m[1]))]; }
  else if ((m = t.match(/\+(\d+) bonus to (ranged|melee) distance/))) { type = "abilityModifier"; filters = { keywords: [m[2]] }; changes = [change("distance", Number(m[1]))]; }
  else if ((m = t.match(/\+(\d+) bonus to speed/))) changes = [change("system.movement.value", Number(m[1]))];
  else if ((m = t.match(/\+(\d+) bonus to stamina/))) changes = [change("system.stamina.max", Number(m[1]))];
  const id = randomID();
  return {
    _id: id,
    name: "With Captain",
    img: "icons/skills/social/intimidation-impressing.webp",
    type,
    disabled: true,
    transfer: false,
    description: `<p>${esc(text)}</p>`,
    system: { changes, ...(filters ? { filters } : {}) },
  };
}


/**
 * Get or create the "Homebrew Monsters" actor folder.
 * @returns {Promise<Folder>}
 */
export async function getOrCreateFolder(name = HOMEBREW_FOLDER) {
  let folder = game.folders.find(f => f.type === "Actor" && f.name === name);
  if (!folder) {
    folder = await Folder.create({ name, type: "Actor" });
  }
  return folder;
}

/**
 * Create the NPC Actor with embedded ability items.
 * @param {object} wizardData  – from MonsterWizardApp.#data (with size/sizeLetter merged)
 * @param {object} stats       – from computeAllStats()
 * @param {object[]} abilityItems – pre-built item data from buildAbilityItemData()
 * @returns {Promise<Actor|null>}
 */
export async function createMonsterActor(wizardData, stats, abilityItems = []) {
  const d = wizardData;
  const folder = await getOrCreateFolder();

  // Build characteristics object
  const characteristics = {};
  CHAR_KEYS.forEach((key, i) => {
    characteristics[key] = { value: d.characteristics[i] };
  });

  // Build immunities object
  const immunities = {};
  for (const entry of (d.immunities ?? [])) {
    immunities[entry.type] = entry.value;
  }

  // Build weaknesses object
  const weaknesses = {};
  for (const entry of (d.weaknesses ?? [])) {
    weaknesses[entry.type] = entry.value;
  }

  // Build the NPC actor data
  const actorData = {
    name: d.name,
    type: "npc",
    folder: folder.id,
    system: {
      ev: stats.ev,
      stamina: { value: stats.stamina, max: stats.stamina },
      characteristics,
      combat: {
        size: { value: d.size, letter: d.sizeLetter },
        stability: d.stability,
        turns: stats.turns,
      },
      movement: {
        value: d.speed,
        types: new Set(d.movementTypes),
      },
      monster: {
        level: d.level,
        // Leaders and solos have no role in the official data
        role: (d.roleKey === "noRole" || d.orgKey === "leader" || d.orgKey === "solo") ? "" : d.roleKey,
        organization: d.orgKey,
        freeStrike: stats.freeStrike,
        freeStrikeType: d.freeStrikeType ?? "",
        keywords: new Set(d.keywords ?? []),
        ...(d.withCaptainEffect ? { withCaptainEffect: d.withCaptainEffect._id } : {}),
      },
      damage: {
        immunities,
        weaknesses,
      },
    },
    items: abilityItems,
    effects: d.withCaptainEffect ? [d.withCaptainEffect] : [],
  };

  // Role art from the system, like the official compendium
  const roleImg = (d.orgKey === "leader" || d.orgKey === "solo") ? d.orgKey : (d.roleKey !== "noRole" ? d.roleKey : "");
  if (roleImg) actorData.img = `systems/draw-steel/assets/roles/${roleImg}.webp`;

  const actor = await Actor.create(actorData, { keepEmbeddedIds: true });
  return actor;
}
