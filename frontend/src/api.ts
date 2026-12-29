export interface Plan { id: number; code: string; name: string; monthlyDocumentLimit: number | null; storageLimitBytes: number | null; userLimit: number | null }
export interface Resource { used: number; limit: number | null; remaining: number | null; percent: number | null; reached: boolean; exceeded: boolean }
export interface Usage {
  company: { id: number; name: string };
  plan: Plan;
  period: { start: string; resetsAt: string; timezone: string };
  documents: Resource;
  storage: Resource;
  users: Resource;
  exceeded: boolean;
  exceededResources: ('documents' | 'storage' | 'users')[];
}
export interface Me {
  user: { id: number; name: string; email: string; role: 'admin' | 'member'; companyId: number; companyName: string };
  plan: Plan;
  company: { id: number; name: string };
}
export interface Doc { id: number; originalName: string; sizeBytes: number; mimeType: string; createdAt: string; uploadedById: number; uploadedByName: string }
export interface UserRow { id: number; name: string; email: string; role: 'admin' | 'member'; createdAt: string }
export interface DemoUser { id: number; name: string; email: string; role: 'admin' | 'member'; companyId: number; companyName: string; planName: string }

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

let currentUserId: number | null = Number(localStorage.getItem('userId')) || null;
export const setUserId = (id: number | null) => {
  currentUserId = id;
  if (id) localStorage.setItem('userId', String(id));
  else localStorage.removeItem('userId');
};
export const getUserId = () => currentUserId;

async function raw(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (currentUserId) headers.set('X-User-Id', String(currentUserId));
  const res = await fetch(`/api${path}`, { ...init, headers });
  if (!res.ok) {
    let body: any = null;
    try { body = await res.json(); } catch { /* sin cuerpo */ }
    throw new ApiError(res.status, body?.error?.code ?? 'HTTP_ERROR', body?.error?.message ?? `Error HTTP ${res.status}`, body?.error?.details);
  }
  return res;
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  return (await raw(path, init)).json();
}
const send = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const api = {
  config: () => json<{ demoEnabled: boolean }>('/config'),
  plans: () => json<{ data: Plan[] }>('/plans').then((r) => r.data),
  demoUsers: () => json<{ data: DemoUser[] }>('/demo/users').then((r) => r.data),
  runConcurrency: () => json<any>('/demo/concurrency-test', { method: 'POST' }),
  createCompany: (b: { companyName: string; planCode: string; admin: { name: string; email: string } }) =>
    json<{ company: { id: number }; admin: { id: number } }>('/companies', send('POST', b)),
  me: () => json<Me>('/me'),
  usage: () => json<Usage>('/usage'),
  changePlan: (planCode: string) => json<Usage>('/companies/me/plan', send('PATCH', { planCode })),
  users: () => json<{ data: UserRow[]; users: Resource }>('/users'),
  addUser: (b: { name: string; email: string; role: string }) => json<UserRow>('/users', send('POST', b)),
  documents: (p: Record<string, string | number>) => {
    const qs = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [k, String(v)]));
    return json<{ data: Doc[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }>(`/documents?${qs}`);
  },
  upload: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return json<Doc>('/documents', { method: 'POST', body: fd });
  },
  remove: (id: number) => raw(`/documents/${id}`, { method: 'DELETE' }),
  download: async (d: Doc) => {
    const res = await raw(`/documents/${d.id}/download`);
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = d.originalName;
    a.click();
    URL.revokeObjectURL(url);
  },
};
