import { useState } from 'react';
import { data } from '../services/postgrest';
import { tax } from '../services/api';
import { Page, Card, Field, money } from '../components/ui';
import { useAuth } from '../auth';
import type { PropertyFull } from '../types';

export default function Assessment() {
  const { can } = useAuth();
  const [id, setId] = useState('P-001');
  const [year, setYear] = useState('2026-2027');
  const [p, setP] = useState<PropertyFull | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const editor = can('assessor', 'admin');

  async function load() {
    setMsg(null);
    const row = await data.getPropertyFull(id.trim());
    setP(row ?? null);
    if (!row) setMsg('Property not found');
  }

  async function reassess() {
    if (!p) return;
    setMsg(null);
    try {
      const r = await tax.assess(p.property_id, year);
      setMsg(`Assessment saved — tax ${money(r.tax_amount)} for ${year}`);
      load();
    } catch {
      setMsg('Assessment failed (need assessor/admin role)');
    }
  }

  return (
    <Page title="Assessment & Valuation">
      <Card>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          <div>
            <div style={{ fontSize: 12, color: '#666' }}>Property ID</div>
            <input value={id} onChange={(e) => setId(e.target.value)}
              style={{ padding: 8, border: '1px solid #ccc', borderRadius: 6 }} />
          </div>
          <div>
            <div style={{ fontSize: 12, color: '#666' }}>Financial year</div>
            <input value={year} onChange={(e) => setYear(e.target.value)}
              style={{ padding: 8, border: '1px solid #ccc', borderRadius: 6, width: 120 }} />
          </div>
          <button onClick={load}
            style={{ padding: '8px 14px', border: 'none', borderRadius: 6, background: '#334155',
                     color: '#fff', cursor: 'pointer' }}>Load</button>
        </div>
      </Card>

      {p && (
        <Card title={`${p.property_id} — computed factors`}>
          <Field k="Usage" v={p.usage_type} />
          <Field k="Built-up area" v={p.built_up_area ? `${p.built_up_area} m²` : '—'} />
          <Field k="Zone rate factor" v={p.rate_factor} />
          <Field k="Current assessed tax" v={money(p.tax_amount)} />
          <Field k="Status" v={p.status} />
          <p style={{ fontSize: 12, color: '#666', marginTop: 10 }}>
            Formula: built-up area × base rate × usage factor × zone rate factor (computed server-side).
          </p>
          {editor
            ? <button onClick={reassess}
                style={{ marginTop: 8, padding: '9px 16px', border: 'none', borderRadius: 6,
                         background: '#2563eb', color: '#fff', fontWeight: 600, cursor: 'pointer' }}>
                Recalculate & save assessment
              </button>
            : <div style={{ fontSize: 13, color: '#999' }}>Read-only role — cannot reassess.</div>}
          {msg && <div style={{ marginTop: 10, fontSize: 13 }}>{msg}</div>}
        </Card>
      )}
      {!p && msg && <Card><span style={{ color: '#c0392b' }}>{msg}</span></Card>}
    </Page>
  );
}
