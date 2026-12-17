// build.mjs
/* global console */
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, rmSync } from 'fs';

// 清理旧的构建产物，保证输出只来自当前源码
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });

await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  outfile: 'dist/main.js',
  platform: 'browser',
  target: 'es2018',
  external: ['obsidian', 'electron', '@codemirror/*', '@lezer/*'],
  format: 'cjs',
  minify: false,
  sourcemap: false,
  treeShaking: true,
  legalComments: 'none',
});

// 复制 manifest.json；versions.json 由 GitHub 工作流从仓库根目录直接上传
copyFileSync('manifest.json', 'dist/manifest.json');

console.log('✅ 构建完成');
