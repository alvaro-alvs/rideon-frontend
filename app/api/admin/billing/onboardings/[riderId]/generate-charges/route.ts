import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ riderId: string }> },
) {
  const { riderId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return proxyAuthenticatedApi(
    request,
    `/api/v1/admin/billing/onboardings/${encodeURIComponent(riderId)}/generate-charges`,
    "POST",
    body,
  );
}
