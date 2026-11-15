import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { reportGet, reportSettings } from "../src/server/report";

let directory: string;
beforeEach(async () => {
	directory = await mkdtemp(join(tmpdir(), "fake-report-"));
});
afterEach(async () => {
	await rm(directory, { recursive: true, force: true });
	vi.restoreAllMocks();
});

it("derives the report API from HOST and expands the token path", () => {
	expect(reportSettings({ HOST: "example.invalid" }, "/home/fake")).toEqual({
		tokenPath: "/home/fake/invest/api_token",
		base: "http://example.invalid:8793",
	});
});

it("refuses in mock mode without network", async () => {
	const request = vi.fn();
	const response = await reportGet({
		env: { TOSS_MOCK: "1" },
		fetch: request as unknown as typeof fetch,
	});
	expect(response.status).toBe(404);
	expect(request).not.toHaveBeenCalled();
});

it("forwards the HTML report with a server-side bearer token", async () => {
	const tokenPath = join(directory, "api_token");
	await writeFile(tokenPath, "fake-token\n");
	const request = vi.fn(
		async () =>
			new Response("<html>report</html>", {
				headers: { "Content-Type": "text/html; charset=utf-8" },
			}),
	);
	const response = await reportGet({
		env: {
			INVEST_API_URL: "http://example.invalid:8793",
			INVEST_API_TOKEN_PATH: tokenPath,
		},
		fetch: request as unknown as typeof fetch,
	});
	expect(response.status).toBe(200);
	expect(await response.text()).toBe("<html>report</html>");
	expect(response.headers.get("Cache-Control")).toBe("no-store");
	const [url, init] = request.mock.calls[0] as unknown as [URL, RequestInit];
	expect(String(url)).toBe("http://example.invalid:8793/report");
	expect(init.method).toBe("GET");
	expect((init.headers as Record<string, string>).Authorization).toBe(
		"Bearer fake-token",
	);
});

it("returns 502 without leaking upstream details", async () => {
	const tokenPath = join(directory, "api_token");
	await writeFile(tokenPath, "fake-token");
	const response = await reportGet({
		env: {
			INVEST_API_URL: "http://example.invalid:8793",
			INVEST_API_TOKEN_PATH: tokenPath,
		},
		fetch: (async () => {
			throw new Error("boom fake-token");
		}) as unknown as typeof fetch,
	});
	expect(response.status).toBe(502);
	expect(await response.text()).not.toContain("fake-token");
});
