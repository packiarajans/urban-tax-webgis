import { money } from './ui';

// Govtech categorical palette (kept here so charts are self-contained).
export const CHART = {
  ink: '#1f2937', sub: '#5b6672', grid: '#e6eaef', axis: '#c2ccd8',
  blue: '#10559a', teal: '#0e7c86', grey: '#94a3b8',
  usage: {
    residential: '#10559a', commercial: '#0e7c86', industrial: '#b45309',
    institutional: '#6d28d9', vacant: '#64748b',
  } as Record<string, string>,
  status: { paid: '#15803d', partial: '#b45309', unpaid: '#b3261e' } as Record<string, string>,
  seq: ['#10559a', '#0e7c86', '#b45309', '#6d28d9', '#0891b2', '#be123c', '#4d7c0f', '#64748b'],
};

const n = (v: any) => Number(v) || 0;
const fmtNum = (v: number) => new Intl.NumberFormat('en-IN').format(v);

// ---- polar helper for donut arcs ----
function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export interface Slice { label: string; value: number; color: string; }

export function Donut({ data, size = 190, thickness = 30, center }:
  { data: Slice[]; size?: number; thickness?: number; center?: { value: string; label: string } }) {
  const cx = size / 2, cy = size / 2, rO = size / 2 - 2, rI = rO - thickness;
  const total = data.reduce((s, d) => s + n(d.value), 0);
  const nonZero = data.filter(d => n(d.value) > 0);

  let acc = 0;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} role="img">
      {total === 0 && (
        <circle cx={cx} cy={cy} r={(rO + rI) / 2} fill="none" stroke={CHART.grid} strokeWidth={thickness} />
      )}
      {total > 0 && nonZero.length === 1 && (
        <circle cx={cx} cy={cy} r={(rO + rI) / 2} fill="none" stroke={nonZero[0].color} strokeWidth={thickness}>
          <title>{nonZero[0].label}: {fmtNum(n(nonZero[0].value))} (100%)</title>
        </circle>
      )}
      {total > 0 && nonZero.length > 1 && nonZero.map((d, i) => {
        const frac = n(d.value) / total;
        const a0 = acc * 360; acc += frac; const a1 = acc * 360;
        const large = a1 - a0 > 180 ? 1 : 0;
        const oS = polar(cx, cy, rO, a0), oE = polar(cx, cy, rO, a1);
        const iE = polar(cx, cy, rI, a1), iS = polar(cx, cy, rI, a0);
        const dstr = [
          `M ${oS.x} ${oS.y}`,
          `A ${rO} ${rO} 0 ${large} 1 ${oE.x} ${oE.y}`,
          `L ${iE.x} ${iE.y}`,
          `A ${rI} ${rI} 0 ${large} 0 ${iS.x} ${iS.y}`,
          'Z',
        ].join(' ');
        return (
          <path key={i} d={dstr} fill={d.color} stroke="#fff" strokeWidth={1}>
            <title>{d.label}: {fmtNum(n(d.value))} ({Math.round(frac * 100)}%)</title>
          </path>
        );
      })}
      {center && (
        <>
          <text x={cx} y={cy - 2} textAnchor="middle" fontSize={22} fontWeight={700} fill={CHART.ink}>{center.value}</text>
          <text x={cx} y={cy + 16} textAnchor="middle" fontSize={11} fill={CHART.sub}>{center.label}</text>
        </>
      )}
    </svg>
  );
}

export function Legend({ items }: { items: Slice[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {items.map((it, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: CHART.ink }}>
          <span style={{ width: 12, height: 12, borderRadius: 2, background: it.color, flexShrink: 0 }} />
          <span style={{ flex: 1, textTransform: 'capitalize' }}>{it.label.replace(/_/g, ' ')}</span>
          <span style={{ color: CHART.sub, fontVariantNumeric: 'tabular-nums' }}>{fmtNum(n(it.value))}</span>
        </div>
      ))}
    </div>
  );
}

// ---- grouped bars: demand vs collection ----
export interface BarGroup { label: string; a: number; b: number; }
export function GroupedBars({ groups, aLabel, bLabel, aColor = CHART.grey, bColor = CHART.blue, height = 240 }:
  { groups: BarGroup[]; aLabel: string; bLabel: string; aColor?: string; bColor?: string; height?: number }) {
  const padL = 64, padB = 54, padT = 10, padR = 8;
  const gw = 62;                                  // width per group
  const W = padL + padR + Math.max(1, groups.length) * gw;
  const H = height;
  const plotH = H - padT - padB;
  const max = Math.max(1, ...groups.flatMap(g => [n(g.a), n(g.b)]));
  const y = (v: number) => padT + plotH - (n(v) / max) * plotH;
  const ticks = 4;

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="xMinYMin meet" role="img">
        {/* gridlines + y labels */}
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const val = (max / ticks) * i;
          const yy = padT + plotH - (i / ticks) * plotH;
          return (
            <g key={i}>
              <line x1={padL} y1={yy} x2={W - padR} y2={yy} stroke={CHART.grid} strokeWidth={1} />
              <text x={padL - 8} y={yy + 3} textAnchor="end" fontSize={10} fill={CHART.sub}>{money(val)}</text>
            </g>
          );
        })}
        {groups.map((g, i) => {
          const gx = padL + i * gw;
          const bw = 20;
          return (
            <g key={i}>
              <rect x={gx + gw / 2 - bw - 3} y={y(g.a)} width={bw} height={padT + plotH - y(g.a)} fill={aColor} rx={1}>
                <title>{g.label} — {aLabel}: {money(g.a)}</title>
              </rect>
              <rect x={gx + gw / 2 + 3} y={y(g.b)} width={bw} height={padT + plotH - y(g.b)} fill={bColor} rx={1}>
                <title>{g.label} — {bLabel}: {money(g.b)}</title>
              </rect>
              <text x={gx + gw / 2} y={H - padB + 14} textAnchor="end" fontSize={10} fill={CHART.sub}
                transform={`rotate(-35 ${gx + gw / 2} ${H - padB + 14})`}>
                {g.label.length > 14 ? g.label.slice(0, 13) + '…' : g.label}
              </text>
            </g>
          );
        })}
        <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke={CHART.axis} strokeWidth={1} />
      </svg>
      <div style={{ display: 'flex', gap: 18, fontSize: 12, color: CHART.sub, paddingLeft: padL, marginTop: 4 }}>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, background: aColor, borderRadius: 2, marginRight: 6 }} />{aLabel}</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, background: bColor, borderRadius: 2, marginRight: 6 }} />{bLabel}</span>
      </div>
    </div>
  );
}

// ---- line trend ----
export interface TrendPoint { label: string; value: number; }
export function LineTrend({ points, height = 240, color = CHART.teal }:
  { points: TrendPoint[]; height?: number; color?: string }) {
  const padL = 64, padB = 40, padT = 12, padR = 12;
  const W = 640, H = height;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const max = Math.max(1, ...points.map(p => n(p.value)));
  const stepX = points.length > 1 ? plotW / (points.length - 1) : 0;
  const x = (i: number) => padL + i * stepX;
  const y = (v: number) => padT + plotH - (n(v) / max) * plotH;
  const ticks = 4;
  const labelEvery = Math.ceil(points.length / 8) || 1;

  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  const area = points.length
    ? `M ${x(0)} ${padT + plotH} L ${line.split(' ').join(' L ')} L ${x(points.length - 1)} ${padT + plotH} Z`
    : '';

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="xMinYMin meet" role="img">
      {Array.from({ length: ticks + 1 }, (_, i) => {
        const val = (max / ticks) * i;
        const yy = padT + plotH - (i / ticks) * plotH;
        return (
          <g key={i}>
            <line x1={padL} y1={yy} x2={W - padR} y2={yy} stroke={CHART.grid} strokeWidth={1} />
            <text x={padL - 8} y={yy + 3} textAnchor="end" fontSize={10} fill={CHART.sub}>{money(val)}</text>
          </g>
        );
      })}
      {points.length === 0 && (
        <text x={W / 2} y={H / 2} textAnchor="middle" fontSize={13} fill={CHART.sub}>No payments recorded yet.</text>
      )}
      {points.length > 0 && <>
        <path d={area} fill={color} opacity={0.12} />
        <polyline points={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.value)} r={3.5} fill="#fff" stroke={color} strokeWidth={2}>
            <title>{p.label}: {money(p.value)}</title>
          </circle>
        ))}
        {points.map((p, i) => (i % labelEvery === 0 || i === points.length - 1) ? (
          <text key={`l${i}`} x={x(i)} y={H - padB + 16} textAnchor="middle" fontSize={10} fill={CHART.sub}>{p.label}</text>
        ) : null)}
      </>}
      <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke={CHART.axis} strokeWidth={1} />
    </svg>
  );
}
