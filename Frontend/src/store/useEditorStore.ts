import { create } from 'zustand';
import type { CanvasDocument, CanvasItem, DrawingStyle, ToolType, Viewport } from '../types/canvas';
import { createItemId } from '../features/canvas/geometry';
import { loadCanvasDocument, saveCanvasDocument } from '../features/canvas/persistence';

export const DEFAULT_DRAWING_STYLE: DrawingStyle = {
  stroke: '#1e293b',
  fill: 'transparent',
  strokeWidth: 2,
};

export const DEFAULT_VIEWPORT: Viewport = {
  x: 0,
  y: 0,
  scale: 1,
};

interface ItemPositionUpdate {
  id: string;
  x: number;
  y: number;
}

interface MutationOptions {
  recordHistory?: boolean;
}

const MAX_HISTORY = 100;

function createHistoryEntry(state: CanvasDocument, past: CanvasDocument[]): CanvasDocument[] {
  const snapshot: CanvasDocument = { items: state.items, order: state.order };
  const nextPast = [...past, snapshot];
  if (nextPast.length > MAX_HISTORY) {
    return nextPast.slice(nextPast.length - MAX_HISTORY);
  }
  return nextPast;
}

function appendHistorySnapshot(snapshot: CanvasDocument, past: CanvasDocument[]): CanvasDocument[] {
  const nextPast = [...past, snapshot];
  if (nextPast.length > MAX_HISTORY) {
    return nextPast.slice(nextPast.length - MAX_HISTORY);
  }
  return nextPast;
}

interface EditorState extends CanvasDocument {
  selectedIds: string[];
  activeTool: ToolType;
  style: DrawingStyle;
  viewport: Viewport;
  past: CanvasDocument[];
  future: CanvasDocument[];
  setActiveTool: (tool: ToolType) => void;
  setStroke: (stroke: string, options?: MutationOptions) => void;
  setFill: (fill: string, options?: MutationOptions) => void;
  setStrokeWidth: (strokeWidth: number, options?: MutationOptions) => void;
  setSelectedIds: (ids: string[]) => void;
  clearSelection: () => void;
  setViewport: (viewport: Viewport) => void;
  resetViewport: () => void;
  pushHistorySnapshot: (snapshot: CanvasDocument) => void;
  undo: () => void;
  redo: () => void;
  addItem: (item: CanvasItem, options?: MutationOptions) => void;
  updateItems: (updates: CanvasItem[], options?: MutationOptions) => void;
  moveItems: (updates: ItemPositionUpdate[]) => void;
  deleteItem: (id: string, options?: MutationOptions) => void;
  deleteSelectedItems: () => void;
  duplicateSelectedItems: () => void;
  bringSelectedToFront: () => void;
  sendSelectedToBack: () => void;
}

const DUPLICATE_OFFSET = 20;

function cloneItemWithOffset(item: CanvasItem, newId: string, offset: number): CanvasItem {
  if (
    item.type === 'rect' ||
    item.type === 'ellipse' ||
    item.type === 'text' ||
    item.type === 'sticky'
  ) {
    return { ...item, id: newId, x: item.x + offset, y: item.y + offset };
  }
  return {
    ...item,
    id: newId,
    x: item.x + offset,
    y: item.y + offset,
    points: [...item.points],
  };
}

const initialDocument = loadCanvasDocument();

export const useEditorStore = create<EditorState>((set) => ({
  items: initialDocument.items,
  order: initialDocument.order,
  selectedIds: [],
  activeTool: 'select',
  style: DEFAULT_DRAWING_STYLE,
  viewport: DEFAULT_VIEWPORT,
  past: [],
  future: [],

  setActiveTool: (tool) => set({ activeTool: tool }),

  setStroke: (stroke, options) =>
    set((state) => {
      const nextStyle = { ...state.style, stroke };
      if (state.selectedIds.length === 0) {
        return { style: nextStyle };
      }

      const nextItems = { ...state.items };
      let changed = false;

      for (const id of state.selectedIds) {
        const item = nextItems[id];
        if (item && item.stroke !== stroke) {
          nextItems[id] = { ...item, stroke };
          changed = true;
        }
      }

      if (!changed) {
        return { style: nextStyle };
      }

      const recordHistory = options?.recordHistory ?? true;
      return {
        style: nextStyle,
        items: nextItems,
        ...(recordHistory ? { past: createHistoryEntry(state, state.past), future: [] } : {}),
      };
    }),

  setFill: (fill, options) =>
    set((state) => {
      const nextStyle = { ...state.style, fill };
      if (state.selectedIds.length === 0) {
        return { style: nextStyle };
      }

      const nextItems = { ...state.items };
      let changed = false;

      for (const id of state.selectedIds) {
        const item = nextItems[id];
        if (!item) {
          continue;
        }
        if (item.type === 'rect' || item.type === 'ellipse') {
          if (item.fill !== fill) {
            nextItems[id] = { ...item, fill };
            changed = true;
          }
        } else if (item.type === 'sticky') {
          const stickyFill = fill === 'transparent' ? '#fef08a' : fill;
          if (item.fill !== stickyFill) {
            nextItems[id] = { ...item, fill: stickyFill };
            changed = true;
          }
        }
      }

      if (!changed) {
        return { style: nextStyle };
      }

      const recordHistory = options?.recordHistory ?? true;
      return {
        style: nextStyle,
        items: nextItems,
        ...(recordHistory ? { past: createHistoryEntry(state, state.past), future: [] } : {}),
      };
    }),

  setStrokeWidth: (strokeWidth, options) => {
    const clamped = Math.max(1, Math.min(40, Number.isFinite(strokeWidth) ? strokeWidth : 2));
    set((state) => {
      const nextStyle = { ...state.style, strokeWidth: clamped };
      if (state.selectedIds.length === 0) {
        return { style: nextStyle };
      }

      const nextItems = { ...state.items };
      let changed = false;

      for (const id of state.selectedIds) {
        const item = nextItems[id];
        if (item && item.strokeWidth !== clamped) {
          nextItems[id] = { ...item, strokeWidth: clamped };
          changed = true;
        }
      }

      if (!changed) {
        return { style: nextStyle };
      }

      const recordHistory = options?.recordHistory ?? true;
      return {
        style: nextStyle,
        items: nextItems,
        ...(recordHistory ? { past: createHistoryEntry(state, state.past), future: [] } : {}),
      };
    });
  },

  setSelectedIds: (ids) => set({ selectedIds: ids }),

  clearSelection: () => set({ selectedIds: [] }),

  setViewport: (viewport) => set({ viewport }),

  resetViewport: () => set({ viewport: DEFAULT_VIEWPORT }),

  pushHistorySnapshot: (snapshot) =>
    set((state) => ({
      past: appendHistorySnapshot(snapshot, state.past),
      future: [],
    })),

  undo: () =>
    set((state) => {
      if (state.past.length === 0) {
        return state;
      }
      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);
      const currentSnapshot: CanvasDocument = { items: state.items, order: state.order };

      return {
        items: previous.items,
        order: previous.order,
        selectedIds: state.selectedIds.filter((id) => id in previous.items),
        past: nextPast,
        future: [...state.future, currentSnapshot],
      };
    }),

  redo: () =>
    set((state) => {
      if (state.future.length === 0) {
        return state;
      }
      const next = state.future[state.future.length - 1];
      const nextFuture = state.future.slice(0, -1);
      const currentSnapshot: CanvasDocument = { items: state.items, order: state.order };

      return {
        items: next.items,
        order: next.order,
        selectedIds: state.selectedIds.filter((id) => id in next.items),
        past: appendHistorySnapshot(currentSnapshot, state.past),
        future: nextFuture,
      };
    }),

  addItem: (item, options) =>
    set((state) => {
      const recordHistory = options?.recordHistory ?? true;
      return {
        items: { ...state.items, [item.id]: item },
        order: state.order.includes(item.id) ? state.order : [...state.order, item.id],
        ...(recordHistory ? { past: createHistoryEntry(state, state.past), future: [] } : {}),
      };
    }),

  updateItems: (updates, options) =>
    set((state) => {
      if (updates.length === 0) {
        return state;
      }

      const nextItems = { ...state.items };
      let changed = false;

      for (const updated of updates) {
        if (updated.id in nextItems) {
          nextItems[updated.id] = updated;
          changed = true;
        }
      }

      if (!changed) {
        return state;
      }

      const recordHistory = options?.recordHistory ?? true;
      return {
        items: nextItems,
        ...(recordHistory ? { past: createHistoryEntry(state, state.past), future: [] } : {}),
      };
    }),

  moveItems: (updates) =>
    set((state) => {
      if (updates.length === 0) {
        return state;
      }

      let changed = false;
      const nextItems = { ...state.items };

      for (const update of updates) {
        const existing = nextItems[update.id];
        if (!existing) {
          continue;
        }
        if (existing.x !== update.x || existing.y !== update.y) {
          nextItems[update.id] = { ...existing, x: update.x, y: update.y };
          changed = true;
        }
      }

      return changed ? { items: nextItems } : state;
    }),

  deleteItem: (id, options) =>
    set((state) => {
      if (!(id in state.items)) {
        return state;
      }

      const nextItems = { ...state.items };
      delete nextItems[id];
      const recordHistory = options?.recordHistory ?? true;

      return {
        items: nextItems,
        order: state.order.filter((entry) => entry !== id),
        selectedIds: state.selectedIds.filter((entry) => entry !== id),
        ...(recordHistory ? { past: createHistoryEntry(state, state.past), future: [] } : {}),
      };
    }),

  deleteSelectedItems: () =>
    set((state) => {
      if (state.selectedIds.length === 0) {
        return state;
      }

      const toDelete = new Set(state.selectedIds);
      const nextItems = { ...state.items };
      let removed = false;

      for (const id of toDelete) {
        if (id in nextItems) {
          delete nextItems[id];
          removed = true;
        }
      }

      if (!removed) {
        return { selectedIds: [] };
      }

      return {
        items: nextItems,
        order: state.order.filter((id) => !toDelete.has(id)),
        selectedIds: [],
        past: createHistoryEntry(state, state.past),
        future: [],
      };
    }),

  duplicateSelectedItems: () =>
    set((state) => {
      if (state.selectedIds.length === 0) {
        return state;
      }

      const selectedSet = new Set(state.selectedIds);
      const nextItems = { ...state.items };
      const nextOrder = [...state.order];
      const newIds: string[] = [];

      for (const id of state.order) {
        if (!selectedSet.has(id)) {
          continue;
        }
        const source = state.items[id];
        if (!source) {
          continue;
        }
        const newId = createItemId();
        nextItems[newId] = cloneItemWithOffset(source, newId, DUPLICATE_OFFSET);
        nextOrder.push(newId);
        newIds.push(newId);
      }

      if (newIds.length === 0) {
        return state;
      }

      return {
        items: nextItems,
        order: nextOrder,
        selectedIds: newIds,
        past: createHistoryEntry(state, state.past),
        future: [],
      };
    }),

  bringSelectedToFront: () =>
    set((state) => {
      if (state.selectedIds.length === 0) {
        return state;
      }
      const selectedSet = new Set(state.selectedIds);
      const remaining = state.order.filter((id) => !selectedSet.has(id));
      const selected = state.order.filter((id) => selectedSet.has(id));
      if (selected.length === 0) {
        return state;
      }
      const nextOrder = [...remaining, ...selected];
      const unchanged = nextOrder.every((id, index) => id === state.order[index]);
      return unchanged
        ? state
        : {
            order: nextOrder,
            past: createHistoryEntry(state, state.past),
            future: [],
          };
    }),

  sendSelectedToBack: () =>
    set((state) => {
      if (state.selectedIds.length === 0) {
        return state;
      }
      const selectedSet = new Set(state.selectedIds);
      const selected = state.order.filter((id) => selectedSet.has(id));
      const remaining = state.order.filter((id) => !selectedSet.has(id));
      if (selected.length === 0) {
        return state;
      }
      const nextOrder = [...selected, ...remaining];
      const unchanged = nextOrder.every((id, index) => id === state.order[index]);
      return unchanged
        ? state
        : {
            order: nextOrder,
            past: createHistoryEntry(state, state.past),
            future: [],
          };
    }),
}));

// Persist only drawing data (items + layer order), never selection, tool, or viewport state.
useEditorStore.subscribe((state, prevState) => {
  if (state.items !== prevState.items || state.order !== prevState.order) {
    saveCanvasDocument({ items: state.items, order: state.order });
  }
});
