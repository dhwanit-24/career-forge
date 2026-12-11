import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, FileUp, History, PencilRuler, Plus, Archive } from 'lucide-react';
import { BASE_HTML, ORDER, SAMPLE, SECTIONS, emptyCustom } from '@cf/shared';
import { api } from '../api';
import { Badge, Button, Field, Input, Modal, Select, Skeleton, Switch, Textarea, cn, field } from '../ui';
import { ColorPick, FontSelect } from '../pickers';
import { ask } from '../store';
import { ResumeView } from '../Preview';
import { PageHead, useAct } from '../app/bits';

const CUSTOM = emptyCustom();
const TONE = { published: 'ok', draft: 'warn', archived: 'muted' };
const CATS = ['ats-safe', 'modern', 'creative', 'fresher', 'executive', 'professional'];

// form-based builder with a live preview; every save keeps the previous version for rollback
function Builder({ tpl, onClose }) {
  const qc = useQueryClient(), isNew = !tpl._id;
  const [f, setF] = useState({ name: tpl.name || '', category: tpl.category || 'modern', tags: (tpl.tags || []).join(', '), layoutType: tpl.layout?.type || 'one', sidebar: tpl.layout?.sidebar || [], accent: tpl.theme?.accent || '#2563eb', fontHeading: tpl.theme?.fontHeading || 'Poppins', fontBody: tpl.theme?.fontBody || 'Inter', baseSize: tpl.theme?.baseSize || 10.5, margin: tpl.page?.margin || 40, css: tpl.css || '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'number' || e.target.type === 'range' ? +e.target.value : e.target.value });
  const body = () => ({ name: f.name, category: f.category, tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean), layoutType: f.layoutType, sidebar: f.sidebar, accent: f.accent, fontHeading: f.fontHeading, fontBody: f.fontBody, baseSize: f.baseSize, margin: f.margin, css: f.css });
  const save = useAct(() => (isNew ? api('/admin/templates', { method: 'POST', body: body() }) : api(`/admin/templates/${tpl._id}`, { method: 'PATCH', body: body() })), { ok: 'Template saved', done: () => { qc.invalidateQueries({ queryKey: ['admin-templates'] }); qc.invalidateQueries({ queryKey: ['templates'] }); onClose(); } });
  const back = useAct((version) => api(`/admin/templates/${tpl._id}/rollback`, { method: 'POST', body: { version } }), { ok: 'Rolled back', done: () => { qc.invalidateQueries({ queryKey: ['admin-templates'] }); qc.invalidateQueries({ queryKey: ['templates'] }); onClose(); } });
  const live = { ...tpl, html: tpl.html || '', layout: { ...tpl.layout, type: f.layoutType, sidebar: f.sidebar, order: tpl.layout?.order || ORDER }, theme: { accent: f.accent, fontHeading: f.fontHeading, fontBody: f.fontBody, baseSize: f.baseSize }, page: { ...tpl.page, margin: f.margin }, css: f.css };
  const toggle = (k) => setF({ ...f, sidebar: f.sidebar.includes(k) ? f.sidebar.filter((x) => x !== k) : [...f.sidebar, k] });
  const docx = tpl.kind === 'docx';
  return (
    <Modal open onClose={onClose} wide title={isNew ? 'New template' : `Edit ${tpl.name}`} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={save.isPending} disabled={f.name.trim().length < 2} onClick={() => save.mutate()}>{isNew ? 'Create and publish' : 'Save new version'}</Button></>}>
      <div className="grid gap-6 md:grid-cols-[1fr_1fr]">
        <div className="grid content-start gap-4">
          <Field label="Name">{(i) => <Input id={i} value={f.name} onChange={set('name')} />}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">{(i) => <Select id={i} value={f.category} onChange={set('category')}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
            <Field label="Tags">{(i) => <Input id={i} value={f.tags} onChange={set('tags')} placeholder="Modern, ATS-safe" />}</Field>
          </div>
          {!docx && <>
            <Field label="Layout">{(i) => <Select id={i} value={f.layoutType} onChange={set('layoutType')}><option value="one">One column</option><option value="two">Two columns (sidebar)</option></Select>}</Field>
            {f.layoutType === 'two' && <Field label="Sidebar sections"><div className="flex flex-wrap gap-2">{ORDER.map((k) => <button key={k} type="button" onClick={() => toggle(k)} aria-pressed={f.sidebar.includes(k)} className={cn('rounded-full border px-3 py-1 text-xs', f.sidebar.includes(k) && 'border-primary bg-primary text-primary-foreground')}>{SECTIONS[k]}</button>)}</div></Field>}
          </>}
          <div className="grid grid-cols-3 gap-3">
            <Field label="Accent">{(i) => <ColorPick id={i} value={f.accent} onChange={(c) => setF((p) => ({ ...p, accent: c }))} trigger={(t) => <button ref={t.ref} id={t.id} type="button" onClick={t.onClick} className={cn(field, 'flex h-10 w-full items-center gap-2')}><span className="size-5 shrink-0 rounded-full border" style={{ background: f.accent }} /><span className="mono truncate text-xs">{f.accent}</span></button>} />}</Field>
            <Field label="Heading font">{(i) => <FontSelect id={i} value={f.fontHeading} onChange={set('fontHeading')} />}</Field>
            <Field label="Body font">{(i) => <FontSelect id={i} value={f.fontBody} onChange={set('fontBody')} />}</Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={`Text size ${f.baseSize}pt`}>{(i) => <input id={i} type="range" min="9" max="12" step="0.5" value={f.baseSize} onChange={set('baseSize')} className="accent-[var(--primary)]" />}</Field>
            <Field label={`Page margin ${f.margin}px`}>{(i) => <input id={i} type="range" min="20" max="72" step="2" value={f.margin} onChange={set('margin')} className="accent-[var(--primary)]" />}</Field>
          </div>
          <Field label="Extra CSS (advanced)" hint="Scoped to the resume. Imports and url() are stripped.">{(i) => <Textarea id={i} rows={5} className="mono text-xs" value={f.css} onChange={set('css')} placeholder=".paper h2 { letter-spacing: .2em }" />}</Field>
          {!isNew && tpl.history?.length > 0 && (
            <div><h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium"><History className="size-4" /> Version history · current v{tpl.version}</h3>
              <ul className="grid gap-1.5">{[...tpl.history].reverse().slice(0, 6).map((h) => <li key={h.version} className="flex items-center justify-between rounded-lg border px-3 py-1.5 text-sm"><span>v{h.version} <span className="text-muted-foreground">· {new Date(h.at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span></span><Button size="sm" variant="ghost" onClick={async () => (await ask({ title: `Roll back to version ${h.version}?`, body: 'The template returns to how it looked then. Every resume using it changes with it.', label: 'Roll back' })) && back.mutate(h.version)}>Roll back</Button></li>)}</ul></div>
          )}
        </div>
        <div className="rounded-2xl bg-muted p-4 md:sticky md:top-0 md:self-start"><div className="overflow-hidden rounded bg-white shadow-lg ring-1 ring-black/5"><ResumeView content={SAMPLE} custom={CUSTOM} tpl={live} /></div><p className="mono mt-2 text-center text-[11px] text-muted-foreground">LIVE PREVIEW WITH SAMPLE DATA</p></div>
      </div>
    </Modal>
  );
}

function Upload({ open, onClose }) {
  const qc = useQueryClient(), ref = useRef(), [name, setName] = useState(''), [cat, setCat] = useState('professional'), [file, setFile] = useState(), [err, setErr] = useState();
  const up = useAct(() => { const fd = new FormData(); fd.append('file', file); fd.append('name', name); fd.append('category', cat); return api('/admin/templates/upload', { method: 'POST', form: fd }); }, { ok: 'Template uploaded and published', done: () => { qc.invalidateQueries({ queryKey: ['admin-templates'] }); qc.invalidateQueries({ queryKey: ['templates'] }); onClose(); setFile(); setName(''); } });
  return (
    <Modal open={open} onClose={onClose} title="Upload a Word template" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={up.isPending} disabled={!file} onClick={() => { setErr(); up.mutate(undefined, { onError: (e) => setErr(e.message) }); }}>Upload and publish</Button></>}>
      <div className="grid gap-4">
        <p className="text-sm leading-relaxed text-muted-foreground">Upload a <b>.docx</b> that contains placeholders such as <code className="mono rounded bg-muted px-1">{'{{name}}'}</code>, <code className="mono rounded bg-muted px-1">{'{{title}}'}</code>, and loops like <code className="mono rounded bg-muted px-1">{'{{#experience}}'}</code> … <code className="mono rounded bg-muted px-1">{'{{/experience}}'}</code>. It becomes a template users can pick immediately, and the same file is filled for Word exports. See <code className="mono rounded bg-muted px-1">samples/faculty-demo-template.docx</code>. PDFs cannot be converted.</p>
        <button type="button" onClick={() => ref.current.click()} className="grid place-items-center rounded-2xl border-2 border-dashed p-8 text-sm text-muted-foreground hover:bg-accent/50"><FileUp className="mb-2 size-6" />{file ? file.name : 'Choose a .docx file'}</button>
        <input ref={ref} type="file" accept=".docx" className="sr-only" onChange={(e) => { setFile(e.target.files[0]); if (!name && e.target.files[0]) setName(e.target.files[0].name.replace(/\.docx$/i, '')); }} />
        <Field label="Template name">{(i) => <Input id={i} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Category">{(i) => <Select id={i} value={cat} onChange={(e) => setCat(e.target.value)}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select>}</Field>
        {err && <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{err}</p>}
      </div>
    </Modal>
  );
}

export default function AdminTemplates() {
  const qc = useQueryClient(), { data } = useQuery({ queryKey: ['admin-templates'], queryFn: () => api('/admin/templates') });
  const [edit, setEdit] = useState(), [upload, setUpload] = useState(false);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-templates'] }); qc.invalidateQueries({ queryKey: ['templates'] }); };
  const status = useAct(({ id, status }) => api(`/admin/templates/${id}/status`, { method: 'POST', body: { status } }), { done: refresh });
  const dup = useAct((id) => api(`/admin/templates/${id}/duplicate`, { method: 'POST' }), { ok: 'Duplicated as draft', done: refresh });
  return (
    <>
      <PageHead title="Templates" sub="Turn templates on or off, edit them, or add new ones without writing code.">
        <Button variant="outline" onClick={() => setUpload(true)}><FileUp className="size-4" /> Upload Word file</Button>
        <Button onClick={() => setEdit({ layout: { type: 'one', sidebar: [], order: ORDER }, theme: {}, page: {}, html: BASE_HTML })}><Plus className="size-4" /> Build new</Button>
      </PageHead>
      {!data ? <Skeleton className="h-96" /> : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((t) => (
            <div key={t._id} className={cn('overflow-hidden rounded-2xl border bg-card', t.status !== 'published' && 'opacity-80')}>
              <div className="h-56 overflow-hidden bg-muted p-4"><div className="overflow-hidden rounded bg-white shadow ring-1 ring-black/5">{t.html && <ResumeView content={SAMPLE} custom={CUSTOM} tpl={t} />}</div></div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2"><p className="truncate font-medium">{t.name}</p><Switch label={`Publish ${t.name}`} checked={t.status === 'published'} onChange={(on) => status.mutate({ id: t._id, status: on ? 'published' : 'draft' })} /></div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5"><Badge tone={TONE[t.status]}>{t.status}</Badge><Badge>{t.category}</Badge>{t.kind === 'docx' && <Badge tone="ink">Word upload</Badge>}<span className="mono text-xs text-muted-foreground">v{t.version} · {t.usageCount} uses</span></div>
                <div className="mt-3 flex gap-1.5"><Button size="sm" variant="outline" onClick={() => setEdit(t)}><PencilRuler className="size-3.5" /> Edit</Button><Button size="sm" variant="ghost" onClick={() => dup.mutate(t._id)} aria-label="Duplicate"><Copy className="size-3.5" /></Button>{t.status !== 'archived' && <Button size="sm" variant="ghost" onClick={async () => (await ask({ title: `Archive ${t.name}?`, body: 'It disappears from the gallery for everyone. Resumes already using it keep working.', label: 'Archive', danger: true })) && status.mutate({ id: t._id, status: 'archived' })} aria-label="Archive"><Archive className="size-3.5" /></Button>}</div>
              </div>
            </div>
          ))}
        </div>
      )}
      {edit && <Builder tpl={edit} onClose={() => setEdit()} />}
      <Upload open={upload} onClose={() => setUpload(false)} />
    </>
  );
}
