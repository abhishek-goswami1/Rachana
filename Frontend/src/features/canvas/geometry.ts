import type Konva from 'konva';
import type { Bounds, CanvasItem, Point, Viewport } from '../../types/canvas';

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4;
export const ZOOM_PRESETS = [0.1, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

export function createItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Converts a Stage pointer location into world coordinates using the inverse
 * Stage transform, keeping drawing and hit-testing accurate under zoom/pan.
 */
export function getPointerWorldPosition(stage: Konva.Stage): Point | null {
  const pointer = stage.getPointerPosition();
  if (!pointer) {
    return null;
  }

  const inverse = stage.getAbsoluteTransform().copy().invert();
  return inverse.point(pointer);
}

/**
 * Converts browser client coordinates into world coordinates relative to the Stage container.
 */
export function clientToWorld(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  viewport: Viewport,
): Point {
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  return {
    x: (sx - viewport.x) / viewport.scale,
    y: (sy - viewport.y) / viewport.scale,
  };
}

export function clampZoom(scale: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, scale));
}

export function zoomAtPoint(viewport: Viewport, targetScale: number, screenPoint: Point): Viewport {
  const scale = clampZoom(targetScale);
  const worldPoint = {
    x: (screenPoint.x - viewport.x) / viewport.scale,
    y: (screenPoint.y - viewport.y) / viewport.scale,
  };

  return {
    scale,
    x: screenPoint.x - worldPoint.x * scale,
    y: screenPoint.y - worldPoint.y * scale,
  };
}

export function getNextZoomLevel(currentScale: number, direction: 'in' | 'out'): number {
  const epsilon = 0.001;
  if (direction === 'in') {
    const next = ZOOM_PRESETS.find((preset) => preset > currentScale + epsilon);
    return next ?? MAX_ZOOM;
  }
  for (let i = ZOOM_PRESETS.length - 1; i >= 0; i -= 1) {
    if (ZOOM_PRESETS[i] < currentScale - epsilon) {
      return ZOOM_PRESETS[i];
    }
  }
  return MIN_ZOOM;
}

export function normalizeRectBounds(start: Point, end: Point): Bounds {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

export function createLineGeometry(
  start: Point,
  end: Point,
): { x: number; y: number; points: number[] } {
  return {
    x: start.x,
    y: start.y,
    points: [0, 0, end.x - start.x, end.y - start.y],
  };
}

export function getSegmentLength(points: number[]): number {
  if (points.length < 4) {
    return 0;
  }
  const dx = points[points.length - 2] - points[0];
  const dy = points[points.length - 1] - points[1];
  return Math.hypot(dx, dy);
}

/**
 * Shifts a flat array of world-space points so its bounding-box top-left sits at (0, 0).
 */
export function normalizePointsToOrigin(worldPoints: number[]): {
  x: number;
  y: number;
  points: number[];
} {
  if (worldPoints.length < 2) {
    return { x: 0, y: 0, points: [] };
  }

  let minX = Infinity;
  let minY = Infinity;

  for (let i = 0; i < worldPoints.length; i += 2) {
    const px = worldPoints[i];
    const py = worldPoints[i + 1];
    if (px < minX) minX = px;
    if (py < minY) minY = py;
  }

  const relativePoints: number[] = new Array(worldPoints.length);
  for (let i = 0; i < worldPoints.length; i += 2) {
    relativePoints[i] = worldPoints[i] - minX;
    relativePoints[i + 1] = worldPoints[i + 1] - minY;
  }

  // Ensure a single-point tap still renders a visible round dot.
  if (relativePoints.length === 2) {
    relativePoints.push(0.01, 0.01);
  }

  return {
    x: minX,
    y: minY,
    points: relativePoints,
  };
}

function getBoundsFromCorners(corners: Point[], padding = 0): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const corner of corners) {
    if (corner.x < minX) minX = corner.x;
    if (corner.y < minY) minY = corner.y;
    if (corner.x > maxX) maxX = corner.x;
    if (corner.y > maxY) maxY = corner.y;
  }

  return {
    x: minX - padding,
    y: minY - padding,
    width: maxX - minX + padding * 2,
    height: maxY - minY + padding * 2,
  };
}

function rotatePoint(point: Point, origin: Point, degrees: number): Point {
  if (degrees === 0) {
    return point;
  }
  const rad = (degrees * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  return {
    x: origin.x + dx * cos - dy * sin,
    y: origin.y + dx * sin + dy * cos,
  };
}

export function getItemBounds(item: CanvasItem): Bounds {
  const halfStroke = item.strokeWidth / 2;

  if (item.type === 'rect' || item.type === 'sticky') {
    const padding = item.type === 'sticky' ? 0 : halfStroke;
    const origin = { x: item.x, y: item.y };
    const corners = [
      { x: item.x, y: item.y },
      { x: item.x + item.width, y: item.y },
      { x: item.x + item.width, y: item.y + item.height },
      { x: item.x, y: item.y + item.height },
    ].map((corner) => rotatePoint(corner, origin, item.rotation));
    return getBoundsFromCorners(corners, padding);
  }

  if (item.type === 'text') {
    const lineCount = Math.max(1, item.text.split('\n').length);
    const estimatedHeight = Math.max(item.fontSize * 1.35, lineCount * item.fontSize * 1.35);
    const origin = { x: item.x, y: item.y };
    const corners = [
      { x: item.x, y: item.y },
      { x: item.x + item.width, y: item.y },
      { x: item.x + item.width, y: item.y + estimatedHeight },
      { x: item.x, y: item.y + estimatedHeight },
    ].map((corner) => rotatePoint(corner, origin, item.rotation));
    return getBoundsFromCorners(corners, 0);
  }

  if (item.type === 'ellipse') {
    const center = { x: item.x + item.width / 2, y: item.y + item.height / 2 };
    const corners = [
      { x: item.x, y: item.y },
      { x: item.x + item.width, y: item.y },
      { x: item.x + item.width, y: item.y + item.height },
      { x: item.x, y: item.y + item.height },
    ].map((corner) => rotatePoint(corner, center, item.rotation));
    return getBoundsFromCorners(corners, halfStroke);
  }

  const origin = { x: item.x, y: item.y };
  const worldCorners: Point[] = [];
  for (let i = 0; i < item.points.length; i += 2) {
    worldCorners.push(
      rotatePoint(
        { x: item.x + item.points[i], y: item.y + item.points[i + 1] },
        origin,
        item.rotation,
      ),
    );
  }

  if (worldCorners.length === 0) {
    return { x: item.x, y: item.y, width: 0, height: 0 };
  }

  return getBoundsFromCorners(worldCorners, halfStroke);
}

export function boundsIntersect(a: Bounds, b: Bounds): boolean {
  return (
    a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y
  );
}
