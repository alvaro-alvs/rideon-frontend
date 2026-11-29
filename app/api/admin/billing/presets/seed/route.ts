import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return proxyAuthenticatedApi(request, "/api/v1/admin/billing/presets/seed", "POST", body);
}
