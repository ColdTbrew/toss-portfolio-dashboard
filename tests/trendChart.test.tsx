// @vitest-environment jsdom
import { act, createContext, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MaskProvider } from "../src/components/MaskProvider";
import { TrendChart } from "../src/components/TrendChart";
import { formatPercent } from "../src/lib/format";
import { rebaseReturnRates, sliceTrend } from "../src/lib/trendPeriod";
import type { TrendPoint } from "../src/lib/types";

vi.mock("recharts", () => {
	const Data = createContext<unknown[]>([]);
	function Chart({
		data = [],
		children,
	}: {
		data?: unknown[];
		children?: ReactNode;
	}) {
		return (
			<Data.Provider value={data}>
				<div data-chart={JSON.stringify(data)}>{children}</div>
			</Data.Provider>
		);
	}
	return {
		ResponsiveContainer: ({ children }: { children?: ReactNode }) => (
			<div>{children}</div>
		),
		LineChart: Chart,
		Line: () => null,
		CartesianGrid: () => null,
		XAxis: () => null,
		YAxis: () => null,
		Tooltip: () => null,
	};
});

const points: TrendPoint[] = [
	{
		date: "2026-10-29",
		ts: "2026-10-29T16:10:00+09:00",
		purchaseKrw: 100,
		profitLossKrw: 90,
		stocksEvalKrw: 190,
		totalAssetsKrw: 190,
		returnRate: 0.9,
	},
	{
		date: "2026-11-27",
		ts: "2026-11-27T16:10:00+09:00",
		purchaseKrw: 100,
		profitLossKrw: 100,
		stocksEvalKrw: 200,
		totalAssetsKrw: 200,
		returnRate: 1,
	},
	{
		date: "2026-12-03",
		ts: "2026-12-03T16:10:00+09:00",
		purchaseKrw: 100,
		profitLossKrw: 105,
		stocksEvalKrw: 205,
		totalAssetsKrw: 205,
		returnRate: 1.05,
	},
];

let root: Root | undefined;
let container: HTMLDivElement;
beforeEach(() => {
	vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
	localStorage.setItem("tpd:maskAmounts", "false");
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

it("defaults to all-time cumulative return and rebases after a shorter period is chosen", async () => {
	root = createRoot(container);
	await act(() =>
		root?.render(
			<MaskProvider>
				<TrendChart points={points} />
			</MaskProvider>,
		),
	);
	expect(
		container.querySelector(
			'[aria-label="추이 기간"] button[aria-pressed="true"]',
		)?.textContent,
	).toBe("전체");
	expect(container.querySelector(".trend-value")?.textContent).toBe(
		formatPercent(1.05, true),
	);
	await act(() =>
		container
			.querySelectorAll<HTMLButtonElement>('[aria-label="추이 기간"] button')[0]
			.click(),
	);
	expect(
		container.querySelector(
			'[aria-label="추이 기간"] button[aria-pressed="true"]',
		)?.textContent,
	).toBe("1주");
	const expected =
		rebaseReturnRates(sliceTrend(points, 7)).at(-1)?.returnRate ?? 0;
	expect(container.querySelector(".trend-value")?.textContent).toBe(
		formatPercent(expected, true),
	);
});
