import { useEffect, useMemo, useState } from 'react';
import { data } from '../services/postgrest';
import { Page, Card, th, td } from '../components/ui';
import { Btn, RoleGate, RowActions, FormModal, ConfirmDialog, FieldDef, T } from '../components/forms';
import { VoiceButton } from '../components/VoiceButton';
import { useAuth } from '../auth';
import type { Owner } from '../types';

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const ownerFields: FieldDef[] = [
  { name: 'name', label: 'Owner name', required: true },
  { name: 'contact_phone', label: 'Phone', half: true, placeholder: '+91…' },
  { name: 'contact_email', label: 'Email', half: true, type: 'text', placeholder: 'name@example.com' },
  { name: 'govt_tax_id', label: 'Govt tax ID', half: true },
];

export default function Owners() {
  const { can } = useAuth();
  const canWrite = can('assessor', 'admin');
  const canDelete = can('admin');

  const [rows, setRows] = useState<Owner[]>([]);
  const [q, setQ] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Owner | null>(null);
  const [deleting, setDeleting] = useState<Owner | null>(null);

  const load = () => data.allOwners().then(setRows).catch(() => setErr('Could not load owners'));
  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const s = norm(q);
    if (!s) return rows;
    return rows.filter(r =>
      norm(r.name).includes(s) ||
      norm(r.contact_phone ?? '').includes(s) ||
      norm(r.govt_tax_id ?? '').includes(s));
  }, [rows, q]);

  return (
    <Page title="Owners"
      actions={<RoleGate roles={['assessor', 'admin']}>
        <Btn kind="primary" onClick={() => setCreating(true)}>+ New owner</Btn>
      </RoleGate>}>
      <Card>
        <p style={{ fontSize: 13, color: T.sub, marginTop: 0 }}>
          Central owner registry. Link an owner to a property from the property’s <b>Ownership</b> tab.
        </p>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
          <input placeholder="Search by name, phone, or tax ID…" value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ width: 320, maxWidth: '65%', padding: 9, border: `1px solid ${T.line}`, borderRadius: 4 }} />
          <VoiceButton onResult={setQ} title="Speak an owner name" />
        </div>
        {err && <div style={{ color: T.danger }}>{err}</div>}
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={th}>Name</th><th style={th}>Phone</th><th style={th}>Email</th>
              <th style={th}>Govt tax ID</th>{canWrite && <th style={th}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.owner_id}>
                <td style={td}>{r.name}</td>
                <td style={td}>{r.contact_phone ?? '—'}</td>
                <td style={td}>{r.contact_email ?? '—'}</td>
                <td style={td}>{r.govt_tax_id ?? '—'}</td>
                {canWrite && <td style={td}>
                  <RowActions canEdit={canWrite} canDelete={canDelete}
                    onEdit={() => setEditing(r)} onDelete={() => setDeleting(r)} />
                </td>}
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && !err && <div style={{ color: '#999', padding: 10 }}>No matching owners.</div>}
      </Card>

      {creating && (
        <FormModal title="New owner" fields={ownerFields} submitLabel="Create owner"
          onClose={() => setCreating(false)}
          onSubmit={async (v) => { await data.createOwner(v as any); await load(); }} />
      )}
      {editing && (
        <FormModal title={`Edit owner — ${editing.name}`} fields={ownerFields} initial={editing as any}
          onClose={() => setEditing(null)}
          onSubmit={async (v) => { await data.updateOwner(editing.owner_id, v as any); await load(); }} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete owner"
          message={`Delete “${deleting.name}”? This is blocked if the owner is still linked to any property.`}
          onClose={() => setDeleting(null)}
          onConfirm={async () => { await data.deleteOwner(deleting.owner_id); await load(); }} />
      )}
    </Page>
  );
}
