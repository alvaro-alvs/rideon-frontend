import type { NextRequest } from "next/server";
import { proxyPublicContractJson } from "@/lib/contract-proxy";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const body = await request.json().catch(() => ({}));
  return proxyPublicContractJson(
    request,
    `/api/v1/public/contracts/access/${encodeURIComponent(token)}/decline`,
    "POST",
    body,
  );
}
