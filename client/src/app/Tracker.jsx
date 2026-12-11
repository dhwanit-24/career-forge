import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DndContext, DragOverlay, PointerSensor, closestCorners, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { motion } from 'framer-motion';
import { ExternalLink, GripVertical, Plus } from 'lucide-react';
import { api } from '../api';
import { Button, Field, Input, Modal, Select, Skeleton, Textarea, cn } from '../ui';
import { Confirm, PageHead, useAct } from './bits';
import { DatePick } from '../pickers';

const COLS = [['applied', 'Applied'], ['interviewing', 'Interviewing'], ['offered', 'Offered'], ['rejected', 'Rejected']];
const group = (jobs) => Object.fromEntries(COLS.map(([k]) => [k, jobs.filter((j) => j.status === k).sort((a, b) => a.order - b.order).map((j) => j._id)]));

function Card({ job, onOpen, overlay }) {
  const s = useSortable({ id: job._id });
  return (
    <div ref={s.setNodeRef} style={{ transform: CSS.Transform.toString(s.transform), transition: s.transition }}
      className={cn('flex items-start gap-1.5 rounded-xl border bg-card p-3 shadow-sm', s.isDragging && !overlay && 'opacity-30', overlay && 'rotate-2 shadow-xl')}>
      <button {...s.attributes} {...s.listeners} aria-label="Drag" className="mt-0.5 cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-accent active:cursor-grabbing"><GripVertical className="size-4" /></button>
      <button onClick={() => onOpen(job)} className="min-w-0 flex-1 text-left">
        <p className="truncate font-medium">{job.company}</p>
        <p className="truncate text-sm text-muted-foreground">{job.role || 'Role not set'}</p>
        {job.appliedAt && <p className="mono mt-1.5 text-[11px] text-muted-foreground">{new Date(job.appliedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p>}
      </button>
    </div>
  );
}

function Column({ id, label, ids, byId, onOpen, onAdd }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div className={cn('flex min-h-[22rem] flex-col rounded-2xl bg-muted/60 p-3 transition-colors', isOver && 'bg-accent')}>
      <div className="mb-3 flex items-center justify-between px-1.5">
        <h2 className="text-sm font-semibold">{label} <span className="mono ml-1 rounded-full bg-background px-2 py-0.5 text-xs text-muted-foreground">{ids.length}</span></h2>
        <button onClick={() => onAdd(id)} aria-label={`Add to ${label}`} className="rounded-full p-1 hover:bg-background"><Plus className="size-4" /></button>
      </div>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="flex flex-1 flex-col gap-2.5">{ids.map((i) => <Card key={i} job={byId[i]} onOpen={onOpen} />)}</div>
      </SortableContext>
    </div>
  );
}

export default function Tracker() {
  const { data: jobs, isLoading } = useQuery({ queryKey: ['jobs'], queryFn: () => api('/jobs') });
  const { data: resumes } = useQuery({ queryKey: ['resumes'], queryFn: () => api('/resumes') });
  const [cols, setCols] = useState(), [active, setActive] = useState(), [form, setForm] = useState(), [del, setDel] = useState();
  useEffect(() => { if (jobs && !active) setCols(group(jobs)); }, [jobs]);
  const byId = Object.fromEntries((jobs || []).map((j) => [j._id, j]));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const keys = ['jobs'];
  const save = useAct((f) => (f._id ? api(`/jobs/${f._id}`, { method: 'PATCH', body: clean(f) }) : api('/jobs', { method: 'POST', body: clean(f) })), { keys, ok: 'Saved', done: () => setForm() });
  const remove = useAct((id) => api(`/jobs/${id}`, { method: 'DELETE' }), { keys, ok: 'Removed', done: () => { setDel(); setForm(); } });
  const reorder = useAct((c) => api('/jobs/reorder', { method: 'POST', body: { items: Object.entries(c).flatMap(([status, ids]) => ids.map((id, order) => ({ id, status, order }))) } }), { keys });
  const clean = ({ company, role, link, notes, resumeId, appliedAt, status }) => ({ company, role, link, notes, resumeId: resumeId || null, appliedAt: appliedAt || null, status });
  const where = (id) => (cols && (id in cols ? id : Object.keys(cols).find((k) => cols[k].includes(id))));

  function over({ active: a, over: o }) {
    if (!o) return;
    const from = where(a.id), to = where(o.id);
    if (!from || !to || from === to) return;
    setCols((c) => { const i = c[to].indexOf(o.id); return { ...c, [from]: c[from].filter((x) => x !== a.id), [to]: [...c[to].slice(0, i < 0 ? c[to].length : i), a.id, ...c[to].slice(i < 0 ? c[to].length : i)] }; });
  }
  function end({ active: a, over: o }) {
    setActive();
    let next = cols;
    const c = where(a.id);
    if (o && c && c === where(o.id)) { const i = cols[c].indexOf(a.id), j = cols[c].indexOf(o.id); if (i !== j && j >= 0) { next = { ...cols, [c]: arrayMove(cols[c], i, j) }; setCols(next); } }
    reorder.mutate(next);
  }

  return (
    <>
      <PageHead title="Job tracker" sub="Drag cards between columns as your applications move along."><Button size="lg" onClick={() => setForm({ company: '', status: 'applied' })}><Plus className="size-4" /> Add application</Button></PageHead>
      {isLoading || !cols ? <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-80" />)}</div> : (
        <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={({ active: a }) => setActive(byId[a.id])} onDragOver={over} onDragEnd={end} onDragCancel={() => { setActive(); setCols(group(jobs)); }}>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {COLS.map(([k, l]) => <Column key={k} id={k} label={l} ids={cols[k]} byId={byId} onOpen={(j) => setForm({ ...j, appliedAt: j.appliedAt?.slice(0, 10) })} onAdd={(status) => setForm({ company: '', status })} />)}
          </motion.div>
          <DragOverlay>{active && <Card job={active} onOpen={() => {}} overlay />}</DragOverlay>
        </DndContext>
      )}

      <Modal open={!!form} onClose={() => setForm()} title={form?._id ? 'Edit application' : 'New application'}
        footer={<>{form?._id && <Button variant="ghost" className="mr-auto text-destructive" onClick={() => setDel(form)}>Delete</Button>}<Button variant="ghost" onClick={() => setForm()}>Cancel</Button><Button loading={save.isPending} disabled={!form?.company?.trim()} onClick={() => save.mutate(form)}>Save</Button></>}>
        {form && (
          <div className="grid gap-4">
            <Field label="Company">{(id) => <Input id={id} autoFocus value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />}</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Role">{(id) => <Input id={id} value={form.role || ''} onChange={(e) => setForm({ ...form, role: e.target.value })} />}</Field>
              <Field label="Applied on">{(id) => <DatePick id={id} mode="day" value={form.appliedAt || ''} onChange={(v) => setForm({ ...form, appliedAt: v })} />}</Field>
            </div>
            <Field label="Status">{(id) => <Select id={id} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{COLS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
            <Field label="Resume used">{(id) => <Select id={id} value={form.resumeId || ''} onChange={(e) => setForm({ ...form, resumeId: e.target.value })}><option value="">None</option>{resumes?.map((r) => <option key={r._id} value={r._id}>{r.title}</option>)}</Select>}</Field>
            <Field label="Job link">{(id) => <div className="flex gap-2"><Input id={id} placeholder="https://" value={form.link || ''} onChange={(e) => setForm({ ...form, link: e.target.value })} />{form.link && <a href={form.link} target="_blank" rel="noreferrer" aria-label="Open link" className="grid size-10 shrink-0 place-items-center rounded-xl border hover:bg-accent"><ExternalLink className="size-4" /></a>}</div>}</Field>
            <Field label="Notes">{(id) => <Textarea id={id} rows={3} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />}</Field>
          </div>
        )}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel()} title="Delete this application?" action={() => remove.mutate(del._id)} loading={remove.isPending}>{del?.company} will be removed from your board.</Confirm>
    </>
  );
}
