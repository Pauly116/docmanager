/** 1 GB = 1024^3 bytes (GiB). El backend trabaja siempre en bytes. */
export function bytes(n: number | null): string {
  if (n === null) return 'Sin límite';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${u[i]}`;
}
export const lim = (n: number | null) => (n === null ? 'Sin límite' : n.toLocaleString('es'));
export const date = (s: string) => new Date(s).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' });
