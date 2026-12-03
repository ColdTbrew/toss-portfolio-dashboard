import type { ReactNode } from "react";
import {
	createContext,
	useContext,
	useEffect,
	useLayoutEffect,
	useState,
} from "react";

const useIsomorphicLayoutEffect =
	typeof window === "undefined" ? useEffect : useLayoutEffect;

const MaskContext = createContext({ masked: true, toggle: () => {} });

export function MaskProvider({
	children,
	initialMasked = true,
}: {
	children: ReactNode;
	initialMasked?: boolean;
}) {
	const [masked, setMasked] = useState(initialMasked);
	useIsomorphicLayoutEffect(() => {
		try {
			// Only an explicit stored choice overrides the private default.
			const stored = localStorage.getItem("tpd:maskAmounts");
			if (stored === "true" || stored === "false") setMasked(stored === "true");
		} catch {
			/* Keep the private default when storage is unavailable. */
		}
		document.documentElement.removeAttribute("data-mask-pending");
	}, []);
	function toggle() {
		const next = !masked;
		setMasked(next);
		try {
			localStorage.setItem("tpd:maskAmounts", String(next));
		} catch {
			/* The toggle still works without persistence. */
		}
	}
	return (
		<MaskContext.Provider value={{ masked, toggle }}>
			{children}
		</MaskContext.Provider>
	);
}

export const useMask = () => useContext(MaskContext);
