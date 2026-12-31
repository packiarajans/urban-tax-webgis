import { useEffect, useState } from 'react';
import { Page, Card, th, td } from '../components/ui';
import { Btn, FormModal, ConfirmDialog, FieldDef, T } from '../components/forms';
import { users as usersApi, AppUser, AppRole } from '../services/api';

const ROLE_OPTS = [
  { value: 'viewer', label: 'Viewer (read-only)' },
  { value: 'assessor', label: 'Assessor (edit)' },
  { value: 'admin', label: 'Admin (full)' },
];

function StatusBadge({ s }: { s: AppUser['status'] }) {
  const c = s === 'active' ? T.ok : s === 'pending' ? T.warn : T.danger;
  return <span style={{ color: '#fff', background: c, borderRadius: 4, padding: '1px 8px', fontSize: 12, textTransform: 'capitalize' }}>{s}</span>;
}

type Modal =
  | { k: 'approve'; u: AppUser } | { k: 'role'; u: AppUser }
  | { k: 'password'; u: AppUser } | { k: 'disable'; u: AppUser } | null;

export default function Users() {
  const [rows, setRows] = useState<AppUser[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);

  const load = () => usersApi.list().then(setRows).catch(e => setErr(e.message ?? 'Could not load users (admin only).'));
  useEffect(() => { load(); }, []);
  const close = () => setModal(null);
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 2500); };

  const roleField = (): FieldDef[] =>
    [{ name: 'app_role', label: 'Role', type: 'select', required: true, options: ROLE_OPTS }];

  return (
    <Page title="User Management">
      {err && <Card><span style={{ color: T.danger }}>{err}</span></Card>}
      {msg && <Card><span style={{ color: T.ok, fontSize: 13 }}>{msg}</span></Card>}

      <Card>
        <p style={{ fontSize: 13, color: T.sub, marginTop: 0 }}>
          Approve new registrations, set roles, enable/disable accounts, and reset passwords.
          Pending accounts cannot sign in until approved.
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={th}>Username</th><th style={th}>Name</th><th style={th}>Contact</th>
              <th style={th}>Role</th><th style={th}>Status</th><th style={th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(u => (
              <tr key={u.user_id}>
                <td style={td}>{u.username}</td>
                <td style={td}>{u.full_name ?? '—'}</td>
                <td style={td}>
                  {u.email ?? '—'}{u.phone ? <div style={{ color: T.sub, fontSize: 12 }}>{u.phone}</div> : null}
                </td>
                <td style={td}>
                  {u.app_role}
                  {u.status === 'pending' && u.requested_role && u.requested_role !== u.app_role &&
                    <div style={{ color: T.sub, fontSize: 11 }}>req: {u.requested_role}</div>}
                </td>
                <td style={td}><StatusBadge s={u.status} /></td>
                <td style={td}>
                  <span style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                    {u.status === 'pending' && <>
                      <Btn kind="primary" onClick={() => setModal({ k: 'approve', u })}>Approve</Btn>
                      <Btn kind="danger" onClick={() => setModal({ k: 'disable', u })}>Reject</Btn>
                    </>}
                    {u.status === 'active' && <>
                      <Btn kind="ghost" onClick={() => setModal({ k: 'role', u })}>Role</Btn>
                      <Btn kind="ghost" onClick={() => setModal({ k: 'password', u })}>Reset pw</Btn>
                      <Btn kind="danger" onClick={() => setModal({ k: 'disable', u })}>Disable</Btn>
                    </>}
                    {u.status === 'disabled' &&
                      <Btn kind="ghost" onClick={async () => { await usersApi.enable(u.user_id); flash('Account enabled'); load(); }}>Enable</Btn>}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && !err && <div style={{ color: '#999', padding: 10 }}>No users.</div>}
      </Card>

      {modal?.k === 'approve' && (
        <FormModal title={`Approve ${modal.u.username}`} submitLabel="Approve"
          fields={roleField()} initial={{ app_role: modal.u.requested_role ?? 'viewer' }}
          note="Set the role this account will have once active."
          onClose={close}
          onSubmit={async (v) => { await usersApi.approve(modal.u.user_id, v.app_role as AppRole); flash('User approved'); load(); }} />
      )}
      {modal?.k === 'role' && (
        <FormModal title={`Change role — ${modal.u.username}`} submitLabel="Update role"
          fields={roleField()} initial={{ app_role: modal.u.app_role }}
          onClose={close}
          onSubmit={async (v) => { await usersApi.changeRole(modal.u.user_id, v.app_role as AppRole); flash('Role updated'); load(); }} />
      )}
      {modal?.k === 'password' && (
        <FormModal title={`Reset password — ${modal.u.username}`} submitLabel="Set password"
          fields={[{ name: 'new_password', label: 'New password', required: true, help: 'At least 6 characters. Share it with the user securely.' }]}
          onClose={close}
          onSubmit={async (v) => { await usersApi.setPassword(modal.u.user_id, String(v.new_password)); flash('Password reset'); }} />
      )}
      {modal?.k === 'disable' && (
        <ConfirmDialog title={modal.u.status === 'pending' ? 'Reject registration' : 'Disable account'}
          message={`${modal.u.status === 'pending' ? 'Reject' : 'Disable'} “${modal.u.username}”? They will not be able to sign in.`}
          confirmLabel={modal.u.status === 'pending' ? 'Reject' : 'Disable'}
          onClose={close}
          onConfirm={async () => { await usersApi.disable(modal.u.user_id); flash('Account disabled'); load(); }} />
      )}
    </Page>
  );
}
