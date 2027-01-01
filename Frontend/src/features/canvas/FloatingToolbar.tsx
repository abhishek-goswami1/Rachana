import { useEditorStore } from '../../store/useEditorStore';
import { getNextZoomLevel, zoomAtPoint } from './geometry';

interface FloatingToolbarProps {
  canvasWidth: number;
  canvasHeight: number;
}

export function FloatingToolbar({ canvasWidth, canvasHeight }: FloatingToolbarProps) {
  const viewport = useEditorStore((state) => state.viewport);
  const selectedCount = useEditorStore((state) => state.selectedIds.length);
  const canUndo = useEditorStore((state) => state.past.length > 0);
  const canRedo = useEditorStore((state) => state.future.length > 0);
  const setViewport = useEditorStore((state) => state.setViewport);
  const resetViewport = useEditorStore((state) => state.resetViewport);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const deleteSelectedItems = useEditorStore((state) => state.deleteSelectedItems);
  const duplicateSelectedItems = useEditorStore((state) => state.duplicateSelectedItems);
  const bringSelectedToFront = useEditorStore((state) => state.bringSelectedToFront);
  const sendSelectedToBack = useEditorStore((state) => state.sendSelectedToBack);

  const handleZoom = (direction: 'in' | 'out') => {
    const center = { x: canvasWidth / 2, y: canvasHeight / 2 };
    const nextScale = getNextZoomLevel(viewport.scale, direction);
    setViewport(zoomAtPoint(viewport, nextScale, center));
  };

  const percentage = Math.round(viewport.scale * 100);

  return (
    <div className="pointer-events-none absolute right-4 bottom-4 left-4 flex items-center justify-center">
      <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-slate-200 bg-white/95 p-1.5 shadow-sm backdrop-blur-sm select-none">
        <button
          type="button"
          onClick={undo}
          disabled={!canUndo}
          aria-label="Undo"
          title="Undo (Ctrl/Cmd+Z)"
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
            canUndo ? 'text-slate-700 hover:bg-slate-100' : 'cursor-not-allowed text-slate-300'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M9 14L4 9l5-5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M20 20v-7a4 4 0 0 0-4-4H4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={redo}
          disabled={!canRedo}
          aria-label="Redo"
          title="Redo (Ctrl/Cmd+Shift+Z)"
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
            canRedo ? 'text-slate-700 hover:bg-slate-100' : 'cursor-not-allowed text-slate-300'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M15 14l5-5-5-5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 20v-7a4 4 0 0 1 4-4h12" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div className="mx-1 h-5 w-px bg-slate-200" />

        <button
          type="button"
          onClick={() => handleZoom('out')}
          aria-label="Zoom out"
          title="Zoom out"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="5" y1="12" x2="19" y2="12" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={resetViewport}
          title="Reset zoom (Ctrl/Cmd+0)"
          className="min-w-[3.75rem] rounded-lg px-2 py-1.5 text-center font-mono text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
        >
          {percentage}%
        </button>

        <button
          type="button"
          onClick={() => handleZoom('in')}
          aria-label="Zoom in"
          title="Zoom in"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <line x1="12" y1="5" x2="12" y2="19" strokeLinecap="round" />
            <line x1="5" y1="12" x2="19" y2="12" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={resetViewport}
          title="Reset view (Ctrl/Cmd+0)"
          className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          Reset
        </button>

        <div className="mx-1 h-5 w-px bg-slate-200" />

        <button
          type="button"
          onClick={duplicateSelectedItems}
          disabled={selectedCount === 0}
          aria-label="Duplicate selected items"
          title="Duplicate (Ctrl/Cmd+D)"
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
            selectedCount > 0
              ? 'text-slate-700 hover:bg-slate-100'
              : 'cursor-not-allowed text-slate-300'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path
              d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <button
          type="button"
          onClick={sendSelectedToBack}
          disabled={selectedCount === 0}
          aria-label="Send to back"
          title="Send to back"
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
            selectedCount > 0
              ? 'text-slate-700 hover:bg-slate-100'
              : 'cursor-not-allowed text-slate-300'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="8" y="8" width="12" height="12" rx="1.5" />
            <path d="M4 16V6a2 2 0 0 1 2-2h10" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={bringSelectedToFront}
          disabled={selectedCount === 0}
          aria-label="Bring to front"
          title="Bring to front"
          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
            selectedCount > 0
              ? 'text-slate-700 hover:bg-slate-100'
              : 'cursor-not-allowed text-slate-300'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <rect x="4" y="4" width="12" height="12" rx="1.5" />
            <path d="M8 20h10a2 2 0 0 0 2-2V8" strokeLinecap="round" />
          </svg>
        </button>

        <button
          type="button"
          onClick={deleteSelectedItems}
          disabled={selectedCount === 0}
          aria-label="Delete selected items"
          title="Delete selected (Delete/Backspace)"
          className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
            selectedCount > 0 ? 'text-red-600 hover:bg-red-50' : 'cursor-not-allowed text-slate-300'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <polyline points="3 6 5 6 21 6" strokeLinecap="round" strokeLinejoin="round" />
            <path
              d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14Z"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Delete{selectedCount > 0 ? ` (${selectedCount})` : ''}</span>
        </button>
      </div>
    </div>
  );
}
