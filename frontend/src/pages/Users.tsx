import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, Me, Resource, UserRow } from '../api';
import { date, lim } from '../format';
import { Button, Card, Input, Notice } from '../ui';

export default function Users({ me, onChange }: { me: Me; onChange: () => void }) {
  const [rows, setRows] = useState<UserRow[]>([]);
  const [slots, setSlots] = useState<Resource | null>(null);
  const [form, setForm] = useState({ name: '', email: '', role: 'member' });
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const isAdmin = me.user.role === 'admin';

  const load = useCallback(async () => {
    const r = await api.users();
    setRows(r.data);
    setSlots(r.users);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    try {
      await api.addUser(form);
      setMsg({ kind: 'success', text: `Usuario ${form.name} agregado.` });
      setForm({ name: '', email: '', role: 'member' });
      await load();
      onChange();
    } catch (err) {
      setMsg({ kind: 'error', text: (err as Error).message });
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Usuarios</h1>
      {slots && (
        <p className="text-sm text-slate-600">
          {slots.used} de {lim(slots.limit)} usuarios · cupos disponibles: <b>{slots.remaining === null ? 'sin límite' : slots.remaining}</b>
        </p>
      )}
      {isAdmin ? (
        <Card title="Agregar usuario">
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
            <Input required placeholder="Nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <select className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="member">Miembro</option>
              <option value="admin">Administrador</option>
            </select>
            <Button type="submit" disabled={slots?.reached}>Agregar</Button>
          </form>
          {slots?.reached && <p className="mt-2 text-sm text-red-600">No hay cupos de usuario disponibles en el plan actual.</p>}
        </Card>
      ) : (
        <Notice kind="warn">Solo los administradores pueden agregar usuarios.</Notice>
      )}
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      <Card>
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs uppercase text-slate-500">
            <tr><th className="py-2">Nombre</th><th>Email</th><th>Rol</th><th>Alta</th></tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id} className="border-b last:border-0">
                <td className="py-2 font-medium">{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${u.role === 'admin' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                    {u.role === 'admin' ? 'Administrador' : 'Miembro'}
                  </span>
                </td>
                <td>{date(u.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
