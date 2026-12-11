import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, Sparkles } from 'lucide-react';
import { api, useConfig, useTemplates } from '../api';
import { Button, Field, Input, Select, Skeleton, Textarea } from '../ui';
import { CoverView } from '../Preview';
import { SaveChip, useAct, useAutosave } from './bits';
import ExportDialog from './ExportDialog';

export default function CoverEditor() {
  const { id } = useParams(), qc = useQueryClient(), { data: cfg } = useConfig(), { data: tpls } = useTemplates();
  const { data: covers } = useQuery({ queryKey: ['covers'], queryFn: () => api('/covers') });
  const { data: resumes } = useQuery({ queryKey: ['resumes'], queryFn: () => api('/resumes') });
  const [cv, setCv] = useState(), [rev, setRev] = useState(0), [status, setStatus] = useState('saved'), [exp, setExp] = useState(false);
  useEffect(() => { if (covers && !cv) setCv(covers.find((c) => c._id === id)); }, [covers]);
  useAutosave({ rev, setStatus, save: async () => { await api(`/covers/${id}`, { method: 'PATCH', body: { title: cv.title, resumeId: cv.resumeId, recipient: cv.recipient, company: cv.company, jobTitle: cv.jobTitle, body: cv.body } }); qc.invalidateQueries({ queryKey: ['covers'] }); } });
  const set = (k) => (e) => { setCv({ ...cv, [k]: e.target.value }); setRev((r) => r + 1); setStatus('unsaved'); };
  const ai = useAct(() => api('/ai/cover', { method: 'POST', body: { resumeId: cv.resumeId, jobTitle: cv.jobTitle, company: cv.company } }), { done: (d) => { setCv({ ...cv, body: d.body }); setRev((r) => r + 1); setStatus('unsaved'); } });

  if (!cv || !resumes || !tpls) return <div className="p-8"><Skeleton className="h-[70vh]" /></div>;
  const resume = resumes.find((r) => r._id === cv.resumeId) || resumes[0], tpl = tpls.find((t) => t._id === resume?.templateId) || tpls[0];
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur">
        <Link to="/app/covers" aria-label="Back" className="rounded-full p-2 hover:bg-accent"><ArrowLeft className="size-4" /></Link>
        <input aria-label="Title" value={cv.title || ''} onChange={set('title')} className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 font-medium outline-none focus:bg-muted" />
        <SaveChip status={status} />
        <Button size="sm" onClick={() => setExp(true)}><Download className="size-3.5" /> Download</Button>
      </header>
      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-8 p-5 lg:grid-cols-[1fr_1.1fr] lg:p-8">
        <div className="grid content-start gap-4">
          <Field label="Use the look of resume">{(i) => <Select id={i} value={cv.resumeId || ''} onChange={set('resumeId')}>{resumes.map((r) => <option key={r._id} value={r._id}>{r.title}</option>)}</Select>}</Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Recipient">{(i) => <Input id={i} value={cv.recipient || ''} onChange={set('recipient')} />}</Field>
            <Field label="Company">{(i) => <Input id={i} value={cv.company || ''} onChange={set('company')} />}</Field>
          </div>
          <Field label="Job title">{(i) => <Input id={i} value={cv.jobTitle || ''} onChange={set('jobTitle')} />}</Field>
          <Field label="Letter" hint="Leave a blank line between paragraphs.">{(i) => <Textarea id={i} rows={14} value={cv.body || ''} onChange={set('body')} />}</Field>
          {cfg?.ai && <Button variant="outline" loading={ai.isPending} disabled={!cv.jobTitle} onClick={() => ai.mutate()} className="w-fit"><Sparkles className="size-4" /> Write it with AI</Button>}
        </div>
        <div className="overflow-hidden rounded-md bg-white shadow-md ring-1 ring-black/10"><CoverView cover={cv} resume={resume} tpl={tpl} live /></div>
      </div>
      <ExportDialog open={exp} onClose={() => setExp(false)} resume={resume} cover={cv} />
    </div>
  );
}
