import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function GET(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  return proxyAuthenticatedApi(request, `/api/v1/admin/security/settings${qs ? `?${qs}` : ""}`, "GET");
}

export async function PATCH(request: NextRequest) {
  const qs = request.nextUrl.searchParams.toString();
  const body = (await request.json()) as Record<string, unknown>;
  return proxyAuthenticatedApi(request, `/api/v1/admin/security/settings${qs ? `?${qs}` : ""}`, "PATCH", body);
}
