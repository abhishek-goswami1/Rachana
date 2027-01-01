import type { CanvasDocument, CanvasItem, PersistedCanvasDocument } from '../../types/canvas';

export const CANVAS_STORAGE_KEY = 'rachana:canvas:v1';
const SCHEMA_VERSION = 1;

function createEmptyDocument(): CanvasDocument {
  return { items: {}, order: [] };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonNegativeNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isPositiveNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

function isValidPoints(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    value.length % 2 === 0 &&
    value.every((entry) => isFiniteNumber(entry))
  );
}

function isValidCanvasItem(value: unknown): value is CanvasItem {
  if (!isPlainObject(value)) {
    return false;
  }

  const { id, type, x, y, rotation, stroke, strokeWidth } = value;

  if (
    typeof id !== 'string' ||
    id.length === 0 ||
    !isFiniteNumber(x) ||
    !isFiniteNumber(y) ||
    !isFiniteNumber(rotation) ||
    typeof stroke !== 'string' ||
    !isPositiveNumber(strokeWidth)
  ) {
    return false;
  }

  switch (type) {
    case 'rect':
    case 'ellipse':
      return (
        isNonNegativeNumber(value.width) &&
        isNonNegativeNumber(value.height) &&
        typeof value.fill === 'string'
      );
    case 'line':
    case 'arrow':
    case 'pen':
      return isValidPoints(value.points);
    case 'text':
      return (
        typeof value.text === 'string' &&
        isPositiveNumber(value.width) &&
        isPositiveNumber(value.fontSize)
      );
    case 'sticky':
      return (
        typeof value.text === 'string' &&
        isPositiveNumber(value.width) &&
        isPositiveNumber(value.height) &&
        typeof value.fill === 'string' &&
        isPositiveNumber(value.fontSize)
      );
    default:
      return false;
  }
}

export function loadCanvasDocument(): CanvasDocument {
  if (typeof window === 'undefined') {
    return createEmptyDocument();
  }

  try {
    const raw = window.localStorage.getItem(CANVAS_STORAGE_KEY);
    if (!raw) {
      return createEmptyDocument();
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return createEmptyDocument();
    }

    // Safely ignore unrecognized or older schema versions.
    if (parsed.version !== SCHEMA_VERSION) {
      return createEmptyDocument();
    }

    if (!isPlainObject(parsed.items) || !Array.isArray(parsed.order)) {
      return createEmptyDocument();
    }

    const items: Record<string, CanvasItem> = {};
    for (const [key, value] of Object.entries(parsed.items)) {
      if (isValidCanvasItem(value) && value.id === key) {
        items[key] = value;
      }
    }

    const seen = new Set<string>();
    const order: string[] = [];

    for (const entry of parsed.order) {
      if (typeof entry === 'string' && entry in items && !seen.has(entry)) {
        seen.add(entry);
        order.push(entry);
      }
    }

    // Recover any valid items missing from the saved layer order.
    for (const id of Object.keys(items)) {
      if (!seen.has(id)) {
        seen.add(id);
        order.push(id);
      }
    }

    return { items, order };
  } catch {
    return createEmptyDocument();
  }
}

export function saveCanvasDocument(doc: CanvasDocument): void {
  if (typeof window === 'undefined') {
    return;
  }

  const payload: PersistedCanvasDocument = {
    version: SCHEMA_VERSION,
    items: doc.items,
    order: doc.order,
  };

  try {
    window.localStorage.setItem(CANVAS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors so drawing stays usable.
  }
}
