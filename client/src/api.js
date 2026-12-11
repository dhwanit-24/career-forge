import { useQuery } from '@tanstack/react-query';

export class ApiError extends Error {
  constructor(message, fields, status) {
    super(message);
    this.fields = fields;
    this.status = status;
  }
}

let refreshing;
// one fetch wrapper for the whole app: JSON envelope in, data out, silent token refresh on 401
export async function api(path, { method = 'GET', body, form, keepalive } = {}) {
  const go = () =>
    fetch(`/api/v1${path}`, {
      method, credentials: 'include', keepalive,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: form ?? (body ? JSON.stringify(body) : undefined),
    });
  let res = await go();
  if (res.status === 401 && !/^\/auth\/(login|refresh)/.test(path)) {
    refreshing ||= fetch('/api/v1/auth/refresh', { method: 'POST', credentials: 'include' }).finally(() => (refreshing = null));
    if ((await refreshing).ok) res = await go();
  }
  const json = (res.headers.get('content-type') || '').includes('json') ? await res.json() : null;
  if (!res.ok) throw new ApiError(json?.error?.message || 'Something went wrong', json?.error?.fields, res.status);
  return json ? json.data : null;
}

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: () => api('/auth/me'), retry: false, staleTime: 60e3 });
export const useConfig = () => useQuery({ queryKey: ['config'], queryFn: () => api('/public/config'), staleTime: 30e3 });
export const useTemplates = () => useQuery({ queryKey: ['templates'], queryFn: () => api('/templates'), staleTime: 60e3 });
