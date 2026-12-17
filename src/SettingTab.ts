import {Setting, PluginSettingTab, App} from 'obsidian';
import {i18n} from "./i18n";
import type LanguageInjectorPlugin from "./main";
import {DEFAULT_SETTINGS} from "./types";
import {normalizeLanguage} from "./codeblocks";

export class SettingTab extends PluginSettingTab {
    private readonly plugin: LanguageInjectorPlugin;

    constructor(app: App, plugin: LanguageInjectorPlugin) {
        super(app, plugin);
        this.plugin = plugin;
    }

    display(): void {
        const {containerEl} = this;
        containerEl.empty();

        new Setting(containerEl)
            .setName(i18n.t.settings.languageProperty)
            .setDesc(i18n.t.settings.languagePropertyDesc)
            .addText(text => text
                .setPlaceholder('Language')
                .setValue(this.plugin.settings.customLanguageProperty)
                .onChange(async (value) => {
                    this.plugin.settings.customLanguageProperty =
                        value.trim() || DEFAULT_SETTINGS.customLanguageProperty;
                    await this.plugin.saveData(this.plugin.settings);
                })
            );

        new Setting(containerEl)
            .setName(i18n.t.settings.defaultLanguage)
            .setDesc(i18n.t.settings.defaultLanguageDesc)
            .addText(text => text
                .setPlaceholder('Python')
                .setValue(this.plugin.settings.defaultLanguage)
                .onChange(async (value) => {
                    this.plugin.settings.defaultLanguage = normalizeLanguage(value);
                    await this.plugin.saveData(this.plugin.settings);
                })
            );

        new Setting(containerEl)
            .setName(i18n.t.settings.autoInject)
            .setDesc(i18n.t.settings.autoInjectDesc)
            .addToggle(toggle => toggle
                .setValue(this.plugin.settings.autoInject)
                .onChange(async (value) => {
                    this.plugin.settings.autoInject = value;
                    await this.plugin.saveData(this.plugin.settings);
                })
            );

        containerEl.createEl('p', {
            text: i18n.t.settings.replaceNote,
            cls: 'setting-item-description',
        });
    }
}
