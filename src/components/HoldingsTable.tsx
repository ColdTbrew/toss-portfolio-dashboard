import { Fragment, lazy, Suspense, useEffect, useRef, useState } from "react";
import { ratio } from "../lib/compute";
import { formatMoney, formatPercent } from "../lib/format";
import { groupHoldings, type HoldingsSortKey } from "../lib/holdingsGroups";
import { parseClockParam } from "../lib/marketHours";
import type { HoldingRow, PortfolioState, Sparklines } from "../lib/types";
import { usePollingJson } from "../lib/usePollingJson";
import { Amount } from "./Amount";
import { Sparkline } from "./Sparkline";
import { pnlClass } from "./SummaryCards";

const columns: [HoldingsSortKey, string][] = [
	["name", "종목"],
	["evalKrw", "평가금액 (원)"],
	["returnRate", "수익률"],
	["dailyPl", "오늘 손익"],
	["quantity", "수량"],
	["avgPrice", "평균가"],
	["lastPrice", "현재가"],
	["profitLoss", "손익"],
	["weight", "비중"],
];

const loadExpand = () => import("./HoldingExpand");
const HoldingExpand = lazy(() =>
	loadExpand().then((m) => ({ default: m.HoldingExpand })),
);

export function StockLogo({ row }: { row: HoldingRow }) {
	const imageRef = useRef<HTMLImageElement>(null);
	const [loadedSymbol, setLoadedSymbol] = useState<string | null>(null);
	const loaded = loadedSymbol === row.symbol;
	useEffect(() => {
		const image = imageRef.current;
		// SSR images can finish loading before hydration attaches onLoad.
		setLoadedSymbol(
			image?.complete && image.naturalWidth > 0 ? row.symbol : null,
		);
	}, [row.symbol]);
	return (
		<span
			className={`market-icon${row.market === "US" ? " us" : ""}`}
			aria-hidden="true"
		>
			{!loaded && (row.market === "KR" ? "국" : "해")}
			<img
				ref={imageRef}
				src={`/api/logo?symbol=${encodeURIComponent(row.symbol)}`}
				alt=""
				loading="lazy"
				decoding="async"
				className={loaded ? "loaded" : ""}
				onLoad={() => setLoadedSymbol(row.symbol)}
				onError={() => setLoadedSymbol(null)}
			/>
		</span>
	);
}

function usePriceFlash(row: HoldingRow) {
	const previous = useRef(row.lastPrice);
	const [flash, setFlash] = useState("");
	useEffect(() => {
		const direction = row.lastPrice - previous.current;
		previous.current = row.lastPrice;
		if (!direction || !row.lastTickAt) return;
		setFlash(direction > 0 ? "tick-up" : "tick-down");
		const timeout = setTimeout(() => setFlash(""), 650);
		return () => clearTimeout(timeout);
	}, [row.lastPrice, row.lastTickAt]);
	return flash;
}

function PriceCell({ row, fx }: { row: HoldingRow; fx?: number }) {
	const flash = usePriceFlash(row);
	return (
		<td className={flash}>
			{formatMoney(row.lastPrice, row.currency)}
			{row.currency === "USD" && fx && (
				<small>{formatMoney(row.lastPrice * fx, "KRW")}</small>
			)}
		</td>
	);
}

function MobilePrice({ row }: { row: HoldingRow }) {
	const flash = usePriceFlash(row);
	return (
		<span className={flash || undefined}>
			<small>현재가</small>
			<Amount value={row.lastPrice} currency={row.currency} />
		</span>
	);
}

function useDisplayClock(now?: number): number {
	const [clock, setClock] = useState(() => now ?? Date.now());
	useEffect(() => {
		if (now !== undefined) {
			setClock(now);
			return;
		}
		const override = parseClockParam(window.location.search);
		if (override !== null) setClock(override);
	}, [now]);
	return clock;
}

function HoldingRows({
	rows,
	expanded,
	setExpanded,
	sparklines,
	fx,
}: {
	rows: HoldingRow[];
	expanded: string | null;
	setExpanded: (update: (current: string | null) => string | null) => void;
	sparklines: Sparklines | undefined;
	fx?: number;
}) {
	return rows.map((row) => {
		const rowKey = `${row.market}:${row.symbol}`;
		const isOpen = expanded === rowKey;
		const toggle = () =>
			setExpanded((current) => (current === rowKey ? null : rowKey));
		return (
			<Fragment key={rowKey}>
				<tr
					tabIndex={0}
					aria-expanded={isOpen}
					aria-controls={`holding-expand-${row.symbol}`}
					aria-label={`${row.name} 당일 차트 ${isOpen ? "접기" : "펼치기"}`}
					className={isOpen ? "holding-row-open" : undefined}
					onClick={toggle}
					onKeyDown={(event) => {
						if (event.key === "Enter" || event.key === " ") {
							event.preventDefault();
							toggle();
						}
					}}
				>
					<td>
						<div className="stock-name">
							<StockLogo row={row} />
							<div>
								<strong title={row.name}>{row.name}</strong>
								<small>
									{row.symbol} · {row.market === "KR" ? "국내" : "미국"}
								</small>
							</div>
							<Sparkline closes={sparklines?.[row.symbol]} />
							<svg
								className="row-chevron"
								viewBox="0 0 12 12"
								width="12"
								height="12"
								aria-hidden="true"
								focusable="false"
							>
								<path
									d="M3 4.5 6 7.5 9 4.5"
									fill="none"
									stroke="currentColor"
									strokeWidth="1.5"
									strokeLinecap="round"
									strokeLinejoin="round"
								/>
							</svg>
						</div>
						<div className="mobile-holding-pl">
							{(
								[
									[
										"daily",
										"당일 수익",
										ratio(row.dailyPl, row.evalAmount - row.dailyPl),
										row.dailyPl,
									],
									["total", "총 수익", row.returnRate, row.profitLoss],
								] as const
							).map(([group, label, rate, amount]) => (
								<div key={group} data-pl-group={group}>
									<small data-pl="label">{label}</small>
									<span data-pl="rate" className={pnlClass(rate)}>
										{formatPercent(rate, true)}
									</span>
									<span data-pl="amount" className={pnlClass(amount)}>
										<Amount value={amount} currency={row.currency} signed />
									</span>
								</div>
							))}
						</div>
						<div className="mobile-holding-details">
							<span>
								<small>수량</small>
								<Amount value={row.quantity} quantity />
							</span>
							<span>
								<small>평균가</small>
								<Amount value={row.avgPrice} currency={row.currency} />
							</span>
							<MobilePrice row={row} />
							<span>
								<small>비중</small>
								{formatPercent(row.weight)}
							</span>
						</div>
					</td>
					<td>
						<Amount value={row.evalKrw} />
						{row.currency === "USD" && (
							<small>
								<Amount value={row.evalAmount} currency="USD" />
							</small>
						)}
					</td>
					<td className={pnlClass(row.returnRate)} data-label="수익률">
						{formatPercent(row.returnRate, true)}
					</td>
					<td className={pnlClass(row.dailyPl)} data-label="오늘 손익">
						<Amount value={row.dailyPl} currency={row.currency} signed />
						<small>
							{formatPercent(
								ratio(row.dailyPl, row.evalAmount - row.dailyPl),
								true,
							)}
						</small>
					</td>
					<td>
						<Amount value={row.quantity} quantity />
					</td>
					<td>
						<Amount value={row.avgPrice} currency={row.currency} />
					</td>
					<PriceCell row={row} fx={fx} />
					<td className={pnlClass(row.profitLoss)}>
						<Amount value={row.profitLoss} currency={row.currency} signed />
					</td>
					<td>{formatPercent(row.weight)}</td>
				</tr>
				{isOpen && (
					<tr
						className="holding-expand-row"
						id={`holding-expand-${row.symbol}`}
					>
						<td colSpan={columns.length}>
							<Suspense
								fallback={
									<div className="holding-expand">
										<p className="empty-state holding-expand-chart">
											불러오는 중…
										</p>
									</div>
								}
							>
								<HoldingExpand row={row} />
							</Suspense>
						</td>
					</tr>
				)}
			</Fragment>
		);
	});
}

export function HoldingsTable({
	state,
	now,
}: {
	state: PortfolioState;
	now?: number;
}) {
	const clock = useDisplayClock(now);
	const sparklines = usePollingJson<Sparklines>("/api/sparklines", 900_000);
	const [market, setMarket] = useState<"ALL" | "KR" | "US">("ALL");
	const [expanded, setExpanded] = useState<string | null>(null);
	// Warm the expand chunk after first paint so opening a row is instant.
	useEffect(() => {
		const timer = setTimeout(() => void loadExpand(), 1500);
		return () => clearTimeout(timer);
	}, []);
	const [sort, setSort] = useState<{ key: HoldingsSortKey; asc: boolean }>({
		key: "evalKrw",
		asc: false,
	});
	const groups = groupHoldings(state.holdings, {
		filter: market,
		sort,
		now: clock,
		fx: state.fx?.midRate,
	});
	return (
		<section
			className="panel holdings-panel"
			aria-labelledby="holdings-heading"
		>
			<div className="panel-heading">
				<div>
					<p className="eyebrow">MY STOCKS</p>
					<h2 id="holdings-heading">
						보유종목 <span className="count">{state.holdings.length}</span>
					</h2>
				</div>
				<fieldset className="segmented" aria-label="시장 필터">
					{(
						[
							["ALL", "전체"],
							["KR", "국내"],
							["US", "해외"],
						] as const
					).map(([value, label]) => (
						<button
							type="button"
							key={value}
							aria-pressed={market === value}
							onClick={() => setMarket(value)}
						>
							{label}
						</button>
					))}
				</fieldset>
			</div>
			<div className="holdings-mobile-tools">
				<label>
					<span>정렬</span>
					<select
						aria-label="보유종목 정렬 기준"
						value={sort.key}
						onChange={(event) => {
							const key = event.target.value as HoldingsSortKey;
							setSort({ key, asc: key === "name" });
						}}
					>
						{columns.map(([key, label]) => (
							<option key={key} value={key}>
								{label}
							</option>
						))}
					</select>
				</label>
				<button
					type="button"
					className="button sort-direction"
					aria-label={`정렬 방향: ${sort.asc ? "오름차순" : "내림차순"}`}
					onClick={() => setSort({ ...sort, asc: !sort.asc })}
				>
					<span aria-hidden="true">{sort.asc ? "↑" : "↓"}</span>
					{sort.asc ? "오름차순" : "내림차순"}
				</button>
			</div>
			<section
				className="table-scroll"
				aria-label="보유종목 표"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard focus enables scrolling all columns.
				tabIndex={0}
			>
				<table>
					<colgroup>
						{columns.map(([key]) => (
							<col key={key} className={`col-${key}`} />
						))}
					</colgroup>
					<thead>
						<tr>
							{columns.map(([key, label]) => (
								<th
									key={key}
									aria-sort={
										sort.key === key
											? sort.asc
												? "ascending"
												: "descending"
											: "none"
									}
								>
									<button
										type="button"
										onClick={() =>
											setSort({
												key,
												asc: sort.key === key ? !sort.asc : key === "name",
											})
										}
									>
										{label}{" "}
										<span aria-hidden="true">
											{sort.key === key ? (sort.asc ? "↑" : "↓") : "↕"}
										</span>
									</button>
								</th>
							))}
						</tr>
					</thead>
					{groups.map((group) => (
						<tbody key={group.market}>
							<tr className="holding-group-row">
								<th scope="colgroup" colSpan={columns.length}>
									<div className="holding-group-head">
										<strong>{group.label}</strong>
										<span className="count">{group.count}</span>
										<span
											className="holding-group-status"
											data-status={group.status}
										>
											{group.statusLabel}
										</span>
										<span className="holding-group-metrics">
											<span>
												<small>평가 </small>
												<Amount value={group.evalKrw} />
											</span>
											<span className={pnlClass(group.dailyPlKrw)}>
												<small>오늘 </small>
												<Amount value={group.dailyPlKrw} signed />
											</span>
										</span>
									</div>
								</th>
							</tr>
							<HoldingRows
								rows={group.rows}
								expanded={expanded}
								setExpanded={setExpanded}
								sparklines={sparklines}
								fx={state.fx?.midRate}
							/>
						</tbody>
					))}
				</table>
				{!groups.length && (
					<p className="empty-state">보유 중인 종목이 없습니다.</p>
				)}
			</section>
		</section>
	);
}
