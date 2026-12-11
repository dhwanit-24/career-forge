import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { api, useConfig, useMe } from '../api';
import { Button, Card, Field, Input, Segmented, Select, ThemeToggle } from '../ui';
import { useTheme, toast } from '../store';
import { Confirm, PageHead, useAct } from './bits';

const Section = ({ title, sub, children }) => (
  <Card className="grid gap-5 p-6 md:grid-cols-[14rem_1fr]">
    <div><h2 className="font-semibold">{title}</h2>{sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}</div>
    <div className="grid max-w-md gap-4">{children}</div>
  </Card>
);

export default function Settings() {
  const { data: me } = useMe(), { data: cfg } = useConfig(), qc = useQueryClient(), nav = useNavigate(), { theme, set } = useTheme();
  const u = me.user;
  const [name, setName] = useState(u.name), [ans, setAns] = useState(u.onboarding || {}), [pw, setPw] = useState({ current: '', next: '' }), [errs, setErrs] = useState({}), [del, setDel] = useState(false), [delPw, setDelPw] = useState('');
  const patch = useAct((body) => api('/me', { method: 'PATCH', body }), { keys: ['me'], ok: 'Saved' });
  const pass = useAct(() => api('/me/password', { method: 'PATCH', body: pw }), { ok: 'Password changed', done: () => { setPw({ current: '', next: '' }); setErrs({}); } });
  const kill = useAct(() => api('/me', { method: 'DELETE', body: { password: delPw } }), { done: () => { qc.clear(); nav('/'); } });
  const flip = (t) => { set(t); api('/me', { method: 'PATCH', body: { theme: t } }).catch(() => {}); };

  return (
    <>
      <PageHead title="Settings" sub="Your account, your answers, your data." />
      <div className="grid gap-5">
        <Section title="Profile" sub="Your name is used to pre-fill new resumes.">
          <Field label="Full name">{(id) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
          <Field label="Email" hint="Email cannot be changed here.">{(id) => <Input id={id} value={u.email} disabled />}</Field>
          <Button className="w-fit" disabled={name.trim().length < 2 || name === u.name} loading={patch.isPending} onClick={() => patch.mutate({ name })}>Save profile</Button>
        </Section>

        <Section title="Appearance" sub="Saved to your account.">
          <div className="flex items-center gap-3"><Segmented options={[['light', 'Light'], ['dark', 'Dark']]} value={theme} onChange={flip} /><ThemeToggle signedIn className="hidden" /></div>
        </Section>

        <Section title="Your answers" sub="We use these to recommend templates and suggest wording.">
          {cfg?.onboarding.map((q) => (
            <Field key={q.key} label={q.label}>
              {(id) => q.options?.length ? <Select id={id} value={ans[q.key] || ''} onChange={(e) => setAns({ ...ans, [q.key]: e.target.value })}><option value="">Choose…</option>{q.options.map((o) => <option key={o}>{o}</option>)}</Select> : <Input id={id} value={ans[q.key] || ''} onChange={(e) => setAns({ ...ans, [q.key]: e.target.value })} />}
            </Field>
          ))}
          <Button className="w-fit" loading={patch.isPending} onClick={() => patch.mutate({ onboarding: ans })}>Save answers</Button>
        </Section>

        <Section title="Password">
          <Field label="Current password" error={errs.current}>{(id) => <Input id={id} type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />}</Field>
          <Field label="New password" hint="8+ characters with letters and numbers">{(id) => <Input id={id} type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />}</Field>
          <Button className="w-fit" variant="outline" loading={pass.isPending} disabled={!pw.current || pw.next.length < 8} onClick={() => pass.mutate(undefined, { onError: (e) => setErrs(e.fields || {}) })}>Change password</Button>
        </Section>

        <Section title="Your data" sub="Download everything we store about you, or delete your account.">
          <div className="flex flex-wrap gap-2"><a href="/api/v1/me/export" className="inline-flex h-10 items-center rounded-full border px-5 text-sm font-medium hover:bg-accent">Export my data</a><Button variant="danger" onClick={() => setDel(true)}>Delete account</Button></div>
        </Section>
      </div>

      <Confirm open={del} onClose={() => setDel(false)} title="Delete your account?" label="Delete forever" loading={kill.isPending} action={() => (delPw ? kill.mutate() : toast('Enter your password to confirm', 'error'))}>
        <p>Your account is locked immediately and your data is removed after the retention window. This cannot be undone.</p>
        <div className="mt-4"><Field label="Confirm with your password">{(id) => <Input id={id} type="password" value={delPw} onChange={(e) => setDelPw(e.target.value)} />}</Field></div>
      </Confirm>
    </>
  );
}
