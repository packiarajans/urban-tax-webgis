import { useState } from 'react';
import { data } from '../services/postgrest';
import { users, authReset, AppRole } from '../services/api';
import { useAuth } from '../auth';

type Mode = 'signin' | 'register' | 'forgot';

export default function Login() {
  const { login } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');

  return (
    <div style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', background: '#0f2a4a', padding: 16 }}>
      <div style={{ width: 360, maxWidth: '100%', padding: 30, background: '#fff', borderRadius: 8,
                    boxShadow: '0 12px 44px rgba(0,0,0,.35)' }}>
        <h2 style={{ margin: '0 0 2px', color: '#0f2a4a' }}>Urban Tax WebGIS</h2>
        <p style={{ margin: '0 0 18px', color: '#5b6672', fontSize: 12.5, textTransform: 'uppercase', letterSpacing: 1 }}>
          Municipal Property Tax
        </p>

        <div style={{ display: 'flex', gap: 6, marginBottom: 18 }}>
          {(['signin', 'register', 'forgot'] as Mode[]).map(m => (
            <button key={m} onClick={() => setMode(m)}
              style={{ flex: 1, padding: '7px 4px', fontSize: 12.5, cursor: 'pointer', borderRadius: 4,
                       border: `1px solid ${mode === m ? '#0c4079' : '#cbd5e1'}`,
                       background: mode === m ? '#10559a' : '#fff', color: mode === m ? '#fff' : '#1f2937', fontWeight: 600 }}>
              {m === 'signin' ? 'Sign in' : m === 'register' ? 'Register' : 'Forgot'}
            </button>
          ))}
        </div>

        {mode === 'signin' && <SignIn onLogin={login} />}
        {mode === 'register' && <Register onDone={() => setMode('signin')} />}
        {mode === 'forgot' && <Forgot onDone={() => setMode('signin')} />}
      </div>
    </div>
  );
}

function SignIn({ onLogin }: { onLogin: (a: any) => void }) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { onLogin(await data.login(username, password)); }
    catch { setError('Invalid username or password, or the account is not yet approved.'); }
    finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit}>
      <Label>Username</Label>
      <input value={username} onChange={e => setUsername(e.target.value)} style={inp} />
      <Label>Password</Label>
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} style={inp} />
      {error && <Err>{error}</Err>}
      <Primary busy={busy}>{busy ? 'Signing in…' : 'Sign in'}</Primary>
    </form>
  );
}

function Register({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({ username: '', full_name: '', email: '', phone: '', password: '', requested_role: 'viewer' as AppRole });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: any) => setForm(s => ({ ...s, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setMsg(null);
    try {
      const r = await users.register(form);
      setMsg(r.message);
    } catch (e: any) { setError(e.message ?? 'Registration failed'); }
    finally { setBusy(false); }
  }
  if (msg) return (
    <div>
      <div style={{ background: '#e6f4ec', border: '1px solid #15803d', color: '#15803d', padding: 12, borderRadius: 4, fontSize: 13, marginBottom: 14 }}>{msg}</div>
      <Primary onClick={onDone}>Back to sign in</Primary>
    </div>
  );
  return (
    <form onSubmit={submit}>
      <Label>Username *</Label>
      <input value={form.username} onChange={set('username')} style={inp} required />
      <Label>Full name</Label>
      <input value={form.full_name} onChange={set('full_name')} style={inp} />
      <Label>Email</Label>
      <input type="email" value={form.email} onChange={set('email')} style={inp} />
      <Label>Phone</Label>
      <input value={form.phone} onChange={set('phone')} style={inp} />
      <Label>Requested role</Label>
      <select value={form.requested_role} onChange={set('requested_role')} style={inp}>
        <option value="viewer">Viewer (read-only)</option>
        <option value="assessor">Assessor (edit)</option>
        <option value="admin">Admin</option>
      </select>
      <Label>Password *</Label>
      <input type="password" value={form.password} onChange={set('password')} style={inp} required />
      {error && <Err>{error}</Err>}
      <Primary busy={busy}>{busy ? 'Submitting…' : 'Request account'}</Primary>
      <p style={{ fontSize: 12, color: '#5b6672', marginTop: 10, marginBottom: 0 }}>
        New accounts require admin approval before you can sign in.
      </p>
    </form>
  );
}

function Forgot({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [otp, setOtp] = useState('');
  const [newpw, setNewpw] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function request(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setInfo(null);
    try {
      const r = await authReset.forgot(identifier, channel);
      setInfo(r.sent_to ? `A one-time code was sent to ${r.sent_to}.` : (r.message ?? 'If the account exists, a code was sent.'));
      if (r.dev_otp) setInfo(i => `${i}  (dev code: ${r.dev_otp})`);
      setStep('reset');
    } catch (e: any) { setError(e.message ?? 'Could not send code'); }
    finally { setBusy(false); }
  }
  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const r = await authReset.reset(identifier, otp, newpw);
      setInfo(r.message); setError(null);
      setTimeout(onDone, 1200);
    } catch (e: any) { setError(e.message ?? 'Reset failed'); }
    finally { setBusy(false); }
  }

  return step === 'request' ? (
    <form onSubmit={request}>
      <Label>Username or email</Label>
      <input value={identifier} onChange={e => setIdentifier(e.target.value)} style={inp} required />
      <Label>Send code via</Label>
      <select value={channel} onChange={e => setChannel(e.target.value as any)} style={inp}>
        <option value="email">Email</option>
        <option value="sms">Mobile (SMS)</option>
      </select>
      {error && <Err>{error}</Err>}
      <Primary busy={busy}>{busy ? 'Sending…' : 'Send OTP'}</Primary>
    </form>
  ) : (
    <form onSubmit={reset}>
      {info && <div style={{ background: '#eef4fb', border: '1px solid #10559a', color: '#0c4079', padding: 10, borderRadius: 4, fontSize: 12.5, marginBottom: 12 }}>{info}</div>}
      <Label>6-digit code</Label>
      <input value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} style={inp} inputMode="numeric" placeholder="123456" />
      <Label>New password</Label>
      <input type="password" value={newpw} onChange={e => setNewpw(e.target.value)} style={inp} />
      {error && <Err>{error}</Err>}
      <Primary busy={busy}>{busy ? 'Updating…' : 'Reset password'}</Primary>
      <button type="button" onClick={() => setStep('request')}
        style={{ marginTop: 8, width: '100%', padding: 8, border: '1px solid #cbd5e1', borderRadius: 4, background: '#fff', cursor: 'pointer', fontSize: 13 }}>
        ← Request a new code
      </button>
    </form>
  );
}

// ---- shared bits ----
function Label({ children }: { children: React.ReactNode }) {
  return <label style={{ fontSize: 12, color: '#5b6672', fontWeight: 600 }}>{children}</label>;
}
function Err({ children }: { children: React.ReactNode }) {
  return <div style={{ color: '#b3261e', fontSize: 13, margin: '2px 0 10px' }}>{children}</div>;
}
function Primary({ children, busy, onClick }: { children: React.ReactNode; busy?: boolean; onClick?: () => void }) {
  return (
    <button type={onClick ? 'button' : 'submit'} disabled={busy} onClick={onClick}
      style={{ width: '100%', padding: 10, border: '1px solid #0c4079', borderRadius: 4,
               background: '#10559a', color: '#fff', fontWeight: 600, cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.6 : 1 }}>
      {children}
    </button>
  );
}
const inp: React.CSSProperties = { width: '100%', padding: 9, margin: '4px 0 12px', boxSizing: 'border-box', border: '1px solid #cbd5e1', borderRadius: 4, fontSize: 14 };
