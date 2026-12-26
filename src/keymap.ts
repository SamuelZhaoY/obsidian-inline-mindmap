import { indentLess, indentMore } from "@codemirror/commands";
import { indentUnit } from "@codemirror/language";
import { Prec, type EditorState, type Extension, type StateCommand } from "@codemirror/state";
import { keymap, type EditorView } from "@codemirror/view";
import { continueBullet, enclosingFenceLanguage } from "./outline";

/** Language tag of the fenced code blocks this plugin renders. */
export const MINDMAP_LANGUAGE = "mindmap";

function inMindmapBlock(state: EditorState, pos: number): boolean {
	const line = state.doc.lineAt(pos);
	return enclosingFenceLanguage((n) => state.doc.line(n).text, line.number) === MINDMAP_LANGUAGE;
}

/** Enter continues the list, the way it does outside code blocks. */
function continueList(view: EditorView): boolean {
	if (view.composing) return false; // Enter is confirming IME input
	const { state } = view;
	const range = state.selection.main;
	if (state.selection.ranges.length !== 1 || !range.empty) return false;
	if (!inMindmapBlock(state, range.head)) return false;

	const line = state.doc.lineAt(range.head);
	const edit = continueBullet(line.text, range.head - line.from, state.facet(indentUnit));
	if (!edit) return false;

	view.dispatch({
		changes: { from: line.from + edit.from, to: line.from + edit.to, insert: edit.insert },
		selection: { anchor: line.from + edit.from + edit.insert.length },
		scrollIntoView: true,
		userEvent: "input",
	});
	return true;
}

/** Tab and Shift-Tab move whole lines in and out, whatever the cursor column. */
function indentWith(command: StateCommand): (view: EditorView) => boolean {
	return (view) => {
		if (view.composing) return false;
		const { state } = view;
		const inside = state.selection.ranges.every(
			(range) => inMindmapBlock(state, range.from) && inMindmapBlock(state, range.to),
		);
		return inside && command(view);
	};
}

/**
 * List-editing keys for the source of a mindmap block. Each handler returns
 * false outside such a block, so every other context keeps its normal keys.
 */
export const mindmapKeymap: Extension = Prec.highest(
	keymap.of([
		{ key: "Enter", run: continueList },
		{ key: "Tab", run: indentWith(indentMore) },
		{ key: "Shift-Tab", run: indentWith(indentLess) },
	]),
);
