/** KR regular session: 09:00–15:30 KST weekdays. */
const KR_REGULAR_OPEN = 9 * 60;
const KR_REGULAR_CLOSE = 15 * 60 + 30;
/** NXT and other extended hours share this 08:00–20:00 KST weekday window. */
const KR_SESSION_OPEN = 8 * 60;
const KR_SESSION_CLOSE = 20 * 60;

/** US regular session: 09:30–16:00 America/New_York weekdays. */
const US_REGULAR_OPEN = 9 * 60 + 30;
const US_REGULAR_CLOSE = 16 * 60;
const US_EXTENDED_OPEN = 4 * 60;
const US_EXTENDED_CLOSE = 20 * 60;

export type MarketId = "KR" | "US";
export type SessionStatus = "open" | "extended" | "closed";

export const SESSION_STATUS_LABEL: Record<SessionStatus, string> = {
	open: "장중",
	extended: "시간외",
	closed: "마감",
};

export const MARKET_GROUP_LABEL: Record<MarketId, string> = {
	KR: "국내",
	US: "해외",
};

export interface ZonedClock {
	weekday: number;
	minuteOfDay: number;
	isWeekend: boolean;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function zonedClock(timeZone: string, now: number): ZonedClock {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone,
		hourCycle: "h23",
		weekday: "short",
		hour: "2-digit",
		minute: "2-digit",
	}).formatToParts(new Date(now));
	const value = (type: Intl.DateTimeFormatPartTypes) =>
		parts.find((part) => part.type === type)?.value ?? "";
	const weekday = WEEKDAYS.indexOf(value("weekday"));
	const minuteOfDay = Number(value("hour")) * 60 + Number(value("minute"));
	return {
		weekday,
		minuteOfDay,
		isWeekend: weekday === 0 || weekday === 6,
	};
}

function inRange(minute: number, start: number, end: number): boolean {
	return minute >= start && minute < end;
}

export function marketSessionStatus(
	market: MarketId,
	now: number,
): SessionStatus {
	if (market === "KR") {
		const clock = zonedClock("Asia/Seoul", now);
		if (clock.isWeekend) return "closed";
		if (inRange(clock.minuteOfDay, KR_REGULAR_OPEN, KR_REGULAR_CLOSE))
			return "open";
		if (inRange(clock.minuteOfDay, KR_SESSION_OPEN, KR_SESSION_CLOSE))
			return "extended";
		return "closed";
	}
	const clock = zonedClock("America/New_York", now);
	if (clock.isWeekend) return "closed";
	if (inRange(clock.minuteOfDay, US_REGULAR_OPEN, US_REGULAR_CLOSE))
		return "open";
	if (inRange(clock.minuteOfDay, US_EXTENDED_OPEN, US_EXTENDED_CLOSE))
		return "extended";
	return "closed";
}

/** Weekday 08:00–20:00 KST, covering the regular session and NXT. */
export function isKrSessionActive(now: number): boolean {
	const clock = zonedClock("Asia/Seoul", now);
	return (
		!clock.isWeekend &&
		inRange(clock.minuteOfDay, KR_SESSION_OPEN, KR_SESSION_CLOSE)
	);
}

/** Active market first: 국내 during the KR session, otherwise 해외. */
export function marketGroupOrder(now: number): MarketId[] {
	return isKrSessionActive(now) ? ["KR", "US"] : ["US", "KR"];
}

/** `?clock=` ISO timestamp, used to preview day/night grouping. */
export function parseClockParam(search: string): number | null {
	const raw = new URLSearchParams(
		search.startsWith("?") ? search : `?${search}`,
	)
		.get("clock")
		?.trim();
	if (!raw) return null;
	// Query strings treat `+` as a space, so restore the ISO offset sign.
	const parsed = Date.parse(
		raw.replace(/(\d{2}:\d{2}(?::\d{2})?)[ +](\d{2}:\d{2})$/, "$1+$2"),
	);
	return Number.isFinite(parsed) ? parsed : null;
}
