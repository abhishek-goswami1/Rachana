import { useCallback, useEffect, useRef, useState } from 'react';
import type Konva from 'konva';
import { Layer, Rect, Stage, Transformer } from 'react-konva';
import { useEditorStore } from '../../store/useEditorStore';
import type {
  Bounds,
  CanvasDocument,
  CanvasItem,
  CanvasSize,
  DrawTool,
  Point,
  ToolType,
} from '../../types/canvas';
import { CanvasShape } from './CanvasShape';
import { FloatingToolbar } from './FloatingToolbar';
import { TextEditorOverlay } from './TextEditorOverlay';
import {
  boundsIntersect,
  clientToWorld,
  createItemId,
  createLineGeometry,
  getItemBounds,
  getPointerWorldPosition,
  getSegmentLength,
  normalizePointsToOrigin,
  normalizeRectBounds,
  zoomAtPoint,
} from './geometry';

const TOOL_SHORTCUTS: Record<string, ToolType> = {
  v: 'select',
  h: 'hand',
  r: 'rect',
  o: 'ellipse',
  l: 'line',
  a: 'arrow',
  p: 'pen',
  t: 'text',
  n: 'sticky',
  e: 'eraser',
};

const DEFAULT_TEXT_WIDTH = 220;
const DEFAULT_TEXT_FONT_SIZE = 20;
const DEFAULT_STICKY_WIDTH = 180;
const DEFAULT_STICKY_HEIGHT = 160;
const DEFAULT_STICKY_FONT_SIZE = 16;
const DEFAULT_STICKY_FILL = '#fef08a';

const BASE_GRID_SIZE = 24;

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function isDrawTool(tool: ToolType): tool is DrawTool {
  return (
    tool === 'rect' || tool === 'ellipse' || tool === 'line' || tool === 'arrow' || tool === 'pen'
  );
}

type InteractionState =
  | {
      kind: 'draw';
      tool: DrawTool;
      id: string;
      start: Point;
      worldPoints: number[];
      draft: CanvasItem;
    }
  | {
      kind: 'move';
      startWorld: Point;
      origins: { id: string; x: number; y: number }[];
      beforeDoc: CanvasDocument;
      didMove: boolean;
    }
  | {
      kind: 'marquee';
      startWorld: Point;
      baseSelection: string[];
    }
  | {
      kind: 'pan';
      lastClientX: number;
      lastClientY: number;
    }
  | {
      kind: 'erase';
      beforeDoc: CanvasDocument;
      erasedAny: boolean;
    };

function findCanvasItemId(
  node: Konva.Node | null,
  items: Record<string, CanvasItem>,
): string | null {
  let current: Konva.Node | null = node;
  while (current) {
    const id = current.id();
    if (id && id in items) {
      return id;
    }
    current = current.getParent();
  }
  return null;
}

function isTransformerTarget(node: Konva.Node | null): boolean {
  let current: Konva.Node | null = node;
  while (current) {
    if (current.getClassName() === 'Transformer') {
      return true;
    }
    current = current.getParent();
  }
  return false;
}

function normalizeTransformedItem(item: CanvasItem, node: Konva.Node): CanvasItem {
  const scaleX = node.scaleX();
  const scaleY = node.scaleY();
  const rotation = node.rotation();
  const x = node.x();
  const y = node.y();

  node.scaleX(1);
  node.scaleY(1);

  if (item.type === 'rect') {
    return {
      ...item,
      x,
      y,
      rotation,
      width: Math.max(4, item.width * Math.abs(scaleX)),
      height: Math.max(4, item.height * Math.abs(scaleY)),
    };
  }

  if (item.type === 'ellipse') {
    const nextWidth = Math.max(4, item.width * Math.abs(scaleX));
    const nextHeight = Math.max(4, item.height * Math.abs(scaleY));
    return {
      ...item,
      x: x - nextWidth / 2,
      y: y - nextHeight / 2,
      rotation,
      width: nextWidth,
      height: nextHeight,
    };
  }

  if (item.type === 'text') {
    return {
      ...item,
      x,
      y,
      rotation,
      width: Math.max(24, item.width * Math.abs(scaleX)),
      fontSize: Math.max(10, Math.round(item.fontSize * Math.abs(scaleY))),
    };
  }

  if (item.type === 'sticky') {
    return {
      ...item,
      x,
      y,
      rotation,
      width: Math.max(80, item.width * Math.abs(scaleX)),
      height: Math.max(80, item.height * Math.abs(scaleY)),
    };
  }

  const nextPoints: number[] = new Array(item.points.length);
  for (let i = 0; i < item.points.length; i += 2) {
    nextPoints[i] = item.points[i] * scaleX;
    nextPoints[i + 1] = item.points[i + 1] * scaleY;
  }

  return {
    ...item,
    x,
    y,
    rotation,
    points: nextPoints,
  };
}

export function CanvasEditor() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const shapesLayerRef = useRef<Konva.Layer>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const [size, setSize] = useState<CanvasSize>({ width: 0, height: 0 });
  const [draftItem, setDraftItem] = useState<CanvasItem | null>(null);
  const [marqueeBox, setMarqueeBox] = useState<Bounds | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);

  const items = useEditorStore((state) => state.items);
  const order = useEditorStore((state) => state.order);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const activeTool = useEditorStore((state) => state.activeTool);
  const style = useEditorStore((state) => state.style);
  const viewport = useEditorStore((state) => state.viewport);

  const setActiveTool = useEditorStore((state) => state.setActiveTool);
  const setSelectedIds = useEditorStore((state) => state.setSelectedIds);
  const clearSelection = useEditorStore((state) => state.clearSelection);
  const setViewport = useEditorStore((state) => state.setViewport);
  const resetViewport = useEditorStore((state) => state.resetViewport);
  const addItem = useEditorStore((state) => state.addItem);
  const updateItems = useEditorStore((state) => state.updateItems);
  const moveItems = useEditorStore((state) => state.moveItems);
  const deleteItem = useEditorStore((state) => state.deleteItem);
  const deleteSelectedItems = useEditorStore((state) => state.deleteSelectedItems);
  const duplicateSelectedItems = useEditorStore((state) => state.duplicateSelectedItems);
  const pushHistorySnapshot = useEditorStore((state) => state.pushHistorySnapshot);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);

  const interactionRef = useRef<InteractionState | null>(null);
  const editingBeforeDocRef = useRef<{ snapshot: CanvasDocument; isNew: boolean } | null>(null);
  const effectiveTool: ToolType = isSpacePressed ? 'hand' : activeTool;

  useEffect(() => {
    const element = containerRef.current;
    if (!element) {
      return;
    }

    const updateSize = () => {
      setSize({
        width: element.clientWidth,
        height: element.clientHeight,
      });
    };

    updateSize();

    const observer = new ResizeObserver(updateSize);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const transformer = transformerRef.current;
    const layer = shapesLayerRef.current;
    if (!transformer || !layer) {
      return;
    }

    if (effectiveTool !== 'select' || selectedIds.length === 0 || editingId !== null) {
      transformer.nodes([]);
      transformer.getLayer()?.batchDraw();
      return;
    }

    const selectedNodes: Konva.Node[] = [];
    for (const id of selectedIds) {
      const node = layer.findOne((candidate: Konva.Node) => candidate.id() === id);
      if (node) {
        selectedNodes.push(node);
      }
    }

    transformer.nodes(selectedNodes);
    transformer.forceUpdate();
    transformer.getLayer()?.batchDraw();
  }, [editingId, effectiveTool, items, order, selectedIds, size.width, size.height]);

  const handleTransformEnd = useCallback(() => {
    const transformer = transformerRef.current;
    if (!transformer) {
      return;
    }

    const state = useEditorStore.getState();
    const updates: CanvasItem[] = [];

    for (const node of transformer.nodes()) {
      const item = state.items[node.id()];
      if (item) {
        updates.push(normalizeTransformedItem(item, node));
      }
    }

    if (updates.length > 0) {
      updateItems(updates);
    }
  }, [updateItems]);

  const eraseAtClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      if (!stage) {
        return;
      }

      const rect = stage.container().getBoundingClientRect();
      const screenPoint = { x: clientX - rect.left, y: clientY - rect.top };
      const shape = stage.getIntersection(screenPoint);
      const hitId = findCanvasItemId(shape, useEditorStore.getState().items);

      if (hitId) {
        deleteItem(hitId, { recordHistory: false });
        if (interactionRef.current?.kind === 'erase') {
          interactionRef.current.erasedAny = true;
        }
      }
    },
    [deleteItem],
  );

  const finishInteraction = useCallback(() => {
    const current = interactionRef.current;
    if (!current) {
      return;
    }

    interactionRef.current = null;

    if (current.kind === 'draw') {
      setDraftItem(null);
      const { draft, tool, id, worldPoints } = current;

      if (tool === 'rect' || tool === 'ellipse') {
        if (
          (draft.type === 'rect' || draft.type === 'ellipse') &&
          (draft.width >= 2 || draft.height >= 2)
        ) {
          addItem(draft);
        }
        return;
      }

      if (tool === 'line' || tool === 'arrow') {
        if (
          (draft.type === 'line' || draft.type === 'arrow') &&
          getSegmentLength(draft.points) >= 2
        ) {
          addItem(draft);
        }
        return;
      }

      if (tool === 'pen' && draft.type === 'pen') {
        const normalized = normalizePointsToOrigin(worldPoints);
        if (normalized.points.length >= 4) {
          addItem({
            id,
            type: 'pen',
            x: normalized.x,
            y: normalized.y,
            rotation: 0,
            points: normalized.points,
            stroke: draft.stroke,
            strokeWidth: draft.strokeWidth,
          });
        }
      }
      return;
    }

    if (current.kind === 'move') {
      if (current.didMove) {
        pushHistorySnapshot(current.beforeDoc);
      }
      return;
    }

    if (current.kind === 'erase') {
      if (current.erasedAny) {
        pushHistorySnapshot(current.beforeDoc);
      }
      return;
    }

    if (current.kind === 'marquee') {
      setMarqueeBox(null);
      return;
    }

    if (current.kind === 'pan') {
      setIsPanning(false);
    }
  }, [addItem, pushHistorySnapshot]);

  useEffect(() => {
    const handleWindowMouseMove = (event: MouseEvent) => {
      const current = interactionRef.current;
      const stage = stageRef.current;
      if (!current || !stage) {
        return;
      }

      if (current.kind === 'pan') {
        const dx = event.clientX - current.lastClientX;
        const dy = event.clientY - current.lastClientY;
        current.lastClientX = event.clientX;
        current.lastClientY = event.clientY;
        const prev = useEditorStore.getState().viewport;
        setViewport({ ...prev, x: prev.x + dx, y: prev.y + dy });
        return;
      }

      if (current.kind === 'erase') {
        eraseAtClientPoint(event.clientX, event.clientY);
        return;
      }

      const rect = stage.container().getBoundingClientRect();
      const currentViewport = useEditorStore.getState().viewport;
      const point = clientToWorld(event.clientX, event.clientY, rect, currentViewport);

      if (current.kind === 'move') {
        const dx = point.x - current.startWorld.x;
        const dy = point.y - current.startWorld.y;
        if (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01) {
          current.didMove = true;
        }
        moveItems(
          current.origins.map((origin) => ({
            id: origin.id,
            x: origin.x + dx,
            y: origin.y + dy,
          })),
        );
        return;
      }

      if (current.kind === 'marquee') {
        const box = normalizeRectBounds(current.startWorld, point);
        setMarqueeBox(box);

        const state = useEditorStore.getState();
        const selected = new Set(current.baseSelection);
        for (const id of state.order) {
          const item = state.items[id];
          if (item && boundsIntersect(box, getItemBounds(item))) {
            selected.add(id);
          }
        }
        setSelectedIds(Array.from(selected));
        return;
      }

      if (current.kind === 'draw') {
        let nextDraft: CanvasItem;

        if (current.tool === 'rect' || current.tool === 'ellipse') {
          const bounds = normalizeRectBounds(current.start, point);
          nextDraft = {
            ...current.draft,
            type: current.tool,
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
            fill:
              current.draft.type === 'rect' || current.draft.type === 'ellipse'
                ? current.draft.fill
                : 'transparent',
          };
        } else if (current.tool === 'line' || current.tool === 'arrow') {
          const lineGeo = createLineGeometry(current.start, point);
          nextDraft = {
            ...current.draft,
            type: current.tool,
            x: lineGeo.x,
            y: lineGeo.y,
            points: lineGeo.points,
          };
        } else {
          const lastX = current.worldPoints[current.worldPoints.length - 2];
          const lastY = current.worldPoints[current.worldPoints.length - 1];
          if (Math.hypot(point.x - lastX, point.y - lastY) < 1) {
            return;
          }

          current.worldPoints.push(point.x, point.y);
          const relativePoints: number[] = [];
          for (let i = 0; i < current.worldPoints.length; i += 2) {
            relativePoints.push(
              current.worldPoints[i] - current.start.x,
              current.worldPoints[i + 1] - current.start.y,
            );
          }

          nextDraft = {
            ...current.draft,
            type: 'pen',
            x: current.start.x,
            y: current.start.y,
            points: relativePoints,
          };
        }

        current.draft = nextDraft;
        setDraftItem(nextDraft);
      }
    };

    const handleWindowMouseUp = () => {
      finishInteraction();
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [eraseAtClientPoint, finishInteraction, moveItems, setSelectedIds, setViewport]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isEditableTarget(event.target)) {
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key === '0') {
        event.preventDefault();
        resetViewport();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if (event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        if (useEditorStore.getState().selectedIds.length > 0) {
          duplicateSelectedItems();
        }
        return;
      }

      if (event.code === 'Space' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        if (!event.repeat) {
          setIsSpacePressed(true);
        }
        return;
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        if (useEditorStore.getState().selectedIds.length > 0) {
          event.preventDefault();
          deleteSelectedItems();
        }
        return;
      }

      if (event.key === 'Escape') {
        clearSelection();
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }

      const matchedTool = TOOL_SHORTCUTS[event.key.toLowerCase()];
      if (matchedTool) {
        event.preventDefault();
        setActiveTool(matchedTool);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        setIsSpacePressed(false);
        if (interactionRef.current?.kind === 'pan') {
          interactionRef.current = null;
          setIsPanning(false);
        }
      }
    };

    const handleWindowBlur = () => {
      setIsSpacePressed(false);
      finishInteraction();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [
    clearSelection,
    deleteSelectedItems,
    duplicateSelectedItems,
    finishInteraction,
    redo,
    resetViewport,
    setActiveTool,
    undo,
  ]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();

      const currentViewport = useEditorStore.getState().viewport;

      if (event.ctrlKey || event.metaKey) {
        const rect = container.getBoundingClientRect();
        const pointer = {
          x: event.clientX - rect.left,
          y: event.clientY - rect.top,
        };
        const scaleFactor = Math.exp(-event.deltaY * 0.0025);
        setViewport(zoomAtPoint(currentViewport, currentViewport.scale * scaleFactor, pointer));
        return;
      }

      setViewport({
        ...currentViewport,
        x: currentViewport.x - event.deltaX,
        y: currentViewport.y - event.deltaY,
      });
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [setViewport]);

  const handleCommitText = useCallback(
    (id: string, value: string) => {
      setEditingId(null);
      const editMeta = editingBeforeDocRef.current;
      editingBeforeDocRef.current = null;

      const existing = useEditorStore.getState().items[id];
      if (!existing || (existing.type !== 'text' && existing.type !== 'sticky')) {
        return;
      }

      if (existing.type === 'text' && value.trim().length === 0) {
        deleteItem(id, { recordHistory: false });
        if (editMeta && !editMeta.isNew) {
          pushHistorySnapshot(editMeta.snapshot);
        }
        return;
      }

      const textChanged = value !== existing.text;
      if (textChanged) {
        updateItems([{ ...existing, text: value }], { recordHistory: false });
      }

      if (editMeta && (editMeta.isNew || textChanged)) {
        pushHistorySnapshot(editMeta.snapshot);
      }
    },
    [deleteItem, pushHistorySnapshot, updateItems],
  );

  const handleDblClick = (event: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = stageRef.current;
    if (!stage || event.target === stage) {
      return;
    }

    const state = useEditorStore.getState();
    const hitId = findCanvasItemId(event.target, state.items);
    const item = hitId ? state.items[hitId] : undefined;
    if (item && (item.type === 'text' || item.type === 'sticky')) {
      editingBeforeDocRef.current = {
        snapshot: { items: state.items, order: state.order },
        isNew: false,
      };
      setSelectedIds([item.id]);
      setEditingId(item.id);
    }
  };

  const handleMouseDown = (event: Konva.KonvaEventObject<MouseEvent>) => {
    if (event.evt.button !== 0) {
      return;
    }

    const stage = stageRef.current;
    if (!stage) {
      return;
    }

    if (effectiveTool === 'hand') {
      interactionRef.current = {
        kind: 'pan',
        lastClientX: event.evt.clientX,
        lastClientY: event.evt.clientY,
      };
      setIsPanning(true);
      return;
    }

    if (effectiveTool === 'eraser') {
      const state = useEditorStore.getState();
      interactionRef.current = {
        kind: 'erase',
        beforeDoc: { items: state.items, order: state.order },
        erasedAny: false,
      };
      eraseAtClientPoint(event.evt.clientX, event.evt.clientY);
      return;
    }

    const point = getPointerWorldPosition(stage);
    if (!point) {
      return;
    }

    if (effectiveTool === 'text' || effectiveTool === 'sticky') {
      const state = useEditorStore.getState();
      const targetId = event.target === stage ? null : findCanvasItemId(event.target, state.items);
      const existing = targetId ? state.items[targetId] : undefined;
      if (existing && (existing.type === 'text' || existing.type === 'sticky')) {
        editingBeforeDocRef.current = {
          snapshot: { items: state.items, order: state.order },
          isNew: false,
        };
        setSelectedIds([existing.id]);
        setEditingId(existing.id);
        setActiveTool('select');
        return;
      }

      editingBeforeDocRef.current = {
        snapshot: { items: state.items, order: state.order },
        isNew: true,
      };
      const id = createItemId();
      if (effectiveTool === 'text') {
        addItem(
          {
            id,
            type: 'text',
            x: point.x,
            y: point.y,
            rotation: 0,
            text: '',
            width: DEFAULT_TEXT_WIDTH,
            fontSize: DEFAULT_TEXT_FONT_SIZE,
            stroke: style.stroke,
            strokeWidth: style.strokeWidth,
          },
          { recordHistory: false },
        );
      } else {
        const noteFill = style.fill === 'transparent' ? DEFAULT_STICKY_FILL : style.fill;
        addItem(
          {
            id,
            type: 'sticky',
            x: point.x,
            y: point.y,
            rotation: 0,
            text: '',
            width: DEFAULT_STICKY_WIDTH,
            height: DEFAULT_STICKY_HEIGHT,
            fill: noteFill,
            fontSize: DEFAULT_STICKY_FONT_SIZE,
            stroke: style.stroke,
            strokeWidth: style.strokeWidth,
          },
          { recordHistory: false },
        );
      }
      setSelectedIds([id]);
      setEditingId(id);
      setActiveTool('select');
      return;
    }

    if (effectiveTool === 'select') {
      if (isTransformerTarget(event.target)) {
        return;
      }

      const state = useEditorStore.getState();
      const hitId = event.target === stage ? null : findCanvasItemId(event.target, state.items);

      if (hitId) {
        const alreadySelected = state.selectedIds.includes(hitId);

        if (event.evt.shiftKey) {
          const nextSelection = alreadySelected
            ? state.selectedIds.filter((id) => id !== hitId)
            : [...state.selectedIds, hitId];
          setSelectedIds(nextSelection);
          return;
        }

        const moveIds = alreadySelected ? state.selectedIds : [hitId];
        if (!alreadySelected) {
          setSelectedIds(moveIds);
        }

        const origins = moveIds
          .map((id) => state.items[id])
          .filter((item): item is CanvasItem => Boolean(item))
          .map((item) => ({ id: item.id, x: item.x, y: item.y }));

        interactionRef.current = {
          kind: 'move',
          startWorld: point,
          origins,
          beforeDoc: { items: state.items, order: state.order },
          didMove: false,
        };
        return;
      }

      const baseSelection = event.evt.shiftKey ? [...state.selectedIds] : [];
      if (!event.evt.shiftKey) {
        clearSelection();
      }

      interactionRef.current = {
        kind: 'marquee',
        startWorld: point,
        baseSelection,
      };
      setMarqueeBox({ x: point.x, y: point.y, width: 0, height: 0 });
      return;
    }

    if (isDrawTool(effectiveTool)) {
      clearSelection();
      const id = createItemId();
      const { stroke, fill, strokeWidth } = style;
      let draft: CanvasItem;

      switch (effectiveTool) {
        case 'rect':
          draft = {
            id,
            type: 'rect',
            x: point.x,
            y: point.y,
            width: 0,
            height: 0,
            rotation: 0,
            stroke,
            fill,
            strokeWidth,
          };
          break;
        case 'ellipse':
          draft = {
            id,
            type: 'ellipse',
            x: point.x,
            y: point.y,
            width: 0,
            height: 0,
            rotation: 0,
            stroke,
            fill,
            strokeWidth,
          };
          break;
        case 'line':
          draft = {
            id,
            type: 'line',
            x: point.x,
            y: point.y,
            points: [0, 0, 0, 0],
            rotation: 0,
            stroke,
            strokeWidth,
          };
          break;
        case 'arrow':
          draft = {
            id,
            type: 'arrow',
            x: point.x,
            y: point.y,
            points: [0, 0, 0, 0],
            rotation: 0,
            stroke,
            strokeWidth,
          };
          break;
        case 'pen':
          draft = {
            id,
            type: 'pen',
            x: point.x,
            y: point.y,
            points: [0, 0],
            rotation: 0,
            stroke,
            strokeWidth,
          };
          break;
      }

      interactionRef.current = {
        kind: 'draw',
        tool: effectiveTool,
        id,
        start: point,
        worldPoints: [point.x, point.y],
        draft,
      };
      setDraftItem(draft);
    }
  };

  let cursorClass = 'cursor-crosshair';
  if (effectiveTool === 'hand') {
    cursorClass = isPanning ? 'cursor-grabbing' : 'cursor-grab';
  } else if (effectiveTool === 'select') {
    cursorClass = 'cursor-default';
  } else if (effectiveTool === 'eraser') {
    cursorClass = 'cursor-cell';
  } else if (effectiveTool === 'text') {
    cursorClass = 'cursor-text';
  } else if (effectiveTool === 'sticky') {
    cursorClass = 'cursor-copy';
  }

  const editingItem = editingId ? items[editingId] : undefined;

  const gridSize = Math.max(8, BASE_GRID_SIZE * viewport.scale);
  const gridStyle = {
    backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
    backgroundSize: `${gridSize}px ${gridSize}px`,
    backgroundPosition: `${viewport.x}px ${viewport.y}px`,
  };

  return (
    <main
      ref={containerRef}
      className={`relative flex-1 overflow-hidden bg-slate-50 ${cursorClass}`}
      style={gridStyle}
    >
      {size.width > 0 && size.height > 0 ? (
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          x={viewport.x}
          y={viewport.y}
          scaleX={viewport.scale}
          scaleY={viewport.scale}
          onMouseDown={handleMouseDown}
          onDblClick={handleDblClick}
        >
          <Layer ref={shapesLayerRef}>
            {order.map((id) => {
              const item = items[id];
              return item ? (
                <CanvasShape
                  key={id}
                  item={item}
                  zoomScale={viewport.scale}
                  hidden={item.type === 'text' && id === editingId}
                  hideText={item.type === 'sticky' && id === editingId}
                />
              ) : null;
            })}
            {draftItem ? (
              <CanvasShape item={draftItem} listening={false} zoomScale={viewport.scale} />
            ) : null}
          </Layer>

          <Layer>
            <Transformer
              ref={transformerRef}
              rotateEnabled
              flipEnabled={false}
              ignoreStroke
              anchorSize={8}
              anchorCornerRadius={2}
              anchorStroke="#4f46e5"
              anchorFill="#ffffff"
              borderStroke="#4f46e5"
              borderStrokeWidth={1.5}
              onTransformEnd={handleTransformEnd}
              boundBoxFunc={(oldBox, newBox) => {
                if (Math.abs(newBox.width) < 6 || Math.abs(newBox.height) < 6) {
                  return oldBox;
                }
                return newBox;
              }}
            />

            {marqueeBox ? (
              <Rect
                x={marqueeBox.x}
                y={marqueeBox.y}
                width={marqueeBox.width}
                height={marqueeBox.height}
                fill="rgba(79, 70, 229, 0.08)"
                stroke="#4f46e5"
                strokeWidth={1 / viewport.scale}
                dash={[4 / viewport.scale, 3 / viewport.scale]}
                listening={false}
              />
            ) : null}
          </Layer>
        </Stage>
      ) : null}

      {editingItem && (editingItem.type === 'text' || editingItem.type === 'sticky') ? (
        <TextEditorOverlay
          key={editingItem.id}
          item={editingItem}
          viewport={viewport}
          onCommit={handleCommitText}
        />
      ) : null}

      <FloatingToolbar canvasWidth={size.width} canvasHeight={size.height} />
    </main>
  );
}
