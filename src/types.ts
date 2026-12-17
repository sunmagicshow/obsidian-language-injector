// 插件配置接口
export interface LanguageInjectorSettings {
    customLanguageProperty: string;
    defaultLanguage: string;
    autoInject: boolean;
}

// 默认设置
export const DEFAULT_SETTINGS: LanguageInjectorSettings = {
    customLanguageProperty: 'language',
    defaultLanguage: '',
    autoInject: true,
};
