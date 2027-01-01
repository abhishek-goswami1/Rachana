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

interface EditorState extends CanvasDocument {
  selectedIds: string[];
  activeTool: ToolType;
  style: DrawingStyle;
  viewport: Viewport;
  setActiveTool: (tool: ToolType) => void;
  setStroke: (stroke: string) => void;
  setFill: (fill: string) => void;
  setStrokeWidth: (strokeWidth: number) => void;
  setSelectedIds: (ids: string[]) => void;
  clearSelection: () => void;
  setViewport: (viewport: Viewport) => void;
  resetViewport: () => void;
  addItem: (item: CanvasItem) => void;
  updateItems: (updates: CanvasItem[]) => void;
  moveItems: (updates: ItemPositionUpdate[]) => void;
  deleteItem: (id: string) => void;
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

  setActiveTool: (tool) => set({ activeTool: tool }),

  setStroke: (stroke) =>
    set((state) => ({
      style: { ...state.style, stroke },
    })),

  setFill: (fill) =>
    set((state) => ({
      style: { ...state.style, fill },
    })),

  setStrokeWidth: (strokeWidth) => {
    const clamped = Math.max(1, Math.min(40, Number.isFinite(strokeWidth) ? strokeWidth : 2));
    set((state) => ({
      style: { ...state.style, strokeWidth: clamped },
    }));
  },

  setSelectedIds: (ids) => set({ selectedIds: ids }),

  clearSelection: () => set({ selectedIds: [] }),

  setViewport: (viewport) => set({ viewport }),

  resetViewport: () => set({ viewport: DEFAULT_VIEWPORT }),

  addItem: (item) =>
    set((state) => ({
      items: { ...state.items, [item.id]: item },
      order: state.order.includes(item.id) ? state.order : [...state.order, item.id],
    })),

  updateItems: (updates) =>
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

      return changed ? { items: nextItems } : state;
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

  deleteItem: (id) =>
    set((state) => {
      if (!(id in state.items)) {
        return state;
      }

      const nextItems = { ...state.items };
      delete nextItems[id];

      return {
        items: nextItems,
        order: state.order.filter((entry) => entry !== id),
        selectedIds: state.selectedIds.filter((entry) => entry !== id),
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
      return unchanged ? state : { order: nextOrder };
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
      return unchanged ? state : { order: nextOrder };
    }),
}));

// Persist only drawing data (items + layer order), never selection, tool, or viewport state.
useEditorStore.subscribe((state, prevState) => {
  if (state.items !== prevState.items || state.order !== prevState.order) {
    saveCanvasDocument({ items: state.items, order: state.order });
  }
});
