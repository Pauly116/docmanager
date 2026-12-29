import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, Doc, Me } from '../api';
import { bytes, date } from '../format';
import { Button, Card, Input, Notice } from '../ui';

type Msg = { kind: 'error' | 'success'; text: string } | null;

export default function Documents({ me, onChange }: { me: Me; onChange: () => void }) {
  const [rows, setRows] = useState<Doc[]>([]);
  const [pg, setPg] = useState({ page: 1, pageSize: 10, total: 0, totalPages: 0 });
  const [f, setF] = useState({ search: '', from: '', to: '', order: 'desc' });
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const r = await api.documents({ ...f, page, pageSize: 10 });
      setRows(r.data);
      setPg(r.pagination);
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    }
  }, [f, page]);
  useEffect(() => { void load(); }, [load]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setMsg(null);
    for (const file of Array.from(files)) {
      try {
        await api.upload(file);
        setMsg({ kind: 'success', text: `«${file.name}» se subió correctamente.` });
      } catch (e) {
        setMsg({ kind: 'error', text: `«${file.name}»: ${(e as ApiError).message}` });
      }
    }
    setBusy(false);
    if (input.current) input.current.value = '';
    await load();
    onChange();
  }

  async function remove(d: Doc) {
    try {
      await api.remove(d.id);
      setMsg({ kind: 'success', text: `«${d.originalName}» eliminado.` });
      await load();
      onChange();
    } catch (e) {
      setMsg({ kind: 'error', text: (e as Error).message });
    }
  }
  async function download(d: Doc) {
    try { await api.download(d); } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); }
  }
  const upd = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setPage(1); };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Documentos</h1>
      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); void upload(e.dataTransfer.files); }}
        onClick={() => input.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition ${drag ? 'border-indigo-500 bg-indigo-50' : 'border-slate-300 bg-white hover:border-indigo-400'}`}
      >
        <input ref={input} type="file" multiple className="hidden" onChange={(e) => void upload(e.target.files)} />
        <p className="font-medium">{busy ? 'Subiendo…' : 'Arrastra archivos aquí o haz clic para seleccionarlos'}</p>
        <p className="text-sm text-slate-500">Subiendo como {me.user.name} ({me.user.role === 'admin' ? 'administrador' : 'miembro'})</p>
      </div>
      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      <Card>
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <label className="text-xs text-slate-500">Nombre<br /><Input placeholder="Buscar…" value={f.search} onChange={(e) => upd({ search: e.target.value })} /></label>
          <label className="text-xs text-slate-500">Desde<br /><Input type="date" value={f.from} onChange={(e) => upd({ from: e.target.value })} /></label>
          <label className="text-xs text-slate-500">Hasta<br /><Input type="date" value={f.to} onChange={(e) => upd({ to: e.target.value })} /></label>
          <Button variant="ghost" onClick={() => upd({ order: f.order === 'desc' ? 'asc' : 'desc' })}>
            Fecha {f.order === 'desc' ? '↓ más recientes' : '↑ más antiguos'}
          </Button>
          {(f.search || f.from || f.to) && <Button variant="ghost" onClick={() => upd({ search: '', from: '', to: '' })}>Limpiar</Button>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs uppercase text-slate-500">
              <tr><th className="py-2">Nombre</th><th>Tamaño</th><th>Subido por</th><th>Fecha</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id} className="border-b last:border-0">
                  <td className="py-2 font-medium">{d.originalName}</td>
                  <td>{bytes(d.sizeBytes)}</td>
                  <td>{d.uploadedByName}</td>
                  <td>{date(d.createdAt)}</td>
                  <td className="space-x-2 text-right">
                    <Button variant="ghost" onClick={() => void download(d)}>Descargar</Button>
                    {(me.user.role === 'admin' || d.uploadedById === me.user.id) && (
                      <Button variant="danger" onClick={() => void remove(d)}>Eliminar</Button>
                    )}
                  </td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={5} className="py-8 text-center text-slate-400">No hay documentos.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
          <span>{pg.total} documento(s) · página {pg.totalPages ? pg.page : 0} de {pg.totalPages}</span>
          <span className="space-x-2">
            <Button variant="ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
            <Button variant="ghost" disabled={page >= pg.totalPages} onClick={() => setPage(page + 1)}>Siguiente</Button>
          </span>
        </div>
      </Card>
    </div>
  );
}
