import { Children, forwardRef, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ChevronDown, Loader2, X, Sun, Moon } from 'lucide-react';
import { useToasts, useTheme, useAsk } from './store';
import { api } from './api';
import { ease } from './motion';

export const cn = (...a) => a.filter(Boolean).join(' ');

const VARIANT = {
  primary: 'bg-primary text-primary-foreground hover:opacity-90',
  outline: 'border bg-background hover:bg-accent',
  soft: 'bg-muted hover:bg-accent',
  ghost: 'hover:bg-accent',
  danger: 'bg-destructive text-white hover:opacity-90',
};
const SIZE = { sm: 'h-8 px-3.5 text-[13px]', md: 'h-10 px-5 text-sm', lg: 'h-12 px-7 text-[15px]', icon: 'h-9 w-9' };

export const Button = forwardRef(function Button({ variant = 'primary', size = 'md', loading, className, children, ...p }, ref) {
  return (
    <motion.button
      ref={ref} whileTap={{ scale: 0.97 }} transition={{ duration: 0.12 }} disabled={loading || p.disabled}
      className={cn('inline-flex items-center justify-center gap-2 rounded-full font-medium whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-50', VARIANT[variant], SIZE[size], className)}
      {...p}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </motion.button>
  );
});

export const field = 'rounded-xl border bg-input/60 px-3.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-ring focus:bg-background focus:ring-4 focus:ring-ring/15 aria-invalid:border-destructive';
// full width unless the caller sets its own width
export const wide =(c) => (/(^|\s)w-/.test(c || '') ? '' : 'w-full');
export const Input = forwardRef(function Input({ className, ...p }, ref) { return <input ref={ref} className={cn(field, 'h-10', wide(className), className)} {...p} />; });
export const Textarea = forwardRef(function Textarea({ className, ...p }, ref) { return <textarea ref={ref} className={cn(field, 'py-2.5 leading-relaxed', wide(className), className)} {...p} />; });

// Floating panel under a trigger. Rendered in <body> so no scrolling parent can clip it, and flips upward near the bottom edge.
export function Pop({ anchor, open, onClose, width, className, children }) {
  const panel = useRef(), [box, setBox] = useState(null);
  useLayoutEffect(() => {
    if (!open) return;
    const r = anchor.current.getBoundingClientRect(), w = width || r.width, below = innerHeight - r.bottom;
    setBox({ width: w, left: Math.max(8, Math.min(r.left, innerWidth - w - 8)), ...(below < 340 && r.top > below ? { bottom: innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
  }, [open, anchor, width]);
  useEffect(() => {
    if (!open) return;
    const inside = (e) => panel.current?.contains(e.target) || anchor.current?.contains(e.target);
    const away = (e) => inside(e) || onClose();
    const esc = (e) => e.key === 'Escape' && (e.stopPropagation(), onClose()); // capture: a modal underneath must not close too
    const scroll = (e) => panel.current?.contains(e.target) || onClose();
    document.addEventListener('mousedown', away);
    window.addEventListener('keydown', esc, true);
    window.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', onClose);
    return () => { document.removeEventListener('mousedown', away); window.removeEventListener('keydown', esc, true); window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', onClose); };
  }, [open, anchor, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && box && (
        <motion.div ref={panel} style={box} initial={{ opacity: 0, y: -4, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.15, ease }}
          className={cn('fixed z-[70] rounded-xl border bg-popover text-popover-foreground shadow-xl', className)}>
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// Same API as a native <select> (<option> children, onChange gets { target: { value } }) but the list matches the app.
// An <option style> is honoured, which the font picker uses to show each font in itself.
export function Select({ value, onChange, className, children, id, disabled, 'aria-label': label }) {
  const btn = useRef(), [open, setOpen] = useState(false), [hi, setHi] = useState(0);
  const opts = Children.toArray(children).filter((c) => c.type === 'option').map((c) => ({ v: String(c.props.value ?? [].concat(c.props.children).join('')), label: c.props.children, style: c.props.style }));
  const at = opts.findIndex((o) => o.v === String(value ?? ''));
  const pick = (o) => { onChange?.({ target: { value: o.v } }); setOpen(false); btn.current.focus(); };
  const close = () => setOpen(false);
  useEffect(() => {
    if (!open) return;
    const k = (e) => {
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (d) { e.preventDefault(); setHi((h) => (h + d + opts.length) % opts.length); }
      else if (e.key === 'Enter' && opts[hi]) { e.preventDefault(); e.stopPropagation(); pick(opts[hi]); }
    };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [open, hi, opts.length]);
  return (
    <>
      <button ref={btn} id={id} type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={label}
        onClick={() => { setHi(Math.max(0, at)); setOpen(!open); }} onKeyDown={(e) => e.key === 'ArrowDown' && !open && (e.preventDefault(), setHi(Math.max(0, at)), setOpen(true))}
        className={cn(field, 'flex h-10 items-center justify-between gap-2 text-left disabled:opacity-50', wide(className), className)}>
        <span className="truncate" style={opts[at]?.style}>{opts[at]?.label ?? value ?? ''}</span>
        <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      <Pop anchor={btn} open={open} onClose={close} className="min-w-40">
        <ul role="listbox" className="max-h-72 overflow-y-auto p-1">
          {opts.map((o, i) => (
            <li key={o.v} role="option" aria-selected={i === at} onClick={() => pick(o)} onMouseEnter={() => setHi(i)} ref={(el) => i === hi && el?.scrollIntoView({ block: 'nearest' })}
              style={o.style} className={cn('flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm', i === hi && 'bg-accent')}>
              <span className="truncate">{o.label}</span>{i === at && <Check className="size-4 shrink-0" />}
            </li>
          ))}
        </ul>
      </Pop>
    </>
  );
}

export function Field({ label, error, hint, children, className }) {
  const id = useId();
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && <label htmlFor={id} className="text-[13px] font-medium text-foreground/80">{label}</label>}
      {typeof children === 'function' ? children(id) : children}
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export const Card = ({ className, ...p }) => <div className={cn('rounded-2xl border bg-card', className)} {...p} />;
export const Badge = ({ className, tone = 'muted', ...p }) => (
  <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium', { muted: 'bg-muted text-muted-foreground', ink: 'bg-primary text-primary-foreground', ok: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400', warn: 'bg-amber-500/15 text-amber-700 dark:text-amber-400', bad: 'bg-destructive/15 text-destructive' }[tone], className)} {...p} />
);

export function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors', checked ? 'bg-primary' : 'bg-secondary')}>
      <motion.span layout transition={{ type: 'spring', stiffness: 500, damping: 34 }} className={cn('absolute top-0.5 size-5 rounded-full bg-background shadow', checked ? 'right-0.5' : 'left-0.5')} />
    </button>
  );
}

export function Segmented({ options, value, onChange, className }) {
  return (
    <div className={cn('inline-flex w-fit max-w-full rounded-full bg-muted p-1', className)} role="radiogroup">
      {options.map((o) => {
        const [v, l] = Array.isArray(o) ? o : [o, o];
        return (
          <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)}
            className={cn('relative rounded-full px-3.5 py-1 text-[13px] font-medium transition-colors', value === v ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
            {value === v && <motion.span layoutId={`seg-${options.length}-${String(options[0])}`} className="absolute inset-0 rounded-full bg-primary" transition={{ duration: 0.25, ease }} />}
            <span className="relative">{l}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide, footer }) {
  useEffect(() => {
    if (!open) return;
    const h = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center p-4">
          <motion.div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div role="dialog" aria-modal="true" aria-label={title}
            className={cn('relative max-h-[90vh] w-full overflow-hidden rounded-2xl border bg-popover shadow-2xl flex flex-col', wide ? 'max-w-4xl' : 'max-w-md')}
            initial={{ opacity: 0, scale: 0.96, y: 12 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 6 }} transition={{ duration: 0.22, ease }}>
            <div className="flex items-center justify-between border-b px-5 py-3.5">
              <h2 className="font-semibold">{title}</h2>
              <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 hover:bg-accent"><X className="size-4" /></button>
            </div>
            <div className="overflow-y-auto p-5">{children}</div>
            {footer && <div className="flex justify-end gap-2 border-t bg-muted/40 px-5 py-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

// Mounted once. Anywhere: if (await ask({ title, body, label, danger })) doIt()
export function ConfirmHost() {
  const q = useAsk((s) => s.q), [last, setLast] = useState({});
  useEffect(() => { if (q) setLast(q); }, [q]);
  const done = (ok) => { q.resolve(ok); useAsk.setState({ q: null }); };
  const o = q || last;
  return (
    <Modal open={!!q} onClose={() => done(false)} title={o.title}
      footer={<><Button variant="ghost" onClick={() => done(false)}>Cancel</Button><Button variant={o.danger ? 'danger' : 'primary'} autoFocus onClick={() => done(true)}>{o.label || 'Confirm'}</Button></>}>
      <p className="text-sm leading-relaxed text-muted-foreground">{o.body}</p>
    </Modal>
  );
}

export const Skeleton =({ className }) => <div className={cn('animate-pulse rounded-xl bg-muted', className)} />;
export const Spinner = ({ className }) => <Loader2 className={cn('size-5 animate-spin text-muted-foreground', className)} />;

export function Toaster() {
  const items = useToasts((s) => s.items);
  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div key={t.id} layout initial={{ opacity: 0, y: 14, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.2, ease }}
            className={cn('pointer-events-auto rounded-full px-4 py-2 text-sm font-medium shadow-lg', t.type === 'error' ? 'bg-destructive text-white' : 'bg-primary text-primary-foreground')}>
            {t.msg}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ThemeToggle({ className, signedIn }) {
  const { theme, set } = useTheme();
  const flip = () => { const n = theme === 'dark' ? 'light' : 'dark'; set(n); if (signedIn) api('/me', { method: 'PATCH', body: { theme: n } }).catch(() => {}); };
  return (
    <Button variant="ghost" size="icon" onClick={flip} aria-label="Toggle dark mode" className={className}>
      {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}

export function Logo({ className, size = 'md' }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', size === 'lg' ? 'text-xl' : 'text-[17px]', className)}>
      <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M8 19V5h9M8 12h6" /></svg>
      </span>
      Career Forge
    </span>
  );
}

export const Empty = ({ icon: Icon, title, children }) => (
  <div className="grid place-items-center rounded-2xl border border-dashed py-16 text-center">
    <div>
      {Icon && <Icon className="mx-auto mb-3 size-8 text-muted-foreground" />}
      <p className="font-medium">{title}</p>
      <div className="mt-1 text-sm text-muted-foreground">{children}</div>
    </div>
  </div>
);

export const ago = (d) => {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
export const bytes = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
