import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { SAMPLE, emptyCustom } from '@cf/shared';
import { api, useTemplates } from '../api';
import { Button, Skeleton, cn } from '../ui';
import { ResumeView } from '../Preview';
import { PageHead, useAct } from './bits';
import { ease } from '../motion';

const CUSTOM = emptyCustom();

export default function Gallery() {
  const nav = useNavigate(), { data: tpls } = useTemplates(), [cat, setCat] = useState('all');
  const cats = useMemo(() => ['all', ...new Set((tpls || []).map((t) => t.category))], [tpls]);
  const shown = (tpls || []).filter((t) => cat === 'all' || t.category === cat);
  const use = useAct((id) => api('/resumes', { method: 'POST', body: { templateId: id } }), { keys: ['resumes'], done: (r) => nav(`/app/resume/${r._id}`) });

  return (
    <>
      <PageHead title="Templates" sub="Pick a look. Inside the editor you can swap it any time without retyping anything." />
      <div className="mb-8 flex flex-wrap gap-2" role="tablist">
        {cats.map((c) => <button key={c} role="tab" aria-selected={cat === c} onClick={() => setCat(c)} className={cn('rounded-full border px-4 py-1.5 text-sm font-medium capitalize transition', cat === c ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-accent')}>{c.replace('-', ' ')}</button>)}
      </div>
      {!tpls ? <div className="columns-1 gap-6 sm:columns-2 lg:columns-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="mb-6 h-96" />)}</div> : (
        <div className="columns-1 gap-6 sm:columns-2 lg:columns-3">
          <AnimatePresence mode="popLayout">
            {shown.map((t, i) => (
              <motion.div key={t._id} layout initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.3, ease, delay: i * 0.03 }} className="group relative mb-6 break-inside-avoid">
                <div className="overflow-hidden rounded-2xl border bg-muted p-5">
                  <div className="origin-top overflow-hidden rounded-md bg-white shadow-lg ring-1 ring-black/5 transition-transform duration-500 group-hover:scale-[1.04]"><ResumeView content={SAMPLE} custom={CUSTOM} tpl={t} /></div>
                </div>
                <div className="absolute inset-x-0 bottom-[4.5rem] flex justify-center opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"><Button loading={use.isPending && use.variables === t._id} onClick={() => use.mutate(t._id)}>Try this template</Button></div>
                <div className="mt-3 flex items-baseline justify-between px-1"><p className="font-medium">{t.name}</p><p className="text-xs text-muted-foreground">{t.tags?.join(' · ')}</p></div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </>
  );
}
