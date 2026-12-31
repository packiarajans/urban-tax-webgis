import { ReactNode, useState, useEffect } from 'react';
import { useAuth } from '../auth';
import type { Role } from '../types';

// ============================================================
// Govtech design tokens — municipal / official look.
// Conservative navy + civic blue, squared corners, clear labels.
// ============================================================
export const T = {
  navy:   '#0f2a4a',
  blue:   '#10559a',
  blueDk: '#0c4079',
  teal:   '#0e7c86',
  ink:    '#1f2937',
  sub:    '#5b6672',
  line:   '#cbd5e1',
  lineSoft: '#e6eaef',
  bg:     '#eef1f5',
  panel:  '#ffffff',
  danger: '#b3261e',
  ok:     '#15803d',
  warn:   '#b45309',
  radius: 4,
};

// ---- Buttons ---------------------------------------------------
type BtnKind = 'primary' | 'ghost' | 'danger' | 'subtle';
export function Btn({ kind = 'primary', children, disabled, onClick, type, title }:
  { kind?: BtnKind; children: ReactNode; disabled?: boolean;
    onClick?: () => void; type?: 'button' | 'submit'; title?: string }) {
  const base: React.CSSProperties = {
    padding: '7px 14px', borderRadius: T.radius, fontSize: 13, fontWeight: 600,
    cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.55 : 1,
    letterSpacing: 0.2, transition: 'background .12s',
  };
  const kinds: Record<BtnKind, React.CSSProperties> = {
    primary: { ...base, border: `1px solid ${T.blueDk}`, background: T.blue, color: '#fff' },
    danger:  { ...base, border: `1px solid ${T.danger}`, background: T.danger, color: '#fff' },
    ghost:   { ...base, border: `1px solid ${T.line}`, background: '#fff', color: T.ink },
    subtle:  { ...base, border: '1px solid transparent', background: 'transparent', color: T.blue,
               padding: '4px 8px', fontWeight: 600 },
  };
  return (
    <button type={type ?? 'button'} title={title} disabled={disabled} onClick={onClick} style={kinds[kind]}>
      {children}
    </button>
  );
}

// ---- Role gate -------------------------------------------------
export function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { can } = useAuth();
  return can(...roles) ? <>{children}</> : null;
}

// ---- Per-row edit / delete actions ----------------------------
export function RowActions({ onEdit, onDelete, canEdit, canDelete }:
  { onEdit?: () => void; onDelete?: () => void; canEdit?: boolean; canDelete?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', gap: 6 }}>
      {canEdit && onEdit && <Btn kind="ghost" onClick={onEdit}>Edit</Btn>}
      {canDelete && onDelete && <Btn kind="danger" onClick={onDelete}>Delete</Btn>}
    </span>
  );
}

// ---- Modal shell ----------------------------------------------
export function Modal({ title, onClose, children, width = 560 }:
  { title: string; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(15,42,74,.45)', zIndex: 1000,
               display: 'flex', alignItems: 'flex-start', justifyContent: 'center',
               padding: '6vh 16px', overflow: 'auto' }}>
      <div onClick={(e) => e.stopPropagation()}
        style={{ width, maxWidth: '100%', background: T.panel, borderRadius: T.radius,
                 boxShadow: '0 12px 40px rgba(0,0,0,.28)', overflow: 'hidden' }}>
        <div style={{ background: T.navy, color: '#fff', padding: '12px 18px',
                      fontSize: 15, fontWeight: 700, display: 'flex',
                      justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{title}</span>
          <button onClick={onClose} aria-label="Close"
            style={{ background: 'transparent', border: 'none', color: '#cbd5e1',
                     fontSize: 20, cursor: 'pointer', lineHeight: 1 }}>×</button>
        </div>
        <div style={{ padding: 18 }}>{children}</div>
      </div>
    </div>
  );
}

// ---- Confirm dialog -------------------------------------------
export function ConfirmDialog({ title, message, confirmLabel = 'Delete', onConfirm, onClose }:
  { title: string; message: string; confirmLabel?: string; onConfirm: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose} width={440}>
      <p style={{ margin: '0 0 18px', fontSize: 14, color: T.ink, lineHeight: 1.5 }}>{message}</p>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
        <Btn kind="danger" disabled={busy}
          onClick={async () => { setBusy(true); try { await onConfirm(); onClose(); } finally { setBusy(false); } }}>
          {busy ? 'Working…' : confirmLabel}
        </Btn>
      </div>
    </Modal>
  );
}

// ============================================================
// Field-driven form modal
// ============================================================
export type FieldType = 'text' | 'number' | 'date' | 'select' | 'textarea' | 'checkbox';
export interface FieldDef {
  name: string;
  label: string;
  type?: FieldType;
  options?: { value: string | number; label: string }[];
  required?: boolean;
  placeholder?: string;
  help?: string;
  half?: boolean;               // lay two fields side by side
  min?: number; max?: number; step?: number;
  disabled?: boolean;
}

type Values = Record<string, any>;

const labelStyle: React.CSSProperties = {
  display: 'block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase',
  letterSpacing: 0.4, color: T.sub, marginBottom: 4,
};
const inputStyle: React.CSSProperties = {
  width: '100%', padding: '8px 10px', border: `1px solid ${T.line}`,
  borderRadius: T.radius, fontSize: 14, boxSizing: 'border-box', background: '#fff', color: T.ink,
};

function coerce(fields: FieldDef[], v: Values): Values {
  const out: Values = {};
  for (const f of fields) {
    const raw = v[f.name];
    if (f.type === 'checkbox') { out[f.name] = !!raw; continue; }
    if (f.type === 'number') { out[f.name] = raw === '' || raw == null ? null : Number(raw); continue; }
    if (typeof raw === 'string') { out[f.name] = raw.trim() === '' ? null : raw.trim(); continue; }
    out[f.name] = raw ?? null;
  }
  return out;
}

export function FormModal({ title, fields, initial, submitLabel = 'Save', onSubmit, onClose, width = 600, note }:
  { title: string; fields: FieldDef[]; initial?: Values; submitLabel?: string; note?: ReactNode;
    onSubmit: (values: Values) => Promise<void>; onClose: () => void; width?: number }) {
  const seed: Values = {};
  for (const f of fields) seed[f.name] = initial?.[f.name] ?? (f.type === 'checkbox' ? false : '');
  const [vals, setVals] = useState<Values>(seed);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const set = (name: string, value: any) => setVals(s => ({ ...s, [name]: value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    for (const f of fields) {
      if (f.required && (vals[f.name] === '' || vals[f.name] == null)) {
        setErr(`“${f.label}” is required.`); return;
      }
    }
    setBusy(true);
    try {
      await onSubmit(coerce(fields, vals));
      onClose();
    } catch (e: any) {
      setErr(readableError(e));
      setBusy(false);
    }
  }

  return (
    <Modal title={title} onClose={onClose} width={width}>
      <form onSubmit={submit}>
        {note && <div style={{ fontSize: 12.5, color: T.sub, marginBottom: 14, lineHeight: 1.5 }}>{note}</div>}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 16 }}>
          {fields.map(f => (
            <div key={f.name} style={{ flex: f.half ? '1 1 46%' : '1 1 100%', minWidth: 180 }}>
              {f.type !== 'checkbox' && (
                <label style={labelStyle}>{f.label}{f.required && <span style={{ color: T.danger }}> *</span>}</label>
              )}
              {renderField(f, vals[f.name], (val) => set(f.name, val))}
              {f.help && <div style={{ fontSize: 11.5, color: T.sub, marginTop: 3 }}>{f.help}</div>}
            </div>
          ))}
        </div>
        {err && (
          <div style={{ background: '#fdecea', border: `1px solid ${T.danger}`, color: T.danger,
                        padding: '8px 12px', borderRadius: T.radius, fontSize: 13, marginBottom: 14 }}>
            {err}
          </div>
        )}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', borderTop: `1px solid ${T.lineSoft}`, paddingTop: 14 }}>
          <Btn kind="ghost" onClick={onClose}>Cancel</Btn>
          <Btn kind="primary" type="submit" disabled={busy}>{busy ? 'Saving…' : submitLabel}</Btn>
        </div>
      </form>
    </Modal>
  );
}

function renderField(f: FieldDef, value: any, onChange: (v: any) => void) {
  if (f.type === 'select') {
    return (
      <select value={value ?? ''} disabled={f.disabled} onChange={(e) => onChange(e.target.value)} style={inputStyle}>
        <option value="">— select —</option>
        {f.options?.map(o => <option key={String(o.value)} value={o.value}>{o.label}</option>)}
      </select>
    );
  }
  if (f.type === 'textarea') {
    return (
      <textarea value={value ?? ''} disabled={f.disabled} placeholder={f.placeholder}
        onChange={(e) => onChange(e.target.value)} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
    );
  }
  if (f.type === 'checkbox') {
    return (
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, color: T.ink, cursor: 'pointer', paddingTop: 6 }}>
        <input type="checkbox" checked={!!value} disabled={f.disabled} onChange={(e) => onChange(e.target.checked)} />
        {f.label}
      </label>
    );
  }
  return (
    <input type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'}
      value={value ?? ''} disabled={f.disabled} placeholder={f.placeholder}
      min={f.min} max={f.max} step={f.step}
      onChange={(e) => onChange(e.target.value)} style={inputStyle} />
  );
}

// PostgREST errors arrive as "PostgREST 4xx: {json}" — surface the message cleanly.
export function readableError(e: any): string {
  const raw = e?.message ?? String(e);
  const m = raw.match(/PostgREST \d+: (.*)$/s);
  if (m) {
    try {
      const j = JSON.parse(m[1]);
      if (j.message) return j.message + (j.details ? ` (${j.details})` : '');
    } catch { /* fall through */ }
    return m[1];
  }
  return raw;
}
