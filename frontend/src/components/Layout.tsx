import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';

const links = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/map', label: 'Map Explorer' },
  { to: '/properties', label: 'Properties' },
  { to: '/owners', label: 'Owners' },
  { to: '/assessment', label: 'Assessment' },
  { to: '/billing', label: 'Billing' },
  { to: '/reports', label: 'Reports' },
  { to: '/reminders', label: 'Reminders' },
  { to: '/users', label: 'Users', roles: ['admin'] as const },
  { to: '/admin', label: 'Admin', roles: ['admin'] as const },
];

export default function Layout() {
  const { user, logout, can } = useAuth();

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
      <aside style={{ width: 210, background: '#0f2a4a', color: '#cbd5e1',
                      display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '16px 18px', fontWeight: 700, color: '#fff', fontSize: 15,
                      borderBottom: '1px solid #1c3a5e', lineHeight: 1.3 }}>
          Urban Tax WebGIS
          <div style={{ fontSize: 10.5, fontWeight: 500, color: '#8fa6c0', letterSpacing: 0.5,
                        textTransform: 'uppercase', marginTop: 3 }}>
            Municipal Property Tax
          </div>
        </div>
        <nav style={{ flex: 1, paddingTop: 6 }}>
          {links.filter(l => !l.roles || can(...l.roles)).map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end}
              style={({ isActive }) => ({
                display: 'block', padding: '10px 18px', fontSize: 14,
                color: isActive ? '#fff' : '#cbd5e1', textDecoration: 'none',
                background: isActive ? '#163656' : 'transparent',
                borderLeft: isActive ? '3px solid #3b82f6' : '3px solid transparent',
              })}>
              {l.label}
            </NavLink>
          ))}
        </nav>
        <div style={{ padding: 14, borderTop: '1px solid #1c3a5e', fontSize: 12 }}>
          <div style={{ marginBottom: 8 }}>{user?.username} · {user?.role}</div>
          <button onClick={logout}
            style={{ width: '100%', padding: 7, border: '1px solid #334155', borderRadius: 4,
                     background: 'transparent', color: '#cbd5e1', cursor: 'pointer' }}>
            Sign out
          </button>
        </div>
      </aside>
      <main style={{ flex: 1, position: 'relative', overflow: 'auto', background: '#eef1f5' }}>
        <Outlet />
      </main>
    </div>
  );
}
