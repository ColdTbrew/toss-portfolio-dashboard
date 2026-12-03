import { describe, expect, it } from "vitest";
import { usSessions } from "../src/lib/session";

// 2026-10-29 is EDT (UTC-4).
const bar = (utc: string, close: number) => ({ t: `${utc}:00Z`, close });
const points = [
	bar("2026-10-29T08:30", 101), // 04:30 pre
	bar("2026-10-29T13:29", 102), // 09:29 pre
	bar("2026-10-29T13:30", 103), // 09:30 regular
	bar("2026-10-29T19:59", 110), // 15:59 regular
	bar("2026-10-29T20:01", 111), // 16:01 after
	bar("2026-10-29T23:59", 112), // 19:59 after
];

describe("usSessions", () => {
	it("splits regular hours and reports the last pre/after price with their bases", () => {
		const result = usSessions(points, 100);
		expect(result.regular.map((p) => p.close)).toEqual([103, 110]);
		expect(result.pre?.price).toBe(102);
		expect(result.pre?.rate).toBeCloseTo(0.02);
		expect(result.after?.price).toBe(112);
		expect(result.after?.rate).toBeCloseTo(112 / 110 - 1);
	});
	it("returns null for sessions without bars and a null rate without a base", () => {
		const regularOnly = usSessions(points.slice(2, 4), 100);
		expect(regularOnly.pre).toBeNull();
		expect(regularOnly.after).toBeNull();
		expect(usSessions(points.slice(0, 1), null).pre?.rate).toBeNull();
	});
});
