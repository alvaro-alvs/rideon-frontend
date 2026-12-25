import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function POST(request: NextRequest) {
  const body = (await request.json()) as Record<string, unknown>;
  return proxyAuthenticatedApi(request, "/api/v1/admin/security/ips/revoke", "POST", body);
}
