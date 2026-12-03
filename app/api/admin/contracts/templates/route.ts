import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  const endpoint = qs
    ? `/api/v1/admin/contracts/templates?${qs}`
    : "/api/v1/admin/contracts/templates";
  return proxyAuthenticatedApi(request, endpoint, "GET");
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return proxyAuthenticatedApi(request, "/api/v1/admin/contracts/templates", "POST", body);
}
