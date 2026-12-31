import { useNavigate } from 'react-router-dom';
import MapView from '../components/map/MapView';

export default function MapExplorer() {
  const nav = useNavigate();
  return (
    <div style={{ position: 'absolute', inset: 0 }}>
      <MapView onOpenProperty={(id) => nav(`/properties/${id}`)} />
    </div>
  );
}
