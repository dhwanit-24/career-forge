import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { api } from '../api';
import { Badge, Button, Modal, Segmented, Textarea } from '../ui';
import { useAct } from '../app/bits';

const List = ({ title, items, tone }) => items?.length > 0 && (
  <div><h3 className="mono mb-2 text-[11px] text-muted-foreground">{title}</h3><ul className="grid gap-1.5 text-sm">{items.map((x) => <li key={x} className="rounded-lg bg-muted px-3 py-2">{x}</li>)}</ul>{tone}</div>
);

// Only rendered when an admin has the "ai" flag on and server/.env has a Gemini key.
export default function AiTools({ open, onClose, resumeId }) {
  const [mode, setMode] = useState('ats'), [jd, setJd] = useState(''), [out, setOut] = useState();
  const run = useAct(() => api(mode === 'ats' ? '/ai/ats-score' : '/ai/tailor', { method: 'POST', body: { resumeId, ...(jd.trim() ? { jobDescription: jd } : {}) } }), { done: setOut });
  return (
    <Modal open={open} onClose={onClose} title="AI tools" wide>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="grid content-start gap-3">
          <Segmented options={[['ats', 'ATS score'], ['tailor', 'Tailor to a job']]} value={mode} onChange={(m) => { setMode(m); setOut(); }} />
          <Textarea rows={10} value={jd} onChange={(e) => setJd(e.target.value)} placeholder={mode === 'ats' ? 'Optional: paste a job description to score against it.' : 'Paste the job description here.'} />
          <Button loading={run.isPending} disabled={mode === 'tailor' && jd.trim().length < 40} onClick={() => { setOut(); run.mutate(); }}><Sparkles className="size-4" /> {mode === 'ats' ? 'Check my resume' : 'Find keyword gaps'}</Button>
          <p className="text-xs text-muted-foreground">Your resume text is sent to Google Gemini to produce this. Suggestions are advice, always check them.</p>
        </div>
        <div className="grid content-start gap-5">
          {!out && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">Results appear here.</p>}
          {out && mode === 'ats' && <>
            <div className="flex items-center gap-4"><p className="mono text-5xl font-medium">{out.score}</p><div><p className="font-medium">out of 100</p><p className="text-sm text-muted-foreground">{out.summary}</p></div></div>
            <List title="ISSUES FOUND" items={out.issues} />
            <List title="HOW TO FIX" items={out.fixes} />
            {out.keywords && <div><h3 className="mono mb-2 text-[11px] text-muted-foreground">KEYWORDS</h3><div className="flex flex-wrap gap-1.5">{out.keywords.present?.map((k) => <Badge key={k} tone="ok">{k}</Badge>)}{out.keywords.missing?.map((k) => <Badge key={k} tone="bad">{k}</Badge>)}</div></div>}
          </>}
          {out && mode === 'tailor' && <>
            <div><h3 className="mono mb-2 text-[11px] text-muted-foreground">MISSING KEYWORDS</h3><div className="flex flex-wrap gap-1.5">{out.missingKeywords?.map((k) => <Badge key={k} tone="warn">{k}</Badge>)}</div></div>
            {out.suggestions?.map((s, i) => <div key={i} className="rounded-xl border p-3 text-sm"><p className="mono text-[11px] text-muted-foreground">{s.section}</p><p className="mt-1 text-muted-foreground line-through">{s.original}</p><p className="mt-1">{s.suggested}</p></div>)}
          </>}
        </div>
      </div>
    </Modal>
  );
}
