import { describe, expect, it } from "vitest";
import {
	rebaseReturnRates,
	sliceTrend,
	TREND_PERIODS,
} from "../src/lib/trendPeriod";
import type { TrendPoint } from "../src/lib/types";

const point = (
	date: string,
	returnRate: number,
	totalAssetsKrw = 100,
): TrendPoint => ({
	date,
	ts: `${date}T16:10:00+09:00`,
	purchaseKrw: 100,
	profitLossKrw: returnRate * 100,
	stocksEvalKrw: 100 + returnRate * 100,
	totalAssetsKrw,
	returnRate,
});

const series = [
	point("2026-10-29", 0.9, 190),
	point("2026-11-02", 0.95, 195),
	point("2026-11-27", 1.0, 200),
	point("2026-11-30", 1.02, 202),
	point("2026-12-03", 1.05, 205),
];

describe("sliceTrend", () => {
	it("returns every point for the all-time window", () => {
		expect(sliceTrend(series, null).map((item) => item.date)).toEqual(
			series.map((item) => item.date),
		);
	});
	it("keeps the last snapshot on or before the window start, then later days", () => {
		// Latest 12-03, 7 inclusive days start on 11-27.
		expect(sliceTrend(series, 7).map((item) => item.date)).toEqual([
			"2026-11-27",
			"2026-11-30",
			"2026-12-03",
		]);
	});
	it("shows all existing points when the period is longer than the data", () => {
		expect(sliceTrend(series, 180).map((item) => item.date)).toEqual(
			series.map((item) => item.date),
		);
	});
	it("rejects a non-positive period and accepts an empty series", () => {
		expect(sliceTrend(series, 0)).toEqual([]);
		expect(sliceTrend([], 7)).toEqual([]);
	});
});

describe("rebaseReturnRates", () => {
	it("starts at 0 and measures the move from the first point", () => {
		const rebased = rebaseReturnRates(sliceTrend(series, 7));
		expect(rebased[0]?.returnRate).toBe(0);
		expect(rebased.at(-1)?.returnRate).toBeCloseTo((1.05 - 1.0) / (1 + 1.0));
		expect(rebased.at(-1)?.totalAssetsKrw).toBe(205);
	});
	it("leaves the all-time series unchanged so the first point keeps its cost-basis return", () => {
		expect(rebaseReturnRates(series)[0]?.returnRate).toBe(0);
		expect(sliceTrend(series, null)[0]?.returnRate).toBe(0.9);
	});
});

describe("TREND_PERIODS", () => {
	it("lists 1주, 1개월, 3개월, 6개월, and 전체", () => {
		expect(TREND_PERIODS.map((item) => item.label)).toEqual([
			"1주",
			"1개월",
			"3개월",
			"6개월",
			"전체",
		]);
	});
});
