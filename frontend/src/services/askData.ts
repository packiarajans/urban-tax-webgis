import type { ZoneCollection, WardCollection, RegionCollection } from '../types';

// Lightweight rule-based data Q&A for the dashboard search. Returns an answer
// string, or null when the text isn't a recognised question (caller then falls
// back to navigation / filtering).

export interface AskContext {
  zones: ZoneCollection[];
  wards: WardCollection[];
  regions: RegionCollection[];
  totals: {
    demand: number; collected: number; outstanding: number;
    properties: number; assessments: number; owners: number; defaulters: number;
  };
}

const n = (v: any) => Number(v) || 0;
const inr = (v: number) => '₹ ' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(v);

type Metric = 'area' | 'properties' | 'demand' | 'collected' | 'outstanding';
interface Item { label: string; area: number | null; properties: number; demand: number; collected: number; outstanding: number; }

const has = (s: string, ...ws: string[]) => ws.some(w => s.includes(w));

export function askData(qRaw: string, ctx: AskContext): string | null {
  const q = qRaw.toLowerCase().trim().replace(/[?.!]+$/, '');
  if (!q) return null;

  const group: 'zone' | 'ward' | 'region' | null =
    has(q, 'zone') ? 'zone' : has(q, 'ward') ? 'ward' : has(q, 'region') ? 'region' : null;

  // ---- counts ----
  if (has(q, 'how many', 'number of', 'count', 'total number')) {
    if (has(q, 'zone')) return `There are ${ctx.zones.length} zone(s) defined.`;
    if (has(q, 'ward')) return `There are ${ctx.wards.length} ward(s).`;
    if (has(q, 'region')) return `There are ${ctx.regions.length} region(s): ${ctx.regions.map(r => r.region).join(', ')}.`;
    if (has(q, 'defaulter')) return `There are ${new Intl.NumberFormat('en-IN').format(ctx.totals.defaulters)} defaulter assessment(s) with dues.`;
    if (has(q, 'owner')) return `There are ${new Intl.NumberFormat('en-IN').format(ctx.totals.owners)} owner(s) in the registry.`;
    if (has(q, 'assessment')) return `There are ${new Intl.NumberFormat('en-IN').format(ctx.totals.assessments)} assessment(s).`;
    if (has(q, 'propert', 'parcel')) return `There are ${new Intl.NumberFormat('en-IN').format(ctx.totals.properties)} propert${ctx.totals.properties === 1 ? 'y' : 'ies'}.`;
  }

  // ---- totals / rate ----
  if (has(q, 'collection rate', 'what rate', 'percentage collected'))
    return `Overall collection rate is ${ctx.totals.demand ? Math.round(ctx.totals.collected / ctx.totals.demand * 100) : 0}% (${inr(ctx.totals.collected)} of ${inr(ctx.totals.demand)}).`;
  if (has(q, 'total', 'overall') && !group) {
    if (has(q, 'outstanding', 'due', 'arrear', 'pending')) return `Total outstanding is ${inr(ctx.totals.outstanding)}.`;
    if (has(q, 'collect', 'revenue', 'paid')) return `Total collected is ${inr(ctx.totals.collected)}.`;
    if (has(q, 'demand', 'levy')) return `Total demand is ${inr(ctx.totals.demand)}.`;
  }

  // ---- superlatives over a group ----
  const desc = has(q, 'largest', 'biggest', 'highest', 'most', 'maximum', 'max', 'top', 'greatest', 'best');
  const asc = has(q, 'smallest', 'lowest', 'least', 'minimum', 'min', 'fewest', 'worst');
  if (group && (desc || asc)) {
    let metric: Metric =
      has(q, 'area', 'size', 'largest', 'smallest', 'biggest') && !has(q, 'propert', 'collect', 'demand', 'outstanding', 'due', 'revenue') ? 'area'
      : has(q, 'propert', 'parcel') ? 'properties'
      : has(q, 'outstanding', 'due', 'arrear', 'pending', 'defaulter') ? 'outstanding'
      : has(q, 'collect', 'revenue', 'paid') ? 'collected'
      : has(q, 'demand', 'levy') ? 'demand'
      : 'properties';

    const items: Item[] = (
      group === 'zone' ? ctx.zones.map(z => ({ label: z.name, area: z.area_sqkm ?? null, properties: n(z.properties), demand: n(z.demand), collected: n(z.collected), outstanding: n(z.outstanding) }))
      : group === 'ward' ? ctx.wards.map(w => ({ label: w.name, area: w.area_sqkm ?? null, properties: n(w.properties), demand: n(w.demand), collected: n(w.collected), outstanding: n(w.outstanding) }))
      : ctx.regions.map(r => ({ label: r.region, area: null, properties: n(r.properties), demand: n(r.demand), collected: n(r.collected), outstanding: n(r.outstanding) }))
    );

    if (metric === 'area' && !items.some(i => i.area != null)) {
      return `No geometry loaded for ${group}s yet, so I can't rank them by area. Try “by properties”, “by collection”, or “by outstanding”.`;
    }
    const valid = metric === 'area' ? items.filter(i => i.area != null) : items;
    if (valid.length === 0) return `No ${group} data available.`;

    const val = (i: Item) => metric === 'area' ? (i.area as number) : i[metric];
    const sorted = [...valid].sort((a, b) => desc ? val(b) - val(a) : val(a) - val(b));
    const fmt = (i: Item) => metric === 'area' ? `${(i.area as number).toFixed(2)} km²`
      : metric === 'properties' ? `${i.properties} propert${i.properties === 1 ? 'y' : 'ies'}`
      : inr(val(i));

    // "top N"
    const numMatch = q.match(/top\s+(\d+)/);
    if (desc && numMatch) {
      const k = Math.min(Number(numMatch[1]), sorted.length);
      return `Top ${k} ${group}s by ${metricLabel(metric)}: ` + sorted.slice(0, k).map(i => `${i.label} (${fmt(i)})`).join(', ') + '.';
    }
    const top = sorted[0];
    return `The ${asc ? 'smallest/lowest' : 'largest/highest'} ${group} by ${metricLabel(metric)} is ${top.label} (${fmt(top)}).`;
  }

  // If it's clearly a QUESTION we couldn't answer, stay put with guidance rather
  // than navigating away to a report.
  if (looksLikeQuestion(qRaw)) {
    return 'I can answer counts (“how many zones / wards / properties / owners / defaulters”), '
      + 'totals (“total demand / collected / outstanding”, “collection rate”), and rankings '
      + '(“smallest / largest zone by area / properties / collection”). For anything more specific, '
      + 'open Reports and use the filters.';
  }

  return null;
}

function looksLikeQuestion(s: string): boolean {
  const q = s.toLowerCase().trim();
  if (q.includes('?')) return true;
  return /^(how|which|what|where|who|when|why|list|show|give|find|count|average|avg|total|sum|top|smallest|largest|biggest|lowest|highest|most|least|number)\b/.test(q);
}

function metricLabel(m: Metric): string {
  return m === 'area' ? 'area' : m === 'properties' ? 'property count' : m === 'outstanding' ? 'outstanding dues' : m === 'collected' ? 'collection' : 'demand';
}
