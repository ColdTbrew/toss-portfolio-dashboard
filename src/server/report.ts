import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { readConfig } from "./config";

// Server-only: proxies the GX10 invest API analysis report (GET /report).
// The bearer token is read from a local file here and never reaches the browser.
const REPORT_TIMEOUT_MS = 30_000;
const htmlHeaders = {
	"Content-Type": "text/html; charset=utf-8",
	"Cache-Control": "no-store",
	"X-Content-Type-Options": "nosniff",
	"Referrer-Policy": "no-referrer",
	"Content-Security-Policy":
		"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

export function reportSettings(
	env: NodeJS.ProcessEnv = process.env,
	home = homedir(),
) {
	const raw = env.INVEST_API_TOKEN_PATH ?? "~/invest/api_token";
	const tokenPath = raw.startsWith("~/") ? join(home, raw.slice(2)) : raw;
	const host = (env.HOST ?? env.NITRO_HOST ?? "").trim();
	const base =
		env.INVEST_API_URL ??
		(host ? `http://${host.includes(":") ? `[${host}]` : host}:8793` : "");
	return { tokenPath, base };
}

function page(status: number, message: string) {
	return new Response(
		`<!doctype html><html lang="ko"><meta charset="utf-8"><title>리포트</title><body style="font-family:sans-serif;padding:24px"><h1>리포트를 만들지 못했어요</h1><p>${message}</p></body></html>`,
		{ status, headers: htmlHeaders },
	);
}

export async function reportGet(
	options: {
		env?: NodeJS.ProcessEnv;
		fetch?: typeof fetch;
		home?: string;
	} = {},
) {
	const env = options.env ?? process.env;
	const config = readConfig(env);
	if (config.mock || config.proxy)
		return page(404, "실제 데이터로 실행 중인 대시보드에서만 쓸 수 있어요.");
	const { tokenPath, base } = reportSettings(env, options.home);
	if (!base) return page(503, "리포트 API 주소가 설정되지 않았어요.");
	let token: string;
	try {
		token = (await readFile(tokenPath, "utf8")).trim();
	} catch {
		return page(503, "리포트 API 인증 파일을 읽지 못했어요.");
	}
	const abort = new AbortController();
	const timer = setTimeout(() => abort.abort(), REPORT_TIMEOUT_MS);
	try {
		const response = await (options.fetch ?? fetch)(new URL("/report", base), {
			method: "GET",
			headers: { Authorization: `Bearer ${token}`, Accept: "text/html" },
			redirect: "error",
			signal: abort.signal,
		});
		const type = response.headers.get("Content-Type") ?? "";
		if (!response.ok || !type.startsWith("text/html"))
			return page(502, `리포트 API 응답 오류 (${response.status}).`);
		return new Response(await response.text(), {
			status: 200,
			headers: htmlHeaders,
		});
	} catch {
		return page(502, "리포트 API에 연결하지 못했어요.");
	} finally {
		clearTimeout(timer);
	}
}
