import { describe, expect, it } from "vitest";
import { computeCoachmarkLayout } from "../tour-layout";

describe("tour-layout coachmark engine", () => {
  it("places floating popover below a top-area target with upward pointer arrow", () => {
    const res = computeCoachmarkLayout({
      targetRect: { top: 80, left: 200, width: 320, height: 120 },
      viewportWidth: 1280,
      viewportHeight: 800,
      preferredPlacement: "bottom",
    });

    expect(res.placement).toBe("bottom");
    expect(res.spotlight).not.toBeNull();
    expect(res.cardTop).toBeGreaterThan(200);
    expect(res.arrow?.side).toBe("top");
    expect(res.arrow?.offsetPx).toBeGreaterThanOrEqual(28);
  });

  it("flips popover above a bottom-area target with downward pointer arrow", () => {
    const res = computeCoachmarkLayout({
      targetRect: { top: 620, left: 200, width: 320, height: 120 },
      viewportWidth: 1280,
      viewportHeight: 800,
      preferredPlacement: "bottom",
    });

    expect(res.placement).toBe("top");
    expect(res.cardTop).toBeLessThan(620);
    expect(res.arrow?.side).toBe("bottom");
  });

  it("clamps popover cleanly inside a narrow 360px mobile viewport", () => {
    const res = computeCoachmarkLayout({
      targetRect: { top: 100, left: 260, width: 80, height: 40 },
      viewportWidth: 360,
      viewportHeight: 740,
      preferredPlacement: "right",
    });

    expect(res.cardLeft).toBeGreaterThanOrEqual(12);
    expect(res.cardLeft + res.cardWidth).toBeLessThanOrEqual(360 - 12);
    expect(res.placement === "bottom" || res.placement === "top").toBe(true);
  });

  it("falls back to centered layout when no target rect is visible", () => {
    const res = computeCoachmarkLayout({
      targetRect: null,
      viewportWidth: 1024,
      viewportHeight: 768,
    });

    expect(res.placement).toBe("center");
    expect(res.spotlight).toBeNull();
    expect(res.arrow).toBeNull();
  });
});
