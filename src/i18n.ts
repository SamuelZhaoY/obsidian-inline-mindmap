import { getLanguage } from "obsidian";

const en = {
	insertCommand: "Insert mindmap",
	centralTopic: "Central topic",
	branch: "Branch",
	empty: "Empty mindmap. Add an indented list to this block.",
	languageTaken: "Inline Mindmap: another plugin already renders mindmap code blocks.",
};

const zh: typeof en = {
	insertCommand: "插入思维导图",
	centralTopic: "中心主题",
	branch: "分支",
	empty: "空的思维导图，请在此代码块中写入缩进列表。",
	languageTaken: "Inline Mindmap：已有其他插件在渲染 mindmap 代码块。",
};

/** UI strings in the language Obsidian is set to. */
export function strings(): typeof en {
	return getLanguage().startsWith("zh") ? zh : en;
}
