import { ReactNode } from 'react';

export const money = (n?: number | null) =>
  n == null ? '—' : new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(n));

export function Page({ title, actions, children }:
  { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div style={{ padding: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <h1 style={{ fontSize: 22, margin: 0 }}>{title}</h1>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div style={{ background: '#fff', borderRadius: 10, padding: 18, marginBottom: 16,
                  boxShadow: '0 1px 3px rgba(0,0,0,.06)' }}>
      {title && <h3 style={{ margin: '0 0 12px', fontSize: 15 }}>{title}</h3>}
      {children}
    </div>
  );
}

export function Field({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0',
                  fontSize: 14, borderBottom: '1px solid #f2f2f2' }}>
      <span style={{ color: '#777' }}>{k}</span>
      <span style={{ fontWeight: 500, textAlign: 'right' }}>{v ?? '—'}</span>
    </div>
  );
}

export function Badge({ status }: { status?: string }) {
  const c = status === 'paid' ? '#16a34a' : status === 'partial' ? '#d97706'
    : status === 'unpaid' ? '#c0392b' : '#64748b';
  return <span style={{ color: '#fff', background: c, borderRadius: 4, padding: '1px 8px', fontSize: 12 }}>
    {status ?? 'n/a'}</span>;
}

export const th: React.CSSProperties = { textAlign: 'left', padding: '8px 10px', fontSize: 12,
  color: '#666', textTransform: 'uppercase', borderBottom: '2px solid #eee' };
export const td: React.CSSProperties = { padding: '8px 10px', fontSize: 14, borderBottom: '1px solid #f2f2f2' };
