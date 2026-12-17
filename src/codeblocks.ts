/**
 * 代码块语言注入。
 *
 * 纯文本变换，不依赖 Obsidian API，便于单元测试。
 *
 * 设计要点：
 * - 按行处理，完整保留原始换行符（LF / CRLF / CR），不会产生混合换行；
 * - 支持 ``` 与 ~~~ 两种围栏，以及列表 / 引用 / callout 中的缩进围栏；
 * - 支持空代码块（``` 紧跟 ```）；
 * - 不修改代码块内容，不会 trim 行尾空白；
 * - 强制替换时只替换语言 token，保留围栏上的附加属性（如 "python {linenos}"）；
 * - 未闭合的围栏之后的内容保持原样；
 * - 跳过 frontmatter 区域，避免误改 YAML 中的围栏文本。
 */

interface OpeningFence {
    /** 块引用前缀（如 "> "），原样保留 */
    quotePrefix: string;
    /** 块引用嵌套深度 */
    quoteDepth: number;
    /** 围栏前的缩进，原样保留 */
    indent: string;
    /** 原始围栏文本，例如 "```" 或 "````" */
    fence: string;
    /** 已 trim 的信息串（语言 + 可选属性） */
    info: string;
}

interface QuoteSplit {
    prefix: string;
    content: string;
    depth: number;
}

const QUOTE_PREFIX_RE = /^([ \t]*(?:>[ \t]?)+)/;
const OPENING_FENCE_RE = /^([ \t]*)(`{3,}|~{3,})(.*)$/;
const CLOSING_FENCE_RE = /^([ \t]*)(`{3,}|~{3,})[ \t]*$/;
const FRONTMATTER_DELIMITER_RE = /^---[ \t]*$/;
const LIST_MARKER_RE = /^([ \t]*)(?:[-+*]|\d{1,9}[.)])(?:[ \t]+|$)/;

function splitQuotePrefix(line: string): QuoteSplit {
    const match = QUOTE_PREFIX_RE.exec(line);
    if (!match) return {prefix: '', content: line, depth: 0};

    const prefix = match[1];
    let depth = 0;
    for (const char of prefix) {
        if (char === '>') depth++;
    }
    return {prefix, content: line.slice(prefix.length), depth};
}

function parseOpeningFence(line: string): OpeningFence | null {
    const {prefix, content, depth} = splitQuotePrefix(line);
    const match = OPENING_FENCE_RE.exec(content);
    if (!match) return null;

    const [, indent, fence, rest] = match;
    // CommonMark：反引号围栏的信息串中不能再出现反引号，否则是行内代码
    if (fence[0] === '`' && rest.includes('`')) return null;

    return {
        quotePrefix: prefix,
        quoteDepth: depth,
        indent,
        fence,
        info: rest.trim(),
    };
}

function isClosingFence(line: string, open: OpeningFence): boolean {
    const {content, depth} = splitQuotePrefix(line);
    // 闭合围栏必须与开启围栏处于同一层块引用中
    if (depth !== open.quoteDepth) return false;

    const match = CLOSING_FENCE_RE.exec(content);
    if (!match) return false;

    const [, indent, fence] = match;
    if (fence[0] !== open.fence[0]) return false;
    if (fence.length < open.fence.length) return false;
    // 闭合围栏不应比开启围栏缩进太多，否则可能是代码内容里的围栏
    return indent.length <= open.indent.length + 3;
}

/** 把语言合并进已有的信息串，保留其后的附加属性。 */
function withLanguage(info: string, language: string): string {
    if (info === '') return language;

    const match = /^([^\s]+)([\s\S]*)$/.exec(info);
    if (!match) return language;

    const [, first, rest] = match;
    // "{.python}" 这类纯属性写法无法安全替换，保持原样
    if (first.startsWith('{')) return info;

    return language + rest;
}

/**
 * 缩进超过 3 个空格的围栏只有在列表上下文中才可能是合法围栏；
 * 否则它是 Markdown 的缩进代码块（用于展示代码/围栏文本），不能修改。
 */
function isInListContext(parts: string[], lineIndex: number, indentLength: number): boolean {
    let childIndent = indentLength;
    for (let index = lineIndex - 1; index >= 0; index--) {
        const line = parts[index * 2];
        if (line.trim() === '') continue;

        const {content} = splitQuotePrefix(line);
        const indentMatch = /^[ \t]*/.exec(content);
        const indent = indentMatch ? indentMatch[0].length : 0;
        if (indent >= childIndent) continue;

        if (LIST_MARKER_RE.test(content)) return true;
        if (indent === 0) return false;
        childIndent = indent;
    }
    return false;
}

/** 返回正文起始行：存在 frontmatter 时跳过它（严格匹配行首的 ---）。 */
function findBodyStart(parts: string[], lineCount: number): number {
    const first = parts[0].replace(/^\uFEFF/, '');
    if (!FRONTMATTER_DELIMITER_RE.test(first)) return 0;

    for (let index = 1; index < lineCount; index++) {
        if (FRONTMATTER_DELIMITER_RE.test(parts[index * 2])) return index + 1;
    }
    return 0;
}

/**
 * 规范化语言值：折叠空白、去除反引号，避免把换行等写进围栏行。
 */
export function normalizeLanguage(language: string): string {
    return language.replace(/`/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * 把 `language` 注入到没有语言标识的代码块中。
 *
 * @param content 原始文件内容
 * @param language 要注入的语言，空字符串时原样返回
 * @param forceReplace 为 true 时替换所有代码块的语言（保留附加属性）
 */
export function injectLanguages(content: string, language: string, forceReplace = false): string {
    const normalizedLanguage = normalizeLanguage(language);
    if (!normalizedLanguage) return content;

    // 奇数位是换行符，偶数位是行内容，join 后即可无损还原
    const parts = content.split(/(\r\n|\n|\r)/);
    const lineCount = Math.ceil(parts.length / 2);

    let index = findBodyStart(parts, lineCount);
    while (index < lineCount) {
        const open = parseOpeningFence(parts[index * 2]);
        if (!open || (open.indent.length > 3 && !isInListContext(parts, index, open.indent.length))) {
            index++;
            continue;
        }

        let close = -1;
        let resume = lineCount;
        for (let next = index + 1; next < lineCount; next++) {
            // 块引用深度变浅：代码块在该行之前隐式结束，下一行继续正常扫描
            const {depth} = splitQuotePrefix(parts[next * 2]);
            if (depth < open.quoteDepth) {
                close = next - 1;
                resume = next;
                break;
            }
            if (isClosingFence(parts[next * 2], open)) {
                close = next;
                resume = next + 1;
                break;
            }
        }

        // 未闭合：不动后面的内容，避免破坏文件
        if (close === -1) break;

        if (forceReplace || open.info === '') {
            parts[index * 2] =
                `${open.quotePrefix}${open.indent}${open.fence}${withLanguage(open.info, normalizedLanguage)}`;
        }

        index = resume;
    }

    return parts.join('');
}
