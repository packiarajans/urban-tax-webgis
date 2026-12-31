import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { data } from '../services/postgrest';
import { Page, Card, Field, Badge, money, th, td } from '../components/ui';
import { Btn, RoleGate, RowActions, FormModal, ConfirmDialog, FieldDef, T } from '../components/forms';
import { useAuth } from '../auth';
import type {
  PropertyFull, Building, Exemption, Valuation, PropertyOwner, Owner, Ward, UsageType,
} from '../types';

type Tab = 'spatial' | 'physical' | 'ownership' | 'valuation' | 'billing';
const TABS: Tab[] = ['spatial', 'physical', 'ownership', 'valuation', 'billing'];

const USAGE: UsageType[] = ['residential', 'commercial', 'industrial', 'institutional', 'vacant'];
const LOCALITY = ['prime_commercial', 'residential', 'suburban', 'industrial_belt'];
const STRUCTURE = ['rcc', 'tiled', 'temporary'];
const CONDITION = ['good', 'average', 'dilapidated'];
const OCCUPANCY = ['self', 'rented', 'vacant'];
const OWNERSHIP = ['sole', 'joint', 'lease'];
const EXEMPT_KINDS = ['senior_citizen', 'green_building', 'non_profit', 'differently_abled', 'other'];
const VAL_METHODS = ['uav', 'arv', 'capital'];

const sel = (arr: string[]) => arr.map(v => ({ value: v, label: v.replace(/_/g, ' ') }));

// which modal is open, if any
type Modal =
  | { k: 'prop-edit' }
  | { k: 'bld-new' } | { k: 'bld-edit'; row: Building } | { k: 'bld-del'; row: Building }
  | { k: 'own-new' } | { k: 'own-edit'; row: PropertyOwner } | { k: 'own-del'; row: PropertyOwner }
  | { k: 'exm-new' } | { k: 'exm-edit'; row: Exemption } | { k: 'exm-del'; row: Exemption }
  | { k: 'val-new' } | { k: 'val-edit'; row: Valuation } | { k: 'val-del'; row: Valuation }
  | null;

export default function PropertyDetail() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const canWrite = can('assessor', 'admin');
  const canDelete = can('admin');

  const [tab, setTab] = useState<Tab>('spatial');
  const [p, setP] = useState<PropertyFull | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [owners, setOwners] = useState<PropertyOwner[]>([]);
  const [exemptions, setExemptions] = useState<Exemption[]>([]);
  const [valuations, setValuations] = useState<Valuation[]>([]);
  const [allOwners, setAllOwners] = useState<Owner[]>([]);
  const [wards, setWards] = useState<Ward[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);

  const reloadProp = useCallback(() =>
    data.getPropertyFull(id).then(r => setP(r ?? null)).catch(() => setErr('Could not load property')), [id]);
  const reloadBld = useCallback(() => data.buildings(id).then(setBuildings).catch(() => {}), [id]);
  const reloadOwn = useCallback(() => data.ownersFor(id).then(setOwners).catch(() => {}), [id]);
  const reloadExm = useCallback(() => data.exemptions(id).then(setExemptions).catch(() => {}), [id]);
  const reloadVal = useCallback(() => data.valuations(id).then(setValuations).catch(() => {}), [id]);

  useEffect(() => {
    setErr(null);
    reloadProp(); reloadBld(); reloadOwn(); reloadExm(); reloadVal();
    data.allOwners().then(setAllOwners).catch(() => {});
    data.wards().then(setWards).catch(() => {});
    data.zones().then(setZones).catch(() => {});
  }, [id, reloadProp, reloadBld, reloadOwn, reloadExm, reloadVal]);

  const close = () => setModal(null);

  if (err) return <Page title={id}><Card><span style={{ color: T.danger }}>{err}</span></Card></Page>;
  if (!p) return <Page title={id}><Card>Loading…</Card></Page>;

  // ---- field definitions ----
  const propFields: FieldDef[] = [
    { name: 'upic', label: 'UPIC', half: true },
    { name: 'owner_name', label: 'Owner (record name)', half: true },
    { name: 'usage_type', label: 'Usage type', type: 'select', required: true, half: true, options: sel(USAGE) },
    { name: 'locality_class', label: 'Locality class', type: 'select', half: true, options: sel(LOCALITY) },
    { name: 'ward_id', label: 'Ward', type: 'select', half: true,
      options: wards.map(w => ({ value: w.ward_id, label: `${w.ward_id} — ${w.name}` })) },
    { name: 'zone_id', label: 'Zone', type: 'select', half: true,
      options: zones.map(z => ({ value: z.zone_id, label: z.name })) },
    { name: 'plot_area', label: 'Plot area (m²)', type: 'number', half: true, min: 0, step: 0.01 },
    { name: 'street', label: 'Street', half: true },
    { name: 'address', label: 'Address', type: 'textarea' },
    { name: 'dist_major_road_m', label: 'Dist. major road (m)', type: 'number', half: true, min: 0, step: 0.1 },
    { name: 'dist_transit_hub_m', label: 'Dist. transit hub (m)', type: 'number', half: true, min: 0, step: 0.1 },
    { name: 'dist_amenity_m', label: 'Dist. amenity (m)', type: 'number', half: true, min: 0, step: 0.1 },
    { name: 'water_conn_no', label: 'Water connection no.', half: true },
    { name: 'electricity_conn_no', label: 'Electricity connection no.', half: true },
  ];

  const bldFields: FieldDef[] = [
    { name: 'structure_type', label: 'Structure type', type: 'select', half: true, options: sel(STRUCTURE) },
    { name: 'usage_type', label: 'Usage', type: 'select', half: true, options: sel(USAGE) },
    { name: 'carpet_area', label: 'Carpet area (m²)', type: 'number', half: true, min: 0, step: 0.01 },
    { name: 'built_up_area', label: 'Built-up area (m²)', type: 'number', half: true, min: 0, step: 0.01 },
    { name: 'plinth_area', label: 'Plinth area (m²)', type: 'number', half: true, min: 0, step: 0.01 },
    { name: 'floors', label: 'Floors', type: 'number', half: true, min: 0 },
    { name: 'year_built', label: 'Year built', type: 'number', half: true, min: 1800, max: 2100 },
    { name: 'condition', label: 'Condition', type: 'select', half: true, options: sel(CONDITION) },
    { name: 'occupancy', label: 'Occupancy', type: 'select', half: true, options: sel(OCCUPANCY) },
  ];

  const ownFields: FieldDef[] = [
    { name: 'owner_id', label: 'Owner', type: 'select', required: true,
      options: allOwners.map(o => ({ value: o.owner_id, label: o.name })),
      help: allOwners.length === 0 ? 'No owners yet — add one on the Owners page first.' : undefined },
    { name: 'ownership_type', label: 'Ownership type', type: 'select', half: true, options: sel(OWNERSHIP) },
    { name: 'share_pct', label: 'Share %', type: 'number', half: true, min: 0, max: 100, step: 0.01 },
    { name: 'title_deed_no', label: 'Title deed no.', half: true },
    { name: 'registration_date', label: 'Registration date', type: 'date', half: true },
    { name: 'is_current', label: 'Current owner', type: 'checkbox' },
    { name: 'encumbrance', label: 'Encumbrance', type: 'textarea' },
  ];

  const exmFields: FieldDef[] = [
    { name: 'kind', label: 'Exemption kind', type: 'select', required: true, half: true, options: sel(EXEMPT_KINDS) },
    { name: 'percent', label: 'Rebate %', type: 'number', half: true, min: 0, max: 100, step: 0.01 },
    { name: 'valid_from', label: 'Valid from', type: 'date', half: true },
    { name: 'valid_to', label: 'Valid to', type: 'date', half: true },
    { name: 'notes', label: 'Notes', type: 'textarea' },
  ];

  const valFields: FieldDef[] = [
    { name: 'financial_year', label: 'Financial year', required: true, half: true, placeholder: '2026-2027' },
    { name: 'method', label: 'Method', type: 'select', half: true, options: sel(VAL_METHODS) },
    { name: 'uav', label: 'UAV (per m²)', type: 'number', half: true, min: 0, step: 0.01 },
    { name: 'arv', label: 'Annual Rental Value', type: 'number', half: true, min: 0, step: 0.01 },
    { name: 'capital_value', label: 'Capital / market value', type: 'number', half: true, min: 0, step: 0.01 },
  ];

  const withProp = (v: any) => ({ ...v, property_id: id });

  return (
    <Page title={`${p.property_id}${p.upic ? ` · ${p.upic}` : ''}`}
      actions={<Link to="/properties" style={{ fontSize: 13 }}>← All properties</Link>}>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
        {TABS.map(t => (
          <button key={t} onClick={() => setTab(t)}
            style={{ padding: '7px 14px', border: `1px solid ${tab === t ? T.blueDk : T.line}`, borderRadius: 4,
                     cursor: 'pointer', textTransform: 'capitalize', fontSize: 13,
                     background: tab === t ? T.blue : '#fff', color: tab === t ? '#fff' : T.ink }}>
            {t}
          </button>
        ))}
      </div>

      {/* ---------------- Spatial ---------------- */}
      {tab === 'spatial' && (
        <Card title="Spatial & geographic">
          <RoleGate roles={['assessor', 'admin']}>
            <div style={{ textAlign: 'right', marginBottom: 8 }}>
              <Btn kind="ghost" onClick={() => setModal({ k: 'prop-edit' })}>Edit attributes</Btn>
            </div>
          </RoleGate>
          <Field k="Owner (record)" v={p.owner_name} />
          <Field k="Address" v={p.address} />
          <Field k="Street" v={p.street} />
          <Field k="Ward" v={p.ward_name ?? p.ward_id} />
          <Field k="Zone" v={p.zone_name ?? p.zone_id} />
          <Field k="Locality class" v={p.locality_class} />
          <Field k="Usage type" v={p.usage_type} />
          <Field k="Plot area" v={p.plot_area ? `${p.plot_area} m²` : '—'} />
          <Field k="Dist. to major road" v={p.dist_major_road_m ? `${p.dist_major_road_m} m` : '—'} />
          <Field k="Dist. to transit hub" v={p.dist_transit_hub_m ? `${p.dist_transit_hub_m} m` : '—'} />
          <Field k="Dist. to amenity" v={p.dist_amenity_m ? `${p.dist_amenity_m} m` : '—'} />
          <Field k="Water connection" v={p.water_conn_no} />
          <Field k="Electricity connection" v={p.electricity_conn_no} />
        </Card>
      )}

      {/* ---------------- Physical / buildings ---------------- */}
      {tab === 'physical' && (
        <Card title="Physical & building characteristics">
          <RoleGate roles={['assessor', 'admin']}>
            <div style={{ textAlign: 'right', marginBottom: 8 }}>
              <Btn kind="primary" onClick={() => setModal({ k: 'bld-new' })}>+ Add building</Btn>
            </div>
          </RoleGate>
          {buildings.length === 0 && <div style={{ color: '#999' }}>No building records.</div>}
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            {buildings.length > 0 && <thead><tr>
              <th style={th}>Structure</th><th style={th}>Usage</th><th style={th}>Built-up</th>
              <th style={th}>Floors</th><th style={th}>Year</th><th style={th}>Condition</th>
              <th style={th}>Occupancy</th>{canWrite && <th style={th}>Actions</th>}
            </tr></thead>}
            <tbody>
              {buildings.map(b => (
                <tr key={b.building_id}>
                  <td style={td}>{b.structure_type ?? '—'}</td>
                  <td style={td}>{b.usage_type ?? '—'}</td>
                  <td style={td}>{b.built_up_area ? `${b.built_up_area} m²` : '—'}</td>
                  <td style={td}>{b.floors ?? '—'}</td>
                  <td style={td}>{b.year_built ?? '—'}</td>
                  <td style={td}>{b.condition ?? '—'}</td>
                  <td style={td}>{b.occupancy ?? '—'}</td>
                  {canWrite && <td style={td}>
                    <RowActions canEdit={canWrite} canDelete={canDelete}
                      onEdit={() => setModal({ k: 'bld-edit', row: b })}
                      onDelete={() => setModal({ k: 'bld-del', row: b })} />
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* ---------------- Ownership + exemptions ---------------- */}
      {tab === 'ownership' && (
        <>
          <Card title="Ownership & legal">
            <RoleGate roles={['assessor', 'admin']}>
              <div style={{ textAlign: 'right', marginBottom: 8, display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                <Link to="/owners" style={{ fontSize: 12, alignSelf: 'center' }}>Manage owner registry →</Link>
                <Btn kind="primary" onClick={() => setModal({ k: 'own-new' })}>+ Link owner</Btn>
              </div>
            </RoleGate>
            {owners.length === 0 && <div style={{ color: '#999' }}>No ownership records.</div>}
            {owners.map((row) => (
              <div key={row.id} style={{ marginBottom: 12, paddingBottom: 8, borderBottom: `1px solid ${T.lineSoft}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 14 }}>{row.owners?.name ?? `Owner #${row.owner_id}`}</strong>
                  {canWrite && <RowActions canEdit={canWrite} canDelete={canDelete}
                    onEdit={() => setModal({ k: 'own-edit', row })}
                    onDelete={() => setModal({ k: 'own-del', row })} />}
                </div>
                <Field k="Phone" v={row.owners?.contact_phone} />
                <Field k="Email" v={row.owners?.contact_email} />
                <Field k="Ownership type" v={row.ownership_type} />
                <Field k="Share %" v={row.share_pct} />
                <Field k="Title deed" v={row.title_deed_no} />
                <Field k="Registered" v={row.registration_date} />
                <Field k="Current" v={row.is_current ? 'Yes' : 'No'} />
              </div>
            ))}
          </Card>

          <Card title="Exemptions & concessions">
            <RoleGate roles={['assessor', 'admin']}>
              <div style={{ textAlign: 'right', marginBottom: 8 }}>
                <Btn kind="primary" onClick={() => setModal({ k: 'exm-new' })}>+ Add exemption</Btn>
              </div>
            </RoleGate>
            {exemptions.length === 0 && <div style={{ color: '#999', fontSize: 13 }}>None.</div>}
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              {exemptions.length > 0 && <thead><tr>
                <th style={th}>Kind</th><th style={th}>Rebate %</th><th style={th}>Valid</th>
                <th style={th}>Notes</th>{canWrite && <th style={th}>Actions</th>}
              </tr></thead>}
              <tbody>
                {exemptions.map(e => (
                  <tr key={e.exemption_id}>
                    <td style={td}>{e.kind.replace(/_/g, ' ')}</td>
                    <td style={td}>{e.percent ?? 0}%</td>
                    <td style={td}>{(e.valid_from ?? '—') + ' → ' + (e.valid_to ?? '—')}</td>
                    <td style={td}>{e.notes ?? '—'}</td>
                    {canWrite && <td style={td}>
                      <RowActions canEdit={canWrite} canDelete={canDelete}
                        onEdit={() => setModal({ k: 'exm-edit', row: e })}
                        onDelete={() => setModal({ k: 'exm-del', row: e })} />
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}

      {/* ---------------- Valuation ---------------- */}
      {tab === 'valuation' && (
        <Card title="Financial & valuation">
          <RoleGate roles={['assessor', 'admin']}>
            <div style={{ textAlign: 'right', marginBottom: 8 }}>
              <Btn kind="primary" onClick={() => setModal({ k: 'val-new' })}>+ Add valuation</Btn>
            </div>
          </RoleGate>
          <Field k="Latest UAV (per m²)" v={money(p.uav)} />
          <Field k="Annual Rental Value" v={money(p.arv)} />
          <Field k="Capital / market value" v={money(p.capital_value)} />
          <h4 style={{ margin: '14px 0 4px', fontSize: 13 }}>History</h4>
          {valuations.length === 0 && <div style={{ color: '#999', fontSize: 13 }}>No valuations recorded.</div>}
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            {valuations.length > 0 && <thead><tr>
              <th style={th}>Year</th><th style={th}>Method</th><th style={th}>UAV</th>
              <th style={th}>ARV</th><th style={th}>Capital</th>{canWrite && <th style={th}>Actions</th>}
            </tr></thead>}
            <tbody>
              {valuations.map(v => (
                <tr key={v.valuation_id}>
                  <td style={td}>{v.financial_year}</td>
                  <td style={td}>{v.method ?? '—'}</td>
                  <td style={td}>{money(v.uav)}</td>
                  <td style={td}>{money(v.arv)}</td>
                  <td style={td}>{money(v.capital_value)}</td>
                  {canWrite && <td style={td}>
                    <RowActions canEdit={canWrite} canDelete={canDelete}
                      onEdit={() => setModal({ k: 'val-edit', row: v })}
                      onDelete={() => setModal({ k: 'val-del', row: v })} />
                  </td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* ---------------- Billing (read-only) ---------------- */}
      {tab === 'billing' && (
        <Card title={`Billing ${p.tax_year ? `(${p.tax_year})` : ''}`}>
          <Field k="Assessed tax" v={money(p.tax_amount)} />
          <Field k="Arrears" v={money(p.arrears)} />
          <Field k="Penalty" v={money(p.penalty)} />
          <Field k="Paid" v={money(p.paid_amount)} />
          <Field k="Due" v={money(p.due_amount)} />
          <Field k="Status" v={<Badge status={p.status} />} />
          <div style={{ marginTop: 12 }}>
            <Link to="/billing" style={{ fontSize: 13 }}>Go to Billing to record a payment →</Link>
          </div>
        </Card>
      )}

      {/* ================= Modals ================= */}
      {modal?.k === 'prop-edit' && (
        <FormModal title={`Edit property — ${p.property_id}`} fields={propFields} initial={p as any}
          onClose={close} onSubmit={async (v) => { await data.updateProperty(id, v as any); await reloadProp(); }} />
      )}

      {modal?.k === 'bld-new' && (
        <FormModal title="Add building" fields={bldFields} submitLabel="Add building" onClose={close}
          onSubmit={async (v) => { await data.createBuilding(withProp(v)); await reloadBld(); }} />
      )}
      {modal?.k === 'bld-edit' && (
        <FormModal title="Edit building" fields={bldFields} initial={modal.row as any} onClose={close}
          onSubmit={async (v) => { await data.updateBuilding(modal.row.building_id, v as any); await reloadBld(); }} />
      )}
      {modal?.k === 'bld-del' && (
        <ConfirmDialog title="Delete building" message="Delete this building record?"
          onClose={close} onConfirm={async () => { await data.deleteBuilding(modal.row.building_id); await reloadBld(); }} />
      )}

      {modal?.k === 'own-new' && (
        <FormModal title="Link owner to property" fields={ownFields} submitLabel="Link owner" onClose={close}
          initial={{ is_current: true, share_pct: 100 }}
          onSubmit={async (v) => { await data.createPropertyOwner(withProp(v)); await reloadOwn(); }} />
      )}
      {modal?.k === 'own-edit' && (
        <FormModal title="Edit ownership" fields={ownFields} initial={modal.row as any} onClose={close}
          onSubmit={async (v) => { await data.updatePropertyOwner(modal.row.id, v as any); await reloadOwn(); }} />
      )}
      {modal?.k === 'own-del' && (
        <ConfirmDialog title="Remove ownership link"
          message={`Remove ${modal.row.owners?.name ?? 'this owner'} from the property?`}
          onClose={close} onConfirm={async () => { await data.deletePropertyOwner(modal.row.id); await reloadOwn(); }} />
      )}

      {modal?.k === 'exm-new' && (
        <FormModal title="Add exemption" fields={exmFields} submitLabel="Add exemption" onClose={close}
          onSubmit={async (v) => { await data.createExemption(withProp(v)); await reloadExm(); }} />
      )}
      {modal?.k === 'exm-edit' && (
        <FormModal title="Edit exemption" fields={exmFields} initial={modal.row as any} onClose={close}
          onSubmit={async (v) => { await data.updateExemption(modal.row.exemption_id, v as any); await reloadExm(); }} />
      )}
      {modal?.k === 'exm-del' && (
        <ConfirmDialog title="Delete exemption" message="Delete this exemption?"
          onClose={close} onConfirm={async () => { await data.deleteExemption(modal.row.exemption_id); await reloadExm(); }} />
      )}

      {modal?.k === 'val-new' && (
        <FormModal title="Add valuation" fields={valFields} submitLabel="Add valuation" onClose={close}
          note="One valuation per financial year (a duplicate year is rejected by the database)."
          onSubmit={async (v) => { await data.createValuation(withProp(v)); await reloadVal(); await reloadProp(); }} />
      )}
      {modal?.k === 'val-edit' && (
        <FormModal title="Edit valuation" fields={valFields} initial={modal.row as any} onClose={close}
          onSubmit={async (v) => { await data.updateValuation(modal.row.valuation_id, v as any); await reloadVal(); await reloadProp(); }} />
      )}
      {modal?.k === 'val-del' && (
        <ConfirmDialog title="Delete valuation" message={`Delete the ${modal.row.financial_year} valuation?`}
          onClose={close} onConfirm={async () => { await data.deleteValuation(modal.row.valuation_id); await reloadVal(); await reloadProp(); }} />
      )}
    </Page>
  );
}
