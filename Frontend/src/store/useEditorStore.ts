import { create } from 'zustand';

interface EditorState {
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  selectedId: null,
  setSelectedId: (id) => set({ selectedId: id }),
}));
