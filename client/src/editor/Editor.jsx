import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ChevronLeft, ChevronRight, Download, Palette, Redo2, Sparkles, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { PAGES } from '@cf/shared';
import { api, useConfig, useTemplates } from '../api';
import { Button, Segmented, Skeleton, ThemeToggle, cn } from '../ui';
import { useEditor, toast } from '../store';
import { ResumeView } from '../Preview';
import { SaveChip, useAutosave } from '../app/bits';
import ExportDialog from '../app/ExportDialog';
import Form from './Form';
import StylePanel from './StylePanel';
import AiTools from './AiTools';
import { ease } from '../motion';

const useMedia = (q) => {
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => { const mq = matchMedia(q), h = () => setM(mq.matches); mq.addEventListener('change', h); return () => mq.removeEventListener('change', h); }, [q]);
  return m;
};

const TASKS = (c) => [
  [!!c.basics.name, 'Add your name'], [!!c.basics.title, 'Add a job title'], [!!(c.basics.email && c.basics.phone), 'Add email and phone'],
  [(c.basics.summary || '').length > 80, 'Write a short summary'], [c.experience.some((e) => e.role && e.bullets?.some((b) => b.text)), 'Add an experience with bullets'],
  [c.education.some((e) => e.degree), 'Add your education'], [c.skills.some((s) => (s.items || '').split(',').filter(Boolean).length >= 3), 'List at least 3 skills'], [c.projects.length + c.certifications.length > 0, 'Add a project or certification'],
];

function Ring() {
  const c = useEditor((s) => s.resume.content), t = TASKS(c), done = t.filter(([ok]) => ok).length, pct = done / t.length, next = t.filter(([ok]) => !ok).map(([, l]) => l);
  return (
    <div className="flex items-center gap-2" title={next.length ? `Next: ${next.slice(0, 3).join(' · ')}` : 'Complete!'}>
      <svg viewBox="0 0 36 36" className="size-8 -rotate-90" role="img" aria-label={`${Math.round(pct * 100)}% complete`}>
        <circle cx="18" cy="18" r="15" fill="none" strokeWidth="3.5" className="stroke-muted" />
        <motion.circle cx="18" cy="18" r="15" fill="none" strokeWidth="3.5" strokeLinecap="round" className="stroke-foreground" strokeDasharray={94.2} initial={false} animate={{ strokeDashoffset: 94.2 * (1 - pct) }} transition={{ duration: 0.6, ease }} />
      </svg>
      <span className="hidden text-xs leading-tight text-muted-foreground xl:block">{Math.round(pct * 100)}%<br />complete</span>
    </div>
  );
}

function Rail({ tpls, vertical }) {
  const resume = useEditor((s) => s.resume), edit = useEditor((s) => s.edit);
  return (
    <ul className={cn('flex gap-3 p-1', vertical ? 'h-full flex-col overflow-y-auto pb-24' : 'overflow-x-auto pb-2')} aria-label="Templates">
      {tpls.map((t) => {
        const on = t._id === resume.templateId;
        return (
          <li key={t._id} className={vertical ? '' : 'w-28 shrink-0'}>
            <button onClick={() => edit((d) => { d.templateId = t._id; })} aria-pressed={on} aria-label={`Use ${t.name}`} className={cn('block w-full overflow-hidden rounded-lg bg-white p-0 ring-1 ring-border transition hover:-translate-y-0.5 hover:shadow-lg', on && 'ring-2 ring-foreground')}>
              <ResumeView content={resume.content} custom={resume.customization} tpl={t} />
            </button>
            <p className={cn('mt-1.5 truncate text-center text-[11px]', on ? 'font-semibold' : 'text-muted-foreground')}>{t.name}</p>
          </li>
        );
      })}
    </ul>
  );
}

function Preview({ tpl }) {
  const resume = useEditor((s) => s.resume), box = useRef();
  const [zoom, setZoom] = useState(1), [m, setM] = useState({ pages: 1, scale: 0.5, height: 1123 }), [cw, setCw] = useState(0);
  useEffect(() => { const ro = new ResizeObserver(() => setCw(Math.max(200, box.current.clientWidth - 8))); ro.observe(box.current); return () => ro.disconnect(); }, []);
  const pg = PAGES[resume.customization.page || tpl.page?.size || 'A4'], margin = tpl.page?.margin ?? 40;
  const goto = (k) => box.current.scrollTo({ top: Math.max(0, k * (pg[1] - 2 * margin) * m.scale), behavior: 'smooth' });
  const cur = Math.min(m.pages - 1, Math.floor(((box.current?.scrollTop || 0) + 1) / ((pg[1] - 2 * margin) * m.scale || 1)));
  const [, force] = useState(0);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className={cn('mono rounded-full px-2.5 py-1 text-[11px]', m.pages > 1 ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400')}>{m.pages > 1 ? `${m.pages} PAGES · TRY COMPACT SPACING` : 'FITS ON 1 PAGE'}</span>
        <div className="flex items-center gap-0.5">
          {m.pages > 1 && <><Button variant="ghost" size="icon" aria-label="Previous page" onClick={() => goto(Math.max(0, cur - 1))}><ChevronLeft className="size-4" /></Button><span className="mono text-xs text-muted-foreground">{cur + 1}/{m.pages}</span><Button variant="ghost" size="icon" aria-label="Next page" onClick={() => goto(Math.min(m.pages - 1, cur + 1))}><ChevronRight className="size-4" /></Button></>}
          <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(1)))}><ZoomOut className="size-4" /></Button>
          <button onClick={() => setZoom(1)} className="mono w-11 text-center text-xs text-muted-foreground hover:text-foreground" aria-label="Fit width">{Math.round(zoom * 100)}%</button>
          <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(1)))}><ZoomIn className="size-4" /></Button>
        </div>
      </div>
      <div ref={box} onScroll={() => force((x) => x + 1)} className="min-h-0 flex-1 overflow-auto p-1">
        <AnimatePresence mode="wait">
          <motion.div key={tpl._id} initial={{ opacity: 0, scale: 0.97, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(6px)' }} transition={{ duration: 0.3, ease }} className="mx-auto w-fit overflow-hidden rounded-md bg-white shadow-md ring-1 ring-black/10">
            <ResumeView content={resume.content} custom={resume.customization} tpl={tpl} zoom={zoom} width={cw} onMeasure={setM} live />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

const body = (r) => ({ title: r.title, templateId: r.templateId, content: r.content, customization: r.customization });

export default function Editor() {
  const { id } = useParams(), qc = useQueryClient(), wide = useMedia('(min-width: 1024px)');
  const { data, error } = useQuery({ queryKey: ['resume', id], queryFn: () => api(`/resumes/${id}`), staleTime: Infinity, gcTime: 0 });
  const { data: tpls } = useTemplates();
  const { resume, load, status, rev, edit, undo, redo, past, future } = useEditor();
  const { data: cfg } = useConfig(), [style, setStyle] = useState(false), [exp, setExp] = useState(false), [ai, setAi] = useState(false), [tab, setTab] = useState('edit');

  useEffect(() => { if (data) load(data); }, [data, load]);
  useAutosave({
    rev,
    setStatus: (s) => useEditor.setState((st) => ({ status: s === 'saved' && st.status === 'unsaved' ? 'unsaved' : s })), // an edit during a save stays unsaved
    save: async () => { await api(`/resumes/${id}`, { method: 'PATCH', body: body(useEditor.getState().resume) }); qc.invalidateQueries({ queryKey: ['resumes'] }); },
  });

  // never lose typing: flush on tab close and when leaving the editor
  useEffect(() => {
    const flush = () => { const s = useEditor.getState(); if (s.resume?._id === id && s.status !== 'saved') api(`/resumes/${id}`, { method: 'PATCH', body: body(s.resume), keepalive: true }).then(() => qc.invalidateQueries({ queryKey: ['resumes'] })).catch(() => {}); };
    addEventListener('pagehide', flush);
    return () => { removeEventListener('pagehide', flush); flush(); };
  }, [id, qc]);

  useEffect(() => {
    const k = (e) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      else if (key === 'y') { e.preventDefault(); redo(); }
      else if (key === 's') { e.preventDefault(); toast('Autosave is on. No need to save.'); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [undo, redo]);

  if (error) return <div className="grid h-screen place-items-center text-center"><div><p className="text-lg font-medium">Resume not found</p><Link to="/app" className="mt-3 inline-block underline">Back to your resumes</Link></div></div>;
  if (!resume || resume._id !== id || !tpls) return <div className="grid h-screen gap-4 p-8 lg:grid-cols-2"><Skeleton className="h-full" /><Skeleton className="h-full" /></div>;
  const tpl = tpls.find((t) => t._id === resume.templateId) || tpls[0];

  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="z-40 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 sm:gap-3 sm:px-4">
        <Link to="/app" aria-label="Back to resumes" className="rounded-full p-2 hover:bg-accent"><ArrowLeft className="size-4" /></Link>
        <input aria-label="Resume title" value={resume.title} onChange={(e) => edit((d) => { d.title = e.target.value; })} className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 font-medium outline-none focus:bg-muted sm:max-w-xs sm:flex-none" />
        <SaveChip status={status} />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="icon" aria-label="Undo (Ctrl+Z)" disabled={!past.length} onClick={undo}><Undo2 className="size-4" /></Button>
          <Button variant="ghost" size="icon" aria-label="Redo (Ctrl+Y)" disabled={!future.length} onClick={redo}><Redo2 className="size-4" /></Button>
          {cfg?.ai && <Button variant="outline" size="sm" onClick={() => setAi(true)}><Sparkles className="size-3.5" /> <span className="hidden md:inline">AI tools</span></Button>}
          <Ring />
          <ThemeToggle signedIn className="hidden sm:inline-flex" />
          <Button size="sm" onClick={() => setExp(true)}><Download className="size-3.5" /> <span className="hidden sm:inline">Download</span></Button>
        </div>
      </header>

      {wide ? (
        <div className="grid min-h-0 flex-1 pt-4" style={{ gridTemplateColumns: '5% 35% 5% 35% 5% 10% 5%' }}>
          <div />
          <div className="min-h-0 overflow-y-auto pb-24 pr-1"><Form /></div>
          <div />
          <div className="min-h-0 pb-4"><Preview tpl={tpl} /></div>
          <div />
          <div className="flex min-h-0 flex-col gap-3 pb-0">
            <Button variant={style ? 'primary' : 'outline'} size="sm" onClick={() => setStyle(!style)} aria-pressed={style}><Palette className="size-3.5" /> Style</Button>
            <div className="min-h-0 flex-1"><Rail tpls={tpls} vertical /></div>
          </div>
          <div />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <div className="mb-3 flex items-center justify-between"><Segmented options={[['edit', 'Edit'], ['preview', 'Preview']]} value={tab} onChange={setTab} /><Button variant={style ? 'primary' : 'outline'} size="sm" onClick={() => setStyle(!style)}><Palette className="size-3.5" /> Style</Button></div>
          {tab === 'edit' ? <div className="min-h-0 flex-1 overflow-y-auto pb-20"><Form /></div> : <div className="flex min-h-0 flex-1 flex-col gap-3"><Rail tpls={tpls} /><div className="min-h-0 flex-1"><Preview tpl={tpl} /></div></div>}
        </div>
      )}
      <StylePanel open={style} onClose={() => setStyle(false)} tpl={tpl} />
      {cfg?.ai && <AiTools open={ai} onClose={() => setAi(false)} resumeId={id} />}
      <ExportDialog open={exp} onClose={() => setExp(false)} resume={resume} />
    </div>
  );
}
