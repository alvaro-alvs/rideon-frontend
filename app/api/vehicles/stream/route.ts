import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import {
  applyAuthCookies,
  callAuthenticatedApi,
  callApiMe,
  clearAuthCookies,
  getApiUrl,
  getSessionOrRefresh,
  getUserRole,
  isMasterAdmin,
  isManager,
  isPlatformOrTenantAdmin,
  PENDING_RIDER_COOKIE,
  ROLE_COOKIE,
  type RiderPayload,
  type UserRole,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

type PendingRider = RiderPayload & {
  id: string;
};

export async function GET(request: NextRequest) {
  const session = await getSessionOrRefresh(request);
  if (!session) {
    const unauth = NextResponse.json(
      { message: "Sua sessao expirou. Entre novamente.", code: "SESSION_EXPIRED" },
      { status: 401 },
    );
    clearAuthCookies(unauth);
    return unauth;
  }

  const token = session.token;
  const role = await resolveUserRole(request, token);
  const pendingRider = getPendingRider(request);

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        if (request.signal.aborted) return;
        controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
      };

      try {
        if (isPlatformOrTenantAdmin(role)) {
          const apiUrl = getApiUrl();
          const motoRes = await fetch(`${apiUrl}/api/v1/motorcycles`, {
            method: "GET",
            headers: { Authorization: `Bearer ${token}` },
            cache: "no-store",
            signal: request.signal,
          });

          let fleetMotorcycles: Array<Record<string, unknown>> = [];
          if (motoRes.ok) {
            const motoData = await motoRes.json().catch(() => null);
            fleetMotorcycles = extractMotorcyclesList(motoData);
          } else {
            send({
              type: "error",
              message: getVehicleError(motoRes.status),
              status: motoRes.status,
            });
            controller.close();
            return;
          }

          const clientRole = isMasterAdmin(role)
            ? "admin"
            : isManager(role)
              ? "manager"
              : "rider";

          send({
            type: "meta",
            role: clientRole,
            total: fleetMotorcycles.length,
            vehicleLimit: 99999,
            hasReachedLimit: false,
          });

          for (let i = 0; i < fleetMotorcycles.length; i += 1) {
            if (request.signal.aborted) break;
            send({
              type: "item",
              vehicle: fleetMotorcycles[i],
              loaded: i + 1,
              total: fleetMotorcycles.length,
            });
          }

          send({
            type: "done",
            total: fleetMotorcycles.length,
          });
          controller.close();
          return;
        }

        // Fluxo padrão para usuário comum (rider)
        let riderId = pendingRider?.id;
        let existingRiderData: Record<string, unknown> | null = null;

        if (!riderId) {
          const { response: riderRes, data: riderData } = await callAuthenticatedApi(
            "/api/v1/riders/me",
            token,
            undefined,
            "GET",
          );

          if (!riderRes.ok) {
            if (riderRes.status === 404) {
              send({ type: "meta", role: "rider", total: 0 });
              send({ type: "done", total: 0 });
              controller.close();
              return;
            }
            send({
              type: "error",
              message: getVehicleError(riderRes.status),
              status: riderRes.status,
            });
            controller.close();
            return;
          }

          if (riderData) {
            riderId = getId(riderData) ?? undefined;
            existingRiderData = riderData;
          }
        }

        if (!riderId) {
          send({ type: "meta", role: "rider", total: 0 });
          send({ type: "done", total: 0 });
          controller.close();
          return;
        }

        const query = new URLSearchParams({ rider_id: riderId });
        const { response: motoRes, data } = await callAuthenticatedApi(
          `/api/v1/motorcycles?${query}`,
          token,
          undefined,
          "GET",
        );

        if (!motoRes.ok) {
          send({
            type: "error",
            message: getVehicleError(motoRes.status),
            status: motoRes.status,
          });
          controller.close();
          return;
        }

        const motorcycles = extractMotorcyclesList(data);
        let vehicleLimit = 1;
        if (
          existingRiderData &&
          typeof existingRiderData.vehicle_limit === "number" &&
          existingRiderData.vehicle_limit > 0
        ) {
          vehicleLimit = existingRiderData.vehicle_limit;
        }

        send({
          type: "meta",
          role: "rider",
          total: motorcycles.length,
          vehicleLimit,
          hasReachedLimit: motorcycles.length >= vehicleLimit,
        });

        for (let i = 0; i < motorcycles.length; i += 1) {
          if (request.signal.aborted) break;
          send({
            type: "item",
            vehicle: motorcycles[i],
            loaded: i + 1,
            total: motorcycles.length,
          });
        }

        send({
          type: "done",
          total: motorcycles.length,
        });
        controller.close();
      } catch {
        if (!request.signal.aborted) {
          send({
            type: "error",
            message: "Nao foi possivel conectar ao servidor.",
          });
        }
        try {
          controller.close();
        } catch {
          // stream já encerrado
        }
      }
    },
  });

  const res = new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });

  if (session.refreshed && session.newAccessToken) {
    applyAuthCookies(res, {
      accessToken: session.newAccessToken,
      refreshToken: session.newRefreshToken,
      role,
    });
  }

  return res;
}

async function resolveUserRole(request: NextRequest, token: string): Promise<UserRole> {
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

  try {
    const { response, data } = await callApiMe(token);
    if (response.ok && data) {
      return getUserRole(data);
    }
  } catch {
    // fallback
  }

  return "rider";
}

function extractMotorcyclesList(data: unknown): Array<Record<string, unknown>> {
  if (!data) return [];
  if (Array.isArray(data)) return data as Array<Record<string, unknown>>;
  if (typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as Array<Record<string, unknown>>;
    if (Array.isArray(obj.motorcycles)) return obj.motorcycles as Array<Record<string, unknown>>;
    if (Array.isArray(obj.items)) return obj.items as Array<Record<string, unknown>>;
  }
  return [];
}

function getPendingRider(request: NextRequest): PendingRider | null {
  const value = request.cookies.get(PENDING_RIDER_COOKIE)?.value;
  if (!value) return null;

  try {
    const pendingRider: unknown = JSON.parse(value);
    if (!pendingRider || typeof pendingRider !== "object") return null;

    const { id, name, date_of_birth, phone } = pendingRider as Record<string, unknown>;
    if (
      (typeof id !== "string" && typeof id !== "number") ||
      typeof name !== "string" ||
      typeof date_of_birth !== "string" ||
      typeof phone !== "string"
    ) {
      return null;
    }

    return { id: String(id), name, date_of_birth, phone };
  } catch {
    return null;
  }
}

function getId(data: Record<string, unknown> | null) {
  const id = data?.id;
  return typeof id === "string" || typeof id === "number" ? String(id) : null;
}

function getVehicleError(status: number) {
  if (status === 400 || status === 422) return "Confira os dados informados.";
  if (status === 401 || status === 403)
    return "Sua sessao nao permite esta operacao.";
  return "Nao foi possivel carregar os veiculos. Tente novamente.";
}
