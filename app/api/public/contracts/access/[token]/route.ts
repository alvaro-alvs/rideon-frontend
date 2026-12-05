import type { NextRequest } from "next/server";
import { proxyPublicContractJson } from "@/lib/contract-proxy";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const receipt = request.nextUrl.searchParams.get("receipt");
  const qs = receipt ? `?receipt=${encodeURIComponent(receipt)}` : "";
  return proxyPublicContractJson(
    request,
    `/api/v1/public/contracts/access/${encodeURIComponent(token)}${qs}`,
    "GET",
  );
}
