import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ riderId: string }> },
) {
  const { riderId } = await context.params;
  const qs = request.nextUrl.searchParams.toString();
  const base = `/api/v1/admin/billing/onboardings/${encodeURIComponent(riderId)}`;
  return proxyAuthenticatedApi(request, qs ? `${base}?${qs}` : base, "GET");
}
