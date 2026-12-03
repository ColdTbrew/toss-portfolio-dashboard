import { describe, expect, it } from "vitest";
import {
	isKrSessionActive,
	marketGroupOrder,
	marketSessionStatus,
	parseClockParam,
} from "../src/lib/marketHours";

// 2026-10-29 is Thursday. Seoul is UTC+9; New York is EDT (UTC-4).
const kst = (stamp: string) => Date.parse(`${stamp}+09:00`);
const edt = (stamp: string) => Date.parse(`${stamp}-04:00`);

describe("marketSessionStatus", () => {
	it("labels the KR regular session, NXT window, and overnight close", () => {
		expect(marketSessionStatus("KR", kst("2026-10-29T07:59:00"))).toBe(
			"closed",
		);
		expect(marketSessionStatus("KR", kst("2026-10-29T08:00:00"))).toBe(
			"extended",
		);
		expect(marketSessionStatus("KR", kst("2026-10-29T09:00:00"))).toBe("open");
		expect(marketSessionStatus("KR", kst("2026-10-29T15:29:00"))).toBe("open");
		expect(marketSessionStatus("KR", kst("2026-10-29T15:30:00"))).toBe(
			"extended",
		);
		expect(marketSessionStatus("KR", kst("2026-10-29T19:59:00"))).toBe(
			"extended",
		);
		expect(marketSessionStatus("KR", kst("2026-10-29T20:00:00"))).toBe(
			"closed",
		);
	});

	it("labels US pre-market, regular hours, and after-hours, including winter EST", () => {
		expect(marketSessionStatus("US", edt("2026-10-29T03:59:00"))).toBe(
			"closed",
		);
		expect(marketSessionStatus("US", edt("2026-10-29T04:00:00"))).toBe(
			"extended",
		);
		expect(marketSessionStatus("US", edt("2026-10-29T09:29:00"))).toBe(
			"extended",
		);
		expect(marketSessionStatus("US", edt("2026-10-29T09:30:00"))).toBe("open");
		expect(marketSessionStatus("US", edt("2026-10-29T15:59:00"))).toBe("open");
		expect(marketSessionStatus("US", edt("2026-10-29T16:00:00"))).toBe(
			"extended",
		);
		expect(marketSessionStatus("US", edt("2026-10-29T19:59:00"))).toBe(
			"extended",
		);
		expect(marketSessionStatus("US", edt("2026-10-29T20:00:00"))).toBe(
			"closed",
		);
		// 2026-12-04 is Friday, EST (UTC-5).
		expect(
			marketSessionStatus("US", Date.parse("2026-12-04T09:30:00-05:00")),
		).toBe("open");
	});

	it("treats weekends as closed in both markets", () => {
		expect(marketSessionStatus("KR", kst("2026-10-31T10:00:00"))).toBe(
			"closed",
		);
		expect(marketSessionStatus("US", edt("2026-10-31T11:00:00"))).toBe(
			"closed",
		);
	});
});

describe("marketGroupOrder", () => {
	it("puts 국내 first during the weekday 08:00–20:00 KST session, otherwise 해외", () => {
		expect(isKrSessionActive(kst("2026-10-29T07:59:00"))).toBe(false);
		expect(marketGroupOrder(kst("2026-10-29T07:59:00"))).toEqual(["US", "KR"]);
		expect(marketGroupOrder(kst("2026-10-29T08:00:00"))).toEqual(["KR", "US"]);
		expect(marketGroupOrder(kst("2026-10-29T14:00:00"))).toEqual(["KR", "US"]);
		expect(marketGroupOrder(kst("2026-10-29T19:59:00"))).toEqual(["KR", "US"]);
		expect(marketGroupOrder(kst("2026-10-29T20:00:00"))).toEqual(["US", "KR"]);
		expect(marketGroupOrder(kst("2026-10-29T23:00:00"))).toEqual(["US", "KR"]);
		expect(marketGroupOrder(kst("2026-10-31T14:00:00"))).toEqual(["US", "KR"]);
	});
});

describe("parseClockParam", () => {
	it("reads a valid clock query and ignores bad values", () => {
		expect(parseClockParam("?clock=2026-12-04T14:00:00+09:00")).toBe(
			kst("2026-12-04T14:00:00"),
		);
		expect(parseClockParam("clock=2026-12-04T23:00:00+09:00")).toBe(
			kst("2026-12-04T23:00:00"),
		);
		expect(
			parseClockParam(
				`?clock=${encodeURIComponent("2026-12-04T14:00:00+09:00")}`,
			),
		).toBe(kst("2026-12-04T14:00:00"));
		expect(parseClockParam("?theme=dark")).toBeNull();
		expect(parseClockParam("?clock=not-a-date")).toBeNull();
	});
});
