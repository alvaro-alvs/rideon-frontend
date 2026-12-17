import test from "node:test";
import assert from "node:assert/strict";
import { formatEventDateTime } from "./date-format.ts";

const NOW = new Date(2026, 11, 16, 22, 0, 0); // 16/12/2026 22:00 local

test("formats same-day timestamp as Hoje às HH:mm", () => {
  const sameDay = new Date(2026, 11, 16, 9, 5, 48);
  assert.equal(formatEventDateTime(sameDay, NOW), "Hoje às 09:05");
});

test("formats yesterday timestamp as Ontem às HH:mm", () => {
  const yesterday = new Date(2026, 11, 15, 21, 27, 48);
  assert.equal(formatEventDateTime(yesterday, NOW), "Ontem às 21:27");
});

test("formats two days ago as Anteontem às HH:mm", () => {
  const twoDaysAgo = new Date(2026, 11, 14, 14, 30, 0);
  assert.equal(formatEventDateTime(twoDaysAgo, NOW), "Anteontem às 14:30");
});

test("formats 3 to 6 days ago as Há N dias às HH:mm", () => {
  const threeDaysAgo = new Date(2026, 11, 13, 8, 15, 0);
  const sixDaysAgo = new Date(2026, 11, 10, 18, 0, 0);
  assert.equal(formatEventDateTime(threeDaysAgo, NOW), "Há 3 dias às 08:15");
  assert.equal(formatEventDateTime(sixDaysAgo, NOW), "Há 6 dias às 18:00");
});

test("formats 7+ days ago in the same year as DD/MM às HH:mm", () => {
  const sevenDaysAgo = new Date(2026, 11, 9, 7, 45, 0);
  assert.equal(formatEventDateTime(sevenDaysAgo, NOW), "09/12 às 07:45");
});

test("formats different year as DD/MM/YYYY às HH:mm", () => {
  const lastYear = new Date(2025, 10, 5, 16, 20, 0);
  assert.equal(formatEventDateTime(lastYear, NOW), "05/11/2025 às 16:20");
});

test("returns fallback for invalid dates", () => {
  assert.equal(formatEventDateTime("not-a-date", NOW), "--");
});
