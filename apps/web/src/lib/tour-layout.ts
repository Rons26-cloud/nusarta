/**
 * Pure geometry engine for NUSARTA's interactive spotlight coachmark tour.
 * Positions a floating popover card + directional arrow pointer pointing straight
 * at any real highlighted DOM element while clamping safely inside the viewport.
 */

export type TourPlacement = "bottom" | "top" | "right" | "left" | "center";

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export interface CoachmarkLayout {
  placement: TourPlacement;
  spotlight: RectBox | null;
  cardTop: number;
  cardLeft: number;
  cardWidth: number;
  arrow: {
    side: "top" | "bottom" | "left" | "right";
    offsetPx: number;
  } | null;
}

function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.max(min, Math.min(max, val));
}

export function computeCoachmarkLayout(params: {
  targetRect: RectBox | null;
  viewportWidth: number;
  viewportHeight: number;
  preferredPlacement?: Exclude<TourPlacement, "center">;
  desiredCardWidth?: number;
  estimatedCardHeight?: number;
  spotlightPadding?: number;
  gap?: number;
}): CoachmarkLayout {
  const {
    targetRect,
    viewportWidth,
    viewportHeight,
    preferredPlacement = "bottom",
    desiredCardWidth = 370,
    estimatedCardHeight = 290,
    spotlightPadding = 8,
    gap = 16,
  } = params;

  const margin = 12;
  const cardWidth = Math.min(desiredCardWidth, Math.max(260, viewportWidth - margin * 2));
  const cardHeight = Math.min(estimatedCardHeight, Math.max(200, viewportHeight - margin * 2));

  if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) {
    return {
      placement: "center",
      spotlight: null,
      cardLeft: Math.round((viewportWidth - cardWidth) / 2),
      cardTop: Math.round(clamp((viewportHeight - cardHeight) / 2, margin, viewportHeight - cardHeight - margin)),
      cardWidth,
      arrow: null,
    };
  }

  const spotlight: RectBox = {
    top: Math.max(4, targetRect.top - spotlightPadding),
    left: Math.max(4, targetRect.left - spotlightPadding),
    width: Math.min(viewportWidth - 8, targetRect.width + spotlightPadding * 2),
    height: Math.min(viewportHeight - 8, targetRect.height + spotlightPadding * 2),
  };

  const spaceBottom = viewportHeight - (spotlight.top + spotlight.height) - margin;
  const spaceTop = spotlight.top - margin;
  const spaceRight = viewportWidth - (spotlight.left + spotlight.width) - margin;
  const spaceLeft = spotlight.left - margin;

  const fits = (p: Exclude<TourPlacement, "center">): boolean => {
    if (p === "bottom") return spaceBottom >= cardHeight + gap;
    if (p === "top") return spaceTop >= cardHeight + gap;
    if (p === "right") return spaceRight >= cardWidth + gap;
    return spaceLeft >= cardWidth + gap;
  };

  const order: Array<Exclude<TourPlacement, "center">> = [
    preferredPlacement,
    "bottom",
    "top",
    "right",
    "left",
  ].filter((v, idx, arr) => arr.indexOf(v) === idx) as Array<Exclude<TourPlacement, "center">>;

  let chosen: Exclude<TourPlacement, "center"> =
    order.find((p) => fits(p)) ??
    (spaceBottom >= spaceTop ? "bottom" : "top");

  // On narrow screens (< 640px), strongly prefer vertical placement so card stays full-width & readable
  if (viewportWidth < 640 && (chosen === "left" || chosen === "right")) {
    chosen = spaceBottom >= spaceTop ? "bottom" : "top";
  }

  const targetCenterX = spotlight.left + spotlight.width / 2;
  const targetCenterY = spotlight.top + spotlight.height / 2;

  let cardLeft = margin;
  let cardTop = margin;
  let arrowSide: "top" | "bottom" | "left" | "right" = "top";
  let arrowOffsetPx = cardWidth / 2;

  if (chosen === "bottom") {
    cardLeft = clamp(targetCenterX - cardWidth / 2, margin, viewportWidth - cardWidth - margin);
    cardTop = clamp(
      spotlight.top + spotlight.height + gap,
      margin,
      viewportHeight - cardHeight - margin,
    );
    arrowSide = "top";
    arrowOffsetPx = clamp(targetCenterX - cardLeft, 28, cardWidth - 28);
  } else if (chosen === "top") {
    cardLeft = clamp(targetCenterX - cardWidth / 2, margin, viewportWidth - cardWidth - margin);
    cardTop = clamp(
      spotlight.top - cardHeight - gap,
      margin,
      viewportHeight - cardHeight - margin,
    );
    arrowSide = "bottom";
    arrowOffsetPx = clamp(targetCenterX - cardLeft, 28, cardWidth - 28);
  } else if (chosen === "right") {
    cardLeft = clamp(
      spotlight.left + spotlight.width + gap,
      margin,
      viewportWidth - cardWidth - margin,
    );
    cardTop = clamp(targetCenterY - cardHeight / 2, margin, viewportHeight - cardHeight - margin);
    arrowSide = "left";
    arrowOffsetPx = clamp(targetCenterY - cardTop, 28, cardHeight - 28);
  } else {
    cardLeft = clamp(
      spotlight.left - cardWidth - gap,
      margin,
      viewportWidth - cardWidth - margin,
    );
    cardTop = clamp(targetCenterY - cardHeight / 2, margin, viewportHeight - cardHeight - margin);
    arrowSide = "right";
    arrowOffsetPx = clamp(targetCenterY - cardTop, 28, cardHeight - 28);
  }

  return {
    placement: chosen,
    spotlight,
    cardTop: Math.round(cardTop),
    cardLeft: Math.round(cardLeft),
    cardWidth: Math.round(cardWidth),
    arrow: {
      side: arrowSide,
      offsetPx: Math.round(arrowOffsetPx),
    },
  };
}
