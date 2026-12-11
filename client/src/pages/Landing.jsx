import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, animate, motion, useInView, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, Check, Eye, EyeOff, FileDown, Layers, ListChecks, NotebookPen, Save, Sparkles, Wand2 } from 'lucide-react';
import { BUILTIN_TEMPLATES, SAMPLE, emptyCustom } from '@cf/shared';
import { api, ApiError } from '../api';
import { Button, Field, Input, Logo, ThemeToggle, cn } from '../ui';
import { ResumeView } from '../Preview';
import { ease, fadeUp } from '../motion';

const TEMPLATES = BUILTIN_TEMPLATES;
const CUSTOM = emptyCustom();

// reveals the sample resume piece by piece, like it is being typed
function useTyping() {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= 60) return;
    const t = setTimeout(() => setN(n + 1), n < SAMPLE.basics.name.length ? 90 : 420);
    return () => clearTimeout(t);
  }, [n]);
  const L = SAMPLE.basics.name.length, step = Math.max(0, n - L), b = SAMPLE.basics;
  return {
    basics: { ...b, name: b.name.slice(0, n), title: step > 0 ? b.title : '', email: step > 1 ? b.email : '', phone: step > 1 ? b.phone : '', linkedin: step > 2 ? b.linkedin : '', github: step > 2 ? b.github : '', portfolio: step > 3 ? b.portfolio : '', summary: step > 3 ? b.summary : '' },
    experience: step > 4 ? SAMPLE.experience.slice(0, step > 5 ? 2 : 1) : [], education: step > 6 ? SAMPLE.education : [],
    skills: step > 7 ? SAMPLE.skills : [], projects: step > 8 ? SAMPLE.projects : [], certifications: step > 9 ? SAMPLE.certifications : [], languages: step > 9 ? SAMPLE.languages : [], awards: step > 9 ? SAMPLE.awards : [],
  };
}

function Hero() {
  const content = useTyping(), { scrollY } = useScroll(), [tick, setTick] = useState(0), [scrolled, setScrolled] = useState(false);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 5200); return () => clearInterval(t); }, []);
  useEffect(() => scrollY.on('change', (y) => setScrolled(y > 40)), [scrollY]);
  // scrolling the page flips the template too; before the first scroll a timer does it
  const [scrollIdx, setScrollIdx] = useState(0);
  useEffect(() => scrollY.on('change', (y) => setScrollIdx(Math.min(TEMPLATES.length - 1, Math.floor(y / 140)))), [scrollY]);
  const tpl = TEMPLATES[(scrolled ? scrollIdx : tick) % TEMPLATES.length];
  return (
    <div className="relative mx-auto w-full max-w-[460px] lg:max-w-none">
      <div className="absolute -inset-4 -z-10 rounded-[2.5rem] bg-muted" />
      <AnimatePresence mode="wait">
        <motion.div key={tpl.slug} initial={{ opacity: 0, scale: 0.97, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, scale: 0.98, filter: 'blur(6px)' }} transition={{ duration: 0.45, ease }}
          className="overflow-hidden rounded-xl bg-white shadow-[0_30px_70px_-30px_rgba(0,0,0,.45)] ring-1 ring-black/5">
          <ResumeView content={content} custom={CUSTOM} tpl={tpl} />
        </motion.div>
      </AnimatePresence>
      <div className="absolute -top-4 left-4 flex items-center gap-2 rounded-full bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground shadow-lg sm:-left-8">
        <Layers className="size-3.5" /> <AnimatePresence mode="wait"><motion.span key={tpl.slug} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>{tpl.name}</motion.span></AnimatePresence>
      </div>
      <motion.div animate={{ y: [0, -7, 0] }} transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }} className="absolute -right-2 bottom-24 flex items-center gap-2 rounded-2xl border bg-card px-3.5 py-2.5 text-xs font-medium shadow-lg sm:-right-8">
        <span className="grid size-5 place-items-center rounded-full bg-emerald-500 text-white"><Check className="size-3" /></span> Autosaved
      </motion.div>
      <motion.div animate={{ y: [0, 8, 0] }} transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }} className="absolute -left-2 bottom-10 rounded-2xl border bg-card px-3.5 py-2.5 text-xs shadow-lg sm:-left-8">
        <p className="font-semibold">ATS-friendly</p><p className="text-muted-foreground">Real text, no tables</p>
      </motion.div>
    </div>
  );
}

function Signup() {
  const nav = useNavigate(), [f, setF] = useState({ name: '', email: '', password: '', consent: false }), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState({}), [msg, setMsg] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErr({}); setMsg('');
    try {
      const d = await api('/auth/register', { method: 'POST', body: f });
      nav(`/verify?${d.devLink ? `token=${d.devLink.split('token=')[1]}&` : ''}email=${encodeURIComponent(d.email)}`);
    } catch (x) {
      if (x instanceof ApiError) { setErr(x.fields || {}); setMsg(x.fields ? '' : x.message); } else setMsg('Cannot reach the server. Is it running?');
    } finally { setBusy(false); }
  }
  return (
    <form id="signup" onSubmit={submit} className="rounded-2xl border bg-card p-5 shadow-sm sm:p-6" noValidate>
      <div className="mb-4 flex items-baseline justify-between"><h2 className="text-lg font-semibold">Create your free account</h2></div>
      <div className="grid gap-3.5">
        <Field label="Full name" error={err.name}>{(id) => <Input id={id} name="name" autoComplete="name" placeholder="Aarav Sharma" value={f.name} onChange={set('name')} />}</Field>
        <Field label="Email" error={err.email}>{(id) => <Input id={id} name="email" type="email" autoComplete="email" placeholder="you@example.com" value={f.email} onChange={set('email')} />}</Field>
        <Field label="Password" error={err.password} hint="8+ characters with letters and numbers">
          {(id) => (
            <div className="relative">
              <Input id={id} name="password" type={show ? 'text' : 'password'} autoComplete="new-password" className="pr-10" value={f.password} onChange={set('password')} />
              <button type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-muted-foreground hover:bg-accent">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
            </div>
          )}
        </Field>
        <label className="flex items-start gap-2.5 text-[13px] text-muted-foreground">
          <input type="checkbox" checked={f.consent} onChange={set('consent')} className="mt-0.5 size-4 accent-[var(--primary)]" />
          <span>I agree to the <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>.</span>
        </label>
        {(err.consent || msg) && <p role="alert" className="text-xs text-destructive">{err.consent || msg}</p>}
        <Button size="lg" loading={busy} className="w-full">Start building <ArrowRight className="size-4" /></Button>
        <p className="text-center text-sm text-muted-foreground">Already have an account? <Link to="/login" className="font-medium text-foreground underline underline-offset-4">Log in</Link></p>
      </div>
    </form>
  );
}

function Count({ to, suffix = '' }) {
  const ref = useRef(), inView = useInView(ref, { once: true }), v = useMotionValue(0), [n, setN] = useState(0);
  useEffect(() => { if (inView) { const c = animate(v, to, { duration: 1.6, ease }); const u = v.on('change', (x) => setN(Math.round(x))); return () => { c.stop(); u(); }; } }, [inView, to, v]);
  return <span ref={ref}>{n}{suffix}</span>;
}

function Tilt({ children }) {
  const x = useMotionValue(0), y = useMotionValue(0);
  const rx = useSpring(useTransform(y, [-0.5, 0.5], [7, -7]), { stiffness: 200, damping: 20 }), ry = useSpring(useTransform(x, [-0.5, 0.5], [-9, 9]), { stiffness: 200, damping: 20 });
  return (
    <motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }} whileHover={{ scale: 1.03 }}
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); x.set((e.clientX - r.left) / r.width - 0.5); y.set((e.clientY - r.top) / r.height - 0.5); }}
      onMouseLeave={() => { x.set(0); y.set(0); }}>
      {children}
    </motion.div>
  );
}

const STEPS = [
  ['Answer three questions', 'Your sector, the role you want and your experience. We use them to pick a starting template and suggest the right wording.', NotebookPen],
  ['Fill one simple form', 'Type on the left, watch the page build on the right. Everything saves itself, so there is never a Save button to hunt for.', Save],
  ['Swap the look any time', 'Change template, colours and fonts from the side panel. Your words never move or get retyped.', Wand2],
];
const FEATURES = [
  [Layers, 'Hot-swap templates', 'Switch layouts with one click. Content and design are stored separately, so nothing is lost.'],
  [FileDown, 'Seven download formats', 'PDF, an editable Word file, PNG, JPG, TXT, HTML and JSON, from the same resume.'],
  [ListChecks, 'Wording for Indian jobs', 'Ready-made bullets and action verbs for IT, banking, healthcare, teaching, PSU and more.'],
  [Save, 'Autosave and history', 'Saved a moment after you stop typing, with undo, redo and version history.'],
  [Sparkles, 'Cover letters that match', 'Write a cover letter that borrows your resume’s header and typography.'],
  [NotebookPen, 'Job tracker', 'A drag-and-drop board for Applied, Interviewing, Offered and Rejected.'],
];

export default function Landing() {
  const focus = () => { document.getElementById('signup')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => document.querySelector('#signup input')?.focus(), 500); };
  return (
    <div className="min-h-screen overflow-x-clip">
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            {[['How it works', '#how'], ['Templates', '#templates'], ['Features', '#features']].map(([l, h]) => <a key={h} href={h} className="transition-colors hover:text-foreground">{l}</a>)}
          </nav>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={() => (location.href = '/login')}>Log in</Button>
            <Button size="sm" onClick={focus}>Get started</Button>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 pb-24 pt-12 lg:grid-cols-[1fr_1.05fr] lg:pt-20">
        <div>
          <motion.span {...fadeUp()} className="mono inline-flex rounded-full border px-3 py-1 text-[11px] tracking-wide text-muted-foreground">FREE · ATS-FRIENDLY · MADE FOR INDIA</motion.span>
          <motion.h1 {...fadeUp(0.05)} className="mt-5 text-[2.9rem] font-semibold leading-[0.98] tracking-[-0.035em] sm:text-7xl">Forge your resume<br />in minutes.</motion.h1>
          <motion.p {...fadeUp(0.1)} className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">Answer three questions, fill one form, and watch a recruiter-ready resume build itself on the right. Download it as PDF or an editable Word file.</motion.p>
          <motion.div {...fadeUp(0.15)} className="mt-9 max-w-md"><Signup /></motion.div>
        </div>
        <motion.div {...fadeUp(0.1)}><Hero /></motion.div>
      </section>

      <section id="how" className="border-y bg-muted/50 py-24">
        <div className="mx-auto max-w-7xl px-5">
          <motion.h2 {...fadeUp()} className="max-w-xl text-4xl font-semibold tracking-tight sm:text-5xl">Three steps. About five minutes.</motion.h2>
          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {STEPS.map(([t, d, Icon], i) => (
              <motion.div key={t} {...fadeUp(i * 0.08)} className="rounded-2xl border bg-card p-7">
                <div className="flex items-center justify-between"><span className="mono text-5xl font-medium text-muted-foreground/40">0{i + 1}</span><Icon className="size-5" /></div>
                <h3 className="mt-10 text-xl font-semibold tracking-tight">{t}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section id="templates" className="py-24">
        <div className="mx-auto max-w-7xl px-5">
          <motion.h2 {...fadeUp()} className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Same words. Five different looks.</motion.h2>
          <motion.p {...fadeUp(0.05)} className="mt-4 max-w-xl text-lg text-muted-foreground">Hover to tilt. Inside the editor, one click re-flows your whole resume into any of these.</motion.p>
        </div>
        <div className="mt-12 flex snap-x gap-7 overflow-x-auto px-[max(1.25rem,calc((100vw-80rem)/2+1.25rem))] pb-10 pt-4">
          {TEMPLATES.map((t) => (
            <div key={t.slug} className="w-[270px] shrink-0 snap-start">
              <Tilt><div className="overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-black/5"><ResumeView content={SAMPLE} custom={CUSTOM} tpl={t} /></div></Tilt>
              <p className="mt-5 font-medium">{t.name}</p>
              <p className="text-sm text-muted-foreground">{t.tags.join(' · ')}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="border-t py-24">
        <div className="mx-auto max-w-7xl px-5">
          <motion.h2 {...fadeUp()} className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">Everything you need. Nothing to pay.</motion.h2>
          <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-4">
            {[[5, '', 'templates'], [7, '', 'download formats'], [8, '', 'Indian sectors'], [0, '₹', 'to use it']].map(([n, s, l]) => (
              <div key={l} className="bg-card p-7"><p className="text-5xl font-semibold tracking-tight">{s}<Count to={n} /></p><p className="mt-1 text-sm text-muted-foreground">{l}</p></div>
            ))}
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([Icon, t, d], i) => (
              <motion.div key={t} {...fadeUp(i * 0.05)} whileHover={{ y: -4 }} className="rounded-2xl border bg-card p-6 transition-shadow hover:shadow-lg">
                <Icon className="size-5" />
                <h3 className="mt-6 text-lg font-semibold tracking-tight">{t}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-primary px-5 py-24 text-primary-foreground">
        <div className="mx-auto max-w-4xl text-center">
          <motion.h2 {...fadeUp()} className="text-4xl font-semibold tracking-[-0.03em] sm:text-6xl">Stop fighting with formatting.</motion.h2>
          <motion.p {...fadeUp(0.05)} className="mx-auto mt-5 max-w-lg text-lg opacity-70">Your next application deserves a resume that looks as good as you do. It takes five minutes and costs nothing.</motion.p>
          <motion.div {...fadeUp(0.1)} className="mt-9"><button onClick={focus} className={cn('inline-flex h-12 items-center gap-2 rounded-full bg-background px-8 text-[15px] font-medium text-foreground transition hover:scale-[1.03]')}>Create my resume <ArrowRight className="size-4" /></button></motion.div>
        </div>
      </section>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground">
        <Logo /><p>© {new Date().getFullYear()} Career Forge. Built as a college project.</p>
        <div className="flex gap-5"><Link to="/terms" className="hover:text-foreground">Terms</Link><Link to="/privacy" className="hover:text-foreground">Privacy</Link></div>
      </footer>
    </div>
  );
}
