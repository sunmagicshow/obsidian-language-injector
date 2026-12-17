import {DEFAULT_SETTINGS, LanguageInjectorSettings} from './types';
import {normalizeLanguage} from './codeblocks';

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 把 loadData() 读到的原始数据规范化为插件设置（兼容旧字段 defaulteLanguage）。
 */
export function normalizeSettings(raw: unknown): LanguageInjectorSettings {
    const data = isRecord(raw) ? raw : {};

    const rawProperty = data['customLanguageProperty'];
    const customLanguageProperty = typeof rawProperty === 'string' && rawProperty.trim()
        ? rawProperty.trim()
        : DEFAULT_SETTINGS.customLanguageProperty;

    // 兼容旧字段名 defaulteLanguage
    const rawDefault = data['defaultLanguage'] ?? data['defaulteLanguage'];
    const defaultLanguage = typeof rawDefault === 'string'
        ? normalizeLanguage(rawDefault)
        : DEFAULT_SETTINGS.defaultLanguage;

    const rawAutoInject = data['autoInject'];
    const autoInject = typeof rawAutoInject === 'boolean'
        ? rawAutoInject
        : DEFAULT_SETTINGS.autoInject;

    return {customLanguageProperty, defaultLanguage, autoInject};
}

/**
 * 原始数据是否包含旧字段或需要规范化的值，用于决定 onload 时是否写回 data.json。
 */
export function settingsNeedSave(raw: unknown): boolean {
    if (!isRecord(raw)) return true;

    const normalized = normalizeSettings(raw);
    return raw['customLanguageProperty'] !== normalized.customLanguageProperty
        || raw['defaultLanguage'] !== normalized.defaultLanguage
        || raw['autoInject'] !== normalized.autoInject
        || 'defaulteLanguage' in raw
        || 'isReplace' in raw;
}
