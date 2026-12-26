<h1 align="center">
  <img src="docs/banner.webp" width="880" alt="Inline Mindmap. Write a list, get a mind map. It lives in your note as plain text.">
</h1>

<p align="center">
  <a href="https://github.com/SamuelZhaoY/obsidian-inline-mindmap/releases/latest"><img src="https://img.shields.io/github/v/release/SamuelZhaoY/obsidian-inline-mindmap?label=release&labelColor=25254b&color=f4606c" alt="Latest release"></a>
  <a href="https://community.obsidian.md/plugins/inline-mindmap"><img src="https://img.shields.io/badge/Obsidian-1.8.7%2B-a9c3f2?labelColor=25254b" alt="Needs Obsidian 1.8.7 or newer"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/SamuelZhaoY/obsidian-inline-mindmap?labelColor=25254b&color=a9c3f2" alt="MIT license"></a>
</p>

An [Obsidian](https://obsidian.md) plugin that draws a mind map inside a note, from an indented list in a `mindmap` code block.

- The map lives in the note as plain text, so it syncs, diffs and searches like the rest of the note.
- Click the map to edit its list. Move the cursor away and the map is back.
- Colours, fonts and corner radii come from the active theme.

![A mind map drawn from an indented list](docs/demo.jpg)

## Usage

Write an indented list in a `mindmap` code block. This is the source of the map above:

````markdown
```mindmap
- Product launch // ship by the end of March
  - Research // what we need to learn first
    - User interviews // 8 done, 4 to go
    - Competitor review
  - Build
    - **MVP** scope
      - Sign-in
      - Editor
        - Autosave
          - Conflict handling
    - Beta test `v0.9`
  - Launch
    - Landing page
    - Announcement
```
````

- Each line is a topic. Its indentation decides its parent.
- The bullet (`-`, `*` or `+`) is optional.
- A block can hold several top-level topics. Each one becomes its own map.
- Topics can use inline Markdown: bold, italics, code, links, tags.
- Text after ` //` is a note, shown under the topic. See [Notes](#notes).

The command **Insert mindmap** adds a starter block at the cursor.

### Notes

Write ` //` after a topic to give it a note. The note shows under the topic, smaller and muted:

````markdown
```mindmap
- Primitives
  - Read-write lock // when reads far outnumber writes
```
````

- The `//` needs a space before it, so the `//` of a URL stays part of the topic.
- A `//` inside inline code is left alone.
- To keep a ` //` in the topic itself, write `\//`.
- The full-width `／／` that a Chinese or Japanese input method types works too.
- Notes can use inline Markdown, like topics.

### Editing

In Live Preview on desktop:

| Action | Result |
| --- | --- |
| Click a topic | The block turns into its list, with the cursor on that topic's line |
| Move the cursor out of the block | The list turns back into the map |
| `Enter` | Starts a new topic at the same level |
| `Enter` on an empty topic | Moves the topic one level out |
| `Tab` / `Shift-Tab` | Moves the topic one level in / out |

Links and tags inside a topic keep working: clicking one follows it.

Reading view and mobile show the map and do not edit it. To change a map on mobile, edit the code block as text.

## Theming

Every level of the map has one colour, taken from the theme's heading colours: the root uses the colour of `h1`, its children the colour of `h2`, and so on. Where a theme does not colour a heading, the level uses the text colour (the first two levels) or a colour of the theme's palette.

To choose your own colours, set these variables in a [CSS snippet](https://help.obsidian.md/snippets):

```css
.inline-mindmap {
	--imm-level-0: var(--color-purple); /* root */
	--imm-level-1: var(--color-blue);
	--imm-level-2: var(--color-cyan);
	--imm-level-3: var(--color-green);
	--imm-level-4: var(--color-yellow);
	--imm-level-5: var(--text-muted);   /* this level and deeper */
	--imm-line-width: 1.5px;            /* connectors */
}
```

## Installation

Open the plugin's page in the [community directory](https://community.obsidian.md/plugins/inline-mindmap) and press **Add to Obsidian**.

To install it by hand instead:

1. Build it (see below), or download `main.js`, `manifest.json` and `styles.css` from a [release](https://github.com/SamuelZhaoY/obsidian-inline-mindmap/releases).
2. Copy the three files to `<vault>/.obsidian/plugins/inline-mindmap/`.
3. Turn on **Inline Mindmap** in *Settings → Community plugins*.

Obsidian lets one plugin handle a code block language. If another plugin already handles `mindmap` blocks, Inline Mindmap shows a notice and leaves those blocks alone. Turn the other plugin off to use it.

## Development

Requires Node.js 22.18 or newer (the tests run TypeScript files directly).

```bash
npm install
npm test          # unit tests for the list parser, notes and the Enter key logic
npm run lint      # ESLint with the rules of the Obsidian community directory
npm run dev       # rebuild main.js on every change
npm run build     # type-check and build main.js for release
```

To build and copy the plugin into a vault, put the vault's path in a file named `.vault-path` (git-ignored) or in the `OBSIDIAN_VAULT` environment variable, then run:

```bash
npm run deploy
```

Turn the plugin off and on in Obsidian to load the new build.

| Path | Contents |
| --- | --- |
| `src/outline.ts` | Parses the list into a tree, splits off notes; Enter key logic. No Obsidian imports |
| `src/render.ts` | Builds the map's DOM and draws the connectors |
| `src/keymap.ts` | Enter, Tab and Shift-Tab inside `mindmap` blocks |
| `src/main.ts` | Plugin entry: code block processor, click to edit, command |
| `styles.css` | Layout and theme variables |
| `docs/design/` | Sources of the README pictures; `render.sh` rebuilds them |

## License

[MIT](LICENSE)

<p align="center">
  <img src="docs/mascot.webp" width="230" alt="The plugin's mascot: a shark girl with blue hair and a fishbone hairpin, in a navy hoodie with shark teeth along the hood, holding a lollipop">
</p>

<p align="center"><sub>The shark keeps the branches in line. The fishbone in her hair is the logo.</sub></p>
