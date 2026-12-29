import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, ApiError, DemoUser, getUserId, Me, Plan, setUserId, Usage } from './api';
import Dashboard from './pages/Dashboard';
import Demo from './pages/Demo';
import Documents from './pages/Documents';
import Plans from './pages/Plans';
import Users from './pages/Users';
import { Button, Card, Input, Notice } from './ui';

type Tab = 'dashboard' | 'documents' | 'users' | 'plans' | 'demo';
const TABS: [Tab, string][] = [['dashboard', 'Dashboard'], ['documents', 'Documentos'], ['users', 'Usuarios'], ['plans', 'Planes']];
const RES_LABEL = { documents: 'documentos mensuales', storage: 'almacenamiento', users: 'usuarios' };

export default function App() {
  const [demo, setDemo] = useState(false);
  const [demoUsers, setDemoUsers] = useState<DemoUser[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!getUserId()) { setMe(null); setUsage(null); return; }
    try {
      const [m, u] = await Promise.all([api.me(), api.usage()]);
      setMe(m);
      setUsage(u);
    } catch (e) {
      if ((e as ApiError).status === 401) { setUserId(null); setMe(null); setUsage(null); }
    }
  }, []);

  useEffect(() => {
    (async () => {
      const cfg = await api.config().catch(() => ({ demoEnabled: false }));
      setDemo(cfg.demoEnabled);
      if (cfg.demoEnabled) setDemoUsers(await api.demoUsers().catch(() => []));
      await refresh();
      setReady(true);
    })();
  }, [refresh]);

  const select = async (id: number) => { setUserId(id); await refresh(); };
  const logout = () => { setUserId(null); setMe(null); setUsage(null); };

  if (!ready) return <p className="p-8 text-slate-500">Cargando…</p>;
  if (!me || !usage) return <Welcome demo={demo} users={demoUsers} onSelect={select} />;

  const tabs: [Tab, string][] = demo ? [...TABS, ['demo', 'Demostración']] : TABS;
  return (
    <div className="min-h-screen">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <span className="text-lg font-bold text-indigo-600">DocManager</span>
            <nav className="flex flex-wrap gap-1">
              {tabs.map(([k, l]) => (
                <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === k ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}>
                  {l}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-right leading-tight">
              <b>{me.user.name}</b>
              <br />
              <span className="text-xs text-slate-500">{me.company.name} · {me.user.role === 'admin' ? 'Administrador' : 'Miembro'}</span>
            </span>
            <Button variant="ghost" onClick={logout}>Salir</Button>
          </div>
        </div>
      </header>
      {usage.exceeded && (
        <div role="alert" className="bg-red-600 px-4 py-3 text-center text-sm font-medium text-white">
          ⚠ Tu empresa excede los límites del plan {usage.plan.name} en: {usage.exceededResources.map((r) => RES_LABEL[r]).join(', ')}.
          Se bloquean las nuevas operaciones que incrementen esos recursos; puedes consultar y descargar tus documentos y eliminarlos para volver al límite.
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === 'dashboard' && <Dashboard usage={usage} />}
        {tab === 'documents' && <Documents me={me} onChange={refresh} />}
        {tab === 'users' && <Users me={me} onChange={refresh} />}
        {tab === 'plans' && <Plans me={me} usage={usage} onChange={refresh} />}
        {tab === 'demo' && demo && <Demo me={me} users={demoUsers} onSelect={select} />}
      </main>
    </div>
  );
}

function Welcome({ demo, users, onSelect }: { demo: boolean; users: DemoUser[]; onSelect: (id: number) => void }) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [f, setF] = useState({ companyName: '', planCode: 'basic', name: '', email: '' });
  const [err, setErr] = useState('');
  useEffect(() => { void api.plans().then(setPlans); }, []);

  async function create(e: FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      const r = await api.createCompany({ companyName: f.companyName, planCode: f.planCode, admin: { name: f.name, email: f.email } });
      onSelect(r.admin.id);
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <h1 className="text-3xl font-bold text-indigo-600">DocManager</h1>
      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Crear empresa">
          <form onSubmit={create} className="space-y-3">
            <Input required className="w-full" placeholder="Nombre de la empresa" value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} />
            <select className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" value={f.planCode} onChange={(e) => setF({ ...f, planCode: e.target.value })}>
              {plans.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
            </select>
            <Input required className="w-full" placeholder="Nombre del administrador" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <Input required type="email" className="w-full" placeholder="Email del administrador" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            {err && <Notice kind="error">{err}</Notice>}
            <Button type="submit">Crear y entrar</Button>
          </form>
        </Card>
        {demo && (
          <Card title="Entrar como usuario de prueba">
            <ul className="space-y-1">
              {users.map((u) => (
                <li key={u.id}>
                  <button onClick={() => onSelect(u.id)} className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-50">
                    <b>{u.name}</b> <span className="text-slate-500">· {u.companyName} · {u.planName} · {u.role}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  );
}
