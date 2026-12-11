import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Download, Eye, FileText, KanbanSquare, LayoutTemplate, LogOut, Mail, Settings } from 'lucide-react';
import { api, useConfig, useMe } from '../api';
import { Logo, ThemeToggle, Button, cn } from '../ui';
import { ask } from '../store';

const NAV = [
  ['/app', 'Resumes', FileText, true], ['/app/templates', 'Templates', LayoutTemplate], ['/app/covers', 'Cover letters', Mail, false, 'cover_letters'],
  ['/app/tracker', 'Job tracker', KanbanSquare, false, 'tracker'], ['/app/downloads', 'Downloads', Download], ['/app/settings', 'Settings', Settings],
];

export function useLogout() {
  const nav = useNavigate(), qc = useQueryClient();
  return async () => {
    if (!(await ask({ title: 'Log out?', body: 'You will need to sign in again to keep working. Your resumes are already saved.', label: 'Log out' }))) return;
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    qc.clear(); nav('/');
  };
}

export function ImpBanner() {
  const { data: me } = useMe(), qc = useQueryClient(), nav = useNavigate();
  if (!me?.imp) return null;
  const exit = async () => { await api('/auth/end-impersonation', { method: 'POST' }); await qc.invalidateQueries(); nav('/admin/users'); };
  return (
    <div className="flex items-center justify-center gap-3 bg-amber-400 px-4 py-2 text-sm font-medium text-black">
      <Eye className="size-4" /> Viewing as {me.user.name} · read-only · expires in 15 minutes
      <button onClick={exit} className="rounded-full bg-black px-3 py-0.5 text-xs text-white">Exit</button>
    </div>
  );
}

export default function Shell() {
  const { data: me } = useMe(), { data: cfg } = useConfig(), logout = useLogout();
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 z-30 flex flex-col border-b bg-sidebar lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between px-4 py-3 lg:px-5 lg:py-5"><Logo /><div className="lg:hidden"><ThemeToggle signedIn /></div></div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:pb-0" aria-label="Main">
          {NAV.filter(([, , , , flag]) => !flag || cfg?.flags[flag] !== false).map(([to, label, Icon, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cn('relative flex shrink-0 items-center gap-2.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors', isActive ? 'text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {({ isActive }) => (<>{isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-primary" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}<Icon className="relative size-4" /><span className="relative">{label}</span></>)}
            </NavLink>
          ))}
        </nav>
        <div className="hidden items-center gap-2 border-t p-3 lg:flex">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{me?.user.name?.[0]}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{me?.user.name}</p><p className="truncate text-xs text-muted-foreground">{me?.user.email}</p></div>
          <ThemeToggle signedIn /><Button variant="ghost" size="icon" aria-label="Log out" onClick={logout}><LogOut className="size-4" /></Button>
        </div>
      </aside>
      <div className="min-w-0">
        <ImpBanner />
        {cfg?.banner && <div className="bg-primary px-4 py-2 text-center text-sm text-primary-foreground">{cfg.banner}</div>}
        <main className="mx-auto max-w-6xl p-5 lg:p-9"><Outlet /></main>
        <button onClick={logout} className="mx-auto mb-8 block text-sm text-muted-foreground underline lg:hidden">Log out</button>
      </div>
    </div>
  );
}
