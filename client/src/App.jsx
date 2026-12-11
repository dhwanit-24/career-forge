import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMe, useConfig } from './api';
import { useTheme } from './store';
import { Button, Logo, Spinner } from './ui';
import { page } from './motion';
import Landing from './pages/Landing';
import { Login, Verify, Forgot, Reset } from './pages/Auth';
import Legal from './pages/Legal';
import Onboarding from './pages/Onboarding';
import Shell, { useLogout } from './app/Shell';
import Dashboard from './app/Dashboard';
import Gallery from './app/Gallery';
import Settings from './app/Settings';
import Downloads from './app/Downloads';
import Tracker from './app/Tracker';
import { CoverList } from './app/Covers';

// heavy areas load only when visited
const Editor = lazy(() => import('./editor/Editor'));
const CoverEditor = lazy(() => import('./app/CoverEditor'));
const AdminShell = lazy(() => import('./admin/AdminShell'));

const Loading = () => <div className="grid h-screen place-items-center"><Spinner className="size-7" /></div>;
const home = (me) => (me.perms.length ? '/admin' : me.user.onboarding?.done ? '/app' : '/onboarding');

// the server answers 503 to everything but sign-in while an admin has maintenance mode on, so show this instead of broken pages
function Maintenance() {
  const logout = useLogout();
  return (
    <div className="grid h-screen place-items-center p-6 text-center">
      <div className="max-w-md">
        <Logo size="lg" className="mb-8 justify-center" />
        <h1 className="text-3xl font-semibold tracking-tight">We will be right back.</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">Career Forge is under maintenance. Your resumes are safe. Please check back soon.</p>
        <Button variant="outline" className="mt-7" onClick={logout}>Log out</Button>
      </div>
    </div>
  );
}

// guests only see the landing page; everything else needs a session
function Private({ staff }) {
  const { data: me, isLoading } = useMe(), { data: cfg } = useConfig();
  const { pathname } = useLocation();
  const theme = useTheme((s) => s.set);
  useEffect(() => { if (me?.user.theme) theme(me.user.theme); }, [me?.user.id]);
  if (isLoading) return <Loading />;
  if (!me) return <Navigate to="/" replace />;
  const isStaff = me.perms.length > 0;
  if (!isStaff && cfg?.maintenance) return <Maintenance />;
  if (staff && !isStaff) return <Navigate to="/app" replace />;
  if (!staff && isStaff && !me.imp) return <Navigate to="/admin" replace />;
  if (!staff && !isStaff && !me.user.onboarding?.done && pathname !== '/onboarding') return <Navigate to="/onboarding" replace />;
  return <Outlet />;
}

function Guest() {
  const { data: me, isLoading } = useMe();
  if (isLoading) return <Loading />;
  return me ? <Navigate to={home(me)} replace /> : <Outlet />;
}

export default function App() {
  const loc = useLocation();
  useConfig(); // warm the cache
  return (
    <Suspense fallback={<Loading />}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={loc.pathname.split('/').slice(0, 2).join('/')} {...page}>
          <Routes location={loc}>
            <Route element={<Guest />}>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/forgot" element={<Forgot />} />
              <Route path="/reset" element={<Reset />} />
              <Route path="/verify" element={<Verify />} />
            </Route>
            <Route path="/terms" element={<Legal kind="terms" />} />
            <Route path="/privacy" element={<Legal kind="privacy" />} />
            <Route element={<Private />}>
              <Route path="/onboarding" element={<Onboarding />} />
              <Route path="/app/resume/:id" element={<Editor />} />
              <Route path="/app/covers/:id" element={<CoverEditor />} />
              <Route path="/app" element={<Shell />}>
                <Route index element={<Dashboard />} />
                <Route path="templates" element={<Gallery />} />
                <Route path="covers" element={<CoverList />} />
                <Route path="tracker" element={<Tracker />} />
                <Route path="downloads" element={<Downloads />} />
                <Route path="settings" element={<Settings />} />
              </Route>
            </Route>
            <Route element={<Private staff />}>
              <Route path="/admin/*" element={<AdminShell />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    </Suspense>
  );
}

function NotFound() {
  return (
    <div className="grid h-screen place-items-center text-center">
      <div>
        <p className="mono text-sm text-muted-foreground">404</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">This page got lost in the forge.</h1>
        <a href="/" className="mt-6 inline-block rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground">Back home</a>
      </div>
    </div>
  );
}
