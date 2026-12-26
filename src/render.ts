import type { MindNode } from "./outline";

export interface MindmapRenderOptions {
	/** Fills an element with the rendered inline Markdown of a topic or of its note. */
	renderText: (text: string, el: HTMLElement) => void;
	/** Shown when the block has no topics. */
	emptyText: string;
}

/** Deepest `imm-depth-N` class in styles.css (one per heading level); deeper topics share it. */
const MAX_DEPTH_CLASS = 5;

interface Link {
	from: HTMLElement;
	to: HTMLElement;
	path: SVGPathElement;
}

/**
 * Draws a left-to-right tree. Topic positions come from CSS flexbox, so the
 * browser does the layout and text of any size just works; only the curved
 * connectors are computed here, from the laid-out topic boxes.
 */
export class MindmapRenderer {
	private readonly canvasEl: HTMLElement;
	private readonly edgesEl: SVGSVGElement;
	private readonly links: Link[] = [];
	private readonly observer: ResizeObserver;
	private readonly options: MindmapRenderOptions;

	constructor(containerEl: HTMLElement, roots: MindNode[], options: MindmapRenderOptions) {
		this.options = options;
		containerEl.addClass("inline-mindmap");
		this.canvasEl = containerEl.createDiv({ cls: "imm-canvas" });
		this.edgesEl = this.canvasEl.createSvg("svg", { cls: "imm-edges" });

		if (roots.length === 0) {
			this.canvasEl.createDiv({ cls: "imm-empty", text: options.emptyText });
		}
		for (const root of roots) {
			this.buildNode(root, this.canvasEl, 0, null);
		}

		// Fires once the block is attached and laid out, and again whenever the
		// layout changes (async text rendering, fonts, theme, pane width).
		this.observer = new ResizeObserver(() => this.drawEdges());
		this.observer.observe(this.canvasEl);
	}

	destroy(): void {
		this.observer.disconnect();
	}

	private buildNode(node: MindNode, parentEl: HTMLElement, depth: number, parentTopic: HTMLElement | null): void {
		// The depth class picks the colour of the level, for the topic and for the connector leading to it.
		const depthClass = `imm-depth-${Math.min(depth, MAX_DEPTH_CLASS)}`;
		const nodeEl = parentEl.createDiv({ cls: ["imm-node", depthClass] });

		// The note sits inside the topic box, under the label, so connectors
		// and click-to-edit treat the two as one topic.
		const topicEl = nodeEl.createDiv({ cls: "imm-topic" });
		topicEl.dataset.line = String(node.line);
		const labelEl = topicEl.createDiv({ cls: "imm-label" });
		if (node.text !== "") this.options.renderText(node.text, labelEl);
		if (node.note !== "") this.options.renderText(node.note, topicEl.createDiv({ cls: "imm-note" }));

		if (parentTopic) {
			// createSvg adds classes through classList, which rejects a space-separated string.
			const path = this.edgesEl.createSvg("path", { cls: ["imm-edge", depthClass] });
			this.links.push({ from: parentTopic, to: topicEl, path });
		}

		if (node.children.length === 0) return;
		const childrenEl = nodeEl.createDiv({ cls: "imm-children" });
		for (const child of node.children) {
			this.buildNode(child, childrenEl, depth + 1, topicEl);
		}
	}

	/** Recomputes every connector from the current topic boxes. */
	private drawEdges(): void {
		if (this.canvasEl.offsetWidth === 0) return; // detached or hidden

		for (const link of this.links) {
			// offset* are relative to the canvas (the only positioned ancestor)
			// and ignore CSS transforms, so this also holds inside zoomed views.
			const x1 = link.from.offsetLeft + link.from.offsetWidth;
			const y1 = link.from.offsetTop + link.from.offsetHeight / 2;
			const x2 = link.to.offsetLeft;
			const y2 = link.to.offsetTop + link.to.offsetHeight / 2;
			const mid = (x1 + x2) / 2;
			link.path.setAttribute("d", `M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`);
		}
	}
}
