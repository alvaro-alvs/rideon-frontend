import test from "node:test";
import assert from "node:assert/strict";
import {
  groupRoundTrips,
  groupTripsByVehicle,
  isTimestampInRange,
  resolveDateFilterRange,
  type VehicleRef,
} from "./trip-grouping.ts";
import type { TripItem } from "./trip-format.ts";

const NOW = new Date(2026, 11, 19, 21, 30, 0); // 19/12/2026 21:30 local

function makeTrip(overrides: Partial<TripItem> & { id: string }): TripItem {
  const { id, ...rest } = overrides;
  return {
    id,
    motorcycle_id: "moto-1",
    vehicle_plate: "ABC-1234",
    vehicle_model: "Honda CG 160",
    status: "completed",
    started_at: "2026-12-19T11:00:00.000Z",
    ended_at: "2026-12-19T11:30:00.000Z",
    duration_seconds: 1800,
    distance_meters: 10000,
    max_speed: 65,
    avg_speed: 32,
    origin: {
      latitude: -23.5505,
      longitude: -46.6333,
      speed: 0,
      timestamp: "2026-12-19T11:00:00.000Z",
    },
    destination: {
      latitude: -23.5615,
      longitude: -46.6559,
      speed: 0,
      timestamp: "2026-12-19T11:30:00.000Z",
    },
    origin_address: "Praça da Sé, São Paulo",
    destination_address: "Av. Paulista, São Paulo",
    point_count: 45,
    created_at: "2026-12-19T11:30:00.000Z",
    updated_at: "2026-12-19T11:30:00.000Z",
    ...rest,
  };
}

test("resolveDateFilterRange handles today, yesterday, 7d, all, and custom ranges", () => {
  const allRange = resolveDateFilterRange("all", { from: "", to: "" }, NOW);
  assert.equal(allRange.from, undefined);
  assert.equal(allRange.to, undefined);

  const todayRange = resolveDateFilterRange("today", { from: "", to: "" }, NOW);
  assert.equal(todayRange.label, "Hoje (19/12/2026)");
  assert.ok(todayRange.from && todayRange.to);
  assert.equal(isTimestampInRange(new Date(2026, 11, 19, 8, 0, 0).toISOString(), todayRange), true);
  assert.equal(
    isTimestampInRange(new Date(2026, 11, 18, 23, 59, 0).toISOString(), todayRange),
    false,
  );

  const yesterdayRange = resolveDateFilterRange("yesterday", { from: "", to: "" }, NOW);
  assert.equal(yesterdayRange.label, "Ontem (18/12/2026)");
  assert.equal(
    isTimestampInRange(new Date(2026, 11, 18, 14, 0, 0).toISOString(), yesterdayRange),
    true,
  );
  assert.equal(
    isTimestampInRange(new Date(2026, 11, 19, 0, 1, 0).toISOString(), yesterdayRange),
    false,
  );

  // Reversed custom dates are normalized automatically
  const customRange = resolveDateFilterRange(
    "custom",
    { from: "2026-12-15", to: "2026-12-10" },
    NOW,
  );
  assert.equal(customRange.label, "10/12/2026 — 15/12/2026");
  assert.equal(
    isTimestampInRange(new Date(2026, 11, 12, 12, 0, 0).toISOString(), customRange),
    true,
  );
  assert.equal(
    isTimestampInRange(new Date(2026, 11, 16, 0, 1, 0).toISOString(), customRange),
    false,
  );
});

test("groupRoundTrips pairs consecutive A->B and B->A trips into a round_trip entry", () => {
  const outbound = makeTrip({
    id: "trip-ida",
    started_at: "2026-12-19T11:00:00.000Z",
    ended_at: "2026-12-19T11:25:00.000Z",
    distance_meters: 8200,
    duration_seconds: 1500,
    origin: { latitude: -23.5505, longitude: -46.6333, speed: 0, timestamp: "2026-12-19T11:00:00.000Z" },
    destination: { latitude: -23.5615, longitude: -46.6559, speed: 0, timestamp: "2026-12-19T11:25:00.000Z" },
  });

  // Return starts ~100m from outbound destination and finishes ~80m from outbound origin
  const returnTrip = makeTrip({
    id: "trip-volta",
    started_at: "2026-12-19T15:00:00.000Z",
    ended_at: "2026-12-19T15:30:00.000Z",
    distance_meters: 8500,
    duration_seconds: 1800,
    origin: { latitude: -23.5621, longitude: -46.6562, speed: 0, timestamp: "2026-12-19T15:00:00.000Z" },
    destination: { latitude: -23.5509, longitude: -46.6338, speed: 0, timestamp: "2026-12-19T15:30:00.000Z" },
    origin_address: "Av. Paulista, São Paulo",
    destination_address: "Praça da Sé, São Paulo",
  });

  // Pass newest-first (as API returns)
  const entries = groupRoundTrips([returnTrip, outbound], true);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].kind, "round_trip");
  if (entries[0].kind === "round_trip") {
    assert.equal(entries[0].outbound.id, "trip-ida");
    assert.equal(entries[0].returnTrip.id, "trip-volta");
    assert.equal(entries[0].totalDistanceMeters, 16700);
    assert.equal(entries[0].totalDurationSeconds, 3300);
    assert.equal(entries[0].dwellSeconds, 12900); // 3h35m
  }

  // When disabled, returns 2 single entries newest-first
  const ungrouped = groupRoundTrips([outbound, returnTrip], false);
  assert.equal(ungrouped.length, 2);
  assert.equal(ungrouped[0].kind, "single");
  assert.equal(ungrouped[0].id, "trip-volta");
  assert.equal(ungrouped[1].id, "trip-ida");
});

test("groupRoundTrips does not pair unrelated destinations or closed-loop trips", () => {
  const tripA = makeTrip({
    id: "trip-a",
    started_at: "2026-12-19T08:00:00.000Z",
    ended_at: "2026-12-19T08:20:00.000Z",
    origin: { latitude: -23.5505, longitude: -46.6333, speed: 0, timestamp: "2026-12-19T08:00:00.000Z" },
    destination: { latitude: -23.5615, longitude: -46.6559, speed: 0, timestamp: "2026-12-19T08:20:00.000Z" },
  });

  // Goes to a completely different third place C
  const tripB = makeTrip({
    id: "trip-b",
    started_at: "2026-12-19T09:00:00.000Z",
    ended_at: "2026-12-19T09:30:00.000Z",
    origin: { latitude: -23.5615, longitude: -46.6559, speed: 0, timestamp: "2026-12-19T09:00:00.000Z" },
    destination: { latitude: -23.6000, longitude: -46.7000, speed: 0, timestamp: "2026-12-19T09:30:00.000Z" },
    origin_address: "Av. Paulista, São Paulo",
    destination_address: "Morumbi, São Paulo",
  });

  const entries = groupRoundTrips([tripA, tripB], true);
  assert.equal(entries.length, 2);
  assert.equal(entries[0].kind, "single");
  assert.equal(entries[1].kind, "single");

  // Two closed loops at the same base should not pair as ida e volta
  const loop1 = makeTrip({
    id: "loop-1",
    started_at: "2026-12-19T10:00:00.000Z",
    ended_at: "2026-12-19T10:20:00.000Z",
    origin: { latitude: -23.5505, longitude: -46.6333, speed: 0, timestamp: "2026-12-19T10:00:00.000Z" },
    destination: { latitude: -23.5506, longitude: -46.6334, speed: 0, timestamp: "2026-12-19T10:20:00.000Z" },
  });
  const loop2 = makeTrip({
    id: "loop-2",
    started_at: "2026-12-19T11:00:00.000Z",
    ended_at: "2026-12-19T11:20:00.000Z",
    origin: { latitude: -23.5505, longitude: -46.6333, speed: 0, timestamp: "2026-12-19T11:00:00.000Z" },
    destination: { latitude: -23.5506, longitude: -46.6334, speed: 0, timestamp: "2026-12-19T11:20:00.000Z" },
  });
  const loopEntries = groupRoundTrips([loop1, loop2], true);
  assert.equal(loopEntries.length, 2);
  assert.equal(loopEntries[0].kind, "single");
  assert.equal(loopEntries[1].kind, "single");
});

test("groupTripsByVehicle separates trips by vehicle and aggregates stats", () => {
  const vehicles: VehicleRef[] = [
    { id: "moto-1", nickname: "Moto Trabalho", license_plate: "ABC-1234", brand: "Honda", model: "CG 160" },
    { id: "moto-2", license_plate: "XYZ-9876", brand: "Yamaha", model: "Fazer 250" },
  ];

  const m1Ida = makeTrip({
    id: "m1-ida",
    motorcycle_id: "moto-1",
    started_at: "2026-12-19T08:00:00.000Z",
    ended_at: "2026-12-19T08:30:00.000Z",
    distance_meters: 5000,
    duration_seconds: 1800,
  });
  const m1Volta = makeTrip({
    id: "m1-volta",
    motorcycle_id: "moto-1",
    started_at: "2026-12-19T12:00:00.000Z",
    ended_at: "2026-12-19T12:30:00.000Z",
    distance_meters: 5200,
    duration_seconds: 1800,
    origin: m1Ida.destination,
    destination: m1Ida.origin,
    origin_address: m1Ida.destination_address,
    destination_address: m1Ida.origin_address,
  });
  const m2Trip = makeTrip({
    id: "m2-1",
    motorcycle_id: "moto-2",
    vehicle_plate: "XYZ-9876",
    started_at: "2026-12-19T14:00:00.000Z",
    ended_at: "2026-12-19T14:20:00.000Z",
    distance_meters: 7000,
    duration_seconds: 1200,
  });

  const groups = groupTripsByVehicle([m1Ida, m2Trip, m1Volta], vehicles, true);
  assert.equal(groups.length, 2);
  // moto-2 has the latest trip (14:20), so it comes first
  assert.equal(groups[0].vehicleId, "moto-2");
  assert.equal(groups[0].vehicleLabel, "Yamaha Fazer 250");
  assert.equal(groups[0].rawTripCount, 1);
  assert.equal(groups[0].roundTripCount, 0);

  assert.equal(groups[1].vehicleId, "moto-1");
  assert.equal(groups[1].vehicleLabel, "Moto Trabalho");
  assert.equal(groups[1].rawTripCount, 2);
  assert.equal(groups[1].roundTripCount, 1);
  assert.equal(groups[1].entries.length, 1);
  assert.equal(groups[1].totalDistanceMeters, 10200);
});
