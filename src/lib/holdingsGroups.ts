import {
	MARKET_GROUP_LABEL,
	type MarketId,
	marketGroupOrder,
	marketSessionStatus,
	SESSION_STATUS_LABEL,
	type SessionStatus,
} from "./marketHours";
import type { HoldingRow } from "./types";

export type HoldingsSortKey =
	| "name"
	| "quantity"
	| "avgPrice"
	| "lastPrice"
	| "evalKrw"
	| "profitLoss"
	| "returnRate"
	| "dailyPl"
	| "weight";

export interface HoldingsSort {
	key: HoldingsSortKey;
	asc: boolean;
}

export interface HoldingGroup {
	market: MarketId;
	label: string;
	status: SessionStatus;
	statusLabel: string;
	count: number;
	evalKrw: number;
	dailyPlKrw: number;
	rows: HoldingRow[];
}

export function compareHoldings(
	left: HoldingRow,
	right: HoldingRow,
	sort: HoldingsSort,
): number {
	const av = left[sort.key];
	const bv = right[sort.key];
	const result =
		typeof av === "string" && typeof bv === "string"
			? av.localeCompare(bv, "ko")
			: Number(av) - Number(bv);
	return sort.asc ? result : -result;
}

export function dailyPlKrw(row: HoldingRow, fx?: number): number {
	return row.dailyPl * (row.currency === "USD" ? (fx ?? 0) : 1);
}

export function groupHoldings(
	holdings: HoldingRow[],
	{
		filter,
		sort,
		now,
		fx,
	}: {
		filter: "ALL" | MarketId;
		sort: HoldingsSort;
		now: number;
		fx?: number;
	},
): HoldingGroup[] {
	const order =
		filter === "ALL" ? marketGroupOrder(now) : ([filter] satisfies MarketId[]);
	return order.flatMap((market) => {
		const rows = holdings
			.filter((row) => row.market === market)
			.sort((left, right) => compareHoldings(left, right, sort));
		if (!rows.length) return [];
		const status = marketSessionStatus(market, now);
		return [
			{
				market,
				label: MARKET_GROUP_LABEL[market],
				status,
				statusLabel: SESSION_STATUS_LABEL[status],
				count: rows.length,
				evalKrw: rows.reduce((sum, row) => sum + row.evalKrw, 0),
				dailyPlKrw: rows.reduce((sum, row) => sum + dailyPlKrw(row, fx), 0),
				rows,
			},
		];
	});
}
