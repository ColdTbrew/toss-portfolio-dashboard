import { useState } from "react";
import {
	CartesianGrid,
	Line,
	LineChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { formatPercent } from "../lib/format";
import {
	rebaseReturnRates,
	sliceTrend,
	TREND_PERIODS,
	type TrendPeriodId,
} from "../lib/trendPeriod";
import type { TrendPoint } from "../lib/types";
import { formatAmount } from "./Amount";
import { useMask } from "./MaskProvider";
import { pnlClass } from "./SummaryCards";

export function TrendChart({ points }: { points: TrendPoint[] }) {
	const { masked } = useMask();
	const [selection, setSelection] = useState<"rate" | "assets">("rate");
	const [period, setPeriod] = useState<TrendPeriodId>("all");
	const mode = masked ? "rate" : selection;
	const periodDays =
		TREND_PERIODS.find((item) => item.id === period)?.days ?? null;
	const sliced = sliceTrend(points, periodDays);
	const series =
		mode === "rate" && periodDays !== null ? rebaseReturnRates(sliced) : sliced;
	const data = series.map((point) => ({
		date: point.date,
		value: mode === "rate" ? point.returnRate : point.totalAssetsKrw,
	}));
	const format = (value: number) =>
		mode === "rate"
			? formatPercent(value, true)
			: formatAmount(value, { masked });
	const latest = data.at(-1);
	return (
		<section className="panel trend-panel" aria-labelledby="trend-heading">
			<div className="panel-heading">
				<div>
					<p className="eyebrow">PORTFOLIO HISTORY</p>
					<h2 id="trend-heading">
						{mode === "rate" ? "수익률" : "총자산"} 추이{" "}
						{latest && (
							<span
								className={`trend-value ${mode === "rate" ? pnlClass(latest.value) : ""}`}
							>
								{format(latest.value)}
							</span>
						)}
					</h2>
				</div>
				<fieldset className="segmented" aria-label="추이 표시 기준">
					<button
						type="button"
						aria-pressed={mode === "rate"}
						onClick={() => setSelection("rate")}
					>
						수익률
					</button>
					<button
						type="button"
						aria-pressed={mode === "assets"}
						disabled={masked}
						onClick={() => setSelection("assets")}
					>
						총자산
					</button>
				</fieldset>
			</div>
			<fieldset className="segmented trend-periods" aria-label="추이 기간">
				{TREND_PERIODS.map((item) => (
					<button
						key={item.id}
						type="button"
						aria-pressed={period === item.id}
						onClick={() => setPeriod(item.id)}
					>
						{item.label}
					</button>
				))}
			</fieldset>
			{data.length >= 2 ? (
				<div className="chart-frame">
					<ResponsiveContainer width="100%" height="100%">
						<LineChart
							key={`${mode}-${period}`}
							data={data}
							margin={{ top: 16, right: 16, left: 18, bottom: 4 }}
							accessibilityLayer
						>
							<CartesianGrid
								stroke="var(--chart-grid)"
								vertical={false}
								strokeDasharray="3 5"
							/>
							<XAxis
								dataKey="date"
								tickFormatter={(date) =>
									String(date).slice(5).replace("-", ".")
								}
								minTickGap={36}
								tick={{ fontSize: 12, fill: "var(--muted)" }}
								axisLine={false}
								tickLine={false}
							/>
							<YAxis
								tickCount={4}
								domain={["auto", "auto"]}
								width={mode === "assets" ? 96 : 65}
								tickFormatter={format}
								tick={{ fontSize: 12, fill: "var(--muted)" }}
								axisLine={false}
								tickLine={false}
							/>
							<Tooltip
								itemStyle={{ color: "var(--text)" }}
								labelStyle={{ color: "var(--muted)" }}
								formatter={(value) => format(Number(value))}
								contentStyle={{
									background: "var(--surface)",
									border: "1px solid var(--border)",
									borderRadius: 12,
									color: "var(--text)",
								}}
							/>
							<Line
								type="linear"
								dataKey="value"
								name={mode === "rate" ? "수익률" : "총자산"}
								stroke="var(--chart-line)"
								strokeWidth={2.5}
								dot={false}
								activeDot={{ r: 5, strokeWidth: 3, stroke: "var(--surface)" }}
								isAnimationActive={false}
							/>
						</LineChart>
					</ResponsiveContainer>
				</div>
			) : (
				<p className="empty-state">
					{!latest && "아직 일별 기록이 없습니다. "}
					기록이 2일 이상 쌓이면 추이가 표시됩니다
				</p>
			)}
			<p className="chart-note">
				일별 스냅샷 · 한국 시간 기준
				{masked ? " · 금액을 가리는 동안 수익률로 표시됩니다" : ""}
			</p>
		</section>
	);
}
