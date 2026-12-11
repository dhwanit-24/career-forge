import { useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Check, Cloud, CloudOff, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button, Modal } from '../ui';
import { toast } from '../store';
import { ease } from '../motion';

export const PageHead = ({ title, sub, children }) => (
  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }} className="mb-8 flex flex-wrap items-end justify-between gap-4">
    <div><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>{sub && <p className="mt-1.5 text-muted-foreground">{sub}</p>}</div>
    <div className="flex gap-2">{children}</div>
  </motion.div>
);

// mutation that toasts errors and refreshes the listed query keys
export function useAct(fn, { keys = [], ok, done } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (d) => { await Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] }))); if (ok) toast(ok); done?.(d); },
    onError: (e) => toast(e.message, 'error'),
  });
}

export function Confirm({ open, onClose, title, children, action, label = 'Delete', loading }) {
  return (
    <Modal open={open} onClose={onClose} title={title} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="danger" loading={loading} onClick={action}>{label}</Button></>}>
      <div className="text-sm leading-relaxed text-muted-foreground">{children}</div>
    </Modal>
  );
}

// debounced autosave: call with a counter that increments on every edit; the save runs ~1.5s after the last one
export function useAutosave({ rev, save, setStatus, delay = 1500 }) {
  const fn = useRef(save);
  fn.current = save;
  useEffect(() => {
    if (!rev) return;
    const t = setTimeout(async () => {
      setStatus('saving');
      try { await fn.current(); setStatus('saved'); } catch (e) { setStatus('error'); toast(e.message, 'error'); }
    }, delay);
    return () => clearTimeout(t);
  }, [rev]);
}

const CHIP = { saved: ['Saved', Check, 'text-muted-foreground'], saving: ['Saving…', Loader2, 'text-muted-foreground'], unsaved: ['Unsaved changes', Cloud, 'text-amber-600'], error: ['Not saved', CloudOff, 'text-destructive'] };
export function SaveChip({ status }) {
  const [label, Icon, tone] = CHIP[status];
  return <span role="status" className={`inline-flex items-center gap-1.5 text-[13px] ${tone}`}><Icon className={`size-3.5 ${status === 'saving' ? 'animate-spin' : ''}`} />{label}</span>;
}
