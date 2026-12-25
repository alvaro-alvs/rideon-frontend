import { NextResponse } from "next/server";

import {
  applyAuthCookies,
  applyDeviceCookie,
  buildClientForwardHeaders,
  callAuthApi,
  callApiMe,
  extractErrorCode,
  getOrCreateDeviceIdFromRequest,
  getPublicError,
  getUserRole,
  hasAccessToken,
  hasRefreshToken,
  isValidCredentials,
} from "@/lib/auth";

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ message: "Dados invalidos." }, { status: 400 });
  }

  if (!isValidCredentials(payload)) {
    return NextResponse.json({ message: "Dados invalidos." }, { status: 400 });
  }

  const rawPayload = payload as Record<string, unknown>;
  const identifier =
    typeof rawPayload.identifier === "string" && rawPayload.identifier.trim().length > 0
      ? rawPayload.identifier.trim()
      : typeof rawPayload.email === "string"
        ? rawPayload.email.trim()
        : "";

  const authBody: Record<string, unknown> = {
    identifier,
    password: rawPayload.password,
  };
  if (typeof rawPayload.type === "string" && rawPayload.type.length > 0) {
    authBody.type = rawPayload.type;
  }

  const { deviceId, isNew: isNewDeviceCookie } = getOrCreateDeviceIdFromRequest(request);
  const forwardHeaders = buildClientForwardHeaders(request, deviceId);

  try {
    const { response, data } = await callAuthApi("login", authBody, undefined, forwardHeaders);

    if (!response.ok) {
      const code = extractErrorCode(data);
      if (code === "ACCOUNT_PENDING_APPROVAL") {
        return NextResponse.json(
          {
            message: "Sua conta aguarda aprovação do seu Gestor.",
            code,
          },
          { status: 403 },
        );
      }
      if (code === "DEVICE_BLOCKED") {
        return NextResponse.json(
          {
            message: "Este dispositivo foi bloqueado pelo administrador. Entre em contato com o suporte.",
            code,
          },
          { status: 403 },
        );
      }
      return NextResponse.json(
        { message: getPublicError(response.status) },
        { status: response.status >= 500 ? 502 : response.status },
      );
    }

    if (!hasAccessToken(data)) {
      return NextResponse.json(
        { message: "Resposta invalida da API de autenticacao." },
        { status: 502 },
      );
    }

    // Per README_FRONTEND.md §4: call GET /api/v1/auth/me right after login to
    // resolve the user's role (JWT does NOT contain the role field).
    let role = "rider";
    let userProfile: {
      id: string | null;
      email: string | null;
      role: string;
      status: string | null;
    } | null = null;
    try {
      const { response: meRes, data: meData } = await callApiMe(data.access_token);
      if (meRes.ok && meData) {
        role = getUserRole(meData);
        userProfile = {
          id: typeof meData.id === "string" ? meData.id : null,
          email: typeof meData.email === "string" ? meData.email : null,
          role,
          status: typeof meData.status === "string" ? meData.status : null,
        };
      } else if (meRes.status === 401 || meRes.status === 403) {
        // The credentials are valid but this account cannot use the portal
        // (e.g. TENANT_ACCESS_DENIED / TENANT_SUSPENDED). Do NOT create a
        // session, otherwise every protected page would bounce back to /login.
        const code = extractErrorCode(meData);
        return NextResponse.json(
          {
            message:
              code === "TENANT_SUSPENDED"
                ? "A conta desta empresa esta suspensa. Contate o suporte."
                : "Sua conta nao tem acesso a este portal.",
            code,
          },
          { status: 403 },
        );
      }
    } catch {
      // Non-fatal — default to "rider" (safe fallback for legacy accounts)
    }

    const result = NextResponse.json({
      authenticated: true,
      role,
      user: userProfile,
    });

    applyAuthCookies(result, {
      accessToken: data.access_token,
      refreshToken: hasRefreshToken(data) ? data.refresh_token : undefined,
      role,
    });
    if (isNewDeviceCookie) {
      applyDeviceCookie(result, deviceId);
    }

    return result;
  } catch {
    return NextResponse.json(
      { message: "Nao foi possivel conectar ao servidor." },
      { status: 502 },
    );
  }
}

