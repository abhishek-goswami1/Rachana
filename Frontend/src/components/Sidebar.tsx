export function Sidebar() {
  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-4 py-3">
        <h1 className="text-base font-semibold tracking-tight text-slate-900">Rachana</h1>
        <p className="text-xs text-slate-500">UI Prototyping Editor</p>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        <p className="text-xs font-medium tracking-wider text-slate-400 uppercase">Elements</p>
        <p className="mt-2 text-sm text-slate-500">Drag-and-drop components will appear here.</p>
      </div>
    </aside>
  );
}
