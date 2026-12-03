import type { NextRequest } from "next/server";
import { proxyAuthenticatedApi } from "@/lib/bff-proxy";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return proxyAuthenticatedApi(
    request,
    `/api/v1/admin/contracts/${encodeURIComponent(id)}/resend`,
    "POST",
    {},
  );
}
