import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type {
  ShiftConversationMessage,
  ShiftOperatorStateEnvelope,
  ShiftTimetableTrip,
} from "../shifts";
import { OperatorConversation } from "./OperatorConversation";
import { applicableHold, canPollOperatorTrail, stateCopy, TripSummary } from "./OperatorWorkspace";

const now = Date.parse("2026-07-20T14:00:00.000Z");

function trip(overrides: Partial<ShiftTimetableTrip> = {}): ShiftTimetableTrip {
  return {
    id: "trip-1",
    routeCode: "1061",
    routeFamily: "106",
    status: "active",
    scheduledDepartureAt: "2026-07-20T13:55:00.000Z",
    version: 1,
    ...overrides,
  };
}

function envelope(currentTrip: ShiftTimetableTrip, overrides: Partial<ShiftOperatorStateEnvelope> = {}): ShiftOperatorStateEnvelope {
  return {
    availability: "online",
    operatorState: "active_trip",
    serverTime: "2026-07-20T14:00:00.000Z",
    displayTimezone: { id: "America/New_York", label: "Eastern Time", abbreviation: "EDT" },
    shift: null,
    server: null,
    presence: { robloxUserId: 42, currentStopCode: currentTrip.currentStop || null },
    bus: null,
    routeAssignment: null,
    timetable: { serviceState: "active", version: 1, currentTrip, followingTrip: null, history: [] },
    conversation: { unreadCount: 0, hasUnreadAlert: false, lastMessage: null },
    hubDeepLink: null,
    ...overrides,
  };
}

describe("operator next action", () => {
  it("opens the operator timetable from the following-trip schedule card", () => {
    const onOpenTimetable = vi.fn();
    render(<TripSummary trip={trip({ routeCode: "1053" })} label="Following trip" onOpenTimetable={onOpenTimetable} />);

    fireEvent.click(screen.getByRole("button", { name: /following trip/i }));
    expect(onOpenTimetable).toHaveBeenCalledTimes(1);
  });

  it("pairs a next-stop title with that stop's scheduled time", () => {
    const data = envelope(trip({
      currentStop: "Lebanon@Salem",
      nextStop: "Salem@Rockwell",
      nextStopScheduledAt: "2026-07-20T14:03:00.000Z",
      nextTimepoint: "Centre@Jackson",
      nextTimepointScheduledAt: "2026-07-20T14:09:00.000Z",
    }));

    const copy = stateCopy("active_trip", data, now);
    expect(copy.title).toBe("Salem@Rockwell");
    expect(copy.scheduled).toBe("2026-07-20T14:03:00.000Z");
  });

  it("uses the current hold stop and hold time when a hold applies", () => {
    const data = envelope(trip({
      currentStop: "Lebanon@Salem",
      currentStopSequence: 5,
      nextStop: "Salem@Rockwell",
      nextStopScheduledAt: "2026-07-20T14:03:00.000Z",
      holdAtStop: "Lebanon@Salem",
      holdStopSequence: 5,
      holdUntil: "2026-07-20T14:02:00.000Z",
    }));

    const copy = stateCopy("active_trip", data, now);
    expect(copy.title).toBe("Lebanon@Salem");
    expect(copy.scheduled).toBe("2026-07-20T14:02:00.000Z");
    expect(copy.instruction).toContain("HOLD");
  });

  it("does not retain a hold from a stale stop sequence after the live stop advances", () => {
    const activeTrip = trip({
      currentStop: "Lebanon@Cherry",
      currentStopSequence: 3,
      holdAtStop: "Lebanon@Cherry",
      holdStopSequence: 3,
      holdUntil: "2026-07-20T14:02:00.000Z",
    });

    expect(applicableHold(activeTrip, "Lebanon@Salem")).toBeNull();
  });

  it("keeps the exact waiting-for-dispatch instruction", () => {
    const data = envelope(trip(), { operatorState: "waiting_for_dispatch" });
    expect(stateCopy("waiting_for_dispatch", data, now).title).toBe("Dispatcher must select route");
  });

  it("shows the server-preparation action during a starting shift", () => {
    const data = envelope(trip(), { availability: "starting", operatorState: "not_present" });
    const copy = stateCopy("not_present", data, now);
    expect(copy.title).toBe("Lower Mystic is preparing");
    expect(copy.action).toBe("join");
    expect(copy.scheduled).toBeNull();
  });

  it("removes schedule adherence from Free Drive", () => {
    const data = envelope(trip({ currentStop: "Airport" }), {
      operatorState: "free_drive",
      presence: { robloxUserId: 42, currentStopCode: "Airport", freedriveEnabled: true },
    });
    const copy = stateCopy("free_drive", data, now);
    expect(copy.title).toBe("Airport");
    expect(copy.scheduled).toBeNull();
    expect(copy.eta).toBeNull();
    expect(copy.deviation).toBeNull();
    expect(copy.instruction).toContain("no timetable adherence");
  });

  it("polls trails only for a fresh, route-capable Bus Operator", () => {
    const active = envelope(trip(), {
      operatorState: "active_trip",
      presence: { robloxUserId: 42, team: "Bus Operator" },
    });
    expect(canPollOperatorTrail(active, null)).toBe(true);
    expect(canPollOperatorTrail({ ...active, operatorState: "wrong_team", presence: { robloxUserId: 42, team: "Passenger" } }, null)).toBe(false);
    expect(canPollOperatorTrail(active, "Network unavailable")).toBe(false);
    expect(canPollOperatorTrail({ ...active, availability: "stale" }, null)).toBe(false);
  });
});

describe("operator conversation", () => {
  const baseProps = {
    messages: [] as ShiftConversationMessage[],
    operatorRobloxUserId: 42,
    loading: false,
    loadingHistory: false,
    hasMore: false,
    error: null,
    sending: false,
    canSend: true,
    avatarUrl: () => "/avatar.png",
    onLoadHistory: vi.fn(),
    onRetry: vi.fn(async () => undefined),
  };

  it("reuses the same idempotency key when a draft is retried", async () => {
    const onSend = vi.fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(undefined);
    render(<OperatorConversation {...baseProps} onSend={onSend} />);

    fireEvent.change(screen.getByPlaceholderText("Write to Dispatch…"), { target: { value: "Need assistance" } });
    fireEvent.click(screen.getByRole("button", { name: /^send$/i }));
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: /^send$/i }));
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(2));

    expect(onSend.mock.calls[1][0].clientMessageId).toBe(onSend.mock.calls[0][0].clientMessageId);
  });

  it("creates a new idempotency key when a failed draft is edited", async () => {
    const onSend = vi.fn().mockRejectedValue(new Error("offline"));
    render(<OperatorConversation {...baseProps} onSend={onSend} />);

    const composer = screen.getByPlaceholderText("Write to Dispatch…");
    fireEvent.change(composer, { target: { value: "Need assistance" } });
    fireEvent.click(screen.getByRole("button", { name: /^send$/i }));
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(1));
    fireEvent.change(composer, { target: { value: "Need a supervisor" } });
    fireEvent.click(screen.getByRole("button", { name: /^send$/i }));
    await waitFor(() => expect(onSend).toHaveBeenCalledTimes(2));

    expect(onSend.mock.calls[1][0].clientMessageId).not.toBe(onSend.mock.calls[0][0].clientMessageId);
  });

  it("renders a stored operator message as sent rather than perpetually sending", () => {
    const message: ShiftConversationMessage = {
      id: 9,
      conversationId: 1,
      shiftId: "shift-1",
      clientMessageId: "message-9",
      senderKind: "operator",
      senderRobloxUserId: 42,
      senderUsername: "sampleoperator",
      kind: "message",
      text: "Pulling over safely.",
      deliveryStatus: "stored",
      createdAt: "2026-07-20T14:00:00.000Z",
    };
    render(<OperatorConversation {...baseProps} messages={[message]} onSend={vi.fn(async () => undefined)} />);

    expect(screen.getByText("Sent")).toBeInTheDocument();
    expect(screen.queryByText("Sending")).not.toBeInTheDocument();
  });
});
