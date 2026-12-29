import { useEffect, useState } from 'react';
import { api, Me, Plan, Usage } from '../api';
import { bytes, lim } from '../format';
import { Button, Card, Notice } from '../ui';

function overages(plan: Plan, u: Usage) {
  const o: string[] = [];
  if (plan.monthlyDocumentLimit !== null && u.documents.used > plan.monthlyDocumentLimit) o.push(`documentos del mes (${u.documents.used} > ${plan.monthlyDocumentLimit})`);
  if (plan.storageLimitBytes !== null && u.storage.used > plan.storageLimitBytes) o.push(`almacenamiento (${bytes(u.storage.used)} > ${bytes(plan.storageLimitBytes)})`);
  if (plan.userLimit !== null && u.users.used > plan.userLimit) o.push(`usuarios (${u.users.used} > ${plan.userLimit})`);
  return o;
}

export default function Plans({ me, usage, onChange }: { me: Me; usage: Usage; onChange: () => void }) {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [pending, setPending] = useState<Plan | null>(null);
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  useEffect(() => { void api.plans().then(setPlans); }, []);
  const isAdmin = me.user.role === 'admin';

  async function change(p: Plan) {
    try {
      await api.changePlan(p.code);
      setMsg({ kind: 'success', text: `Plan cambiado a ${p.name}.` });
      setPending(null);
      onChange();
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Planes</h1>
      {!isAdmin && <Notice kind="warn">Solo un administrador puede cambiar el plan.</Notice>}
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => {
          const current = p.code === me.plan.code;
          const over = overages(p, usage);
          return (
            <Card key={p.id} className={current ? 'ring-2 ring-indigo-500' : ''}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">{p.name}</h3>
                {current && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">Plan vigente</span>}
              </div>
              <ul className="my-4 space-y-1 text-sm text-slate-600">
                <li>📄 {lim(p.monthlyDocumentLimit)} documentos / mes</li>
                <li>💾 {bytes(p.storageLimitBytes)} de almacenamiento</li>
                <li>👥 {lim(p.userLimit)} usuarios</li>
              </ul>
              {!current && over.length > 0 && (
                <div className="mb-3">
                  <Notice kind="warn">
                    Tu uso actual excede este plan en: {over.join('; ')}. Se conservará todo, pero se bloquearán nuevas subidas/altas hasta volver dentro del límite.
                  </Notice>
                </div>
              )}
              {!current &&
                (pending?.id === p.id ? (
                  <div className="space-x-2">
                    <Button onClick={() => void change(p)}>Confirmar cambio</Button>
                    <Button variant="ghost" onClick={() => setPending(null)}>Cancelar</Button>
                  </div>
                ) : (
                  <Button disabled={!isAdmin} onClick={() => setPending(p)}>
                    {over.length ? 'Cambiar (downgrade)' : 'Cambiar a este plan'}
                  </Button>
                ))}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
