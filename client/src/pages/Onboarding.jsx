import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { api, useConfig } from '../api';
import { Button, Input, Logo, Skeleton, cn } from '../ui';
import { toast } from '../store';
import { ease } from '../motion';

const ROLE_IDEAS = { 'IT & Software': ['Software Engineer', 'Data Analyst', 'QA Engineer'], 'Banking & Finance': ['Credit Analyst', 'Relationship Manager', 'Accountant'], 'Healthcare & Pharma': ['Staff Nurse', 'Medical Representative', 'Lab Technician'], 'Education & EdTech': ['Teacher', 'Academic Counsellor', 'Content Writer'], 'Manufacturing & Engineering': ['Production Engineer', 'Quality Inspector', 'Maintenance Engineer'], 'Sales & Marketing': ['Sales Executive', 'Digital Marketer', 'Business Development'], 'Government & PSU': ['Assistant Manager', 'Junior Engineer', 'Clerk'], 'Design & Creative': ['UI/UX Designer', 'Graphic Designer', 'Video Editor'] };

// The questions come from Admin > Settings, so they can be reworded or extended without touching code.
export default function Onboarding() {
  const { data: cfg } = useConfig(), qc = useQueryClient(), nav = useNavigate();
  const [i, setI] = useState(0), [dir, setDir] = useState(1), [a, setA] = useState({}), [busy, setBusy] = useState(false);
  if (!cfg) return <div className="grid h-screen place-items-center"><Skeleton className="h-64 w-full max-w-lg" /></div>;
  const qs = cfg.onboarding, q = qs[i], last = i === qs.length - 1, ok = !!a[q.key]?.trim();
  const go = (n) => { setDir(n > i ? 1 : -1); setI(n); };

  async function finish() {
    setBusy(true);
    try {
      await api('/me', { method: 'PATCH', body: { onboarding: { ...a, done: true } } });
      const r = await api('/resumes', { method: 'POST', body: { title: a.role ? `${a.role} resume` : 'My first resume' } });
      await qc.invalidateQueries({ queryKey: ['me'] });
      nav(`/app/resume/${r._id}`);
    } catch (x) { toast(x.message, 'error'); setBusy(false); }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden p-5">
      <div className="absolute left-5 top-5"><Logo /></div>
      <div className="w-full max-w-xl">
        <div className="mb-8 flex gap-1.5" aria-label={`Question ${i + 1} of ${qs.length}`}>
          {qs.map((_, n) => <div key={n} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><motion.div className="h-full bg-primary" initial={false} animate={{ width: n <= i ? '100%' : '0%' }} transition={{ duration: 0.4, ease }} /></div>)}
        </div>
        <AnimatePresence mode="wait" custom={dir}>
          <motion.div key={q.key} custom={dir} initial={{ opacity: 0, x: 40 * dir }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 * dir }} transition={{ duration: 0.3, ease }}>
            <p className="mono text-xs text-muted-foreground">QUESTION {i + 1} OF {qs.length}</p>
            <h1 className="mt-2 text-4xl font-semibold leading-tight tracking-tight">{q.label}</h1>
            {q.options?.length ? (
              <div className="mt-7 flex flex-wrap gap-2.5">
                {q.options.map((o) => (
                  <button key={o} onClick={() => setA({ ...a, [q.key]: o })} aria-pressed={a[q.key] === o}
                    className={cn('rounded-full border px-5 py-2.5 text-[15px] font-medium transition', a[q.key] === o ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent')}>{o}</button>
                ))}
              </div>
            ) : (
              <div className="mt-7">
                <Input autoFocus value={a[q.key] || ''} onChange={(e) => setA({ ...a, [q.key]: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && ok && (last ? finish() : go(i + 1))} placeholder="e.g. Software Engineer" className="h-14 text-lg" />
                <div className="mt-3 flex flex-wrap gap-2">
                  {(ROLE_IDEAS[a.sector] || []).map((r) => <button key={r} onClick={() => setA({ ...a, [q.key]: r })} className="rounded-full bg-muted px-3.5 py-1.5 text-sm hover:bg-accent">{r}</button>)}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        <div className="mt-10 flex items-center justify-between">
          <Button variant="ghost" onClick={() => go(i - 1)} className={i === 0 ? 'invisible' : ''}><ArrowLeft className="size-4" /> Back</Button>
          {last ? <Button size="lg" disabled={!ok} loading={busy} onClick={finish}>Start my resume <ArrowRight className="size-4" /></Button> : <Button size="lg" disabled={!ok} onClick={() => go(i + 1)}>Next <ArrowRight className="size-4" /></Button>}
        </div>
      </div>
    </div>
  );
}
