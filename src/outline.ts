// Pure text logic: parsing an indented list into a tree, and the edits behind
// the list-editing keys. No Obsidian or CodeMirror imports, so it runs in plain
// Node for tests.

/** One topic of the mind map. */
export interface MindNode {
	text: string;
	/** Text after ` //` on the line; "" when the topic has no note. */
	note: string;
	/** Zero-based line index inside the code block source. */
	line: number;
	children: MindNode[];
}

const TAB_WIDTH = 4;
const BULLET_PREFIX = /^[-*+](?:[ \t]+|$)/;

/** Visual width of the leading whitespace, with tabs advancing to the next tab stop. */
export function indentWidth(line: string): number {
	let width = 0;
	for (const ch of line) {
		if (ch === " ") width += 1;
		else if (ch === "\t") width += TAB_WIDTH - (width % TAB_WIDTH);
		else break;
	}
	return width;
}

/**
 * Parses an indented list into a forest. Bullets (`-`, `*`, `+`) are optional;
 * nesting comes from indentation alone, so any consistent indent unit works and
 * a common leading indent (a block nested in a list) is ignored.
 */
export function parseOutline(source: string): MindNode[] {
	const roots: MindNode[] = [];
	const open: { indent: number; node: MindNode }[] = [];

	source.split(/\r?\n/).forEach((raw, line) => {
		const trimmed = raw.trim();
		if (trimmed === "") return;

		const indent = indentWidth(raw);
		const { text, note } = splitNote(trimmed.replace(BULLET_PREFIX, "").trim());
		const node: MindNode = { text, note, line, children: [] };

		while (open.length > 0 && open[open.length - 1].indent >= indent) open.pop();
		const parent = open[open.length - 1];
		(parent ? parent.node.children : roots).push(node);
		open.push({ indent, node });
	});

	return roots;
}

const NOTE_MARKERS = ["//", "\uFF0F\uFF0F"]; // the second is the full-width form a CJK input method types

/**
 * Splits `topic // note`. The marker counts only at the start of the text or
 * after whitespace, and outside inline code, so `https://…` and `` `a // b` ``
 * stay part of the topic.
 */
export function splitNote(text: string): { text: string; note: string } {
	let i = 0;
	while (i < text.length) {
		if (text[i] === "`") {
			// Skip a code span: it ends at the next run of as many backticks.
			let run = 1;
			while (text[i + run] === "`") run++;
			const close = closingBackticks(text, i + run, run);
			i = close === -1 ? i + run : close + run;
			continue;
		}
		if (i === 0 || /\s/.test(text[i - 1])) {
			const marker = NOTE_MARKERS.find((m) => text.startsWith(m, i));
			if (marker) return { text: text.slice(0, i).trimEnd(), note: text.slice(i + marker.length).trim() };
		}
		i++;
	}
	return { text, note: "" };
}

/** Index of the first run of exactly `length` backticks at or after `from`, or -1. */
function closingBackticks(text: string, from: number, length: number): number {
	let i = from;
	while (i < text.length) {
		if (text[i] !== "`") {
			i++;
			continue;
		}
		let run = 1;
		while (text[i + run] === "`") run++;
		if (run === length) return i;
		i += run;
	}
	return -1;
}

const FENCE_LINE = /^\s*(?:>\s*)*(`{3,}|~{3,})\s*([^\s`]*)/;

/**
 * Language of the fenced block that contains a line, judged by the nearest
 * fence above it. Returns "" when that fence has no language (a closing fence
 * or a plain block) and null when there is no fence above or the line is
 * itself a fence.
 *
 * @param lineAt Text of a 1-based line number.
 */
export function enclosingFenceLanguage(lineAt: (lineNumber: number) => string, lineNumber: number): string | null {
	if (FENCE_LINE.test(lineAt(lineNumber))) return null;
	for (let n = lineNumber - 1; n >= 1; n--) {
		const match = FENCE_LINE.exec(lineAt(n));
		if (match) return match[2].toLowerCase();
	}
	return null;
}

/** Replacement of `[from, to)` within one line; the cursor ends up after `insert`. */
export interface LineEdit {
	from: number;
	to: number;
	insert: string;
}

const BULLET_LINE = /^([ \t]*)([-*+])([ \t]+)(.*)$/;

/**
 * The edit for pressing Enter at column `col` of a bullet line:
 * - on a bullet with text, start a sibling bullet (splitting the text at the cursor);
 * - on an empty nested bullet, move it out one level;
 * - on an empty top-level bullet, clear the line.
 * Returns null when the line is not a bullet, so the default Enter applies.
 */
export function continueBullet(text: string, col: number, indentUnit: string): LineEdit | null {
	const match = BULLET_LINE.exec(text);
	if (!match) return null;

	const [, indent, bullet, gap, rest] = match;
	const contentStart = indent.length + bullet.length + gap.length;
	if (col < contentStart) return null;

	if (rest.trim() === "") {
		if (indent === "") return { from: 0, to: text.length, insert: "" };
		return { from: 0, to: text.length, insert: `${removeOneIndent(indent, indentUnit)}${bullet} ` };
	}

	const before = text.slice(contentStart, col);
	const after = text.slice(col);
	return {
		from: contentStart + before.trimEnd().length,
		to: col + (after.length - after.trimStart().length),
		insert: `\n${indent}${bullet} `,
	};
}

function removeOneIndent(indent: string, indentUnit: string): string {
	if (indentUnit !== "" && indent.endsWith(indentUnit)) return indent.slice(0, -indentUnit.length);
	if (indent.endsWith("\t")) return indent.slice(0, -1);
	const spaces = indentUnit === "\t" || indentUnit === "" ? TAB_WIDTH : indentUnit.length;
	return indent.slice(0, Math.max(0, indent.length - spaces));
}
