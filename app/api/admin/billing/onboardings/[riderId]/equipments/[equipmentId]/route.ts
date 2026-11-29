import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ riderId: string; equipmentId: string }> },
) {
  const { riderId, equipmentId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return proxyAuthenticatedApi(
    request,
    `/api/v1/admin/billing/onboardings/${encodeURIComponent(riderId)}/equipments/${encodeURIComponent(equipmentId)}`,
    "PATCH",
    body,
  );
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ riderId: string; equipmentId: string }> },
) {
  const { riderId, equipmentId } = await context.params;
  return proxyAuthenticatedApi(
    request,
    `/api/v1/admin/billing/onboardings/${encodeURIComponent(riderId)}/equipments/${encodeURIComponent(equipmentId)}`,
    "DELETE",
  );
}
