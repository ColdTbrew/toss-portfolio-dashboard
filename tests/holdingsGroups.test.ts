import { describe, expect, it } from "vitest";
import { buildState } from "../src/lib/compute";
import { groupHoldings } from "../src/lib/holdingsGroups";
import type { HoldingRow } from "../src/lib/types";
import { rawFixture } from "./fixtures";

const day = Date.parse("2026-12-04T14:00:00+09:00");
const night = Date.parse("2026-12-04T23:00:00+09:00");
const sortByEval = { key: "evalKrw" as const, asc: false };
const sortByName = { key: "name" as const, asc: true };

function rows(extra: Partial<HoldingRow>[]): HoldingRow[] {
	const base = buildState(rawFixture(), { now: day }).holdings;
	return extra.map((row, index) => ({ ...base[index % base.length], ...row }));
}

describe("groupHoldings", () => {
	it("orders groups by the active session and sorts only inside each group", () => {
		const holdings = rows([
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
				evalAmount: 200 / 1300,
			},
			{
				symbol: "US-TOP",
				name: "Alpha",
				market: "US",
				currency: "USD",
				evalKrw: 400,
				dailyPl: 2,
				evalAmount: 400 / 1300,
			},
		]);
		const dayGroups = groupHoldings(holdings, {
			filter: "ALL",
			sort: sortByEval,
			now: day,
			fx: 1300,
		});
		expect(dayGroups.map((group) => group.market)).toEqual(["KR", "US"]);
		expect(dayGroups[0].statusLabel).toBe("장중");
		expect(dayGroups[1].statusLabel).toBe("마감");
		expect(
			dayGroups.map((group) => group.rows.map((row) => row.symbol)),
		).toEqual([
			["KR-LARGE", "KR-SMALL"],
			["US-TOP", "US-MID"],
		]);
		expect(dayGroups[0].evalKrw).toBe(400);
		expect(dayGroups[0].dailyPlKrw).toBe(5);
		expect(dayGroups[1].dailyPlKrw).toBe(3 * 1300);
		expect(dayGroups[0].count).toBe(2);

		const nightGroups = groupHoldings(holdings, {
			filter: "ALL",
			sort: sortByEval,
			now: night,
			fx: 1300,
		});
		expect(nightGroups.map((group) => group.market)).toEqual(["US", "KR"]);
		expect(nightGroups[0].statusLabel).toBe("시간외");
		expect(nightGroups[1].statusLabel).toBe("마감");
		expect(
			nightGroups.map((group) => group.rows.map((row) => row.symbol)),
		).toEqual([
			["US-TOP", "US-MID"],
			["KR-LARGE", "KR-SMALL"],
		]);

		const named = groupHoldings(holdings, {
			filter: "ALL",
			sort: sortByName,
			now: night,
			fx: 1300,
		});
		expect(named.map((group) => group.rows.map((row) => row.name))).toEqual([
			["Alpha", "Beta"],
			["가나다", "하다라"],
		]);
	});

	it("keeps a single group when the 국내 or 해외 filter is on", () => {
		const holdings = buildState(rawFixture(), { now: day }).holdings;
		const kr = groupHoldings(holdings, {
			filter: "KR",
			sort: sortByEval,
			now: night,
		});
		expect(kr).toHaveLength(1);
		expect(kr[0].market).toBe("KR");
		expect(kr[0].label).toBe("국내");
		expect(kr[0].rows.every((row) => row.market === "KR")).toBe(true);

		const us = groupHoldings(holdings, {
			filter: "US",
			sort: sortByEval,
			now: day,
		});
		expect(us).toHaveLength(1);
		expect(us[0].market).toBe("US");
		expect(us[0].rows.every((row) => row.market === "US")).toBe(true);
	});
});
