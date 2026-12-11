import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, Plus, ShieldAlert } from 'lucide-react';
import { api, useMe } from '../api';
import { Badge, Button, Field, Input, Modal, Select, Skeleton, Textarea, ago } from '../ui';
import { ask } from '../store';
import { PageHead, useAct } from '../app/bits';
import { useQueryClient } from '@tanstack/react-query';

const TONE = { active: 'ok', suspended: 'warn', banned: 'bad', deleted: 'muted' };
const ROLES = [['user', 'User'], ['support', 'Support'], ['content_admin', 'Content admin'], ['super_admin', 'Super admin']];

export const Pager = ({ page, total, limit = 20, onPage }) => (
  <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
    <span>{total} total</span>
    <div className="flex items-center gap-2"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</Button><span className="mono">{page} / {Math.max(1, Math.ceil(total / limit))}</span><Button variant="outline" size="sm" disabled={page * limit >= total} onClick={() => onPage(page + 1)}>Next</Button></div>
  </div>
);

function Detail({ id, onClose }) {
  const { data: me } = useMe(), nav = useNavigate(), qc = useQueryClient(), can = (p) => me.perms.includes(p);
  const { data, refetch } = useQuery({ queryKey: ['admin-user', id], queryFn: () => api(`/admin/users/${id}`), enabled: !!id });
  const [reason, setReason] = useState(''), [err, setErr] = useState();
  useEffect(() => { setReason(''); setErr(); }, [id]);
  const done = async () => { setReason(''); await refetch(); qc.invalidateQueries({ queryKey: ['admin-users'] }); };
  const status = useAct((s) => api(`/admin/users/${id}/status`, { method: 'PATCH', body: { status: s, reason: reason || 'reactivated' } }), { ok: 'Updated', done });
  const del = useAct(() => api(`/admin/users/${id}`, { method: 'DELETE', body: { reason } }), { ok: 'Account deleted', done: () => { onClose(); qc.invalidateQueries({ queryKey: ['admin-users'] }); } });
  const tier = useAct((body) => api(`/admin/users/${id}/plan`, { method: 'PATCH', body }), { ok: 'Updated', done });
  const role = useAct((r) => api(`/admin/users/${id}/role`, { method: 'PATCH', body: { role: r } }), { ok: 'Role updated', done });
  const imp = useAct(() => api(`/admin/users/${id}/impersonate`, { method: 'POST', body: { reason } }), { done: async () => { await qc.invalidateQueries({ queryKey: ['me'] }); nav('/app'); } });
  const u = data?.user;
  const needReason = (fn) => () => (reason.trim().length < 3 ? setErr('A reason is required for this action') : (setErr(), fn()));
  return (
    <Modal open={!!id} onClose={onClose} title={u?.name || 'User'} wide>
      {!u ? <Skeleton className="h-64" /> : (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="grid content-start gap-3 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[u.status]}>{u.status}</Badge><Badge>{u.role.replace('_', ' ')}</Badge><Badge>{u.plan}</Badge>{u.isTest && <Badge tone="warn">test account</Badge>}</div>
            {[['Email', u.email], ['Joined', new Date(u.createdAt).toLocaleDateString('en-IN')], ['Last login', u.lastLoginAt ? ago(u.lastLoginAt) : 'Never'], ['Resumes', data.resumes], ['Exports', data.exports], ['Sector', u.onboarding?.sector || '—']].map(([k, v]) => <div key={k} className="flex justify-between border-b py-2"><span className="text-muted-foreground">{k}</span><span className="font-medium">{v}</span></div>)}
            {u.statusReason && <p className="rounded-lg bg-muted p-3 text-muted-foreground">Reason: {u.statusReason}</p>}
            {data.history.length > 0 && <div><h3 className="mono mb-2 mt-2 text-[11px] text-muted-foreground">RECENT ADMIN ACTIONS</h3>{data.history.map((h) => <p key={h._id} className="mono text-xs text-muted-foreground">{ago(h.createdAt)} · {h.action}{h.reason ? ` · ${h.reason}` : ''}</p>)}</div>}
          </div>
          <div className="grid content-start gap-4">
            {(can('users_manage') || can('impersonate')) && <Field label="Reason (required for suspend, ban, delete, impersonate)" error={err}>{(i) => <Textarea id={i} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why are you doing this?" />}</Field>}
            {can('users_manage') && u.role !== 'super_admin' && (
              <div className="flex flex-wrap gap-2">
                {u.status === 'active' ? <><Button variant="outline" size="sm" onClick={needReason(() => status.mutate('suspended'))}>Suspend</Button><Button variant="outline" size="sm" onClick={needReason(() => status.mutate('banned'))}>Ban</Button></> : <Button variant="outline" size="sm" onClick={() => status.mutate('active')}>Reactivate</Button>}
                <Button variant="danger" size="sm" onClick={needReason(() => del.mutate())}>Delete account</Button>
              </div>
            )}
            {can('impersonate') && u.role === 'user' && u.status === 'active' && <Button variant="soft" onClick={needReason(() => imp.mutate())}><Eye className="size-4" /> View as this user (read-only, 15 min)</Button>}
            {can('users_tier') && <div className="grid gap-3 rounded-xl border p-3"><h3 className="text-sm font-medium">Tier and flags</h3><div className="flex gap-2"><Select value={u.plan} onChange={async (e) => (await ask({ title: `Change plan to ${e.target.value}?`, body: `${u.name} will be moved to the ${e.target.value} plan.`, label: 'Change plan' })) && tier.mutate({ plan: e.target.value })}><option>free</option><option>premium</option></Select><Button variant={u.isTest ? 'primary' : 'outline'} size="sm" onClick={() => tier.mutate({ plan: u.plan, isTest: !u.isTest })}>{u.isTest ? 'Test account' : 'Mark as test'}</Button></div></div>}
            {can('staff') && <div className="grid gap-2 rounded-xl border p-3"><h3 className="flex items-center gap-1.5 text-sm font-medium"><ShieldAlert className="size-4" /> Role</h3><Select value={u.role} onChange={async (e) => (await ask({ title: 'Change this role?', body: `${u.name} will get the permissions of the selected role right away.`, label: 'Change role', danger: true })) && role.mutate(e.target.value)}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></div>}
          </div>
        </div>
      )}
    </Modal>
  );
}

function NewUser({ open, onClose }) {
  const qc = useQueryClient(), [f, setF] = useState({ name: '', email: '', password: '', role: 'support', isTest: false });
  const make = useAct(() => api('/admin/users', { method: 'POST', body: f }), { ok: 'Account created', done: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); onClose(); setF({ ...f, name: '', email: '', password: '' }); } });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={open} onClose={onClose} title="Create account" footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={make.isPending} onClick={() => make.mutate()}>Create</Button></>}>
      <div className="grid gap-4">
        <Field label="Name">{(i) => <Input id={i} value={f.name} onChange={set('name')} />}</Field>
        <Field label="Email">{(i) => <Input id={i} type="email" value={f.email} onChange={set('email')} />}</Field>
        <Field label="Password" hint="8+ characters with letters and numbers">{(i) => <Input id={i} type="password" value={f.password} onChange={set('password')} />}</Field>
        <Field label="Role">{(i) => <Select id={i} value={f.role} onChange={set('role')}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>}</Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isTest} onChange={(e) => setF({ ...f, isTest: e.target.checked })} className="size-4 accent-[var(--primary)]" /> Internal test account</label>
      </div>
    </Modal>
  );
}

export default function AdminUsers() {
  const { data: me } = useMe(), [sp, setSp] = useSearchParams(), [q, setQ] = useState(sp.get('q') || ''), [role, setRole] = useState(''), [status, setStatus] = useState(''), [sort, setSort] = useState('-createdAt'), [page, setPage] = useState(1), [open, setOpen] = useState(), [create, setCreate] = useState(false);
  const term = sp.get('q') || '';
  useEffect(() => { setQ(term); setPage(1); }, [term]);
  useEffect(() => { const t = setTimeout(() => q !== term && (setPage(1), setSp(q ? { q } : {})), 350); return () => clearTimeout(t); }, [q]);
  const qs = new URLSearchParams({ q: term, role, status, sort, page, limit: 15 }).toString();
  const { data, isLoading } = useQuery({ queryKey: ['admin-users', qs], queryFn: () => api(`/admin/users?${qs}`), placeholderData: (p) => p });
  return (
    <>
      <PageHead title="Users" sub="Search, review and manage accounts. Every action is logged.">
        <a href={`/api/v1/admin/users.csv?${new URLSearchParams({ q: term, role, status })}`} className="inline-flex h-10 items-center gap-2 rounded-full border px-5 text-sm font-medium hover:bg-accent"><Download className="size-4" /> CSV</a>
        {me.perms.includes('staff') && <Button onClick={() => setCreate(true)}><Plus className="size-4" /> New account</Button>}
      </PageHead>
      <div className="mb-4 flex flex-wrap gap-3">
        <Input aria-label="Search" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
        <Select aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} className="w-40"><option value="">All roles</option><option value="user">Users</option><option value="staff">Staff</option></Select>
        <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-40"><option value="">Any status</option>{['active', 'suspended', 'banned', 'deleted'].map((s) => <option key={s}>{s}</option>)}</Select>
        <Select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)} className="w-44"><option value="-createdAt">Newest first</option><option value="createdAt">Oldest first</option><option value="name">Name A-Z</option><option value="-lastLoginAt">Recently active</option></Select>
      </div>
      {isLoading ? <Skeleton className="h-96" /> : (
        <div className="overflow-hidden rounded-2xl border">
          <div className="max-h-[32rem] overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Status</th><th className="hidden px-4 py-3 md:table-cell">Resumes</th><th className="hidden px-4 py-3 lg:table-cell">Joined</th><th className="hidden px-4 py-3 lg:table-cell">Last login</th></tr></thead>
              <tbody className="divide-y">
                {data.items.map((u) => (
                  <tr key={u.id} onClick={() => setOpen(u.id)} onKeyDown={(e) => e.key === 'Enter' && setOpen(u.id)} tabIndex={0} className="cursor-pointer hover:bg-muted/40">
                    <td className="px-4 py-3"><p className="font-medium">{u.name}</p><p className="text-xs text-muted-foreground">{u.email}</p></td>
                    <td className="px-4 py-3 capitalize">{u.role.replace('_', ' ')}</td>
                    <td className="px-4 py-3"><Badge tone={TONE[u.status]}>{u.status}</Badge></td>
                    <td className="mono hidden px-4 py-3 md:table-cell">{u.resumes}</td>
                    <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">{new Date(u.createdAt).toLocaleDateString('en-IN')}</td>
                    <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">{u.lastLoginAt ? ago(u.lastLoginAt) : '—'}</td>
                  </tr>
                ))}
                {!data.items.length && <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">No users match.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {data && <Pager page={page} total={data.total} limit={15} onPage={setPage} />}
      <Detail id={open} onClose={() => setOpen()} />
      <NewUser open={create} onClose={() => setCreate(false)} />
    </>
  );
}
