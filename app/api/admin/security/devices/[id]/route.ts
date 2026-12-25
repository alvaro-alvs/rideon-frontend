import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = (await request.json()) as Record<string, unknown>;
  return proxyAuthenticatedApi(request, `/api/v1/admin/security/devices/${encodeURIComponent(id)}`, "PATCH", body);
}
