import { act, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppChrome } from "../../components/AppChrome";
import { renderWithQuery } from "../../test/render";
import { syncState, trackWrite, useSyncState } from "../useSync";

const setOnline = (online: boolean) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  window.dispatchEvent(new Event(online ? "online" : "offline"));
};

afterEach(() => vi.restoreAllMocks());

describe("syncState", () => {
  it("puts offline first, then saving, then synced", () => {
    expect(syncState(false, 2)).toBe("offline");
    expect(syncState(true, 1)).toBe("saving");
    expect(syncState(true, 0)).toBe("synced");
  });
});

describe("useSyncState", () => {
  it("is saving until all tracked writes settle, failed ones too", async () => {
    const { result } = renderHook(() => useSyncState());
    expect(result.current).toBe("synced");
    let finish!: () => void;
    let fail!: (e: Error) => void;
    let one!: Promise<void>;
    let two!: Promise<void>;
    act(() => {
      one = trackWrite(new Promise<void>((resolve) => (finish = resolve)));
      two = trackWrite(new Promise<void>((_, reject) => (fail = reject)));
    });
    expect(result.current).toBe("saving");
    await act(async () => {
      finish();
      await one;
    });
    expect(result.current).toBe("saving");
    await act(async () => {
      fail(new Error("nope"));
      await two.catch(() => {});
    });
    expect(result.current).toBe("synced");
  });

  it("follows the browser going offline and back", () => {
    const { result } = renderHook(() => useSyncState());
    act(() => setOnline(false));
    expect(result.current).toBe("offline");
    act(() => setOnline(true));
    expect(result.current).toBe("synced");
  });
});

describe("the sync capsule", () => {
  it("names the state in the header", () => {
    renderWithQuery(<AppChrome inlayName="Descent" loading={false} onSearch={() => {}} />);
    const capsule = screen.getByRole("status", { name: "Sync" });
    expect(capsule).toHaveTextContent("Synced to cloud");
    act(() => setOnline(false));
    expect(capsule).toHaveTextContent("Offline · Saved");
    expect(capsule).toHaveAttribute("data-state", "offline");
  });
});
