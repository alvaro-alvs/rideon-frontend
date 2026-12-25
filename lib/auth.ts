import type { NextRequest, NextResponse } from "next/server";

const DEFAULT_API_URL = "http://localhost:8080";
const REQUEST_TIMEOUT_MS = 10_000;

export const SESSION_COOKIE = "rideon_access_token";
export const SESSION_MAX_AGE = 60 * 60 * 8;
export const REFRESH_COOKIE = "rideon_refresh_token";
export const REFRESH_MAX_AGE = 60 * 60 * 24 * 7;
export const DEVICE_ID_COOKIE = "rideon_device_id";
export const DEVICE_ID_MAX_AGE = 60 * 60 * 24 * 365;
export const PENDING_RIDER_COOKIE = "rideon_pending_rider";
export const PENDING_RIDER_MAX_AGE = 60 * 30;

// Role cookie — stores the user role ("admin" | "rider") after login.
// httpOnly so client JS can't tamper with it; proxy.ts reads it for route protection.
export const ROLE_COOKIE = "rideon_user_role";
// Must live as long as the refresh token: if it expires first, a silent refresh
// would fall back to "rider" and lock admins out of /admin and /api/admin.
export const ROLE_MAX_AGE = REFRESH_MAX_AGE;

const KNOWN_ROLES = [
  "admin",
  "platform_admin",
  "tenant_owner",
  "tenant_admin",
  "tenant_operator",
  "manager",
  "rider",
];

export function isKnownRole(value: unknown): value is UserRole {
  return typeof value === "string" && KNOWN_ROLES.includes(value);
}

// Client-readable cookie so frontend code and browser tabs can monitor session state
export const CLIENT_SESSION_COOKIE = "rideon_session_active";

export type UserRole =
  | "admin"
  | "platform_admin"
  | "tenant_owner"
  | "tenant_admin"
  | "tenant_operator"
  | "manager"
  | "rider";

/**
 * Defensive helper per README_FRONTEND.md §3:
 * Legacy accounts may have role absent or empty — treat them as "rider".
 */
export function getUserRole(meResponse: Record<string, unknown> | null): UserRole {
  const role = meResponse?.role;
  if (!role || role === "") return "rider";
  if (
    role === "admin" ||
    role === "platform_admin" ||
    role === "tenant_owner" ||
    role === "tenant_admin" ||
    role === "tenant_operator" ||
    role === "manager"
  ) {
    return role as UserRole;
  }
  return "rider";
}

export function isPlatformOrTenantAdmin(role: UserRole | string | undefined): boolean {
  return (
    role === "admin" ||
    role === "platform_admin" ||
    role === "tenant_owner" ||
    role === "tenant_admin" ||
    role === "manager"
  );
}

export function isMasterAdmin(role: UserRole | string | undefined): boolean {
  return role === "admin" || role === "platform_admin";
}

/**
 * Security, login audit, session revocation, and IP radar are restricted
 * strictly to Master Admins and Tenant Admins (never managers, operators, or riders).
 */
export function isSecurityAdmin(role: UserRole | string | undefined): boolean {
  return (
    role === "admin" ||
    role === "platform_admin" ||
    role === "tenant_owner" ||
    role === "tenant_admin"
  );
}

export function isManager(role: UserRole | string | undefined): boolean {
  return (
    role === "tenant_owner" ||
    role === "tenant_admin" ||
    role === "manager"
  );
}

export function canManageDeviceTransfers(role: UserRole | string | undefined): boolean {
  return (
    role === "admin" ||
    role === "platform_admin" ||
    role === "tenant_owner" ||
    role === "tenant_admin"
  );
}

/**
 * Sending hardware commands is temporarily restricted to Master Admins.
 */
export function canSendCommands(role: UserRole | string | undefined): boolean {
  return isMasterAdmin(role);
}

export function isCustomer(role: UserRole | string | undefined): boolean {
  return !isPlatformOrTenantAdmin(role);
}

export async function resolveUserRole(
  request: NextRequest,
  token?: string,
): Promise<UserRole> {
  const cookieRole = request.cookies.get(ROLE_COOKIE)?.value;
  if (
    cookieRole &&
    [
      "admin",
      "platform_admin",
      "tenant_owner",
      "tenant_admin",
      "tenant_operator",
      "manager",
      "rider",
    ].includes(cookieRole)
  ) {
    return cookieRole as UserRole;
  }

  if (token) {
    try {
      const jwt = parseJwtPayload(token);
      if (jwt?.role && typeof jwt.role === "string") {
        return jwt.role as UserRole;
      }
      const { response, data } = await callApiMe(token);
      if (response.ok && data) {
        return getUserRole(data);
      }
    } catch {
      // fallback
    }
  }

  return "rider";
}


export type MatchCorrespondence = {
  user_id: string;
  first_name: string;
  masked_name: string;
  masked_email: string;
  masked_phone?: string;
  tenant_name?: string;
  tenant_slug?: string;
  role: string;
  match_type: "both" | "email" | "name" | string;
  is_pre_registered: boolean;
  must_change_password?: boolean;
};

type AuthPayload = {
  identifier?: string;
  email?: string;
  type?: "email" | "phone" | "plate" | "imei" | string;
  password?: string;
  name?: string;
  user_id?: string;
  current_password?: string;
  new_password?: string;
  [key: string]: unknown;
};

export type RiderPayload = {
  name: string;
  date_of_birth: string;
  phone: string;
};

export type MotorcyclePayload = {
  brand: string;
  model: string;
  year: number;
  color: string;
  license_plate: string;
};

export type VehicleRegistrationPayload = {
  rider: RiderPayload;
  motorcycle: MotorcyclePayload;
};

export type ApiResult = {
  response: Response;
  data: Record<string, unknown> | null;
};

export function getApiUrl() {
  return (process.env.API_URL ?? DEFAULT_API_URL).replace(/\/$/, "");
}

export function isValidCredentials(payload: unknown): payload is AuthPayload {
  if (!payload || typeof payload !== "object") return false;

  const { identifier, email, type, password } = payload as Record<string, unknown>;
  const rawId =
    typeof identifier === "string" && identifier.trim().length > 0
      ? identifier.trim()
      : typeof email === "string"
        ? email.trim()
        : "";

  if (rawId.length === 0 || rawId.length > 254) {
    return false;
  }

  if (
    type !== undefined &&
    type !== "" &&
    type !== "email" &&
    type !== "phone" &&
    type !== "plate" &&
    type !== "imei"
  ) {
    return false;
  }

  return (
    typeof password === "string" &&
    password.length >= 6 &&
    password.length <= 256
  );
}

export function isValidVehicleRegistration(
  payload: unknown,
): payload is VehicleRegistrationPayload {
  if (!payload || typeof payload !== "object") return false;

  const { rider, motorcycle } = payload as Record<string, unknown>;
  if (
    !rider ||
    typeof rider !== "object" ||
    !motorcycle ||
    typeof motorcycle !== "object"
  ) {
    return false;
  }

  const riderData = rider as Record<string, unknown>;
  const motorcycleData = motorcycle as Record<string, unknown>;
  return (
    isNonEmptyString(riderData.name) &&
    isNonEmptyString(riderData.date_of_birth) &&
    isNonEmptyString(riderData.phone) &&
    isNonEmptyString(motorcycleData.brand) &&
    isNonEmptyString(motorcycleData.model) &&
    Number.isInteger(motorcycleData.year) &&
    isNonEmptyString(motorcycleData.color) &&
    isNonEmptyString(motorcycleData.license_plate)
  );
}

export function buildClientForwardHeaders(
  request?: Request | NextRequest,
  deviceId?: string,
): Record<string, string> {
  const out: Record<string, string> = {
    "X-Client-Platform": "web",
  };
  if (deviceId) {
    out["X-Device-ID"] = deviceId;
  }
  const bffSecret = process.env.BFF_INTERNAL_SECRET?.trim();
  if (bffSecret) {
    out["X-BFF-Secret"] = bffSecret;
  }
  if (!request) return out;

  const h = request.headers;
  const fwd = h.get("x-forwarded-for");
  const cfIP = h.get("cf-connecting-ip");
  const realIP = h.get("x-real-ip");
  const clientIP = cfIP || realIP || (fwd ? fwd.split(",")[0]?.trim() : "");
  if (clientIP) out["X-Client-IP"] = clientIP;
  if (fwd) out["X-Forwarded-For"] = fwd;
  if (cfIP) out["CF-Connecting-IP"] = cfIP;
  const ua = h.get("user-agent");
  if (ua) out["User-Agent"] = ua;

  for (const key of [
    "cf-ipcity",
    "cf-region",
    "cf-region-code",
    "cf-ipcountry",
    "cf-iplatitude",
    "cf-iplongitude",
    "x-vercel-ip-city",
    "x-vercel-ip-country-region",
    "x-vercel-ip-country",
    "x-vercel-ip-latitude",
    "x-vercel-ip-longitude",
    "x-appengine-city",
    "x-appengine-region",
    "x-appengine-country",
    "x-appengine-citylatlong",
  ]) {
    const val = h.get(key);
    if (val) out[key] = val;
  }
  return out;
}

export function getOrCreateDeviceIdFromRequest(request: Request): {
  deviceId: string;
  isNew: boolean;
} {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader.match(/(?:^|;\s*)rideon_device_id=([^;]+)/);
  if (match && match[1]) {
    return { deviceId: decodeURIComponent(match[1]), isNew: false };
  }
  return { deviceId: crypto.randomUUID(), isNew: true };
}

export function applyDeviceCookie(response: NextResponse, deviceId: string) {
  const isProduction = process.env.NODE_ENV === "production";
  response.cookies.set({
    name: DEVICE_ID_COOKIE,
    value: deviceId,
    maxAge: DEVICE_ID_MAX_AGE,
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });
}

export async function callAuthApi(
  endpoint: "login" | "register" | "lookup" | "claim" | "change-password" | string,
  payload: Record<string, unknown>,
  token?: string,
  extraHeaders?: Record<string, string>,
): Promise<ApiResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...extraHeaders,
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${getApiUrl()}/api/v1/auth/${endpoint}`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: "no-store",
    });

    return { response, data: await readJson(response) };
  } finally {
    clearTimeout(timeout);
  }
}

export async function callApiMe(
  token: string,
  extraHeaders?: Record<string, string>,
): Promise<ApiResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${getApiUrl()}/api/v1/auth/me`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        ...extraHeaders,
      },
      signal: controller.signal,
      cache: "no-store",
    });

    return { response, data: await readJson(response) };
  } finally {
    clearTimeout(timeout);
  }
}

export async function callAuthenticatedApi(
  endpoint: string,
  token: string,
  payload?: Record<string, unknown>,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE" = "POST",
  extraHeaders?: Record<string, string>,
): Promise<ApiResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const options: RequestInit = {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(payload ? { "Content-Type": "application/json" } : {}),
        ...extraHeaders,
      },
      signal: controller.signal,
      cache: "no-store",
    };

    if (payload && method !== "GET") {
      options.body = JSON.stringify(payload);
    }

    const response = await fetch(`${getApiUrl()}${endpoint}`, {
      ...options,
    });

    return { response, data: await readJson(response) };
  } finally {
    clearTimeout(timeout);
  }
}

export function getPublicError(status: number) {
  if (status === 400 || status === 422) return "Confira os dados informados.";
  if (status === 401) return "Identificação ou senha inválidos.";
  if (status === 409) return "Este e-mail ja esta cadastrado.";
  return "Nao foi possivel concluir a operacao. Tente novamente.";
}

/**
 * Extracts the machine-readable error code from a backend error body.
 * Supports both `{ error: "CODE" }` (tenant middleware) and
 * `{ error: { code: "CODE" } }` (standard API errors).
 */
export function extractErrorCode(data: Record<string, unknown> | null): string | undefined {
  const error = data?.error;
  if (typeof error === "string" && error.length > 0) return error;
  if (error && typeof error === "object") {
    const code = (error as Record<string, unknown>).code;
    if (typeof code === "string" && code.length > 0) return code;
  }
  return undefined;
}

export function hasAccessToken(data: Record<string, unknown> | null): data is {
  access_token: string;
} {
  return typeof data?.access_token === "string" && data.access_token.length > 0;
}

export function hasRefreshToken(data: Record<string, unknown> | null): data is {
  refresh_token: string;
} {
  return typeof data?.refresh_token === "string" && data.refresh_token.length > 0;
}

export async function refreshAccessToken(
  refreshToken: string,
  extraHeaders?: Record<string, string>,
): Promise<ApiResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(`${getApiUrl()}/api/v1/auth/refresh`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...extraHeaders,
      },
      body: JSON.stringify({ refresh_token: refreshToken }),
      signal: controller.signal,
      cache: "no-store",
    });

    return { response, data: await readJson(response) };
  } finally {
    clearTimeout(timeout);
  }
}

export type AuthSession = {
  token: string;
  refreshToken?: string;
  refreshed: boolean;
  newAccessToken?: string;
  newRefreshToken?: string;
};

/**
 * Retorna a sessão autenticada atual. Caso o access token esteja ausente ou
 * expirado, tenta renová-lo transparentemente usando o refresh token.
 */
export async function getSessionOrRefresh(
  request: NextRequest,
): Promise<AuthSession | null> {
  const sessionToken = request.cookies.get(SESSION_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;

  if (sessionToken && !isTokenExpired(sessionToken)) {
    return {
      token: sessionToken,
      refreshToken,
      refreshed: false,
    };
  }

  // Tenta renovação transparente através do refresh token
  if (refreshToken) {
    try {
      const deviceId = request.cookies.get(DEVICE_ID_COOKIE)?.value;
      const { response, data } = await refreshAccessToken(
        refreshToken,
        buildClientForwardHeaders(request, deviceId),
      );
      if (response.ok && hasAccessToken(data)) {
        const newAccessToken = data.access_token;
        const newRefreshToken = hasRefreshToken(data)
          ? data.refresh_token
          : refreshToken;
        return {
          token: newAccessToken,
          refreshToken: newRefreshToken,
          refreshed: true,
          newAccessToken,
          newRefreshToken,
        };
      }
    } catch {
      // Falha na renovação
    }
  }

  return null;
}

export function hasUserId(data: Record<string, unknown> | null) {
  return typeof data?.id === "string" || typeof data?.id === "number";
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export async function readJson(
  response: Response,
): Promise<Record<string, unknown> | null> {
  try {
    const data: unknown = await response.json();
    return data && typeof data === "object"
      ? (data as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function parseJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const jsonStr =
      typeof atob === "function"
        ? atob(base64)
        : Buffer.from(base64, "base64").toString("utf-8");
    return JSON.parse(jsonStr) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function isTokenExpired(token: string, skewSeconds = 30): boolean {
  try {
    const payload = parseJwtPayload(token);
    if (!payload || typeof payload.exp !== "number") return true;
    return Date.now() >= (payload.exp - skewSeconds) * 1000;
  } catch {
    return true;
  }
}

export function applyAuthCookies(
  response: NextResponse,
  data: {
    accessToken: string;
    refreshToken?: string;
    role?: UserRole | string;
  },
) {
  const isProduction = process.env.NODE_ENV === "production";
  const httpOnlyDefaults = {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax" as const,
    path: "/",
  };

  // Only (re)write the role cookie when the caller actually knows the role.
  // Many BFF routes refresh tokens without knowing it; defaulting to "rider"
  // there silently downgraded admins and broke the admin panel.
  const role: string | null = isKnownRole(data.role) ? data.role : null;

  // Access token cookie
  response.cookies.set({
    name: SESSION_COOKIE,
    value: data.accessToken,
    maxAge: SESSION_MAX_AGE,
    ...httpOnlyDefaults,
  });

  // Refresh token cookie
  if (data.refreshToken) {
    response.cookies.set({
      name: REFRESH_COOKIE,
      value: data.refreshToken,
      maxAge: REFRESH_MAX_AGE,
      ...httpOnlyDefaults,
    });
  }

  // Role cookie
  if (role) {
    response.cookies.set({
      name: ROLE_COOKIE,
      value: role,
      maxAge: ROLE_MAX_AGE,
      ...httpOnlyDefaults,
    });
  }

  // Client-readable cookie to monitor session existence without exposing secrets
  response.cookies.set({
    name: CLIENT_SESSION_COOKIE,
    value: "1",
    maxAge: data.refreshToken ? REFRESH_MAX_AGE : SESSION_MAX_AGE,
    httpOnly: false,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });
}

export function clearAuthCookies(response: NextResponse) {
  const isProduction = process.env.NODE_ENV === "production";
  const deleteOpts = {
    value: "",
    maxAge: 0,
    path: "/",
    sameSite: "lax" as const,
    secure: isProduction,
  };

  response.cookies.set({ name: SESSION_COOKIE, httpOnly: true, ...deleteOpts });
  response.cookies.set({ name: REFRESH_COOKIE, httpOnly: true, ...deleteOpts });
  response.cookies.set({ name: ROLE_COOKIE, httpOnly: true, ...deleteOpts });
  response.cookies.set({ name: CLIENT_SESSION_COOKIE, httpOnly: false, ...deleteOpts });
  response.cookies.set({ name: PENDING_RIDER_COOKIE, httpOnly: true, ...deleteOpts });
}

