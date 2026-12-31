import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { data } from '../services/postgrest';
import { Page, Card, money, th, td } from '../components/ui';
import { T, Btn } from '../components/forms';
import { Donut, Legend, GroupedBars, LineTrend, CHART, Slice, BarGroup, TrendPoint } from '../components/charts';
import type { ReportDetailRow, MonthlyCollection } from '../types';

const num = (v: any) => Number(v) || 0;
const nfmt = (v: number) => new Intl.NumberFormat('en-IN').format(v);

type Dim = 'ward' | 'zone' | 'region' | 'usage_type';
const DIM_LABEL: Record<Dim, string> = { ward: 'Ward', zone: 'Zone', region: 'Region', usage_type: 'Usage type' };

const wardLabel = (r: ReportDetailRow) => r.ward_name ?? (r.ward_id != null ? `Ward ${r.ward_id}` : 'Unassigned');
const zoneLabel = (r: ReportDetailRow) => r.zone_name ?? 'Unassigned';
function dimValue(r: ReportDetailRow, dim: Dim): string {
  if (dim === 'ward') return wardLabel(r);
  if (dim === 'zone') return zoneLabel(r);
  if (dim === 'region') return r.region ?? 'Unassigned';
  return r.usage_type ?? 'Unassigned';
}

function monthLabel(m: string): string {
  const [y, mo] = m.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${names[Number(mo) - 1] ?? mo} ${y?.slice(2) ?? ''}`;
}

function downloadCsv(filename: string, cols: string[], rows: any[]) {
  const head = cols.join(',');
  const body = rows.map(r => cols.map(c => {
    const s = String(r[c] ?? '').replace(/"/g, '""');
    return /[",\n]/.test(s) ? `"${s}"` : s;
  }).join(',')).join('\n');
  const blob = new Blob([head + '\n' + body], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const selStyle: React.CSSProperties = {
  width: '100%', padding: '8px 10px', border: `1px solid ${T.line}`, borderRadius: 4,
  fontSize: 14, background: '#fff', color: T.ink, boxSizing: 'border-box',
};
const lblStyle: React.CSSProperties = {
  display: 'block', fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase',
  letterSpacing: 0.4, color: T.sub, marginBottom: 4,
};

interface Filters {
  region: string; zone: string; ward: string;
  usage: string; status: string; year: string;
}
const EMPTY: Filters = { region: '', zone: '', ward: '', usage: '', status: '', year: '' };

// Seed filters/view/group-by from URL params (?dim=&value=&year=&view=), e.g. from the Dashboard search.
function buildSeed(params: URLSearchParams): { view: 'summary' | 'defaulters'; dim: Dim; f: Filters } {
  const d = params.get('dim'); const v = params.get('value') ?? '';
  const f: Filters = { ...EMPTY };
  let dim: Dim = 'ward';
  if (d === 'region') { dim = 'region'; if (v) f.region = v; }
  else if (d === 'zone') { dim = 'zone'; if (v) f.zone = v; }
  else if (d === 'usage_type') { dim = 'usage_type'; if (v) f.usage = v; }
  else if (d === 'ward') { dim = 'ward'; if (v) f.ward = v; }
  const y = params.get('year'); if (y) f.year = y;
  const vw = params.get('view');
  return { view: vw === 'defaulters' ? 'defaulters' : 'summary', dim, f };
}

export default function Reports() {
  const [rows, setRows] = useState<ReportDetailRow[]>([]);
  const [monthly, setMonthly] = useState<MonthlyCollection[]>([]);
  const [err, setErr] = useState<string | null>(null);

  const [params] = useSearchParams();
  const seed = useRef(buildSeed(params)).current;
  const [view, setView] = useState<'summary' | 'defaulters'>(seed.view);
  const [dim, setDim] = useState<Dim>(seed.dim);
  const [f, setF] = useState<Filters>(seed.f);

  useEffect(() => {
    data.reportDetail().then(setRows).catch(() => setErr('Could not load report data — run 16_report_detail.sql + reload PostgREST.'));
    data.collectionMonthly().then(setMonthly).catch(() => {});
  }, []);

  // cascading option lists (Region → Zone → Ward), like GeoForest Division → Range → Beat
  const regions = useMemo(() => [...new Set(rows.map(r => r.region).filter(Boolean))].sort(), [rows]);
  const zones = useMemo(() => [...new Set(rows
    .filter(r => !f.region || r.region === f.region)
    .map(zoneLabel))].sort(), [rows, f.region]);
  const wards = useMemo(() => [...new Set(rows
    .filter(r => (!f.region || r.region === f.region) && (!f.zone || zoneLabel(r) === f.zone))
    .map(wardLabel))].sort(), [rows, f.region, f.zone]);
  const usages = useMemo(() => [...new Set(rows.map(r => r.usage_type).filter(Boolean))].sort(), [rows]);
  const years = useMemo(() => [...new Set(rows.map(r => r.financial_year))].sort().reverse(), [rows]);

  const setFilter = (k: keyof Filters) => (e: React.ChangeEvent<HTMLSelectElement>) =>
    setF(s => ({
      ...s, [k]: e.target.value,
      ...(k === 'region' ? { zone: '', ward: '' } : {}),
      ...(k === 'zone' ? { ward: '' } : {}),
    }));

  // filtered rows
  const fRows = useMemo(() => rows.filter(r =>
    (!f.region || r.region === f.region) &&
    (!f.zone || zoneLabel(r) === f.zone) &&
    (!f.ward || wardLabel(r) === f.ward) &&
    (!f.usage || r.usage_type === f.usage) &&
    (!f.status || r.status === f.status) &&
    (!f.year || r.financial_year === f.year)
  ), [rows, f]);

  // KPIs
  const demand = fRows.reduce((s, r) => s + num(r.tax_amount), 0);
  const collected = fRows.reduce((s, r) => s + num(r.paid_amount), 0);
  const outstanding = fRows.reduce((s, r) => s + num(r.due_amount), 0);
  const rate = demand ? Math.round((collected / demand) * 100) : 0;
  const propCount = new Set(fRows.map(r => r.property_id)).size;

  // group-by pivot
  const grouped = useMemo(() => {
    const m = new Map<string, { key: string; demand: number; collected: number; outstanding: number; props: Set<string> }>();
    fRows.forEach(r => {
      const k = dimValue(r, dim);
      const g = m.get(k) ?? { key: k, demand: 0, collected: 0, outstanding: 0, props: new Set<string>() };
      g.demand += num(r.tax_amount); g.collected += num(r.paid_amount); g.outstanding += num(r.due_amount);
      g.props.add(r.property_id); m.set(k, g);
    });
    return [...m.values()].sort((a, b) => b.demand - a.demand);
  }, [fRows, dim]);
  const groupBars: BarGroup[] = grouped.slice(0, 15).map(g => ({ label: g.key, a: g.demand, b: g.collected }));

  const usageSlices: Slice[] = useMemo(() => {
    const m = new Map<string, Set<string>>();
    fRows.forEach(r => { (m.get(r.usage_type) ?? m.set(r.usage_type, new Set()).get(r.usage_type)!).add(r.property_id); });
    return [...m.entries()].map(([k, set], i) => ({ label: k, value: set.size, color: CHART.usage[k] ?? CHART.seq[i % CHART.seq.length] }));
  }, [fRows]);
  const statusSlices: Slice[] = useMemo(() => {
    const order = ['paid', 'partial', 'unpaid']; const m = new Map<string, number>();
    fRows.forEach(r => m.set(r.status, (m.get(r.status) ?? 0) + 1));
    return [...m.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
      .map(([k, v]) => ({ label: k, value: v, color: CHART.status[k] ?? CHART.grey }));
  }, [fRows]);

  const trend: TrendPoint[] = monthly.map(m => ({ label: monthLabel(m.month), value: num(m.collected) }));
  const defRows = useMemo(() => fRows.filter(r => num(r.due_amount) > 0).sort((a, b) => num(b.due_amount) - num(a.due_amount)), [fRows]);

  // 5-year tax trend by financial year — respects every filter EXCEPT year
  const yearSeries = useMemo(() => {
    const base = rows.filter(r =>
      (!f.region || r.region === f.region) &&
      (!f.zone || zoneLabel(r) === f.zone) &&
      (!f.ward || wardLabel(r) === f.ward) &&
      (!f.usage || r.usage_type === f.usage) &&
      (!f.status || r.status === f.status));
    const m = new Map<string, { year: string; demand: number; collected: number; outstanding: number }>();
    base.forEach(r => {
      const g = m.get(r.financial_year) ?? { year: r.financial_year, demand: 0, collected: 0, outstanding: 0 };
      g.demand += num(r.tax_amount); g.collected += num(r.paid_amount); g.outstanding += num(r.due_amount);
      m.set(r.financial_year, g);
    });
    const arr = [...m.values()].sort((a, b) => a.year.localeCompare(b.year)).slice(-5);
    return arr.map((g, i) => {
      const prev = arr[i - 1];
      return {
        ...g,
        rate: g.demand ? Math.round(g.collected / g.demand * 100) : 0,
        yoy: prev && prev.collected ? Math.round((g.collected - prev.collected) / prev.collected * 100) : null,
      };
    });
  }, [rows, f.region, f.zone, f.ward, f.usage, f.status]);
  const yearBars: BarGroup[] = yearSeries.map(y => ({ label: y.year, a: y.demand, b: y.collected }));

  const today = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' });
  const activeCount = Object.values(f).filter(Boolean).length;

  return (
    <Page title="Reports">
      <style>{`
        @media print {
          aside { display: none !important; }
          main { position: static !important; overflow: visible !important; background: #fff !important; }
          .no-print { display: none !important; }
          .rp-card { break-inside: avoid; }
          @page { margin: 12mm; }
        }
      `}</style>

      {err && <Card><span style={{ color: T.danger }}>{err}</span></Card>}

      {/* ---- Report Filters panel (cascading Region → Zone → Ward) ---- */}
      <Card>
        <div className="no-print" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          <h3 style={{ margin: 0, fontSize: 15, color: T.navy }}>Report Filters</h3>
          {activeCount > 0 && (
            <button onClick={() => setF(EMPTY)}
              style={{ border: `1px solid ${T.line}`, background: '#fff', color: T.blue, borderRadius: 4,
                       fontSize: 12, padding: '3px 9px', cursor: 'pointer' }}>Clear ({activeCount})</button>
          )}
          <div style={{ flex: 1 }} />
          <Btn kind="ghost" onClick={() => downloadCsv(`report_${DIM_LABEL[dim]}_${today}.csv`,
            ['key', 'properties', 'demand', 'collected', 'outstanding'],
            grouped.map(g => ({ key: g.key, properties: g.props.size, demand: g.demand, collected: g.collected, outstanding: g.outstanding })))}>Summary CSV</Btn>
          <Btn kind="ghost" onClick={() => downloadCsv(`defaulters_${today}.csv`,
            ['property_id', 'owner_name', 'ward_name', 'region', 'financial_year', 'due_amount'], defRows)}>Defaulters CSV</Btn>
          <Btn kind="primary" onClick={() => window.print()}>Print / PDF</Btn>
        </div>

        <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
          <div>
            <label style={lblStyle}>Region</label>
            <select value={f.region} onChange={setFilter('region')} style={selStyle}>
              <option value="">All regions</option>
              {regions.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div>
            <label style={lblStyle}>Zone</label>
            <select value={f.zone} onChange={setFilter('zone')} style={selStyle}>
              <option value="">All zones</option>
              {zones.map(z => <option key={z} value={z}>{z}</option>)}
            </select>
          </div>
          <div>
            <label style={lblStyle}>Ward</label>
            <select value={f.ward} onChange={setFilter('ward')} style={selStyle}>
              <option value="">All wards</option>
              {wards.map(w => <option key={w} value={w}>{w}</option>)}
            </select>
          </div>
          <div>
            <label style={lblStyle}>Usage type</label>
            <select value={f.usage} onChange={setFilter('usage')} style={selStyle}>
              <option value="">All usage types</option>
              {usages.map(u => <option key={u} value={u}>{u}</option>)}
            </select>
          </div>
          <div>
            <label style={lblStyle}>Tax status</label>
            <select value={f.status} onChange={setFilter('status')} style={selStyle}>
              <option value="">All statuses</option>
              {['paid', 'partial', 'unpaid'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label style={lblStyle}>Financial year</label>
            <select value={f.year} onChange={setFilter('year')} style={selStyle}>
              <option value="">All years</option>
              {years.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div>
            <label style={lblStyle}>View</label>
            <select value={view} onChange={e => setView(e.target.value as any)} style={selStyle}>
              <option value="summary">Summary</option>
              <option value="defaulters">Defaulters</option>
            </select>
          </div>
          <div>
            <label style={lblStyle}>Group by</label>
            <select value={dim} onChange={e => setDim(e.target.value as Dim)} style={selStyle}>
              {(Object.keys(DIM_LABEL) as Dim[]).map(d => <option key={d} value={d}>{DIM_LABEL[d]}</option>)}
            </select>
          </div>
        </div>

        <div style={{ fontSize: 12.5, color: T.sub, marginTop: 12 }}>
          Property Tax Report · {activeCount ? `${activeCount} filter(s) applied` : 'all records'} · Generated {today}
        </div>
      </Card>

      {/* ---- KPIs ---- */}
      <div className="rp-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16 }}>
        <Kpi label="Demand" value={money(demand)} />
        <Kpi label="Collected" value={money(collected)} accent={T.ok} />
        <Kpi label="Outstanding" value={money(outstanding)} accent={T.danger} />
        <Kpi label="Collection rate" value={`${rate}%`} accent={T.blue} />
        <Kpi label="Properties" value={nfmt(propCount)} />
        <Kpi label="Assessments" value={nfmt(fRows.length)} accent={T.warn} />
      </div>

      {view === 'summary' && <>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
          <div className="rp-card"><Card title="Properties by usage type">
            <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
              <Donut data={usageSlices} center={{ value: String(propCount), label: 'parcels' }} />
              <div style={{ flex: 1, minWidth: 160 }}><Legend items={usageSlices} /></div>
            </div>
          </Card></div>
          <div className="rp-card"><Card title="Assessments by tax status">
            <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
              <Donut data={statusSlices} center={{ value: `${rate}%`, label: 'collected' }} />
              <div style={{ flex: 1, minWidth: 160 }}><Legend items={statusSlices} /></div>
            </div>
          </Card></div>
        </div>

        <div className="rp-card"><Card title={`Demand vs collection — by ${DIM_LABEL[dim].toLowerCase()}`}>
          {groupBars.length === 0 ? <div style={{ color: '#999', padding: 10 }}>No data for these filters.</div>
            : <GroupedBars groups={groupBars} aLabel="Demand" bLabel="Collected" height={220} />}
        </Card></div>

        <div className="rp-card"><Card title={`Summary by ${DIM_LABEL[dim].toLowerCase()}`}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>
              <th style={th}>{DIM_LABEL[dim]}</th><th style={th}>Properties</th><th style={th}>Demand</th>
              <th style={th}>Collected</th><th style={th}>Outstanding</th><th style={th}>Rate</th>
            </tr></thead>
            <tbody>
              {grouped.map(g => {
                const rt = g.demand ? Math.round(g.collected / g.demand * 100) : 0;
                return (
                  <tr key={g.key}>
                    <td style={{ ...td, fontWeight: 600 }}>{g.key}</td>
                    <td style={td}>{nfmt(g.props.size)}</td>
                    <td style={td}>{money(g.demand)}</td>
                    <td style={td}>{money(g.collected)}</td>
                    <td style={{ ...td, color: g.outstanding > 0 ? T.danger : T.ink }}>{money(g.outstanding)}</td>
                    <td style={td}>{rt}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {grouped.length === 0 && <div style={{ color: '#999', padding: 10 }}>No data.</div>}
        </Card></div>

        <div className="rp-card"><Card title="Collection over time (all payments)">
          <LineTrend points={trend} />
        </Card></div>

        <div className="rp-card"><Card title="5-year tax trend — demand vs collection (by financial year)">
          {yearSeries.length === 0
            ? <div style={{ color: '#999', padding: 10 }}>No assessment years to trend.</div>
            : <>
              <GroupedBars groups={yearBars} aLabel="Demand" bLabel="Collected" height={220} />
              <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 12 }}>
                <thead><tr>
                  <th style={th}>Financial year</th><th style={th}>Demand</th><th style={th}>Collected</th>
                  <th style={th}>Outstanding</th><th style={th}>Rate</th><th style={th}>YoY collected</th>
                </tr></thead>
                <tbody>
                  {yearSeries.map(y => (
                    <tr key={y.year}>
                      <td style={{ ...td, fontWeight: 600 }}>{y.year}</td>
                      <td style={td}>{money(y.demand)}</td>
                      <td style={td}>{money(y.collected)}</td>
                      <td style={{ ...td, color: y.outstanding > 0 ? T.danger : T.ink }}>{money(y.outstanding)}</td>
                      <td style={td}>{y.rate}%</td>
                      <td style={{ ...td, fontWeight: 600, color: y.yoy == null ? T.sub : y.yoy >= 0 ? T.ok : T.danger }}>
                        {y.yoy == null ? '—' : `${y.yoy >= 0 ? '+' : ''}${y.yoy}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ fontSize: 12, color: T.sub, marginTop: 6 }}>
                Spans up to the latest 5 financial years; respects all filters except “Financial year”.
              </div>
            </>}
        </Card></div>
      </>}

      {view === 'defaulters' && (
        <div className="rp-card"><Card title={`Defaulters — outstanding dues (${defRows.length})`}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead><tr>
              <th style={th}>Property</th><th style={th}>Owner</th><th style={th}>Ward</th>
              <th style={th}>Region</th><th style={th}>Year</th><th style={th}>Due</th>
            </tr></thead>
            <tbody>
              {defRows.map(d => (
                <tr key={d.assessment_id}>
                  <td style={td}>{d.property_id}</td>
                  <td style={td}>{d.owner_name ?? '—'}</td>
                  <td style={td}>{d.ward_name ?? d.ward_id ?? '—'}</td>
                  <td style={td}>{d.region}</td>
                  <td style={td}>{d.financial_year}</td>
                  <td style={{ ...td, fontWeight: 700, color: T.danger }}>{money(d.due_amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {defRows.length === 0 && <div style={{ color: '#999', padding: 10 }}>No outstanding dues for these filters 🎉</div>}
        </Card></div>
      )}
    </Page>
  );
}

function Kpi({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div style={{ background: '#fff', borderRadius: T.radius, padding: '14px 16px',
                  border: `1px solid ${T.lineSoft}`, borderTop: `3px solid ${accent ?? T.navy}` }}>
      <div style={{ fontSize: 10.5, color: T.sub, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 700 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: T.ink, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{value}</div>
    </div>
  );
}
