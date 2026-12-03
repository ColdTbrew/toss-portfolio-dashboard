import { type ReactNode, Suspense, useEffect, useRef, useState } from "react";

/**
 * Mounts `children` (typically a React.lazy component) once the placeholder
 * nears the viewport, so below-the-fold code is fetched on demand.
 */
export function LazyOnView({
	children,
	minHeight = 120,
}: {
	children: ReactNode;
	minHeight?: number;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const [visible, setVisible] = useState(false);
	useEffect(() => {
		const node = ref.current;
		if (!node || typeof IntersectionObserver !== "function") {
			setVisible(true);
			return;
		}
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some((entry) => entry.isIntersecting)) {
					setVisible(true);
					observer.disconnect();
				}
			},
			{ rootMargin: "600px 0px" },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, []);
	const placeholder = (
		<div ref={ref} style={{ minHeight }} aria-hidden="true" />
	);
	return visible ? (
		<Suspense fallback={<div style={{ minHeight }} aria-hidden="true" />}>
			{children}
		</Suspense>
	) : (
		placeholder
	);
}
