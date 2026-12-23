/**
 * Homebrew Landing Page – ApplicationV2 singleton.
 * Presents category buttons (Monster, Animal, Retainer, Ability).
 */

import { MODULE_ID } from "../config.mjs";
import { MonsterWizardApp } from "./monster-wizard.mjs";
import { AbilityWizardApp } from "./ability-wizard.mjs";
import { AnimalBuilderApp } from "./animal-builder.mjs";
import { RetainerBuilderApp } from "./retainer-builder.mjs";
import { ObjectBuilderApp } from "./object-builder.mjs";

export class HomebrewApp extends foundry.applications.api.HandlebarsApplicationMixin(
  foundry.applications.api.ApplicationV2
) {

  /* -------------------------------------------------- */
  /*  Static                                            */
  /* -------------------------------------------------- */

  static _instance = null;

  static toggle() {
    if (this._instance?.rendered) {
      this._instance.close();
    } else {
      this._instance ??= new this();
      this._instance.render({ force: true });
    }
  }

  /* -------------------------------------------------- */

  static DEFAULT_OPTIONS = {
    id: "homebrew-landing",
    classes: ["draw-steel-homebrew"],
    position: { width: 520, height: 400 },
    window: {
      title: "DSENCOUNTER.Homebrew.WindowTitle",
      resizable: false,
      icon: "fa-solid fa-hammer",
    },
    actions: {
      openMonsterWizard: HomebrewApp.onOpenMonsterWizard,
      openAbilityWizard: HomebrewApp.onOpenAbilityWizard,
      openAnimalBuilder: HomebrewApp.onOpenAnimalBuilder,
      openRetainerBuilder: HomebrewApp.onOpenRetainerBuilder,
      openObjectBuilder: HomebrewApp.onOpenObjectBuilder,
    },
  };

  /* -------------------------------------------------- */

  static PARTS = {
    form: {
      template: `modules/${MODULE_ID}/templates/homebrew/homebrew-landing.hbs`,
    },
  };

  /* -------------------------------------------------- */
  /*  Rendering                                         */
  /* -------------------------------------------------- */

  async _prepareContext() {
    return {
      categories: [
        { key: "monster", icon: "fa-solid fa-dragon", label: game.i18n.localize("DSENCOUNTER.Homebrew.Monster"), enabled: true, action: "openMonsterWizard" },
        { key: "animal", icon: "fa-solid fa-paw", label: game.i18n.localize("DSENCOUNTER.Homebrew.Animal"), enabled: true, action: "openAnimalBuilder" },
        { key: "retainer", icon: "fa-solid fa-shield-halved", label: game.i18n.localize("DSENCOUNTER.Homebrew.Retainer"), enabled: true, action: "openRetainerBuilder" },
        { key: "object", icon: "fa-solid fa-dungeon", label: game.i18n.localize("DSENCOUNTER.Homebrew.Object"), enabled: true, action: "openObjectBuilder" },
        { key: "ability", icon: "fa-solid fa-bolt", label: game.i18n.localize("DSENCOUNTER.Homebrew.Ability"), enabled: true, action: "openAbilityWizard" },
      ],
    };
  }

  /* -------------------------------------------------- */
  /*  Actions                                           */
  /* -------------------------------------------------- */

  static onOpenMonsterWizard() {
    this.close();
    MonsterWizardApp.open();
  }

  static onOpenAbilityWizard() {
    this.close();
    AbilityWizardApp.open();
  }

  static onOpenAnimalBuilder() {
    this.close();
    AnimalBuilderApp.open();
  }

  static onOpenRetainerBuilder() {
    this.close();
    RetainerBuilderApp.open();
  }

  static onOpenObjectBuilder() {
    this.close();
    ObjectBuilderApp.open();
  }
}
