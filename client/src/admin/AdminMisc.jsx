import { Fragment, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileUp, Plus, Trash2 } from 'lucide-react';
import { api, useConfig } from '../api';
import { Badge, Button, Field, Input, Modal, Select, Skeleton, Switch, Textarea, ago } from '../ui';
import { PageHead, useAct } from '../app/bits';
import { Pager } from './AdminUsers';
import { ask, toast } from '../store';

// ======================= phrase libraries =======================
function parseCsv(text) {
  return text.trim().split(/\r?\n/).slice(1).map((line) => {
    const m = line.match(/^([^,]+),([^,]+),("(?:[^"]|"")*"|[^,]*)/);
    return m && { sector: m[1].trim(), type: m[2].trim(), text: m[3].replace(/^"|"$/g, '').replace(/""/g, '"').trim() };
  }).filter(Boolean);
}

export function Phrases() {
  const qc = useQueryClient(), { data: cfg } = useConfig(), sectors = cfg?.onboarding.find((q) => q.key === 'sector')?.options || [], file = useRef();
  const [f, setF] = useState({ sector: '', type: '', q: '' }), [page, setPage] = useState(1), [add, setAdd] = useState(), keys = new URLSearchParams({ ...f, page, limit: 15 }).toString();
  const { data } = useQuery({ queryKey: ['admin-phrases', keys], queryFn: () => api(`/admin/phrases?${keys}`), placeholderData: (p) => p });
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-phrases'] });
  const create = useAct(() => api('/admin/phrases', { method: 'POST', body: add }), { ok: 'Added', done: () => { setAdd(); refresh(); } });
  const toggle = useAct(({ id, active }) => api(`/admin/phrases/${id}`, { method: 'PATCH', body: { active } }), { done: refresh });
  const remove = useAct((id) => api(`/admin/phrases/${id}`, { method: 'DELETE' }), { done: refresh });
  const imp = useAct((items) => api('/admin/phrases/import', { method: 'POST', body: { items } }), { done: (d) => { toast(`Imported ${d.imported} phrases`); refresh(); } });
  async function onFile(e) {
    const file0 = e.target.files[0];
    if (!file0) return;
    try { const t = await file0.text(); imp.mutate(file0.name.endsWith('.json') ? JSON.parse(t) : parseCsv(t)); } catch { toast('Could not read that file. Use JSON or CSV with sector,type,text columns.', 'error'); }
    e.target.value = '';
  }
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(1); };
  return (
    <>
      <PageHead title="Phrase libraries" sub="Action verbs and bullet points users insert in one click, grouped by sector.">
        <a href="/api/v1/admin/phrases/export?format=csv" className="inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium hover:bg-accent"><Download className="size-4" /> CSV</a>
        <a href="/api/v1/admin/phrases/export?format=json" className="inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium hover:bg-accent"><Download className="size-4" /> JSON</a>
        <Button variant="outline" onClick={() => file.current.click()}><FileUp className="size-4" /> Import</Button><input ref={file} type="file" accept=".json,.csv" className="sr-only" onChange={onFile} />
        <Button onClick={() => setAdd({ sector: sectors[0] || '', type: 'bullet', text: '' })}><Plus className="size-4" /> Add</Button>
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-3">
        <Input aria-label="Search" placeholder="Search text" value={f.q} onChange={set('q')} className="max-w-xs" />
        <Select aria-label="Sector" value={f.sector} onChange={set('sector')} className="w-56"><option value="">All sectors</option>{sectors.map((s) => <option key={s}>{s}</option>)}</Select>
        <Select aria-label="Type" value={f.type} onChange={set('type')} className="w-36"><option value="">All types</option><option value="bullet">Bullets</option><option value="verb">Verbs</option></Select>
      </div>
      {!data ? <Skeleton className="h-96" /> : (
        <div className="overflow-hidden rounded-2xl border"><table className="w-full text-sm"><tbody className="divide-y">
          {data.items.map((p) => (
            <tr key={p._id} className="hover:bg-muted/30"><td className="px-4 py-3"><p className={p.active ? '' : 'text-muted-foreground line-through'}>{p.text}</p><p className="text-xs text-muted-foreground">{p.sector} · {p.type}</p></td><td className="w-36 px-4 py-3"><div className="flex items-center justify-end gap-2"><Switch label="Active" checked={p.active} onChange={(active) => toggle.mutate({ id: p._id, active })} /><Button variant="ghost" size="icon" aria-label="Delete" onClick={async () => (await ask({ title: 'Delete this phrase?', body: 'Users will no longer see it in the phrase library.', label: 'Delete', danger: true })) && remove.mutate(p._id)}><Trash2 className="size-4 text-destructive" /></Button></div></td></tr>
          ))}
        </tbody></table></div>
      )}
      {data && <Pager page={page} total={data.total} limit={15} onPage={setPage} />}
      <Modal open={!!add} onClose={() => setAdd()} title="Add phrase" footer={<><Button variant="ghost" onClick={() => setAdd()}>Cancel</Button><Button loading={create.isPending} disabled={(add?.text || '').trim().length < 2} onClick={() => create.mutate()}>Add</Button></>}>
        {add && <div className="grid gap-4"><Field label="Sector">{(i) => <Select id={i} value={add.sector} onChange={(e) => setAdd({ ...add, sector: e.target.value })}>{sectors.map((s) => <option key={s}>{s}</option>)}</Select>}</Field><Field label="Type">{(i) => <Select id={i} value={add.type} onChange={(e) => setAdd({ ...add, type: e.target.value })}><option value="bullet">Bullet point</option><option value="verb">Action verb</option></Select>}</Field><Field label="Text">{(i) => <Textarea id={i} rows={3} value={add.text} onChange={(e) => setAdd({ ...add, text: e.target.value })} />}</Field></div>}
      </Modal>
    </>
  );
}

// ======================= feature flags =======================
export function Flags() {
  const qc = useQueryClient(), { data } = useQuery({ queryKey: ['admin-flags'], queryFn: () => api('/admin/flags') });
  const flip = useAct(({ key, enabled }) => api(`/admin/flags/${key}`, { method: 'PATCH', body: { enabled } }), { done: () => { qc.invalidateQueries({ queryKey: ['admin-flags'] }); qc.invalidateQueries({ queryKey: ['config'] }); } });
  return (
    <>
      <PageHead title="Feature flags" sub="Switch a feature off for everyone, instantly. Users see a friendly message." />
      {!data ? <Skeleton className="h-80" /> : (
        <div className="divide-y overflow-hidden rounded-2xl border">
          {data.map((f) => (
            <div key={f.key} className="flex items-center justify-between gap-4 bg-card px-5 py-4"><div><p className="mono text-sm font-medium">{f.key}</p><p className="text-sm text-muted-foreground">{f.description}</p></div><div className="flex items-center gap-3"><Badge tone={f.enabled ? 'ok' : 'bad'}>{f.enabled ? 'on' : 'off'}</Badge><Switch label={f.key} checked={f.enabled} onChange={(enabled) => flip.mutate({ key: f.key, enabled })} /></div></div>
          ))}
        </div>
      )}
    </>
  );
}

// ======================= audit log =======================
export function Audit() {
  const [action, setAction] = useState(''), [page, setPage] = useState(1), [open, setOpen] = useState();
  const { data } = useQuery({ queryKey: ['audit', action, page], queryFn: () => api(`/admin/audit?action=${action}&page=${page}&limit=20`), placeholderData: (p) => p });
  return (
    <>
      <PageHead title="Audit log" sub="Who did what, and when. Entries can never be edited or deleted." />
      <div className="mb-4"><Select aria-label="Filter" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} className="w-56"><option value="">All actions</option>{['user', 'staff', 'template', 'phrase', 'flag', 'settings', 'users'].map((a) => <option key={a} value={a}>{a}.*</option>)}</Select></div>
      {!data ? <Skeleton className="h-96" /> : (
        <div className="overflow-hidden rounded-2xl border"><div className="max-h-[34rem] overflow-auto"><table className="w-full text-sm">
          <thead className="sticky top-0 bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3">When</th><th className="px-4 py-3">Who</th><th className="px-4 py-3">Action</th><th className="hidden px-4 py-3 md:table-cell">Target</th><th className="hidden px-4 py-3 lg:table-cell">IP</th></tr></thead>
          <tbody className="divide-y">
            {data.items.map((a) => (
              <Fragment key={a._id}>
                <tr onClick={() => setOpen(open === a._id ? null : a._id)} className="cursor-pointer hover:bg-muted/40"><td className="px-4 py-3 text-muted-foreground" title={new Date(a.createdAt).toLocaleString()}>{ago(a.createdAt)}</td><td className="px-4 py-3">{a.actorName} <span className="text-xs text-muted-foreground">{a.actorRole?.replace('_', ' ')}</span></td><td className="mono px-4 py-3">{a.action}</td><td className="mono hidden max-w-[10rem] truncate px-4 py-3 text-muted-foreground md:table-cell">{a.targetType}:{a.targetId}</td><td className="mono hidden px-4 py-3 text-muted-foreground lg:table-cell">{a.ip}</td></tr>
                {open === a._id && <tr className="bg-muted/30"><td colSpan={5} className="px-4 py-3"><pre className="mono overflow-auto text-xs">{JSON.stringify({ reason: a.reason, before: a.before, after: a.after, agent: a.userAgent }, null, 2)}</pre></td></tr>}
              </Fragment>
            ))}
          </tbody>
        </table></div></div>
      )}
      {data && <Pager page={page} total={data.total} onPage={setPage} />}
    </>
  );
}

// ======================= site settings =======================
export function AdminSettings() {
  const qc = useQueryClient(), { data } = useQuery({ queryKey: ['admin-settings'], queryFn: () => api('/admin/settings') });
  const [s, setS] = useState();
  const v = s || data;
  const save = useAct(() => api('/admin/settings', { method: 'PATCH', body: { freeResumeLimit: +v.freeResumeLimit, maintenance: v.maintenance, banner: v.banner, onboarding: v.onboarding } }), { ok: 'Settings saved', done: () => { setS(); qc.invalidateQueries({ queryKey: ['admin-settings'] }); qc.invalidateQueries({ queryKey: ['config'] }); } });
  if (!v) return <Skeleton className="h-96" />;
  const q = (i, patch) => setS({ ...v, onboarding: v.onboarding.map((x, n) => (n === i ? { ...x, ...patch } : x)) });
  return (
    <>
      <PageHead title="Site settings" sub="Limits, announcements and the questions new users are asked."><Button size="lg" loading={save.isPending} disabled={!s} onClick={() => save.mutate()}>Save changes</Button></PageHead>
      <div className="grid max-w-3xl gap-5">
        <div className="grid gap-4 rounded-2xl border bg-card p-6">
          <Field label="Resumes per free user" hint="Applies to everyone on the free plan."><Input type="number" min="1" max="100" value={v.freeResumeLimit} onChange={(e) => setS({ ...v, freeResumeLimit: e.target.value })} className="w-28" /></Field>
          <Field label="Announcement banner" hint="Shown at the top of the app. Leave empty to hide."><Input value={v.banner} maxLength={200} onChange={(e) => setS({ ...v, banner: e.target.value })} placeholder="e.g. Scheduled maintenance on Sunday 2 AM" /></Field>
          <div className="flex items-center justify-between rounded-xl bg-muted p-4"><div><p className="font-medium">Maintenance mode</p><p className="text-sm text-muted-foreground">Regular users see a maintenance message. Staff can still sign in.</p></div><Switch label="Maintenance mode" checked={v.maintenance} onChange={(maintenance) => setS({ ...v, maintenance })} /></div>
        </div>
        <div className="grid gap-4 rounded-2xl border bg-card p-6">
          <div><h2 className="font-semibold">Onboarding questions</h2><p className="text-sm text-muted-foreground">Asked once after sign-up. Leave options empty for a free-text answer.</p></div>
          {v.onboarding.map((o, i) => (
            <div key={o.key} className="grid gap-3 rounded-xl border p-4">
              <div className="flex items-center justify-between"><span className="mono text-xs text-muted-foreground">{o.key}</span>{v.onboarding.length > 1 && <Button variant="ghost" size="sm" onClick={() => setS({ ...v, onboarding: v.onboarding.filter((_, n) => n !== i) })}>Remove</Button>}</div>
              <Input aria-label="Question" value={o.label} onChange={(e) => q(i, { label: e.target.value })} />
              <Textarea aria-label="Options" rows={2} value={o.options.join(', ')} onChange={(e) => q(i, { options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="Options, comma separated" />
            </div>
          ))}
          {v.onboarding.length < 6 && <Button variant="outline" className="w-fit" onClick={() => setS({ ...v, onboarding: [...v.onboarding, { key: `q${v.onboarding.length + 1}`.replace(/\d/g, (d) => 'abcdefghij'[d]), label: 'New question', options: [] }] })}><Plus className="size-4" /> Add question</Button>}
        </div>
      </div>
    </>
  );
}
