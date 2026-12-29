import { Usage } from '../api';
import { bytes, date, lim } from '../format';
import { Card, Progress } from '../ui';

export default function Dashboard({ usage }: { usage: Usage }) {
  const { documents: d, storage: s, users: u, plan } = usage;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{usage.company.name}</h1>
          <p className="text-sm text-slate-500">
            Plan vigente: <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-medium text-indigo-700">{plan.name}</span>
          </p>
        </div>
        <p className="text-xs text-slate-500">El contador mensual (UTC) se reinicia el {date(usage.period.resetsAt)}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Card title="Documentos del mes">
          <p className="text-3xl font-semibold">
            {d.used}
            <span className="text-base font-normal text-slate-400"> / {lim(d.limit)}</span>
          </p>
          <p className="mt-1 text-sm text-slate-500">Disponibles: {d.remaining === null ? 'sin límite' : d.remaining}</p>
        </Card>
        <Card title="Almacenamiento">
          <p className="text-3xl font-semibold">{bytes(s.used)}</p>
          <p className="mt-1 text-sm text-slate-500">
            Disponible: {s.remaining === null ? 'sin límite' : bytes(s.remaining)} de {bytes(s.limit)}
          </p>
        </Card>
        <Card title="Usuarios">
          <p className="text-3xl font-semibold">
            {u.used}
            <span className="text-base font-normal text-slate-400"> / {lim(u.limit)}</span>
          </p>
          <p className="mt-1 text-sm text-slate-500">Cupos disponibles: {u.remaining === null ? 'sin límite' : u.remaining}</p>
        </Card>
      </div>
      <Card title="Utilización respecto del plan">
        <div className="space-y-5">
          <Progress r={d} label="Documentos subidos este mes" valueText={`${d.used} de ${lim(d.limit)}`} />
          <Progress r={s} label="Almacenamiento" valueText={`${bytes(s.used)} de ${bytes(s.limit)}`} />
          <Progress r={u} label="Usuarios" valueText={`${u.used} de ${lim(u.limit)}`} />
        </div>
      </Card>
    </div>
  );
}
