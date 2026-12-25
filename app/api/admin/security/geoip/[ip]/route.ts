import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ ip: string }> },
) {
  const { ip } = await context.params;
  return proxyAuthenticatedApi(request, `/api/v1/admin/security/geoip/${encodeURIComponent(ip)}`, "GET");
}
