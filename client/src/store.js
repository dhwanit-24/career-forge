import { create } from 'zustand';

// ---- toasts
export const useToasts = create(() => ({ items: [] }));
export const toast = (msg, type = 'info') => {
  const id = Math.random();
  useToasts.setState((s) => ({ items: [...s.items, { id, msg, type }] }));
  setTimeout(() => useToasts.setState((s) => ({ items: s.items.filter((i) => i.id !== id) })), 3600);
};

// ---- confirmation popup: `await ask({ title, body, label, danger })` resolves true when the user confirms
export const useAsk = create(() => ({ q: null }));
export const ask = (o) => new Promise((resolve) => useAsk.setState({ q: { ...o, resolve } }));

// ---- theme (class on <html>, remembered per browser and per user)
const stored = () => { try { return localStorage.getItem('cf-theme') || 'light'; } catch { return 'light'; } };
export const useTheme = create((set) => ({
  theme: stored(),
  set: (theme) => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try { localStorage.setItem('cf-theme', theme); } catch { /* private mode */ }
    set({ theme });
  },
}));

// ---- editor: one store holds the resume being typed, undo/redo and the save status
const pick = (r) => ({ title: r.title, templateId: r.templateId, content: r.content, customization: r.customization });
export const useEditor = create((set, get) => ({
  resume: null, status: 'saved', rev: 0, past: [], future: [], lastPush: 0,
  load: (resume) => set({ resume, status: 'saved', rev: 0, past: [], future: [], lastPush: 0 }),
  // edit((draft) => { draft.content.basics.name = 'x' }): draft is a deep copy, so React sees a new object
  edit: (fn) => {
    const { resume, past, lastPush, rev } = get();
    const draft = structuredClone(pick(resume)), now = Date.now();
    fn(draft);
    set({
      resume: { ...resume, ...draft }, status: 'unsaved', rev: rev + 1, future: [], lastPush: now,
      past: now - lastPush > 700 ? [...past.slice(-60), pick(resume)] : past, // typing bursts count as one undo step
    });
  },
  undo: () => { const { past, resume, future, rev } = get(); if (past.length) set({ resume: { ...resume, ...past.at(-1) }, past: past.slice(0, -1), future: [pick(resume), ...future], status: 'unsaved', rev: rev + 1, lastPush: 0 }); },
  redo: () => { const { past, resume, future, rev } = get(); if (future.length) set({ resume: { ...resume, ...future[0] }, future: future.slice(1), past: [...past, pick(resume)], status: 'unsaved', rev: rev + 1, lastPush: 0 }); },
  setStatus: (status) => set({ status }),
}));
