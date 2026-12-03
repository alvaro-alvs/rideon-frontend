import type { NextRequest } from "next/server";
import { proxyPublicContractJson } from "@/lib/contract-proxy";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  return proxyPublicContractJson(
    request,
    `/api/v1/public/contracts/access/${encodeURIComponent(token)}`,
    "GET",
  );
}
