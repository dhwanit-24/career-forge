import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Mail, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { Button, Empty, Skeleton, ago } from '../ui';
import { Confirm, PageHead, useAct } from './bits';
import { toast } from '../store';

export function CoverList() {
  const nav = useNavigate();
  const { data, isLoading } = useQuery({ queryKey: ['covers'], queryFn: () => api('/covers') });
  const { data: resumes } = useQuery({ queryKey: ['resumes'], queryFn: () => api('/resumes') });
  const [del, setDel] = useState();
  const create = useAct((resumeId) => api('/covers', { method: 'POST', body: { title: 'New cover letter', resumeId, recipient: 'Hiring Manager' } }), { keys: ['covers'], done: (c) => nav(`/app/covers/${c._id}`) });
  const remove = useAct((id) => api(`/covers/${id}`, { method: 'DELETE' }), { keys: ['covers'], ok: 'Deleted', done: () => setDel() });
  const add = () => (resumes?.length ? create.mutate(resumes[0]._id) : toast('Create a resume first. Cover letters borrow its header and fonts.', 'error'));
  return (
    <>
      <PageHead title="Cover letters" sub="Each letter reuses the look of one of your resumes."><Button size="lg" loading={create.isPending} onClick={add}><Plus className="size-4" /> New cover letter</Button></PageHead>
      {isLoading ? <Skeleton className="h-40" /> : !data.length ? <Empty icon={Mail} title="No cover letters yet">Write one that matches your resume.</Empty> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((c) => (
            <div key={c._id} className="group relative rounded-2xl border bg-card p-5 transition-shadow hover:shadow-lg">
              <Link to={`/app/covers/${c._id}`} className="block"><Mail className="size-5 text-muted-foreground" /><p className="mt-5 truncate font-medium">{c.title}</p><p className="truncate text-sm text-muted-foreground">{[c.jobTitle, c.company].filter(Boolean).join(' at ') || 'Not filled in yet'}</p><p className="mono mt-4 text-[11px] text-muted-foreground">EDITED {ago(c.updatedAt).toUpperCase()}</p></Link>
              <Button variant="ghost" size="icon" aria-label="Delete" className="absolute right-3 top-3 text-destructive opacity-0 group-hover:opacity-100" onClick={() => setDel(c)}><Trash2 className="size-4" /></Button>
            </div>
          ))}
        </div>
      )}
      <Confirm open={!!del} onClose={() => setDel()} title="Delete this cover letter?" action={() => remove.mutate(del._id)} loading={remove.isPending}>"{del?.title}" will be removed.</Confirm>
    </>
  );
}
