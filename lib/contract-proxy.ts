import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  applyAuthCookies,
  clearAuthCookies,
  getApiUrl,
  getSessionOrRefresh,
  SESSION_COOKIE,
} from "@/lib/auth";

const CONTRACT_SECURITY_HEADERS: Record<string, string> = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

const CONTRACT_PDF_FRAME_HEADERS: Record<string, string> = {
  ...CONTRACT_SECURITY_HEADERS,
  "X-Frame-Options": "SAMEORIGIN",
  "Content-Security-Policy": "frame-ancestors 'self'",
};

function defaultPdfDisposition(request: NextRequest): string {
  const inline = request.nextUrl.searchParams.get("inline");
  const isInline = inline === "1" || inline === "true";
  return isInline
    ? 'inline; filename="contrato.pdf"'
    : 'attachment; filename="contrato.pdf"';
}

function buildForensicHeaders(
  request: NextRequest,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  const xff = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  if (xff) {
    headers["X-Forwarded-For"] = xff;
  } else if (realIp) {
    headers["X-Forwarded-For"] = realIp;
  }
  const ua = request.headers.get("user-agent");
  if (ua) headers["User-Agent"] = ua;
  const lang = request.headers.get("accept-language");
  if (lang) headers["Accept-Language"] = lang;
  const host = request.headers.get("host");
  if (host) headers["X-Tenant-Host"] = host;

  // If user happens to have a valid session cookie while opening a public acceptance link,
  // forward Authorization optionally so backend can upgrade auth_method to jwt_plus_otp_plus_tax_id!
  const cookieToken = request.cookies.get(SESSION_COOKIE)?.value;
  if (cookieToken && !headers["Authorization"]) {
    headers["Authorization"] = `Bearer ${cookieToken}`;
  }
  return headers;
}

export async function proxyPublicContractJson(
  request: NextRequest,
  endpoint: string,
  method: "GET" | "POST" = "GET",
  body?: unknown,
) {
  const apiUrl = getApiUrl();
  try {
    const res = await fetch(`${apiUrl}${endpoint}`, {
      method,
      headers: buildForensicHeaders(
        request,
        body !== undefined ? { "Content-Type": "application/json" } : undefined,
      ),
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });

    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const errObj = data as {
        error?: { message?: string; code?: string };
        message?: string;
      } | null;
      const message =
        errObj?.error?.message ||
        errObj?.message ||
        "Não foi possível processar a solicitação do contrato.";
      return NextResponse.json(
        { message, code: errObj?.error?.code, error: data },
        { status: res.status >= 500 ? 502 : res.status },
      );
    }

    return NextResponse.json(data, {
      status: res.status,
      headers: CONTRACT_SECURITY_HEADERS,
    });
  } catch {
    return NextResponse.json(
      { message: "Serviço de contratos temporariamente indisponível." },
      { status: 502, headers: CONTRACT_SECURITY_HEADERS },
    );
  }
}

export async function proxyPublicContractPdf(
  request: NextRequest,
  endpoint: string,
) {
  const apiUrl = getApiUrl();
  try {
    const res = await fetch(`${apiUrl}${endpoint}`, {
      method: "GET",
      headers: buildForensicHeaders(request),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json(
        { message: "Documento PDF não encontrado ou acesso restrito." },
        { status: res.status, headers: CONTRACT_SECURITY_HEADERS },
      );
    }
    const bytes = await res.arrayBuffer();
    const disp =
      res.headers.get("content-disposition") ||
      defaultPdfDisposition(request);
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disp,
        ...CONTRACT_PDF_FRAME_HEADERS,
      },
    });
  } catch {
    return NextResponse.json(
      { message: "Falha ao baixar o documento PDF." },
      { status: 502, headers: CONTRACT_SECURITY_HEADERS },
    );
  }
}

export async function proxyAuthenticatedContractPdf(
  request: NextRequest,
  endpoint: string,
) {
  const session = await getSessionOrRefresh(request);
  if (!session) {
    const unauth = NextResponse.json(
      { message: "Sua sessão expirou. Entre novamente.", code: "SESSION_EXPIRED" },
      { status: 401 },
    );
    clearAuthCookies(unauth);
    return unauth;
  }

  const apiUrl = getApiUrl();
  try {
    const res = await fetch(`${apiUrl}${endpoint}`, {
      method: "GET",
      headers: buildForensicHeaders(request, {
        Authorization: `Bearer ${session.token}`,
      }),
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json(
        { message: "Não foi possível baixar o PDF do contrato." },
        { status: res.status },
      );
    }
    const bytes = await res.arrayBuffer();
    const disp =
      res.headers.get("content-disposition") ||
      defaultPdfDisposition(request);
    const nextRes = new NextResponse(bytes, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disp,
        ...CONTRACT_PDF_FRAME_HEADERS,
      },
    });
    if (session.refreshed && session.newAccessToken) {
      applyAuthCookies(nextRes, {
        accessToken: session.newAccessToken,
        refreshToken: session.newRefreshToken,
      });
    }
    return nextRes;
  } catch {
    return NextResponse.json(
      { message: "Erro de conexão ao baixar o PDF." },
      { status: 502 },
    );
  }
}
