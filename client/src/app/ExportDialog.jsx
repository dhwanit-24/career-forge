import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Braces, Check, Download, FileCode2, FileImage, FileText, FileType2, Image, TriangleAlert } from 'lucide-react';
import { api, useConfig, useTemplates } from '../api';
import { Button, Modal, Segmented, Switch, bytes, cn } from '../ui';
import { ResumeView, CoverView } from '../Preview';
import { ease } from '../motion';

const FORMATS = [
  { id: 'pdf', label: 'PDF', desc: 'ATS-friendly, selectable text', flag: 'export_pdf', Icon: FileText },
  { id: 'docx', label: 'Word', desc: 'Editable .docx file', flag: 'export_docx', Icon: FileType2, note: 'Word files will not match the PDF pixel for pixel. Fonts and spacing can shift slightly.' },
  { id: 'png', label: 'PNG', desc: 'Sharp image, 2x scale', flag: 'export_image', Icon: FileImage },
  { id: 'jpg', label: 'JPG', desc: 'Smaller image file', flag: 'export_image', Icon: Image },
  { id: 'txt', label: 'Plain text', desc: 'For job portals that need pasted text', Icon: FileText },
  { id: 'html', label: 'HTML', desc: 'One self-contained web page', Icon: FileCode2 },
  { id: 'json', label: 'JSON', desc: 'Backup of your resume data', Icon: Braces },
];
const STEPS = ['Queued…', 'Typesetting your resume…', 'Writing page 1…', 'Adding finishing touches…'];

// a page that writes itself line by line while the server works
function Writing({ status }) {
  const [s, setS] = useState(0);
  useEffect(() => { const t = setInterval(() => setS((x) => Math.min(x + 1, 3)), 900); return () => clearInterval(t); }, []);
  const label = status === 'queued' ? STEPS[0] : STEPS[Math.max(1, s)];
  return (
    <div className="grid place-items-center py-8 text-center">
      <svg viewBox="0 0 120 150" className="w-28" fill="none">
        <rect x="6" y="6" width="108" height="138" rx="10" className="fill-card stroke-border" strokeWidth="2" />
        {[26, 42, 54, 66, 86, 98, 110, 122].map((y, i) => (
          <motion.line key={y} x1="22" x2={i === 0 ? 70 : i === 3 || i === 7 ? 80 : 98} y1={y} y2={y} strokeWidth={i === 0 ? 5 : 3} strokeLinecap="round" className="stroke-foreground"
            initial={{ pathLength: 0, opacity: 0.2 }} animate={{ pathLength: [0, 1, 1, 0], opacity: [0.9, 0.9, 0.9, 0.2] }} transition={{ duration: 3.2, repeat: Infinity, delay: i * 0.22, times: [0, 0.35, 0.8, 1], ease: 'easeInOut' }} />
        ))}
      </svg>
      <p className="mt-5 font-medium" aria-live="polite">{label}</p>
      <div className="mt-3 h-1.5 w-52 overflow-hidden rounded-full bg-muted"><motion.div className="h-full rounded-full bg-primary" initial={{ width: '4%' }} animate={{ width: '92%' }} transition={{ duration: 6, ease: 'easeOut' }} /></div>
    </div>
  );
}

export default function ExportDialog({ open, onClose, resume, cover }) {
  const { data: cfg } = useConfig(), { data: tpls } = useTemplates();
  const [fmt, setFmt] = useState('pdf'), [o, setO] = useState({ page: 'A4', bw: false, transparent: false, quality: 90 });
  const [phase, setPhase] = useState('choose'), [job, setJob] = useState(), [err, setErr] = useState(), [pages, setPages] = useState(1);
  const alive = useRef(true);
  useEffect(() => { alive.current = open; if (open) { setPhase('choose'); setJob(); setErr(); } }, [open]);

  const list = cover ? FORMATS.filter((f) => ['pdf', 'txt'].includes(f.id)) : FORMATS;
  const cur = FORMATS.find((f) => f.id === fmt), off = (f) => f.flag && cfg?.flags[f.flag] === false;
  const tpl = tpls?.find((t) => t._id === resume?.templateId) || tpls?.[0];

  async function run() {
    setPhase('working'); setErr();
    const t0 = Date.now();
    try {
      const { id } = await api('/exports', { method: 'POST', body: { [cover ? 'coverId' : 'resumeId']: cover ? cover._id : resume._id, format: fmt, options: { page: o.page, bw: o.bw, transparent: o.transparent, quality: o.quality } } });
      let j;
      do { await new Promise((r) => setTimeout(r, 600)); if (!alive.current) return; j = await api(`/exports/${id}`); setJob(j); } while (!['done', 'failed'].includes(j.status));
      await new Promise((r) => setTimeout(r, Math.max(0, 2200 - (Date.now() - t0)))); // let the animation breathe
      if (j.status === 'failed') throw new Error(j.error || 'Export failed');
      setPhase('done');
    } catch (x) { setErr(x.message); setPhase('choose'); }
  }
  function downloaded() {
    try { if (!localStorage.getItem('cf-first-download')) { localStorage.setItem('cf-first-download', '1'); confetti({ particleCount: 120, spread: 80, origin: { y: 0.7 }, colors: ['#171717', '#737373', '#d4d4d4', '#2563eb'] }); } } catch { /* storage blocked */ }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Download ${cover ? 'cover letter' : 'resume'}`} wide>
      <div className="grid gap-6 md:grid-cols-[1fr_1.15fr]">
        <div className="hidden md:block">
          <div className="relative overflow-hidden rounded-xl bg-muted p-4">
            <div className="overflow-hidden rounded bg-white shadow-lg ring-1 ring-black/5">
              {tpl && resume && (cover ? <CoverView cover={cover} resume={resume} tpl={tpl} onMeasure={(m) => setPages(m.pages)} /> : <ResumeView content={resume.content} custom={{ ...resume.customization, page: o.page, bw: o.bw }} tpl={tpl} onMeasure={(m) => setPages(m.pages)} />)}
            </div>
          </div>
          <p className="mono mt-3 text-center text-xs text-muted-foreground">{['pdf', 'png', 'jpg', 'docx'].includes(fmt) ? `${pages} page${pages > 1 ? 's' : ''}` : 'single file'}{phase === 'done' && job?.size ? ` · ${bytes(job.size)}` : ''}</p>
        </div>

        <div>
          <AnimatePresence mode="wait">
            {phase === 'choose' && (
              <motion.div key="c" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease }}>
                <div className="grid grid-cols-2 gap-2">
                  {list.map((f) => (
                    <button key={f.id} disabled={off(f)} onClick={() => setFmt(f.id)} aria-pressed={fmt === f.id}
                      className={cn('flex items-start gap-3 rounded-xl border p-3 text-left transition', fmt === f.id ? 'border-primary bg-accent' : 'hover:bg-accent/60', off(f) && 'opacity-45')}>
                      <f.Icon className="mt-0.5 size-4 shrink-0" />
                      <span><span className="block text-sm font-medium">{f.label}</span><span className="block text-xs text-muted-foreground">{off(f) ? 'Switched off by an admin' : f.desc}</span></span>
                    </button>
                  ))}
                </div>
                {list.some(off) && <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">Some formats are paused right now. The others still work.</p>}
                {cur.note && <p className="mt-3 flex gap-2 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300"><TriangleAlert className="mt-0.5 size-4 shrink-0" />{cur.note}</p>}
                {['pdf', 'png', 'jpg', 'docx', 'html'].includes(fmt) && (
                  <div className="mt-5 grid gap-3.5 text-sm">
                    <div className="flex items-center justify-between"><span>Page size</span><Segmented options={['A4', 'Letter']} value={o.page} onChange={(page) => setO({ ...o, page })} /></div>
                    {fmt !== 'docx' && <div className="flex items-center justify-between"><span>Black and white</span><Switch label="Black and white" checked={o.bw} onChange={(bw) => setO({ ...o, bw })} /></div>}
                    {fmt === 'png' && <div className="flex items-center justify-between"><span>Transparent background</span><Switch label="Transparent background" checked={o.transparent} onChange={(transparent) => setO({ ...o, transparent })} /></div>}
                    {fmt === 'jpg' && <label className="flex items-center justify-between gap-4"><span>Quality {o.quality}%</span><input type="range" min="50" max="100" value={o.quality} onChange={(e) => setO({ ...o, quality: +e.target.value })} className="w-40 accent-[var(--primary)]" /></label>}
                  </div>
                )}
                {err && <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{err}</p>}
                <Button size="lg" className="mt-6 w-full" disabled={off(cur)} onClick={run}><Download className="size-4" /> Export {cur.label}</Button>
              </motion.div>
            )}
            {phase === 'working' && <motion.div key="w" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Writing status={job?.status} /></motion.div>}
            {phase === 'done' && job && (
              <motion.div key="d" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3, ease }} className="grid place-items-center py-8 text-center">
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 14, delay: 0.1 }} className="grid size-16 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="size-8" strokeWidth={3} /></motion.div>
                <p className="mt-5 text-xl font-semibold tracking-tight">Your {cur.label} is ready</p>
                <p className="mono mt-1 text-xs text-muted-foreground">{job.name} · {bytes(job.size)}{job.pages > 1 ? ` · ${job.pages} pages` : ''}</p>
                <div className="mt-6 flex gap-2">
                  <a href={`/api/v1/exports/${job.id}/download`} download onClick={downloaded} className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-7 text-sm font-medium text-primary-foreground hover:opacity-90"><Download className="size-4" /> Download</a>
                  <Button variant="outline" size="lg" onClick={() => setPhase('choose')}>Another format</Button>
                </div>
                <p className="mt-4 text-xs text-muted-foreground">Kept in Downloads for 24 hours.</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Modal>
  );
}
