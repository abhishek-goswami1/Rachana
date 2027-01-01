export interface CanvasSize {
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export type DrawTool = 'rect' | 'ellipse' | 'line' | 'arrow' | 'pen';

export type ToolType = 'select' | 'hand' | 'eraser' | 'text' | 'sticky' | DrawTool;

export interface DrawingStyle {
  stroke: string;
  fill: string;
  strokeWidth: number;
}

interface BaseCanvasItem {
  id: string;
  x: number;
  y: number;
  rotation: number;
  stroke: string;
  strokeWidth: number;
}

export interface RectItem extends BaseCanvasItem {
  type: 'rect';
  width: number;
  height: number;
  fill: string;
}

export interface EllipseItem extends BaseCanvasItem {
  type: 'ellipse';
  width: number;
  height: number;
  fill: string;
}

export interface LineItem extends BaseCanvasItem {
  type: 'line';
  points: number[];
}

export interface ArrowItem extends BaseCanvasItem {
  type: 'arrow';
  points: number[];
}

export interface PenItem extends BaseCanvasItem {
  type: 'pen';
  points: number[];
}

export interface TextItem extends BaseCanvasItem {
  type: 'text';
  text: string;
  width: number;
  fontSize: number;
}

export interface StickyItem extends BaseCanvasItem {
  type: 'sticky';
  text: string;
  width: number;
  height: number;
  fill: string;
  fontSize: number;
}

export type CanvasItem =
  RectItem | EllipseItem | LineItem | ArrowItem | PenItem | TextItem | StickyItem;

export interface CanvasDocument {
  items: Record<string, CanvasItem>;
  order: string[];
}

export interface PersistedCanvasDocument extends CanvasDocument {
  version: 1;
}
