import { useEffect, useState } from 'react';
import { data } from '../services/postgrest';
import { Page, Card, th, td } from '../components/ui';
import { useAuth } from '../auth';

export default function Admin() {
  const { can } = useAuth();
  const [zones, setZones] = useState<any[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const isAdmin = can('admin');

  const load = () => data.zones().then(setZones).catch(() => {});
  useEffect(() => { load(); }, []);

  async function saveRate(zoneId: number, rate: number) {
    setMsg(null);
    try {
      await data.updateZoneRate(zoneId, rate);
      setMsg('Zone rate updated');
      load();
    } catch {
      setMsg('Update failed — only admins may change zone rates');
    }
  }

  return (
    <Page title="Admin">
      <Card title="Zone rate factors">
        <p style={{ fontSize: 13, color: '#666', marginTop: 0 }}>
          The rate factor multiplies tax for properties in a zone. Only <b>admin</b> can change it
          (enforced by column-level GRANT + RLS in the database).
        </p>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr><th style={th}>Zone</th><th style={th}>Rate factor</th>{isAdmin && <th style={th}></th>}</tr></thead>
          <tbody>
            {zones.map((z) => (
              <ZoneRow key={z.zone_id} zone={z} editable={isAdmin} onSave={saveRate} />
            ))}
          </tbody>
        </table>
        {msg && <div style={{ marginTop: 10, fontSize: 13 }}>{msg}</div>}
      </Card>
    </Page>
  );
}

function ZoneRow({ zone, editable, onSave }:
  { zone: any; editable: boolean; onSave: (id: number, rate: number) => void }) {
  const [val, setVal] = useState(String(zone.rate_factor));
  return (
    <tr>
      <td style={td}>{zone.name}</td>
      <td style={td}>
        {editable
          ? <input value={val} onChange={(e) => setVal(e.target.value)}
              style={{ width: 90, padding: 6, border: '1px solid #ccc', borderRadius: 5 }} />
          : zone.rate_factor}
      </td>
      {editable && <td style={td}>
        <button onClick={() => onSave(zone.zone_id, Number(val))}
          style={{ padding: '5px 12px', border: 'none', borderRadius: 5, background: '#2563eb',
                   color: '#fff', cursor: 'pointer', fontSize: 12 }}>Save</button>
      </td>}
    </tr>
  );
}
