// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MaskProvider, useMask } from "../src/components/MaskProvider";

beforeEach(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));
afterEach(() => {
	localStorage.clear();
	vi.unstubAllGlobals();
});

async function probe(stored: string | null) {
	if (stored !== null) localStorage.setItem("tpd:maskAmounts", stored);
	document.documentElement.setAttribute("data-mask-pending", "");
	const container = document.createElement("div");
	const root = createRoot(container);
	function Probe() {
		return <p>{useMask().masked ? "masked" : "shown"}</p>;
	}
	await act(() =>
		root.render(
			<MaskProvider>
				<Probe />
			</MaskProvider>,
		),
	);
	const text = container.textContent;
	await act(() => root.unmount());
	return text;
}

it("stays masked without a stored choice and honours an explicit one", async () => {
	expect(await probe(null)).toBe("masked");
	expect(await probe("true")).toBe("masked");
	expect(await probe("false")).toBe("shown");
});

it("clears the pre-hydration hiding attribute once the choice is applied", async () => {
	await probe("false");
	expect(document.documentElement.hasAttribute("data-mask-pending")).toBe(
		false,
	);
});
