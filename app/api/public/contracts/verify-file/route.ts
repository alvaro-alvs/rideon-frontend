import type { NextRequest } from "next/server";
import { proxyPublicContractJson } from "@/lib/contract-proxy";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  return proxyPublicContractJson(
    request,
    "/api/v1/public/contracts/verify-file",
    "POST",
    body,
  );
}
