import { useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { FONTS, fontsUrl } from '@cf/shared';
import { Button, Input, Pop, Select, cn, field, wide } from './ui';
import { useFonts } from './Preview';

// ---- date picker: a calendar in the app's own style. mode "day" | "month" | "year"; `present` adds a Present choice.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
const START = { day: 'days', month: 'months', year: 'years' };

// values stay plain strings so templates and exports need no change: "2023", "Jul 2023", "Present", or ISO for days
function parse(v, mode) {
  const s = String(v || '').trim();
  if (mode === 'day') { const d = /^(\d{4})-(\d\d)-(\d\d)/.exec(s); return d ? { y: +d[1], m: +d[2] - 1, d: +d[3] } : {}; }
  const m = /^(?:([A-Za-z]{3})[a-z]*\.? )?(\d{4})$/.exec(s);
  return m ? { y: +m[2], m: m[1] ? MON.findIndex((x) => x.toLowerCase() === m[1].toLowerCase()) : -1 } : {};
}
const show = (v, mode) => { const p = parse(v, mode); return mode === 'day' && p.y ? `${p.d} ${MON[p.m]} ${p.y}` : v; };

export function DatePick({ value, onChange, mode = 'month', present, id, invalid, placeholder, className }) {
  const btn = useRef(), [open, setOpen] = useState(false), sel = parse(value, mode), now = new Date();
  const [view, setView] = useState(START[mode]), [y, setY] = useState(now.getFullYear()), [m, setM] = useState(now.getMonth());
  const toggle = () => { setY(sel.y ?? now.getFullYear()); setM(sel.m >= 0 ? sel.m : now.getMonth()); setView(START[mode]); setOpen(!open); };
  const commit = (v) => { onChange(v); setOpen(false); };
  const base = y - (y % 12);
  const step = (d) => (view === 'years' ? setY(y + 12 * d) : view === 'months' ? setY(y + d) : (setY(y + Math.floor((m + d) / 12)), setM((m + d + 12) % 12)));
  const title = view === 'days' ? `${MON[m]} ${y}` : view === 'months' ? y : `${base} – ${base + 11}`;
  const cell = (on, now_) => cn('h-9 rounded-full text-sm transition-colors hover:bg-accent', on && 'bg-primary text-primary-foreground hover:bg-primary', !on && now_ && 'ring-1 ring-border');
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; // Monday first
  return (
    <>
      <button ref={btn} id={id} type="button" aria-haspopup="dialog" aria-expanded={open} aria-invalid={invalid || undefined} onClick={toggle}
        className={cn(field, 'flex h-10 items-center justify-between gap-2 text-left', wide(className), className)}>
        <span className={cn('truncate', !value && 'text-muted-foreground/70')}>{value ? show(value, mode) : placeholder || `Select ${mode}`}</span>
        <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
      </button>
      <Pop anchor={btn} open={open} onClose={() => setOpen(false)} width={288} className="p-3">
        <div role="dialog" aria-label="Choose a date">
          <div className="mb-2 flex items-center justify-between">
            <Button variant="ghost" size="icon" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft className="size-4" /></Button>
            <button type="button" disabled={view === 'years'} onClick={() => setView(view === 'days' ? 'months' : 'years')} className="rounded-full px-3 py-1.5 text-sm font-semibold enabled:hover:bg-accent">{title}</button>
            <Button variant="ghost" size="icon" aria-label="Next" onClick={() => step(1)}><ChevronRight className="size-4" /></Button>
          </div>
          {view === 'days' && (
            <div className="grid grid-cols-7 gap-0.5 text-center">
              {'MTWTFSS'.split('').map((d, i) => <span key={i} className="mono py-1 text-[11px] text-muted-foreground">{d}</span>)}
              {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
              {Array.from({ length: new Date(y, m + 1, 0).getDate() }, (_, i) => (
                <button key={i} type="button" className={cell(sel.y === y && sel.m === m && sel.d === i + 1, now.getFullYear() === y && now.getMonth() === m && now.getDate() === i + 1)} onClick={() => commit(`${y}-${pad(m + 1)}-${pad(i + 1)}`)}>{i + 1}</button>
              ))}
            </div>
          )}
          {view === 'months' && (
            <div className="grid grid-cols-3 gap-1">
              {MON.map((n, i) => <button key={n} type="button" className={cell(sel.y === y && sel.m === i, now.getFullYear() === y && now.getMonth() === i)} onClick={() => (mode === 'day' ? (setM(i), setView('days')) : commit(`${n} ${y}`))}>{n}</button>)}
            </div>
          )}
          {view === 'years' && (
            <div className="grid grid-cols-3 gap-1">
              {Array.from({ length: 12 }, (_, i) => base + i).map((yr) => <button key={yr} type="button" className={cell(sel.y === yr, now.getFullYear() === yr)} onClick={() => (mode === 'year' ? commit(String(yr)) : (setY(yr), setView('months')))}>{yr}</button>)}
            </div>
          )}
          {(present || value) && (
            <div className="mt-2 flex items-center justify-between border-t pt-2">
              {present ? <Button variant={value === 'Present' ? 'primary' : 'soft'} size="sm" onClick={() => commit('Present')}>Present</Button> : <span />}
              {value && <Button variant="ghost" size="sm" onClick={() => commit('')}>Clear</Button>}
            </div>
          )}
        </div>
      </Pop>
    </>
  );
}

// ---- colour picker: saturation square + hue slider + hex box, all in the app's style
const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (x) => Math.min(1, Math.max(0, x));
function hexToHsv(hex) {
  const n = parseInt(hex.slice(1), 16), [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => x / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, max ? d / max : 0, max];
}
function hsvToHex(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return `#${[f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
}

function ColorPanel({ value, onChange, onSave }) {
  const [[h, s, v], setHsv] = useState(() => hexToHsv(HEX.test(value) ? value : '#2563eb')), [hex, setHex] = useState(value);
  const set = (n) => { const x = hsvToHex(...n); setHsv(n); setHex(x); onChange(x); };
  const pick = (e) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const r = e.currentTarget.getBoundingClientRect();
    set([h, clamp((e.clientX - r.left) / r.width), 1 - clamp((e.clientY - r.top) / r.height)]);
  };
  return (
    <div className="grid gap-3">
      <div onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }} onPointerMove={pick} role="presentation"
        className="relative h-36 cursor-crosshair touch-none rounded-xl" style={{ background: `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${h} 100% 50%))` }}>
        <span className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_#0006]" style={{ left: `${s * 100}%`, top: `${(1 - v) * 100}%`, background: hex }} />
      </div>
      <input type="range" min="0" max="360" value={h} aria-label="Hue" className="hue" onChange={(e) => set([+e.target.value, s, v])} />
      <div className="flex items-center gap-2">
        <span className="size-10 shrink-0 rounded-xl border" style={{ background: hex }} />
        <Input aria-label="Hex colour" value={hex} maxLength={7} className="mono" onChange={(e) => { const x = `#${e.target.value.replace(/[^0-9a-f]/gi, '').slice(0, 6)}`; setHex(x); if (HEX.test(x)) { setHsv(hexToHsv(x)); onChange(x.toLowerCase()); } }} />
      </div>
      {onSave && <Button variant="soft" size="sm" disabled={!HEX.test(hex)} onClick={() => onSave(hex.toLowerCase())}>Save to my colours</Button>}
    </div>
  );
}

// trigger({ ref, id, onClick, open }) draws the button; the picker opens under it
export function ColorPick({ value, onChange, onSave, trigger, id }) {
  const ref = useRef(), [open, setOpen] = useState(false);
  return (
    <>
      {trigger({ ref, id, open, onClick: () => setOpen(!open) })}
      <Pop anchor={ref} open={open} onClose={() => setOpen(false)} width={256} className="p-3"><ColorPanel value={value} onChange={onChange} onSave={onSave} /></Pop>
    </>
  );
}

// each font is drawn in itself, like a design tool
export function FontSelect(p) {
  useFonts(fontsUrl(FONTS));
  return <Select {...p}>{FONTS.map((f) => <option key={f} style={{ fontFamily: `'${f}', sans-serif` }}>{f}</option>)}</Select>;
}
