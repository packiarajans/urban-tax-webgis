import { useEffect, useMemo, useState } from 'react';
import { data } from '../services/postgrest';
import { Page, Card, money, th, td } from '../components/ui';
import { Btn, T } from '../components/forms';
import type { DefaulterFull } from '../types';

// Configurable issuing authority shown on the notice header.
const AUTHORITY = 'MUNICIPAL CORPORATION — PROPERTY TAX DEPARTMENT';
const inr = (v: any) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(Number(v) || 0);
const esc = (s: any) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default function Reminders() {
  const [rows, setRows] = useState<DefaulterFull[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [ward, setWard] = useState('');
  const [qOwner, setQOwner] = useState('');
  const [minDue, setMinDue] = useState('');
  const [sel, setSel] = useState<Set<number>>(new Set());

  useEffect(() => {
    data.defaultersFull().then(setRows).catch(() => setErr('Could not load defaulters'));
  }, []);

  const wards = useMemo(() => {
    const m = new Map<number, string>();
    rows.forEach(r => { if (r.ward_id != null) m.set(r.ward_id, r.ward_name ?? String(r.ward_id)); });
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [rows]);

  const filtered = useMemo(() => {
    const s = qOwner.trim().toLowerCase();
    const min = Number(minDue) || 0;
    return rows.filter(r =>
      (ward === '' || String(r.ward_id) === ward) &&
      (s === '' || (r.owner_name ?? '').toLowerCase().includes(s) || r.property_id.toLowerCase().includes(s)) &&
      Number(r.net_due) >= min);
  }, [rows, ward, qOwner, minDue]);

  // rows to act on: selected ∩ filtered, else all filtered
  const chosen = useMemo(() => {
    const inSel = filtered.filter(r => sel.has(r.assessment_id));
    return inSel.length ? inSel : filtered;
  }, [filtered, sel]);

  const totalDue = chosen.reduce((s, r) => s + (Number(r.net_due) || 0), 0);

  const toggle = (id: number) => setSel(s => {
    const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n;
  });
  const allShownSelected = filtered.length > 0 && filtered.every(r => sel.has(r.assessment_id));
  const toggleAll = () => setSel(() => allShownSelected ? new Set() : new Set(filtered.map(r => r.assessment_id)));

  function downloadCsv() {
    const cols = ['property_id', 'upic', 'owner_name', 'contact_phone', 'contact_email',
      'ward_name', 'financial_year', 'tax_amount', 'arrears', 'penalty', 'paid_amount', 'net_due'];
    const head = cols.join(',');
    const body = chosen.map(r => cols.map(c => {
      const v = (r as any)[c] ?? '';
      const s = String(v).replace(/"/g, '""');
      return /[",\n]/.test(s) ? `"${s}"` : s;
    }).join(',')).join('\n');
    const blob = new Blob([head + '\n' + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `defaulters_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMsg(`Downloaded ${chosen.length} row(s) as CSV.`);
  }

  function printNotices() {
    if (chosen.length === 0) { setMsg('Nothing to print — adjust the filters.'); return; }
    const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
    const notices = chosen.map(r => `
      <section class="notice">
        <div class="hd">
          <div class="org">${esc(AUTHORITY)}</div>
          <div class="sub">Demand Notice for Property Tax</div>
        </div>
        <div class="meta">
          <div><b>Notice No.:</b> ${esc(r.property_id)}/${esc(r.financial_year)}</div>
          <div><b>Date:</b> ${esc(today)}</div>
        </div>
        <p>To,<br><b>${esc(r.owner_name ?? 'The Owner')}</b>${r.contact_phone ? `<br>Ph: ${esc(r.contact_phone)}` : ''}${r.contact_email ? `<br>${esc(r.contact_email)}` : ''}</p>
        <p>Sir/Madam,</p>
        <p>As per the assessment records of this Corporation, the following property tax dues are
        <b>outstanding</b> against your property for the financial year <b>${esc(r.financial_year)}</b>.
        You are requested to remit the amount at the earliest to avoid further penalty.</p>
        <table class="tbl">
          <tr><td>Property ID</td><td>${esc(r.property_id)}${r.upic ? ` (UPIC ${esc(r.upic)})` : ''}</td></tr>
          <tr><td>Address</td><td>${esc(r.address ?? '—')}</td></tr>
          <tr><td>Ward</td><td>${esc(r.ward_name ?? r.ward_id ?? '—')}</td></tr>
          <tr><td>Assessed tax</td><td>₹ ${inr(r.tax_amount)}</td></tr>
          <tr><td>Arrears</td><td>₹ ${inr(r.arrears)}</td></tr>
          <tr><td>Penalty</td><td>₹ ${inr(r.penalty)}</td></tr>
          <tr><td>Paid</td><td>₹ ${inr(r.paid_amount)}</td></tr>
          <tr class="due"><td>Net amount due</td><td>₹ ${inr(r.net_due)}</td></tr>
        </table>
        <p>Payment may be made at the Corporation office or through the online property-tax portal
        quoting the Property ID above.</p>
        <div class="sign"><div>Assessor / Revenue Officer<br>${esc(AUTHORITY)}</div></div>
        <div class="foot">System-generated draft notice — verify against official records before issue.</div>
      </section>`).join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Demand Notices</title>
      <style>
        *{box-sizing:border-box} body{font-family:Georgia,'Times New Roman',serif;color:#1a1a1a;margin:0}
        .notice{width:190mm;min-height:270mm;padding:22mm 20mm;margin:0 auto;page-break-after:always}
        .hd{text-align:center;border-bottom:3px double #0f2a4a;padding-bottom:8px;margin-bottom:16px}
        .org{font-size:18px;font-weight:bold;letter-spacing:.5px;color:#0f2a4a}
        .sub{font-size:13px;margin-top:4px;text-transform:uppercase;letter-spacing:2px}
        .meta{display:flex;justify-content:space-between;font-size:13px;margin-bottom:14px}
        p{font-size:14px;line-height:1.55}
        .tbl{width:100%;border-collapse:collapse;margin:14px 0;font-size:14px}
        .tbl td{border:1px solid #999;padding:7px 10px}
        .tbl td:first-child{width:45%;color:#444}
        .tbl .due td{font-weight:bold;background:#f3f4f6;font-size:15px}
        .sign{margin-top:48px;text-align:right;font-size:13px}
        .foot{margin-top:26px;border-top:1px solid #ccc;padding-top:8px;font-size:11px;color:#666;font-style:italic}
        @media print{.notice{margin:0}}
      </style></head><body onload="window.print()">${notices}</body></html>`;

    const w = window.open('', '_blank');
    if (!w) { setMsg('Pop-up blocked — allow pop-ups for this site to print notices.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
    setMsg(`Opened ${chosen.length} notice(s) for printing (use “Save as PDF” to keep a copy).`);
  }

  return (
    <Page title="Reminders — Defaulters"
      actions={<div style={{ display: 'flex', gap: 8 }}>
        <Btn kind="ghost" onClick={downloadCsv}>Download CSV</Btn>
        <Btn kind="primary" onClick={printNotices}>Print notices</Btn>
      </div>}>

      {err && <Card><span style={{ color: T.danger }}>{err}</span></Card>}

      <Card>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
          <div>
            <div style={lbl}>Ward</div>
            <select value={ward} onChange={e => setWard(e.target.value)} style={inp}>
              <option value="">All wards</option>
              {wards.map(([id, name]) => <option key={id} value={id}>{id} — {name}</option>)}
            </select>
          </div>
          <div>
            <div style={lbl}>Owner / Property</div>
            <input value={qOwner} onChange={e => setQOwner(e.target.value)} placeholder="Search…" style={inp} />
          </div>
          <div>
            <div style={lbl}>Min. due (₹)</div>
            <input type="number" value={minDue} onChange={e => setMinDue(e.target.value)} style={{ ...inp, width: 120 }} />
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right', fontSize: 13, color: T.sub }}>
            <div><b style={{ color: T.ink }}>{chosen.length}</b> notice(s){sel.size ? ' (selected)' : ' (all shown)'}</div>
            <div>Total due: <b style={{ color: T.danger }}>{money(totalDue)}</b></div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: T.sub, marginBottom: 10 }}>
          Notices print locally (Save-as-PDF to keep them). Automated email/SMS sending needs an external
          SMTP/SMS service — not wired yet.
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={{ ...th, width: 28 }}>
                <input type="checkbox" checked={allShownSelected} onChange={toggleAll} title="Select all shown" />
              </th>
              <th style={th}>Property</th><th style={th}>Owner</th><th style={th}>Contact</th>
              <th style={th}>Ward</th><th style={th}>Year</th><th style={th}>Net due</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(r => (
              <tr key={r.assessment_id}>
                <td style={td}><input type="checkbox" checked={sel.has(r.assessment_id)} onChange={() => toggle(r.assessment_id)} /></td>
                <td style={td}>{r.property_id}</td>
                <td style={td}>{r.owner_name ?? '—'}</td>
                <td style={td}>{r.contact_phone ?? r.contact_email ?? <span style={{ color: T.warn }}>no contact</span>}</td>
                <td style={td}>{r.ward_name ?? r.ward_id ?? '—'}</td>
                <td style={td}>{r.financial_year}</td>
                <td style={{ ...td, fontWeight: 700, color: T.danger }}>{money(r.net_due)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && !err && <div style={{ color: '#999', padding: 10 }}>No defaulters match the filters 🎉</div>}
      </Card>

      {msg && <Card><span style={{ fontSize: 13 }}>{msg}</span></Card>}
    </Page>
  );
}

const lbl: React.CSSProperties = { fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, color: T.sub, marginBottom: 4 };
const inp: React.CSSProperties = { padding: '8px 10px', border: `1px solid ${T.line}`, borderRadius: 4, fontSize: 14 };
