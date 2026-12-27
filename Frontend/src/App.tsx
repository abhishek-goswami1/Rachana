import { Sidebar } from './components/Sidebar';
import { CanvasEditor } from './features/canvas/CanvasEditor';

export default function App() {
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-100 text-slate-900">
      <Sidebar />
      <CanvasEditor />
    </div>
  );
}
