import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DockingPorts, FilamentLayer } from "../Filaments";

const a = { id: "a", x: 0, y: 0, w: 200, h: 100 };
const b = { id: "b", x: 400, y: 0, w: 200, h: 100 };

describe("FilamentLayer", () => {
  it("draws each link between tiles that exist, and pulses the new one", () => {
    const { container } = render(
      <FilamentLayer
        links={[
          { id: "l1", from: "a", to: "b" },
          { id: "l2", from: "a", to: "gone" },
        ]}
        tiles={[a, b]}
        draft={null}
        pulseId="l1"
      />,
    );
    const filament = screen.getByTestId("filament");
    expect(filament).toHaveAttribute("data-from", "a");
    expect(container.querySelector(".filament-line")).toHaveAttribute(
      "d",
      // Each end sits 3px inside the rim, in the middle of its pad.
      "M197 25 C 279.4 25, 320.6 25, 403 25",
    );
    expect(container.querySelector(".filament-pulse")).not.toBeNull();
    expect(container.querySelectorAll(".port-pad")).toHaveLength(2);
    expect(container.querySelectorAll(".port-core")).toHaveLength(2);
  });

  it("draws a draft to the pointer, or seated on its target", () => {
    const port = { side: "east" as const, x: 200, y: 25 };
    const { rerender } = render(
      <FilamentLayer
        links={[]}
        tiles={[a]}
        draft={{ from: a, port, to: { x: 300, y: 25 }, target: null }}
        pulseId={null}
      />,
    );
    expect(screen.getByTestId("filament-draft").getAttribute("d")).toMatch(/300 25$/);
    rerender(
      <FilamentLayer
        links={[]}
        tiles={[a, b]}
        draft={{ from: a, port, to: { x: 0, y: 0 }, target: b }}
        pulseId={null}
      />,
    );
    expect(screen.getByTestId("filament-draft").getAttribute("d")).toMatch(/400 25$/);
  });
});

describe("DockingPorts", () => {
  // jsdom has no active pointers to capture.
  beforeEach(() => {
    vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
  });

  it("shows eight ports and reports a drag from one, then the drop", () => {
    const onDrag = vi.fn();
    const onDrop = vi.fn();
    const { container } = render(<DockingPorts tile={a} onDrag={onDrag} onDrop={onDrop} />);
    const ports = container.querySelectorAll("[data-port-for='a']");
    expect(ports).toHaveLength(8);
    const port = ports[0]!;
    fireEvent.pointerDown(port, { button: 0, clientX: 5, clientY: 6 });
    fireEvent.pointerMove(port, { clientX: 50, clientY: 60 });
    fireEvent.pointerUp(port, { clientX: 70, clientY: 80 });
    expect(onDrag).toHaveBeenLastCalledWith(expect.objectContaining({ side: "north" }), {
      x: 50,
      y: 60,
    });
    expect(onDrop).toHaveBeenCalledWith({ x: 70, y: 80 });
    fireEvent.pointerMove(port, { clientX: 1, clientY: 1 });
    expect(onDrag).toHaveBeenCalledTimes(2);
  });

  it("ignores other buttons", () => {
    const onDrag = vi.fn();
    const { container } = render(<DockingPorts tile={a} onDrag={onDrag} onDrop={vi.fn()} />);
    fireEvent.pointerDown(container.querySelector(".port")!, { button: 2 });
    expect(onDrag).not.toHaveBeenCalled();
  });

  it("lights the port the pointer comes within 64px of", () => {
    const { container } = render(<DockingPorts tile={a} onDrag={vi.fn()} onDrop={vi.fn()} />);
    const ports = [...container.querySelectorAll<HTMLElement>(".port")];
    // jsdom has no layout: place each port where it sits, at zoom 1.
    ports.forEach((el) => {
      const x = parseFloat(el.style.left);
      const y = parseFloat(el.style.top);
      const across = el.dataset.side === "north" || el.dataset.side === "south";
      vi.spyOn(el, "getBoundingClientRect").mockReturnValue(
        new DOMRect(
          x - (across ? 17 : 7),
          y - (across ? 7 : 17),
          across ? 34 : 14,
          across ? 14 : 34,
        ),
      );
    });
    act(() => {
      window.dispatchEvent(new PointerEvent("pointermove", { clientX: 250, clientY: 25 }));
    });
    const lit = container.querySelector("[data-lit]") as HTMLElement;
    expect(lit.dataset.side).toBe("east");
    expect(lit.style.top).toBe("25px");
    act(() => {
      window.dispatchEvent(new PointerEvent("pointermove", { clientX: 900, clientY: 900 }));
    });
    expect(container.querySelector("[data-lit]")).toBeNull();
  });
});
