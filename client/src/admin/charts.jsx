import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

// Quiet charts: one ink line (plus one blue for a second series), faint grid, line draws itself on every mount.
const COLORS = ['var(--chart-3)', 'var(--foreground)'];
const axis = { tick: { fontSize: 11, fill: 'var(--muted-foreground)' }, tickLine: false, axisLine: false };

export function LineBox({ title, data, lines }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="mb-4 flex items-center justify-between"><h2 className="font-semibold">{title}</h2>
        <div className="flex gap-4 text-xs text-muted-foreground">{lines.map(([k, l], i) => <span key={k} className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 rounded" style={{ background: COLORS[i] }} />{l}</span>)}</div>
      </div>
      <div className="h-56" role="img" aria-label={`${title} over the last 30 days`}>
        <ResponsiveContainer>
          <LineChart data={data} margin={{ left: -18, right: 6, top: 6 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="date" interval={4} {...axis} />
            <YAxis allowDecimals={false} width={44} {...axis} />
            <Tooltip cursor={{ stroke: 'var(--border)' }} contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }} />
            {lines.map(([k, l], i) => <Line key={k} name={l} dataKey={k} type="monotone" stroke={COLORS[i]} strokeWidth={2.25} dot={false} activeDot={{ r: 4 }} isAnimationActive animationDuration={1600} animationEasing="ease-out" />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="rounded-2xl border bg-card p-5">
      <h2 className="mb-4 font-semibold">{title}</h2>
      <ul className="grid gap-3">
        {rows.sort((a, b) => b.count - a.count).map((r) => (
          <li key={r.format} className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-3 text-sm">
            <span className="mono uppercase">{r.format}</span>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full origin-left rounded-full bg-[var(--chart-3)]" style={{ width: `${(r.count / max) * 100}%`, animation: 'grow 1.2s cubic-bezier(.22,1,.36,1) both' }} /></div>
            <span className="mono text-muted-foreground">{r.count}{r.failed ? <span className="ml-2 text-destructive">{r.failed} failed</span> : ''}</span>
          </li>
        ))}
      </ul>
      <style>{'@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}'}</style>
    </div>
  );
}
