import { useState } from 'react';
import { api, DemoUser, Me } from '../api';
import { Button, Card, Notice } from '../ui';

export default function Demo({ me, users, onSelect }: { me: Me; users: DemoUser[]; onSelect: (id: number) => void }) {
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    setError('');
    setResult(null);
    try { setResult(await api.runConcurrency()); } catch (e) { setError((e as Error).message); }
    setRunning(false);
  }
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Demostración</h1>
      <Notice kind="warn">
        Modo demo: la identificación por <code>X-User-Id</code> es solo una simulación y no es segura para producción.
      </Notice>
      <Card title="Usuario de prueba (X-User-Id)">
        <select className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" value={me.user.id} onChange={(e) => onSelect(Number(e.target.value))}>
          {users.map((u) => (
            <option key={u.id} value={u.id}>#{u.id} · {u.name} — {u.companyName} ({u.role})</option>
          ))}
        </select>
        <dl className="mt-4 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
          <div><dt className="text-slate-500">Usuario</dt><dd className="font-medium">{me.user.name}</dd></div>
          <div><dt className="text-slate-500">Empresa</dt><dd className="font-medium">{me.company.name}</dd></div>
          <div><dt className="text-slate-500">Rol</dt><dd className="font-medium">{me.user.role}</dd></div>
          <div><dt className="text-slate-500">Plan</dt><dd className="font-medium">{me.plan.name}</dd></div>
        </dl>
      </Card>
      <Card title="Prueba de concurrencia (un único cupo, dos subidas simultáneas)">
        <p className="mb-3 text-sm text-slate-600">
          Crea una empresa Básico con 19/20 documentos y lanza dos subidas en paralelo contra MySQL. Debe aceptarse exactamente una.
        </p>
        <Button onClick={() => void run()} disabled={running}>{running ? 'Ejecutando…' : 'Ejecutar prueba'}</Button>
        {error && <div className="mt-3"><Notice kind="error">{error}</Notice></div>}
        {result && (
          <div className="mt-4 space-y-3 text-sm">
            <Notice kind={result.passed ? 'success' : 'error'}>
              {result.passed ? '✔ Correcto' : '✘ Falló'}: {result.expectation}
            </Notice>
            <table className="w-full text-left">
              <thead className="text-xs uppercase text-slate-500"><tr><th>Solicitud</th><th>Resultado</th><th>Detalle</th></tr></thead>
              <tbody>
                {result.results.map((r: any) => (
                  <tr key={r.request} className="border-t">
                    <td className="py-1">{r.request}</td>
                    <td className={r.outcome === 'accepted' ? 'text-emerald-600' : 'text-red-600'}>
                      {r.outcome === 'accepted' ? 'Aceptada (201)' : `Rechazada (${r.status})`}
                    </td>
                    <td>{r.code ?? `documento #${r.documentId}`}{r.message ? ` — ${r.message}` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Documentos en BD: <b>{result.documentsInDb}</b> · Archivos en disco: <b>{result.filesOnDisk}</b> (empresa #{result.companyId})
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
