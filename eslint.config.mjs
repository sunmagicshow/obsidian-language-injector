import {defineConfig} from "eslint/config";
import obsidianmd from "eslint-plugin-obsidianmd";

export default defineConfig([
    {
        ignores: ["dist/**", "node_modules/**", "release/**"],
    },
    // 继承 obsidianmd 插件的推荐规则（已包含 typescript-eslint 与类型检查配置）
    ...obsidianmd.configs.recommended,
    {
        files: ["**/*.ts"],
        languageOptions: {
            parserOptions: {project: "./tsconfig.json"},
        },
        rules: {
            "@typescript-eslint/no-explicit-any": "error",
            "@typescript-eslint/no-unsafe-assignment": "error",
            "@typescript-eslint/no-unsafe-call": "error",
            "@typescript-eslint/no-unsafe-member-access": "error",
            "@typescript-eslint/no-unsafe-return": "error",
            "@typescript-eslint/no-unsafe-argument": "error",
        },
    },
    {
        files: ["build.mjs"],
        rules: {
            "obsidianmd/no-nodejs-modules": "off",
        },
    },
    {
        files: ["scripts/test.mjs"],
        rules: {
            "no-unsanitized/method": "off",
        },
    },
]);
