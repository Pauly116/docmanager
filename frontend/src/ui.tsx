import { ReactNode } from 'react';
import { Resource } from './api';

export const Card = ({ title, children, className = '' }: { title?: string; children: ReactNode; className?: string }) => (
  <section className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
    {title && <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>}
    {children}
  </section>
);

export const Button = ({
  variant = 'primary',
  className = '',
  ...p
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' }) => (
  <button
    {...p}
    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
      variant === 'primary'
        ? 'bg-indigo-600 text-white hover:bg-indigo-700'
        : variant === 'danger'
          ? 'bg-red-50 text-red-700 hover:bg-red-100'
          : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
    } ${className}`}
  />
);

export const Input = (p: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input
    {...p}
    className={`rounded-lg border border-slate-300 px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 ${p.className ?? ''}`}
  />
);

export function Notice({ kind, children }: { kind: 'error' | 'success' | 'warn'; children: ReactNode }) {
  const c =
    kind === 'error'
      ? 'border-red-200 bg-red-50 text-red-800'
      : kind === 'success'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : 'border-amber-200 bg-amber-50 text-amber-800';
  return (
    <div role="alert" className={`rounded-lg border px-3 py-2 text-sm ${c}`}>
      {children}
    </div>
  );
}

export function Progress({ r, label, valueText }: { r: Resource; label: string; valueText: string }) {
  const color = r.exceeded ? 'bg-red-600' : r.reached ? 'bg-red-500' : (r.percent ?? 0) >= 80 ? 'bg-amber-500' : 'bg-indigo-600';
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-slate-500">{valueText}</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: r.limit === null ? '4%' : `${Math.max(r.percent ?? 0, r.used > 0 ? 2 : 0)}%` }} />
      </div>
      {r.exceeded ? (
        <p className="mt-1 text-xs font-medium text-red-600">Excedido: no se permiten nuevos incrementos.</p>
      ) : r.reached ? (
        <p className="mt-1 text-xs font-medium text-red-600">Límite alcanzado.</p>
      ) : (
        (r.percent ?? 0) >= 80 && <p className="mt-1 text-xs font-medium text-amber-600">Cerca del límite ({r.percent}%).</p>
      )}
    </div>
  );
}
