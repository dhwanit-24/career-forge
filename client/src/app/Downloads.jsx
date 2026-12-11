import { useQuery } from '@tanstack/react-query';
import { Download as Dl } from 'lucide-react';
import { api } from '../api';
import { Badge, Empty, Skeleton, ago, bytes } from '../ui';
import { PageHead } from './bits';

const TONE = { done: 'ok', failed: 'bad', working: 'warn', queued: 'warn' };

export default function Downloads() {
  const { data, isLoading } = useQuery({ queryKey: ['exports'], queryFn: () => api('/exports'), refetchInterval: (q) => (q.state.data?.some((j) => ['queued', 'working'].includes(j.status)) ? 1500 : false) });
  return (
    <>
      <PageHead title="Downloads" sub="Files are kept for 24 hours, then removed. Export again any time." />
      {isLoading ? <Skeleton className="h-64" /> : !data.length ? <Empty icon={Dl} title="Nothing downloaded yet">Open a resume and press Download.</Empty> : (
        <div className="overflow-hidden rounded-2xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground"><tr><th className="px-4 py-3">File</th><th className="px-4 py-3">Format</th><th className="hidden px-4 py-3 sm:table-cell">Size</th><th className="hidden px-4 py-3 md:table-cell">Created</th><th className="px-4 py-3 text-right">Status</th></tr></thead>
            <tbody className="divide-y">
              {data.map((j) => (
                <tr key={j.id} className="hover:bg-muted/30">
                  <td className="max-w-[14rem] truncate px-4 py-3 font-medium">{j.name || 'Preparing…'}</td>
                  <td className="mono px-4 py-3 uppercase">{j.format}</td>
                  <td className="hidden px-4 py-3 text-muted-foreground sm:table-cell">{j.size ? bytes(j.size) : '—'}</td>
                  <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">{ago(j.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    {j.available ? <a href={`/api/v1/exports/${j.id}/download`} download className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-medium text-primary-foreground"><Dl className="size-3" /> Download</a>
                      : <Badge tone={TONE[j.status]} title={j.error}>{j.status === 'done' ? 'expired' : j.status}</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
