import { AnimatePresence, motion } from 'framer-motion';
import { Plus, RotateCcw, X } from 'lucide-react';
import { emptyCustom } from '@cf/shared';
import { api, useMe } from '../api';
import { Button, Segmented, Switch, cn } from '../ui';
import { ColorPick, FontSelect } from '../pickers';
import { useAct } from '../app/bits';
import { ask, toast, useEditor } from '../store';
import { ease } from '../motion';

const SWATCHES = ['#1f2937', '#2563eb', '#0f766e', '#7c3aed', '#be123c', '#c2410c', '#0369a1', '#111111'];
const MAX_MINE = 12;

const Group = ({ title, children }) => <div className="grid gap-2.5"><h3 className="mono text-[11px] tracking-wide text-muted-foreground">{title}</h3>{children}</div>;

// Slide-out styling panel. It only ever touches `customization`, never the resume's words.
export default function StylePanel({ open, onClose, tpl }) {
  const z = useEditor((s) => s.resume.customization), edit = useEditor((s) => s.edit), { data: me } = useMe();
  const set = (k, v) => edit((d) => { d.customization[k] = v; });
  const th = tpl.theme, cur = (z.accent || th.accent).toLowerCase(), mine = me?.user.colors || [];
  const save = useAct((colors) => api('/me', { method: 'PATCH', body: { colors } }), { keys: ['me'] });
  const own = !SWATCHES.includes(cur) && !mine.includes(cur);
  const reset = async () => { if (await ask({ title: 'Reset the style?', body: 'Colour, fonts, size and spacing go back to this template\'s defaults. Your words stay as they are.', label: 'Reset' })) edit((d) => { d.customization = { ...emptyCustom(), page: d.customization.page }; }); };
  const swatch = (c, removable) => (
    <span key={c} className="group relative">
      <button aria-label={`Colour ${c}`} aria-pressed={cur === c} onClick={() => set('accent', c)} style={{ background: c }} className={cn('block size-8 rounded-full ring-offset-2 ring-offset-popover transition', cur === c && 'ring-2 ring-foreground')} />
      {removable && <button aria-label={`Remove ${c} from my colours`} onClick={() => save.mutate(mine.filter((x) => x !== c))} className="absolute -right-1 -top-1 hidden size-4 place-items-center rounded-full bg-foreground text-background group-hover:grid"><X className="size-2.5" /></button>}
    </span>
  );
  return (
    <AnimatePresence>
      {open && (
        <motion.aside initial={{ x: '105%' }} animate={{ x: 0 }} exit={{ x: '105%' }} transition={{ duration: 0.35, ease }} aria-label="Style panel"
          className="fixed bottom-0 right-0 top-14 z-30 w-full max-w-[22rem] overflow-y-auto border-l bg-popover p-5 shadow-2xl">
          <div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold">Style</h2><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={reset}><RotateCcw className="size-3.5" /> Reset</Button><Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}><X className="size-4" /></Button></div></div>
          <div className="grid gap-7">
            <Group title="ACCENT COLOUR">
              <div className="flex flex-wrap items-center gap-2">
                {SWATCHES.map((c) => swatch(c))}
                {mine.map((c) => swatch(c, true))}
                <ColorPick value={cur} onChange={(c) => set('accent', c)} onSave={(c) => (mine.includes(c) || SWATCHES.includes(c) ? toast('That colour is already saved') : mine.length >= MAX_MINE ? toast('Remove a saved colour first', 'error') : save.mutate([...mine, c]))}
                  trigger={(t) => <button ref={t.ref} onClick={t.onClick} aria-label="Pick a custom colour" aria-expanded={t.open} style={own ? { background: cur } : undefined} className={cn('grid size-8 place-items-center rounded-full border transition hover:bg-accent', own && 'text-white ring-2 ring-foreground ring-offset-2 ring-offset-popover hover:bg-transparent')}><Plus className="size-4" /></button>} />
              </div>
              {mine.length > 0 && <p className="text-xs text-muted-foreground">Your saved colours follow you to every resume.</p>}
            </Group>
            <Group title="FONTS">
              <label className="grid gap-1 text-sm">Headings<FontSelect value={z.fontHeading || th.fontHeading} onChange={(e) => set('fontHeading', e.target.value)} /></label>
              <label className="grid gap-1 text-sm">Body<FontSelect value={z.fontBody || th.fontBody} onChange={(e) => set('fontBody', e.target.value)} /></label>
            </Group>
            <Group title="SIZE AND SPACING">
              <label className="flex items-center justify-between gap-4 text-sm"><span>Text size <span className="mono text-muted-foreground">{z.size || th.baseSize}pt</span></span><input type="range" min="9" max="12" step="0.5" value={z.size || th.baseSize} onChange={(e) => set('size', +e.target.value)} className="w-40 accent-[var(--primary)]" /></label>
              <Segmented options={[['compact', 'Compact'], ['normal', 'Normal'], ['relaxed', 'Relaxed']]} value={z.spacing || 'normal'} onChange={(v) => set('spacing', v)} />
            </Group>
            <Group title="PAGE">
              <Segmented options={['A4', 'Letter']} value={z.page || 'A4'} onChange={(v) => set('page', v)} />
              <div className="flex items-center justify-between text-sm"><span>Black and white</span><Switch label="Black and white" checked={!!z.bw} onChange={(v) => set('bw', v)} /></div>
            </Group>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
