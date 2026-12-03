import { createFileRoute } from "@tanstack/react-router";

// Read-only analysis report (HTML) generated from live data by the GX10 invest API.
export async function GET() {
	const { reportGet } = await import("../../server/report");
	return reportGet();
}

export const Route = createFileRoute("/api/report")({
	server: { handlers: { GET } },
});
