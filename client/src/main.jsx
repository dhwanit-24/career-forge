import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import App from './App';
import { ConfirmHost, Toaster } from './ui';
import './index.css';

// dev-only Point tool (Alt+P: click anything, leave a note in FEEDBACK.md); gitignored, so the glob finds nothing in a fresh clone
if (import.meta.env.DEV) Object.values(import.meta.glob('./Pointer.jsx')).forEach((load) => load());

const qc = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <App />
        </BrowserRouter>
        <Toaster />
        <ConfirmHost />
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>,
);
