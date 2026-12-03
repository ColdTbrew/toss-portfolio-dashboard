import type { TimedClose } from "./types";

const newYork = new Intl.DateTimeFormat("en-US", {
	timeZone: "America/New_York",
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});
const OPEN = 9 * 60 + 30;
// The 16:00 bar still belongs to the regular session's closing print.
const CLOSE = 16 * 60;

function newYorkMinute(iso: string): number | null {
	const time = Date.parse(iso);
	if (!Number.isFinite(time)) return null;
	const [hour = 0, minute = 0] = newYork.format(time).split(":").map(Number);
	return hour * 60 + minute;
}

export interface SessionPrice {
	price: number;
	/** Fraction against the reference price (prior close / regular close). */
	rate: number | null;
}

/**
 * Splits a US day of 1m bars into regular hours and the last pre-market and
 * after-hours prices. Pre-market is compared with the previous close and
 * after-hours with today's regular close, like brokerage apps do.
 */
export function usSessions(points: TimedClose[], previousClose: number | null) {
	const regular: TimedClose[] = [];
	let pre: TimedClose | null = null;
	let after: TimedClose | null = null;
	for (const point of points) {
		const minute = newYorkMinute(point.t);
		if (minute === null) continue;
		if (minute < OPEN) pre = point;
		else if (minute > CLOSE) after = point;
		else regular.push(point);
	}
	const rate = (price: number, base: number | null) =>
		base && base > 0 ? price / base - 1 : null;
	const close = regular.at(-1)?.close ?? null;
	return {
		regular,
		pre: pre
			? ({
					price: pre.close,
					rate: rate(pre.close, previousClose),
				} satisfies SessionPrice)
			: null,
		after: after
			? ({
					price: after.close,
					rate: rate(after.close, close ?? previousClose),
				} satisfies SessionPrice)
			: null,
	};
}
