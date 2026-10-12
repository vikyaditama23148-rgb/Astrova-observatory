import { describe, expect, it } from "vitest";
import { CLICK_MAX_DRAG_PX, INITIAL_VIEW, isDragClick, viewReducer } from "@/lib/camera/states";

describe("selecting the planet that is already focused", () => {
  it("returns the very same state object, so the camera fly-to is not restarted (and the user's zoom survives)", () => {
    const focused = viewReducer(INITIAL_VIEW, { type: "select", planetId: "earth" });
    const again = viewReducer(focused, { type: "select", planetId: "earth" });
    expect(again).toBe(focused);
  });

  it("still moves to a different planet", () => {
    const earth = viewReducer(INITIAL_VIEW, { type: "select", planetId: "earth" });
    const mars = viewReducer(earth, { type: "select", planetId: "mars" });
    expect(mars).toEqual({ mode: "PLANET_FOCUS", planetId: "mars" });
    expect(mars).not.toBe(earth);
  });

  it("selects again after returning to the solar system", () => {
    const earth = viewReducer(INITIAL_VIEW, { type: "select", planetId: "earth" });
    const back = viewReducer(earth, { type: "reset" });
    const again = viewReducer(back, { type: "select", planetId: "earth" });
    expect(again).toEqual({ mode: "PLANET_FOCUS", planetId: "earth" });
  });
});

describe("click versus drag", () => {
  it("treats a pointer that barely moved as a click", () => {
    expect(isDragClick(0)).toBe(false);
    expect(isDragClick(CLICK_MAX_DRAG_PX)).toBe(false);
  });
  it("treats real pointer travel (rotating the camera) as a drag, not a selection", () => {
    expect(isDragClick(CLICK_MAX_DRAG_PX + 1)).toBe(true);
    expect(isDragClick(120)).toBe(true);
  });
});