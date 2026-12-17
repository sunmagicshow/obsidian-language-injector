import {getLanguage} from 'obsidian';

export interface LangPack {
    settings: {
        languageProperty: string;
        languagePropertyDesc: string;
        defaultLanguage: string;
        defaultLanguageDesc: string;
        autoInject: string;
        autoInjectDesc: string;
        replaceNote: string;
    };
    general: {
        insert_language_property: string;
        inserted_property: string;
        replace_all_languages: string;
        no_active_file: string;
        already_exists: string;
        failed_to_insert_property: string;
        empty_default_language: string;
        no_language_property: string;
        replaced_all_languages: string;
        nothing_to_replace: string;
        failed_to_process: string;
    };
}

// 中文语言包
const zh: LangPack = {
    settings: {
        languageProperty: '属性名称',
        languagePropertyDesc: '从 frontmatter 读取语言的属性名，默认为 language。',
        defaultLanguage: '默认语言',
        defaultLanguageDesc: '执行“插入语言属性”命令时写入的语言，例如 python。',
        autoInject: '自动注入',
        autoInjectDesc: '保存 Markdown 文件时，自动为没有语言标识的代码块填入 frontmatter 中指定的语言。',
        replaceNote: '提示：如需替换本文档所有代码块的语言，请使用命令“替换本文档所有代码块语言”，或在“快捷键”设置中为其绑定按键。',
    },
    general: {
        insert_language_property: '插入语言属性',
        inserted_property: '已插入属性 {propertyKey}',
        replace_all_languages: '替换本文档所有代码块语言',
        no_active_file: '请先打开一个 Markdown 文件',
        already_exists: '属性 {propertyKey} 已经存在',
        failed_to_insert_property: '插入属性失败',
        empty_default_language: '请先在插件设置中填写默认语言',
        no_language_property: '当前文件缺少字符串属性 {propertyKey}，无法注入语言',
        replaced_all_languages: '已替换所有代码块的语言',
        nothing_to_replace: '没有需要替换语言的代码块',
        failed_to_process: '处理文件失败，请查看控制台日志',
    },
};

// 英文语言包
const en: LangPack = {
    settings: {
        languageProperty: 'Property Name',
        languagePropertyDesc: 'The frontmatter property used to read the language. Defaults to language.',
        defaultLanguage: 'Default Language',
        defaultLanguageDesc: 'The language written by the "Insert language property" command, e.g. python.',
        autoInject: 'Auto Inject',
        autoInjectDesc: 'Automatically fill empty code block languages with the frontmatter language when a Markdown file is saved.',
        replaceNote: 'Note: To replace the language of every code block in the current document, run the "Replace all code block languages in this document" command or bind a hotkey in the "Hotkeys" settings.',
    },
    general: {
        insert_language_property: 'Insert language property',
        inserted_property: 'Inserted property {propertyKey}',
        replace_all_languages: 'Replace all code block languages in this document',
        no_active_file: 'Please open a Markdown file first',
        already_exists: 'Property {propertyKey} already exists',
        failed_to_insert_property: 'Failed to insert property',
        empty_default_language: 'Please set a default language in the plugin settings first',
        no_language_property: 'The current file has no string property {propertyKey}; nothing to inject',
        replaced_all_languages: 'Replaced the language of all code blocks',
        nothing_to_replace: 'No code blocks need a language replacement',
        failed_to_process: 'Failed to process the file; see the console for details',
    },
};

// 定义语言类型
type Locale = 'zh' | 'en';

// 语言包映射
const locales: Record<Locale, LangPack> = {zh, en};

// 获取系统语言
function getSystemLocale(): Locale {
    const language = getLanguage();
    return language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

export class I18nService {
    // 当前语言包实例
    public t: LangPack;

    constructor() {
        // 初始化时根据系统语言设置
        this.t = locales[getSystemLocale()];
    }
}

// 创建单例实例
export const i18n = new I18nService();
