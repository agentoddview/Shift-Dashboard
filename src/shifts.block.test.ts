import { afterEach, describe, expect, it, vi } from "vitest";
import { getShiftDispatchTimetableBlock, shiftsConfig } from "./shifts";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("getShiftDispatchTimetableBlock", () => {
  it("requests the authoritative block endpoint and forwards cancellation", async () => {
    const controller = new AbortController();
    const payload = {
      block: { id: 73, publicId: "block-73", status: "active", version: 4 },
      trips: [{ id: 901, routeCode: "1053", routeFamily: "105", status: "active", scheduledDepartureAt: "2026-07-22T18:00:00.000Z" }],
      assignments: [{ id: 12, robloxUserId: 42, status: "applied" }],
      service: { id: 3, status: "active", version: 8 },
    };
    const fetchMock = vi.fn(async () => ({ ok: true, json: async () => payload } as Response));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getShiftDispatchTimetableBlock("shift / 1", 73, { signal: controller.signal });

    expect(fetchMock).toHaveBeenCalledWith(
      `${shiftsConfig.shiftsApiUrl}/shifts/shift%20%2F%201/dispatch/timetable/blocks/73`,
      expect.objectContaining({ method: "GET", credentials: "include", signal: controller.signal }),
    );
    expect(result).toBe(payload);
    expect(result.trips[0].id).toBe(901);
    expect(result.assignments[0].status).toBe("applied");
  });
});
