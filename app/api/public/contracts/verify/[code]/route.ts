import type { NextRequest } from "next/server";
import { proxyPublicContractJson } from "@/lib/contract-proxy";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  return proxyPublicContractJson(
    request,
    `/api/v1/public/contracts/verify/${encodeURIComponent(code)}`,
    "GET",
  );
}
