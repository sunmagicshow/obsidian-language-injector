import {App, PluginSettingTab} from 'obsidian';
import type {SettingDefinitionItem} from 'obsidian';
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

    getSettingDefinitions(): SettingDefinitionItem[] {
        return [
            {
                name: i18n.t.settings.languageProperty,
                desc: i18n.t.settings.languagePropertyDesc,
                control: {
                    type: 'text',
                    key: 'customLanguageProperty',
                    placeholder: 'Language',
                    defaultValue: DEFAULT_SETTINGS.customLanguageProperty,
                },
            },
            {
                name: i18n.t.settings.defaultLanguage,
                desc: i18n.t.settings.defaultLanguageDesc,
                control: {
                    type: 'text',
                    key: 'defaultLanguage',
                    placeholder: 'Python',
                    defaultValue: DEFAULT_SETTINGS.defaultLanguage,
                },
            },
            {
                name: i18n.t.settings.autoInject,
                desc: i18n.t.settings.autoInjectDesc,
                control: {
                    type: 'toggle',
                    key: 'autoInject',
                    defaultValue: DEFAULT_SETTINGS.autoInject,
                },
            },
            {
                name: i18n.t.settings.replaceNote,
                searchable: false,
                render: (setting) => {
                    setting.settingEl.empty();
                    setting.settingEl.createEl('p', {
                        text: i18n.t.settings.replaceNote,
                        cls: 'setting-item-description',
                    });
                },
            },
        ];
    }

    getControlValue(key: string): unknown {
        switch (key) {
            case 'customLanguageProperty':
                return this.plugin.settings.customLanguageProperty;
            case 'defaultLanguage':
                return this.plugin.settings.defaultLanguage;
            case 'autoInject':
                return this.plugin.settings.autoInject;
            default:
                return undefined;
        }
    }

    async setControlValue(key: string, value: unknown): Promise<void> {
        switch (key) {
            case 'customLanguageProperty':
                this.plugin.settings.customLanguageProperty =
                    typeof value === 'string' && value.trim()
                        ? value.trim()
                        : DEFAULT_SETTINGS.customLanguageProperty;
                break;
            case 'defaultLanguage':
                this.plugin.settings.defaultLanguage =
                    typeof value === 'string'
                        ? normalizeLanguage(value)
                        : DEFAULT_SETTINGS.defaultLanguage;
                break;
            case 'autoInject':
                if (typeof value !== 'boolean') return;
                this.plugin.settings.autoInject = value;
                break;
            default:
                return;
        }
        await this.plugin.saveData(this.plugin.settings);
    }
}
