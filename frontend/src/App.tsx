import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './auth';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import MapExplorer from './pages/MapExplorer';
import Properties from './pages/Properties';
import PropertyDetail from './pages/PropertyDetail';
import Owners from './pages/Owners';
import Assessment from './pages/Assessment';
import Billing from './pages/Billing';
import Reports from './pages/Reports';
import Reminders from './pages/Reminders';
import Users from './pages/Users';
import Admin from './pages/Admin';

export default function App() {
  const { user } = useAuth();
  if (!user) return <Login />;

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="map" element={<MapExplorer />} />
        <Route path="properties" element={<Properties />} />
        <Route path="properties/:id" element={<PropertyDetail />} />
        <Route path="owners" element={<Owners />} />
        <Route path="assessment" element={<Assessment />} />
        <Route path="billing" element={<Billing />} />
        <Route path="reports" element={<Reports />} />
        <Route path="reminders" element={<Reminders />} />
        <Route path="users" element={<Users />} />
        <Route path="admin" element={<Admin />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
