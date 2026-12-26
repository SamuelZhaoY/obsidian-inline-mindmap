import { indentUnit } from "@codemirror/language";
import type { EditorView } from "@codemirror/view";
import {
	MarkdownRenderChild,
	MarkdownRenderer,
	MarkdownView,
	Notice,
	Platform,
	Plugin,
	type Editor,
	type MarkdownPostProcessorContext,
} from "obsidian";
import { strings } from "./i18n";
import { MINDMAP_LANGUAGE, mindmapKeymap } from "./keymap";
import { parseOutline, type MindNode } from "./outline";
import { MindmapRenderer } from "./render";

export default class InlineMindmapPlugin extends Plugin {
	onload(): void {
		try {
			this.registerMarkdownCodeBlockProcessor(MINDMAP_LANGUAGE, (source, el, ctx) => {
				ctx.addChild(new MindmapBlock(this, source, el, ctx));
			});
		} catch (error) {
			// Obsidian allows one processor per language.
			console.error(error);
			new Notice(strings().languageTaken);
		}

		this.registerEditorExtension(mindmapKeymap);

		this.addCommand({
			id: "insert",
			name: strings().insertCommand,
			editorCallback: (editor) => this.insertMindmap(editor),
		});
	}

	/** Inserts a starter block and selects its root text, ready to be typed over. */
	private insertMindmap(editor: Editor): void {
		const text = strings();
		const unit = indentUnitOf(editor);
		const block = [
			"```" + MINDMAP_LANGUAGE,
			`- ${text.centralTopic}`,
			`${unit}- ${text.branch} 1`,
			`${unit}- ${text.branch} 2`,
			"```",
		].join("\n");

		const cursor = editor.getCursor();
		const current = editor.getLine(cursor.line);
		const lineEnd = { line: cursor.line, ch: current.length };
		let fenceLine: number;
		if (current.trim() === "") {
			editor.replaceRange(block, { line: cursor.line, ch: 0 }, lineEnd);
			fenceLine = cursor.line;
		} else {
			editor.replaceRange("\n" + block, lineEnd);
			fenceLine = cursor.line + 1;
		}

		const rootLine = fenceLine + 1;
		editor.setSelection({ line: rootLine, ch: 2 }, { line: rootLine, ch: 2 + text.centralTopic.length });
	}
}

/** The editor's configured indentation (a tab or some spaces). */
function indentUnitOf(editor: Editor): string {
	// `cm` is the underlying CodeMirror view; Obsidian documents it but leaves it untyped.
	const view = (editor as Editor & { cm?: EditorView }).cm;
	return view?.state.facet(indentUnit) ?? "\t";
}

/** Characters that can start Markdown inline syntax; text without them is set as plain text. */
const MARKDOWN_HINT = /[*_`[\]$=~#<>!\\&:|^]/;
/** Line starts that Markdown would turn into a block (heading, quote, list, fence, table, rule). */
const BLOCK_START = /^(?:#{1,6}\s|>|\d+[.)]\s|[-*+]\s|`{3}|~{3}|\||[-=*_]{3})/;
const ZERO_WIDTH_SPACE = "​";

/** One rendered mindmap code block. */
class MindmapBlock extends MarkdownRenderChild {
	private readonly plugin: InlineMindmapPlugin;
	private readonly source: string;
	private readonly ctx: MarkdownPostProcessorContext;
	private roots: MindNode[] = [];
	private renderer: MindmapRenderer | null = null;

	constructor(plugin: InlineMindmapPlugin, source: string, containerEl: HTMLElement, ctx: MarkdownPostProcessorContext) {
		super(containerEl);
		this.plugin = plugin;
		this.source = source;
		this.ctx = ctx;
	}

	onload(): void {
		this.roots = parseOutline(this.source);
		this.renderer = new MindmapRenderer(this.containerEl, this.roots, {
			emptyText: strings().empty,
			renderText: (text, el) => this.renderText(text, el),
		});

		// Phones and tablets only display the map.
		if (!Platform.isMobile) {
			this.registerDomEvent(this.containerEl, "click", (evt) => this.editSource(evt));
		}
	}

	onunload(): void {
		this.renderer?.destroy();
	}

	private renderText(text: string, el: HTMLElement): void {
		if (!MARKDOWN_HINT.test(text)) {
			el.setText(text);
			return;
		}
		// Topics are inline content. A leading zero-width space stops Markdown
		// from reading the text as a block; it is removed again after rendering.
		const markdown = BLOCK_START.test(text) ? ZERO_WIDTH_SPACE + text : text;
		void MarkdownRenderer.render(this.plugin.app, markdown, el, this.ctx.sourcePath, this).then(() => {
			unwrapParagraph(el);
		});
	}

	/**
	 * Live Preview shows the source of a block while the cursor is inside it,
	 * and the rendered map otherwise. So "click to edit" is just moving the
	 * cursor to the line of the clicked topic.
	 */
	private editSource(evt: MouseEvent): void {
		if (evt.defaultPrevented || evt.button !== 0) return;
		const target = evt.target as Element | null;
		if (target?.closest("a, button, input, .tag, .internal-embed")) return; // links keep working
		if (hasSelectionInside(this.containerEl)) return; // the user is selecting text

		const view = this.findView();
		if (!view || view.getMode() !== "source") return; // reading view is display only
		const section = this.ctx.getSectionInfo(this.containerEl);
		if (!section) return; // embedded somewhere without a source position

		const firstLine = section.lineStart + 1;
		const lastLine = section.lineEnd - 1;
		let line = section.lineStart; // empty block: land on the opening fence
		if (lastLine >= firstLine) {
			const topic = target?.closest<HTMLElement>(".imm-topic");
			const offset = topic ? Number(topic.dataset.line) : (this.roots[0]?.line ?? 0);
			line = Math.min(Math.max(firstLine + (Number.isFinite(offset) ? offset : 0), firstLine), lastLine);
		}

		const editor = view.editor;
		editor.setCursor({ line, ch: editor.getLine(line).length });
		editor.focus();
		evt.preventDefault();
	}

	private findView(): MarkdownView | null {
		for (const leaf of this.plugin.app.workspace.getLeavesOfType("markdown")) {
			const view = leaf.view;
			if (view instanceof MarkdownView && view.containerEl.contains(this.containerEl)) return view;
		}
		return null;
	}
}

/** Moves the content of a lone `<p>` up into `el` and drops the helper zero-width space. */
function unwrapParagraph(el: HTMLElement): void {
	const only = el.children.length === 1 ? el.firstElementChild : null;
	if (only?.tagName === "P") only.replaceWith(...Array.from(only.childNodes));

	const first = el.firstChild;
	if (first?.nodeType === Node.TEXT_NODE && first.nodeValue?.startsWith(ZERO_WIDTH_SPACE)) {
		first.nodeValue = first.nodeValue.slice(ZERO_WIDTH_SPACE.length);
	}
}

function hasSelectionInside(el: HTMLElement): boolean {
	const selection = el.win.getSelection();
	return !!selection && !selection.isCollapsed && el.contains(selection.anchorNode);
}
