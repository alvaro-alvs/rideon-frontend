import type { NextRequest } from "next/server";
import { proxyAuthenticatedContractPdf } from "@/lib/contract-proxy";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const inline = request.nextUrl.searchParams.get("inline");
  const qs = inline === "1" || inline === "true" ? "?inline=1" : "";
  return proxyAuthenticatedContractPdf(
    request,
    `/api/v1/admin/contracts/${encodeURIComponent(id)}/pdf${qs}`,
  );
}
