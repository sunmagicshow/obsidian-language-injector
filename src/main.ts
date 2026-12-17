import {Plugin, TFile, TAbstractFile, Notice, getFrontMatterInfo, parseYaml} from 'obsidian';
import {DEFAULT_SETTINGS, LanguageInjectorSettings} from "./types";
import {SettingTab} from "./SettingTab";
import {i18n} from "./i18n";
import {injectLanguages, normalizeLanguage} from "./codeblocks";
import {isRecord, normalizeSettings, settingsNeedSave} from "./settings";

export default class LanguageInjectorPlugin extends Plugin {
    settings: LanguageInjectorSettings = {...DEFAULT_SETTINGS};
    // 正在处理的文件路径，避免自己的写入再次触发 modify 造成循环
    private processing = new Set<string>();
    // 处理期间又有新事件时记录路径及是否需要强制替换，处理完成后补跑一次
    private pending = new Map<string, boolean>();

    public async onload(): Promise<void> {
        const raw: unknown = await this.loadData();
        this.settings = normalizeSettings(raw);
        if (settingsNeedSave(raw)) {
            await this.saveData(this.settings);
        }

        this.addSettingTab(new SettingTab(this.app, this));

        // 文件保存时自动填充空白代码块语言
        this.registerEvent(this.app.vault.on('modify', (file) => {
            void this.handleFileModify(file, false);
        }));

        this.addCommand({
            id: 'insert-language-property',
            name: i18n.t.general.insert_language_property,
            callback: () => {
                void this.insertLanguagePropertyToFrontmatter();
            },
        });

        this.addCommand({
            id: 'force-replace-language-tags',
            name: i18n.t.general.replace_all_languages,
            callback: () => {
                void this.forceReplaceActiveFile();
            },
        });
    }

    private readLanguage(content: string): string {
        const info = getFrontMatterInfo(content);
        if (!info.exists) return '';

        let parsed: unknown;
        try {
            parsed = parseYaml(info.frontmatter);
        } catch {
            return '';
        }
        if (!isRecord(parsed)) return '';

        const value = parsed[this.settings.customLanguageProperty];
        return typeof value === 'string' ? normalizeLanguage(value) : '';
    }

    private async insertLanguagePropertyToFrontmatter(): Promise<void> {
        const activeFile = this.app.workspace.getActiveFile();
        if (!activeFile || activeFile.extension !== 'md') {
            new Notice(i18n.t.general.no_active_file);
            return;
        }

        const propertyKey = this.settings.customLanguageProperty;
        const defaultLanguage = normalizeLanguage(this.settings.defaultLanguage);
        if (!defaultLanguage) {
            new Notice(i18n.t.general.empty_default_language);
            return;
        }

        let alreadyExists = false;
        try {
            await this.app.fileManager.processFrontMatter(activeFile, (frontmatter: Record<string, unknown>) => {
                if (propertyKey in frontmatter) {
                    alreadyExists = true;
                    return;
                }
                frontmatter[propertyKey] = defaultLanguage;
            });
        } catch {
            new Notice(i18n.t.general.failed_to_insert_property);
            return;
        }

        new Notice(alreadyExists
            ? i18n.t.general.already_exists.replace('{propertyKey}', propertyKey)
            : i18n.t.general.inserted_property.replace('{propertyKey}', propertyKey));
    }

    private async forceReplaceActiveFile(): Promise<void> {
        const activeFile = this.app.workspace.getActiveFile();
        if (!activeFile || activeFile.extension !== 'md') {
            new Notice(i18n.t.general.no_active_file);
            return;
        }
        await this.handleFileModify(activeFile, true);
    }

    private async handleFileModify(file: TAbstractFile, forceReplace: boolean = false): Promise<void> {
        // 非 md 文件跳过
        if (!(file instanceof TFile) || file.extension !== 'md') return;
        // 用户关闭自动注入后，仅允许手动命令处理
        if (!forceReplace && !this.settings.autoInject) return;

        if (this.processing.has(file.path)) {
            this.pending.set(file.path, (this.pending.get(file.path) ?? false) || forceReplace);
            return;
        }

        this.processing.add(file.path);
        try {
            // 先做一次低成本检查：没有属性或无需改动时不进入写入流程
            const current = await this.app.vault.cachedRead(file);
            const language = this.readLanguage(current);
            if (!language) {
                if (forceReplace) {
                    new Notice(i18n.t.general.no_language_property
                        .replace('{propertyKey}', this.settings.customLanguageProperty));
                }
                return;
            }

            const updated = injectLanguages(current, language, forceReplace);
            if (updated === current) {
                if (forceReplace) new Notice(i18n.t.general.nothing_to_replace);
                return;
            }

            // process() 的读取与写入是原子的，避免覆盖用户同时进行的编辑
            let applied = false;
            await this.app.vault.process(file, (content) => {
                const freshLanguage = this.readLanguage(content);
                if (!freshLanguage) return content;
                const next = injectLanguages(content, freshLanguage, forceReplace);
                applied = next !== content;
                return next;
            });

            if (forceReplace) {
                new Notice(applied ? i18n.t.general.replaced_all_languages : i18n.t.general.nothing_to_replace);
            }
        } catch (error) {
            console.error(`[language-injector] 处理文件失败：${file.path}`, error);
            if (forceReplace) new Notice(i18n.t.general.failed_to_process);
        } finally {
            this.processing.delete(file.path);
            const pendingForce = this.pending.get(file.path);
            if (pendingForce !== undefined) {
                this.pending.delete(file.path);
                void this.handleFileModify(file, pendingForce);
            }
        }
    }
}
