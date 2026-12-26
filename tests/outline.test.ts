import assert from "node:assert/strict";
import { test } from "node:test";
import { continueBullet, enclosingFenceLanguage, indentWidth, parseOutline, splitNote, type MindNode } from "../src/outline.ts";

/** Compact shape for assertions: "text" or ["text", [children...]]. */
type Shape = string | [string, Shape[]];
function shape(nodes: MindNode[]): Shape[] {
	return nodes.map((n) => (n.children.length ? [n.text, shape(n.children)] : n.text));
}

test("parses a nested bullet list", () => {
	const roots = parseOutline(["- Root", "  - A", "    - A1", "    - A2", "  - B"].join("\n"));
	assert.deepEqual(shape(roots), [["Root", [["A", ["A1", "A2"]], "B"]]]);
});

test("records the source line of every node, skipping blank lines", () => {
	const roots = parseOutline(["- Root", "", "  - A", "", "  - B"].join("\n"));
	assert.equal(roots[0].line, 0);
	assert.deepEqual(roots[0].children.map((n) => n.line), [2, 4]);
});

test("accepts tabs, mixed bullets and lines without bullets", () => {
	const roots = parseOutline(["Root", "\t* A", "\t\t+ A1", "\tB"].join("\n"));
	assert.deepEqual(shape(roots), [["Root", [["A", ["A1"]], "B"]]]);
});

test("mixes tab and space indentation by visual width", () => {
	const roots = parseOutline(["- Root", "  - A", "\t- A1", "  - B"].join("\n"));
	assert.deepEqual(shape(roots), [["Root", [["A", ["A1"]], "B"]]]);
});

test("ignores a common leading indent", () => {
	const roots = parseOutline(["    - Root", "      - A"].join("\n"));
	assert.deepEqual(shape(roots), [["Root", ["A"]]]);
});

test("keeps several top-level items as separate roots", () => {
	assert.deepEqual(shape(parseOutline("- One\n- Two\n  - Two A")), ["One", ["Two", ["Two A"]]]);
});

test("strips only one bullet and keeps other markers as text", () => {
	const roots = parseOutline("- - dash\n- 1. numbered\n- [ ] task\n-");
	assert.deepEqual(shape(roots), ["- dash", "1. numbered", "[ ] task", ""]);
});

test("splits a note off a topic at ` //`", () => {
	const [root] = parseOutline("- Root // why it matters\n  - A\n  - B //short");
	assert.deepEqual([root.text, root.note], ["Root", "why it matters"]);
	assert.deepEqual(root.children.map((n) => [n.text, n.note]), [["A", ""], ["B", "short"]]);
});

test("splitNote needs whitespace before the marker", () => {
	assert.deepEqual(splitNote("see https://example.com/a"), { text: "see https://example.com/a", note: "" });
	assert.deepEqual(splitNote("a//b"), { text: "a//b", note: "" });
	assert.deepEqual(splitNote("a \\// b"), { text: "a \\// b", note: "" });
});

test("splitNote ignores markers inside inline code", () => {
	assert.deepEqual(splitNote("`a // b` c"), { text: "`a // b` c", note: "" });
	assert.deepEqual(splitNote("``a ` // b`` c // real"), { text: "``a ` // b`` c", note: "real" });
	assert.deepEqual(splitNote("`x` // note"), { text: "`x`", note: "note" });
	assert.deepEqual(splitNote("unclosed ` tick // note"), { text: "unclosed ` tick", note: "note" });
});

test("splitNote splits at the first marker and accepts the full-width form", () => {
	assert.deepEqual(splitNote("a // b // c"), { text: "a", note: "b // c" });
	assert.deepEqual(splitNote("读写锁 ／／ 读多写少时用"), { text: "读写锁", note: "读多写少时用" });
	assert.deepEqual(splitNote("// only a note"), { text: "", note: "only a note" });
	assert.deepEqual(splitNote("a //"), { text: "a", note: "" });
});

test("returns no roots for empty input", () => {
	assert.deepEqual(parseOutline(""), []);
	assert.deepEqual(parseOutline("\n  \n"), []);
});

test("indentWidth advances tabs to the next tab stop", () => {
	assert.equal(indentWidth("  x"), 2);
	assert.equal(indentWidth("\tx"), 4);
	assert.equal(indentWidth("  \tx"), 4);
	assert.equal(indentWidth("\t  x"), 6);
});

function languageAt(lines: string[], lineNumber: number): string | null {
	return enclosingFenceLanguage((n) => lines[n - 1], lineNumber);
}

test("finds the language of the enclosing fence", () => {
	const lines = ["intro", "```mindmap", "- Root", "  - A", "```", "after", "```js", "code", "```"];
	assert.equal(languageAt(lines, 3), "mindmap");
	assert.equal(languageAt(lines, 4), "mindmap");
	assert.equal(languageAt(lines, 1), null, "no fence above");
	assert.equal(languageAt(lines, 2), null, "the fence line itself");
	assert.equal(languageAt(lines, 6), "", "after a closing fence");
	assert.equal(languageAt(lines, 8), "js");
});

test("recognises tilde fences, upper case and quoted fences", () => {
	assert.equal(languageAt(["~~~Mindmap", "- a"], 2), "mindmap");
	assert.equal(languageAt(["> ```mindmap", "> - a"], 2), "mindmap");
	assert.equal(languageAt(["```mindmap-extra", "- a"], 2), "mindmap-extra");
});

test("Enter on a bullet with text starts a sibling", () => {
	assert.deepEqual(continueBullet("  - Topic", 9, "  "), { from: 9, to: 9, insert: "\n  - " });
	assert.deepEqual(continueBullet("\t* Topic", 8, "\t"), { from: 8, to: 8, insert: "\n\t* " });
});

test("Enter inside the text splits it without stray spaces", () => {
	// "- Hello world" with the cursor before "world"
	assert.deepEqual(continueBullet("- Hello world", 8, "  "), { from: 7, to: 8, insert: "\n- " });
	// cursor right after "Hello"
	assert.deepEqual(continueBullet("- Hello world", 7, "  "), { from: 7, to: 8, insert: "\n- " });
});

test("Enter on an empty nested bullet moves it out one level", () => {
	assert.deepEqual(continueBullet("    - ", 6, "  "), { from: 0, to: 6, insert: "  - " });
	assert.deepEqual(continueBullet("\t\t- ", 4, "\t"), { from: 0, to: 4, insert: "\t- " });
	assert.deepEqual(continueBullet("  - ", 4, "\t"), { from: 0, to: 4, insert: "- " });
});

test("Enter on an empty top-level bullet clears the line", () => {
	assert.deepEqual(continueBullet("- ", 2, "  "), { from: 0, to: 2, insert: "" });
});

test("Enter falls through when the line is not a bullet or the cursor is before the text", () => {
	assert.equal(continueBullet("plain text", 5, "  "), null);
	assert.equal(continueBullet("  - Topic", 1, "  "), null);
	assert.equal(continueBullet("-", 1, "  "), null);
});
