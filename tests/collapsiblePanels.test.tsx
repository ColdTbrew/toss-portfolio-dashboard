// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
	AnalyticsPanel,
	CollapsiblePanels,
} from "../src/components/AnalyticsPanel";
import { LazyOnView } from "../src/components/LazyOnView";

let container: HTMLDivElement;
let root: Root | undefined;
beforeEach(() => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	container = document.createElement("div");
	document.body.append(container);
});
afterEach(async () => {
	await act(() => root?.unmount());
	root = undefined;
	container.remove();
	localStorage.clear();
	vi.unstubAllGlobals();
});

const panel = (collapsible: boolean) => (
	<CollapsiblePanels.Provider value={collapsible}>
		<AnalyticsPanel id="demo-heading" eyebrow="DEMO" title="데모" info="설명">
			<p id="demo-body">본문</p>
		</AnalyticsPanel>
	</CollapsiblePanels.Provider>
);
async function mount(collapsible: boolean) {
	root = createRoot(container);
	await act(() => root?.render(panel(collapsible)));
}
const toggle = () =>
	container.querySelector<HTMLButtonElement>(".panel-toggle");
const body = () => container.querySelector("#demo-body");

it("is always open and has no toggle outside a collapsible group", async () => {
	await mount(false);
	expect(body()).not.toBeNull();
	expect(toggle()).toBeNull();
});

it("starts collapsed, opens on click and remembers the choice per panel", async () => {
	await mount(true);
	expect(body()).toBeNull();
	expect(container.querySelector(".analytics-info")).toBeNull();
	expect(toggle()?.getAttribute("aria-expanded")).toBe("false");
	await act(() => toggle()?.click());
	expect(body()).not.toBeNull();
	expect(toggle()?.getAttribute("aria-expanded")).toBe("true");
	expect(localStorage.getItem("tpd:panel:demo-heading")).toBe("open");
	await act(() => root?.unmount());
	container.replaceChildren();
	await mount(true);
	expect(body()).not.toBeNull();
	await act(() => toggle()?.click());
	expect(body()).toBeNull();
	expect(localStorage.getItem("tpd:panel:demo-heading")).toBe("closed");
});

it("mounts lazy children only after the placeholder nears the viewport", async () => {
	let notify: ((entries: { isIntersecting: boolean }[]) => void) | undefined;
	vi.stubGlobal(
		"IntersectionObserver",
		class {
			constructor(callback: typeof notify) {
				notify = callback;
			}
			observe() {}
			disconnect() {}
		},
	);
	root = createRoot(container);
	await act(() =>
		root?.render(
			<LazyOnView>
				<p id="lazy-body">로드됨</p>
			</LazyOnView>,
		),
	);
	expect(container.querySelector("#lazy-body")).toBeNull();
	await act(async () => notify?.([{ isIntersecting: true }]));
	expect(container.querySelector("#lazy-body")).not.toBeNull();
});
