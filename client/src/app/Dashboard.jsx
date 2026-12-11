import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Copy, Download, FilePlus2, Pencil, Trash2 } from 'lucide-react';
import { api, useConfig, useMe, useTemplates } from '../api';
import { Button, Empty, Input, Modal, Skeleton, ago } from '../ui';
import { ResumeView } from '../Preview';
import { Confirm, PageHead, useAct } from './bits';
import ExportDialog from './ExportDialog';
import { ease } from '../motion';
import { FileText } from 'lucide-react';

export default function Dashboard() {
  const nav = useNavigate(), { data: me } = useMe(), { data: cfg } = useConfig(), { data: tpls } = useTemplates();
  const { data: resumes, isLoading } = useQuery({ queryKey: ['resumes'], queryFn: () => api('/resumes') });
  const [del, setDel] = useState(), [ren, setRen] = useState(), [exp, setExp] = useState();
  const create = useAct(() => api('/resumes', { method: 'POST', body: {} }), { keys: ['resumes'], done: (r) => nav(`/app/resume/${r._id}`) });
  const dup = useAct((id) => api(`/resumes/${id}/duplicate`, { method: 'POST' }), { keys: ['resumes'], ok: 'Resume duplicated' });
  const remove = useAct((id) => api(`/resumes/${id}`, { method: 'DELETE' }), { keys: ['resumes'], ok: 'Resume deleted', done: () => setDel() });
  const rename = useAct(({ id, title }) => api(`/resumes/${id}`, { method: 'PATCH', body: { title } }), { keys: ['resumes'], done: () => setRen() });
  const first = me?.user.name.split(' ')[0];

  return (
    <>
      <PageHead title={`Hi ${first}, let's build.`} sub={resumes ? `${resumes.length} of ${cfg?.freeResumeLimit ?? 5} resumes used` : ' '}>
        <Button size="lg" loading={create.isPending} onClick={() => create.mutate()}><FilePlus2 className="size-4" /> New resume</Button>
      </PageHead>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[26rem]" />)}</div>
      ) : !resumes.length ? (
        <Empty icon={FileText} title="No resumes yet">Create your first one. It takes about five minutes.</Empty>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {resumes.map((r, i) => {
            const tpl = tpls?.find((t) => t._id === r.templateId) || tpls?.[0];
            return (
              <motion.article key={r._id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease, delay: i * 0.05 }} className="group overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-xl">
                <Link to={`/app/resume/${r._id}`} className="block h-72 overflow-hidden bg-muted p-5" aria-label={`Edit ${r.title}`}>
                  <div className="overflow-hidden rounded-md bg-white shadow-md ring-1 ring-black/5 transition-transform duration-500 group-hover:-translate-y-1 group-hover:scale-[1.02]">
                    {tpl ? <ResumeView content={r.content} custom={r.customization} tpl={tpl} /> : <Skeleton className="h-60" />}
                  </div>
                </Link>
                <div className="p-4">
                  <p className="truncate font-medium">{r.title}</p>
                  <p className="text-xs text-muted-foreground">{tpl?.name} · edited {ago(r.updatedAt)}</p>
                  <div className="mt-3 flex items-center gap-1">
                    <Button size="sm" variant="outline" onClick={() => nav(`/app/resume/${r._id}`)}><Pencil className="size-3.5" /> Edit</Button>
                    <Button size="sm" variant="ghost" onClick={() => setExp(r)} aria-label="Download"><Download className="size-3.5" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => dup.mutate(r._id)} aria-label="Duplicate"><Copy className="size-3.5" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => setRen({ id: r._id, title: r.title })} aria-label="Rename"><span className="text-xs">Rename</span></Button>
                    <Button size="sm" variant="ghost" className="ml-auto text-destructive" onClick={() => setDel(r)} aria-label="Delete"><Trash2 className="size-3.5" /></Button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      <Confirm open={!!del} onClose={() => setDel()} title="Delete this resume?" action={() => remove.mutate(del._id)} loading={remove.isPending}>"{del?.title}" will be removed from your account.</Confirm>
      <Modal open={!!ren} onClose={() => setRen()} title="Rename resume" footer={<><Button variant="ghost" onClick={() => setRen()}>Cancel</Button><Button onClick={() => rename.mutate(ren)}>Save</Button></>}>
        <Input autoFocus value={ren?.title || ''} maxLength={80} onChange={(e) => setRen({ ...ren, title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && rename.mutate(ren)} />
      </Modal>
      <ExportDialog open={!!exp} onClose={() => setExp()} resume={exp} />
    </>
  );
}
