import { ratio } from "./compute";
import type { TrendPoint } from "./types";

export const TREND_PERIODS = [
	{ id: "1w", label: "1주", days: 7 },
	{ id: "1m", label: "1개월", days: 30 },
	{ id: "3m", label: "3개월", days: 90 },
	{ id: "6m", label: "6개월", days: 180 },
	{ id: "all", label: "전체", days: null },
] as const;

export type TrendPeriodId = (typeof TREND_PERIODS)[number]["id"];

const dayTime = (date: string) => Date.parse(`${date}T00:00:00Z`);

/** Inclusive window ending at the latest point, plus the last snapshot on or before the start. */
export function sliceTrend(
	points: readonly TrendPoint[],
	periodDays: number | null,
): TrendPoint[] {
	const series = [...points]
		.filter((point) => Number.isFinite(dayTime(point.date)))
		.sort((a, b) => a.date.localeCompare(b.date));
	if (periodDays === null) return series;
	if (!Number.isInteger(periodDays) || periodDays < 1) return [];
	const latest = series.at(-1);
	if (!latest) return [];
	const start = dayTime(latest.date) - (periodDays - 1) * 86_400_000;
	const baseline = [...series]
		.reverse()
		.find((point) => dayTime(point.date) <= start);
	const after = series.filter((point) => dayTime(point.date) > start);
	return baseline ? [baseline, ...after] : after;
}

/** Period return relative to the first point: (1 + r_t) / (1 + r_0) - 1. */
export function rebaseReturnRates(points: readonly TrendPoint[]): TrendPoint[] {
	const start = points[0]?.returnRate;
	if (start === undefined) return [];
	return points.map((point) => ({
		...point,
		returnRate: ratio(point.returnRate - start, 1 + start),
	}));
}
