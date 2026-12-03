import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useState,
} from "react";

/** Inside this provider, panels start collapsed and remember their state. */
export const CollapsiblePanels = createContext(false);

function useRemembered(key: string, fallback: boolean) {
	const [open, setOpen] = useState(fallback);
	useEffect(() => {
		try {
			const stored = localStorage.getItem(key);
			if (stored === "open" || stored === "closed") setOpen(stored === "open");
		} catch {
			/* Storage may be blocked; the default still works. */
		}
	}, [key]);
	const toggle = () => {
		setOpen(!open);
		try {
			localStorage.setItem(key, open ? "closed" : "open");
		} catch {
			/* The toggle still works without persistence. */
		}
	};
	return [open, toggle] as const;
}

export function AnalyticsPanel({
	id,
	eyebrow,
	title,
	info,
	children,
}: {
	id: string;
	eyebrow: string;
	title: string;
	info?: string;
	children: ReactNode;
}) {
	const collapsible = useContext(CollapsiblePanels);
	const [open, toggle] = useRemembered(`tpd:panel:${id}`, !collapsible);
	const shown = !collapsible || open;
	return (
		<section
			className={`panel analytics-panel${shown ? "" : " panel-collapsed"}`}
			aria-labelledby={id}
		>
			<div className="panel-heading">
				<div>
					<p className="eyebrow">{eyebrow}</p>
					<h2 id={id}>{title}</h2>
				</div>
				{collapsible && (
					<button
						type="button"
						className="panel-toggle"
						aria-expanded={open}
						aria-label={`${title} ${open ? "접기" : "펼치기"}`}
						onClick={toggle}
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
				)}
				{shown && info && (
					<details className="analytics-info">
						<summary>계산 방법</summary>
						<p>{info}</p>
					</details>
				)}
			</div>
			{shown && children}
		</section>
	);
}
export function AnalyticsPeriods<T extends string | number>({
	label,
	options,
	value,
	onChange,
}: {
	label: string;
	options: readonly (readonly [T, string])[];
	value: T;
	onChange: (value: T) => void;
}) {
	return (
		<div className="analytics-controls">
			<fieldset className="segmented" aria-label={label}>
				{options.map(([key, text]) => (
					<button
						key={key}
						type="button"
						aria-pressed={value === key}
						onClick={() => onChange(key)}
					>
						{text}
					</button>
				))}
			</fieldset>
		</div>
	);
}
export function AnalyticsEmpty({
	loading = false,
	children,
}: {
	loading?: boolean;
	children?: ReactNode;
}) {
	return (
		<div
			className={`empty-state analytics-empty${loading ? " analytics-loading" : ""}`}
			aria-busy={loading}
		>
			{loading
				? "분석 데이터를 불러오는 중입니다."
				: (children ?? "분석에 필요한 데이터가 없습니다.")}
		</div>
	);
}
