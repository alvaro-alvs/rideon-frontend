import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ riderId: string }> },
) {
  const { riderId } = await params;
  return proxyAuthenticatedApi(
    request,
    `/api/v1/admin/contracts/onboardings/${encodeURIComponent(riderId)}`,
    "GET",
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ riderId: string }> },
) {
  const { riderId } = await params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return proxyAuthenticatedApi(
    request,
    `/api/v1/admin/contracts/onboardings/${encodeURIComponent(riderId)}/issue`,
    "POST",
    body,
  );
}
