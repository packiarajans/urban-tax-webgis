import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { data } from '../../services/postgrest';
import { money } from '../ui';

type Metric = 'outstanding' | 'collected' | 'rate';

interface WardStat { ward_id: number; name: string; demand: number; collected: number; outstanding: number; rate: number; }

const RAMPS: Record<Metric, string[]> = {
  outstanding: ['#f1f5f9', '#fee2e2', '#fca5a5', '#ef4444', '#b91c1c'],
  collected:   ['#f1f5f9', '#dcfce7', '#86efac', '#22c55e', '#15803d'],
  rate:        ['#f1f5f9', '#dbeafe', '#93c5fd', '#3b82f6', '#1d4ed8'],
};
const METRIC_LABEL: Record<Metric, string> = {
  outstanding: 'Outstanding (₹)', collected: 'Collected (₹)', rate: 'Collection rate (%)',
};
const n = (v: any) => Number(v) || 0;

// four thresholds splitting a metric into five buckets
function breaksFor(metric: Metric, max: number): number[] {
  if (metric === 'rate') return [20, 40, 60, 80];
  return [0.05, 0.2, 0.4, 0.7].map(f => Math.round(max * f));
}
function colorExpr(metric: Metric, breaks: number[]): any {
  const ramp = RAMPS[metric];
  const expr: any[] = ['step', ['coalesce', ['get', metric], 0], ramp[0]];
  breaks.forEach((b, i) => { expr.push(b, ramp[i + 1]); });
  return expr;
}

function boundsOf(features: any[]): maplibregl.LngLatBounds | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const walk = (c: any) => {
    if (typeof c[0] === 'number') {
      minX = Math.min(minX, c[0]); maxX = Math.max(maxX, c[0]);
      minY = Math.min(minY, c[1]); maxY = Math.max(maxY, c[1]);
    } else c.forEach(walk);
  };
  features.forEach(f => f.geometry && walk(f.geometry.coordinates));
  if (!isFinite(minX)) return null;
  return new maplibregl.LngLatBounds([minX, minY], [maxX, maxY]);
}

const esc = (s: any) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export default function MapView({ onOpenProperty }: { onOpenProperty?: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const readyRef = useRef(false);
  const maxRef = useRef<Record<Metric, number>>({ outstanding: 1, collected: 1, rate: 100 });
  const openRef = useRef(onOpenProperty);
  openRef.current = onOpenProperty;

  const [metric, setMetric] = useState<Metric>('outstanding');
  const [legend, setLegend] = useState<{ colors: string[]; labels: string[] }>({ colors: [], labels: [] });
  const [hasWards, setHasWards] = useState(true);

  function buildLegend(m: Metric) {
    const max = maxRef.current[m];
    const br = breaksFor(m, max);
    const ramp = RAMPS[m];
    const fmt = (v: number) => m === 'rate' ? `${v}%` : money(v);
    const labels = [
      `< ${fmt(br[0])}`,
      `${fmt(br[0])}–${fmt(br[1])}`,
      `${fmt(br[1])}–${fmt(br[2])}`,
      `${fmt(br[2])}–${fmt(br[3])}`,
      `≥ ${fmt(br[3])}`,
    ];
    setLegend({ colors: ramp, labels });
  }

  // init once
  useEffect(() => {
    if (!ref.current) return;
    const map = new maplibregl.Map({
      container: ref.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256, attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [{ id: 'osm', type: 'raster', source: 'osm' }],
      },
      center: [80.27, 13.07], zoom: 11,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.on('load', async () => {
      try {
        const [wardRows, coll, parcelRows] = await Promise.all([
          data.wardsGeojson(), data.collectionByWard(), data.propertiesGeojson(),
        ]);
        const stats = new Map<number, WardStat>();
        coll.forEach(c => {
          const demand = n(c.demand), collected = n(c.collected);
          stats.set(c.ward_id, {
            ward_id: c.ward_id, name: c.name, demand, collected,
            outstanding: n(c.outstanding), rate: demand ? Math.round((collected / demand) * 100) : 0,
          });
        });

        const wardFeatures = wardRows.map(w => {
          const s = stats.get(w.ward_id);
          return {
            type: 'Feature',
            geometry: w.geometry,
            properties: {
              ward_id: w.ward_id, name: w.name, ward_no: w.ward_no ?? '',
              demand: s?.demand ?? 0, collected: s?.collected ?? 0,
              outstanding: s?.outstanding ?? 0, rate: s?.rate ?? 0,
            },
          };
        });
        const parcelFeatures = parcelRows.map(p => ({
          type: 'Feature', geometry: p.geometry,
          properties: { property_id: p.property_id, owner_name: p.owner_name, usage_type: p.usage_type, ward_id: p.ward_id },
        }));

        maxRef.current = {
          outstanding: Math.max(1, ...wardFeatures.map(f => f.properties.outstanding)),
          collected: Math.max(1, ...wardFeatures.map(f => f.properties.collected)),
          rate: 100,
        };
        setHasWards(wardFeatures.length > 0);

        if (wardFeatures.length) {
          map.addSource('wards-src', { type: 'geojson', data: { type: 'FeatureCollection', features: wardFeatures } as any });
          map.addLayer({
            id: 'wards-fill', type: 'fill', source: 'wards-src',
            paint: { 'fill-color': colorExpr('outstanding', breaksFor('outstanding', maxRef.current.outstanding)), 'fill-opacity': 0.6 },
          });
          map.addLayer({
            id: 'wards-line', type: 'line', source: 'wards-src',
            paint: { 'line-color': '#0f2a4a', 'line-width': 0.8 },
          });
        }
        if (parcelFeatures.length) {
          map.addSource('parcels-src', { type: 'geojson', data: { type: 'FeatureCollection', features: parcelFeatures } as any });
          map.addLayer({
            id: 'parcels-fill', type: 'fill', source: 'parcels-src',
            paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.85 },
          });
          map.addLayer({
            id: 'parcels-line', type: 'line', source: 'parcels-src',
            paint: { 'line-color': '#92400e', 'line-width': 1 },
          });
        }

        const b = boundsOf(wardFeatures.length ? wardFeatures : parcelFeatures);
        if (b) map.fitBounds(b, { padding: 40, maxZoom: 15, duration: 0 });

        readyRef.current = true;
        buildLegend('outstanding');

        // ward popup
        map.on('click', 'wards-fill', (e) => {
          const p: any = e.features?.[0]?.properties; if (!p) return;
          new maplibregl.Popup({ closeButton: true, maxWidth: '260px' })
            .setLngLat(e.lngLat)
            .setHTML(`
              <div style="font-family:system-ui;font-size:13px">
                <div style="font-weight:700;color:#0f2a4a;margin-bottom:4px">${esc(p.name)}${p.ward_no ? ` · ${esc(p.ward_no)}` : ''}</div>
                <div style="display:grid;grid-template-columns:auto auto;gap:2px 10px">
                  <span style="color:#666">Demand</span><b>${money(p.demand)}</b>
                  <span style="color:#666">Collected</span><b>${money(p.collected)}</b>
                  <span style="color:#666">Outstanding</span><b style="color:#b3261e">${money(p.outstanding)}</b>
                  <span style="color:#666">Rate</span><b>${n(p.rate)}%</b>
                </div>
              </div>`)
            .addTo(map);
        });

        // parcel popup (+ open record)
        map.on('click', 'parcels-fill', (e) => {
          const p: any = e.features?.[0]?.properties; if (!p) return;
          const pop = new maplibregl.Popup({ closeButton: true, maxWidth: '260px' })
            .setLngLat(e.lngLat)
            .setHTML(`
              <div style="font-family:system-ui;font-size:13px">
                <div style="font-weight:700;color:#0f2a4a;margin-bottom:4px">${esc(p.property_id)}</div>
                <div style="display:grid;grid-template-columns:auto auto;gap:2px 10px;margin-bottom:8px">
                  <span style="color:#666">Owner</span><b>${esc(p.owner_name ?? '—')}</b>
                  <span style="color:#666">Usage</span><b>${esc(p.usage_type)}</b>
                  <span style="color:#666">Ward</span><b>${esc(p.ward_id ?? '—')}</b>
                </div>
                <button class="mp-open" style="width:100%;padding:6px;border:1px solid #0c4079;background:#10559a;color:#fff;border-radius:4px;font-size:12px;font-weight:600;cursor:pointer">Open full record →</button>
              </div>`)
            .addTo(map);
          const btn = pop.getElement()?.querySelector('.mp-open');
          btn?.addEventListener('click', () => { openRef.current?.(String(p.property_id)); pop.remove(); });
        });

        ['wards-fill', 'parcels-fill'].forEach(layer => {
          map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = 'pointer'; });
          map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
        });
      } catch {
        /* map data load failed — base map still shows */
      }
    });

    return () => { map.remove(); mapRef.current = null; readyRef.current = false; };
  }, []);

  // recolor on metric change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current || !map.getLayer('wards-fill')) return;
    map.setPaintProperty('wards-fill', 'fill-color', colorExpr(metric, breaksFor(metric, maxRef.current[metric])));
    buildLegend(metric);
  }, [metric]);

  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <div ref={ref} style={{ position: 'absolute', inset: 0 }} />

      {/* metric toggle */}
      <div style={{ position: 'absolute', zIndex: 1, top: 12, left: 12, background: '#fff',
                    padding: '10px 12px', borderRadius: 6, boxShadow: '0 1px 6px rgba(0,0,0,.18)', fontSize: 13 }}>
        <div style={{ fontWeight: 700, color: '#0f2a4a', marginBottom: 6 }}>Ward colour by</div>
        {(['outstanding', 'collected', 'rate'] as Metric[]).map(m => (
          <label key={m} style={{ display: 'block', cursor: 'pointer', marginBottom: 2 }}>
            <input type="radio" name="metric" checked={metric === m} onChange={() => setMetric(m)} style={{ marginRight: 6 }} />
            {METRIC_LABEL[m]}
          </label>
        ))}
        <div style={{ fontSize: 11, color: '#666', marginTop: 6, maxWidth: 180 }}>
          Click a ward for totals; click a parcel for its record.
        </div>
      </div>

      {/* legend */}
      {hasWards && legend.colors.length > 0 && (
        <div style={{ position: 'absolute', zIndex: 1, bottom: 24, left: 12, background: '#fff',
                      padding: '8px 12px', borderRadius: 6, boxShadow: '0 1px 6px rgba(0,0,0,.18)', fontSize: 12 }}>
          <div style={{ fontWeight: 700, color: '#0f2a4a', marginBottom: 4 }}>{METRIC_LABEL[metric]}</div>
          {legend.colors.map((c, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 1 }}>
              <span style={{ width: 16, height: 12, background: c, border: '1px solid #ccc', flexShrink: 0 }} />
              <span style={{ color: '#333' }}>{legend.labels[i]}</span>
            </div>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4, paddingTop: 4, borderTop: '1px solid #eee' }}>
            <span style={{ width: 16, height: 12, background: '#f59e0b', border: '1px solid #92400e', flexShrink: 0 }} />
            <span style={{ color: '#333' }}>Parcel</span>
          </div>
        </div>
      )}

      {!hasWards && (
        <div style={{ position: 'absolute', zIndex: 1, bottom: 24, left: 12, background: '#fff',
                      padding: '8px 12px', borderRadius: 6, boxShadow: '0 1px 6px rgba(0,0,0,.18)', fontSize: 12, color: '#666' }}>
          No ward geometry loaded yet — parcels only.
        </div>
      )}
    </div>
  );
}
