import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { data } from '../services/postgrest';
import { Page, Card, th, td } from '../components/ui';
import { Btn, RoleGate, RowActions, FormModal, ConfirmDialog, FieldDef, T } from '../components/forms';
import { VoiceButton } from '../components/VoiceButton';
import { useAuth } from '../auth';
import type { Property, Ward, UsageType } from '../types';

const USAGE: UsageType[] = ['residential', 'commercial', 'industrial', 'institutional', 'vacant'];
const LOCALITY = ['prime_commercial', 'residential', 'suburban', 'industrial_belt'];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export default function Properties() {
  const { can } = useAuth();
  const canWrite = can('assessor', 'admin');
  const canDelete = can('admin');

  const [rows, setRows] = useState<Property[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Property | null>(null);
  const [deleting, setDeleting] = useState<Property | null>(null);
  const nav = useNavigate();

  function onVoice(text: string) {
    setQ(text);
    const s = norm(text);
    const m = rows.filter(r =>
      norm(r.property_id).includes(s) || norm(r.owner_name ?? '').includes(s) || norm(r.upic ?? '').includes(s));
    if (m.length === 1) setTimeout(() => nav(`/properties/${m[0].property_id}`), 350);
  }

  const load = () => data.listProperties().then(setRows).catch(() => setErr('Could not load properties'));
  useEffect(() => {
    load();
    data.wards().then(setWards).catch(() => {});
    data.zones().then(setZones).catch(() => {});
  }, []);

  const wardOpts = wards.map(w => ({ value: w.ward_id, label: `${w.ward_id} — ${w.name}` }));
  const zoneOpts = zones.map(z => ({ value: z.zone_id, label: z.name }));

  const baseFields = (isEdit: boolean): FieldDef[] => [
    { name: 'property_id', label: 'Property ID', required: true, half: true, disabled: isEdit,
      placeholder: 'e.g. P-024', help: isEdit ? 'Primary key — cannot be changed.' : 'Unique identifier.' },
    { name: 'upic', label: 'UPIC', half: true, placeholder: 'Unique Property ID Code' },
    { name: 'owner_name', label: 'Owner (record name)', placeholder: 'As printed on the demand notice' },
    { name: 'usage_type', label: 'Usage type', type: 'select', required: true, half: true,
      options: USAGE.map(u => ({ value: u, label: u })) },
    { name: 'locality_class', label: 'Locality class', type: 'select', half: true,
      options: LOCALITY.map(l => ({ value: l, label: l.replace(/_/g, ' ') })) },
    { name: 'ward_id', label: 'Ward', type: 'select', half: true, options: wardOpts },
    { name: 'zone_id', label: 'Zone', type: 'select', half: true, options: zoneOpts },
    { name: 'built_up_area', label: 'Built-up area (m²)', type: 'number', half: true, min: 0, step: 0.01 },
    { name: 'plot_area', label: 'Plot area (m²)', type: 'number', half: true, min: 0, step: 0.01 },
    { name: 'street', label: 'Street', placeholder: 'Street / road name' },
    { name: 'address', label: 'Address', type: 'textarea' },
  ];

  const createFields: FieldDef[] = [
    ...baseFields(false),
    { name: 'lat', label: 'Latitude', type: 'number', half: true, step: 0.000001,
      placeholder: '13.0827', help: 'Places a temporary parcel marker.' },
    { name: 'lng', label: 'Longitude', type: 'number', half: true, step: 0.000001, placeholder: '80.2707' },
  ];

  const filtered = useMemo(() => {
    const s = norm(q);
    if (!s) return rows;
    return rows.filter(r =>
      norm(r.property_id).includes(s) ||
      norm(r.owner_name ?? '').includes(s) ||
      norm(r.upic ?? '').includes(s));
  }, [rows, q]);

  return (
    <Page title="Properties"
      actions={<RoleGate roles={['assessor', 'admin']}>
        <Btn kind="primary" onClick={() => setCreating(true)}>+ New property</Btn>
      </RoleGate>}>
      <Card>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
          <input placeholder="Search by ID, UPIC, or owner…" value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ width: 320, maxWidth: '65%', padding: 9, border: `1px solid ${T.line}`, borderRadius: 4 }} />
          <VoiceButton onResult={onVoice} title="Speak a property ID, UPIC or owner name" />
          <span style={{ fontSize: 12, color: T.sub }}>Speak an ID (“P 024”) or owner — jumps to the record if it's a single match.</span>
        </div>
        {err && <div style={{ color: T.danger }}>{err}</div>}
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={th}>Property ID</th><th style={th}>UPIC</th><th style={th}>Owner</th>
              <th style={th}>Usage</th><th style={th}>Locality</th><th style={th}>Ward</th>
              {canWrite && <th style={th}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.property_id}>
                <td style={td}><Link to={`/properties/${r.property_id}`}>{r.property_id}</Link></td>
                <td style={td}>{r.upic ?? '—'}</td>
                <td style={td}>{r.owner_name ?? '—'}</td>
                <td style={td}>{r.usage_type}</td>
                <td style={td}>{r.locality_class ?? '—'}</td>
                <td style={td}>{r.ward_id ?? '—'}</td>
                {canWrite && <td style={td}>
                  <RowActions canEdit={canWrite} canDelete={canDelete}
                    onEdit={() => setEditing(r)} onDelete={() => setDeleting(r)} />
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && !err && <div style={{ color: '#999', padding: 10 }}>No matching properties.</div>}
      </Card>

      {creating && (
        <FormModal title="New property" fields={createFields} submitLabel="Create property"
          note="A temporary parcel marker is placed from the lat/lng (Chennai centroid if left blank); the exact boundary can be drawn on the map later."
          onClose={() => setCreating(false)}
          onSubmit={async (v) => {
            await data.createProperty(v as any);
            await load();
          }} />
      )}

      {editing && (
        <FormModal title={`Edit property — ${editing.property_id}`} fields={baseFields(true)} initial={editing as any}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => {
            const { property_id, ...patch } = v;
            await data.updateProperty(editing.property_id, patch as any);
            await load();
          }} />
      )}

      {deleting && (
        <ConfirmDialog title="Delete property"
          message={`Delete ${deleting.property_id} and all its buildings, ownership, valuations, exemptions and assessments? This cannot be undone.`}
          onClose={() => setDeleting(null)}
          onConfirm={async () => { await data.deleteProperty(deleting.property_id); await load(); }} />
      )}
    </Page>
  );
}
