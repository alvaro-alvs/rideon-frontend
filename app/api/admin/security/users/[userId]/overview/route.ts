import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  const { userId } = await context.params;
  return proxyAuthenticatedApi(request, `/api/v1/admin/security/users/${encodeURIComponent(userId)}/overview`, "GET");
}
