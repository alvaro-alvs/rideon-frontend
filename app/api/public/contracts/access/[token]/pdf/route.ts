import type { NextRequest } from "next/server";
import { proxyPublicContractPdf } from "@/lib/contract-proxy";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const paramsOut = new URLSearchParams();
  const receipt = request.nextUrl.searchParams.get("receipt");
  if (receipt) paramsOut.set("receipt", receipt);
  const inline = request.nextUrl.searchParams.get("inline");
  if (inline === "1" || inline === "true") paramsOut.set("inline", "1");
  const qs = paramsOut.toString() ? `?${paramsOut.toString()}` : "";
  return proxyPublicContractPdf(
    request,
    `/api/v1/public/contracts/access/${encodeURIComponent(token)}/pdf${qs}`,
  );
}
