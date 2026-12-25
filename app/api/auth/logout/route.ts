import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  buildClientForwardHeaders,
  callAuthenticatedApi,
  clearAuthCookies,
  DEVICE_ID_COOKIE,
  SESSION_COOKIE,
} from "@/lib/auth";

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const deviceId = request.cookies.get(DEVICE_ID_COOKIE)?.value;

  if (token) {
    try {
      await callAuthenticatedApi(
        "/api/v1/auth/logout",
        token,
        undefined,
        "POST",
        buildClientForwardHeaders(request, deviceId),
      );
    } catch {
      // Best-effort server logout
    }
  }

  const response = NextResponse.json({ authenticated: false });
  clearAuthCookies(response);
  return response;
}
