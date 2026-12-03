// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HoldingsTable } from "../src/components/HoldingsTable";
import { MaskProvider } from "../src/components/MaskProvider";
import { buildState } from "../src/lib/compute";
import type { HoldingRow, PortfolioState } from "../src/lib/types";
import { NOW, rawFixture } from "./fixtures";

const day = Date.parse("2026-12-04T14:00:00+09:00");
const night = Date.parse("2026-12-04T23:00:00+09:00");

function stateWith(rows: Partial<HoldingRow>[]): PortfolioState {
	const base = buildState(rawFixture(), { now: NOW });
	const holdings = rows.map((row, index) => ({
		...base.holdings[index % base.holdings.length],
		...row,
	}));
	return { ...base, holdings };
}

const mixed = stateWith([
	{
		symbol: "KR-SMALL",
		name: "가나다",
		market: "KR",
		currency: "KRW",
		evalKrw: 100,
		dailyPl: 10,
	},
	{
		symbol: "KR-LARGE",
		name: "하다라",
		market: "KR",
		currency: "KRW",
		evalKrw: 300,
		dailyPl: -5,
	},
	{
		symbol: "US-MID",
		name: "Beta",
		market: "US",
		currency: "USD",
		evalKrw: 200,
		dailyPl: 1,
	},
	{
		symbol: "US-TOP",
		name: "Alpha",
		market: "US",
		currency: "USD",
		evalKrw: 400,
		dailyPl: 2,
	},
]);

function groupLabels(html: string) {
	return [...html.matchAll(/holding-group-head[\s\S]*?<strong>([^<]+)</g)].map(
		(match) => match[1],
	);
}
function symbols(html: string) {
	return [...html.matchAll(/aria-controls="holding-expand-([A-Z0-9-]+)"/g)].map(
		(match) => match[1],
	);
}

it("renders 국내 first during the day and 해외 first at night, sorted within each group", () => {
	const dayHtml = renderToStaticMarkup(
		<MaskProvider>
			<HoldingsTable state={mixed} now={day} />
		</MaskProvider>,
	);
	expect(groupLabels(dayHtml)).toEqual(["국내", "해외"]);
	expect(dayHtml).toContain('data-status="open">장중');
	expect(dayHtml).toContain('data-status="closed">마감');
	expect(symbols(dayHtml)).toEqual([
		"KR-LARGE",
		"KR-SMALL",
		"US-TOP",
		"US-MID",
	]);

	const nightHtml = renderToStaticMarkup(
		<MaskProvider>
			<HoldingsTable state={mixed} now={night} />
		</MaskProvider>,
	);
	expect(groupLabels(nightHtml)).toEqual(["해외", "국내"]);
	expect(nightHtml).toContain('data-status="extended">시간외');
	expect(symbols(nightHtml)).toEqual([
		"US-TOP",
		"US-MID",
		"KR-LARGE",
		"KR-SMALL",
	]);
});

let container: HTMLDivElement;
let root: Root | undefined;

beforeEach(() => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	vi.stubGlobal(
		"fetch",
		vi.fn(() => new Promise<Response>(() => {})),
	);
	container = document.createElement("div");
	document.body.append(container);
});

afterEach(async () => {
	await act(() => root?.unmount());
	root = undefined;
	container.remove();
	vi.unstubAllGlobals();
});

const holdingSymbols = () =>
	[...container.querySelectorAll("[aria-controls]")].map((row) =>
		row.getAttribute("aria-controls")?.replace("holding-expand-", ""),
	);

it("re-sorts inside groups and keeps a single group on the 국내/해외 tabs", async () => {
	root = createRoot(container);
	await act(() =>
		root?.render(
			<MaskProvider>
				<HoldingsTable state={mixed} now={night} />
			</MaskProvider>,
		),
	);
	expect(
		[...container.querySelectorAll(".holding-group-head strong")].map(
			(node) => node.textContent,
		),
	).toEqual(["해외", "국내"]);
	await act(() => {
		const nameHeader = [...container.querySelectorAll("thead button")].find(
			(button) => button.textContent?.includes("종목"),
		);
		nameHeader?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
	});
	expect(holdingSymbols()).toEqual([
		"US-TOP",
		"US-MID",
		"KR-SMALL",
		"KR-LARGE",
	]);

	await act(() => {
		const kr = [...container.querySelectorAll(".segmented button")].find(
			(button) => button.textContent === "국내",
		);
		kr?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
	});
	expect(
		[...container.querySelectorAll(".holding-group-head strong")].map(
			(node) => node.textContent,
		),
	).toEqual(["국내"]);
	expect(holdingSymbols()).toEqual(["KR-SMALL", "KR-LARGE"]);
	expect(holdingSymbols().every((symbol) => symbol?.startsWith("KR-"))).toBe(
		true,
	);
});
