import { useRef, type ReactNode } from 'react';
import { useEditorStore } from '../store/useEditorStore';
import type { CanvasDocument, ToolType } from '../types/canvas';

interface ToolOption {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: ReactNode;
}

interface ToolGroup {
  title: string;
  tools: ToolOption[];
}

const TOOL_GROUPS: ToolGroup[] = [
  {
    title: 'Navigate & Select',
    tools: [
      {
        id: 'select',
        label: 'Select',
        shortcut: 'V',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M5 4l6 16 2.5-6.5L20 11 5 4z" strokeLinejoin="round" />
          </svg>
        ),
      },
      {
        id: 'hand',
        label: 'Hand',
        shortcut: 'H',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              d="M18 11V7a1.5 1.5 0 0 0-3 0m0 4V5.5a1.5 1.5 0 0 0-3 0V11m0-4.5V6a1.5 1.5 0 0 0-3 0v6m0-3.5a1.5 1.5 0 0 0-3 0v5.5a6 6 0 0 0 12 0V11a1.5 1.5 0 0 0-3 0"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
    ],
  },
  {
    title: 'Draw',
    tools: [
      {
        id: 'rect',
        label: 'Rectangle',
        shortcut: 'R',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="4" y="6" width="16" height="12" rx="1.5" />
          </svg>
        ),
      },
      {
        id: 'ellipse',
        label: 'Ellipse',
        shortcut: 'O',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <ellipse cx="12" cy="12" rx="8" ry="6" />
          </svg>
        ),
      },
      {
        id: 'line',
        label: 'Line',
        shortcut: 'L',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="5" y1="19" x2="19" y2="5" strokeLinecap="round" />
          </svg>
        ),
      },
      {
        id: 'arrow',
        label: 'Arrow',
        shortcut: 'A',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="5" y1="19" x2="19" y2="5" strokeLinecap="round" />
            <polyline points="11 5 19 5 19 13" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ),
      },
      {
        id: 'pen',
        label: 'Pen',
        shortcut: 'P',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              d="M4 17c2.5-5 5-9 7.5-9S14 15 16.5 15c1.5 0 2.5-1.5 3.5-4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
      {
        id: 'text',
        label: 'Text',
        shortcut: 'T',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <polyline points="5 6 19 6" strokeLinecap="round" />
            <line x1="12" y1="6" x2="12" y2="19" strokeLinecap="round" />
            <line x1="9" y1="19" x2="15" y2="19" strokeLinecap="round" />
          </svg>
        ),
      },
      {
        id: 'sticky',
        label: 'Sticky note',
        shortcut: 'N',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M5 4h14v11l-5 5H5V4z" strokeLinejoin="round" />
            <path d="M14 20v-5h5" strokeLinejoin="round" />
          </svg>
        ),
      },
    ],
  },
  {
    title: 'Remove',
    tools: [
      {
        id: 'eraser',
        label: 'Eraser',
        shortcut: 'E',
        icon: (
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              d="M16 3l5 5-9.5 9.5a2 2 0 0 1-1.4.6H6l-3-3a2 2 0 0 1 0-2.8L16 3Z"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <line x1="9" y1="10" x2="15" y2="16" strokeLinecap="round" />
            <line x1="12" y1="19" x2="21" y2="19" strokeLinecap="round" />
          </svg>
        ),
      },
    ],
  },
];

const STROKE_PRESETS = [
  '#1e293b',
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#3b82f6',
  '#8b5cf6',
];

const FILL_PRESETS = [
  'transparent',
  '#ffffff',
  '#fee2e2',
  '#fef3c7',
  '#dcfce7',
  '#dbeafe',
  '#ede9fe',
];

const STROKE_WIDTH_PRESETS = [1, 2, 4, 8];

export function Sidebar() {
  const activeTool = useEditorStore((state) => state.activeTool);
  const style = useEditorStore((state) => state.style);
  const itemCount = useEditorStore((state) => state.order.length);
  const selectedIds = useEditorStore((state) => state.selectedIds);
  const items = useEditorStore((state) => state.items);
  const setActiveTool = useEditorStore((state) => state.setActiveTool);
  const setStroke = useEditorStore((state) => state.setStroke);
  const setFill = useEditorStore((state) => state.setFill);
  const setStrokeWidth = useEditorStore((state) => state.setStrokeWidth);
  const pushHistorySnapshot = useEditorStore((state) => state.pushHistorySnapshot);

  const rangeBeforeDocRef = useRef<CanvasDocument | null>(null);

  const hasFillableSelection = selectedIds.some((id) => {
    const item = items[id];
    return item?.type === 'rect' || item?.type === 'ellipse' || item?.type === 'sticky';
  });

  const fillSupportsShapes =
    hasFillableSelection ||
    activeTool === 'rect' ||
    activeTool === 'ellipse' ||
    activeTool === 'sticky';

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white select-none">
      <div className="border-b border-slate-200 px-4 py-3">
        <h1 className="text-base font-semibold tracking-tight text-slate-900">Rachana</h1>
        <p className="text-xs text-slate-500">Whiteboard Editor</p>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {TOOL_GROUPS.map((group) => (
          <section key={group.title}>
            <p className="mb-2 text-xs font-medium tracking-wider text-slate-400 uppercase">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.tools.map((tool) => {
                const isActive = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setActiveTool(tool.id)}
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors ${
                      isActive
                        ? 'bg-indigo-50 font-medium text-indigo-700 ring-1 ring-indigo-200'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {tool.icon}
                      <span>{tool.label}</span>
                    </span>
                    <kbd
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        isActive ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {tool.shortcut}
                    </kbd>
                  </button>
                );
              })}
            </div>
          </section>
        ))}

        <section className="space-y-4 border-t border-slate-100 pt-4">
          <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">Style</p>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="stroke-color-picker" className="text-xs font-medium text-slate-600">
                Stroke color
              </label>
              <span className="font-mono text-[11px] text-slate-400 uppercase">{style.stroke}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {STROKE_PRESETS.map((color) => {
                const isSelected = style.stroke.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Stroke color ${color}`}
                    onClick={() => setStroke(color)}
                    className={`h-6 w-6 rounded-full border transition-transform ${
                      isSelected
                        ? 'scale-110 border-indigo-600 ring-2 ring-indigo-200'
                        : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                );
              })}
              <input
                id="stroke-color-picker"
                type="color"
                value={style.stroke}
                onChange={(event) => setStroke(event.target.value)}
                aria-label="Custom stroke color"
                className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
              />
            </div>
          </div>

          <div className={fillSupportsShapes ? '' : 'opacity-60'}>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="fill-color-picker" className="text-xs font-medium text-slate-600">
                Fill color
              </label>
              <span className="font-mono text-[11px] text-slate-400 uppercase">
                {style.fill === 'transparent' ? 'None' : style.fill}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {FILL_PRESETS.map((color) => {
                const isTransparent = color === 'transparent';
                const isSelected = style.fill.toLowerCase() === color.toLowerCase();
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={isTransparent ? 'No fill' : `Fill color ${color}`}
                    onClick={() => setFill(color)}
                    className={`relative h-6 w-6 overflow-hidden rounded-full border transition-transform ${
                      isSelected
                        ? 'scale-110 border-indigo-600 ring-2 ring-indigo-200'
                        : 'border-slate-300'
                    } ${isTransparent ? 'bg-white' : ''}`}
                    style={isTransparent ? undefined : { backgroundColor: color }}
                  >
                    {isTransparent ? (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="h-[2px] w-7 -rotate-45 bg-red-500" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
              <input
                id="fill-color-picker"
                type="color"
                value={style.fill === 'transparent' ? '#ffffff' : style.fill}
                onChange={(event) => setFill(event.target.value)}
                aria-label="Custom fill color"
                className="h-6 w-6 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
              />
            </div>
            {!fillSupportsShapes ? (
              <p className="mt-1.5 text-[11px] text-slate-400">
                Applies to rectangles, ellipses, and sticky notes.
              </p>
            ) : null}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label htmlFor="stroke-width-range" className="text-xs font-medium text-slate-600">
                Thickness
              </label>
              <span className="font-mono text-[11px] text-slate-500">{style.strokeWidth}px</span>
            </div>
            <div className="mb-2 grid grid-cols-4 gap-1.5">
              {STROKE_WIDTH_PRESETS.map((width) => {
                const isSelected = style.strokeWidth === width;
                return (
                  <button
                    key={width}
                    type="button"
                    onClick={() => setStrokeWidth(width)}
                    className={`flex h-8 items-center justify-center rounded-md border text-xs transition-colors ${
                      isSelected
                        ? 'border-indigo-300 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span
                      className="w-5 rounded-full bg-current"
                      style={{ height: Math.max(1, Math.min(8, width)) }}
                    />
                  </button>
                );
              })}
            </div>
            <input
              id="stroke-width-range"
              type="range"
              min={1}
              max={20}
              step={1}
              value={style.strokeWidth}
              onPointerDown={() => {
                const state = useEditorStore.getState();
                if (state.selectedIds.length > 0) {
                  rangeBeforeDocRef.current = { items: state.items, order: state.order };
                }
              }}
              onChange={(event) => {
                const nextWidth = Number(event.target.value);
                if (rangeBeforeDocRef.current) {
                  setStrokeWidth(nextWidth, { recordHistory: false });
                } else {
                  setStrokeWidth(nextWidth);
                }
              }}
              onPointerUp={() => {
                const before = rangeBeforeDocRef.current;
                rangeBeforeDocRef.current = null;
                if (before && before.items !== useEditorStore.getState().items) {
                  pushHistorySnapshot(before);
                }
              }}
              className="w-full accent-indigo-600"
            />
          </div>
        </section>
      </div>

      <div className="border-t border-slate-200 px-4 py-2.5 text-xs text-slate-500">
        <div className="flex items-center justify-between">
          <span>
            {itemCount} {itemCount === 1 ? 'item' : 'items'}
          </span>
          <span className="text-emerald-600">Saved locally</span>
        </div>
        <p className="mt-1 text-[11px] text-slate-400">Hold Space + drag to pan</p>
      </div>
    </aside>
  );
}
