import { useEffect, useState } from 'react';
import { data } from '../services/postgrest';
import { tax } from '../services/api';
import { Page, Card, Badge, money, th, td } from '../components/ui';
import { useAuth } from '../auth';
import type { BillingRow } from '../types';

export default function Billing() {
  const { can } = useAuth();
  const [rows, setRows] = useState<BillingRow[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [pay, setPay] = useState<{ id: number; amount: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const editor = can('assessor', 'admin');

  const load = () => data.billing().then(setRows).catch(() => setErr('Could not load billing'));
  useEffect(() => { load(); }, []);

  async function submitPayment() {
    if (!pay) return;
    setMsg(null);
    try {
      await tax.pay(pay.id, Number(pay.amount));
      setMsg(`Payment of ${money(Number(pay.amount))} recorded`);
      setPay(null);
      load();
    } catch {
      setMsg('Payment failed (need assessor/admin role)');
    }
  }

  return (
    <Page title="Billing & Payments">
      {err && <Card><span style={{ color: '#c0392b' }}>{err}</span></Card>}
      <Card>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={th}>Property</th><th style={th}>Year</th><th style={th}>Tax</th>
              <th style={th}>Arrears</th><th style={th}>Penalty</th><th style={th}>Paid</th>
              <th style={th}>Net due</th><th style={th}>Status</th>{editor && <th style={th}></th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.assessment_id}>
                <td style={td}>{r.property_id}</td>
                <td style={td}>{r.financial_year}</td>
                <td style={td}>{money(r.tax_amount)}</td>
                <td style={td}>{money(r.arrears)}</td>
                <td style={td}>{money(r.penalty)}</td>
                <td style={td}>{money(r.paid_amount)}</td>
                <td style={{ ...td, fontWeight: 700, color: r.net_due > 0 ? '#c0392b' : '#16a34a' }}>
                  {money(r.net_due)}</td>
                <td style={td}><Badge status={r.status} /></td>
                {editor && <td style={td}>
                  <button onClick={() => setPay({ id: r.assessment_id, amount: String(Math.max(0, r.net_due)) })}
                    style={{ padding: '4px 10px', border: '1px solid #2563eb', borderRadius: 5,
                             background: '#fff', color: '#2563eb', cursor: 'pointer', fontSize: 12 }}>
                    Pay</button>
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && !err && <div style={{ color: '#999', padding: 10 }}>No billing rows.</div>}
      </Card>

      {pay && (
        <Card title={`Record payment — assessment #${pay.id}`}>
          <input type="number" value={pay.amount}
            onChange={(e) => setPay({ ...pay, amount: e.target.value })}
            style={{ padding: 8, border: '1px solid #ccc', borderRadius: 6, width: 160, marginRight: 8 }} />
          <button onClick={submitPayment}
            style={{ padding: '8px 14px', border: 'none', borderRadius: 6, background: '#2563eb',
                     color: '#fff', fontWeight: 600, cursor: 'pointer' }}>Save payment</button>
          <button onClick={() => setPay(null)}
            style={{ padding: '8px 14px', marginLeft: 6, border: '1px solid #ccc', borderRadius: 6,
                     background: '#fff', cursor: 'pointer' }}>Cancel</button>
        </Card>
      )}
      {msg && <Card><span style={{ fontSize: 13 }}>{msg}</span></Card>}
    </Page>
  );
}
