import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  buildClientForwardHeaders,
  clearAuthCookies,
  DEVICE_ID_COOKIE,
  getApiUrl,
  getSessionOrRefresh,
} from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSessionOrRefresh(request);
  if (!session) {
    const unauth = NextResponse.json({ message: "Sessão expirada." }, { status: 401 });
    clearAuthCookies(unauth);
    return unauth;
  }

  const qs = request.nextUrl.searchParams.toString();
  const deviceId = request.cookies.get(DEVICE_ID_COOKIE)?.value;
  const res = await fetch(`${getApiUrl()}/api/v1/admin/security/audits/export${qs ? `?${qs}` : ""}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${session.token}`,
      ...buildClientForwardHeaders(request, deviceId),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    return NextResponse.json({ message: "Erro ao exportar auditoria." }, { status: res.status });
  }

  const blob = await res.arrayBuffer();
  return new NextResponse(blob, {
    status: 200,
    headers: {
      "Content-Type": res.headers.get("content-type") || "text/csv; charset=utf-8",
      "Content-Disposition": res.headers.get("content-disposition") || 'attachment; filename="rideon-login-audit.csv"',
    },
  });
}
