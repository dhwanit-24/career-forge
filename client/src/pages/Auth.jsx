import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ArrowLeft, MailCheck, KeyRound, CheckCircle2 } from 'lucide-react';
import { api, ApiError } from '../api';
import { Button, Card, Field, Input, Logo, ThemeToggle } from '../ui';
import { ease } from '../motion';

function Shell({ title, sub, children }) {
  return (
    <div className="relative grid min-h-screen place-items-center bg-muted/50 p-4">
      <div className="absolute left-5 top-5"><Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Home</Link></div>
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease }} className="w-full max-w-md">
        <div className="mb-7 flex justify-center"><Logo size="lg" /></div>
        <Card className="p-7 shadow-sm">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {sub && <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{sub}</p>}
          <div className="mt-6">{children}</div>
        </Card>
      </motion.div>
    </div>
  );
}

const useForm = (initial) => {
  const [f, setF] = useState(initial);
  return [f, (k) => (e) => setF({ ...f, [k]: e.target.value })];
};
const errOf = (x) => (x instanceof ApiError ? x : new ApiError('Cannot reach the server. Is it running?'));

export function Login() {
  const nav = useNavigate(), qc = useQueryClient(), [f, on] = useForm({ email: '', password: '' }), [err, setErr] = useState(), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr();
    try { await api('/auth/login', { method: 'POST', body: f }); await qc.invalidateQueries({ queryKey: ['me'] }); nav('/app'); } // guards then send staff to /admin
    catch (x) { setErr(errOf(x)); } finally { setBusy(false); }
  }
  return (
    <Shell title="Welcome back" sub="Log in to continue building your resume.">
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Email" error={err?.fields?.email}>{(id) => <Input id={id} type="email" autoComplete="email" value={f.email} onChange={on('email')} autoFocus />}</Field>
        <Field label="Password">{(id) => <Input id={id} type="password" autoComplete="current-password" value={f.password} onChange={on('password')} />}</Field>
        {err && <p role="alert" className="text-sm text-destructive">{err.message}</p>}
        <Button size="lg" loading={busy}>Log in</Button>
        <div className="flex justify-between text-sm"><Link to="/forgot" className="text-muted-foreground underline underline-offset-4 hover:text-foreground">Forgot password?</Link><Link to="/" className="font-medium underline underline-offset-4">Create account</Link></div>
      </form>
    </Shell>
  );
}

// Email confirmation. The token is real; until a mail provider is wired in, signup passes it along and this page shows a Continue button.
export function Verify() {
  const [q] = useSearchParams(), nav = useNavigate(), qc = useQueryClient(), token = q.get('token'), [err, setErr] = useState(), [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true); setErr();
    try { await api('/auth/verify-email', { method: 'POST', body: { token } }); await qc.invalidateQueries({ queryKey: ['me'] }); nav('/onboarding'); }
    catch (x) { setErr(errOf(x)); } finally { setBusy(false); }
  }
  return (
    <Shell title={token ? 'Confirm your email' : 'Check your inbox'} sub={token ? `One last step${q.get('email') ? ` for ${q.get('email')}` : ''}. Confirm your email address to start building.` : `We sent a confirmation link${q.get('email') ? ` to ${q.get('email')}` : ''}. Open it to continue.`}>
      <div className="grid gap-4 text-center">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="mx-auto grid size-16 place-items-center rounded-full bg-muted"><MailCheck className="size-7" /></motion.div>
        {err && <p role="alert" className="text-sm text-destructive">{err.message}</p>}
        {token && <Button size="lg" loading={busy} onClick={go}>Continue</Button>}
        <Link to="/login" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">Back to log in</Link>
      </div>
    </Shell>
  );
}

export function Forgot() {
  const nav = useNavigate(), [email, setEmail] = useState(''), [done, setDone] = useState(), [err, setErr] = useState(), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr();
    try { setDone(await api('/auth/forgot-password', { method: 'POST', body: { email } })); } catch (x) { setErr(errOf(x)); } finally { setBusy(false); }
  }
  return (
    <Shell title="Reset your password" sub={done ? 'If that email has an account, a reset link is on its way.' : 'Enter your email and we will send you a link to choose a new password.'}>
      {done ? (
        <div className="grid gap-3 text-center">
          <KeyRound className="mx-auto size-8 text-muted-foreground" />
          {done.devLink && <Button size="lg" onClick={() => nav(`/reset?token=${done.devLink.split('token=')[1]}`)}>Open reset link</Button>}
          <Link to="/login" className="text-sm text-muted-foreground underline underline-offset-4">Back to log in</Link>
        </div>
      ) : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field label="Email" error={err?.fields?.email}>{(id) => <Input id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} autoFocus />}</Field>
          {err && !err.fields && <p role="alert" className="text-sm text-destructive">{err.message}</p>}
          <Button size="lg" loading={busy}>Send reset link</Button>
          <Link to="/login" className="text-center text-sm text-muted-foreground underline underline-offset-4">Back to log in</Link>
        </form>
      )}
    </Shell>
  );
}

export function Reset() {
  const [q] = useSearchParams(), nav = useNavigate(), [password, setPw] = useState(''), [done, setDone] = useState(false), [err, setErr] = useState(), [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr();
    try { await api('/auth/reset-password', { method: 'POST', body: { token: q.get('token') || '', password } }); setDone(true); } catch (x) { setErr(errOf(x)); } finally { setBusy(false); }
  }
  return (
    <Shell title={done ? 'Password updated' : 'Choose a new password'} sub={done ? 'You can now log in with your new password.' : 'Pick something you have not used before.'}>
      {done ? (
        <div className="grid gap-4 text-center"><CheckCircle2 className="mx-auto size-10 text-emerald-500" /><Button size="lg" onClick={() => nav('/login')}>Go to log in</Button></div>
      ) : (
        <form onSubmit={submit} className="grid gap-4" noValidate>
          <Field label="New password" error={err?.fields?.password} hint="8+ characters with letters and numbers">{(id) => <Input id={id} type="password" autoComplete="new-password" value={password} onChange={(e) => setPw(e.target.value)} autoFocus />}</Field>
          {err && !err.fields && <p role="alert" className="text-sm text-destructive">{err.message}</p>}
          <Button size="lg" loading={busy}>Update password</Button>
        </form>
      )}
    </Shell>
  );
}
