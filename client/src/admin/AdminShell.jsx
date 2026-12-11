import { useState } from 'react';
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Activity, BarChart3, FileText, Flag, LayoutTemplate, LogOut, PanelLeftClose, PanelLeftOpen, ScrollText, Search, Settings as Cog, Users, Quote } from 'lucide-react';
import { api, useMe } from '../api';
import { Badge, Button, Logo, Skeleton, ThemeToggle, ago, cn } from '../ui';
import { useLogout, ImpBanner } from '../app/Shell';
import { PageHead } from '../app/bits';
import { LineBox, Bars } from './charts';
import AdminUsers from './AdminUsers';
import AdminTemplates from './AdminTemplates';
import { Phrases, Flags, Audit, AdminSettings } from './AdminMisc';

const NAV = [
  ['', 'Overview', Activity, 'analytics'], ['users', 'Users', Users, 'users_view'], ['templates', 'Templates', LayoutTemplate, 'templates'], ['phrases', 'Phrase libraries', Quote, 'phrases'],
  ['analytics', 'Analytics', BarChart3, 'analytics'], ['flags', 'Feature flags', Flag, 'flags'], ['audit', 'Audit log', ScrollText, 'audit'], ['settings', 'Site settings', Cog, 'settings'],
];
const ROLE = { support: 'Support', content_admin: 'Content admin', super_admin: 'Super admin' };

const Kpi = ({ label, value, i }) => (
  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.4 }} className="rounded-2xl border bg-card p-5">
    <p className="text-sm text-muted-foreground">{label}</p><p className="mono mt-2 text-3xl font-medium tracking-tight">{value}</p>
  </motion.div>
);

function Overview() {
  const { data: a } = useQuery({ queryKey: ['analytics'], queryFn: () => api('/admin/analytics') });
  if (!a) return <Skeleton className="h-96" />;
  const t = a.totals;
  return (
    <>
      <PageHead title="Overview" sub="Last 30 days" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[['Users', t.users], ['New signups', t.signups], ['Active today', t.activeToday], ['Resumes', t.resumes], ...(a.limited ? [] : [['Downloads', t.downloads], ['Export failures', t.failures], ['Avg export time', `${a.latency}ms`]])].map(([l, v], i) => <Kpi key={l} label={l} value={v} i={i} />)}
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <LineBox title="Signups and active users" data={a.series} lines={[['signups', 'Signups'], ['active', 'Active users']]} />
        {!a.limited && (
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="font-semibold">Alerts</h2>
            {a.failedExports.length ? a.failedExports.map((f) => <div key={f._id} className="mt-3 rounded-xl bg-destructive/10 p-3 text-sm"><span className="mono uppercase">{f.format}</span> export failed {ago(f.createdAt)}<p className="truncate text-xs text-muted-foreground">{f.error}</p></div>) : <p className="mt-3 text-sm text-muted-foreground">No export errors. All systems normal.</p>}
            <h2 className="mt-6 font-semibold">Recent activity</h2>
            <ul className="mt-2 divide-y text-sm">{a.recent.map((r) => <li key={r._id} className="flex justify-between gap-2 py-2"><span className="mono truncate">{r.action}</span><span className="shrink-0 text-muted-foreground">{ago(r.createdAt)}</span></li>)}</ul>
          </div>
        )}
      </div>
    </>
  );
}

function Analytics() {
  const { data: a } = useQuery({ queryKey: ['analytics'], queryFn: () => api('/admin/analytics') });
  if (!a) return <Skeleton className="h-96" />;
  return (
    <>
      <PageHead title="Analytics" sub="Trends from the last 30 days. Charts redraw on every load." />
      {a.limited && <p className="mb-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">Your role sees a limited view. Super admins see exports and failures too.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <LineBox title="Signups" data={a.series} lines={[['signups', 'Signups']]} />
        <LineBox title="Active users" data={a.series} lines={[['active', 'Active users']]} />
        {!a.limited && <>
          <LineBox title="Resumes created" data={a.series} lines={[['resumes', 'Resumes']]} />
          <LineBox title="Downloads" data={a.series} lines={[['downloads', 'Downloads'], ['failures', 'Failures']]} />
          <LineBox title="Export latency (ms)" data={a.series} lines={[['latency', 'Average ms']]} />
          <Bars title="Downloads by format" rows={a.formats} />
        </>}
      </div>
    </>
  );
}

export default function AdminShell() {
  const { data: me } = useMe(), nav = useNavigate(), logout = useLogout(), [collapsed, setCollapsed] = useState(false), [q, setQ] = useState('');
  const can = (p) => me.perms.includes(p);
  const items = NAV.filter(([, , , p]) => can(p));
  return (
    <div className="flex min-h-screen">
      <aside className={cn('sticky top-0 hidden h-screen shrink-0 flex-col border-r bg-sidebar transition-[width] duration-300 md:flex', collapsed ? 'w-[4.5rem]' : 'w-60')}>
        <div className="flex h-16 items-center justify-between px-4">{collapsed ? <span className="mx-auto grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground"><FileText className="size-4" /></span> : <Logo />}</div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Admin">
          {items.map(([to, label, Icon]) => (
            <NavLink key={to} to={`/admin/${to}`} end={to === ''} title={collapsed ? label : undefined} className={({ isActive }) => cn('relative flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm font-medium transition-colors', isActive ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground', collapsed && 'justify-center px-0')}>
              {({ isActive }) => (<>{isActive && <motion.span layoutId="admin-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}<Icon className="relative size-4 shrink-0" />{!collapsed && <span className="relative">{label}</span>}</>)}
            </NavLink>
          ))}
        </nav>
        <div className="border-t p-3"><Button variant="ghost" size="sm" onClick={() => setCollapsed(!collapsed)} className="w-full" aria-label="Collapse sidebar">{collapsed ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" /> Collapse</>}</Button></div>
      </aside>
      <div className="min-w-0 flex-1">
        <ImpBanner />
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/85 px-5 backdrop-blur">
          {can('users_view') && (
            <form onSubmit={(e) => { e.preventDefault(); nav(`/admin/users?q=${encodeURIComponent(q)}`); }} className="relative max-w-sm flex-1">
              <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" placeholder="Search users by name or email" className="h-10 w-full rounded-full border bg-input/60 pl-10 pr-4 text-sm outline-none focus:border-ring focus:ring-4 focus:ring-ring/15" />
            </form>
          )}
          <div className="ml-auto flex items-center gap-2"><Badge tone="ink">{ROLE[me.user.role]}</Badge><span className="hidden text-sm sm:block">{me.user.name}</span><ThemeToggle signedIn /><Button variant="ghost" size="icon" aria-label="Log out" onClick={logout}><LogOut className="size-4" /></Button></div>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b p-2 md:hidden" aria-label="Admin">
          {items.map(([to, label]) => <NavLink key={to} to={`/admin/${to}`} end={to === ''} className={({ isActive }) => cn('shrink-0 rounded-full px-3.5 py-1.5 text-sm', isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>{label}</NavLink>)}
        </nav>
        <main className="mx-auto max-w-7xl p-5 lg:p-8">
          <Routes>
            <Route index element={can('analytics') ? <Overview /> : <Navigate to="/app" />} />
            {can('users_view') && <Route path="users" element={<AdminUsers />} />}
            {can('templates') && <Route path="templates" element={<AdminTemplates />} />}
            {can('phrases') && <Route path="phrases" element={<Phrases />} />}
            {can('analytics') && <Route path="analytics" element={<Analytics />} />}
            {can('flags') && <Route path="flags" element={<Flags />} />}
            {can('audit') && <Route path="audit" element={<Audit />} />}
            {can('settings') && <Route path="settings" element={<AdminSettings />} />}
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
