import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  const endpoint = qs
    ? `/api/v1/occurrences/settings?${qs}`
    : "/api/v1/occurrences/settings";
  return proxyAuthenticatedApi(request, endpoint, "GET");
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const qs = request.nextUrl.searchParams.toString();
  const endpoint = qs
    ? `/api/v1/occurrences/settings?${qs}`
    : "/api/v1/occurrences/settings";
  return proxyAuthenticatedApi(request, endpoint, "PATCH", body);
}
