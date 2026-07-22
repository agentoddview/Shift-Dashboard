import { describe, expect, it } from "vitest";
import type { ShiftTimetableBlock, ShiftTimetableTrip } from "../shifts";
import {
  buildTimetableBoardGroups,
  mergeTimetableTripDetail,
  representativeTripForBlock,
  tripsForTimetableBlock,
} from "./timetableBoard";

const trip = (overrides: Partial<ShiftTimetableTrip>): ShiftTimetableTrip => ({
  id: overrides.id ?? 1,
  routeCode: "1040",
  routeFamily: "104",
  status: "scheduled",
  scheduledDepartureAt: "2026-07-22T20:00:00.000Z",
  version: 1,
  ...overrides,
});

const block = (overrides: Partial<ShiftTimetableBlock>): ShiftTimetableBlock => ({
  id: overrides.id ?? 10,
  publicId: "block_10",
  status: "unassigned",
  version: 1,
  ...overrides,
});

describe("timetable board presentation", () => {
  it("counts one unassigned departure per block instead of every future trip", () => {
    const trips = [
      trip({ id: 1, blockDatabaseId: 10, scheduledDepartureAt: "2026-07-22T20:00:00.000Z" }),
      trip({ id: 2, blockDatabaseId: 10, scheduledDepartureAt: "2026-07-22T20:30:00.000Z" }),
      trip({ id: 3, blockDatabaseId: 11, scheduledDepartureAt: "2026-07-22T20:15:00.000Z" }),
    ];
    const groups = buildTimetableBoardGroups(trips, [block({ id: 10 }), block({ id: 11, publicId: "block_11" })]);

    expect(groups.needsOperator).toEqual([1, 3]);
    expect(groups.upcoming).toEqual([1, 3, 2]);
  });

  it("shows one representative row for an attention block", () => {
    const trips = [
      trip({ id: 1, blockDatabaseId: 10, status: "active", operatorRobloxUserId: 20 }),
      trip({ id: 2, blockDatabaseId: 10, scheduledDepartureAt: "2026-07-22T20:30:00.000Z", operatorRobloxUserId: 20 }),
    ];
    const groups = buildTimetableBoardGroups(trips, [block({ id: 10, status: "attention", currentTripId: 1, operatorRobloxUserId: 20 })]);

    expect(groups.attention).toEqual([1]);
  });

  it("orders every trip in a block and selects its current trip", () => {
    const trips = [
      trip({ id: 2, blockDatabaseId: 10, scheduledDepartureAt: "2026-07-22T20:30:00.000Z" }),
      trip({ id: 1, blockDatabaseId: 10, scheduledDepartureAt: "2026-07-22T20:00:00.000Z" }),
    ];
    const selectedBlock = block({ currentTripId: 2, tripIds: [1, 2] });

    expect(tripsForTimetableBlock(trips, selectedBlock).map((item) => item.id)).toEqual([1, 2]);
    expect(representativeTripForBlock(trips, selectedBlock)?.id).toBe(2);
  });

  it("keeps detailed live fields ahead of an older board summary", () => {
    const summary = trip({ id: 1, currentStop: "Sullivan", deviationSeconds: -3600 });
    const detail = trip({ id: 1, currentStop: "Alford@Main", deviationSeconds: 17, stops: [] });

    expect(mergeTimetableTripDetail(summary, detail)).toMatchObject({
      currentStop: "Alford@Main",
      deviationSeconds: 17,
      stops: [],
    });
  });
});
