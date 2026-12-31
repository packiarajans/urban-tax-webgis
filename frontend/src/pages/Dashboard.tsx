import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { data } from '../services/postgrest';
import { Page, Card, money } from '../components/ui';
import { T, Btn } from '../components/forms';
import { VoiceButton } from '../components/VoiceButton';
import { askData } from '../services/askData';
import { Donut, Legend, GroupedBars, LineTrend, CHART, Slice, BarGroup, TrendPoint } from '../components/charts';
import type { WardCollection, ZoneCollection, RegionCollection, MonthlyCollection, UsageMix, StatusMix, ReportDetailRow } from '../types';

const num = (v: any) => Number(v) || 0;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

// speak an answer aloud (Web Speech API — SpeechSynthesis)
function speak(text: string) {
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    u.rate = 1;
    synth.speak(u);
  } catch { /* speech synthesis unavailable */ }
}

// '2026-03' -> 'Mar 26'
function monthLabel(m: string): string {
  const [y, mo] = m.split('-');
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const idx = Number(mo) - 1;
  return `${names[idx] ?? mo} ${y?.slice(2) ?? ''}`;
}

export default function Dashboard() {
  const [wards, setWards] = useState<WardCollection[]>([]);
  const [zones, setZones] = useState<ZoneCollection[]>([]);
  const [regions, setRegions] = useState<RegionCollection[]>([]);
  const [monthly, setMonthly] = useState<MonthlyCollection[]>([]);
  const [usage, setUsage] = useState<UsageMix[]>([]);
  const [status, setStatus] = useState<StatusMix[]>([]);
  const [detail, setDetail] = useState<ReportDetailRow[]>([]);
  const [ownersCount, setOwnersCount] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    data.collectionByWard().then(setWards).catch(() => setErr('Could not load dashboard data'));
    data.collectionByZone().then(setZones).catch(() => {});
    data.collectionByRegion().then(setRegions).catch(() => {});
    data.collectionMonthly().then(setMonthly).catch(() => {});
    data.usageMix().then(setUsage).catch(() => {});
    data.statusMix().then(setStatus).catch(() => {});
    data.reportDetail().then(setDetail).catch(() => {});
    data.allOwners().then(r => setOwnersCount(r.length)).catch(() => {});
  }, []);

  const yearSeries = (() => {
    const m = new Map<string, { year: string; demand: number; collected: number }>();
    detail.forEach(r => {
      const g = m.get(r.financial_year) ?? { year: r.financial_year, demand: 0, collected: 0 };
      g.demand += num(r.tax_amount); g.collected += num(r.paid_amount);
      m.set(r.financial_year, g);
    });
    return [...m.values()].sort((a, b) => a.year.localeCompare(b.year)).slice(-5);
  })();
  const yearBars: BarGroup[] = yearSeries.map(y => ({ label: y.year, a: y.demand, b: y.collected }));

  const nav = useNavigate();
  const [query, setQuery] = useState('');
  function runSearch(text: string, spoken = false) {
    const raw = text.trim();
    if (!raw) return;
    // 1) try to answer it as a data question
    const ans = askData(raw, {
      zones, wards, regions,
      totals: { demand, collected, outstanding, properties: totalProps, assessments: totalAssess, owners: ownersCount, defaulters },
    });
    if (ans) { setAnswer(ans); if (spoken) speak(ans); return; }
    setAnswer(null);
    // 2) otherwise route to the matching report / property
    const n = norm(raw);
    const digits = n.replace(/\D/g, '');
    const region = regions.find(r => { const x = norm(r.region); return x && (x === n || n.includes(x) || x.includes(n)); });
    if (region) return nav(`/reports?dim=region&value=${encodeURIComponent(region.region)}`);
    const zone = zones.find(z => { const x = norm(z.name); return x && (x === n || n.includes(x) || x.includes(n)); });
    if (zone) return nav(`/reports?dim=zone&value=${encodeURIComponent(zone.name)}`);
    const ward = wards.find(w => {
      const x = norm(w.name);
      return (x && (x === n || x.includes(n) || n.includes(x))) || (digits && String(w.ward_id) === digits);
    });
    if (ward) return nav(`/reports?dim=ward&value=${encodeURIComponent(ward.name)}`);
    nav(`/properties?q=${encodeURIComponent(raw)}`);
  }

  const demand = wards.reduce((s, r) => s + num(r.demand), 0);
  const collected = wards.reduce((s, r) => s + num(r.collected), 0);
  const outstanding = wards.reduce((s, r) => s + num(r.outstanding), 0);
  const rate = demand ? Math.round((collected / demand) * 100) : 0;
  const totalProps = usage.reduce((s, r) => s + num(r.n), 0);
  const defaulters = status.filter(s => s.status !== 'paid').reduce((s, r) => s + num(r.n), 0);
  const totalAssess = status.reduce((s, r) => s + num(r.n), 0);

  const usageSlices: Slice[] = usage.map((u, i) => ({
    label: u.usage_type, value: num(u.n),
    color: CHART.usage[u.usage_type] ?? CHART.seq[i % CHART.seq.length],
  }));
  const statusOrder = ['paid', 'partial', 'unpaid'];
  const statusSlices: Slice[] = [...status]
    .sort((a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status))
    .map(s => ({ label: s.status, value: num(s.n), color: CHART.status[s.status] ?? CHART.grey }));

  const zoneGroups: BarGroup[] = zones.map(z => ({ label: z.name, a: num(z.demand), b: num(z.collected) }));
  const topWards: BarGroup[] = [...wards]
    .sort((a, b) => num(b.outstanding) - num(a.outstanding))
    .slice(0, 10)
    .map(w => ({ label: w.name, a: num(w.demand), b: num(w.collected) }));
  const trend: TrendPoint[] = monthly.map(m => ({ label: monthLabel(m.month), value: num(m.collected) }));
  const regionGroups: BarGroup[] = regions.map(r => ({ label: r.region, a: num(r.demand), b: num(r.collected) }));

  return (
    <Page title="Dashboard">
      {err && <Card><span style={{ color: T.danger }}>{err}</span></Card>}

      {/* Smart voice / text search */}
      <Card>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, color: T.navy, fontSize: 14 }}>Search</span>
          <input value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') runSearch(query); }}
            placeholder="Ward, zone, region, property ID or owner…"
            style={{ flex: 1, minWidth: 220, padding: 9, border: `1px solid ${T.line}`, borderRadius: 4 }} />
          <VoiceButton onResult={(t) => { setQuery(t); runSearch(t, true); }}
            title="Speak a ward, zone, region, property or owner" />
          <Btn kind="primary" onClick={() => runSearch(query)}>Go</Btn>
        </div>
        <div style={{ fontSize: 12, color: T.sub, marginTop: 8 }}>
          Ask a question (“how many zones”, “which is the smallest zone”, “total outstanding”), or say/type a
          region, zone, ward, property ID or owner to open the filtered report or record.
        </div>
        {answer && (
          <div style={{ marginTop: 10, background: '#eef4fb', border: `1px solid ${T.blue}`, color: '#0c4079',
                        padding: '10px 12px', borderRadius: 4, fontSize: 13.5, display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <span>{answer}</span>
            <span style={{ display: 'inline-flex', gap: 4, flexShrink: 0 }}>
              <button onClick={() => speak(answer)} aria-label="Hear answer" title="Hear the answer"
                style={{ border: 'none', background: 'transparent', color: '#0c4079', cursor: 'pointer', fontSize: 15, lineHeight: 1 }}>🔊</button>
              <button onClick={() => { try { window.speechSynthesis?.cancel(); } catch { /* */ } setAnswer(null); }} aria-label="Dismiss"
                style={{ border: 'none', background: 'transparent', color: '#0c4079', cursor: 'pointer', fontWeight: 700, fontSize: 16, lineHeight: 1 }}>×</button>
            </span>
          </div>
        )}
      </Card>

      {/* KPI row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 16 }}>
        <Kpi label="Total demand" value={money(demand)} />
        <Kpi label="Collected" value={money(collected)} accent={T.ok} />
        <Kpi label="Outstanding" value={money(outstanding)} accent={T.danger} />
        <Kpi label="Collection rate" value={`${rate}%`} accent={T.blue} />
        <Kpi label="Properties" value={new Intl.NumberFormat('en-IN').format(totalProps)} />
        <Kpi label="Defaulters" value={new Intl.NumberFormat('en-IN').format(defaulters)} accent={T.warn} />
      </div>

      {/* Donuts */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        <Card title="Properties by usage type">
          <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
            <Donut data={usageSlices} center={{ value: String(totalProps), label: 'parcels' }} />
            <div style={{ flex: 1, minWidth: 160 }}><Legend items={usageSlices} /></div>
          </div>
        </Card>
        <Card title="Assessments by tax status">
          <div style={{ display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap' }}>
            <Donut data={statusSlices} center={{ value: `${rate}%`, label: 'collected' }} />
            <div style={{ flex: 1, minWidth: 160 }}><Legend items={statusSlices} /></div>
          </div>
          <div style={{ fontSize: 12, color: T.sub, marginTop: 8 }}>{totalAssess} assessment(s) total.</div>
        </Card>
      </div>

      {/* Trend */}
      <Card title="Collection over time (by month paid)">
        <LineTrend points={trend} />
      </Card>

      {/* 5-year tax trend */}
      <Card title="5-year tax trend — demand vs collection (by financial year)">
        {yearSeries.length === 0
          ? <Empty note="Run 16_report_detail.sql + reload PostgREST to enable the multi-year trend." />
          : <GroupedBars groups={yearBars} aLabel="Demand" bLabel="Collected" height={200} />}
      </Card>

      {/* Region (N/E/W/S) */}
      <Card title="By region — North / East / West / South">
        {regions.length === 0
          ? <Empty note="Run 15_region_views.sql + reload PostgREST to enable the region rollup." />
          : <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 14 }}>
              {regions.map(r => {
                const rt = num(r.demand) ? Math.round(num(r.collected) / num(r.demand) * 100) : 0;
                return (
                  <div key={r.region} style={{ background: '#fff', borderRadius: T.radius, padding: '12px 14px',
                        border: `1px solid ${T.lineSoft}`, borderTop: `3px solid ${T.blue}` }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: T.navy }}>{r.region}</div>
                    <div style={{ fontSize: 11, color: T.sub, margin: '2px 0 6px' }}>{num(r.properties)} properties · {rt}% collected</div>
                    <div style={{ fontSize: 13 }}>Demand {money(r.demand)}</div>
                    <div style={{ fontSize: 13 }}>Collected {money(r.collected)}</div>
                    <div style={{ fontSize: 13, color: T.danger }}>Outstanding {money(r.outstanding)}</div>
                  </div>
                );
              })}
            </div>
            <GroupedBars groups={regionGroups} aLabel="Demand" bLabel="Collected" height={200} />
          </>}
      </Card>

      {/* Bars */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <Card title="Demand vs collection — by zone">
          {zoneGroups.length === 0
            ? <Empty note="No zone data yet (load GCC zones and assign properties.zone_id)." />
            : <GroupedBars groups={zoneGroups} aLabel="Demand" bLabel="Collected" />}
        </Card>
        <Card title="Top 10 wards by outstanding">
          {topWards.length === 0
            ? <Empty note="No ward data yet." />
            : <GroupedBars groups={topWards} aLabel="Demand" bLabel="Collected" />}
        </Card>
      </div>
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

function Empty({ note }: { note: string }) {
  return <div style={{ color: '#999', fontSize: 13, padding: '24px 4px' }}>{note}</div>;
}
