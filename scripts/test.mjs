/* global console, process, URL */
/**
 * 单元测试：用 esbuild 把纯逻辑模块打包成临时 ESM，再直接运行断言。
 * 这样无需引入额外的测试框架，也不会把 Obsidian API 带进测试。
 *
 * 运行：node scripts/test.mjs（或 pnpm test）
 */
import {build} from 'esbuild';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('..', import.meta.url));
const tempDir = await mkdtemp(join(tmpdir(), 'language-injector-test-'));
const outfile = join(tempDir, 'core.mjs');

const FENCE = '`'.repeat(3);
const LONG_FENCE = '`'.repeat(4);

let passed = 0;
const failures = [];

function check(name, fn) {
    try {
        fn();
        passed++;
        console.log(`  \u2713 ${name}`);
    } catch (error) {
        failures.push({name, error});
        console.error(`  \u2717 ${name}`);
        console.error(`    ${error.message.split('\n').join('\n    ')}`);
    }
}

function section(title) {
    console.log(`\n${title}`);
}

try {
    await build({
        stdin: {
            contents: `
                export * from './src/codeblocks.ts';
                export * from './src/settings.ts';
            `,
            resolveDir: root,
            loader: 'ts',
            sourcefile: 'core.ts',
        },
        bundle: true,
        outfile,
        format: 'esm',
        platform: 'neutral',
        target: 'node18',
        logLevel: 'silent',
    });

    const {injectLanguages, normalizeLanguage, normalizeSettings, settingsNeedSave} =
        await import(pathToFileURL(outfile).href);

    section('injectLanguages');

    check('LF：给空语言代码块注入语言', () => {
        const input = `---\nlanguage: python\n---\n${FENCE}\nprint(1)\n${FENCE}\n`;
        const expected = `---\nlanguage: python\n---\n${FENCE}python\nprint(1)\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), expected);
    });

    check('CRLF：注入语言并保留全部 CRLF 换行', () => {
        const input = `---\r\nlanguage: python\r\n---\r\n${FENCE}\r\nprint(1)\r\n${FENCE}\r\n`;
        const expected = `---\r\nlanguage: python\r\n---\r\n${FENCE}python\r\nprint(1)\r\n${FENCE}\r\n`;
        const result = injectLanguages(input, 'python');
        assert.equal(result, expected);
        assert.ok(!result.replace(/\r\n/g, '').includes('\n'), '不应出现裸 LF');
    });

    check('CRLF + 强制替换：换行保持不变', () => {
        const input = `${FENCE}js\r\nx = 1\r\n${FENCE}\r\n`;
        assert.equal(injectLanguages(input, 'python', true), `${FENCE}python\r\nx = 1\r\n${FENCE}\r\n`);
    });

    check('空代码块也能注入', () => {
        const input = `${FENCE}\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), `${FENCE}python\n${FENCE}\n`);
    });

    check('已有语言在自动模式下保持不变', () => {
        const input = `${FENCE}js\nconst a = 1;\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), input);
    });

    check('强制替换覆盖已有语言', () => {
        const input = `${FENCE}js\nconst a = 1;\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python', true), `${FENCE}python\nconst a = 1;\n${FENCE}\n`);
    });

    check('支持 ~~~ 围栏', () => {
        const input = '~~~\nx = 1\n~~~\n';
        assert.equal(injectLanguages(input, 'python'), '~~~python\nx = 1\n~~~\n');
    });

    check('强制替换保留围栏附加属性', () => {
        const input = `${FENCE}js {linenos}\nx = 1\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python', true), `${FENCE}python {linenos}\nx = 1\n${FENCE}\n`);
    });

    check('纯属性写法 {.js} 不被破坏', () => {
        const input = `${FENCE}{.js}\nx = 1\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python', true), input);
    });

    check('不 trim 代码内容（保留行尾空格与空行）', () => {
        const input = `${FENCE}\nx = 1   \n\n\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), `${FENCE}python\nx = 1   \n\n\n${FENCE}\n`);
    });

    check('嵌套围栏：内层围栏作为内容保留', () => {
        const input = `${LONG_FENCE}\n${FENCE}js\nconst a = 1;\n${FENCE}\n${LONG_FENCE}\n`;
        const expected = `${LONG_FENCE}python\n${FENCE}js\nconst a = 1;\n${FENCE}\n${LONG_FENCE}\n`;
        assert.equal(injectLanguages(input, 'python', true), expected);
    });

    check('嵌套围栏：~~~ 内层的 ``` 保留', () => {
        const input = `~~~\n${FENCE}js\nx\n${FENCE}\n~~~\n`;
        assert.equal(injectLanguages(input, 'python', true), `~~~python\n${FENCE}js\nx\n${FENCE}\n~~~\n`);
    });

    check('未闭合围栏保持原样', () => {
        const input = `${FENCE}\nx = 1\n`;
        assert.equal(injectLanguages(input, 'python', true), input);
    });

    check('保留列表中的缩进围栏', () => {
        const input = `- item\n  ${FENCE}\n  x = 1\n  ${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), `- item\n  ${FENCE}python\n  x = 1\n  ${FENCE}\n`);
    });

    check('块引用中的代码块', () => {
        const input = `> ${FENCE}\n> x = 1\n> ${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), `> ${FENCE}python\n> x = 1\n> ${FENCE}\n`);
    });

    check('callout 中的代码块', () => {
        const input = `> [!note]\n> ${FENCE}\n> x = 1\n> ${FENCE}\n`;
        const expected = `> [!note]\n> ${FENCE}python\n> x = 1\n> ${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), expected);
    });

    check('块引用深度变浅时隐式结束代码块', () => {
        const input = `> ${FENCE}\nx = 1\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), `> ${FENCE}python\nx = 1\n${FENCE}\n`);
    });

    check('缩进 4 空格的代码块（展示围栏文本）不被误改', () => {
        const input = `示例：\n\n    ${FENCE}\n    x := 1\n    ${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), input);
    });

    check('列表内 4 空格缩进的围栏仍会注入', () => {
        const input = `- item\n  - sub\n    ${FENCE}\n    x = 1\n    ${FENCE}\n`;
        const expected = `- item\n  - sub\n    ${FENCE}python\n    x = 1\n    ${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), expected);
    });

    check('顶层 3 空格缩进的围栏会注入', () => {
        const input = `   ${FENCE}\nx = 1\n   ${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), `   ${FENCE}python\nx = 1\n   ${FENCE}\n`);
    });

    check('嵌套块引用中的代码块', () => {
        const input = `> > ${FENCE}\n> > x = 1\n> > ${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), `> > ${FENCE}python\n> > x = 1\n> > ${FENCE}\n`);
    });

    check('块引用 + CRLF', () => {
        const input = `> ${FENCE}\r\n> x = 1\r\n> ${FENCE}\r\n`;
        assert.equal(injectLanguages(input, 'python'), `> ${FENCE}python\r\n> x = 1\r\n> ${FENCE}\r\n`);
    });

    check('块引用内强制替换语言', () => {
        const input = `> ${FENCE}js\n> x = 1\n> ${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python', true), `> ${FENCE}python\n> x = 1\n> ${FENCE}\n`);
    });

    check('跳过 frontmatter 区域中的围栏文本', () => {
        const input = `---\nlanguage: python\nsample: |\n  ${FENCE}\n  x\n  ${FENCE}\n---\n${FENCE}\nbody\n${FENCE}\n`;
        const expected = `---\nlanguage: python\nsample: |\n  ${FENCE}\n  x\n  ${FENCE}\n---\n${FENCE}python\nbody\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), expected);
    });

    check('行首有空格时 --- 不当作 frontmatter 起始', () => {
        const input = ` ---\n${FENCE}\nx = 1\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), ` ---\n${FENCE}python\nx = 1\n${FENCE}\n`);
    });

    check('语言中的换行被折叠为空格（不写坏围栏行）', () => {
        const input = `${FENCE}\nx = 1\n${FENCE}\n`;
        const result = injectLanguages(input, 'py\nthon');
        assert.equal(result, `${FENCE}py thon\nx = 1\n${FENCE}\n`);
        assert.ok(!result.slice(0, 20).includes('\n\n'), '围栏行不应被拆成多行');
    });

    check('语言中的反引号被去除', () => {
        const input = `${FENCE}\nx = 1\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'py`thon'), `${FENCE}python\nx = 1\n${FENCE}\n`);
    });

    check('语言为空或仅空白时原样返回', () => {
        const input = `${FENCE}\nx\n${FENCE}\n`;
        assert.equal(injectLanguages(input, ''), input);
        assert.equal(injectLanguages(input, '   '), input);
        assert.equal(injectLanguages(input, '`'), input);
    });

    check('多个代码块全部处理', () => {
        const input = `${FENCE}\na\n${FENCE}\n\n${FENCE}js\nb\n${FENCE}\n\n${FENCE}\nc\n${FENCE}\n`;
        const expected = `${FENCE}python\na\n${FENCE}\n\n${FENCE}js\nb\n${FENCE}\n\n${FENCE}python\nc\n${FENCE}\n`;
        assert.equal(injectLanguages(input, 'python'), expected);
    });

    section('normalizeLanguage');

    check('折叠空白并去除反引号', () => {
        assert.equal(normalizeLanguage('  py\n  thon `x`  '), 'py thon x');
        assert.equal(normalizeLanguage('python'), 'python');
        assert.equal(normalizeLanguage(''), '');
        assert.equal(normalizeLanguage('` `'), '');
    });

    section('settings');

    check('无数据时返回默认设置', () => {
        assert.deepEqual(normalizeSettings(null), {
            customLanguageProperty: 'language',
            defaultLanguage: '',
            autoInject: true,
        });
    });

    check('迁移旧字段 defaulteLanguage', () => {
        const settings = normalizeSettings({defaulteLanguage: 'ruby'});
        assert.equal(settings.defaultLanguage, 'ruby');
    });

    check('新字段优先于旧字段', () => {
        const settings = normalizeSettings({defaultLanguage: 'python', defaulteLanguage: 'ruby'});
        assert.equal(settings.defaultLanguage, 'python');
    });

    check('非法/空白属性名回退到默认值', () => {
        assert.equal(normalizeSettings({customLanguageProperty: '   '}).customLanguageProperty, 'language');
        assert.equal(normalizeSettings({customLanguageProperty: 42}).customLanguageProperty, 'language');
        assert.equal(normalizeSettings({customLanguageProperty: ' lang '}).customLanguageProperty, 'lang');
    });

    check('autoInject 仅接受布尔值', () => {
        assert.equal(normalizeSettings({}).autoInject, true);
        assert.equal(normalizeSettings({autoInject: false}).autoInject, false);
        assert.equal(normalizeSettings({autoInject: 'no'}).autoInject, true);
    });

    check('默认语言同样会被规范化', () => {
        assert.equal(normalizeSettings({defaultLanguage: ' py\nthon `x` '}).defaultLanguage, 'py thon x');
    });

    check('settingsNeedSave：首次安装/旧字段/非法值需要写回', () => {
        assert.equal(settingsNeedSave(null), true);
        assert.equal(settingsNeedSave({defaulteLanguage: 'ruby'}), true);
        assert.equal(settingsNeedSave({isReplace: false}), true);
        assert.equal(settingsNeedSave({customLanguageProperty: ' language '}), true);
        assert.equal(settingsNeedSave({autoInject: 'yes'}), true);
    });

    check('settingsNeedSave：已规范化数据不重复写入', () => {
        assert.equal(settingsNeedSave({
            customLanguageProperty: 'language',
            defaultLanguage: 'python',
            autoInject: true,
        }), false);
    });

    console.log(`\n${passed} 通过，${failures.length} 失败`);
    if (failures.length > 0) process.exitCode = 1;
} finally {
    await rm(tempDir, {recursive: true, force: true});
}
