import { act, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { AccountUser } from "../auth";
import { JoinHubPage } from "./JoinHubPage";

const completeUser: AccountUser = {
  robloxUserId: 123,
  username: "sampleoperator",
  displayName: "Sample Operator",
  avatarUrl: null,
  discord: {
    id: "456",
    username: "sample",
    globalName: "Sample Dispatcher",
    serverDisplayName: null,
    avatarUrl: null,
  },
  permissions: { hasRoblox: true, hasDiscord: true },
};

describe("JoinHubPage", () => {
  it("opens the Shift Hub automatically for a complete account", () => {
    vi.useFakeTimers();
    const openHub = vi.fn();

    render(
      <JoinHubPage
        user={completeUser}
        accountComplete
        accountError={null}
        hubDeepLink="roblox://placeId=100829418338610"
        isLoading={false}
        theme="dark"
        onSetupAccount={vi.fn()}
        onOpenHub={openHub}
      />,
    );

    act(() => vi.advanceTimersByTime(350));
    expect(openHub).toHaveBeenCalledOnce();
    expect(openHub).toHaveBeenCalledWith("roblox://placeId=100829418338610");
    expect(screen.getByRole("button", { name: /open shift hub/i })).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("prompts an incomplete account instead of opening Roblox", () => {
    const setupAccount = vi.fn();
    const openHub = vi.fn();

    render(
      <JoinHubPage
        user={{ ...completeUser, discord: null, permissions: { hasRoblox: true, hasDiscord: false } }}
        accountComplete={false}
        accountError={null}
        hubDeepLink="roblox://placeId=100829418338610"
        isLoading={false}
        theme="dark"
        onSetupAccount={setupAccount}
        onOpenHub={openHub}
      />,
    );

    expect(setupAccount).toHaveBeenCalledOnce();
    expect(openHub).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: /complete your net account/i })).toBeInTheDocument();
    expect(screen.getByText("Discord account")).toBeInTheDocument();
  });
});
