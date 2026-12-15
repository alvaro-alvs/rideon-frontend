import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  const endpoint = qs ? `/api/v1/occurrences?${qs}` : "/api/v1/occurrences";
  return proxyAuthenticatedApi(request, endpoint, "GET");
}
