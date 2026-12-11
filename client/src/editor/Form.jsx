import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ImagePlus, Plus, Sparkles, Trash2, X } from 'lucide-react';
import { ICONS, LINK_TYPES, SCHEMA, SECTIONS, hasData, newItem } from '@cf/shared';
import { api, useConfig, useMe } from '../api';
import { Button, Field, Input, Modal, Segmented, Select, Textarea, cn } from '../ui';
import { DatePick } from '../pickers';
import { useEditor, toast, ask } from '../store';
import { ease } from '../motion';

const BASICS = [['name', 'Full name'], ['title', 'Job title'], ['email', 'Email'], ['phone', 'Phone']];
const blank = (v) => !String(v ?? '').trim();
const LinkIcon = ({ id }) => <svg viewBox="0 0 24 24" className="size-4 shrink-0 fill-current" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[id] }} />;

// anything added and then left empty is dropped when its parent closes
const prune = (test, fn) => { const s = useEditor.getState(); if (test(s.resume.content)) s.edit(fn); };

function Collapse({ title, count, open, onToggle, children, right }) {
  return (
    <section className="rounded-2xl border bg-card">
      <div className="flex items-center gap-2 px-4 py-3">
        <button onClick={onToggle} aria-expanded={open} className="flex flex-1 items-center gap-2 text-left font-medium">
          <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', !open && '-rotate-90')} />
          {title}{count > 0 && <span className="mono rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">{count}</span>}
        </button>
        {right}
      </div>
      <AnimatePresence initial={false}>
        {open && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease }} className="overflow-hidden"><div className="border-t p-4">{children}</div></motion.div>}
      </AnimatePresence>
    </section>
  );
}

// pre-written bullets and action verbs for the user's sector (Indian job market), inserted with one click
function Phrases({ open, onClose, onPick }) {
  const { data: me } = useMe(), { data: cfg } = useConfig();
  const sectors = cfg?.onboarding.find((q) => q.key === 'sector')?.options || [];
  const [sector, setSector] = useState(me.user.onboarding?.sector || sectors[0] || ''), [type, setType] = useState('bullet'), [added, setAdded] = useState(new Set());
  const { data } = useQuery({ queryKey: ['phrases', sector, type], queryFn: () => api(`/phrases?sector=${encodeURIComponent(sector)}&type=${type}`), enabled: open && !!sector });
  return (
    <Modal open={open} onClose={onClose} title="Phrase library" wide>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select value={sector} onChange={(e) => setSector(e.target.value)} aria-label="Sector" className="w-60">{sectors.map((s) => <option key={s}>{s}</option>)}</Select>
        <Segmented options={[['bullet', 'Bullet points'], ['verb', 'Action verbs']]} value={type} onChange={setType} />
        <p className="text-sm text-muted-foreground">Click to add it to your bullet list, then edit the numbers to match your work.</p>
      </div>
      <div className={cn('grid gap-2', type === 'verb' ? 'grid-cols-2 sm:grid-cols-4' : '')}>
        {data?.map((p) => (
          <button key={p._id} onClick={() => { onPick(p.text, type); setAdded(new Set(added).add(p._id)); }} className={cn('rounded-xl border p-3 text-left text-sm transition hover:bg-accent', added.has(p._id) && 'border-primary bg-accent')}>
            {p.text}{added.has(p._id) && <span className="mono ml-2 text-xs text-muted-foreground">added</span>}
          </button>
        ))}
      </div>
    </Modal>
  );
}

function Bullets({ k, i }) {
  const edit = useEditor((s) => s.edit), bullets = useEditor((s) => s.resume.content[k][i]?.bullets) || [];
  const cfg = useConfig().data, [pick, setPick] = useState(false), [busy, setBusy] = useState();
  const rows = bullets.length ? bullets : [{ text: '' }]; // an empty list still shows one box to type in
  const set = (n, text) => edit((d) => { const b = (d.content[k][i].bullets ||= []); (b[n] ||= { text: '' }).text = text; });
  const rewrite = async (n) => {
    setBusy(n);
    try { set(n, (await api('/ai/rewrite', { method: 'POST', body: { text: bullets[n].text } })).text); } catch (e) { toast(e.message, 'error'); } finally { setBusy(); }
  };
  return (
    <div className="mt-3 grid gap-2">
      <p className="text-[13px] font-medium text-foreground/80">What you did</p>
      {rows.map((b, n) => (
        <div key={n} className="flex items-start gap-1.5">
          <Textarea rows={1} aria-label={`Bullet ${n + 1}`} value={b.text} onChange={(e) => set(n, e.target.value)} placeholder="Start with a verb, add a number" className="field-sizing-content min-h-10 flex-1 resize-none" />
          {cfg?.ai && b.text.length > 4 && <Button variant="ghost" size="icon" aria-label="Improve with AI" loading={busy === n} onClick={() => rewrite(n)}><Sparkles className="size-4" /></Button>}
          {bullets.length > 0 && <Button variant="ghost" size="icon" aria-label="Remove bullet" onClick={() => edit((d) => { d.content[k][i].bullets.splice(n, 1); })}><X className="size-4" /></Button>}
        </div>
      ))}
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => edit((d) => { (d.content[k][i].bullets ||= []).push({ text: '' }); })}><Plus className="size-3.5" /> Add bullet</Button>
        <Button variant="soft" size="sm" onClick={() => setPick(true)}><Sparkles className="size-3.5" /> Phrase library</Button>
      </div>
      <Phrases open={pick} onClose={() => setPick(false)} onPick={(text, type) => edit((d) => { const b = d.content[k][i].bullets ||= []; const last = b.at(-1); if (last && !last.text.trim()) last.text = type === 'verb' ? `${text} ` : text; else b.push({ text: type === 'verb' ? `${text} ` : text }); })} />
    </div>
  );
}

function Item({ k, i }) {
  const sc = SCHEMA[k], item = useEditor((s) => s.resume.content[k][i]), edit = useEditor((s) => s.edit), [open, setOpen] = useState(!item?.[sc.t]);
  if (!item) return null; // a pruned entry can render once more while its section animates closed
  const miss = (f) => hasData(item) && sc.r.includes(f) && blank(item[f]); // once an entry has anything in it, its key fields are required
  const toggle = () => {
    if (open && sc.bullets) prune((c) => c[k][i]?.bullets?.some((b) => blank(b.text)), (d) => { d.content[k][i].bullets = d.content[k][i].bullets.filter((b) => !blank(b.text)); });
    setOpen(!open);
  };
  const remove = async () => {
    const one = sc.label.toLowerCase().replace(/s$/, '');
    if (!hasData(item) || (await ask({ title: `Remove this ${one}?`, body: 'Its details and bullets will be deleted. Ctrl+Z brings them back.', label: 'Remove', danger: true }))) edit((d) => { d.content[k].splice(i, 1); });
  };
  return (
    <div className="rounded-xl border bg-background">
      <div className="flex items-center gap-1 px-3 py-2">
        <button onClick={toggle} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm font-medium"><ChevronDown className={cn('size-3.5 shrink-0 text-muted-foreground transition-transform', !open && '-rotate-90')} /><span className="truncate">{item[sc.t] || `New ${sc.label.toLowerCase().replace(/s$/, '')}`}</span>{sc.r.some(miss) && <span className="shrink-0 text-xs font-normal text-destructive">Incomplete</span>}</button>
        <Button variant="ghost" size="icon" aria-label="Remove" onClick={remove}><Trash2 className="size-4" /></Button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.22, ease }} className="overflow-hidden">
            <div className="border-t p-3">
              <div className="grid grid-cols-2 gap-3">
                {sc.f.map(([f, label, kind]) => (
                  <Field key={f} label={label} error={miss(f) ? 'Required' : undefined} className={['items', 'name', 'role', 'degree'].includes(f) && sc.f.length > 2 ? 'col-span-2' : ''}>
                    {(id) => kind
                      ? <DatePick id={id} mode={kind.replace('+', '')} present={kind.endsWith('+')} invalid={miss(f)} value={item[f] || ''} onChange={(v) => edit((d) => { d.content[k][i][f] = v; })} />
                      : <Input id={id} aria-invalid={miss(f) || undefined} value={item[f] || ''} onChange={(e) => edit((d) => { d.content[k][i][f] = e.target.value; })} />}
                  </Field>
                ))}
              </div>
              {sc.bullets && <Bullets k={k} i={i} />}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ListSection({ k }) {
  const ids = useEditor((s) => s.resume.content[k].map((x, i) => x.id || i).join()), edit = useEditor((s) => s.edit), [open, setOpen] = useState(k === 'experience' || k === 'education');
  const list = ids ? ids.split(',') : [];
  const toggle = () => { if (open) prune((c) => c[k].some((x) => !hasData(x)), (d) => { d.content[k] = d.content[k].filter(hasData); }); setOpen(!open); };
  return (
    <Collapse title={SECTIONS[k]} count={list.length} open={open} onToggle={toggle}
      right={<Button variant="soft" size="sm" onClick={() => { setOpen(true); edit((d) => { d.content[k].push(newItem(k)); }); }}><Plus className="size-3.5" /> Add</Button>}>
      <div className="grid gap-3">
        {!list.length && <p className="text-sm text-muted-foreground">Nothing here yet. Press Add to start.</p>}
        {list.map((id, i) => <Item key={id} k={k} i={i} />)}
      </div>
    </Collapse>
  );
}

function Basics() {
  const b = useEditor((s) => s.resume.content.basics), edit = useEditor((s) => s.edit), [open, setOpen] = useState(true), [up, setUp] = useState(false);
  const links = b.links || [], set = (f) => (e) => edit((d) => { d.content.basics[f] = e.target.value; });
  const setLink = (n, f, v) => edit((d) => { d.content.basics.links[n][f] = v; });
  const toggle = () => { if (open) prune((c) => (c.basics.links || []).some((l) => blank(l.label) && blank(l.url)), (d) => { d.content.basics.links = d.content.basics.links.filter((l) => !blank(l.label) || !blank(l.url)); }); setOpen(!open); };
  async function photo(e) {
    const file = e.target.files[0];
    if (!file) return;
    setUp(true);
    try { const fd = new FormData(); fd.append('file', file); const { url } = await api('/me/photo', { method: 'POST', form: fd }); edit((d) => { d.content.basics.photo = url; }); } catch (x) { toast(x.message, 'error'); } finally { setUp(false); e.target.value = ''; }
  }
  return (
    <Collapse title="Basics" open={open} onToggle={toggle}>
      <div className="grid grid-cols-2 gap-3">
        {BASICS.map(([f, label]) => <Field key={f} label={label} className={f === 'name' || f === 'title' ? 'col-span-2' : ''}>{(id) => <Input id={id} value={b[f] || ''} onChange={set(f)} />}</Field>)}
      </div>
      <div className="mt-3 grid gap-3">
        {LINK_TYPES.map(([f, label, hint]) => (
          <Field key={f} label={<span className="flex items-center gap-1.5"><LinkIcon id={f} />{label}</span>}>{(id) => <Input id={id} placeholder={hint} value={b[f] || ''} onChange={set(f)} />}</Field>
        ))}
        {links.map((l, n) => (
          <div key={n} className="rounded-xl border p-3">
            <div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-1.5 text-[13px] font-medium text-foreground/80"><LinkIcon id="link" />Custom link</span><Button variant="ghost" size="icon" aria-label="Remove link" onClick={() => edit((d) => { d.content.basics.links.splice(n, 1); })}><Trash2 className="size-4" /></Button></div>
            <div className="grid grid-cols-[1fr_1.6fr] gap-2">
              <Field error={(l.url?.trim() && blank(l.label)) ? 'Required' : undefined}>{(id) => <Input id={id} aria-label="Link name" placeholder="Name, e.g. Behance" aria-invalid={(l.url?.trim() && blank(l.label)) || undefined} value={l.label || ''} onChange={(e) => setLink(n, 'label', e.target.value)} />}</Field>
              <Field error={(l.label?.trim() && blank(l.url)) ? 'Required' : undefined}>{(id) => <Input id={id} aria-label="Link address" placeholder="behance.net/you" aria-invalid={(l.label?.trim() && blank(l.url)) || undefined} value={l.url || ''} onChange={(e) => setLink(n, 'url', e.target.value)} />}</Field>
            </div>
          </div>
        ))}
        <Button variant="outline" size="sm" className="w-fit" onClick={() => edit((d) => { (d.content.basics.links ||= []).push({ label: '', url: '' }); })}><Plus className="size-3.5" /> Add Link</Button>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {b.photo ? <img src={b.photo} alt="" className="size-12 shrink-0 rounded-full object-cover" /> : <div className="grid size-12 shrink-0 place-items-center rounded-full bg-muted"><ImagePlus className="size-4 text-muted-foreground" /></div>}
        <label className={cn('inline-flex h-9 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium hover:bg-accent', up && 'opacity-50')}>{up ? 'Uploading…' : b.photo ? 'Change photo' : 'Add photo'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={photo} /></label>
        {b.photo && <Button variant="ghost" size="sm" onClick={() => edit((d) => { d.content.basics.photo = ''; })}>Remove</Button>}
        <p className="basis-full text-xs text-muted-foreground">* Shown only on templates that have a photo slot.</p>
      </div>
    </Collapse>
  );
}

function Summary() {
  const v = useEditor((s) => s.resume.content.basics.summary), edit = useEditor((s) => s.edit), [open, setOpen] = useState(true);
  return (
    <Collapse title="Summary" open={open} onToggle={() => setOpen(!open)}>
      <Textarea rows={4} aria-label="Summary" value={v || ''} onChange={(e) => edit((d) => { d.content.basics.summary = e.target.value; })} placeholder="Two or three lines about who you are and what you bring." />
      <p className="mono mt-1.5 text-right text-[11px] text-muted-foreground">{(v || '').length} chars · aim for 200-350</p>
    </Collapse>
  );
}

export default function Form() {
  return (
    <div className="grid gap-3">
      <Basics />
      <Summary />
      {Object.keys(SCHEMA).map((k) => <ListSection key={k} k={k} />)}
    </div>
  );
}
