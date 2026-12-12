import { fireEvent, render, screen } from "@testing-library/react";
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
      "M200 25 C 280 25, 320 25, 400 25",
    );
    expect(container.querySelector(".filament-pulse")).not.toBeNull();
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
});
