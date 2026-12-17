# Language Injector for Obsidian

Language Injector is an Obsidian plugin that keeps Markdown code blocks in sync with a note-level language property stored in the frontmatter. Add `language: python` to a note and every code block without a language is filled in with `python`; a command can also replace the language of all code blocks in the current document.

## Features

- Auto-fills code blocks that have no language using the frontmatter property (default: `language`), whenever a Markdown file is saved.
- Supports ` ``` ` and `~~~` fences, indented fences inside lists, and code blocks inside blockquotes and callouts.
- Handles empty code blocks and nested fences correctly.
- Preserves line endings (LF / CRLF), trailing whitespace inside code, and fence attributes (for example `python {linenos}` when force replacing).
- Skips frontmatter and unclosed fences, so files are never corrupted.
- Settings for the property name, the default language and an auto-injection toggle.
- UI available in Chinese and English.

## Usage

1. Add frontmatter to a Markdown note:

   ```yaml
   ---
   language: python
   ---
   ```

2. Add code blocks without a language, for example:

   ````markdown
   ```
   print("hello")
   ```
   ````

3. Save the note (or switch to another file). With auto-injection enabled, the block becomes ` ```python `.

4. To force every code block in the current note to the frontmatter language, run the command **Replace all code block languages in this document** from the command palette, or bind a hotkey to it in **Settings → Hotkeys**.

5. To add the language property to the active note, run the command **Insert language property**. The value written comes from the **Default Language** setting.

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| Property Name | `language` | Frontmatter property that stores the language. |
| Default Language | *(empty)* | Language written by the **Insert language property** command, e.g. `python`. |
| Auto Inject | on | Automatically fill empty code block languages when a Markdown file is saved. |

## Commands

| Command | Description |
| --- | --- |
| Insert language property | Adds the configured property to the active note's frontmatter. |
| Replace all code block languages in this document | Replaces the language of every code block in the active note with the frontmatter language. |

## Installation

This plugin is not yet published in the community plugin directory. To install manually, download `main.js`, `manifest.json` and `versions.json` from the latest GitHub release and place them in `<vault>/.obsidian/plugins/language-injector/`, then enable **Language Injector** in **Settings → Community plugins**.

## Development

Requires Node.js and pnpm.

```bash
pnpm install
pnpm run lint       # ESLint (including eslint-plugin-obsidianmd)
pnpm run typecheck  # tsc --noEmit
pnpm test           # unit tests for the pure code-block logic
pnpm run build      # outputs dist/main.js and dist/manifest.json
pnpm run verify     # lint + typecheck + test + build
```

Releases are built and attested in GitHub Actions when a tag matching the version in `manifest.json` is pushed. The release workflow generates `versions.json` from `manifest.json` and uploads it together with `main.js` and `manifest.json`.

## License

[MIT](./LICENSE)
