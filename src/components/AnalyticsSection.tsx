import { type ReactNode, useEffect, useState } from "react";
import type { AnalyticsData, PortfolioState, TrendPoint } from "../lib/types";
import { usePollingJson } from "../lib/usePollingJson";
import { BenchmarkChart } from "./BenchmarkChart";
import { ContributionChart } from "./ContributionChart";
import { CorrelationMatrix } from "./CorrelationMatrix";
import { FxEffect } from "./FxEffect";
import { HoldingsHeatmap } from "./HoldingsHeatmap";
import { RebalancePanel } from "./RebalancePanel";
import { RiskMetrics } from "./RiskMetrics";

export function AnalyticsSection({
	state,
	points,
}: {
	state: PortfolioState;
	points: TrendPoint[];
}) {
	const data = usePollingJson<AnalyticsData>("/api/analytics", 1_800_000);
	const [tab, setTab] = useState("");
	useEffect(() => {
		try {
			setTab(localStorage.getItem("tpd:analyticsTab") ?? "");
		} catch {
			/* default collapsed */
		}
	}, []);
	const choose = (next: string) => {
		setTab(next);
		try {
			localStorage.setItem("tpd:analyticsTab", next);
		} catch {
			/* ignore */
		}
	};
	const panels: [string, string, ReactNode][] = [
		[
			"contribution",
			"수익 기여도",
			<ContributionChart key="c" state={state} data={data} />,
		],
		[
			"heatmap",
			"히트맵",
			<HoldingsHeatmap key="h" state={state} data={data} />,
		],
		[
			"benchmark",
			"벤치마크",
			<BenchmarkChart key="b" points={points} data={data} />,
		],
		["fx", "환율 효과", <FxEffect key="f" state={state} data={data} />],
		[
			"risk",
			"위험 지표",
			<RiskMetrics key="r" state={state} points={points} data={data} />,
		],
		[
			"corr",
			"상관관계",
			<CorrelationMatrix key="k" state={state} data={data} />,
		],
		["rebalance", "리밸런싱", <RebalancePanel key="rb" state={state} />],
	];
	return (
		<section className="analytics-section" aria-labelledby="analytics-heading">
			<div className="panel-heading">
				<div>
					<p className="eyebrow">ANALYTICS</p>
					<h2 id="analytics-heading">포트폴리오 분석</h2>
				</div>
				<div className="analytics-tabs" role="tablist">
					{tab !== "" &&
						panels.map(([key, label]) => (
							<button
								key={key}
								type="button"
								role="tab"
								aria-selected={tab === key}
								className={tab === key ? "on" : ""}
								onClick={() => choose(key)}
							>
								{label}
							</button>
						))}
					<button
						type="button"
						className="panel-toggle"
						aria-expanded={tab !== ""}
						aria-label="포트폴리오 분석 접기/펼치기"
						onClick={() => choose(tab === "" ? "contribution" : "")}
					>
						<svg
							aria-hidden="true"
							width="16"
							height="16"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="2"
						>
							<path d="m6 9 6 6 6-6" />
						</svg>
					</button>
				</div>
			</div>
			{tab !== "" && (
				<div className="analytics-grid analytics-single">
					{panels.find(([k]) => k === tab)?.[2]}
				</div>
			)}
		</section>
	);
}
